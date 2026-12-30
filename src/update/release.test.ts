import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isNewer, readRelease } from './release';

const file = (name: string) => ({
  browser_download_url: `https://github.com/praveen-degreed/engaveedu/releases/download/v2.3.0/${name}`,
});

test('a version is compared by number, not by letters', () => {
  assert.equal(isNewer('2.10.0', '2.9.9'), true);
  assert.equal(isNewer('v3.0.0', '2.9.9'), true);
  assert.equal(isNewer('2.2.1', '2.2.0'), true);
  assert.equal(isNewer('2.2.0', '2.2.0'), false);
  assert.equal(isNewer('2.1.9', '2.2.0'), false);
  assert.equal(isNewer('test', '2.2.0'), false);
});

test('a release is offered only when its app file is there', () => {
  assert.deepEqual(readRelease({ tag_name: 'v2.3.0', assets: [file('notes.txt'), file('EngaVeedu-v2.3.0.apk')] }), {
    version: '2.3.0',
    url: file('EngaVeedu-v2.3.0.apk').browser_download_url,
  });
  assert.equal(readRelease({ tag_name: 'v2.3.0', assets: [] }), null);
});

test('an app file from anywhere else is never offered', () => {
  const bad = { browser_download_url: 'https://example.com/EngaVeedu-v2.3.0.apk' };
  assert.equal(readRelease({ tag_name: 'v2.3.0', assets: [bad] }), null);
});

test('an answer that is not a release is ignored', () => {
  for (const x of [null, 'busy', { message: 'rate limit' }, { tag_name: 'latest', assets: [file('a.apk')] }])
    assert.equal(readRelease(x), null);
});

test('the size and checksum are kept, and a checksum that is not SHA-256 is left out', () => {
  const sha256 = 'a1'.repeat(32);
  const read = (x: object) => readRelease({ tag_name: 'v2.3.0', assets: [{ ...file('a.apk'), ...x }] });
  assert.deepEqual(read({ size: 48, digest: `sha256:${sha256}` }), {
    version: '2.3.0',
    url: file('a.apk').browser_download_url,
    size: 48,
    sha256,
  });
  assert.equal(read({ digest: 'md5:1234' })?.sha256, undefined);
});
