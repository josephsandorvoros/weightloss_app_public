import base64
import ipaddress
import http.client
import http.server
import json
import os
import tempfile
import threading
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest.mock import Mock, patch

import server


def coach_payload(base_url='http://127.0.0.1:11434/v1'):
    return {
        'summary': {
            'days': 7, 'activeHabits': 1, 'habitCompletions': 3, 'habitOpportunities': 7,
            'workoutDays': 2, 'workoutSessions': 3, 'timedWorkoutMinutes': 30.5,
            'mealLogDays': 4, 'checkInDays': 1, 'latestSleepHours': 7,
            'latestEnergy': 3, 'latestStress': 2
        },
        'aiConfig': {'baseUrl': base_url, 'model': 'test-local', 'apiKey': ''}
    }


def health_record():
    raw = b'%PDF-1.7\nsynthetic test document'
    return {
        'id': 'record', 'date': '2026-01-01', 'kind': 'Other', 'title': 'Fixture',
        'provider': '', 'notes': '', 'attachments': [{
            'name': 'test.pdf', 'type': 'application/pdf', 'size': len(raw),
            'dataUrl': 'data:application/pdf;base64,' + base64.b64encode(raw).decode('ascii')
        }]
    }


class FakeHandler:
    _is_api_path = server.Handler._is_api_path
    do_GET = server.Handler.do_GET
    do_POST = server.Handler.do_POST

    def __init__(self, remote_addr):
        self.path = '/api/snapshot'
        self.client_address = (remote_addr, 12345)
        self._send_json = Mock()
        self._handle_api_get = Mock()
        self._handle_api_post = Mock()


class TrustedApiClientTests(unittest.TestCase):
    def setUp(self):
        self.allowed = server.parse_trusted_api_client_ips('192.168.100.10,127.0.0.1,::1')
        self.previous_allowlist = server.TRUSTED_API_CLIENT_IPS
        server.TRUSTED_API_CLIENT_IPS = self.allowed

    def tearDown(self):
        server.TRUSTED_API_CLIENT_IPS = self.previous_allowlist

    def test_allows_configured_proxy_and_loopback(self):
        self.assertTrue(server.is_trusted_api_client('192.168.100.10'))
        self.assertTrue(server.is_trusted_api_client('127.0.0.1'))
        self.assertTrue(server.is_trusted_api_client('::1'))

    def test_rejects_other_lan_client(self):
        self.assertFalse(server.is_trusted_api_client('192.168.100.11'))

    def test_normalizes_ipv4_mapped_ipv6(self):
        self.assertTrue(server.is_trusted_api_client('::ffff:192.168.100.10'))

    def test_rejects_malformed_client_address(self):
        self.assertFalse(server.is_trusted_api_client('not-an-ip'))

    def test_rejects_empty_allowlist(self):
        with self.assertRaises(ValueError):
            server.parse_trusted_api_client_ips(' , ')

    def test_api_get_rejects_untrusted_client_before_read(self):
        handler = FakeHandler('192.168.100.11')

        server.Handler.do_GET(handler)

        handler._send_json.assert_called_once_with(403, {'error': 'API access denied'})
        handler._handle_api_get.assert_not_called()

    def test_api_post_rejects_untrusted_client_before_write(self):
        handler = FakeHandler('192.168.100.11')

        server.Handler.do_POST(handler)

        handler._send_json.assert_called_once_with(403, {'error': 'API access denied'})
        handler._handle_api_post.assert_not_called()

    def test_api_get_allows_trusted_proxy(self):
        handler = FakeHandler('192.168.100.10')

        server.Handler.do_GET(handler)

        handler._handle_api_get.assert_called_once_with('/api/snapshot')
        handler._send_json.assert_not_called()


class SnapshotAndStaticTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.addCleanup(patch.stopall)
        patch.object(server, 'DIR', self.directory.name).start()
        patch.object(server, 'DB_PATH', os.path.join(self.directory.name, 'data', 'tracker.db')).start()
        patch.object(server, 'TRUSTED_API_CLIENT_IPS', server.parse_trusted_api_client_ips('127.0.0.1')).start()
        server.init_db()
        for name in ['index.html', 'js/util.js', 'css/style.css', '.git/config', 'logs/server.log',
                     'assets/exercises/example.svg', 'assets/exercises/example.webp',
                     'assets/exercises/credits.json', 'assets/exercises/LICENSE-CC-BY-SA-4.0.txt',
                     'assets/exercises/private.json', 'assets/exercises/private.txt']:
            path = os.path.join(self.directory.name, name)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, 'w') as file:
                file.write('test fixture')
        self.httpd = server.TrackerServer(('127.0.0.1', 0), server.Handler)
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()
        self.addCleanup(self.stop_server)

    def stop_server(self):
        self.httpd.shutdown()
        self.thread.join()
        self.httpd.server_close()

    def request(self, method, path, payload=None):
        conn = http.client.HTTPConnection(*self.httpd.server_address, timeout=5)
        try:
            body = json.dumps(payload) if payload is not None else None
            conn.request(method, path, body=body, headers={'Content-Type': 'application/json'})
            response = conn.getresponse()
            return response.status, response.read()
        finally:
            conn.close()

    def test_published_port_rejects_direct_requests_for_private_assets(self):
        with patch.object(server, 'TRUSTED_API_CLIENT_IPS', {'192.0.2.10'}):
            for method in ['GET', 'HEAD']:
                for path in ['/', '/js/util.js', '/js/playlistData.js?v=1']:
                    self.assertEqual(self.request(method, path)[0], 403)

    def test_only_frontend_files_are_served_for_get_and_head(self):
        for method in ['GET', 'HEAD']:
            for path in ['/', '/index.html', '/js/util.js?v=3', '/css/style.css',
                         '/assets/exercises/example.svg', '/assets/exercises/example.webp',
                         '/assets/exercises/credits.json', '/assets/exercises/LICENSE-CC-BY-SA-4.0.txt']:
                with self.subTest(method=method, path=path):
                    self.assertEqual(self.request(method, path)[0], 200)
            for path in ['/data/tracker.db', '/%64ata/tracker.db', '/.git/config',
                         '/logs/server.log', '/js/', '/data/', '/js/../data/tracker.db',
                         '/assets/exercises/', '/assets/exercises/private.json',
                         '/assets/exercises/private.txt', '/assets/exercises/../../data/tracker.db']:
                with self.subTest(method=method, path=path):
                    self.assertEqual(self.request(method, path)[0], 404)

    def test_symlink_cannot_expose_database_as_javascript(self):
        os.symlink(server.DB_PATH, os.path.join(self.directory.name, 'js', 'private.js'))
        self.assertEqual(self.request('GET', '/js/private.js')[0], 404)
        os.symlink(server.DB_PATH, os.path.join(self.directory.name, 'assets', 'exercises', 'private.svg'))
        self.assertEqual(self.request('GET', '/assets/exercises/private.svg')[0], 404)

    def test_weather_rejects_invalid_coordinates_before_contacting_provider(self):
        with patch.object(server, 'fetch_weather_json') as provider:
            for query in ['latitude=nan&longitude=0', 'latitude=91&longitude=0',
                          'latitude=0&longitude=-181', 'latitude=0',
                          'latitude=0&latitude=1&longitude=0']:
                with self.subTest(query=query):
                    self.assertEqual(self.request('GET', '/api/weather?' + query)[0], 400)
            provider.assert_not_called()

    def test_weather_rounds_location_and_returns_validated_conditions(self):
        payload = {
            'current': {'temperature_2m': 12.5, 'weather_code': 61, 'is_day': 1, 'time': 1796655600, 'wind_speed_10m': 28.5},
            'daily': {'sunrise': [1796649276], 'sunset': [1796686253]}
        }
        with patch.object(server, 'fetch_weather_json', return_value=payload) as provider:
            status, body = self.request('GET', '/api/weather?latitude=12.345678&longitude=-45.678912')
        self.assertEqual(status, 200)
        weather = json.loads(body)['weather']
        self.assertEqual(weather['temperatureC'], 12.5)
        self.assertEqual(weather['code'], 61)
        self.assertEqual(weather['windSpeedKmh'], 28.5)
        endpoint, parameters = provider.call_args.args
        self.assertEqual(endpoint, 'https://api.open-meteo.com/v1/forecast')
        self.assertEqual((parameters['latitude'], parameters['longitude']), (12.3, -45.7))
        self.assertEqual(parameters['timeformat'], 'unixtime')
        self.assertEqual(parameters['wind_speed_unit'], 'kmh')
        self.assertIn('wind_speed_10m', parameters['current'])

    def test_weather_rejects_invalid_upstream_wind_speeds(self):
        for wind in [-1, float('nan'), float('inf'), True, None, '25']:
            with self.subTest(wind=wind):
                payload = {
                    'current': {'temperature_2m': 12.5, 'weather_code': 0, 'is_day': 1, 'time': 1796655600, 'wind_speed_10m': wind},
                    'daily': {'sunrise': [None], 'sunset': [None]}
                }
                with patch.object(server, 'fetch_weather_json', return_value=payload):
                    with self.assertRaises(ValueError):
                        server.get_local_weather(12.3, -45.7)

    def test_weather_location_search_requires_explicit_result_selection(self):
        payload = {'results': [{
            'name': 'Sample city', 'admin1': 'Sample region', 'country': 'United States',
            'latitude': 12.345678, 'longitude': -45.678912
        }]}
        with patch.object(server, 'fetch_weather_json', return_value=payload):
            status, body = self.request('GET', '/api/weather-locations?search=00000')
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body)['locations'], [{
            'latitude': 12.3, 'longitude': -45.7, 'label': 'Sample city, Sample region, United States'
        }])
        with patch.object(server, 'fetch_weather_json', return_value={}):
            self.assertEqual(json.loads(self.request('GET', '/api/weather-locations?search=Unknown')[1]), {'locations': []})
        with patch.object(server, 'fetch_weather_json') as provider:
            self.assertEqual(self.request('GET', '/api/weather-locations?search=x')[0], 400)
            provider.assert_not_called()

    def test_weather_provider_failures_are_explicit_and_do_not_leak_details(self):
        for result in [TimeoutError('private upstream details'), {}, {'current': None}]:
            with self.subTest(result=result), patch.object(server, 'fetch_weather_json') as provider:
                if isinstance(result, Exception):
                    provider.side_effect = result
                else:
                    provider.return_value = result
                status, body = self.request('GET', '/api/weather?latitude=30&longitude=-97')
                self.assertEqual(status, 502)
                self.assertEqual(json.loads(body), {'error': 'Weather service is unavailable. Try again later.'})

    def test_weather_requests_do_not_log_coordinates_or_postal_search(self):
        handler = object.__new__(server.Handler)
        handler.client_address = ('127.0.0.1', 12345)
        for path in ['/api/weather?latitude=12.3&longitude=-45.7', '/api/weather-locations?search=00000']:
            handler.path = path
            with patch.object(server.sys.stderr, 'write') as write:
                handler.log_message('"%s" %s %s', f'GET {path} HTTP/1.1', '200', '-')
            message = write.call_args.args[0]
            self.assertNotIn('latitude=', message)
            self.assertNotIn('00000', message)
            self.assertIn(path.split('?')[0], message)
        self.assertIn(('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)'), server.SECURITY_HEADERS)

    def test_snapshot_requires_current_revision(self):
        _, body = self.request('GET', '/api/snapshot')
        original = json.loads(body)
        snapshot = {
            'food': [{'id': 1, 'description': 'Test meal'}],
            'playlist': [{'id': 'example0001', 'completedDate': '2026-12-07'}]
        }
        self.assertEqual(self.request('POST', '/api/snapshot', {'snapshot': snapshot})[0], 428)
        status, body = self.request('POST', '/api/snapshot', {
            'snapshot': snapshot, 'baseUpdatedAt': original['updatedAt']
        })
        self.assertEqual(status, 200)
        updated = json.loads(body)['updatedAt']
        self.assertNotEqual(updated, original['updatedAt'])
        self.assertEqual(self.request('POST', '/api/snapshot', {
            'snapshot': {}, 'baseUpdatedAt': original['updatedAt']
        })[0], 409)
        self.assertEqual(server.read_snapshot(), (snapshot, updated))

    def test_simultaneous_writers_cannot_both_replace_snapshot(self):
        _, revision = server.read_snapshot()
        barrier = threading.Barrier(2)

        def write(number):
            barrier.wait(timeout=5)
            try:
                server.write_snapshot({'food': [{'id': number}]}, revision)
                return True
            except server.SnapshotConflict:
                return False

        with ThreadPoolExecutor(max_workers=2) as pool:
            self.assertEqual(sorted(pool.map(write, [1, 2])), [False, True])

    def test_malformed_snapshot_does_not_replace_data(self):
        original, revision = server.read_snapshot()
        status, _ = self.request('POST', '/api/snapshot', {
            'snapshot': {'food': 'not an array'}, 'baseUpdatedAt': revision
        })
        self.assertEqual(status, 400)
        self.assertEqual(server.read_snapshot(), (original, revision))

    def test_old_client_cannot_remove_nonempty_wellness_tables_even_at_current_revision(self):
        snapshot, revision = server.read_snapshot()
        snapshot['healthRecords'] = [health_record()]
        revision = server.write_snapshot(snapshot, revision)
        status, body = self.request('POST', '/api/snapshot', {
            'snapshot': {'food': []}, 'baseUpdatedAt': revision
        })
        self.assertEqual(status, 409)
        self.assertIn('Reload', json.loads(body)['error'])
        self.assertEqual(server.read_snapshot(), (snapshot, revision))
        # A current client can intentionally delete a record with its table present.
        self.assertEqual(self.request('POST', '/api/snapshot', {
            'snapshot': {'healthRecords': []}, 'baseUpdatedAt': revision
        })[0], 200)

    def test_invalid_health_files_and_dangling_habits_fail_before_snapshot_write(self):
        original, revision = server.read_snapshot()
        invalid = [
            {'habitEntries': [{'id': 'missing:2026-01-01', 'habitId': 'missing', 'date': '2026-01-01'}]},
            {'healthRecords': [{**health_record(), 'kind': []}]},
            {'healthRecords': [{**health_record(), 'date': '2026-02-30'}]}
        ]
        for change in [{'name': '../test.pdf'}, {'type': 'text/html'}, {'type': []},
                       {'dataUrl': health_record()['attachments'][0]['dataUrl'] + '\n'},
                       {'size': 2 * 1024 * 1024 + 1}, {'dataUrl': 'data:application/pdf;base64,PGh0bWw+'}]:
            record = health_record()
            record['attachments'][0].update(change)
            invalid.append({'healthRecords': [record]})
        for snapshot in invalid:
            with self.subTest(snapshot_kind=list(snapshot)):
                self.assertEqual(self.request('POST', '/api/snapshot', {
                    'snapshot': snapshot, 'baseUpdatedAt': revision
                })[0], 400)
                self.assertEqual(server.read_snapshot(), (original, revision))

    def test_coach_endpoint_validates_before_call_and_reports_upstream_failure_without_details(self):
        with patch.object(server, 'call_coach_ai', return_value='Take a comfortable break.') as provider:
            status, body = self.request('POST', '/api/coach', coach_payload())
            self.assertEqual(status, 200)
            self.assertEqual(json.loads(body), {'suggestion': 'Take a comfortable break.'})
            provider.assert_called_once_with(coach_payload()['summary'], coach_payload()['aiConfig'])
        with patch.object(server, 'call_coach_ai') as provider:
            for url in ['https://public.example/v1', 'http://8.8.8.8/v1']:
                self.assertEqual(self.request('POST', '/api/coach', coach_payload(url))[0], 400)
            payload = coach_payload()
            payload['summary']['healthRecords'] = ['must never be accepted']
            self.assertEqual(self.request('POST', '/api/coach', payload)[0], 400)
            provider.assert_not_called()
        with patch.object(server, 'call_coach_ai', side_effect=ValueError('private upstream details')):
            status, body = self.request('POST', '/api/coach', coach_payload())
            self.assertEqual(status, 502)
            self.assertNotIn(b'private upstream details', body)


