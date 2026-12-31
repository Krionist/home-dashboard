import type { W, Widget } from './config';

// What "＋ Widget" offers for every type. The compiler refuses a missing type, so a new widget is always on the list.
// '' or 0 = has to be filled in first: the form then shows it as JSON instead of adding it right away.
export const STARTERS: { [T in Widget['type']]: W<T> } = {
  'clock-weather': { type: 'clock-weather', entity: '' },
  search: { type: 'search', bangs: [] },
  bookmarks: { type: 'bookmarks', title: 'Könyvjelzők', groups: [{ title: '', links: [{ title: '', url: '' }] }] },
  monitor: { type: 'monitor', title: 'Szolgáltatások', sites: [{ title: '', url: '' }] },
  iframe: { type: 'iframe', title: 'Oldal', url: '' },
  radar: { type: 'radar', title: 'Radar', lat: 0, lon: 0 },
  rss: { type: 'rss', title: 'Hírek', mode: 'merged', feeds: [{ name: '', url: '' }] },
  'ha-entities': { type: 'ha-entities', title: 'Entitások', entities: [] }, // filled with the ✎ list editor
  calendar: { type: 'calendar', title: 'Naptár', entities: [{ id: '', label: '' }] },
  'calendar-board': { type: 'calendar-board', title: 'Nagy naptár', tasks: true },
  longhorn: { type: 'longhorn', title: 'Longhorn' },
  linkwarden: { type: 'linkwarden', title: 'Linkwarden', entity: '' },
  waqi: { type: 'waqi', title: 'Levegőminőség', lat: 0, lon: 0 },
  camera: { type: 'camera', title: 'Kamera', entities: [''] },
  climate: { type: 'climate', title: 'Klíma', entities: [] }, // ✎
  servers: { type: 'servers', title: 'Szerverek', servers: [{ name: '', status: '', cpu: '', mem: '' }] },
  pihole: { type: 'pihole', title: 'Pi-hole', switch: '', status: '', domains: '', ads: '', percent: '' },
  torrent: { type: 'torrent', title: 'Torrent', status: '', active: '', down: '', up: '' },
  purifier: { type: 'purifier', title: 'Légtisztító', fan: '', pm25: '', filter: '' },
  washer: { type: 'washer', title: 'Mosógép', status: '', program: '', remaining: '', total: '', door: '', start: '', pause: '', stop: '' },
  ups: { type: 'ups', title: 'UPS', status: '', charge: '', load: '', input: '', output: '' },
  power: { type: 'power', title: 'Fogyasztás', switch: '', power: '', current: '', voltage: '', energy: '' },
  'ha-button': { type: 'ha-button', title: 'Home Assistant' },
  devices: { type: 'devices', title: 'Eszközök', devices: [] }, // ✎
  forecast: { type: 'forecast', title: 'Előrejelzés', entity: '' },
  'temp-chart': { type: 'temp-chart', title: 'Hőmérséklet', entities: [''] },
  'todo-due': { type: 'todo-due', title: 'Határidők', entities: [''] },
  sparky: { type: 'sparky', title: 'Kalória' },
  k8s: { type: 'k8s', title: 'Kubernetes' },
  jellyfin: { type: 'jellyfin', title: 'Jellyfin' },
  lubelogger: { type: 'lubelogger', title: 'Autó emlékeztetők' },
  car: { type: 'car', title: 'Autó' },
  'car-stats': { type: 'car-stats', title: 'Autó statisztika' },
  'car-km': { type: 'car-km', title: 'Km-állás' },
  'car-log': { type: 'car-log', title: 'Bejegyzések' },
  'car-todo': { type: 'car-todo', title: 'Autó teendők', entity: '' },
  'vikunja-list': { type: 'vikunja-list', title: 'Minden feladat' },
  'vikunja-kanban': { type: 'vikunja-kanban', title: 'Tábla' },
  network: { type: 'network', title: 'Hálózat', nodes: [{ name: '', kind: 'router' }] },
};

export const needsSetup = (w: Widget) => /""|:0[,}]/.test(JSON.stringify(w));

