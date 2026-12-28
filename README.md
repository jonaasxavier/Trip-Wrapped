# Trip Wrapped

Turn a year of trips into an animated globe video. People add where they went and how they got there (plane, car, bus, train or boat), and the site makes an MP4 of a spinning globe with every route, every stop and the kilometers adding up, ready for Reels, Stories or YouTube.

Live at **https://tripwrapped.pages.dev**.

Everything runs in the visitor's browser: no server, no database, no login, no API key. Hosting is free and the cost doesn't grow with traffic.

## Repository layout

| Path | What it is |
| --- | --- |
| `site/` | The website that goes online. Deploy this folder. |
| `site/index.html` | Pages and styles (home, video builder, shared-trip viewer) |
| `site/app.js` | Trip builder, globe renderer, music generator and MP4 export |
| `site/config.js` | Buy Me a Coffee link, Instagram handle, site domain and Umami ID. Edit this to change them. |
| `site/data/cities.txt` | About 135,000 places from GeoNames (CC BY 4.0), largest first |
| `site/data/countries-110m.json`, `countries.json` | World map, from Natural Earth via world-atlas |
| `site/fonts/` | Alfa Slab One, Inter (and older theme fonts), self-hosted, SIL Open Font License |
| `site/vendor/` | D3 7.9.0, topojson-client 3.1.0, mp4-muxer 5.2.2 |
| `site/_headers` | Security and cache headers for Cloudflare Pages |
| `archive/` | Earlier versions kept for reference: `v0-prototype` (first single page), `v1-dark` (night theme), `v2-pop` (pop colors). Not deployed. |

## Deploy on Cloudflare Pages

### From GitHub (updates go live on every push)
1. In Cloudflare: **Workers & Pages → Create → Pages → Connect to Git**, and choose this repository.
2. Framework preset: **None**. Build command: leave it empty. Build output directory: **`site`**.

A project created by uploading files can't be switched to Git later. To keep the `tripwrapped.pages.dev` address, delete the upload-based project first, then create the Git one with the same name.

### By upload
**Workers & Pages → tripwrapped → Create deployment → Production**, then drag in the contents of `site/`.

## Run locally
```
cd site && python3 -m http.server 8000
```
Then open http://localhost:8000. Opening the file directly won't work, because the page loads its data with fetch.

Add `?debug=1` to the address (for example `/?debug=1#create`) to show a log of each step of the video export at the bottom of the page.

## How the video is made
- **Two styles:**
  - **Auto:** the plane stops in every city, and the speed slider sets the pace.
  - **15s / 30s / 60s:** one continuous flight through every stop, fitted to that length (great for Stories). The city card stays on screen and changes at each arrival.
- **Chrome, Edge and Firefox:** frame by frame with WebCodecs into an H.264 MP4 at 60 fps, with music (AAC or Opus). If the encoder stalls, it switches to the recorder automatically.
- **Safari and every iPhone browser:** real-time recording with MediaRecorder at 30 fps. It takes about as long as the video, and it keeps the screen awake while recording.
- **Music:** original, generated in the browser (Chill or Upbeat), so there are no copyright claims.

## Security
- **No backend:** trips stay in the visitor's browser (localStorage) and in share links. The trip lives after the `#`, which browsers never send to the server.
- **Security headers** in `site/_headers`:
  - a strict Content-Security-Policy: only the site's own files, plus Umami for analytics;
  - nosniff, X-Frame-Options, Referrer-Policy, Permissions-Policy, COOP and HSTS.
- **Untrusted input:** share links and saved data are validated when read (length, invisible and control characters, coordinates, country codes). Everything is shown as text, never as HTML.
- **No secrets in this repository.** The Umami website ID in `config.js` is public by design: every visitor's browser receives it.

## Analytics (Umami)
- Cookieless. Respects "Do Not Track". Only counts on the domain in `config.js`.
- **Never sent:** trips, city names or share-link data.
- **Page views:** `/`, `/create`, `/viewer`.
- **Events:**
  - `trip_added`, `video_created`, `download`, `share`, `export_failed`;
  - `shared_view`, `shared_video_created`, `shared_download`, `make_your_own`;
  - `coffee_click`, `instagram_click`.
