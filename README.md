# Home Dashboard

A self-hosted start page for a home lab, driven by Home Assistant. It is an Angular single-page app served by nginx. nginx also proxies the third-party APIs and keeps their tokens on the server, and a small Python sidecar fetches the Reddit feeds.

Everything on the page comes from one `config.json`: tabs, columns and widgets. Most widgets read live state from Home Assistant over its websocket API. They are animated SVGs rather than plain lists.

## Widgets

| Type | What it shows |
|---|---|
| `clock-weather` | Clock, weather, and the sun's position across the day |
| `search` | Search box with `!bang` shortcuts |
| `bookmarks` | Grouped links with brand icons |
| `rss` | RSS/Atom, Reddit (via the sidecar) and Jellyfin feeds, merged or in tabs. CVE feeds get severity and affected-tech badges |
| `calendar` | Month grid built from HA calendars and to-do lists |
| `linkwarden` | Latest links plus one tab per collection, from a HA sensor |
| `waqi` | Air quality index |
| `ha-entities` | Any HA entities as rows (bars, sparklines, flags) or tiles |
| `camera` | HA camera snapshots, cached by nginx |
| `climate` | ACs and thermostats with +/− and mode buttons. Animates only while actually heating or cooling |
| `purifier` | Air purifier with PM2.5, filter life and preset modes |
| `washer` | Washing machine: phase, program, temperature, spin speed, drying, time left, door and start/pause/stop buttons |
| `ups` | NUT UPS: power flow, battery, load, voltages |
| `power` | Smart-plug power draw with a 24 h chart |
| `devices` | Phone and tablet batteries |
| `ha-button` | Large link to Home Assistant with connection status |
| `network` | Home-lab map: routers, servers, NAS, UPS power lines, NVR and cameras. Click a Proxmox node to see its VMs and containers |
| `servers` | Proxmox / Synology CPU, RAM, disks |
| `monitor` | Up/down checks for web services |
| `pihole`, `torrent`, `longhorn` | Pi-hole, qBittorrent and Longhorn status |
| `iframe` | Embed any page |
| `forecast` | Hourly + daily forecast chart; `mode: rain` shows the next 24 h of precipitation |
| `temp-chart` | Several temperature sensors overlaid on one 24 h chart, optional humidity bar |
| `todo-due` | Late and upcoming to-do items (Vikunja), tap to complete |
| `vikunja-list` | Every open Vikunja task in one list: add, edit, complete, delete (needs the HA login) |
| `vikunja-kanban` | One Vikunja project's kanban columns with a project switcher; drag tasks between columns |
| `calendar-board` | Month/week calendar over CalDAV: add, edit, delete and drag events; also shows read-only HA calendars and Vikunja due dates |
| `k8s` | Kubernetes nodes (CPU, RAM, pod count) and unhealthy pods, via a read-only ServiceAccount |
| `jellyfin` | What is playing on Jellyfin right now, with progress |
| `lubelogger` | LubeLogger reminders per car, most urgent first, and the odometer |
| `car` | LubeLogger car: figure with the licence plate |
| `car-stats` | Its km and cost as line charts, enlarged on hover |
| `car-km` | Quick odometer entry (needs the HA login) |
| `car-log` | All its records in one list with search and type filter, and a form to add one (needs the HA login) |
| `car-todo` | Open items of an HA to-do list; tick them off or, with a `car-log` on the page, turn them into a record |

Any widget can take `"url"`: tapping it outside its own buttons opens that page.

## Editing

✏️ (nav, or the button under the tablet page) turns on edit mode: move (↑↓←→), set up (✎) or remove (✕) widgets, and add one per column, either a copy of any widget already in the config or raw JSON. ✎ edits the title of any widget, the groups and links of `bookmarks`, the feeds, sites and bangs of `rss`, `monitor` and `search`, the items of `ha-entities`, `climate` and `devices`, and everything else as JSON (forms: `app/src/app/forms.ts`). The bar at the bottom renames, reorders, deletes and adds tabs and picks their icon and column layout (with fewer columns, the widgets of the dropped ones move to the bottom of the last). Saving PUTs `config.json` to the sidecar, which accepts it only with a token Home Assistant accepts and writes it to the Longhorn PVC (previous version kept as `config.json.bak`). The ConfigMap only seeds the PVC on first start.

## Tablet (`/tablet`)

