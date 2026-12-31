"""Calendar events over CalDAV (Synology Calendar), as JSON for the calendar-board widget. app.py checks the HA token first.
CALDAV_URL, CALDAV_USER, CALDAV_PASSWORD; CALDAV_IP (optional): connect here, but still verify the certificate for CALDAV_URL's name."""
import base64
import http.client
import os
import re
import socket
import time
import uuid
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urljoin, urlsplit
from zoneinfo import ZoneInfo

import recurring_ical_events
from icalendar import Calendar, Event

URL, IP = os.environ.get('CALDAV_URL', ''), os.environ.get('CALDAV_IP', '')
AUTH = 'Basic ' + base64.b64encode(f"{os.environ.get('CALDAV_USER', '')}:{os.environ.get('CALDAV_PASSWORD', '')}".encode()).decode()
LOCAL = ZoneInfo(os.environ.get('TZ') or 'UTC')  # for events stored without a time zone
MAX_DAYS, CAL_TTL = 62, 600
D, C, A = '{DAV:}', '{urn:ietf:params:xml:ns:caldav}', '{http://apple.com/ns/ical/}'
NAME = re.compile(r"[\w.~%@+=:,!$&'()*;-]+")
cals_cache = {'at': 0.0, 'cals': {}}


class DavError(Exception):
    def __init__(self, code: int, msg: str):
        super().__init__(msg)
        self.code = code


def request(method: str, path: str, body: bytes = b'', headers: dict | None = None):
    """-> (status, headers, body). Redirects are not followed, so the password never leaves for another host."""
    u = urlsplit(URL)
    conn = (http.client.HTTPSConnection if u.scheme == 'https' else http.client.HTTPConnection)(u.hostname, u.port, timeout=15)
    if IP:
        conn._create_connection = lambda addr, *a, **k: socket.create_connection((IP, addr[1]), *a, **k)
    try:
        conn.request(method, path, body or None, {'Authorization': AUTH, **(headers or {})})
        r = conn.getresponse()
        return r.status, r.headers, r.read()
    except OSError as e:
        raise DavError(502, f'A naptárszerver nem érhető el: {e}')
    finally:
        conn.close()


def check(status: int):
    if status in (401, 403):
        raise DavError(502, 'A naptárszerver elutasította a belépést vagy a műveletet')
    if status in (409, 412):
        raise DavError(409, 'Az esemény közben máshol módosult')
    if status == 404:
        raise DavError(409, 'Az esemény már nem létezik')
    if status >= 300:
        raise DavError(502, f'A naptárszerver válasza: {status}')


def multistatus(method: str, path: str, xml: str, depth: str):
    """-> [(path, prop element)] of the 200 propstats"""
    status, _, body = request(method, path, xml.encode(), {'Depth': depth, 'Content-Type': 'application/xml; charset=utf-8'})
    check(status)
    out = []
    for r in ET.fromstring(body).iter(D + 'response'):
        href = urlsplit(r.findtext(D + 'href', '')).path
        for ps in r.iter(D + 'propstat'):
            if ' 200 ' in ps.findtext(D + 'status', '') + ' ':
                out.append((href, ps.find(D + 'prop')))
    return out


def propfind(path: str, props: str, depth: str = '0'):
    return multistatus('PROPFIND', path, '<propfind xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav" xmlns:A="http://apple.com/ns/ical/">'
                       f'<prop>{props}</prop></propfind>', depth)


def href_in(found, tag: str) -> str:
    for _, p in found:
        h = p.find(f'{tag}/{D}href')
        if h is not None and h.text:
            return urlsplit(h.text).path
    return ''


