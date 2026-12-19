import base64
import binascii
import http.client
import http.server
import ipaddress
import json
import math
import os
import signal
import sqlite3
import sys
import threading
import urllib.error
import urllib.request
from datetime import date, datetime, timezone
from urllib.parse import parse_qs, urlencode, urlparse

PORT = int(os.environ.get('PORT', 9020))
DEFAULT_TRUSTED_API_CLIENT_IPS = '127.0.0.1,::1'


def normalize_ip_address(address):
    if isinstance(address, ipaddress.IPv6Address) and address.ipv4_mapped:
        return address.ipv4_mapped
    return address


def parse_trusted_api_client_ips(value):
    addresses = set()
    for candidate in value.split(','):
        candidate = candidate.strip()
        if candidate:
            address = ipaddress.ip_address(candidate)
            addresses.add(normalize_ip_address(address))
    if not addresses:
        raise ValueError('At least one trusted API client IP must be configured')
    return frozenset(addresses)


TRUSTED_API_CLIENT_IPS = parse_trusted_api_client_ips(
    os.environ.get('TRACKER_TRUSTED_API_CLIENT_IPS', DEFAULT_TRUSTED_API_CLIENT_IPS)
)
DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(DIR, 'data')
DB_PATH = os.environ.get('TRACKER_DB_PATH', os.path.join(DATA_DIR, 'tracker.db'))

# Hard cap on snapshot uploads (photos are base64, so snapshots can be large).
MAX_SNAPSHOT_BYTES = 50 * 1024 * 1024

# Some vision models (reasoning models like Qwen3 thinking variants) spend part of
# the token budget on a hidden chain-of-thought before writing the final answer,
# so this needs headroom well beyond the size of the JSON reply itself.
MAX_FOOD_ESTIMATE_TOKENS = 1500

# Hard cap on a single food photo sent to the AI estimator (base64 data URL).
MAX_FOOD_IMAGE_BYTES = 8 * 1024 * 1024
FOOD_AI_TIMEOUT_SECONDS = 90

# Local USDA FoodData Central (SR Legacy) lookup DB, built offline by
# scripts/build_usda_food_db.py. Optional — if missing, estimates fall back to
# the AI model's own calorie/macro guess with no grounding.
USDA_DB_PATH = os.environ.get('USDA_FOOD_DB_PATH', os.path.join(DATA_DIR, 'usda_food.db'))
# Online fallback: when an ingredient isn't in the local DB, query the USDA
# FoodData Central search API, use the best match for grounding, and cache it
# into the local DB so the next lookup is instant and works offline.
USDA_FDC_API_KEY = os.environ.get('USDA_FDC_API_KEY', 'DEMO_KEY')
USDA_FDC_SEARCH_URL = 'https://api.nal.usda.gov/fdc/v1/foods/search'
USDA_FDC_TIMEOUT_SECONDS = 12
# Nutrient ids for the four values we care about (matches the build script).
NUTRIENT_ENERGY_KCAL = 1008
NUTRIENT_PROTEIN_G = 1003
NUTRIENT_FAT_G = 1004
NUTRIENT_CARBS_G = 1005
MAX_INGREDIENT_QUERY_TOKENS = 6
FOOD_QUERY_STOPWORDS = {'with', 'and', 'the', 'a', 'an', 'in', 'of', 'on', 'to', 'for'}
FORM_BLOCKLIST_TERMS = (
    'flour', 'dry mix', 'mix, dry', 'baby food', 'babyfood', 'dehydrated',
    'powder', 'juice', 'syrup', 'candies', 'snack', 'chips', 'uncooked'
)

# Snapshot payload must be an object whose values are arrays of records.
SNAPSHOT_TABLES = {
    'profile', 'exercises', 'plans', 'workouts',
    'measurements', 'photos', 'activity', 'food', 'playlist',
    'habits', 'habitEntries', 'coachCheckins', 'healthRecords',
}
WELLNESS_TABLES = {'habits', 'habitEntries', 'coachCheckins', 'healthRecords'}
HEALTH_KINDS = {'Appointment', 'Medication', 'Allergy', 'Condition', 'Test result', 'Other'}
HEALTH_FILE_LIMIT = 2 * 1024 * 1024
HEALTH_ATTACHMENT_BUDGET = 12 * 1024 * 1024

FOOD_ESTIMATE_SYSTEM_PROMPT = (
    'You are a nutrition estimation assistant. Look at the food photo and identify '
    'each distinct food item, estimating its weight in grams. Respond with ONLY a '
    'single JSON object (no markdown, no prose) with these exact keys: '
    '"description" (short string naming the overall meal), '
    '"items" (array of objects, each with "name" (string) and "grams" (number) '
    'estimating that item\'s portion weight), '
    '"calories" (number, kcal, your best estimate for the whole meal), '
    '"protein" (number, grams), "carbs" (number, grams), "fat" (number, grams), '
    '"confidence" (one of "low", "medium", "high"). '
    'The calories/protein/carbs/fat fields are a fallback used only if per-item '
    'nutrition lookup fails, so still fill them in as your best whole-meal estimate.'
)

SECURITY_HEADERS = [
    ('Content-Security-Policy',
     "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
     "img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; "
     "font-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"),
    ('X-Content-Type-Options', 'nosniff'),
    ('X-Frame-Options', 'DENY'),
    ('Referrer-Policy', 'no-referrer'),
    ('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)'),
]

STATIC_FILES = {
    'index.html', 'sw.js', 'site.webmanifest', 'favicon.svg', 'favicon.ico',
    'favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png',
    'android-chrome-192x192.png', 'android-chrome-512x512.png',
}


class SnapshotConflict(ValueError):
    pass


def utc_now_iso():
    return datetime.now(timezone.utc).isoformat()


