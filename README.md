# Shadow Pix

Professional image editor. 12 filters, DeepFlow Engine, RGB histogram, 8 formats. Rust + Tauri 2 for native speed. Zero ads, zero tracking, 100% local.

By [Nakedo Corp](https://nakedo.ai) / Shadows Company.

## Features

- **12 Image Filters** — Brightness, Contrast, HSL, Blur, Sharpen, Posterize, Grayscale, Sepia, Invert, Vignette, Noise Reduction, Auto-Enhance
- **DeepFlow Engine** — Selective Color, Split Toning, Channel Mixer, Film Emulation, Chromatic Aberration, Motion Blur, Detail Enhance, Auto White Balance
- **RGB Histogram** — Real-time RGBA display with Levels (black/white point, gamma)
- **8 Export Formats** — PNG, JPEG, BMP, WebP, GIF, ICO, TIFF
- **Drawing Tools** — Pencil, Line, Rectangle, Ellipse with color picker
- **Text Overlay** — Place text on images with font control
- **Crop, Resize, Rotate, Flip** — Full transform toolkit
- **20-level Undo/Redo** — Never lose your work

## Tech Stack

- **Rust** — Native image processing via `image` crate
- **Tauri v2** — Lightweight desktop runtime
- **React 19** — Modern reactive UI
- **TypeScript** — Type-safe frontend
- **Vite 6** — Fast dev server and build

## Install

```bash
npm install
npm run tauri dev
```

## Build

```bash
npm run tauri build
```

## Philosophy

> Zero ads. Zero tracking. Zero paywall. 100% local processing.

## License

MIT

---

*Ad Umbram, Ad Lucem.*