def calendars() -> dict[str, dict]:
    if not URL:
        raise DavError(503, 'A naptár nincs beállítva (home-dashboard-caldav Secret)')
    if time.time() - cals_cache['at'] < CAL_TTL:
        return cals_cache['cals']
    root = urlsplit(URL).path or '/'
    principal = href_in(propfind(root, '<current-user-principal/>'), D + 'current-user-principal') or root
    home = href_in(propfind(principal, '<C:calendar-home-set/>'), C + 'calendar-home-set') or principal
    cals = {}
    for path, p in propfind(home, '<displayname/><resourcetype/><current-user-privilege-set/><A:calendar-color/><C:supported-calendar-component-set/>', '1'):
        comps = [c.get('name') for c in p.iter(C + 'comp')]
        if p.find(f'{D}resourcetype/{C}calendar') is None or (comps and 'VEVENT' not in comps):
            continue
        privs = {x.tag for x in p.iterfind(f'{D}current-user-privilege-set/{D}privilege/*')}
        color = (p.findtext(A + 'calendar-color') or '').strip()
        cals[path] = {'id': path, 'name': p.findtext(D + 'displayname') or path.rstrip('/').rsplit('/', 1)[-1],
                      'color': color[:7] if re.match(r'#[0-9a-fA-F]{6}', color) else '',
                      'writable': not privs or bool(privs & {D + 'write', D + 'all', D + 'write-content'})}
    cals_cache.update(at=time.time(), cals=cals)
    return cals


def aware(d: datetime) -> datetime:
    return d if d.tzinfo else d.replace(tzinfo=LOCAL)


def iso(d) -> str:
    return aware(d).astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ') if isinstance(d, datetime) else d.isoformat()


def is_recurring(cal: Calendar) -> bool:
    evs = cal.walk('VEVENT')
    return len(evs) != 1 or any(k in evs[0] for k in ('RRULE', 'RDATE', 'RECURRENCE-ID'))


def to_json(ics: bytes, frm: date, to: date) -> list[dict]:
    """occurrences in [frm, to); all-day ends are exclusive, as in iCalendar"""
    cal = Calendar.from_ical(ics)
    rec, out = is_recurring(cal), []
    for e in recurring_ical_events.of(cal).between(frm, to):
        start, end = e['DTSTART'].dt, None
        if 'DTEND' in e:
            end = e['DTEND'].dt
        elif 'DURATION' in e:
            end = start + e['DURATION'].dt
        all_day = not isinstance(start, datetime)
        if all_day and (end is None or end <= start):
            end = start + timedelta(days=1)
        out.append({'title': str(e.get('SUMMARY', '')), 'allDay': all_day, 'start': iso(start), 'end': iso(end or start), 'recurring': rec,
                    'location': str(e.get('LOCATION', '')), 'description': str(e.get('DESCRIPTION', ''))})
    return out


def events(frm: str, to: str) -> dict:
    try:
        a, b = date.fromisoformat(frm), date.fromisoformat(to)
    except ValueError:
        raise DavError(400, 'from és to: YYYY-MM-DD')
    if not timedelta(0) < b - a <= timedelta(days=MAX_DAYS):
        raise DavError(400, f'legfeljebb {MAX_DAYS} nap kérhető')
    a, b = a - timedelta(days=1), b + timedelta(days=1)  # whatever time zone the browser is in
    xml = ('<C:calendar-query xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav"><prop><getetag/><C:calendar-data/></prop><C:filter><C:comp-filter name="VCALENDAR">'
           f'<C:comp-filter name="VEVENT"><C:time-range start="{a:%Y%m%d}T000000Z" end="{b:%Y%m%d}T000000Z"/></C:comp-filter></C:comp-filter></C:filter></C:calendar-query>')
    out, skipped, failed = [], 0, []
    cals = calendars()
    for cid, c in cals.items():
        try:
            found = multistatus('REPORT', cid, xml, '1')
        except (DavError, ET.ParseError):
            failed.append(c['name'])
            continue
        for path, p in found:
            data = p.findtext(C + 'calendar-data')
            if not data:
                continue
            try:
                for e in to_json(data.encode(), a, b):
                    out.append({**e, 'cal': cid, 'name': path.rsplit('/', 1)[-1], 'etag': p.findtext(D + 'getetag') or ''})
            except Exception:  # one malformed entry must not hide the rest
                skipped += 1
    return {'calendars': list(cals.values()), 'events': out, 'skipped': skipped, 'failed': failed}