def is_trusted_api_client(remote_addr):
    try:
        address = ipaddress.ip_address(remote_addr)
    except ValueError:
        return False
    return normalize_ip_address(address) in TRUSTED_API_CLIENT_IPS


def get_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    with get_conn() as conn:
        conn.execute(
            '''
            CREATE TABLE IF NOT EXISTS snapshots (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                payload TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            '''
        )
        conn.execute(
            'INSERT OR IGNORE INTO snapshots (id, payload, updated_at) VALUES (1, ?, ?)',
            ('{}', utc_now_iso())
        )
        conn.commit()


def read_snapshot():
    with get_conn() as conn:
        row = conn.execute(
            'SELECT payload, updated_at FROM snapshots WHERE id = 1'
        ).fetchone()
        if not row:
            return {}, None
        payload = row['payload']
        try:
            data = json.loads(payload)
            if not isinstance(data, dict):
                data = {}
        except json.JSONDecodeError:
            data = {}
        return data, row['updated_at']


def write_snapshot(snapshot, expected_updated_at):
    if not isinstance(snapshot, dict):
        raise ValueError('Snapshot payload must be a JSON object')
    payload = json.dumps(snapshot, ensure_ascii=True)
    now = utc_now_iso()
    with get_conn() as conn:
        conn.execute('BEGIN IMMEDIATE')
        previous = conn.execute('SELECT payload, updated_at FROM snapshots WHERE id = 1').fetchone()
        if not previous or previous['updated_at'] != expected_updated_at:
            raise SnapshotConflict('Server data changed. Your browser copy has been kept.')
        previous_data = json.loads(previous['payload'])
        if any(previous_data.get(name) and name not in snapshot for name in WELLNESS_TABLES):
            raise SnapshotConflict('Reload the app before syncing: this version does not include your saved wellness records.')
        result = conn.execute(
            '''
            UPDATE snapshots SET payload = ?, updated_at = ?
            WHERE id = 1 AND updated_at = ?
            ''',
            (payload, now, expected_updated_at)
        )
        if result.rowcount != 1:
            raise SnapshotConflict('Server data changed. Your browser copy has been kept.')
        conn.commit()
    return now


def validate_snapshot(snapshot):
    """Reject malformed snapshots before they overwrite the stored one."""
    if not isinstance(snapshot, dict):
        return 'Snapshot must be a JSON object'
    for key, value in snapshot.items():
        if key not in SNAPSHOT_TABLES:
            return f'Unknown table in snapshot: {key}'
        if not isinstance(value, list):
            return f'Table {key} must be an array'
        for record in value:
            if not isinstance(record, dict):
                return f'Table {key} contains a non-object record'
    try:
        validate_wellness_snapshot(snapshot)
    except ValueError as error:
        return str(error)
    return None


def valid_calendar_day(value):
    if not isinstance(value, str) or len(value) != 10:
        return False
    try:
        return date.fromisoformat(value).isoformat() == value and int(value[:4]) >= 1000
    except ValueError:
        return False


def bounded_text(value, limit, required=False):
    return isinstance(value, str) and len(value) <= limit and (not required or bool(value.strip()))


def validate_health_attachment(file):
    formats = {
        'application/pdf': (('.pdf',), lambda data: data.startswith(b'%PDF-')),
        'image/png': (('.png',), lambda data: data.startswith(b'\x89PNG\r\n\x1a\n')),
        'image/jpeg': (('.jpg', '.jpeg'), lambda data: data.startswith(b'\xff\xd8\xff')),
        'image/webp': (('.webp',), lambda data: data.startswith(b'RIFF') and data[8:12] == b'WEBP')
    }
    if not isinstance(file, dict) or not isinstance(file.get('type'), str) or file['type'] not in formats:
        raise ValueError('Health attachments must be PDF, PNG, JPEG or WebP.')
    name, size, source = file.get('name'), file.get('size'), file.get('dataUrl')
    extensions, signature = formats[file['type']]
    if not bounded_text(name, 160, True) or any(ord(char) < 32 or ord(char) == 127 or char in '/\\' for char in name) or not name.lower().endswith(extensions):
        raise ValueError('Invalid health attachment filename.')
    prefix = f"data:{file['type']};base64,"
    if type(size) is not int or not 1 <= size <= HEALTH_FILE_LIMIT or not isinstance(source, str) or len(source) > HEALTH_FILE_LIMIT * 1.4 or not source.startswith(prefix):
        raise ValueError('Health attachments must be 2 MB or smaller.')
    try:
        content = base64.b64decode(source[len(prefix):], validate=True)
    except (ValueError, binascii.Error):
        raise ValueError('Health attachment data is damaged.') from None
    if len(content) != size or not signature(content):
        raise ValueError('Health attachment content does not match its file type.')
    return size


