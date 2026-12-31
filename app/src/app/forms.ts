import type { Widget } from './config';
import { STARTERS } from './starters';

type Row = Record<string, unknown>;
export interface Field { key: string; label: string; kind?: 'number' | 'url'; options?: Record<string, string>; optional?: boolean }
// a list of objects; `name` = field shown on the closed row, `make` builds a row from the text typed into the add box
export interface Rows { key: string; label: string; name: string; add: string; make: (text: string) => Row; fields: Field[]; hint?: string; rows?: Rows }
export interface Form { fields?: Field[]; rows?: Rows }

// "example.com" → "https://example.com"; proxied paths ("/reddit/…") and full URLs stay
export const toUrl = (s: string) => (/^(\/|[a-z][a-z0-9+.-]*:\/\/|mailto:)/i.test(s) ? s : 'https://' + s);
export const siteName = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, '') || url; } catch { return url; } };

// undefined = blank or not valid: clears an optional field, leaves a required one as it was
export function parseField(f: Field, raw: string): string | number | undefined {
  const s = raw.trim();
  if (!s) return undefined;
  if (f.kind === 'number') return Number.isInteger(+s) && +s > 0 ? +s : undefined;
  return f.kind === 'url' ? toUrl(s) : s;
}

const site = (text: string) => { const url = toUrl(text); return { title: siteName(url), url }; };
const NAME: Field = { key: 'title', label: 'Név' };
const URL_: Field = { key: 'url', label: 'URL', kind: 'url' };
const ICON: Field = { key: 'icon', label: 'Ikon (dashboard-icons név, üresen a névből)', optional: true };

// what ✎ offers beyond the title and the JSON; a type that is not here has only those
export const FORMS: Partial<Record<Widget['type'], Form>> = {
  bookmarks: {
    rows: {
      key: 'groups', label: 'Csoportok', name: 'title', add: '＋ új csoport neve', make: title => ({ title, links: [] }), fields: [NAME],
      rows: { key: 'links', label: 'Linkek', name: 'title', add: '＋ új link: URL', make: site, fields: [NAME, URL_, ICON] },
    },
  },
  rss: {
    fields: [
      { key: 'mode', label: 'Nézet', options: { merged: 'összevont', tabs: 'füles' } },
      { key: 'limit', label: 'Hírek száma (alap: 15)', kind: 'number', optional: true },
    ],
    rows: {
      key: 'feeds', label: 'Hírcsatornák', name: 'name', add: '＋ új csatorna: URL', make: t => { const { title, url } = site(t); return { name: title, url }; },
      hint: 'Külső oldal csak akkor tölt be, ha engedi (CORS); különben az nginx/feeds.conf-ba is fel kell venni.',
      fields: [
        { key: 'name', label: 'Név' }, URL_,
        { key: 'tab', label: 'Fül (azonos nevűek egy fülre kerülnek)', optional: true },
        { key: 'icon', label: 'Ikon', optional: true, options: { news: 'újság', hn: 'Hacker News', yt: 'YouTube', film: 'film', tv: 'tévé', lobster: 'Lobsters' } },
      ],
    },
  },
  monitor: {
    rows: {
      key: 'sites', label: 'Oldalak', name: 'title', add: '＋ új oldal: URL', make: site,
      fields: [NAME, URL_, { key: 'checkUrl', label: 'Ellenőrzött URL, ha más', kind: 'url', optional: true }, ICON,
        { key: 'queue', label: 'Letöltési sor', optional: true, options: { sonarr: 'Sonarr', radarr: 'Radarr' } }],
    },
  },
  search: {
    rows: {
      key: 'bangs', label: 'Gyorsparancsok', name: 'shortcut', add: '＋ új parancs, pl. !w', make: shortcut => ({ shortcut, url: 'https://duckduckgo.com/?q={QUERY}' }),
      fields: [{ key: 'shortcut', label: 'Parancs' }, { ...URL_, label: 'URL ({QUERY} = a keresett szöveg)' }],
    },
  },
};

export function formOf(type: Widget['type']): Form {
  const s = STARTERS[type], f = FORMS[type];
  const title: Field[] = 'title' in s ? [{ key: 'title', label: 'Cím', optional: type === 'bookmarks' || type === 'ha-button' }] : [];
  return { ...f, fields: [...title, ...(f?.fields ?? [])] };
}
