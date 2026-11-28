# Changelog

All notable changes to ReelFetch. Versions follow [semantic versioning](https://semver.org/); dates are release
dates. Releases are published to the update server with `npm run release:deploy` (see README → Publishing a release).

## 1.5.7 - 2026-11-28

### Added
- **Settings → Updates → "Check for updates automatically"** (on by default). Unticked, ReelFetch no longer asks the
  update server every 6 hours; it only checks when you click *Check for updates*. Documented in
  [PRIVACY.md](PRIVACY.md), which the Windows setup shows before installing.

## 1.5.6 - 2026-11-28

### Added
- **Releases on GitHub.** Every `v*` tag is built by GitHub Actions, including the Windows setup, and published on the
  repository's Releases page with the setup and both zips (preparation for code signing by SignPath Foundation).
- **Privacy policy** ([PRIVACY.md](PRIVACY.md)): what ReelFetch connects to and what the setup changes. The Windows
  setup shows it before installing.
- The setup's file properties carry the product name and version.

## 1.5.5 - 2026-11-22

### Fixed
- **YouTube offered no quality choice and often only 360p.** YouTube hands the page at most one muxed 360p link
  (or none); the row showed just that, and the download was 360p. With the Windows setup's yt-dlp, a YouTube video
  is now one row listing every resolution it has (2160p ... 144p), preselected by the preferred quality. Turbo
  capture stays in the row's ⋮ menu.
- A download started without picking a quality (keyboard shortcut, context menu) took the highest resolution
  instead of the preferred one.

## 1.5.4 - 2026-11-22

**Run the new Windows setup once**: the fix lives in the updater, which only a setup replaces.

### Fixed
- **A yt-dlp download (YouTube) whose file name already existed in the Downloads folder downloaded nothing** and
  was still reported as done within seconds; with "show completed" off the job simply vanished from the list. The
  new file is now numbered like a browser download (`Name (2).mp4`).

## 1.5.3 - 2026-11-22

### Fixed
- **YouTube videos that only show a "Turbo capture" row ignored the preferred quality.** With yt-dlp they were
  fetched at the highest resolution (a 10-minute 4K video: 1.9 GB of VP9, eight minutes, a file many players
  refuse); they now stop at the preferred quality (1080p H.264 by default).
- Turbo capture of YouTube also records at the preferred quality instead of always the highest.

## 1.5.2 - 2026-11-17

### Fixed
- Direct downloads from some CDNs (seen on CDN77, e.g. porno-cum.com) froze part-way through playback and lost
  their sound. The server sometimes left out part of the file and then closed the connection; resuming at the
  number of bytes received spliced the rest in at the wrong place. Before resuming, ReelFetch now re-reads a few
  bytes of every MiB it already has from the server and continues after the last one that still matches.

## 1.5.1 - 2026-11-10

Follow-up to 1.5.0 from an independent review of its changes.

### Fixed
- Live DASH streams with a very long time-shift window failed with "too many segments" (new in 1.5.0).
- Video preview of single-file DASH items (Facebook, Instagram) showed nothing (new in 1.5.0).
- The segment limit for DASH manifests now counts the whole manifest, so many representations cannot add up to
  a hang.
- The popup and sidebar asked the background for their state in an endless loop while open.
- A live recording whose first batch of segments took longer than two minutes could stop right after it.
- Very long URLs are no longer listed, and inline manifests are limited across all tabs, so the saved state stays
  inside the browser's session-storage quota.
- An item whose analysis was cut off by a service-worker restart is analyzed again instead of showing "…" forever.
- Capture-site hosts containing `_` are accepted; a failed tool download no longer leaves a temp file behind.

### Known limits
- A stream URL that a page **requests itself** is still analyzed automatically (that is how detection works), and
  thumbnails named by a page are loaded when the list opens. Only URLs a page merely *reports* wait for you.

## 1.5.0 - 2026-11-10

Result of a full code, UI and security review. **Run the new Windows setup once**: the updater itself is only
replaced by a setup, and signed updates, the yt-dlp fixes and the uninstall fix live there.

### Security
- **A web page could make ReelFetch request any address with your cookies.** Stream URLs that a page merely
  reports (player data, Open Graph / JSON-LD tags) were analyzed at once. They are now fetched only when the page
  requests the stream itself or you point at the item; site-extractor reports are accepted only from the sites that
  have an extractor.
- **Signed updates.** A release carries an RSA signature; the Windows updater checks it against a pinned public key
  and refuses unsigned or older releases. Until now the update server alone decided what got installed.
- **Hostile DASH manifests** (zero segment duration, billions of repeats, gigabyte-wide number padding) hung the
  download engine. They are rejected.
- The offscreen engine and the engine-event channel no longer accept messages from content scripts.
- A tab keeps at most 500 media items and inline manifests are limited, so a page cannot grow the list without bound.

### Fixed
- **The update check ran about every minute** instead of every 6 hours (the alarm was re-armed on every
  service-worker start), each time starting PowerShell for the updater ping.
- **Live recordings were deleted** when the stream paused for two minutes. A quiet stream is now saved as far as it
  got.
- **Large single-file DASH videos** (Facebook, Instagram) failed as "stalled": the file was read into memory in one
  piece without progress. They are streamed to disk like plain files.
- **Reddit / RedGifs videos went missing** after the service worker had restarted.
- Auto-update could reload forever when the browser loads the extension from a folder other than the installed
  one.
- One invalid entry in **capture sites** (for example a full `https://` address) disabled capture for all sites.
- A turbo capture cut short by closing the browser left the recorder active on that site.
- Settings changed in the background (capture toggle, picked title) were overwritten by an open sidebar.
- Windows: uninstall left the ~200 MB `tools` folder behind; a failed `yt-dlp -U` broke every yt-dlp download; a
  half-downloaded `yt-dlp.exe` was kept forever.
- CI ran on a branch that does not exist (`main`); it now runs on `master`, and only the tag build may write.

### Changed
- Light theme: darker accent red, so button and link text meets WCAG AA contrast.
- The ⋮ menu closes when the focus leaves it (and with Esc in the sidebar; in the popup Esc closes the popup).
- Finished yt-dlp downloads get a **Show download folder** button.
- The title picker and several error messages are translated.
- `release:deploy` runs typecheck and tests first and uses a pinned wrangler version.

## 1.4.2 - 2026-11-10

### Changed
- **One row per video name.** Pages that load their video as several streams (HLS, DASH, a plain file, ads) used to
  list the same name several times. The list now shows the most likely one (no DRM or error, a stream, longest,
  largest) and folds the others under **N more with the same name**. The toolbar badge, the tab count and the
  right-click menu count names, not streams.

## 1.4.1 - 2026-11-10

### Fixed
- **Retry** of a YouTube job created before 1.4.0 now uses yt-dlp too (it kept the old direct download and failed
  with `HTTP 403` again). The yt-dlp check also asks the Windows host directly when the periodic check hasn't run
  since the setup was installed.

## 1.4.0 - 2026-11-10

### Added
- **YouTube downloads with yt-dlp** (Windows setup). YouTube's CDN now often rejects ReelFetch's direct requests
  with `HTTP 403`; with the setup installed, YouTube jobs run through [yt-dlp](https://github.com/yt-dlp/yt-dlp)
  instead, with progress and cancel in the Downloads tab. The first one sets up yt-dlp, Deno and (if not on the
  PATH) ffmpeg in `%LOCALAPPDATA%\ReelFetch	ools`, checked against their published SHA-256 sums; yt-dlp keeps
  itself up to date. Files go to the Windows Downloads folder. See docs/downloads.md.
- **⋮ → Download with yt-dlp** for any other item.

Existing installs need the 1.4.0 setup once (the self-update replaces only the extension, not the native host).

## 1.3.1 - 2026-11-09

### Added
- **Windows setup: copy button for the extension folder.** The last page shows the folder in a read-only field with a
  copy icon next to it, for pasting into "Load unpacked" again if the clipboard was overwritten. The field shows the
  folder actually installed to (before, the text always named the default folder).

### Fixed
- The setup's clipboard copy works for user names containing an apostrophe (`C:UsersO'Brien`).

### Tests
- `npm run e2e:update` no longer deletes the updater registration of a real ReelFetch install on the test machine
  (its uninstall step removed the shared registry keys, which silently stopped automatic updates). It now waits for
  the uninstaller to finish and restores the keys.

## 1.3.0 - 2026-11-09

### Added
- **Download speed and time remaining** in the Downloads tab (e.g. `12.3 MB / 80 MB · 4.1 MB/s · 0:17 left`).
- **Copy yt-dlp command** in the ⋮ menu: a ready-to-paste `yt-dlp` command with the page's Referer for streams
  and files, or the page URL for sites yt-dlp knows (YouTube, Vimeo, ...). A fallback for anything ReelFetch
  can't save itself.

### Fixed
- **Hover video previews play again.** The preview clip pointed at a temporary file that was deleted right after it
  was built, so the player got nothing (since 1.1.0).
- "Download failed" notifications no longer show private-window file names when private notifications are off.
- A resumed download on a server that ignores `Range` requests now says so instead of failing with `HTTP 200`.
- One malformed `og:video` URL no longer stops JSON-LD / Open Graph video detection on the page.
- Download history keeps a feed video's own post title (Reddit) instead of the subreddit's.
- The AES-128 key cache is capped (long live streams rotate keys).

### Tests
- e2e fetches the preview clip and checks its bytes (the old check only looked at the URL).
- Engine test for the no-`Range` resume error; unit tests for the yt-dlp command.

## 1.2.4 - 2026-11-04

### Fixed
- **Plain-file downloads are fast again and no longer fail with `HTTP 410`.** 1.2.3 fetched plain files as one
  8 MB range request after another. That paid a full round trip per chunk (large movies crawled at well under
  1 MB/s) and broke on hosts whose signed links expire or allow only a few requests (`410 Gone` for later chunks).
  Plain files are now fetched like the browser does: one streaming request, resumed with a `Range` request only
  after a dropped connection or a temporary server error (5xx/408/429, up to 5 attempts with backoff).
  YouTube's CDN (`googlevideo.com`), which throttles whole-file requests, keeps the 8 MB ranges.

### Tests
- Engine tests: a 30 MB file arrives byte-identical over a single request; a link that answers 410 on reuse still
  downloads; a connection dropped mid-file is resumed.
- e2e: the "server error" check allows for the retries.

## 1.2.3 - 2026-11-03

### Fixed
- **Downloads no longer show as "canceled" and keep ReelFetch's file name when a download-manager extension is
  installed** (e.g. AB Download Manager, IDM integration). Those extensions cancel and erase plain `http(s)`
  browser downloads and re-download the file under the server's name. ReelFetch now fetches every file itself and
  hands the finished file to the browser as a `blob:` URL, which they leave alone. A single plain file is saved
  byte-identical (no remux, any format).

### Tests
- e2e loads a mock download manager that takes over `http(s)` downloads and checks the `blob:` hand-over.
- The synthetic YouTube watch page used `http://` URLs on the HTTPS test server and only worked while the test
  Chromium's built-in HSTS list upgraded youtube.com; it now uses the request's real scheme.

## 1.2.2 - 2026-11-03

### Added
- **Reddit feeds: each video is named after its own post** instead of the subreddit page, on new Reddit
  (`shreddit-post[post-title]`) and old Reddit (`.thing[data-url]`), with the post's preview image.
  Covers Reddit-hosted videos (`v.redd.it`, `packaged-media.redd.it`, `i.redd.it`) and RedGifs embeds
  (`redgifs.com/watch|ifr/<slug>`, `api.redgifs.com/v2/gifs/<slug>/…`, `media.redgifs.com/<Slug>-….mp4`).

## 1.2.1 - 2026-11-02

### Fixed
- Settings scroll vertically again (the height cap now reaches `.app` through `#root`).

### Tests
- e2e: settings scrolling at every popup size; the self-update check verifies the reload into the new version.

## 1.2.0 - 2026-11-02

### Added
- Windows setup (`ReelFetch-Setup-<version>.exe`) with automatic updates from a Cloudflare-hosted update server,
  plus README sections for setup, updates and releases.
- Turbo capture keeps partial captures when the site stops playback and flags them.

### Fixed
- Downloads saved as `.txt` (untyped blobs), overflow scrollbars, stale UI after a service-worker restart, and
  stalled jobs holding a download slot.

## 1.1.0 - 2026-11-02

### Added
- Site extractors for YouTube, Vimeo, Bilibili, Facebook, Instagram, VK and OK.ru (split audio/video merged,
  original audio preferred); YouTube via its player API (iOS client profile) with Turbo capture as the fallback.
- Turbo capture, hover previews, on-page element picker for smart naming, default action, language preference lists.
- VDH file-type parity (54 extensions, MIME table), Vimeo config fallback, accessibility fixes.

## 1.0.0 - 2026-11-02

### Added
- First release: Chrome/Edge/Firefox MV3 extension that detects direct media, HLS and DASH (network + page),
  downloads with quality selection, merges audio/video without ffmpeg, handles AES-128 HLS, live HLS/DASH recording,
  ad-splice rebasing, MSE capture, MP3 conversion, download queue, history, notifications, 33 languages.
- DRM-protected media is detected and refused by design.
