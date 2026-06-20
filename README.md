# Shutterstrip

A browser-based photobooth built with vanilla HTML, CSS, and JavaScript. Capture four photos, review and retake any of them individually, pick a layout and color theme, then download or print your strip.

No frameworks, no build step, no backend — everything runs client-side in the browser.

## Features

- Live camera preview with filters (Normal, Black & White, Vintage Sepia, Vivid Pop)
- 4-shot capture sequence with a 3-2-1 countdown
- **Review screen** — delete and retake any individual shot before finalizing, instead of redoing the whole sequence
- Two layouts: vertical strip or 2×2 grid
- Four color themes: Classic, Noir, Blush, Mint — each with a matching frame color
- Custom caption text plus an automatic date stamp on every strip
- Front/back camera switching, auto-detected and only shown on devices that actually have more than one camera
- One-click print with an isolated print layout (won't print the rest of the page)
- Session gallery of your last 5 strips, for quick re-download without retaking
- Defensive error handling throughout — a failure anywhere in the capture flow always returns the UI to a usable state instead of getting stuck

## Tech stack

- Vanilla HTML / CSS / JavaScript
- `MediaDevices.getUserMedia` for camera access
- `<canvas>` for capturing frames and compositing the final strip
- Google Fonts: Bebas Neue, Space Grotesk, Space Mono

## Project structure

```
shutterstrip/
├── index.html
├── style.css
├── script.js
└── shutter.mp3
```

All four files need to stay in the same folder — `index.html` references the other three by relative path.

## Running locally

Camera access requires a **secure context**: either `https://` or `http://localhost`. Opening `index.html` directly from disk (`file://`) will fail to request camera permission in most browsers.

Easiest option, from inside the project folder:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.

(Any static server works — `npx serve`, the VS Code "Live Server" extension, etc.)

## Deploying to GitHub Pages

GitHub Pages serves everything over HTTPS by default, which is exactly what the camera needs — no extra configuration required.

1. Create a new repository on GitHub, then from inside the project folder:

   ```bash
   git init
   git add .
   git commit -m "Initial commit: shutterstrip"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<repo-name>.git
   git push -u origin main
   ```

2. On GitHub: **Settings → Pages**.
3. Under **Source**, select the `main` branch and `/ (root)` folder, then **Save**.
4. After a minute or two, the site goes live at:

   ```
   https://<your-username>.github.io/<repo-name>/
   ```

5. Open that link and allow camera access when prompted.

## Browser support

Built on standard, widely supported Web APIs (`getUserMedia`, `<canvas>`, Promise-based `HTMLMediaElement.play()`). Works in current versions of Chrome, Edge, Firefox, and Safari.

Safari is historically the strictest browser about audio autoplay policy. If the shutter sound is silent on the very first photo of a session but plays normally for the rest, that's a known platform quirk and not a bug in the code.

## A note on `shutter.mp3`

Before pushing this to a public repository, confirm you have redistribution rights for the sound effect — most royalty-free SFX sites are fine with this, it's just worth a quick check of the license you downloaded it under.

## License

Not set. If you want this public, GitHub's repo creation flow has a built-in "Choose a license" option — MIT is a common, permissive choice for a portfolio project, but pick whatever fits your goals.
