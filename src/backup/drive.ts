/** A small Google Drive client. It only ever sees files this app made (scope drive.file). No React Native imports, so it is tested in Node. */
export type DriveProblem = 'offline' | 'signin' | 'permission' | 'full' | 'setup' | 'busy' | 'missing' | 'other';
export class DriveError extends Error {
  constructor(
    public problem: DriveProblem,
    detail = '',
  ) {
    super(detail || problem);
    this.name = 'DriveError';
  }
}
export interface DriveFile {
  id: string;
  name: string;
  trashed?: boolean;
  modifiedTime?: string;
  appProperties?: Record<string, string>;
  parents?: string[];
}
export interface Auth {
  /** fresh: throw away the old token first */ token(fresh: boolean): Promise<string>;
}
type FetchLike = (
  url: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string | Uint8Array<ArrayBuffer> },
) => Promise<{
  ok: boolean;
  status: number;
  headers: { get(n: string): string | null };
  text(): Promise<string>;
  arrayBuffer(): Promise<ArrayBuffer>;
}>;
const FOLDER = 'application/vnd.google-apps.folder';
const FIELDS = 'id,name,trashed,modifiedTime,appProperties,parents';

function problemOf(status: number, body: string): DriveProblem {
  let reason = '';
  try {
    const e = JSON.parse(body).error;
    reason = [e?.errors?.[0]?.reason, e?.status, ...(e?.details ?? []).map((d: { reason?: string }) => d.reason)]
      .filter(Boolean)
      .join(' ');
  } catch {
    /* not JSON */
  }
  if (status === 401) return 'signin';
  if (/storageQuota/i.test(reason)) return 'full';
  if (/accessNotConfigured|SERVICE_DISABLED/i.test(reason)) return 'setup';
  if (status === 429 || status >= 500 || /rateLimit/i.test(reason)) return 'busy';
  if (status === 403) return 'permission';
  return status === 404 ? 'missing' : 'other';
}
export class Drive {
  constructor(
    private auth: Auth,
    private fetch: FetchLike,
    private base = 'https://www.googleapis.com',
  ) {}
  private async call(
    url: string,
    init: { method?: string; headers?: Record<string, string>; body?: string | Uint8Array<ArrayBuffer> } = {},
  ) {
    for (let again = false; ; again = true) {
      const token = await this.auth.token(again);
      let r: Awaited<ReturnType<FetchLike>>;
      try {
        r = await this.fetch(url.startsWith('http') ? url : this.base + url, {
          ...init,
          headers: { ...init.headers, Authorization: `Bearer ${token}` },
        });
      } catch (e) {
        throw new DriveError('offline', String(e));
      }
      if (r.ok) return r;
      if (r.status === 401 && !again) continue; // the token lasts about an hour, so one retry with a new one is normal
      const body = await r.text().catch(() => '');
      throw new DriveError(problemOf(r.status, body), `${r.status} ${body.slice(0, 200)}`);
    }
  }
  async list(q: string): Promise<DriveFile[]> {
    const out: DriveFile[] = [];
    let page = '';
    do {
      const r = JSON.parse(
        await (
          await this.call(
            `/drive/v3/files?q=${encodeURIComponent(`${q} and trashed = false`)}&fields=${encodeURIComponent(`nextPageToken,files(${FIELDS})`)}&pageSize=1000${page && `&pageToken=${encodeURIComponent(page)}`}`,
          )
        ).text(),
      );
      out.push(...r.files);
      page = r.nextPageToken ?? '';
    } while (page);
    return out;
  }
  /** Files of one role, such as 'data'. Newest first. */
  async byRole(role: string): Promise<DriveFile[]> {
    return (await this.list(`appProperties has { key='ev' and value='${role}' }`)).sort((a, b) =>
      (b.modifiedTime ?? '').localeCompare(a.modifiedTime ?? ''),
    );
  }
  inFolder(id: string) {
    return this.list(`'${id}' in parents`);
  }
  /** null when it was deleted or put in the bin. */
  async get(id: string): Promise<DriveFile | null> {
    try {
      const f: DriveFile = JSON.parse(
        await (await this.call(`/drive/v3/files/${id}?fields=${encodeURIComponent(FIELDS)}`)).text(),
      );
      return f.trashed ? null : f;
    } catch (e) {
      if (e instanceof DriveError && e.problem === 'missing') return null;
      throw e;
    }
  }
  async folder(name: string, role: string, parent?: string): Promise<string> {
    const r = await this.call('/drive/v3/files?fields=id', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        mimeType: FOLDER,
        appProperties: { ev: role },
        ...(parent && { parents: [parent] }),
      }),
    });
    return JSON.parse(await r.text()).id;
  }
  rename(id: string, name: string) {
    return this.patch(id, { name });
  }
  /** Moves a folder with all that is in it, and names it. */
  async move(id: string, name: string, to: string) {
    const from = ((await this.get(id))?.parents ?? []).filter((p) => p !== to);
    await this.patch(
      id,
      { name },
      `&addParents=${encodeURIComponent(to)}${from.length ? `&removeParents=${encodeURIComponent(from.join(','))}` : ''}`,
    );
  }
  /** Puts it in Drive's bin, where the owner can take it back for 30 days. */
  async bin(id: string) {
    try {
      await this.patch(id, { trashed: true });
    } catch (e) {
      if (!(e instanceof DriveError && e.problem === 'missing')) throw e;
    }
  }
  private patch(id: string, body: object, more = '') {
    return this.call(`/drive/v3/files/${id}?fields=id${more}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }
  /** Creates or replaces a file. Drive swaps the content only when all of it has arrived, so a broken upload never damages the old one. */
  async put(f: {
    id?: string;
    parent: string;
    name: string;
    type: string;
    props: Record<string, string>;
    bytes: Uint8Array<ArrayBuffer>;
  }): Promise<string> {
    const start = await this.call(`/upload/drive/v3/files${f.id ? `/${f.id}` : ''}?uploadType=resumable&fields=id`, {
      method: f.id ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': f.type },
      body: JSON.stringify({
        name: f.name,
        appProperties: f.props,
        ...(!f.id && { parents: [f.parent], mimeType: f.type }),
      }),
    });
    const to = start.headers.get('location');
    if (!to) throw new DriveError('other', 'Drive gave no upload address');
    return JSON.parse(
      await (await this.call(to, { method: 'PUT', headers: { 'Content-Type': f.type }, body: f.bytes })).text(),
    ).id;
  }
  async read(id: string): Promise<Uint8Array> {
    return new Uint8Array(await (await this.call(`/drive/v3/files/${id}?alt=media`)).arrayBuffer());
  }
}
