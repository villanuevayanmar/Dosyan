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

## DOSBox prototype

Open [the DOSBox prototype](/dosbox.html) to test the browser emulator shell. It uses the js-dos v7 browser runtime and a tiny local `.jsdos` bundle. The bundle contains only DOSBox configuration; it does **not** include DOS, Turbo C, the Turbo C compiler, its headers, libraries, or BGI drivers.

The prototype therefore boots to DOSBox's built-in shell and does not compile C programs yet. When an authorized Turbo C installation becomes available, it can be added as a separate user-provided disk image or installation package instead of being committed to this public repository.

The js-dos v7 runtime is loaded from the project's official js-dos CDN. Its runtime assets require an internet connection the first time they load. Browser/mobile behavior still needs testing on a physical Android device.


The js-dos v7 runtime is served through the same-origin `/jsdos-runtime/` route to keep browser worker scripts on the Dosyan origin. The DOSBox page is a minimal full-screen emulator workspace; Turbo C still needs to be supplied before it can open the IDE automatically.


## Default DOS coding workspace

The site opens the DOSBox workspace directly. It downloads the lightweight DOS editor and C toolchain through same-origin Vercel routes:

- **Editor:** DWED with C syntax highlighting and save/open shortcuts.
- **Compiler:** Small-C 2.5, Small-Assembler, and YLink.
- **Libraries:** Small-C `STDIO.H` and `CLIB.LIB`, plus familiar declarations for string, character, allocation, and file functions.
- **Console helpers:** a small BIOS-based `CONIO.H` for `getch`, `getche`, `kbhit`, and `clrscr`.
- **Shortcuts:** F2 save, F3 open, F5 help, F8 compile/link, F9 build/run.

This is an interim lightweight DOS C workspace, **not Borland Turbo C**. Small-C implements a C subset; its `STDIO.H` is not the complete ISO C library. The included `CONIO.H` is a small DOS BIOS helper, not Borland's original header. Original `graphics.h` and BGI drivers are not included, so BGI graphics programs cannot compile yet.

The previous browser-based WCC/BGI compatibility workspace remains available at `/bgi-lab.html`. Turbo C installation files are not included.
