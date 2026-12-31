"""python test_caldav.py: conversions, then every write against a tiny in-memory CalDAV server"""
import hashlib
import re
import threading
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from zoneinfo import ZoneInfo

import caldav
from caldav import DavError

caldav.LOCAL = ZoneInfo('Europe/Budapest')
wrap = lambda body: f'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:x\r\nBEGIN:VEVENT\r\nUID:u\r\nDTSTAMP:20260101T000000Z\r\n{body}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n'
js = lambda body, a='2026-03-01', b='2026-04-30': caldav.to_json(wrap(body).encode(), date.fromisoformat(a), date.fromisoformat(b))
span = lambda es: sorted((e['start'], e['end']) for e in es)

assert span(js('SUMMARY:a\r\nDTSTART;VALUE=DATE:20260310')) == [('2026-03-10', '2026-03-11')]
assert span(js('DTSTART;VALUE=DATE:20260310\r\nDTEND;VALUE=DATE:20260313')) == [('2026-03-10', '2026-03-13')]
assert span(js('DTSTART:20260310T090000\r\nDURATION:PT90M')) == [('2026-03-10T08:00:00Z', '2026-03-10T09:30:00Z')]  # floating = local
weekly = js('DTSTART;TZID=Europe/Budapest:20260322T090000\r\nDTEND;TZID=Europe/Budapest:20260322T100000\r\nRRULE:FREQ=WEEKLY;COUNT=2')
assert span(weekly) == [('2026-03-22T08:00:00Z', '2026-03-22T09:00:00Z'), ('2026-03-29T07:00:00Z', '2026-03-29T08:00:00Z')]  # across the DST change
assert all(e['recurring'] for e in weekly)

store, log = {}, []
etag = lambda b: '"' + hashlib.md5(b).hexdigest() + '"'
fail_delete = []


