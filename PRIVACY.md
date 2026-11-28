ReelFetch privacy policy
========================

ReelFetch collects no personal data and has no telemetry, analytics or accounts. It only connects to other
systems in these cases:

1. Downloads you start. ReelFetch fetches the media you pick from the site it comes from, with that site's
   cookies, like the browser itself would.

2. Update check. Every 6 hours, and when you click "Check for updates", ReelFetch reads a small file
   (latest.json) from its update server, https://reelfetch-updates.thomas-schend.workers.dev (hosted on
   Cloudflare, https://www.cloudflare.com/privacypolicy/). The request carries no user data; like every web
   request it reveals your IP address and browser version to the server. With the Windows setup, updates are
   installed from that server.
   To turn the update check off: ReelFetch > Settings > Updates > untick "Check for updates automatically".
   ReelFetch then contacts the update server only when you click "Check for updates" or "Update now".

3. yt-dlp (Windows setup only). On the first YouTube download (or "Download with yt-dlp"), the setup's helper
   downloads yt-dlp, Deno and ffmpeg from their GitHub releases (https://github.com/yt-dlp/yt-dlp,
   https://github.com/denoland/deno, https://github.com/yt-dlp/FFmpeg-Builds; GitHub's privacy statement:
   https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement). yt-dlp then fetches
   the video you asked for from YouTube. Before a download, at most once a day, yt-dlp checks GitHub for an
   update of itself.

What the Windows setup changes on your PC
-----------------------------------------

The setup installs for your user account only (no admin rights) into %LOCALAPPDATA%\ReelFetch and registers
ReelFetch's helper (a native messaging host, usable only by the ReelFetch extension) for Chrome, Edge, Brave and
Chromium under HKEY_CURRENT_USER. It does not change any other setting. Uninstall it via Windows Settings > Apps;
this removes the folder and the registrations. Then remove the extension on the browser's extensions page.
