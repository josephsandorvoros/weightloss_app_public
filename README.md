# Transformation Tracker

Single-user workout, nutrition and progress tracker. The browser stores data
in IndexedDB and syncs a snapshot to SQLite. Named video playlists have
independent checkmarks. The default starter playlist is empty.

## Run locally

Use Python 3.12 and run `python3 server.py`, then open `http://localhost:9020`.
No Python packages are required. The server listens on all interfaces.
Only loopback clients can access the app by default. Keep port 9020 firewalled.

```sh
python3 -m unittest discover -s tests
node --test tests/test_frontend.js
docker build -t transformation-tracker .
```

## Docker Compose and GitHub Container Registry

[Compose](compose.yaml) pulls `ghcr.io/josephsandorvoros/weightloss_app_public`.
The [workflow](.github/workflows/container.yml) tests pull requests and publishes
Linux amd64 images from `main` after tests and a container health check. Tags
are `latest` and the full Git commit SHA. Use a tested SHA for staging or rollback.
If the package is private, grant the destination read access or make the
sanitized package public in GitHub's package settings.

```sh
docker compose pull
docker compose up -d --wait
docker compose ps
```

The database lives on the `tracker-data` volume. Compose publishes `9020:9020`
for an external reverse proxy. Restrict the host port to that proxy and set
`TRACKER_TRUSTED_API_CLIENT_IPS` as below. Direct requests from other peers
return 403, including static files and the private playlist.
Use `docker compose down` without `--volumes` to preserve data. If publishing
fails, check the Actions test and build logs and package write permissions.

## Coolify

1. Create a Docker Compose application from `/compose.yaml` and set `TRACKER_TAG`
   to the published commit SHA, or select the same GHCR image and tag directly.
   Leave domains unset until an authenticated staging route is ready. Use one
   replica, internal port `9020`, and the image's loopback health check.
   For an external proxy, set **Ports Mappings** to `9020:9020` on direct
   image deployments; **Ports Exposes** alone is internal to Docker.
   Compose already publishes this port and mounts persistent storage;
   for a direct image deployment add a volume at `/app/data`,
   writable by UID:GID `10001:10001`. Start with an empty staging volume.
2. **Require authentication on every route**, including scripts and `/api/`.
   The app has no sign-in and all trusted clients share one snapshot.
   Disable unauthenticated alternate domains and shared proxy caching.
3. Set `TRACKER_TRUSTED_API_CLIENT_IPS` at runtime to `127.0.0.1,::1`
   plus the exact stable IP of the immediate authenticated proxy, separated
   by commas. This is a peer allowlist, not user authentication. Test that
   unauthenticated requests are denied and authenticated sync works.
4. Verify a test entry survives redeployment. For production, use a separate
   volume. Sync and close clients, stop the old writer and back up SQLite
   before transferring `tracker.db` privately into `/app/data`. Check
   `PRAGMA integrity_check` and ownership before starting. Keep the old
   database offline for rollback. Never run two writers during cutover.

### Optional private starter catalog

Keep the original `js/playlistData.js` outside this checkout. It defines
`const STARTER_PLAYLIST = [...]`; use only trusted JavaScript. If converting
an HTML export, run `python3 scripts/import_playlist.py INPUT.html OUTPUT.js`
with an output path outside the repository. Preserve the original video IDs
so existing progress still matches.

1. Transfer the file privately to the Coolify **destination host**, for
   example `/srv/tracker-private/playlistData.js`. Allow UID 10001 to read it.
2. In persistent storage, add a read-only **single-file bind mount** from
   that existing host file to `/app/js/playlistData.js`. Do not mount the
   whole JS directory. The Docker equivalent is:

   ```sh
   --mount type=bind,src=/srv/tracker-private/playlistData.js,dst=/app/js/playlistData.js,readonly
   ```

3. Redeploy, verify the playlist in a fresh authenticated browser, and
   confirm that anonymous requests to `/js/playlistData.js` are blocked.
   The file stays out of Git and the image, but is delivered to browsers
   and cached for offline use. Keep a separate private backup of it.

Never commit databases, personal exports, API keys or private catalogs.
JSON exports and browser storage may include sensitive records. Use a
dedicated authenticated origin and trusted devices only.

## Notices

Application code: personal use only. Third-party materials retain their own terms.
Dexie.js 3.2.6 is distributed under [Apache 2.0](js/vendor/LICENSE-Apache-2.0.txt).
See the [exercise credits](assets/exercises/credits.json) for individual
sources and modifications, including [CC BY-SA 4.0](assets/exercises/LICENSE-CC-BY-SA-4.0.txt)
illustrations. Generated artwork is identified separately; no open license
is asserted for those images.