export type Sketch = 'list' | 'lines' | 'bars' | 'month' | 'board' | 'gauge' | 'map' | 'image' | 'search' | 'clock' | 'nodes' | 'tiles' | 'button' | 'car' | 'form';

// drawing and one-line description in the add pop-up; also complete by type
export const ABOUT: { [T in Widget['type']]: [Sketch, string] } = {
  'clock-weather': ['clock', 'Óra, dátum és az aktuális időjárás'],
  search: ['search', 'Webes keresőmező gyorsparancsokkal'],
  bookmarks: ['tiles', 'Linkek csoportokban, ikonokkal'],
  monitor: ['list', 'Elérhető-e egy weboldal vagy szolgáltatás'],
  iframe: ['image', 'Bármilyen weboldal beágyazva'],
  radar: ['map', 'Csapadékradar térképen, animálva'],
  rss: ['list', 'Hírcsatornák egyben vagy fülekre bontva'],
  'ha-entities': ['list', 'Home Assistant entitások állapota és kapcsolói'],
  calendar: ['month', 'Kis havi naptár, csak olvasható'],
  'calendar-board': ['month', 'Szerkeszthető havi és heti naptár, húzható események'],
  longhorn: ['gauge', 'Longhorn tárhely és kötetek'],
  linkwarden: ['list', 'Linkwarden gyűjtemények és friss mentések'],
  waqi: ['gauge', 'Levegőminőség index a megadott helyen'],
  camera: ['image', 'Kamerák képe'],
  climate: ['gauge', 'Klíma, fűtés, termosztát vezérlése'],
  servers: ['bars', 'Szerverek CPU, memória és lemez terhelése'],
  pihole: ['gauge', 'Pi-hole reklámszűrés állapota és kapcsolója'],
  torrent: ['bars', 'qBittorrent sebesség és aktív letöltések'],
  purifier: ['gauge', 'Légtisztító vezérlése, PM2.5 és szűrő'],
  washer: ['gauge', 'Mosógép programja, fázisa, hőfoka és hátralévő ideje'],
  ups: ['gauge', 'Szünetmentes táp töltöttség és terhelés'],
  power: ['gauge', 'Okoskonnektor fogyasztása és kapcsolója'],
  'ha-button': ['button', 'Gomb, amely megnyitja a Home Assistantot'],
  devices: ['bars', 'Telefonok, órák, tabletek akkumulátora'],
  forecast: ['lines', 'Órás és napi időjárás-előrejelzés'],
  'temp-chart': ['lines', 'Hőmérsékletek 24 órás grafikonon'],
  'todo-due': ['list', 'Lejárt és közelgő teendők'],
  sparky: ['gauge', 'Napi kalória és felvitt ételek'],
  k8s: ['tiles', 'Kubernetes node-ok és hibás podok'],
  jellyfin: ['image', 'Mi megy most a Jellyfinen'],
  lubelogger: ['list', 'Esedékes autós emlékeztetők'],
  car: ['car', 'Az autó rajza és rendszáma'],
  'car-stats': ['lines', 'Megtett km és költségek grafikonon'],
  'car-km': ['form', 'Km-óra állás gyors rögzítése'],
  'car-log': ['form', 'Szerviz, tankolás és egyéb autós bejegyzések'],
  'car-todo': ['list', 'Az autó teendői, bejegyzéssé alakíthatók'],
  'vikunja-list': ['list', 'Minden nyitott Vikunja-feladat egy listában'],
  'vikunja-kanban': ['board', 'Vikunja-projekt oszlopai, húzható feladatokkal'],
  network: ['nodes', 'Hálózati térkép eszközökkel és állapottal'],
};

export const titleOf = (w: Widget): string => ('title' in w && w.title) || (w.type === 'search' ? 'Kereső' : w.type === 'clock-weather' ? 'Óra és időjárás' : w.type);
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// every word occurs in the title, type or description; case and accents don't matter
export function finds(w: Widget, query: string): boolean {
  const hay = fold(`${titleOf(w)} ${w.type} ${ABOUT[w.type][1]}`);
  return fold(query).split(/\s+/).every(q => hay.includes(q));
}
