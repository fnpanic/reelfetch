// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { isNewer, parseRelease } from '../src/shared/update';
import { mimeForExt } from '../src/shared/detect';

describe('updates', () => {
  it('compares versions numerically', () => {
    expect(isNewer('1.10.0', '1.9.3')).toBe(true);
    expect(isNewer('1.2', '1.2.0')).toBe(false);
    expect(isNewer('1.2.0', '1.2.1')).toBe(false);
    expect(isNewer('2.0.0', '1.99.99')).toBe(true);
  });

  it('accepts only well-formed release data', () => {
    const sha = 'a'.repeat(64);
    expect(parseRelease({ version: '1.2.0', zip: 'reelfetch-chrome-1.2.0.zip', sha256: sha.toUpperCase(), setup: 'ReelFetch-Setup-1.2.0.exe' })).toEqual({
      version: '1.2.0',
      zip: 'reelfetch-chrome-1.2.0.zip',
      sha256: sha,
      setup: 'ReelFetch-Setup-1.2.0.exe',
    });
    expect(parseRelease({ version: 'latest' })).toBeNull();
    expect(parseRelease(null)).toBeNull();
    // Paths must stay on the update server.
    expect(parseRelease({ version: '1.2.0', setup: '../evil.exe', zip: 'https://x/y.zip' })).toMatchObject({ setup: undefined, zip: undefined });
  });
});

describe('download MIME types', () => {
  // Untyped blobs are sniffed as text/plain and Chrome then saves "clip.mp4" as "clip.txt".
  it('maps every output extension to a media type', () => {
    for (const [ext, mime] of [['mp4', 'video/mp4'], ['m4a', 'audio/mp4'], ['webm', 'video/webm'], ['mkv', 'video/x-matroska'], ['mp3', 'audio/mpeg'], ['ts', 'video/mp2t'], ['vtt', 'text/vtt'], ['ogg', 'audio/ogg'], ['wav', 'audio/wav']])
      expect(mimeForExt(ext)).toBe(mime);
    expect(mimeForExt('bin')).toBe('application/octet-stream');
  });
});

describe('scheduled update check', () => {
  it('asks the update server only while enabled in Settings', async () => {
    vi.resetModules();
    vi.stubGlobal('__UPDATE_BASE__', 'https://updates.test');
    let onAlarm: (a: { name: string }) => Promise<void> = async () => {};
    vi.stubGlobal('chrome', {
      runtime: { getManifest: () => ({ version: '1.0.0' }) },
      storage: { local: { get: async () => ({}), set: async () => {} } },
      alarms: { get: async () => ({}), create: () => {}, onAlarm: { addListener: (f: typeof onAlarm) => (onAlarm = f) } },
    });
    const fetchMock = vi.fn(async () => new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);
    const { scheduleUpdates } = await import('../src/background/update');
    let enabled = false;
    scheduleUpdates(async () => enabled, () => false, () => {});
    await onAlarm({ name: 'update-check' });
    expect(fetchMock).not.toHaveBeenCalled();
    enabled = true;
    await onAlarm({ name: 'update-check' });
    expect(fetchMock).toHaveBeenCalledWith('https://updates.test/latest.json', { cache: 'no-store' });
    vi.unstubAllGlobals();
  });
});