def validate_wellness_snapshot(snapshot):
    habit_ids = {row.get('id') for row in snapshot.get('habits', []) if isinstance(row.get('id'), str)}
    attachment_bytes = 0
    for table in WELLNESS_TABLES:
        ids = set()
        for row in snapshot.get(table, []):
            identifier = row.get('id')
            if not bounded_text(identifier, 2048, True) or identifier in ids:
                raise ValueError(f'Invalid or duplicate ID in {table}.')
            ids.add(identifier)
            if table == 'habits':
                archived = row.get('archivedOn')
                if not bounded_text(row.get('name'), 80, True) or not bounded_text(row.get('note'), 300) or not valid_calendar_day(row.get('createdOn')) or not (archived is None or (valid_calendar_day(archived) and archived >= row['createdOn'])):
                    raise ValueError('Invalid habit.')
            elif table == 'habitEntries':
                if not isinstance(row.get('habitId'), str) or row['habitId'] not in habit_ids or not valid_calendar_day(row.get('date')) or identifier != f"{row['habitId']}:{row['date']}":
                    raise ValueError('Invalid habit check-in or missing parent habit.')
            elif table == 'coachCheckins':
                sleep = row.get('sleepHours')
                if not valid_calendar_day(row.get('date')) or identifier != row['date'] or type(row.get('energy')) is not int or row['energy'] not in range(1, 6) or type(row.get('stress')) is not int or row['stress'] not in range(1, 6) or not bounded_text(row.get('note'), 2000) or not (sleep is None or (type(sleep) in (int, float) and math.isfinite(sleep) and 0 <= sleep <= 24)):
                    raise ValueError('Invalid coach check-in.')
            else:
                files = row.get('attachments')
                if not isinstance(row.get('kind'), str) or row['kind'] not in HEALTH_KINDS or not valid_calendar_day(row.get('date')) or not bounded_text(row.get('title'), 120, True) or not bounded_text(row.get('provider'), 120) or not bounded_text(row.get('notes'), 10000) or not isinstance(files, list) or len(files) > 2:
                    raise ValueError('Invalid health record.')
                attachment_bytes += sum(validate_health_attachment(file) for file in files)
    if attachment_bytes > HEALTH_ATTACHMENT_BUDGET:
        raise ValueError('Health attachments exceed the 12 MB total limit.')


def validate_coach_request(payload):
    if not isinstance(payload, dict) or set(payload) != {'summary', 'aiConfig'}:
        raise ValueError('Send only the previewed summary and local AI configuration.')
    summary, config = payload['summary'], payload['aiConfig']
    counters = {'activeHabits', 'habitCompletions', 'habitOpportunities', 'workoutDays', 'workoutSessions', 'timedWorkoutMinutes', 'mealLogDays', 'checkInDays'}
    optional = {'latestSleepHours': 24, 'latestEnergy': 5, 'latestStress': 5}
    if not isinstance(summary, dict) or set(summary) != counters | set(optional) | {'days'} or summary['days'] != 7:
        raise ValueError('Invalid coaching summary. Personal records and notes are not accepted.')
    for field in counters:
        value = summary[field]
        limit = 7 if field in {'workoutDays', 'mealLogDays', 'checkInDays'} else 100000
        if type(value) not in (int, float) or not math.isfinite(value) or not 0 <= value <= limit or (field != 'timedWorkoutMinutes' and int(value) != value):
            raise ValueError('Invalid coaching summary count.')
    for field, limit in optional.items():
        value = summary[field]
        if value is not None and (type(value) not in (int, float) or not math.isfinite(value) or not 0 <= value <= limit or (field != 'latestSleepHours' and (value < 1 or int(value) != value))):
            raise ValueError('Invalid coaching check-in summary.')
    if summary['habitCompletions'] > summary['habitOpportunities']:
        raise ValueError('Habit completions exceed the previewed opportunities.')
    if not isinstance(config, dict) or set(config) - {'baseUrl', 'model', 'apiKey'} or not bounded_text(config.get('model'), 200, True) or not bounded_text(config.get('baseUrl'), 500, True) or not bounded_text(config.get('apiKey', ''), 1000):
        raise ValueError('Configure a private AI URL and model.')
    parsed = urlparse(config['baseUrl'])
    if parsed.scheme not in ('http', 'https') or not parsed.hostname or parsed.username is not None or parsed.password is not None or parsed.params or parsed.query or parsed.fragment or parsed.path.rstrip('/') != '/v1':
        raise ValueError('Use a private OpenAI-compatible base URL ending in /v1.')
    host = parsed.hostname
    if host != 'localhost':
        try:
            address = normalize_ip_address(ipaddress.ip_address(host))
        except ValueError:
            raise ValueError('Use localhost or a literal private-network IP address, not a public provider or hostname.') from None
        networks = ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', 'fc00::/7']
        if not address.is_loopback and not any(address in ipaddress.ip_network(network) for network in networks):
            raise ValueError('Coaching data can only be sent to a private/local AI endpoint.')
    if parsed.port is not None and not 1 <= parsed.port <= 65535:
        raise ValueError('Invalid private AI port.')


class NoCoachRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise ValueError('Local AI redirects are not allowed.')


def call_coach_ai(summary, config):
    body = json.dumps({
        'model': config['model'],
        'messages': [
            {'role': 'system', 'content': 'Offer up to three short, practical general-wellness suggestions using only the supplied seven-day log summary. Missing logs do not establish inactivity. Be kind and factual. Do not diagnose, interpret lab results, recommend medicines or treatment changes, prescribe calorie/weight targets, or infer conditions. Encourage appropriate professional support for persistent concerns. Do not request private records. Answer in plain text, not HTML.'},
            {'role': 'user', 'content': json.dumps(summary)}
        ],
        'max_tokens': 700, 'temperature': 0.3
    }).encode('utf-8')
    headers = {'Content-Type': 'application/json'}
    if config.get('apiKey'):
        headers['Authorization'] = f"Bearer {config['apiKey']}"
    request = urllib.request.Request(config['baseUrl'].rstrip('/') + '/chat/completions', data=body, headers=headers, method='POST')
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoCoachRedirect())
    with opener.open(request, timeout=35) as response:
        raw = response.read(65537)
    if len(raw) > 65536:
        raise ValueError('Local AI response is too large.')
    result = json.loads(raw)
    suggestion = result['choices'][0]['message']['content']
    if not bounded_text(suggestion, 6000, True):
        raise ValueError('Local AI returned no usable suggestion.')
    return suggestion.strip()


