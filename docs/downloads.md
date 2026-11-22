# How downloads work

This page explains what happens between clicking **Download** and the file appearing in the browser's download
list, and how to diagnose the problems that are most often reported.

## Pipeline

1. **Detection** - the background service worker sees media requests (`webRequest`), the content script reports
   `<video>`/`<audio>` sources and page metadata, and site extractors (YouTube, Vimeo, ...) report player data.
   Each find becomes an item in the popup. Items with the same name are folded into one row showing the most
   likely one (no DRM or error, then HLS/DASH, then longest, then largest); the rest open with
   **N more with the same name**. The toolbar badge counts these rows, not the streams behind them.
   A stream URL that only the page reported (not one the page actually requested) is not fetched until you point
   at its row: a page could otherwise make ReelFetch request any address with your cookies. A tab keeps at most
   500 items; the oldest are dropped.
2. **Naming** - the file name comes from the filename template (Settings). `{title}` is, in order of precedence:
   the text picked by a smart-naming rule for the site, the post title on feed pages (Reddit, including RedGifs
   embeds), the site extractor's title, and finally the tab title.
3. **Fetching** - every job except MSE/Turbo captures runs in ReelFetch's engine (offscreen document in
   Chrome/Edge, background page in Firefox). The engine replays the page's `Referer`/`Origin` through a session
   `declarativeNetRequest` rule and sends the site's cookies, then writes to a temporary file in the Origin Private
   File System, so multi-GB files don't sit in RAM.
   - **Plain files** (`.mp4`, `.webm`, `.mkv`, ...): one streaming request, like the browser's own downloader. If the
     connection drops or the server answers 5xx/408/429, the download resumes with a `Range` request from the
     current position (up to 5 attempts, exponential backoff). Before resuming, 16 bytes of every MiB received so
     far are compared with the server (a binary search, about ten tiny `Range` requests): some CDNs leave out part of
     a response before closing it, and the download then continues after the last part that still matches instead
     of splicing data in at the wrong place. The file is saved byte-identical - no remux.
   - **YouTube's CDN** (`googlevideo.com`) throttles whole-file requests, so it is fetched in 8 MB ranges.
   - **YouTube with yt-dlp** (Windows setup 1.4.0+): YouTube's CDN answers ReelFetch's own requests more and more
     often with `HTTP 403`, so YouTube jobs go to [yt-dlp](https://github.com/yt-dlp/yt-dlp) through the Windows
     native host instead. On the first such download the host fetches `yt-dlp.exe`, Deno (YouTube's JS challenges)
     and, unless `ffmpeg` is on the PATH, ffmpeg (about 200 MB) into `%LOCALAPPDATA%\ReelFetch\tools`, each checked
     against its release's SHA-256; yt-dlp updates itself daily. A YouTube video is one row whose quality list is every resolution the video has (since 1.5.5; yt-dlp fetches by
     page address and height, so the list does not depend on the few links YouTube gives the page). The download takes the quality picked in the row;
     a row without a quality list (YouTube often only offers a **Turbo capture** row) stops at the preferred quality
     from Settings (since 1.5.3; before, it fetched the highest resolution, e.g. 4K VP9). The file is written straight to the Windows
     Downloads folder (plus the filename template's sub-folder), numbered `Name (2)` when the name is taken (setup 1.5.4+), so it does not appear in the browser's download
     list. Any other item can be sent to yt-dlp with ⋮ → **Download with yt-dlp**. Canceling kills yt-dlp and
     deletes its partial files.
   - **HLS/DASH**: segments are downloaded (AES-128 decrypted where needed) and remuxed with mediabunny into MP4
     (or WebM/MKV/M4A/MP3 by settings); separate audio/video tracks are merged.
4. **Hand-over** - the finished file is passed to `chrome.downloads` as a `blob:` URL with the final name. Because
   the browser only receives the finished file, it appears in the browser's download list when the transfer is
   complete; live progress is shown in ReelFetch's **Downloads** tab.

## Troubleshooting

| Symptom | Cause | What to do |
|---|---|---|
| Video **freezes part-way and has no sound** from that point (direct `.mp4` download, file size looks right) | Before 1.5.2: the CDN left out part of the response and dropped the connection; the resume spliced the rest in at the wrong offset. | Update to 1.5.2 or later and download the video again (existing files stay broken). |
| Download shows **canceled**, file has the server's name (e.g. `abc123-silent.mp4`) | A download-manager extension (AB Download Manager, IDM integration, ...) took over a plain `http(s)` browser download. Fixed in 1.2.3: ReelFetch hands over `blob:` URLs, which those extensions ignore. | Update to 1.2.3 or later. |
| **HTTP 410** (Gone) or 403 part-way through a large file | The host's signed link expired or allows few requests, and 1.2.3 made one request per 8 MB chunk. Fixed in 1.2.4 (one streaming request). | Update to 1.2.4 or later and retry the job. If it still happens, the link expired before the download started: reload the page so the site issues a fresh link, then download again. |
| Large files are **slow** (well under the connection's speed) | 1.2.3's per-chunk requests. Fixed in 1.2.4. | Update to 1.2.4 or later. |
| Feed videos (Reddit) are named after the **subreddit** | Older than 1.2.2, or the post wasn't on the page when the video was detected. | Update; let the video start playing in the feed (that's when it is detected). |
| **HTTP 503/5xx** errors | Server-side failure. Retried automatically with backoff (about 12 s in total) before the job fails. | Use **Retry** later. |
| Hover preview shows nothing | 1.1.0-1.2.4 deleted the preview clip's temp file before it played. Fixed in 1.3.0. | Update to 1.3.0 or later. |
| "The connection dropped and this server cannot resume downloads" | The connection broke mid-file and the server ignores `Range` requests, so the file can't be continued. | **Retry** starts the file from the beginning. |
| **HTTP 403** on a YouTube video (`googlevideo.com`) | YouTube rejected ReelFetch's direct stream requests. | Install the Windows setup 1.4.0+: YouTube then downloads with yt-dlp automatically. |
| ReelFetch can't save it at all | Unsupported site or stream. | ⋮ → **Download with yt-dlp** (Windows setup 1.4.0+), or **Copy yt-dlp command** and run it in a terminal ([yt-dlp](https://github.com/yt-dlp/yt-dlp)). |
| Update fails with "not signed by the ReelFetch publisher" | The update server offered a release without a valid signature. | Do not install it from elsewhere; report it. A release made with a new signing key needs the new setup. |
| Capture or Turbo stopped working after editing **capture sites** | Before 1.5.0 one entry that was no host name (e.g. a full `https://…` address) disabled capture for every site. | Update to 1.5.0 or later: entries are reduced to host names, invalid ones are dropped. |
| YouTube download is **huge and slow** (4K VP9, often unplayable `.mp4`) although 1080p is preferred | Before 1.5.3 a row without a quality list ignored the preferred quality. | Update to 1.5.3 or later. |
| YouTube **Turbo capture** stops after about a minute ("partial") | YouTube stopped feeding the player. Seen in automated test browsers; not confirmed in a normal browser. | Use the row's normal download (yt-dlp, Windows setup 1.4.0+) instead. |
| YouTube job **disappears after a few seconds and no file arrives** | Before setup 1.5.4: a file with the same name was already in the Downloads folder, so yt-dlp skipped the download and reported success. | Run the Windows setup 1.5.4 or later; the new file is saved as `Name (2).mp4`. |
| YouTube row offers **only 360p** and no quality list | Before 1.5.5 the row showed the single link YouTube gave the page. | Update to 1.5.5 or later (needs the Windows setup 1.4.0+ for yt-dlp). Without the Windows setup only that link or Turbo capture is available. |
| "DRM-protected" | Widevine/PlayReady/FairPlay or HLS `SAMPLE-AES`. | Not supported by design. |

## Updates and running downloads

Updates are signed by the publisher (Windows setup 1.5.0+); the updater refuses a release whose signature does not
match the key built into it, and one that is older than the installed version. A live recording whose stream lists
nothing new for two minutes is saved as far as it got.

The extension checks the update server periodically. With automatic updates on, an update is installed **only
while no download is running or queued**, so a release never interrupts downloads in progress.