def when(b: dict):
    try:
        if b.get('allDay'):
            s, e = date.fromisoformat(b['start']), date.fromisoformat(b['end'])
        else:
            s, e = (datetime.fromisoformat(b[k]).astimezone(timezone.utc) for k in ('start', 'end'))
    except (KeyError, TypeError, ValueError):
        raise DavError(400, 'hibás időpont')
    if e < s or (b.get('allDay') and e == s):
        raise DavError(400, 'a vége nem lehet a kezdés előtt')
    return s, e


def apply(ev: Event, b: dict):
    """write the form's fields into ev, leaving everything else (alarms, attendees, …) alone"""
    title = str(b.get('title') or '').strip()
    if not title or len(title) > 500:
        raise DavError(400, 'a cím kötelező, legfeljebb 500 karakter')
    s, e = when(b)
    old = ev['DTSTART'].dt if 'DTSTART' in ev else None
    if isinstance(s, datetime) and isinstance(old, datetime) and old.tzinfo:
        s, e = s.astimezone(old.tzinfo), e.astimezone(old.tzinfo)  # stay in the event's own time zone
    for k in ('DTSTART', 'DTEND', 'DURATION', 'DTSTAMP', 'LAST-MODIFIED'):
        ev.pop(k, None)
    ev.add('DTSTART', s)
    ev.add('DTEND', e)
    for k, v in (('SUMMARY', title), ('LOCATION', str(b.get('location') or '')), ('DESCRIPTION', str(b.get('description') or ''))):
        if v != str(ev.get(k, '')):
            ev.pop(k, None)
            if v:
                ev.add(k, v)
    now = datetime.now(timezone.utc)
    ev.add('DTSTAMP', now)
    ev.add('LAST-MODIFIED', now)


def writable(cid) -> str:
    c = calendars().get(cid) if isinstance(cid, str) else None
    if not c:
        raise DavError(400, 'ismeretlen naptár')
    if not c['writable']:
        raise DavError(403, 'ez a naptár csak olvasható')
    return cid


def locate(b: dict) -> str:
    """path of an existing entry; only plain names inside a discovered calendar"""
    name = b.get('name')
    if not isinstance(name, str) or not NAME.fullmatch(name) or name in ('.', '..') or re.search(r'%(2f|5c|2e)', name, re.I):
        raise DavError(400, 'hibás esemény')
    if not b.get('etag') or not isinstance(b['etag'], str) or re.search(r'[\r\n]', b['etag']):
        raise DavError(400, 'hiányzó verzió')
    return urljoin(writable(b.get('cal')), './' + name)


def put(path: str, cal: Calendar, cond: dict):
    status, _, _ = request('PUT', path, cal.to_ical(), {'Content-Type': 'text/calendar; charset=utf-8', **cond})
    check(status)


def load(b: dict) -> tuple[str, Calendar]:
    path = locate(b)
    status, headers, body = request('GET', path)
    check(status)
    if headers.get('ETag') and headers['ETag'] != b['etag']:
        raise DavError(409, 'Az esemény közben máshol módosult')
    cal = Calendar.from_ical(body)
    if is_recurring(cal):
        raise DavError(400, 'ismétlődő esemény itt nem módosítható')
    return path, cal


def create(b: dict):
    cid, uid, cal, ev = writable(b.get('cal')), str(uuid.uuid4()), Calendar(), Event()
    cal.add('PRODID', '-//home-dashboard//calendar-board//HU')
    cal.add('VERSION', '2.0')
    ev.add('UID', uid)
    apply(ev, b)
    cal.add_component(ev)
    put(f'{cid.rstrip("/")}/{uid}.ics', cal, {'If-None-Match': '*'})


def update(b: dict):
    path, cal = load(b)
    apply(cal.walk('VEVENT')[0], b)
    to = b.get('to') or b['cal']
    if to == b['cal']:
        return put(path, cal, {'If-Match': b['etag']})
    new = f'{writable(to).rstrip("/")}/{uuid.uuid4()}.ics'  # copy first: a failure can leave the original, never nothing
    put(new, cal, {'If-None-Match': '*'})
    try:
        check(request('DELETE', path, headers={'If-Match': b['etag']})[0])
    except DavError:
        request('DELETE', new)
        raise


def delete(b: dict):
    path, _ = load(b)
    check(request('DELETE', path, headers={'If-Match': b['etag']})[0])