def _extract_json_object(text):
    """Pull the first balanced {...} JSON object out of a model's free-form reply.

    Handles replies wrapped in markdown code fences and any leading/trailing
    prose the model adds despite being asked for JSON only.
    """
    start = text.find('{')
    if start == -1:
        snippet = text.strip().replace('\n', ' ')[:200]
        raise ValueError(f'AI did not return JSON. Reply was: "{snippet}"' if snippet else 'AI returned an empty reply')

    depth = 0
    end = -1
    for i, ch in enumerate(text[start:], start):
        if ch == '{':
            depth += 1
        elif ch == '}':
            depth -= 1
            if depth == 0:
                end = i
                break

    if end == -1:
        snippet = text.strip().replace('\n', ' ')[:200]
        raise ValueError(f'AI reply had an unterminated JSON object: "{snippet}"')

    candidate = text[start:end + 1]
    try:
        return json.loads(candidate)
    except json.JSONDecodeError as e:
        raise ValueError(f'AI reply was not valid JSON ({e}): "{candidate[:200]}"')


def _coerce_number(value):
    try:
        number = float(value)
        return round(number, 1) if math.isfinite(number) else None
    except (TypeError, ValueError):
        return None


_usda_local = threading.local()
_usda_available = None  # cached existence check, shared across threads


