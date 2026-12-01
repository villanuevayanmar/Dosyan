# DOSYAN — DOS C programming workspace

DOSYAN opens directly into a DOS environment in the browser. The emulator starts a DOS text editor with C syntax highlighting; the editor's function-key shortcuts compile and run C programs inside DOSBox.

## Start coding

Open the website. DOSBox mounts its virtual C drive and opens `MAIN.C` in DWED automatically.

| Key | Action |
|---|---|
| F2 | Save the current file |
| F3 | Open or create a file |
| F5 | Show DOSYAN help |
| F8 | Compile, assemble, and link `MAIN.C` |
| F9 | Build and run `MAIN.EXE` |

On phones, use the js-dos virtual keyboard button to type. The DOSYAN touch controls provide F2, F3, F5, F8, and F9 directly.

## Included DOS toolchain

- **DOS emulator:** js-dos v7 / DOSBox.
- **Editor:** DWED, a small DOS text editor with C syntax highlighting.
- **Compiler:** Small-C 2.5 for 16-bit DOS.
- **Assembler and linker:** Small-Assembler and YLink.
- **C library:** the Small-C `STDIO.H` header, `CLIB.LIB` runtime, and `ASM.LIB` helper routines.
- **Console header:** DOSYAN's BIOS-based `CONIO.H` provides `getch`, `getche`, `kbhit`, and `clrscr`.

The Small-C header declares a set of input/output, file, string, and character functions. The `STDLIB.H`, `STRING.H`, and `CTYPE.H` headers route to those declarations. They are not complete ISO C library implementations.

## Important compatibility limits

This is a lightweight DOS C environment, **not Borland Turbo C**. DWED is the editor, not the original Turbo C IDE. Small-C supports a subset of C and targets 16-bit DOS; it is not a drop-in replacement for Turbo C.

The original Borland `graphics.h` and BGI driver files are not included. Programs using the school's BGI library cannot compile in this interim environment yet. A full `math.h` library is not included either.

The previous WCC-based browser graphics practice lab is still available at [`/bgi-lab.html`](/bgi-lab.html). It uses a separate compatibility renderer and should not be confused with the DOSBox workspace.

## Files and persistence

The editor and compiler files are loaded as small, separate assets through same-origin Vercel routes. The js-dos runtime is also routed through the Dosyan domain so its worker assets do not hit the browser's cross-origin worker restriction.

DOS file changes are saved locally in the browser's IndexedDB. They remain on that browser and can be cleared by browser storage management; they are not synced between devices.

An internet connection is required to load the emulator runtime and toolchain files. No database, paid API, or paid hosting service is required by this workspace.

## Development

Requirements: Node.js 22+ and npm.

```sh
npm install
npm run dev
npm test
npm run build
```

The main smoke test verifies the existing WCC compatibility lab and DOS workspace setup.

To run the real 16-bit Small-C integration test locally, install DOSBox, then run:

```sh
npm run test:dos
```

That headless test compiles and runs a DOS C program using `stdio.h`, file operations, memory allocation, string functions, character checks, and the DOSYAN `conio.h` header. Interactive keyboard input such as `scanf()` still needs a separate test in a browser session.

## Third-party software

See [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for the source repositories, attribution, and license notices for js-dos, DWED, Small-C, and YLink.
