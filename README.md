<div align="center">
  <img src="public/icons/icon-192.png" alt="MiraiWatch Logo" width="96" height="96" />
  <h1>MiraiWatch</h1>
  <p><strong>Fast, English-first anime streaming platform with connected seasons, 1080p HLS playback, WebAPK support, and an installable Android APK.</strong></p>

  <p>
    <a href="https://miraiwatch.vercel.app"><strong>Live Website</strong></a> ·
    <a href="https://github.com/kaizxark/miraiwatch/releases/latest/download/MiraiWatch.apk"><strong>Download Android APK</strong></a>
  </p>
</div>

---

## Features

- **100% English Catalog & Metadata** — Powered by AniList GraphQL with English titles, clean descriptions, genres, scores, and crisp `2:3` poster cards.
- **Connected Seasons Navigation** — Automatically resolves multi-season franchises (`Season 1`, `Season 2`, `Season 3`, and related movies/spin-offs) so you can switch seasons directly from any anime page or inside the player sidebar.
- **High-Speed 1080p HLS Playback** — Streams `.m3u8` playlists directly from Cloudflare edge CDN via `hls.js` with quality switching (`Auto`, `1080p`, `720p`, etc.), VTT subtitle selection (`text/vtt` normalized), **Skip Intro / Skip Outro** (`S` shortcut), background next-episode prefetching, and autoplay.
- **Instant Search & Responsive UI** — Direct browser AniList search (`⌘K` / `/`), instant `loading.tsx` route skeletons, top navigation progress bar, genre quick filters, `Continue Watching` history (`localStorage`), and a full-width desktop + mobile-first Midnight Obsidian (`#07090f`) & Electric Sky Cyan (`#38bdf8`) design.
- **Installable WebAPK (PWA) & Android APK** — Includes a refined `manifest.webmanifest`, `192×192`, `512×512`, and `maskable` icons, Service Worker, one-tap install prompt, and an Android APK built via GitHub Actions.

---

## Download & Install

### Option 1: Android APK
Download the signed Android APK directly from the [Latest GitHub Release](https://github.com/kaizxark/miraiwatch/releases/latest/download/MiraiWatch.apk) (`MiraiWatch.apk`).

### Option 2: WebAPK / PWA (Android, iOS, Desktop)
1. Open **[miraiwatch.vercel.app](https://miraiwatch.vercel.app)** in Chrome/Safari/Edge.
2. Tap **Install App** in the header/footer (or **Add to Home Screen** from the browser menu).

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack, ISR) + TypeScript
- **Styling:** Tailwind CSS v4 (`@tailwindcss/turbopack`), Fraunces + Urbanist + Geist Mono
- **Video:** `hls.js` + direct CDN HLS & VTT subtitle proxy (`/api/proxy`)
- **APIs:** AniList GraphQL (catalog, search, connected seasons) + AnimeParadise API (episode lists, `.m3u8` streams, `.vtt` subtitles, skip timestamps)
- **Android Wrapper:** Native WebView APK (`android/`) built via GitHub Actions (`build-apk.yml`)

---

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Production Build

```bash
npm run build
npm run start
```

---

## Project Structure

```text
src/
├── app/
│   ├── anime/[slug]/       # Anime detail page, connected seasons & episodes
│   ├── api/
│   │   ├── episodes/       # Fast episode resolver + w300 thumbnail optimization
│   │   ├── proxy/          # VTT subtitle MIME normalizer & fallback HLS proxy
│   │   ├── search/         # AniList search endpoint
│   │   └── watch/[uid]/    # Episode stream + skipData + subtitles resolver
│   ├── search/             # Search & genre browse page
│   ├── watch/[uid]/        # Theater watch page & episode sidebar
│   └── manifest.ts         # PWA / WebAPK manifest
├── components/
│   ├── AsyncAnimeEpisodes.tsx
│   ├── HeroCarousel.tsx
│   ├── HlsPlayer.tsx
│   ├── HomeCardRow.tsx
│   ├── InstallPrompt.tsx
│   ├── MiraiLogo.tsx
│   ├── Navbar.tsx
│   ├── SeasonSelector.tsx
│   └── WatchClient.tsx
└── lib/
    └── anime-api.ts        # AniList season-chain BFS, caching & stream helpers
android/                    # Minimal Android WebView project for MiraiWatch.apk
```

---

<p align="center">
  Built with ❤️ by <a href="https://shaik0.netlify.app"><strong>Ehtesham</strong></a>
</p>