`config.json` → `tablet` is a separate page for a wall tablet in Fully Kiosk Browser (enable *JavaScript Interface* and *Keep Screen On*) or FreeKiosk (set `brightness.freekiosk: {}` and turn on its REST API with remote control; brightness and wake go through `http://127.0.0.1:8080`). It sets brightness by `sun.sun`, switches to a dim clock on black overnight (`brightness.nightClock`), and shows the doorbell camera full screen on a ring (`doorbell`). `weatherAlert` pops up storm/hail/downpour/wind warnings from the hourly forecast on both views. Plain Chromium on a Raspberry Pi with a DDC/CI HDMI panel: run `scripts/ddc_brightness.py` as root (same REST subset, calls `ddcutil setvcp 10`) and set `brightness.freekiosk: {}`.

The background is an animated SVG scene that follows the real weather from HA: season, day/dusk/night, clouds, rain, snow, fog, lightning and wind. To preview a combination, add `?scene=winter,night,snowy` to the URL.

Holidays add to that scene (`app/src/app/holiday.ts`): fireworks for New Year's Eve, New Year's Day and the evening of August 20, tree lights at Christmas (from December 20), Easter eggs, pumpkins and bats, All Saints' candles, hearts, and bunting on March 15, May 1, August 20 and October 23. On December 31 a pill counts down to midnight, in the last two hours it becomes a big animated banner above the widgets, the last minute fills the screen, then five minutes of fireworks follow (tap to close); the tablet's night clock waits until 0:30. Preview with `?now=2026-12-31T23:59:30` (any date). In the tablet's eco mode there is no background, so only the countdown and the midnight fireworks show.

## Layout

```
app/        Angular app (widgets in src/app/widgets, config schema in src/app/config.ts)
nginx/      nginx config template: SPA, API proxies, camera cache, RSS feed routes
sidecar/    Python helper: Reddit JSON and /up checks, on 127.0.0.1:8082 inside the pod
deploy/     Kubernetes Namespace, Deployment and Service
.github/    CI: builds both images to ghcr.io when a v* tag is pushed
```

## Configuration

Copy `app/public/config.example.json` to `app/public/config.json` and edit it. The real `config.json` is git-ignored and never baked into the image; in Kubernetes it is mounted from a ConfigMap.

- `haUrl`: your Home Assistant URL. The browser logs in with HA's normal OAuth flow, so no token is needed in the config.
- `pages[].columns[]`: `size: "small"` (300 px) or `"full"`, each with a list of `widgets`. The per-widget fields are typed in `app/src/app/config.ts`.

Secrets are environment variables, never part of the config:

| Variable | Used for |
|---|---|
| `WAQI_TOKEN` | Air-quality API ([aqicn.org/data-platform/token](https://aqicn.org/data-platform/token/)) |
| `JELLYFIN_TOKEN` | Jellyfin API key (Dashboard → API Keys) |
| `VIKUNJA_TOKEN` | Vikunja API token (Settings → API Tokens). nginx does not start when it is unset |
| `CALDAV_URL`, `CALDAV_USER`, `CALDAV_PASSWORD` | CalDAV server for `calendar-board` (sidecar, own Secret `home-dashboard-caldav`, optional). `CALDAV_IP`: connect to this address instead of resolving the name |
| `HA_UPSTREAM` | HA base URL that nginx proxies camera snapshots to |

## Development

Requires Node 20.19+ or 22.12+.

```sh
cd app
npm ci
printf 'WAQI_TOKEN=...\nJELLYFIN_TOKEN=...\n' > .env   # git-ignored; the dev proxy reads it
npx ng serve                                           # http://localhost:4200
npx ng test --watch=false
```

For the Reddit feeds, also run the sidecar: `pip install -r sidecar/requirements.txt && python sidecar/app.py`. The dev proxy in `app/proxy.conf.mjs` mirrors the nginx routes.

## Deployment (Kubernetes)

Pushing a version tag builds and pushes both images through `.github/workflows/images.yml`, tagged with the version and `latest`:

- `ghcr.io/krionist/home-dashboard`: nginx and the app
- `ghcr.io/krionist/home-dashboard-sidecar`

```sh
git tag v1.0.0 && git push origin v1.0.0
```

First install:

```sh
kubectl create namespace home-dashboard
kubectl -n home-dashboard create secret generic home-dashboard-secrets --from-env-file=app/.env
kubectl -n home-dashboard create configmap home-dashboard-config --from-file=config.json=app/public/config.json
kubectl apply -f deploy/home-dashboard.yaml
```

The Service is a MetalLB `LoadBalancer` with a fixed IP. Change the `metallb.io/loadBalancerIPs` annotation to match your network.

After a config change, or to pull a new image:

```sh
kubectl -n home-dashboard create configmap home-dashboard-config --from-file=config.json=app/public/config.json \
  --dry-run=client -o yaml | kubectl apply -f -
kubectl -n home-dashboard rollout restart deploy/home-dashboard
```
