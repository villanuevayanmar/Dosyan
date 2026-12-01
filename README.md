# Dosyan — BGI Lab

Dosyan is a browser-based C practice workspace for writing familiar BGI-style drawing calls on a phone or computer.

## Runtime

- **C compiler:** XCC's WCC WebAssembly compiler and its bundled C library.
- **Graphics:** a small `graphics.h` compatibility header that turns familiar BGI calls into drawing events rendered on a 640×480 HTML canvas.
- **Editor:** lightweight source editor with local autosave, file import/export, and optional example programs.
- **Execution:** the compiler and program run in browser workers. Source code is not uploaded to a Dosyan backend.

The compiler filesystem is fetched through a Vercel rewrite from the public XCC WebAssembly compiler distribution. The first run downloads and caches this small compiler archive; no Termux, SDL2, VNC, or desktop Linux installation is required.

## Important compatibility limits

Dosyan is **not DOSBox and does not run Borland Turbo C**. It uses a modern C compiler with a WebAssembly target and a BGI-compatible drawing interface. This is intended for practising common C syntax and drawing commands, not to guarantee identical behavior to Turbo C in the computer laboratory.

Implemented drawing commands include:

- `initgraph`, `closegraph`, `cleardevice`
- `circle`, `line`, `rectangle`, `ellipse`, `arc`
- `setcolor`, `setbkcolor`, `setfillstyle`, `setlinestyle`
- `putpixel`, `outtextxy`, `bar`, `bar3d`
- `fillellipse`, `pieslice`, `sector`, `drawpoly`, `fillpoly`
- `getmaxx`, `getmaxy`, `delay`, `getch`, `clrscr`

Some calls are approximations. `getpixel` currently returns 0; palette management, flood fill, image capture/restore, fonts, and the complete BGI API are not implemented. `getch` pauses graphics playback in the browser; it does not return the typed key to the C program.

## Local development

Requirements: Node.js 22+ and npm.

```sh
npm install
npm run dev
```

Vite proxies `/wccfiles.zip` to the public XCC distribution during local development. The Vercel deployment uses the same path through an external rewrite.

```sh
npm test
npm run build
npm run preview
```

## Examples

The editor starts with a simple `stdio.h` Hello World program. The examples menu contains basic shapes and a moving-circle exercise. The user writes their own drawings; no finished submarine or other task-specific drawing is preloaded.

## Third-party runtime

The C compiler is provided by [tyfkda/xcc](https://github.com/tyfkda/xcc), an MIT-licensed project. See `THIRD_PARTY_NOTICES.md` for its license notice. The public browser distribution is served from [tyfkda.github.io/xcc](https://tyfkda.github.io/xcc/).

## DOS coding workspace

DOSYAN starts js-dos v7 and builds a small `.jsdos` ZIP in the browser from cached, same-origin downloads. The bundle contains:

- **Editor:** DWED with C syntax highlighting.
- **Compiler:** Small-C 2.5, Small-Assembler, and YLink.
- **C library:** Small-C `STDIO.H` and `CLIB.LIB`.
- **Console helpers:** a small BIOS-based `CONIO.H` for `getch`, `getche`, `kbhit`, and `clrscr`.
- **Mobile controls:** function keys, including F2, F3, F5, F8 and F9, plus a soft-keyboard toggle.

DOSBox mounts the bundled files and opens `MAIN.C` in DWED automatically. F2 saves, F3 opens files, F5 shows help, F8 compiles and links, and F9 builds and runs.

The v7 command interface's `persist()` method saves filesystem changes to browser IndexedDB every ten seconds and when the page is hidden. These saves are local to that browser and may be cleared by browser storage management.

This is a lightweight DOS C workspace, **not Borland Turbo C**. Small-C implements a subset of C, and its `STDIO.H` is not the complete ISO C library. The included `CONIO.H` is a small DOS BIOS helper, not Borland's original header. Original `graphics.h` and BGI drivers are not included, so BGI programs cannot compile yet.

The previous browser-based WCC/BGI compatibility workspace remains available at `/bgi-lab.html`.