class WellnessContractTests(unittest.TestCase):
    def test_allowed_image_types_require_matching_extensions_and_magic_bytes(self):
        for mime, extension, content in [
            ('image/png', 'png', b'\x89PNG\r\n\x1a\nfixture'),
            ('image/jpeg', 'jpg', b'\xff\xd8\xfffixture'),
            ('image/webp', 'webp', b'RIFF\x00\x00\x00\x00WEBPfixture')
        ]:
            file = {'name': 'fixture.' + extension, 'type': mime, 'size': len(content),
                    'dataUrl': 'data:' + mime + ';base64,' + base64.b64encode(content).decode()}
            with self.subTest(mime=mime):
                self.assertEqual(server.validate_health_attachment(file), len(content))
                with self.assertRaises(ValueError):
                    server.validate_health_attachment({**file, 'name': 'fixture.html'})
                wrong = b'not the declared file type'
                with self.assertRaises(ValueError):
                    server.validate_health_attachment({**file, 'size': len(wrong),
                        'dataUrl': 'data:' + mime + ';base64,' + base64.b64encode(wrong).decode()})

    def test_private_literal_addresses_only_and_no_url_credentials_or_parameters(self):
        for url in ['http://localhost:11434/v1', 'http://127.0.0.1/v1', 'http://10.2.3.4/v1',
                    'http://172.16.0.1/v1', 'https://192.168.100.10/v1', 'http://[::1]/v1',
                    'http://[fd00::1]/v1', 'http://[::ffff:192.168.100.10]/v1']:
            with self.subTest(url=url):
                server.validate_coach_request(coach_payload(url))
        for url in ['https://example.com/v1', 'http://public.example/v1', 'http://8.8.8.8/v1',
                    'http://169.254.169.254/v1', 'http://0.0.0.0/v1', 'http://172.32.0.1/v1',
                    'http://[::ffff:8.8.8.8]/v1', 'http://[fe80::1]/v1', 'file:///v1',
                    'http://user:pass@127.0.0.1/v1', 'http://@127.0.0.1/v1',
                    'http://127.0.0.1/v1?redirect=public', 'http://127.0.0.1/v1;extra',
                    'http://127.0.0.1/v1#extra', 'http://127.0.0.1:99999/v1']:
            with self.subTest(url=url), self.assertRaises(ValueError):
                server.validate_coach_request(coach_payload(url))

    def test_summary_rejects_personal_text_nonfinite_counts_and_invalid_ranges(self):
        for change in [{'notes': 'private'}, {'days': 8}, {'workoutDays': 8}, {'latestEnergy': 0},
                       {'latestStress': '2'}, {'latestSleepHours': 25}, {'mealLogDays': True},
                       {'timedWorkoutMinutes': float('nan')}, {'habitCompletions': 8}]:
            payload = coach_payload()
            payload['summary'].update(change)
            with self.subTest(change=list(change)), self.assertRaises(ValueError):
                server.validate_coach_request(payload)

    def test_real_upstream_redirect_is_blocked_without_following_it(self):
        requests = []

        class RedirectHandler(http.server.BaseHTTPRequestHandler):
            def do_POST(self):
                requests.append(self.path)
                self.rfile.read(int(self.headers['Content-Length']))
                self.send_response(307)
                self.send_header('Location', '/redirected')
                self.end_headers()

            def log_message(self, *args):
                pass

        httpd = http.server.ThreadingHTTPServer(('127.0.0.1', 0), RedirectHandler)
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            payload = coach_payload(f'http://127.0.0.1:{httpd.server_port}/v1')
            with self.assertRaisesRegex(ValueError, 'redirects are not allowed'):
                server.call_coach_ai(payload['summary'], payload['aiConfig'])
            self.assertEqual(requests, ['/v1/chat/completions'])
        finally:
            httpd.shutdown()
            thread.join()
            httpd.server_close()

    def test_completion_shape_and_total_attachment_budget_are_bounded(self):
        response = Mock()
        response.__enter__ = Mock(return_value=response)
        response.__exit__ = Mock(return_value=False)
        payload = coach_payload()
        for reply in [{}, {'choices': []}, {'choices': [{'message': {'content': ''}}]},
                      {'choices': [{'message': {'content': 'x' * 6001}}]}]:
            response.read.return_value = json.dumps(reply).encode()
            opener = Mock()
            opener.open.return_value = response
            with patch.object(server.urllib.request, 'build_opener', return_value=opener), \
                    self.assertRaises((ValueError, KeyError, IndexError)):
                server.call_coach_ai(payload['summary'], payload['aiConfig'])
        record = health_record()
        with patch.object(server, 'validate_health_attachment', return_value=2 * 1024 * 1024):
            with self.assertRaisesRegex(ValueError, '12 MB'):
                server.validate_wellness_snapshot({'healthRecords': [{**record, 'id': str(index)} for index in range(7)]})


