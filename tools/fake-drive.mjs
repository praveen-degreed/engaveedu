// A small stand-in for Google Drive, for tests only. Run `node tools/fake-drive.mjs 8099` to use it with a development build.
import http from 'node:http';
export function fakeDrive() {
  const s = { files: new Map(), sessions: new Map(), token: 'good', fail: null, log: [], n: 0, clock: 0 };
  /** What is inside a folder in the bin is in the bin too. */
  const gone = (f) => !!f.trashed || (f.parents ?? []).some((p) => s.files.has(p) && gone(s.files.get(p)));
  const view = (f) => ({
    id: f.id,
    name: f.name,
    trashed: gone(f),
    modifiedTime: f.modifiedTime,
    appProperties: f.appProperties ?? {},
    parents: f.parents,
  });
  s.server = http.createServer((q, r) => {
    const parts = [];
    q.on('data', (c) => parts.push(c));
    q.on('end', () => {
      const body = Buffer.concat(parts);
      const u = new URL(q.url, 'http://x');
      const p = u.pathname;
      const id = p.split('/files/')[1];
      const send = (code, o, h = {}) => {
        r.writeHead(code, { 'Content-Type': 'application/json', ...h });
        r.end(Buffer.isBuffer(o) ? o : JSON.stringify(o));
      };
      s.log.push(`${q.method} ${p}`);
      if (q.headers.authorization !== `Bearer ${s.token}`) return send(401, { error: { code: 401 } });
      const bad = s.fail?.(q.method, p, u);
      if (bad) return send(bad.status, { error: { errors: [{ reason: bad.reason }] } });
      const stamp = () => new Date(Date.UTC(2026, 0, 1) + ++s.clock * 1000).toISOString();
      if (p.startsWith('/session/')) {
        const m = s.sessions.get(p.slice(9));
        const f = m.id ? s.files.get(m.id) : { id: `f${++s.n}` };
        Object.assign(f, m.meta, { content: body, modifiedTime: stamp() });
        s.files.set(f.id, f);
        return send(200, { id: f.id });
      }
      if (p.startsWith('/upload/')) {
        const k = String(++s.n);
        s.sessions.set(k, { id, meta: JSON.parse(body) });
        return send(200, {}, { Location: `http://${q.headers.host}/session/${k}` });
      }
      if (q.method === 'POST') {
        const f = { id: `f${++s.n}`, parents: ['root'], ...JSON.parse(body), modifiedTime: stamp() };
        s.files.set(f.id, f);
        return send(200, { id: f.id });
      }
      if (q.method === 'PATCH') {
        const f = s.files.get(id);
        if (!f) return send(404, {});
        const { appProperties, ...x } = JSON.parse(body || '{}');
        Object.assign(f, x);
        if (appProperties) f.appProperties = { ...f.appProperties, ...appProperties };
        const to = u.searchParams.get('addParents');
        if (to) {
          f.parents = [...f.parents.filter((x) => !u.searchParams.get('removeParents')?.split(',').includes(x)), to];
          if (f.parents.length > 1) return send(403, {});
        }
        return send(200, { id });
      }
      if (id) {
        const f = s.files.get(id);
        return !f ? send(404, {}) : u.searchParams.get('alt') ? send(200, f.content) : send(200, view(f));
      }
      const text = u.searchParams.get('q');
      const parent = /'([^']+)' in parents/.exec(text)?.[1];
      const role = /value='([^']+)'/.exec(text)?.[1];
      const all = [...s.files.values()].filter(
        (f) => !gone(f) && (!parent || f.parents?.includes(parent)) && (!role || f.appProperties?.ev === role),
      );
      const from = Number(u.searchParams.get('pageToken') ?? 0);
      const size = s.page ?? 1000;
      send(200, {
        files: all.slice(from, from + size).map(view),
        ...(all.length > from + size && { nextPageToken: String(from + size) }),
      });
    });
  });
  return s;
}
if (process.argv[1]?.endsWith('fake-drive.mjs')) {
  const s = fakeDrive();
  s.server.listen(Number(process.argv[2] ?? 8099), '127.0.0.1');
  setInterval(() => {
    if (s.log.length)
      console.log(
        s.log.splice(0).join('\n'),
        '\n files:',
        [...s.files.values()].map((f) => `${f.name}${f.content ? ` ${f.content.length}b` : ''}`).join(' | '),
      );
  }, 2000);
}
