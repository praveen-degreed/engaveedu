const PAGE = 'https://github.com/praveen-degreed/engaveedu/releases/';

export interface Release {
  version: string;
  /** the app file on our own release page */ url: string;
}

const parts = (v: string) => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v)?.slice(1).map(Number);

/** False when one of them is not a plain version such as 2.10.0. */
export function isNewer(version: string, than: string): boolean {
  const a = parts(version);
  const b = parts(than);
  if (!a || !b) return false;
  const i = a.findIndex((n, k) => n !== b[k]);
  return i >= 0 && a[i] > b[i];
}

/** Reads GitHub's answer. Null while a release has no app file yet, because there is nothing to install. */
export function readRelease(answer: unknown): Release | null {
  const { tag_name: tag, assets } = (answer ?? {}) as { tag_name?: unknown; assets?: unknown };
  if (typeof tag !== 'string' || !parts(tag) || !Array.isArray(assets)) return null;
  const url = assets
    .map((a) => (a as { browser_download_url?: unknown } | null)?.browser_download_url)
    .find((u): u is string => typeof u === 'string' && u.startsWith(`${PAGE}download/`) && u.endsWith('.apk'));
  return url ? { version: tag.replace(/^v/, ''), url } : null;
}
