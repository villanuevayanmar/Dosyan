# Dosyan

Dosyan - Yanmar is a phone-first C editor that runs C programs in the browser. Open the site to reach the source editor directly, tap the code to use the phone's normal keyboard, and press Run to compile and execute.

## What it uses

- **Editor:** Native HTML textarea with line numbers and syntax highlighting. Typing uses the device's browser keyboard; there is no simulated PC keyboard.
- **Compiler:** The WCC browser toolchain, compiled to WebAssembly and executed in a Web Worker.
- **Graphics:** A canvas renderer driven by graphics events emitted from the C program through Dosyan's `graphics.h` compatibility header.
- **Storage:** Source code is autosaved in the current browser's local storage. It is not synced across devices.

The compiler toolchain is fetched from the existing `/wccfiles.zip` route on first use. An internet connection is needed to load the site and that toolchain. There is no paid compiler API, database, or paid hosting dependency.

## Supported C workflow

The bundled toolchain supports a useful subset of C and includes `stdio.h`. The browser smoke test compiles and runs a program using `printf` and checks that graphics events are emitted.

The worker automatically includes Dosyan's `graphics.h` compatibility header, so the school-style program can use `clrscr()` and `getch()` with only `#include <stdio.h>`, just like the known CTU Naga Extension lab example. These are compatibility shims, not standard C functions. `getch()` currently pauses output playback until the screen is tapped, but returns `0` immediately to the C program. The actual key is not yet delivered to C.

This is not a complete ISO C library, a full Turbo C compiler, or a complete Borland BGI implementation. Standard input such as interactive `scanf()` is not wired to the phone keyboard.

## Mobile editor shortcuts

The shortcut strip is shown while the editor or Find field is focused. It provides: Shift selection mode; Tab indentation (Shift+Tab outdents); Find next; Undo; Redo; Up/Down/Left/Right/Home/End cursor movement; Save; Escape to dismiss the keyboard; and Ctrl/Alt modifier toggles. The editor itself remains a real textarea so normal Android keyboard input and selection continue to work.\n\n## Graphics compatibility

The current header exposes these BGI-style names:

- Setup and screen: `initgraph`, `closegraph`, `restorecrtmode`, `cleardevice`, `clearviewport`, `clrscr`
- Colors and drawing state: `setcolor`, `getcolor`, `setbkcolor`, `getbkcolor`, `setfillstyle`, `setlinestyle`, `setviewport`
- Primitives: `line`, `rectangle`, `circle`, `ellipse`, `arc`, `putpixel`, `outtextxy`, `bar`, `bar3d`, `fillellipse`, `pieslice`, `sector`, `drawpoly`, `fillpoly`
- Queries and timing: `getmaxx`, `getmaxy`, `getmaxcolor`, `graphresult`, `grapherrormsg`, `delay`, `getch`, `getche`, `kbhit`, `getpixel`

These names do not all have full Borland semantics. In particular, `getpixel()` currently returns 0, `kbhit()` returns 0, and `graphresult()` always returns `grOk`. `getch()` and `getche()` pause the browser's graphics-event playback at the point where the marker is processed; they do not provide true interactive character input to the C program. Fill patterns are currently simplified by the renderer rather than matching every BGI hatch pattern. Do not assume unsupported BGI functions are available.

Graphics commands are flushed by the compatibility header and applied in order without an artificial frame wait after each drawing call. The browser presents the resulting canvas on its normal display refresh. Calls to `delay()` add an explicit pause to output playback at the requested point, up to 65,535 ms. The WASM program itself is not suspended by that playback pause yet. The C program itself runs in a worker with a 30-second execution limit so an infinite loop can be stopped without leaving the editor page blocked.

## Editing and running

1. Open Dosyan; the editor is the first screen.
2. Tap the code to bring up the Android/browser keyboard.
3. Edit the C source. Changes are autosaved in that browser.
4. Tap Run. The editor switches to one full-screen black output surface. `printf()` text and BGI graphics appear together on the same screen.
5. Drawing calls run without a forced wait between shapes; `delay()` controls explicit animation pauses, and `getch()` pauses the output until you tap anywhere. Back appears immediately.

The full-screen output canvas opens when you tap Run. `printf()` and BGI drawing commands share that same screen, including programs that do not call `initgraph()`. Graphics events are flushed by the C compatibility header and drawn in order without an artificial per-operation frame delay. This does not currently provide a general-purpose interactive terminal or persistent virtual C filesystem.

## Legacy DOSBox workspace

The earlier js-dos/DOSBox and DWED experiment remains available at `/dosbox.html`. It is not the default experience. It requires a larger browser runtime and uses DOS-style controls, so it is not the recommended phone-first editor.

## Borland Turbo C 2.01 mode

The **TC 2.01** button opens the Internet Archive's official embedded DOSBox preview for Borland Turbo C 2.01. This runs the archived Turbo C environment rather than the WCC compiler used by the phone-first editor. Dosyan does not copy or re-host Borland's archived program files.

The emulator is hosted by Internet Archive and requires an internet connection. Code typed into the Turbo C IDE stays inside that emulated DOS environment; it is not automatically transferred to the WCC editor or its local browser save. The archived release is a reference candidate, not confirmation that the school uses this exact version. We should compare it with the school's own installation when those files become available.

## Development

Requires Node.js 22+ and npm.

```sh
npm install
npm run dev
npm test
npm run build
```

`npm test` loads the browser toolchain, compiles and runs a C smoke program, checks graphics event output, and verifies the legacy DOSBox bundle wiring.

The optional `npm run test:dos` runs the older 16-bit Small-C/DOSBox integration test. It needs DOSBox installed locally. It is not part of the standard CI check because that legacy headless DOSBox run currently times out in the hosted runner.

See `THIRD_PARTY_NOTICES.md` for bundled and referenced software notices.
