# InstaKosh — Instagram Video, Story & Photo Downloader

**Developer:** Awasthi Pradeep

InstaKosh (इंस्टाकोश) is a fast, bilingual (Marathi & English) web application to paste any Instagram Reel, Video, Story, Carousel, or Photo link and download media in original quality.

## Features

- **Reels & HD Video Downloader**: Extract MP4 videos with original audio.
- **Stories & Highlights**: Fetch active stories and highlights (supports server `IG_SESSION_COOKIE` or Cobalt-compatible API).
- **Photos & Carousels**: Download single photos or multi-slide carousel items individually.
- **Bilingual UI**: Switch seamlessly between Marathi (मराठी) and English.
- **Local Download History**: Recent extractions saved locally in browser storage.
- **GitHub Pages Ready**: Includes `.github/workflows/deploy.yml`, `public/.nojekyll`, and relative Vite base path (`base: './'`).

## Run Locally (Full Stack with Proxy Downloads)

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

### Optional Environment Variables (`.env`)

- `PORT=3000`
- `COBALT_API_URL=` — Optional Cobalt-compatible extractor endpoint
- `IG_SESSION_COOKIE=` — Optional Instagram `sessionid` cookie for authenticated story extraction

## Deploy via GitHub Pages

1. Push this repository to GitHub (`main` or `master` branch).
2. Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. GitHub Actions will automatically run `.github/workflows/deploy.yml` and publish `dist/` to your GitHub Pages URL.
4. For live extraction on static GitHub Pages (which does not run the Node.js Express server), click **GitHub / API Settings** inside the app to connect a CORS-enabled Cobalt-compatible API URL, or host the Node.js backend (`npm run start`) on Render, Railway, or Fly.io.
