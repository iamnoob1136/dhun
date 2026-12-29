# DHUN

A browser-based party music deck for Bollywood, Punjabi and indie tracks. No build step, no server, no framework — two HTML pages and one shared script, playable straight from GitHub Pages.

## The two pages

| Page | What it is |
| --- | --- |
| `index.html` | **DHUN — Feel the moment.** The main deck: a YouTube search box, a queue, a waveform with hook markers, a live visualiser, crossfade between local audio files, CSV playlist import and a small "party rooms" placeholder. |
| `bajao-style.html` | **DHUN — Party scenes, your way.** A scene-first layout (Baraat, Club Night, Desi Rap, 3 AM, Retro…), language filters, a DJ hook trimmer, playlists with share links, song requests, local telemetry and a party-room placeholder. |

Both pages share `dhun-core.js` (YouTube link parsing, the iframe player loader, the search call) and `dhun-shared.css` (box-sizing, focus rings, `.sr-only`, `.hidden`). The API key you save on one page is reused by the other.

## Features

- **YouTube playback** through the official IFrame Player API — search with a YouTube Data API v3 key, or paste a video / playlist link.
- **Local audio** — load files from your device; they are matched to queue tracks by name, drawn as a real waveform (decoded peaks), and crossfaded over 2–16 seconds.
- **Hook markers** — computed per track from its length, so "Hook", "Verse" and "Drop" land in the right place.
- **CSV import** — a playlist CSV with `title` / `artist` (plus optional `bpm`, `energy`, `duration`) is sorted by energy and BPM when those columns exist.
- **Cover art** — looked up on the iTunes Search API and cached in memory.
- **Playlists** — up to three per browser, shareable as a link (`#mix=…`, base64url of the playlist JSON).
- **Keyboard and screen-reader support** — queue rows are focusable buttons, the waveform is a keyboard-operable slider (arrow keys, Home/End), icon buttons carry `aria-label`s and there is a visible focus ring.

## Run it locally

The pages work from a static server. Opening the file directly from disk (`file://`) works for local audio, but the YouTube iframe API refuses an `"null"` origin, so YouTube playback needs http(s).

```bash
# from the repo root
python3 -m http.server 8000
# then open http://localhost:8000/
```

On GitHub Pages it is served from the repo root with no configuration.

## YouTube Data API key

Search needs a **YouTube Data API v3** key.

1. Open the [Google Cloud console](https://console.cloud.google.com/apis/library/youtube.googleapis.com) and enable *YouTube Data API v3*.
2. Create an API key under [Credentials](https://console.cloud.google.com/apis/credentials).
3. Restrict the key: **API restrictions** → YouTube Data API v3, and **Application restrictions** → Websites → your host (for example `iamnoob1136.github.io/*`).
4. Paste the key into the field on either page. It is stored in `localStorage` under `dhun.youtube.apiKey` and sent with each search request.

The key is visible to anyone using the page in a browser, so treat it as public and rely on the website restriction for safety. Pasting a link or playing local audio needs no key.

## Local storage keys

| Key | Contents |
| --- | --- |
| `dhun.youtube.apiKey` | YouTube Data API key (shared by both pages) |
| `dhun.copy.apiKey` | Older alias of the same key |
| `dhun.copy.languages` | Chosen languages (bajao-style.html) |
| `dhun.copy.playlists` | Saved playlists (bajao-style.html) |
| `dhun.copy.requests` | Song requests (bajao-style.html) |

"Clear local data" on the Profile view removes all of them.

## Files

```
index.html         main player page
bajao-style.html   scene-first page
dhun-core.js       shared YouTube helpers (window.DHUN)
dhun-shared.css    shared base styles
favicon.svg        site icon
README.md
LICENSE            MIT
```

## Known limits

- **Party rooms are a placeholder.** A room code is generated locally; there is no backend, so guests on other devices cannot join.
- **No account, no sync.** Playlists, preferences and telemetry live in this browser only.
- **YouTube playback is the official embed.** Ads, age-restricted and region-blocked videos behave as YouTube decides; crossfade and the visualiser do not apply to YouTube audio (audio analysis is unavailable across origins).
- **Search is India/Hindi-weighted** (`regionCode=IN`, `relevanceLanguage=hi`) to suit the catalogue; edit the options in `dhun-core.js` to change that.
- **iTunes artwork lookups** are unauthenticated and rate-limited; cover art may be missing for obscure tracks.
- **Share links carry the whole playlist in the URL**, so very long playlists make very long links.

## License

MIT — see [LICENSE](LICENSE).