class Dav(BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def go(self):
        body = self.rfile.read(int(self.headers.get('Content-Length') or 0))
        log.append((self.command, self.path))
        p, cur = self.path, store.get(self.path)
        out = lambda code, b=b'', h={}: (self.send_response(code), [self.send_header(k, v) for k, v in h.items()], self.send_header('Content-Length', str(len(b))), self.end_headers(), self.wfile.write(b))
        ms = lambda rs: out(207, ('<multistatus xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav" xmlns:A="http://apple.com/ns/ical/">' + ''.join(
            f'<response><href>{h}</href><propstat><prop>{x}</prop><status>HTTP/1.1 200 OK</status></propstat></response>' for h, x in rs) + '</multistatus>').encode())
        if self.headers.get('Authorization') != caldav.AUTH: return out(401)
        if self.command == 'PROPFIND':
            if b'current-user-principal' in body: return ms([(p, '<current-user-principal><href>/p/me/</href></current-user-principal>')])
            if b'calendar-home-set' in body: return ms([(p, '<C:calendar-home-set><href>/dav/me/</href></C:calendar-home-set>')])
            cal = lambda n, extra='': (f'/dav/me/{n}/', f'<displayname>{n}</displayname><resourcetype><collection/><C:calendar/></resourcetype><A:calendar-color>#11223344</A:calendar-color>{extra}')
            return ms([('/dav/me/', '<resourcetype><collection/></resourcetype>'), cal('a'), cal('b'),
                       cal('ro', '<current-user-privilege-set><privilege><read/></privilege></current-user-privilege-set>'),
                       cal('todo', '<C:supported-calendar-component-set><C:comp name="VTODO"/></C:supported-calendar-component-set>')])
        if self.command == 'REPORT':
            return ms([(k, f'<getetag>{etag(v)}</getetag><C:calendar-data><![CDATA[{v.decode()}]]></C:calendar-data>') for k, v in store.items() if k.startswith(p)])
        im, inm = self.headers.get('If-Match'), self.headers.get('If-None-Match')
        if (im and (not cur or im != etag(cur))) or (inm and cur): return out(412)
        if self.command == 'PUT': store[p] = body; return out(201)
        if not cur: return out(404)
        if self.command == 'GET': return out(200, cur, {'ETag': etag(cur)})
        if fail_delete and fail_delete[0] == p: return out(500)
        del store[p]; out(204)
    do_PROPFIND = do_REPORT = do_GET = do_PUT = do_DELETE = go


srv = ThreadingHTTPServer(('127.0.0.1', 0), Dav)
threading.Thread(target=srv.serve_forever, daemon=True).start()
caldav.URL = f'http://127.0.0.1:{srv.server_port}/dav/'


def refused(code, fn, *a):
    try:
        fn(*a)
    except DavError as e:
        assert e.code == code, (e.code, str(e))
        return
    raise AssertionError('not refused')


get = lambda: caldav.events('2026-03-01', '2026-04-01')
ref = lambda e, **k: {**e, **k}
assert [(c['name'], c['color'], c['writable']) for c in caldav.calendars().values()] == [('a', '#112233', True), ('b', '#112233', True), ('ro', '#112233', False)]
A, B = '/dav/me/a/', '/dav/me/b/'
new = {'cal': A, 'title': ' Fogorvos ', 'allDay': False, 'start': '2026-03-10T08:00:00.000Z', 'end': '2026-03-10T09:00:00.000Z', 'location': 'Bp', 'description': 'x\ny'}
caldav.create(new)
e, = get()['events']
assert (e['title'], e['start'], e['location'], e['description'], e['cal'], e['recurring']) == ('Fogorvos', '2026-03-10T08:00:00Z', 'Bp', 'x\ny', A, False)

# keeps what the form does not know about, and the event's own time zone
k = A + 'x%40y.ics'
store.clear()
store[k] = wrap('SUMMARY:s\r\nX-FOO:bar\r\nATTENDEE:mailto:a@b.c\r\nDTSTART;TZID=Europe/Budapest:20260310T090000\r\nDTEND;TZID=Europe/Budapest:20260310T100000\r\nBEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:-PT15M\r\nEND:VALARM').encode()
e, = get()['events']
caldav.update(ref(e, start='2026-03-31T07:00:00Z', end='2026-03-31T08:00:00Z'))
t = store[k].decode()
assert all(x in t for x in ('X-FOO:bar', 'ATTENDEE:mailto:a@b.c', 'BEGIN:VALARM', 'TZID=Europe/Budapest:20260331T090000')), t
refused(409, caldav.update, e)  # stale version
refused(409, caldav.delete, e)
e, = get()['events']
caldav.update(ref(e, allDay=True, start='2026-03-12', end='2026-03-14', location=''))
e, = get()['events']
assert (e['allDay'], e['start'], e['end']) == (True, '2026-03-12', '2026-03-14')

# to another calendar; when the original cannot go, the copy is removed again
fail_delete.append(k)
refused(502, caldav.update, ref(e, to=B))
assert list(store) == [k]
fail_delete.clear()
caldav.update(ref(e, to=B))
assert len(store) == 1 and next(iter(store)).startswith(B)
e, = get()['events']

n = len(log)
for bad in ('../b/x.ics', 'x/y.ics', '..', '%2e%2e', 'a%2Fb', '', None, 'a b'):
    refused(400, caldav.delete, ref(e, name=bad))
refused(400, caldav.delete, ref(e, cal='/dav/other/'))
refused(400, caldav.delete, ref(e, etag='"a"\r\nX: y'))
refused(403, caldav.create, {**new, 'cal': '/dav/me/ro/'})
refused(400, caldav.create, {**new, 'title': ' '})
refused(400, caldav.create, {**new, 'end': '2026-03-09T00:00:00Z'})
refused(400, caldav.create, {**new, 'start': 5})
assert len(log) == n  # none of these reached the server

caldav.delete(e)
assert not store
store[A + 'r.ics'] = wrap('DTSTART:20260310T090000Z\r\nRRULE:FREQ=DAILY;COUNT=3').encode()
store[A + 'bad.ics'] = b'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nDTSTART:nonsense\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n'
r = get()
assert len(r['events']) == 3 and r['skipped'] == 1, r
refused(400, caldav.update, r['events'][0])
refused(400, caldav.delete, r['events'][0])
refused(400, caldav.events, '2026-01-01', '2026-12-31')
refused(400, caldav.events, 'x', 'y')
print('ok')
