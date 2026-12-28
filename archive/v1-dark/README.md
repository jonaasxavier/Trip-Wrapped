# Travel Wrapped

A static website: people add the trips they took (plane, car, bus, train or boat), and the site makes an animated globe video (MP4) of the route, the stops and the kilometers traveled.

Everything runs in the visitor's browser. There's no server, no database and no API key, so hosting is free and the cost doesn't grow with traffic.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The page (layout and styles) |
| `config.js` | Your Buy Me a Coffee link, Instagram handle, site address and Umami ID |
| `fonts/` | Unbounded and Inter, self-hosted (SIL Open Font License) |
| `app.js` | Trip builder, globe renderer and MP4 export |
| `data/cities.txt` | ~66,000 cities with 3,000+ inhabitants, from GeoNames (CC BY 4.0) |
| `data/countries-110m.json`, `data/countries.json` | World map, from Natural Earth via world-atlas |
| `vendor/` | D3 7.9.0, topojson-client 3.1.0, mp4-muxer 5.2.2 |
| `_headers` | Cache rules for Cloudflare Pages |

## Put it online on Cloudflare Pages (pages.dev)

### Option A: upload the folder (no Git)
1. Create a free account at dash.cloudflare.com.
2. Go to **Workers & Pages → Create → Pages → Upload assets**.
3. Name the project (for example `travelwrapped`), which becomes `travelwrapped-365.pages.dev`.
4. Drag in this folder (or the zip) and click **Deploy**.
5. To update it later: open the project → **Create new deployment** → upload again.

### Option B: from GitHub (updates go live on every push)
1. Put this folder in a GitHub repository.
2. In Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**, then choose the repository.
3. Framework preset: **None**. Build command: leave it empty. Output directory: `/`.

### Option C: from the terminal
```
npx wrangler pages deploy . --project-name travelwrapped
```

## Run locally
```
python3 -m http.server 8000
```
Then open http://localhost:8000. Opening the file directly won't work, because the page loads its data with fetch.

## How the video export works
- In browsers with WebCodecs (Chrome, Edge, Safari 17+, recent Firefox), the video is encoded frame by frame into an H.264 MP4 at 30 fps, usually faster than real time.
- In other browsers it falls back to recording the canvas in real time (MediaRecorder).

## Security
- **No backend:** there's no server, database, login or secret. Trips stay in the visitor's browser (localStorage) and in share links (the part after `#`, which browsers never send to the server).
- **Security headers** in `_headers`, applied by Cloudflare Pages:
  - a strict Content-Security-Policy: only the site's own scripts, styles, fonts and data; no inline scripts, no third-party requests, can't be embedded in other sites;
  - plus nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy (no camera, mic or location), COOP and HSTS.
- **No third parties except analytics:** fonts and libraries are served from the site itself, so visitors' IPs aren't sent to Google or a CDN (good for GDPR and LGPD). The one exception is Umami (cloud.umami.is), and the CSP allows only that.
- **Untrusted input:** share links and saved data are checked when read (text length, invisible and control characters, valid coordinates and country codes). Everything typed is shown as text, never as HTML.
- **Keep it safe:** turn on two-factor login for Cloudflare, GitHub, Buy Me a Coffee and Instagram, and only edit `config.js` to change links.

## Analytics (Umami)
- Set in `config.js` (`umami`). It only counts on the domain set there, so the preview and local tests don't count.
- Cookieless. It respects "Do Not Track". It never sends trips, city names or the `#view=` link data: page views use fixed paths (`/`, `/create`, `/viewer`).
- Events:
  - `trip_added`, `video_created`, `download`, `share`;
  - `shared_view`, `shared_video_created`, `shared_download`, `make_your_own`;
  - `coffee_click`, `instagram_click`.
- `video_created` also sends format, music, unit, speed, a trip-count range and the number of highlights.
