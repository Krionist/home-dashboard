// LubeLogger (auth off; nginx /lubelogger/ allows GET, plus record adds with a HA token) → per car: odometer + reminders, most urgent first
type Vehicle = { id: number; year: number; make: string; model: string; soldDate: string; licensePlate?: string };
type Reminder = { description: string; urgency: string; metric: string; dueDays: string; dueDistance: string };

export type Car = { id: number; name: string; km: number; reminders: { text: string; due: string; lvl: string }[] };

const ORDER = ['PastDue', 'VeryUrgent', 'Urgent', 'NotUrgent'];
const LVL: Record<string, string> = { PastDue: 'bad', VeryUrgent: 'bad', Urgent: 'warn', NotUrgent: 'ok' };

// metric says what the reminder counts: Date → days, Odometer → km, Both → whichever LubeLogger flagged
export function dueText(r: Reminder): string {
  const d = Number(r.dueDays), km = Number(r.dueDistance);
  const days = d < 0 ? `${-d} napja lejárt` : d === 0 ? 'ma' : `${d} nap múlva`;
  const dist = km < 0 ? `${(-km).toLocaleString('hu-HU')} km-rel túl` : `${km.toLocaleString('hu-HU')} km múlva`;
  return r.metric === 'Date' ? days : r.metric === 'Odometer' ? dist : `${days} · ${dist}`;
}

export function toCar(v: Vehicle, km: number, reminders: Reminder[]): Car {
  return {
    id: v.id, name: `${v.make} ${v.model}`, km,
    reminders: [...reminders].sort((a, b) => ORDER.indexOf(a.urgency) - ORDER.indexOf(b.urgency) || Number(a.dueDays) - Number(b.dueDays))
      .map(r => ({ text: r.description, due: dueText(r), lvl: LVL[r.urgency] ?? 'ok' })),
  };
}

async function get(p: string) {
  const r = await fetch('/lubelogger/api/' + p);
  if (!r.ok) throw new Error(`lubelogger ${p} ${r.status}`);
  return r.json();
}

export async function loadCars(): Promise<Car[]> {
  const vehicles: Vehicle[] = (await get('vehicles')).filter((v: Vehicle) => !v.soldDate);
  return Promise.all(vehicles.map(async v => {
    const [km, rem] = await Promise.all([get(`vehicle/odometerrecords/latest?vehicleId=${v.id}`), get(`vehicle/reminders?vehicleId=${v.id}`)]);
    return toCar(v, Number(km) || 0, rem);
  }));
}

// ---- car tab: all record types in one list, metrics from them, and adding new ones ----
export const KINDS = { service: 'Szerviz', repair: 'Javítás', upgrade: 'Fejlesztés', gas: 'Tankolás', tax: 'Adó' } as const;
export type Kind = keyof typeof KINDS;
type RawRecord = { id: string; date: string; odometer?: string; description?: string; notes?: string | null; cost?: string; fuelConsumed?: string };
export type Rec = { key: string; kind: Kind; date: string; text: string; notes: string; km: number; cost: number }; // date: yyyy-mm-dd, km 0 = none
export type Reading = { date: string; km: number };
export type CarLog = { id: number; name: string; year: number; plate: string; records: Rec[]; readings: Reading[] };

