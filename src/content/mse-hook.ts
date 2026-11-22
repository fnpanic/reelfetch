/**
 * Page-world script (only registered for sites where the user enabled stream capture).
 * Records every chunk the player appends to Media Source Extensions buffers, so streams that
 * use no recognizable manifest can still be saved. Captures only what gets played.
 */
(() => {
  const w = window as unknown as Record<string, unknown> & { __reelfetchHook?: boolean };
  if (w.__reelfetchHook) return;
  w.__reelfetchHook = true;

  interface Buf {
    msId: string;
    mime: string;
    chunks: ArrayBuffer[];
    bytes: number;
  }
  const sources = new Map<string, Buf[]>();
  const msIds = new WeakMap<object, string>();
  const bufs = new WeakMap<SourceBuffer, Buf>();
  const pending = new Set<string>();
  let timer = 0;

  const post = (data: Record<string, unknown>) => window.postMessage({ __reelfetch: 'mse', ...data }, '*');
  const flush = () => {
    timer = 0;
    for (const msId of pending) {
      const list = sources.get(msId) ?? [];
      post({ type: 'update', msId, bytes: list.reduce((n, b) => n + b.bytes, 0), mimes: list.map((b) => b.mime) });
    }
    pending.clear();
  };
  const schedule = (msId: string) => {
    pending.add(msId);
    if (!timer) timer = window.setTimeout(flush, 1000);
  };

  for (const name of ['MediaSource', 'ManagedMediaSource', 'WebKitMediaSource']) {
    const Ctor = w[name] as { prototype: MediaSource } | undefined;
    if (!Ctor?.prototype?.addSourceBuffer) continue;
    const orig = Ctor.prototype.addSourceBuffer;
    Ctor.prototype.addSourceBuffer = function (this: MediaSource, mime: string) {
      const sb = orig.call(this, mime);
      let id = msIds.get(this);
      if (!id) {
        id = Math.random().toString(36).slice(2, 12);
        msIds.set(this, id);
        sources.set(id, []);
      }
      const buf: Buf = { msId: id, mime, chunks: [], bytes: 0 };
      sources.get(id)!.push(buf);
      bufs.set(sb, buf);
      schedule(id);
      return sb;
    };
  }

  const append = SourceBuffer.prototype.appendBuffer;
  SourceBuffer.prototype.appendBuffer = function (this: SourceBuffer, data: BufferSource) {
    const b = bufs.get(this);
    if (b) {
      const copy =
        data instanceof ArrayBuffer
          ? data.slice(0)
          : (data.buffer as ArrayBuffer).slice(data.byteOffset, data.byteOffset + data.byteLength);
      b.chunks.push(copy);
      b.bytes += copy.byteLength;
      schedule(b.msId);
    }
    return append.call(this, data);
  };

  // Map blob: URLs to their MediaSource so turbo capture knows which capture belongs to the main <video>.
  const msByUrl = new Map<string, string>();
  const createURL = URL.createObjectURL;
  URL.createObjectURL = function (obj: Blob | MediaSource) {
    const url = createURL.call(URL, obj);
    if (!(obj instanceof Blob)) {
      let id = msIds.get(obj);
      if (!id) {
        id = Math.random().toString(36).slice(2, 12);
        msIds.set(obj, id);
        sources.set(id, []);
      }
      msByUrl.set(url, id);
    }
    return url;
  };

  /** True when a chunk starts a new init segment (fMP4 ftyp/moov, WebM EBML header). */
  const isInit = (b: ArrayBuffer) => {
    const v = new Uint8Array(b, 0, Math.min(12, b.byteLength));
    const box = String.fromCharCode(...v.subarray(4, 8));
    return box === 'ftyp' || box === 'moov' || (v[0] === 0x1a && v[1] === 0x45 && v[2] === 0xdf && v[3] === 0xa3);
  };

  type Player = HTMLElement & {
    getAvailableQualityLevels?: () => string[];
    getPlaybackQuality?: () => string;
    setPlaybackQualityRange?: (a: string, b: string) => void;
  };

  /**
   * Turbo capture: play the main video from the start at high speed (muted by the extension at tab
   * level), at the preferred quality, and report when it ended so the capture can be saved.
   */
  const YT_HEIGHT: Record<string, number> = { hd2160: 2160, hd1440: 1440, hd1080: 1080, hd720: 720, large: 480, medium: 360, small: 240, tiny: 144 };
  w.__reelfetchTurbo = (speed: number, maxHeight = 0) => {
    let video: HTMLVideoElement | undefined;
    let started = false;
    let stop = false;
    let rate = speed;
    const pick = () =>
      Array.from(document.querySelectorAll('video'))
        .filter((v) => msByUrl.has(v.src) || msByUrl.has(v.currentSrc))
        .sort((a, b) => b.clientWidth * b.clientHeight - a.clientWidth * a.clientHeight)[0];
    (w as { __reelfetchTurboStop?: () => void }).__reelfetchTurboStop = () => (stop = true);
    let idle = 0;
    let lastT = 0;
    let lastMove = Date.now();
    let maxT = 0; // furthest point played: the capture covers 0..maxT even if the player resets later
    let errorSince = 0;
    const seen = new Set<string>();
    const bytesOf = (id: string) => (sources.get(id) ?? []).reduce((n, b) => n + b.bytes, 0);
    /** Seconds buffered ahead of the playhead. */
    const ahead = (v: HTMLVideoElement) => {
      for (let i = 0; i < v.buffered.length; i++)
        if (v.buffered.start(i) <= v.currentTime + 0.5 && v.buffered.end(i) >= v.currentTime) return v.buffered.end(i) - v.currentTime;
      return 0;
    };
    const tick = window.setInterval(() => {
      if (!video?.isConnected) video = pick();
      if (!video) {
        if (++idle > 300) window.clearInterval(tick); // this frame has no captured video
        return;
      }
      let msId = msByUrl.get(video.src) ?? msByUrl.get(video.currentSrc) ?? '';
      if (msId) seen.add(msId);
      const player = document.querySelector<Player>('#movie_player');
      const levels = player?.getAvailableQualityLevels?.() ?? [];
      const best = levels.find((q) => q !== 'auto' && (!maxHeight || YT_HEIGHT[q] <= maxHeight)) ?? levels[0];
      if (best && best !== 'auto' && player?.getPlaybackQuality?.() !== best) player?.setPlaybackQualityRange?.(best, best);
      document.querySelector<HTMLElement>('.ytp-ad-skip-button, .ytp-skip-ad-button, .ytp-ad-skip-button-modern')?.click();
      if (document.querySelector('.ad-showing') && isFinite(video.duration)) {
        video.currentTime = video.duration; // fast-forward pre-roll ads
        return;
      }
      if (!started && video.readyState >= 1) {
        started = true;
        if (video.currentTime > 1) {
          // Resumed mid-video: forget what was buffered so the capture starts cleanly at 0.
          for (const b of sources.get(msId) ?? []) {
            const keep = b.chunks.filter(isInit).slice(0, 1);
            b.chunks = keep;
            b.bytes = keep.reduce((n, c) => n + c.byteLength, 0);
          }
        }
        video.currentTime = 0;
      }
      // YouTube: resume through its player API, otherwise its state machine pauses the element again.
      const yt = player as (Player & { playVideo?: () => void; getPlayerState?: () => number }) | null;
      if (video.paused && !video.ended && yt?.playVideo && yt.getPlayerState?.() !== 0) yt.playVideo();
      else if (video.paused && !video.ended)
        video.play().catch(() => {
          video!.muted = true; // autoplay policy: muted playback is always allowed
          void video!.play().catch(() => {});
        });
      // Adaptive speed: only race ahead while the player has plenty buffered. Players like YouTube
      // buffer ~60 s and reset themselves when starved; this keeps them fed (as fast as they fetch).
      const a = ahead(video);
      const toEnd = isFinite(video.duration) && video.currentTime + a >= video.duration - 0.5; // all buffered
      const wanted = toEnd || a > 30 ? rate : a > 15 ? Math.min(rate, 4) : a > 5 ? Math.min(rate, 2) : 1;
      try {
        if (video.playbackRate !== wanted) video.playbackRate = wanted;
      } catch {
        rate = Math.max(1, rate / 2); // browser rejected this speed
      }
      if (started) maxT = Math.max(maxT, video.currentTime + ahead(video)); // buffered data is captured too
      if (video.currentTime > lastT + 0.5 || video.currentTime < lastT - 0.5) {
        lastT = video.currentTime;
        lastMove = Date.now();
      }
      // Watchdog: a player that stopped making progress for 45 s gets saved as far as it got.
      const stalled = started && Date.now() - lastMove > 45_000;
      // YouTube's "Something went wrong" screen: it will not continue, save what we have right away.
      errorSince = document.querySelector('.ytp-error') ? errorSince || Date.now() : 0;
      const failed = started && !!errorSince && Date.now() - errorSince > 5000;
      const done = stop || stalled || failed || (started && (video.ended || (isFinite(video.duration) && video.currentTime >= video.duration - 0.3)));
      // If the player re-created its MediaSource, report the capture that holds the most data.
      if (done) msId = [...seen].sort((x, y) => bytesOf(y) - bytesOf(x))[0] ?? msId;
      window.postMessage({ __reelfetch: 'turbo', event: done ? 'done' : 'progress', msId, time: video.ended ? video.duration : maxT, duration: video.duration }, '*');
      if (done) {
        window.clearInterval(tick);
        video.playbackRate = 1;
        video.pause();
        flush();
      }
    }, 400);
  };

  const setKeys = HTMLMediaElement.prototype.setMediaKeys;
  if (setKeys)
    HTMLMediaElement.prototype.setMediaKeys = function (this: HTMLMediaElement, keys: MediaKeys | null) {
      if (keys) post({ type: 'drm' });
      return setKeys.call(this, keys);
    };

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.__reelfetch !== 'mse-get') return;
    const list = sources.get(e.data.msId) ?? [];
    window.postMessage(
      { __reelfetch: 'mse-data', msId: e.data.msId, buffers: list.map((b) => ({ mime: b.mime, chunks: b.chunks })) },
      '*',
    );
  });
})();