def get_usda_conn():
    """Lazily open the (optional) read-only USDA nutrition lookup DB.

    The server handles each request on its own thread (ThreadingHTTPServer),
    and sqlite3 connections cannot cross threads, so this keeps one connection
    per thread instead of a single shared global.
    """
    global _usda_available
    if _usda_available is None:
        _usda_available = os.path.exists(USDA_DB_PATH)
    if not _usda_available:
        return None
    conn = getattr(_usda_local, 'conn', None)
    if conn is None:
        conn = sqlite3.connect(f'file:{USDA_DB_PATH}?mode=ro', uri=True, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        _usda_local.conn = conn
    return conn


def _fts_tokens(name):
    words = [w for w in ''.join(c if c.isalnum() else ' ' for c in name.lower()).split()]
    words = [w for w in words if w not in FOOD_QUERY_STOPWORDS]
    return words[:MAX_INGREDIENT_QUERY_TOKENS]


def match_ingredient(conn, name):
    """Best-effort FTS5 lookup of an ingredient name against the USDA DB.

    Tries an AND-of-prefixes match first (all words must appear), then falls
    back to an OR match so partially-recognized ingredients still get *some*
    grounding instead of none. Prefers "cooked" entries and avoids raw/dry/
    processed forms (flour, powder, juice, dehydrated, ...) since a photographed
    meal is almost always in prepared/cooked form, and those forms have very
    different calorie densities than a plated dish (e.g. rice flour vs. cooked rice).
    """
    tokens = _fts_tokens(name)
    if not tokens:
        return None

    def run(query):
        return conn.execute(
            '''
            SELECT f.description, f.kcal_100g, f.protein_100g, f.carbs_100g, f.fat_100g
            FROM foods_fts JOIN foods f ON f.rowid = foods_fts.rowid
            WHERE foods_fts MATCH ?
            ORDER BY bm25(foods_fts) LIMIT 8
            ''',
            (query,)
        ).fetchall()

    and_query = ' '.join(f'{t}*' for t in tokens)
    rows = run(and_query)
    if not rows and len(tokens) > 1:
        or_query = ' OR '.join(f'{t}*' for t in tokens)
        rows = run(or_query)
    if not rows:
        return None

    return _pick_best_candidate(rows, name)


def _pick_best_candidate(rows, name):
    """Pick the best candidate from a list of dicts with a 'description' key.

    Shared by the local-DB and online-lookup paths so both apply the same
    cooked-preference / form-blocklist rules. Rows are assumed to already be
    in relevance order (best first), so the first row in the winning bucket wins.
    """
    name_lower = name.lower()
    preferred, neutral, blocked = [], [], []
    for row in rows:
        desc_lower = row['description'].lower()
        # Only treat a form-changing word as disqualifying if the ingredient
        # name itself didn't ask for that form (e.g. "rice flour" is fine).
        is_blocked = any(term in desc_lower and term not in name_lower for term in FORM_BLOCKLIST_TERMS)
        if is_blocked:
            blocked.append(row)
        elif 'cooked' in desc_lower or 'raw' in name_lower or 'cooked' in name_lower:
            preferred.append(row)
        else:
            neutral.append(row)

    for bucket in (preferred, neutral, blocked):
        if bucket:
            return bucket[0]
    return None


def _fdc_search(name):
    """Query the USDA FoodData Central search API for an ingredient name.

    Returns a list of candidate dicts (each with 'description' and the four
    per-100g nutrient values) in relevance order, or [] on any failure.
    Foundation foods report per-100g values, matching the local DB's basis.
    """
    params = {
        'api_key': USDA_FDC_API_KEY,
        'query': name,
        'dataType': 'Foundation',
        'maxResults': '8',
    }
    url = f'{USDA_FDC_SEARCH_URL}?{urlencode(params)}'
    try:
        with urllib.request.urlopen(url, timeout=USDA_FDC_TIMEOUT_SECONDS) as resp:
            data = json.loads(resp.read().decode('utf-8'))
    except Exception as e:
        print(f'[fdc] online lookup failed for {name!r}: {e}', file=sys.stderr)
        return []

    # The FDC API returns HTTP 200 with an {"error": {...}} body (e.g. the
    # shared DEMO_KEY hitting its rate limit) instead of a 4xx/5xx status.
    if isinstance(data, dict) and data.get('error'):
        print(f'[fdc] online lookup error for {name!r}: {data["error"].get("code")}', file=sys.stderr)
        return []

    candidates = []
    for food in data.get('foods', []):
        description = str(food.get('description') or '').strip()
        if not description:
            continue
        nutrients = {n.get('nutrientId'): n.get('value') for n in food.get('foodNutrients', [])}
        if NUTRIENT_ENERGY_KCAL not in nutrients:
            continue  # skip entries with no usable energy value
        candidates.append({
            'fdcId': str(food.get('fdcId')),
            'description': description,
            'kcal_100g': nutrients.get(NUTRIENT_ENERGY_KCAL),
            'protein_100g': nutrients.get(NUTRIENT_PROTEIN_G, 0.0),
            'carbs_100g': nutrients.get(NUTRIENT_CARBS_G, 0.0),
            'fat_100g': nutrients.get(NUTRIENT_FAT_G, 0.0),
        })
    return candidates


def _cache_food_to_local_db(candidate):
    """Insert an online-lookup result into the local USDA DB so future lookups
    for the same ingredient are instant and work offline. Best-effort — a
    failure here must never break the estimate, so all errors are swallowed.
    """
    try:
        conn = sqlite3.connect(USDA_DB_PATH)
        try:
            conn.execute(
                'INSERT OR IGNORE INTO foods (fdc_id, description, category, kcal_100g, protein_100g, carbs_100g, fat_100g) '
                'VALUES (?, ?, ?, ?, ?, ?, ?)',
                (
                    candidate['fdcId'],
                    candidate['description'],
                    'Online lookup',
                    candidate['kcal_100g'],
                    candidate['protein_100g'],
                    candidate['carbs_100g'],
                    candidate['fat_100g'],
                )
            )
            conn.execute(
                "INSERT INTO foods_fts(rowid, description) "
                "SELECT rowid, description FROM foods WHERE fdc_id = ? AND rowid NOT IN (SELECT rowid FROM foods_fts)",
                (candidate['fdcId'],)
            )
            conn.commit()
        finally:
            conn.close()
    except Exception as e:
        print(f'[fdc] failed to cache {candidate["description"]!r} locally: {e}', file=sys.stderr)


def online_lookup_ingredient(name):
    """Auto-lookup an ingredient that isn't in the local DB.

    Queries the USDA FDC search API, picks the best candidate with the same
    cooked-preference / form-blocklist rules as the local path, and caches the
    winner into the local DB. Returns a row-shaped dict (description + the four
    per-100g values) or None if nothing usable was found.
    """
    candidates = _fdc_search(name)
    if not candidates:
        return None
    best = _pick_best_candidate(candidates, name)
    if not best:
        return None
    _cache_food_to_local_db(best)
    return best


def ground_items_with_usda(items):
    """Scale each {name, grams} item against the USDA DB and sum totals.

    Tries the local DB first; when an ingredient isn't found locally it falls
    back to an online USDA FDC lookup (which also caches the winner locally).

    Returns (grounded_items, totals, matched_count) where grounded_items
    includes a match description (or None), a 'matchSource' of 'local' or
    'online', and matched_count is how many items were actually found.
    """
    conn = get_usda_conn()
    if not items:
        return [], None, 0

    grounded = []
    totals = {'calories': 0.0, 'protein': 0.0, 'carbs': 0.0, 'fat': 0.0}
    matched_count = 0

    for item in items:
        name = str(item.get('name') or '').strip()
        grams = _coerce_number(item.get('grams'))
        if not name or grams is None or grams <= 0:
            grounded.append({'name': name[:100], 'grams': grams, 'matchedFood': None})
            continue
        row = match_ingredient(conn, name) if conn else None
        match_source = 'local'
        if not row:
            row = online_lookup_ingredient(name)
            match_source = 'online'
        entry = {'name': name[:100], 'grams': grams}
        if row:
            factor = grams / 100.0
            entry['matchedFood'] = row['description']
            entry['matchSource'] = match_source
            entry['calories'] = round((row['kcal_100g'] or 0) * factor, 1)
            entry['protein'] = round((row['protein_100g'] or 0) * factor, 1)
            entry['carbs'] = round((row['carbs_100g'] or 0) * factor, 1)
            entry['fat'] = round((row['fat_100g'] or 0) * factor, 1)
            totals['calories'] += entry['calories']
            totals['protein'] += entry['protein']
            totals['carbs'] += entry['carbs']
            totals['fat'] += entry['fat']
            matched_count += 1
        else:
            entry['matchedFood'] = None
        grounded.append(entry)

    if matched_count == 0:
        return grounded, None, 0
    return grounded, {k: round(v, 1) for k, v in totals.items()}, matched_count


def _normalize_items(parsed_reply):
    """Accept either an {"items": [{"name","grams"}]} array (our own prompt
    schema) or a {"portion_size": {name: grams}} object (the shape some
    food-specific fine-tuned models — e.g. cogni-x/nutrition-model — emit natively).
    """
    items = []
    raw_items = parsed_reply.get('items') or parsed_reply.get('ingredients')
    if isinstance(raw_items, list):
        for it in raw_items:
            if not isinstance(it, dict):
                continue
            name = it.get('name') or it.get('ingredient') or it.get('description')
            grams = it.get('grams') or it.get('weight_g') or it.get('amount')
            if name and grams is not None:
                items.append({'name': name, 'grams': grams})

    portion_size = parsed_reply.get('portion_size')
    if isinstance(portion_size, dict):
        for name, grams in portion_size.items():
            items.append({'name': name, 'grams': grams})

    return items


def _normalize_ai_totals(parsed_reply):
    """Accept either flat calories/protein/carbs/fat keys or a nested
    "nutritional_summary" object (cogni-x/nutrition-model's native shape).
    """
    summary = parsed_reply.get('nutritional_summary')
    if isinstance(summary, dict):
        return {
            'calories': _coerce_number(summary.get('calories_kcal') or summary.get('calories')),
            'protein': _coerce_number(summary.get('protein_g') or summary.get('protein')),
            'carbs': _coerce_number(summary.get('carbohydrate_g') or summary.get('carbs')),
            'fat': _coerce_number(summary.get('fat_g') or summary.get('fat'))
        }
    return {
        'calories': _coerce_number(parsed_reply.get('calories')),
        'protein': _coerce_number(parsed_reply.get('protein')),
        'carbs': _coerce_number(parsed_reply.get('carbs')),
        'fat': _coerce_number(parsed_reply.get('fat'))
    }


def call_food_ai(image_data_url, ai_config):
    """Proxy a food photo to an OpenAI-compatible vision endpoint and parse macros.

    Runs server-side because the app's CSP is connect-src 'self' — the browser
    cannot call the AI endpoint directly.
    """
    if not isinstance(ai_config, dict):
        raise ValueError('Missing AI configuration')
    base_url = str(ai_config.get('baseUrl') or '').strip().rstrip('/')
    model = str(ai_config.get('model') or '').strip()
    api_key = str(ai_config.get('apiKey') or '').strip()

    if not base_url or not model:
        raise ValueError('AI base URL and model must be configured in Settings')
    parsed = urlparse(base_url)
    if parsed.scheme not in ('http', 'https') or not parsed.hostname:
        raise ValueError('AI base URL must be a valid http(s) URL')

    request_body = json.dumps({
        'model': model,
        'messages': [
            {'role': 'system', 'content': FOOD_ESTIMATE_SYSTEM_PROMPT},
            {
                'role': 'user',
                'content': [
                    {'type': 'text', 'text': 'Estimate the calories and macros in this meal.'},
                    {'type': 'image_url', 'image_url': {'url': image_data_url}}
                ]
            }
        ],
        'max_tokens': MAX_FOOD_ESTIMATE_TOKENS,
        'temperature': 0.2
    }).encode('utf-8')

    headers = {'Content-Type': 'application/json'}
    if api_key:
        headers['Authorization'] = f'Bearer {api_key}'

    req = urllib.request.Request(
        f'{base_url}/chat/completions', data=request_body, headers=headers, method='POST'
    )
    try:
        with urllib.request.urlopen(req, timeout=FOOD_AI_TIMEOUT_SECONDS) as resp:
            raw = resp.read().decode('utf-8')
    except urllib.error.HTTPError as e:
        detail = e.read().decode('utf-8', 'ignore')[:300]
        raise ValueError(f'AI endpoint returned {e.code}: {detail}')
    except urllib.error.URLError as e:
        raise ValueError(f'Could not reach AI endpoint: {e.reason}')

    completion = json.loads(raw)
    message = completion['choices'][0]['message']
    reply = message.get('content') or ''

    if not reply.strip():
        # Reasoning models put their chain-of-thought here and can burn the whole
        # token budget before writing `content` — try to salvage JSON from it.
        reasoning = message.get('reasoning_content') or ''
        if reasoning.strip():
            try:
                parsed_reply = _extract_json_object(reasoning)
            except ValueError:
                finish_reason = completion['choices'][0].get('finish_reason', 'unknown')
                raise ValueError(
                    f'Model only produced reasoning, no final answer (finish_reason={finish_reason}). '
                    'Try a higher max_tokens or a non-reasoning vision model.'
                )
        else:
            finish_reason = completion['choices'][0].get('finish_reason', 'unknown')
            raise ValueError(f'AI returned an empty reply (finish_reason={finish_reason})')
    else:
        parsed_reply = _extract_json_object(reply)

    items = _normalize_items(parsed_reply)
    ai_totals = _normalize_ai_totals(parsed_reply)
    grounded_items, usda_totals, matched_count = ground_items_with_usda(items)

    # A partial ingredient sum is not a whole-meal estimate.
    fully_matched = bool(grounded_items) and matched_count == len(items) == len(grounded_items)
    totals = usda_totals if fully_matched else ai_totals
    description = str(parsed_reply.get('description') or parsed_reply.get('dish_name') or '').strip()[:200]

    return {
        'description': description,
        'calories': totals.get('calories'),
        'protein': totals.get('protein'),
        'carbs': totals.get('carbs'),
        'fat': totals.get('fat'),
        'confidence': str(parsed_reply.get('confidence') or 'medium').strip().lower(),
        'items': grounded_items,
        'source': 'usda' if fully_matched else 'ai',
        'matchedCount': matched_count
    }


def fetch_weather_json(endpoint, parameters):
    url = endpoint + '?' + urlencode(parameters)
    with urllib.request.urlopen(url, timeout=8) as response:
        body = response.read(262145)
    if len(body) > 262144:
        raise ValueError('Weather response too large')
    payload = json.loads(body)
    if not isinstance(payload, dict):
        raise ValueError('Invalid weather response')
    return payload


def weather_coordinates(latitude, longitude):
    latitude, longitude = float(latitude), float(longitude)
    if not math.isfinite(latitude) or not -90 <= latitude <= 90:
        raise ValueError('Invalid latitude')
    if not math.isfinite(longitude) or not -180 <= longitude <= 180:
        raise ValueError('Invalid longitude')
    return round(latitude, 1), round(longitude, 1)


def get_local_weather(latitude, longitude):
    payload = fetch_weather_json('https://api.open-meteo.com/v1/forecast', {
        'latitude': latitude, 'longitude': longitude,
        'current': 'temperature_2m,weather_code,is_day,wind_speed_10m',
        'wind_speed_unit': 'kmh',
        'daily': 'sunrise,sunset', 'forecast_days': 1,
        'timezone': 'auto', 'timeformat': 'unixtime'
    })
    current, daily = payload['current'], payload['daily']
    result = {
        'temperatureC': current['temperature_2m'], 'code': current['weather_code'],
        'isDay': current['is_day'], 'observedAt': current['time'],
        'windSpeedKmh': current['wind_speed_10m'],
        'sunrise': daily['sunrise'][0], 'sunset': daily['sunset'][0]
    }
    for key in ['temperatureC', 'code', 'observedAt', 'windSpeedKmh']:
        if isinstance(result[key], bool) or not isinstance(result[key], (int, float)) or not math.isfinite(result[key]):
            raise ValueError('Invalid current weather')
    if result['windSpeedKmh'] < 0:
        raise ValueError('Invalid wind speed')
    if type(result['isDay']) is not int or result['isDay'] not in (0, 1) or result['code'] not in {
        0, 1, 2, 3, 45, 48, 51, 53, 55, 56, 57, 61, 63, 65, 66, 67,
        71, 73, 75, 77, 80, 81, 82, 85, 86, 95, 96, 99
    }:
        raise ValueError('Unknown weather condition')
    for key in ['sunrise', 'sunset']:
        if result[key] is not None and (
            isinstance(result[key], bool) or not isinstance(result[key], (int, float)) or not math.isfinite(result[key])
        ):
            raise ValueError('Invalid daylight times')
    return result


def search_weather_locations(search):
    payload = fetch_weather_json('https://geocoding-api.open-meteo.com/v1/search', {
        'name': search, 'count': 5, 'language': 'en', 'format': 'json'
    })
    rows = payload.get('results', [])
    if not isinstance(rows, list):
        raise ValueError('Invalid location response')
    locations = []
    for row in rows[:5]:
        if not isinstance(row, dict) or not isinstance(row.get('name'), str):
            raise ValueError('Invalid location')
        latitude, longitude = weather_coordinates(row['latitude'], row['longitude'])
        label = ', '.join(value for value in [row['name'], row.get('admin1'), row.get('country')] if isinstance(value, str) and value)
        locations.append({'latitude': latitude, 'longitude': longitude, 'label': label[:200]})
    return locations


class TrackerServer(http.server.ThreadingHTTPServer):
    request_queue_size = 128


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIR, **kwargs)

    def log_message(self, format, *args):
        message = format % args
        path = getattr(self, 'path', '')
        if urlparse(path).path in ('/api/weather', '/api/weather-locations'):
            message = message.replace(path, urlparse(path).path)
        sys.stderr.write('[%s] %s - %s\n' % (
            self.log_date_time_string(), self.client_address[0], message))

    def send_head(self):
        # Static assets can include a private playlist mounted at runtime.
        if not is_trusted_api_client(self.client_address[0]):
            self.send_error(403, 'Access denied')
            return None
        path = os.path.realpath(self.translate_path(self.path))
        relative = os.path.relpath(path, os.path.realpath(DIR)).replace(os.sep, '/')
        allowed = relative in STATIC_FILES or (
            relative.startswith(('js/', 'css/')) and
            os.path.splitext(relative)[1] in ('.js', '.css')
        ) or (
            relative.startswith('assets/exercises/') and
            (os.path.splitext(relative)[1] in ('.svg', '.webp') or
             relative in ('assets/exercises/credits.json',
                          'assets/exercises/LICENSE-CC-BY-SA-4.0.txt'))
        )
        if relative == '.' and os.path.isfile(os.path.join(path, 'index.html')):
            allowed = True
        if not allowed or os.path.isdir(path) and relative != '.':
            self.send_error(404, 'File not found')
            return None
        return super().send_head()

    def _send_json(self, code, payload):
        body = json.dumps(payload, ensure_ascii=True).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        for name, value in SECURITY_HEADERS:
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def end_headers(self):
        # Attach security headers to static file responses as well.
        for name, value in SECURITY_HEADERS:
            self.send_header(name, value)
        super().end_headers()

    def _is_api_path(self, path):
        return path.startswith('/api/')

    def _handle_api_get(self, path):
        if path in ('/api/weather', '/api/weather-locations'):
            return self._handle_weather(path)
        if path == '/api/health':
            return self._send_json(200, {'ok': True, 'dbPath': DB_PATH})

        if path == '/api/snapshot':
            snapshot, updated_at = read_snapshot()
            return self._send_json(200, {
                'snapshot': snapshot,
                'updatedAt': updated_at
            })

        return self._send_json(404, {'error': 'API endpoint not found'})

    def _handle_weather(self, path):
        query = parse_qs(urlparse(self.path).query, keep_blank_values=True)
        expected = {'search'} if path == '/api/weather-locations' else {'latitude', 'longitude'}
        if set(query) != expected or any(len(values) != 1 for values in query.values()):
            return self._send_json(400, {'error': 'Invalid weather parameters'})
        try:
            if path == '/api/weather-locations':
                search = query['search'][0].strip()
                if not 2 <= len(search) <= 100:
                    raise ValueError('Enter a city or postal code (2-100 characters)')
            else:
                coordinates = weather_coordinates(query['latitude'][0], query['longitude'][0])
        except ValueError as error:
            return self._send_json(400, {'error': str(error)})
        try:
            if path == '/api/weather-locations':
                return self._send_json(200, {'locations': search_weather_locations(search)})
            return self._send_json(200, {'weather': get_local_weather(*coordinates)})
        except (urllib.error.URLError, OSError, ValueError, KeyError, IndexError, TypeError) as error:
            self.log_error('Weather provider request failed (%s)', type(error).__name__)
            return self._send_json(502, {'error': 'Weather service is unavailable. Try again later.'})

    def _handle_api_post(self, path):
        if path == '/api/coach':
            return self._handle_coach()
        if path == '/api/estimate-food':
            return self._handle_estimate_food()
        if path == '/api/lookup-food':
            return self._handle_lookup_food()
        if path != '/api/snapshot':
            return self._send_json(404, {'error': 'API endpoint not found'})

        try:
            length = int(self.headers.get('Content-Length', '0') or 0)
        except ValueError:
            return self._send_json(400, {'error': 'Invalid Content-Length'})

        if length <= 0:
            return self._send_json(400, {'error': 'Empty request body'})
        if length > MAX_SNAPSHOT_BYTES:
            return self._send_json(413, {'error': 'Snapshot too large'})

        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode('utf-8') or '{}')
        except (json.JSONDecodeError, UnicodeDecodeError):
            return self._send_json(400, {'error': 'Invalid JSON body'})

        snapshot = payload.get('snapshot') if isinstance(payload, dict) and 'snapshot' in payload else payload
        error = validate_snapshot(snapshot)
        if error:
            return self._send_json(400, {'error': error})

        expected_updated_at = payload.get('baseUpdatedAt') if isinstance(payload, dict) else None
        if not isinstance(expected_updated_at, str) or not expected_updated_at:
            return self._send_json(428, {'error': 'Reload the app to enable conflict-safe sync'})
        try:
            updated_at = write_snapshot(snapshot, expected_updated_at)
        except SnapshotConflict as error:
            return self._send_json(409, {'error': str(error)})
        return self._send_json(200, {'ok': True, 'updatedAt': updated_at})

    def _handle_coach(self):
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 16384:
                return self._send_json(400, {'error': 'Coaching requests must be 16 KB or smaller.'})
            payload = json.loads(self.rfile.read(length))
            validate_coach_request(payload)
        except (ValueError, UnicodeDecodeError) as error:
            return self._send_json(400, {'error': str(error) if not isinstance(error, json.JSONDecodeError) else 'Invalid coaching JSON.'})
        try:
            suggestion = call_coach_ai(payload['summary'], payload['aiConfig'])
            return self._send_json(200, {'suggestion': suggestion})
        except (OSError, ValueError, KeyError, IndexError, TypeError, http.client.HTTPException) as error:
            self.log_error('Local coaching request failed (%s)', type(error).__name__)
            return self._send_json(502, {'error': 'The local AI model is unavailable or returned an invalid response. On-device coaching still works.'})

    def _handle_estimate_food(self):
        try:
            length = int(self.headers.get('Content-Length', '0') or 0)
        except ValueError:
            return self._send_json(400, {'error': 'Invalid Content-Length'})

        if length <= 0:
            return self._send_json(400, {'error': 'Empty request body'})
        if length > MAX_FOOD_IMAGE_BYTES:
            return self._send_json(413, {'error': 'Photo too large'})

        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode('utf-8') or '{}')
        except (json.JSONDecodeError, UnicodeDecodeError):
            return self._send_json(400, {'error': 'Invalid JSON body'})

        if not isinstance(payload, dict):
            return self._send_json(400, {'error': 'Invalid request body'})

        image_data_url = payload.get('imageDataUrl')
        if not isinstance(image_data_url, str) or not image_data_url.startswith('data:image/'):
            return self._send_json(400, {'error': 'imageDataUrl must be a data:image/* URL'})

        try:
            result = call_food_ai(image_data_url, payload.get('aiConfig'))
        except ValueError as e:
            return self._send_json(400, {'error': str(e)})
        except (KeyError, IndexError, json.JSONDecodeError):
            return self._send_json(502, {'error': 'AI endpoint returned an unexpected response'})
        except Exception as e:
            return self._send_json(502, {'error': f'AI request failed: {e}'})

        return self._send_json(200, {'estimate': result})

    def _handle_lookup_food(self):
        """Re-look-up a single ingredient the user typed/edited by hand against
        the local USDA DB, so editing an item's name or grams still gets real
        nutrition numbers instead of requiring a full re-run of the AI.
        """
        try:
            length = int(self.headers.get('Content-Length', '0') or 0)
        except ValueError:
            return self._send_json(400, {'error': 'Invalid Content-Length'})
        if length <= 0 or length > 4096:
            return self._send_json(400, {'error': 'Invalid request body'})

        raw = self.rfile.read(length)
        try:
            payload = json.loads(raw.decode('utf-8') or '{}')
        except (json.JSONDecodeError, UnicodeDecodeError):
            return self._send_json(400, {'error': 'Invalid JSON body'})
        if not isinstance(payload, dict):
            return self._send_json(400, {'error': 'Invalid request body'})

        name = str(payload.get('name') or '').strip()
        grams = _coerce_number(payload.get('grams'))
        if not name or grams is None or grams <= 0:
            return self._send_json(400, {'error': 'name and a positive grams value are required'})

        grounded, _totals, _matched = ground_items_with_usda([{'name': name, 'grams': grams}])
        return self._send_json(200, {'item': grounded[0] if grounded else {'name': name[:100], 'grams': grams, 'matchedFood': None}})

    def do_GET(self):
        path = urlparse(self.path).path
        if self._is_api_path(path):
            if not is_trusted_api_client(self.client_address[0]):
                return self._send_json(403, {'error': 'API access denied'})
            return self._handle_api_get(path)
        return super().do_GET()

    def do_POST(self):
        path = urlparse(self.path).path
        if self._is_api_path(path):
            if not is_trusted_api_client(self.client_address[0]):
                return self._send_json(403, {'error': 'API access denied'})
            return self._handle_api_post(path)
        self.send_error(405, 'Method not allowed')

def shutdown(signum, frame):
    sys.exit(0)

if __name__ == '__main__':
    os.chdir(DIR)
    init_db()
    httpd = TrackerServer(('0.0.0.0', PORT), Handler)
    signal.signal(signal.SIGTERM, shutdown)
    signal.signal(signal.SIGINT, shutdown)
    print(f'Serving {DIR} on port {PORT}')
    print(f'SQLite snapshot DB: {DB_PATH}')
    with httpd:
        httpd.serve_forever()
