# Open House AR Map

This is a deployable Vite + React project for the **Open House AR Map** application.

Currently deployed to https://np-open-house-map.vercel.app/

## Quick start

1. Install dependencies:

```bash
npm install
```

2. Run the dev server:

```bash
npm run dev
```

3. Build for production:

```bash
npm run build
```

4. Preview the production build locally:

```bash
npm run preview
```

## Notes

- Tailwind CSS is provided via CDN in `index.html` for quick testing. For production, consider installing Tailwind and configuring PostCSS.
- The app uses the native `BarcodeDetector` API when available and falls back to `@zxing/browser`.
- Make sure to serve the site over HTTPS on mobile devices for camera access.