// ponytail: the server's culture is en-US (MM/dd/yyyy); anything else but ISO is an error instead of a wrong date
export function isoDate(s: string): string {
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (us) return `${us[3]}-${us[1].padStart(2, '0')}-${us[2].padStart(2, '0')}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  throw new Error(`ismeretlen dátum: ${s}`);
}

export const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function toRec(kind: Kind, r: RawRecord): Rec {
  return {
    key: `${kind}-${r.id}`, kind, date: isoDate(r.date), notes: r.notes ?? '', km: Number(r.odometer) || 0, cost: Number(r.cost) || 0,
    text: kind === 'gas' ? `${Number(r.fuelConsumed).toLocaleString('hu-HU')} liter` : r.description ?? '',
  };
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

// every word of the query occurs in the record (text, note, type, date as 2026.08.04, km, cost); case and accents don't matter
export function matches(r: Rec, query: string): boolean {
  const hay = fold([r.text, r.notes, KINDS[r.kind], r.date.replaceAll('-', '.'), r.km || '', r.cost].join(' '));
  return fold(query).split(/\s+/).every(w => hay.includes(w));
}

// odometer on a day, interpolated between the readings around it (readings sorted by date)
export function kmAt(readings: Reading[], day: string): number {
  const next = readings.findIndex(r => r.date > day);
  if (next === 0) return readings[0].km;
  if (next < 0) return readings.at(-1)?.km ?? 0;
  const a = readings[next - 1], b = readings[next];
  return a.km + (b.km - a.km) * (Date.parse(day) - Date.parse(a.date)) / (Date.parse(b.date) - Date.parse(a.date));
}

export function carStats(log: Pick<CarLog, 'records' | 'readings'>, now: Date) {
  const today = localDay(now), jan1 = `${now.getFullYear()}-01-01`;
  const d30 = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30));
  const km = kmAt(log.readings, today);
  const since = (day: string) => Math.max(0, Math.round(km - kmAt(log.readings, day)));
  const cost = (day: string) => log.records.filter(r => r.date >= day && r.date <= today).reduce((s, r) => s + r.cost, 0);
  return { km: Math.round(km), km30: since(d30), kmYear: since(jan1), cost30: cost(d30), costYear: cost(jan1), costAll: cost('') };
}

export type TrendPoint = { date: string; v: number; note?: string };
export type Trend = { label: string; unit: 'km' | 'Ft'; value: number; hint: string; step: boolean; points: TrendPoint[] }; // step: value jumps at a point (costs) instead of sloping to it

// the six metrics as lines; each one ends today at the metric's value
export function carTrends(log: Pick<CarLog, 'records' | 'readings'>, now: Date): Trend[] {
  const s = carStats(log, now), today = localDay(now), jan1 = `${now.getFullYear()}-01-01`;
  const d30 = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 30));
  const past = log.records.filter(r => r.date <= today);
  const km = (from: string): TrendPoint[] => {
    const base = from ? kmAt(log.readings, from) : 0;
    const byDay = new Map(log.readings.filter(r => r.date > from && r.date <= today).map(r => [r.date, r.km - base])); // last reading of a day wins
    if (from) byDay.set(from, 0);
    if (!byDay.has(today)) byDay.set(today, s.km - base);
    return [...byDay].map(([date, v]) => ({ date, v: Math.round(v) })).sort((a, b) => a.date.localeCompare(b.date));
  };
  const cost = (from: string): TrendPoint[] => {
    const days = new Map<string, { sum: number; notes: string[] }>();
    for (const r of past) if (r.date >= from && r.cost) {
      const d = days.get(r.date) ?? { sum: 0, notes: [] };
      d.sum += r.cost; d.notes.push(r.text);
      days.set(r.date, d);
    }
    let v = 0;
    const pts: TrendPoint[] = [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, d]) => ({ date, v: (v += d.sum), note: `${d.notes.join(', ')}: ${d.sum.toLocaleString('hu-HU')} Ft` }));
    const start = from || pts[0]?.date || today;
    if (pts[0]?.date !== start) pts.unshift({ date: start, v: 0 });
    if (pts.at(-1)!.date !== today) pts.push({ date: today, v });
    return pts;
  };
  const approx = 'a bejegyzések óraállásaiból becsülve', net = 'vételár nélkül, összeadódva';
  return [
    { label: 'km-óra', unit: 'km', value: s.km, hint: 'rögzített óraállások', step: false, points: km('') },
    { label: 'km 30 nap', unit: 'km', value: s.km30, hint: approx, step: false, points: km(d30) },
    { label: 'km idén', unit: 'km', value: s.kmYear, hint: approx, step: false, points: km(jan1) },
    { label: 'költés 30 nap', unit: 'Ft', value: s.cost30, hint: net, step: true, points: cost(d30) },
    { label: 'költés idén', unit: 'Ft', value: s.costYear, hint: net, step: true, points: cost(jan1) },
    { label: 'költés összesen', unit: 'Ft', value: s.costAll, hint: net, step: true, points: cost('') },
  ];
}

// round axis steps (1/2/5 × 10ⁿ) covering min..max
export function niceTicks(min: number, max: number): number[] {
  const raw = (max - min || Math.abs(max) || 1) / 3, pow = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].find(m => m * pow >= raw)! * pow);
  const lo = Math.floor(min / step), hi = Math.max(lo + 1, Math.ceil(max / step));
  return Array.from({ length: hi - lo + 1 }, (_, i) => (lo + i) * step);
}

export async function loadCarLog(): Promise<CarLog> {
  // ponytail: the first unsold car; add a picker when there is a second one
  const v: Vehicle | undefined = (await get('vehicles')).find((x: Vehicle) => !x.soldDate);
  if (!v) throw new Error('nincs autó a LubeLoggerben');
  const [odo, ...lists] = await Promise.all(['odometer', ...Object.keys(KINDS)].map(k => get(`vehicle/${k}records?vehicleId=${v.id}`) as Promise<RawRecord[]>));
  const records = (Object.keys(KINDS) as Kind[]).flatMap((k, i) => lists[i].map(r => toRec(k, r)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.km - a.km);
  const readings = [...odo.map(r => ({ date: isoDate(r.date), km: Number(r.odometer) || 0 })), ...records.map(({ date, km }) => ({ date, km }))]
    .filter(r => r.km > 0).sort((a, b) => a.date.localeCompare(b.date) || a.km - b.km);
  return { id: v.id, name: `${v.make} ${v.model}`, year: v.year, plate: v.licensePlate ?? '', records, readings };
}

export type RecordForm = { kind: Kind; date: string; km: string; cost: string; text: string; liters: string; full: boolean; missed: boolean; notes: string };

function num(s: string, what: string, min: number, int = false): string {
  const n = Number(s.replace(/\s/g, '').replace(',', '.'));
  if (!s.trim() || !Number.isFinite(n) || n < min || (int && !Number.isInteger(n))) throw new Error(`Hibás ${what}`);
  return String(n);
}

// what the add endpoint wants (all strings, decimal point); throws the message to show when a field is wrong
export function toPayload(f: RecordForm): Record<string, string> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) throw new Error('Hibás dátum');
  if (f.kind !== 'gas' && !f.text.trim()) throw new Error('Hiányzik a leírás');
  return {
    date: f.date, cost: num(f.cost, 'összeg', 0), notes: f.notes.trim(),
    ...(f.kind !== 'tax' && { odometer: num(f.km, 'km-állás', 1, true) }),
    ...(f.kind === 'gas'
      ? { fuelConsumed: num(f.liters, 'literszám', 0.01), isFillToFull: String(f.full), missedFuelUp: String(f.missed), startingSoc: '0', endingSoc: '0' }
      : { description: f.text.trim() }),
  };
}

type Token = () => Promise<string>;

async function post(path: string, token: Token, body: Record<string, string>) {
  const r = await fetch('/lubelogger/api/vehicle/' + path, {
    method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await token()}` },
  });
  const res = await r.json().catch(() => null);
  if (r.status === 401) throw new Error('HA bejelentkezés kell a mentéshez');
  if (!r.ok || !res?.success) throw new Error(res?.message || `mentés sikertelen (${r.status})`);
}

export async function addRecord(vehicleId: number, f: RecordForm, token: Token) {
  await post(`${f.kind}records/add?vehicleId=${vehicleId}`, token, toPayload(f));
}

export async function addOdometer(vehicleId: number, km: string, token: Token) {
  await post(`odometerrecords/add?vehicleId=${vehicleId}`, token, { date: localDay(new Date()), odometer: num(km, 'km-állás', 1, true) });
}
