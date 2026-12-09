# Dosyan

Dosyan is a phone-first C editor. Its main Run button compiles and executes the current source with the real Borland Turbo C 2.01 compiler inside DOSBox, then leaves the program's native DOS output on screen.

## First run

Dosyan does not include Borland's compiler files. On the first tap of Run, select your own Turbo C 2.01 ZIP. Two layouts are accepted:

- An installed Turbo C folder containing `BIN/TCC.EXE`, `INCLUDE`, `LIB`, and `BGI`.
- The original `tc201.zip` installer archive containing `DISK1`, `DISK2`, and `DISK3`.

For the original three-disk archive, DOSBox opens the Turbo C installer once. When it asks for the source drive, enter `C:` and choose **Start Installation**. Keep the destination as `C:\TC`. When setup exits, Dosyan automatically continues to compile the editor source. The installer is not shown again after its files have been saved.

The ZIP and installed DOSBox files are stored locally in this browser's IndexedDB. They are not uploaded to a Dosyan server and are not shared between devices or browsers. Clearing this site's browser storage removes the saved compiler installation.

## Normal editing and running

1. Edit the C source in the main editor. It autosaves in the current browser.
2. Tap Run.
3. Dosyan starts a fresh DOSBox session, compiles `MAIN.C` with `C:\TC\BIN\TCC.EXE`, links `GRAPHICS.LIB`, and runs `MAIN.EXE`.
4. Successful compiler output is hidden. If compilation fails, the Turbo C diagnostics are shown. The program runs in DOSBox, so `printf`, `conio.h` input, BGI drawing, and program timing use the real DOS environment rather than the old canvas compatibility shim.
5. Use Back to return to the editor.

The DOSBox environment uses the files from the ZIP you supplied. BGI drivers and character fonts are included from that archive. Code that hard-codes a BGI path should use `C:\TC\BGI`.

## Editor

The editor is a native HTML textarea with line numbers and syntax highlighting. It uses the phone's normal keyboard and provides shortcuts for indentation, find, undo/redo, cursor movement, save, and modifier keys. Source autosave uses the current browser's local storage; it is not cloud-synced.

## Other routes

- `/dosbox.html` is the earlier DOSBox + DWED + Small-C workspace. It is separate from the main editor and does not use Borland Turbo C.
- `/bgi-lab.html` is the earlier browser-based graphics compatibility experiment. The main Run button no longer uses its WCC compiler or canvas graphics shim.

## Development

Requires Node.js 22+ and npm.

```sh
npm install
npm run dev
npm test
npm run build
```

The standard test suite checks the existing browser-toolchain experiment and builds synthetic Turbo C archives to test both installed-folder and original three-disk import layouts, source injection, DOSBox startup configuration, and invalid-archive handling.

`npm run test:dos` runs the older Small-C/DOSBox integration test and requires DOSBox installed locally. It is not part of standard CI.

See `THIRD_PARTY_NOTICES.md` for software notices.
