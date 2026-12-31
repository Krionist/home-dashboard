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