class FoodEstimateTests(unittest.TestCase):
    def test_invalid_portion_stays_visible_as_an_unmatched_ingredient(self):
        with patch.object(server, 'get_usda_conn', return_value=None), \
                patch.object(server, 'online_lookup_ingredient') as lookup:
            items, totals, matched = server.ground_items_with_usda([
                {'name': 'Unknown portion', 'grams': float('nan')}
            ])
        self.assertEqual(items, [{'name': 'Unknown portion', 'grams': None, 'matchedFood': None}])
        self.assertIsNone(totals)
        self.assertEqual(matched, 0)
        lookup.assert_not_called()

    def estimate(self, matched_count, items):
        reply = {
            'description': 'Test meal', 'items': items,
            'calories': 600, 'protein': 30, 'carbs': 60, 'fat': 20
        }
        response = Mock()
        response.read.return_value = json.dumps({
            'choices': [{'message': {'content': json.dumps(reply)}}]
        }).encode()
        context = Mock()
        context.__enter__ = Mock(return_value=response)
        context.__exit__ = Mock(return_value=False)
        totals = {'calories': 100, 'protein': 5, 'carbs': 10, 'fat': 2}
        with patch.object(server.urllib.request, 'urlopen', return_value=context), \
                patch.object(server, 'ground_items_with_usda',
                             return_value=(items, totals if matched_count else None, matched_count)):
            return server.call_food_ai('data:image/jpeg;base64,test', {
                'baseUrl': 'http://example.invalid/v1', 'model': 'test'
            })

    def test_partial_match_preserves_whole_meal_estimate(self):
        result = self.estimate(1, [{'name': 'known', 'grams': 100}, {'name': 'unknown', 'grams': 100}])
        self.assertEqual(result['calories'], 600)
        self.assertEqual(result['source'], 'ai')
        self.assertEqual(result['matchedCount'], 1)

    def test_complete_match_uses_database_total(self):
        result = self.estimate(1, [{'name': 'known', 'grams': 100}])
        self.assertEqual(result['calories'], 100)
        self.assertEqual(result['source'], 'usda')

    def test_no_match_preserves_whole_meal_estimate(self):
        result = self.estimate(0, [{'name': 'unknown', 'grams': 100}])
        self.assertEqual(result['calories'], 600)
        self.assertEqual(result['source'], 'ai')


if __name__ == '__main__':
    unittest.main()