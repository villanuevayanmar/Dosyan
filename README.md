# Dosyan — BGI Lab

A browser-based C practice environment with a small BGI-compatible graphics layer. It is designed for students who want to practise familiar `graphics.h` drawing calls on a phone without installing a desktop Linux environment.

## What it is (and is not)

- Compiles C in the browser to WebAssembly using YoWASP Clang.
- Runs the compiled program in a WebAssembly System Interface (WASI) runtime.
- Provides a small `graphics.h` compatibility header and C implementation that forwards drawing calls to a 640×480 HTML canvas.
- Uses familiar calls such as `initgraph`, `circle`, `line`, `rectangle`, `ellipse`, `setcolor`, `putpixel`, `outtextxy`, `bar`, `getch`, `clrscr`, and `delay`.
- Does **not** bundle Borland's Turbo C compiler, proprietary Turbo C files, or DOSBox. It is not a complete DOSBox emulator or a drop-in replacement for every BGI function.

The compiler is configured for GNU C89 compatibility. This is close to the old C style used in many Turbo C classes, but it is not an exact Turbo C compiler: target `int` is 32-bit and some compiler-specific behavior differs. The BGI path passed to `initgraph` is accepted for source compatibility but ignored by the browser runtime.

## Run locally

Requirements: Node.js 22.12+ and npm.

```sh
npm install
npm run dev
```

For the compiler to run, the page needs cross-origin isolation so the worker can use `SharedArrayBuffer`. Vercel headers are configured in `vercel.json`. A local development server may require a browser that supports cross-origin isolation or a local proxy that adds the following headers:

- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`

Build and preview:

```sh
npm run build
npm run preview
```

## BGI compatibility currently implemented

| Function | Status |
| --- | --- |
| `initgraph`, `closegraph`, `restorecrtmode` | Implemented |
| `circle`, `line`, `rectangle`, `ellipse`, `arc` | Implemented |
| `putpixel`, `getpixel` | `putpixel` implemented; `getpixel` currently returns 0 |
| `setcolor`, `getcolor`, `setbkcolor`, `getbkcolor` | Implemented |
| `setfillstyle`, `setlinestyle` | Fill styles currently render as solid fills; line styles are approximated |
| `bar`, `bar3d`, `fillellipse`, `pieslice`, `sector` | Basic support |
| `outtextxy`, `moveto`, `lineto` | Implemented |
| `drawpoly`, `fillpoly` | Implemented |
| `getmaxx`, `getmaxy`, `setviewport`, `clearviewport`, `cleardevice` | Implemented |
| `graphresult`, `grapherrormsg` | Basic stub |
| `getch`, `getche`, `kbhit`, `clrscr`, `delay` | Basic support |

Font styles, flood fill, image operations, palette operations, and the full BGI API are not implemented yet. Add only functions that are needed by your lesson programs and tests.

## Tests

```sh
npm test
npm run build
```

The smoke test compiles and runs C code against the compatibility layer and checks the drawing calls emitted by the program.

## Third-party software

- `@yowasp/clang`: Apache-2.0. Browser-hosted Clang/LLD toolchain.
- `@bjorn3/browser_wasi_shim`: MIT OR Apache-2.0. Browser WASI runtime.
- Vite: MIT.

No proprietary Turbo C or Borland BGI binaries are included.
