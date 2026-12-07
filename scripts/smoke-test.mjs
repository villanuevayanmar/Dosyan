import assert from 'node:assert/strict';
import { WasmFs } from '@wasmer/wasmfs';
import { unzipSync } from 'fflate';
import { zipStore } from '../src/runtime/zip-store.js';
import path from 'path-browserify';
import { readFile } from 'node:fs/promises';
import { runWasi } from '../src/runtime/wasi-runner.js';

const graphicsHeader = await readFile(new URL('../src/runtime/graphics.h', import.meta.url), 'utf8');
const conioHeader = await readFile(new URL('../src/runtime/conio.h', import.meta.url), 'utf8');
const url = 'https://tyfkda.github.io/xcc/wccfiles.zip';
const response = await fetch(url);
assert.equal(response.ok, true, `toolchain request failed: HTTP ${response.status}`);

const zip = new Uint8Array(await response.arrayBuffer());
assert.ok(zip.byteLength > 100_000, 'toolchain archive should not be empty');
const files = unzipSync(zip);
const wasmFs = new WasmFs();
const fs = wasmFs.fs;

for (const [name, data] of Object.entries(files)) {
  if (!data || data.byteLength === 0) continue;
  const target = `/${name.replace(/^\/+/, '')}`;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, data);
}

fs.mkdirSync('/usr/include', { recursive: true });
fs.writeFileSync('/usr/include/graphics.h', graphicsHeader);
fs.writeFileSync('/usr/include/conio.h', conioHeader);
fs.mkdirSync('/home/wasm', { recursive: true });
fs.mkdirSync('/tmp', { recursive: true });

const environment = {
  HOME: '/home/wasm',
  INCLUDE: '/usr/include',
  LIB: '/usr/lib',
  PATH: '/usr/bin',
  PWD: '/home/wasm',
  USER: 'wasm'
};

let output = '';
const writeSync = fs.writeSync.bind(fs);
fs.writeSync = (fd, buffer, offset, length, position) => {
  if (fd === 1 || fd === 2) {
    const text = typeof buffer === 'string'
      ? buffer
      : new TextDecoder().decode(buffer.subarray(offset || 0, (offset || 0) + (length ?? buffer.byteLength)));
    output += text;
  }
  return writeSync(fd, buffer, offset, length, position);
};

const source = `#include <stdio.h>
#include <graphics.h>

int main()
{
    int gd = DETECT, gm, i;
    initgraph(&gd, &gm, "C:\\\\TC\\\\BGI");
    setcolor(YELLOW);
    circle(200, 200, 50);
    rectangle(100, 100, 300, 230);
    line(10, 10, 20, 20);
    for (i = 0; i < 3; i++) circle(30 + i, 40, 10);
    printf("DOSYAN_SMOKE_OK\\n");
    getch();
    closegraph();
    return 0;
}`;

fs.writeFileSync('/home/wasm/main.c', source);
const compileCode = await runWasi('/usr/bin/cc', ['/usr/bin/cc', '-o', 'program.wasm', 'main.c'], { fs, path, environment });
assert.equal(compileCode, 0, 'C source should compile with the WCC toolchain');
const runCode = await runWasi('/home/wasm/program.wasm', ['program.wasm'], { fs, path, environment });
assert.equal(runCode, 0, 'compiled C program should run successfully');
assert.ok(output.includes('DOSYAN_SMOKE_OK'), 'program printf output should reach stdout');
assert.ok(output.includes('@DOSYAN|INIT'), 'initgraph should emit a graphics event');
assert.ok(output.includes('@DOSYAN|CIRCLE|200|200|50'), 'circle should emit its parameters');
assert.ok(output.includes('@DOSYAN|CIRCLE|30|40|10'), 'looped circle at x=30 should emit a drawing event');
assert.ok(output.includes('@DOSYAN|CIRCLE|31|40|10'), 'looped circle at x=31 should emit a drawing event');
assert.ok(output.includes('@DOSYAN|CIRCLE|32|40|10'), 'looped circle at x=32 should emit a drawing event');
assert.ok(output.includes('@DOSYAN|RECTANGLE|100|100|300|230'), 'rectangle should emit its parameters');
assert.ok(output.includes('@DOSYAN|LINE|10|10|20|20'), 'line should emit its parameters');
assert.ok(output.includes('@DOSYAN|GETCH'), 'getch should emit the pause event');

console.log(`Dosyan smoke test passed (toolchain ${(zip.byteLength / 1024).toFixed(0)} KB).`);

const workerSource = await readFile(new URL('../src/compiler.worker.js', import.meta.url), 'utf8');
assert.ok(workerSource.includes("import { runWasi } from './runtime/wasi-runner.js'"), 'browser worker must use the tested WASI runner');
assert.ok(workerSource.includes('const injectedSource = `#include <graphics.h>\\n${source}`;'), 'browser worker must inject graphics compatibility for school-style source');

const classroomSource = `#include <stdio.h>

int main() {
    int a = 1;
    clrscr();
    printf("Hello %d", a);
    getch();
}`;
const injectedClassroomSource = `#include <graphics.h>\n${classroomSource}`;
fs.writeFileSync('/home/wasm/classroom.c', injectedClassroomSource);
const classroomCompileCode = await runWasi('/usr/bin/cc', [
  '/usr/bin/cc',
  '-o',
  'classroom.wasm',
  'classroom.c'
], { fs, path, environment });
assert.equal(classroomCompileCode, 0, 'school-style C source with only stdio.h should compile');
output = '';
const classroomRunCode = await runWasi('/home/wasm/classroom.wasm', ['classroom.wasm'], { fs, path, environment });
assert.equal(classroomRunCode, 0, 'school-style C program should run successfully');
const clearPosition = output.indexOf('@DOSYAN|CLRCONSOLE');
const helloPosition = output.indexOf('Hello 1');
const keyPosition = output.indexOf('@DOSYAN|GETCH');
assert.ok(clearPosition >= 0, 'clrscr should emit the clear-screen event without graphics.h in source');
assert.ok(helloPosition > clearPosition, 'printf should appear after clrscr');
assert.ok(keyPosition > helloPosition, 'getch should emit its pause event after printf');
console.log('School-style stdio.h, clrscr(), printf(), and getch() workflow passed.');




const generatedBundle = zipStore({
  '.jsdos/dosbox.conf': '[autoexec]\\nc: ',
  '.jsdos/jsdos.json': '{"layersConfig":{"version":2,"layers":[]}}',
  'DOSYAN/MAIN.C': '#include <stdio.h>\\nint main(void) { return 0; }',
  'DOSYAN/BIN/TEST.EXE': new Uint8Array([0, 1, 127, 128, 255])
});
const generatedFiles = unzipSync(generatedBundle);
assert.equal(new TextDecoder().decode(generatedFiles['DOSYAN/MAIN.C']), '#include <stdio.h>\\nint main(void) { return 0; }');
assert.deepEqual(Array.from(generatedFiles['DOSYAN/BIN/TEST.EXE']), [0, 1, 127, 128, 255]);

const dosboxSource = await readFile(new URL('../src/dosbox-preview.js', import.meta.url), 'utf8');
const conioSource = await readFile(new URL('../src/dos-include/conio.h', import.meta.url), 'utf8');
const zipSource = await readFile(new URL('../src/runtime/zip-store.js', import.meta.url), 'utf8');
const conioWrapper = await readFile(new URL('../src/dos-include/stdlib.h', import.meta.url), 'utf8');
const stringWrapper = await readFile(new URL('../src/dos-include/string.h', import.meta.url), 'utf8');
const ctypeWrapper = await readFile(new URL('../src/dos-include/ctype.h', import.meta.url), 'utf8');
for (const required of [
  '/dosyan-files/dwed/BIN/DWED.EXE',
  '/dosyan-files/dwed/BIN/DWEDOVL.EXE',
  '/dosyan-files/small-c/code/bin/cc.exe',
  '/dosyan-files/small-c/code/bin/asm.exe',
  '/dosyan-files/small-c/code/bin/ylink.exe',
  '/dosyan-files/small-c/code/bin/stdio.h',
  '/dosyan-files/small-c/code/smalllib/clib.lib',
  "files['.jsdos/dosbox.conf']",
  "files['.jsdos/jsdos.json']",
  'await dos.run(baseUrl, changesUrl)',
  'commandInterface.persist()',
  "indexedDB.open('dosyan-workspace'",
  "symbol: 'F3'",
  "type: 'Keyboard'"
]) {
  assert.ok(dosboxSource.includes(required), `DOS workspace setup is missing ${required}`);
}
assert.ok(zipSource.includes('export function zipStore(files)'), 'DOS bundle ZIP writer must be present');
assert.ok(dosboxSource.includes("import conioHeader from './dos-include/conio.h?raw'"), 'Runtime must bundle the tested conio.h source');
assert.ok(dosboxSource.includes("import stdlibHeader from './dos-include/stdlib.h?raw'"), 'Runtime must bundle the tested stdlib.h source');
assert.ok(dosboxSource.includes("import stringHeader from './dos-include/string.h?raw'"), 'Runtime must bundle the tested string.h source');
assert.ok(dosboxSource.includes("import ctypeHeader from './dos-include/ctype.h?raw'"), 'Runtime must bundle the tested ctype.h source');
assert.ok(dosboxSource.includes("'BIN' + slash + 'CC MAIN -W'"), 'F8 must use the same warning-safe Small-C compiler invocation as DOSBox CI');
assert.ok(dosboxSource.includes("'IF NOT EXIST MAIN.EXE GOTO END'"), 'F9 must only run an executable that was actually built');
assert.ok(!dosboxSource.includes("'IF ERRORLEVEL 1 GOTO END'"), 'F9 must not rely on the inconsistent DOSBox ERRORLEVEL from Small-C tools');
assert.ok(conioWrapper.includes('#include <stdio.h>'), 'Small-C conio wrappers rely on the bundled stdio declarations');
assert.ok(stringWrapper.includes('#include <stdio.h>'), 'Small-C string declarations must be available through stdio.h');
assert.ok(ctypeWrapper.includes('#include <stdio.h>'), 'Small-C character declarations must be available through stdio.h');
assert.ok(!dosboxSource.includes('initFs'), 'The v7 runtime must use a js-dos bundle, not v8 initFs.');
assert.ok(!dosboxSource.includes('fsChanges'), 'The v7 runtime must not use the v8 fsChanges option.');

console.log('DOSBox bundle creation, startup, mobile controls, and persistence checks passed.');



const mobileIndex = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const mobileStyles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');
const mobileMain = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
assert.ok(mobileIndex.includes('id="code-editor"'), 'homepage must open to the real code editor');
assert.ok(mobileIndex.includes('id="run-button"'), 'homepage must provide a Run control');
assert.ok(mobileIndex.includes('id="code-highlight"'), 'homepage must include the syntax highlighting layer');
assert.ok(mobileIndex.includes('id="line-numbers"'), 'homepage must include line numbers');
assert.ok(mobileIndex.includes('id="output-view"'), 'homepage must include a program output view');
assert.ok(!mobileIndex.includes('dosbox-player') && !mobileIndex.includes('F1'), 'homepage must not start the DOSBox or show PC function keys');
assert.ok(!mobileIndex.includes('virtual-keyboard'), 'homepage must not embed a simulated keyboard');
assert.ok(mobileMain.includes('window.visualViewport'), 'mobile layout must track the browser viewport when the keyboard opens');
assert.ok(mobileMain.includes('editor.focus({ preventScroll: true })'), 'returning to code must focus the real editor');
assert.ok(mobileStyles.includes('caret-color:'), 'native textarea caret must remain visible');
assert.ok(mobileStyles.includes('env(safe-area-inset-top)'), 'mobile layout must respect the top safe area');
assert.ok(!mobileStyles.includes('.dos-menu') && !mobileStyles.includes('.mobile-tabs'), 'phone editor must not use the old desktop menu or editor/output tabs');

console.log('Dosyan mobile editor structure and native-input hooks passed.');

assert.ok(mobileIndex.includes('Dosyan - Yanmar'), 'top bar must show the Dosyan - Yanmar product title');
assert.ok(mobileIndex.includes('id="shortcut-bar"'), 'editor must include the mobile shortcut strip');
for (const shortcut of ['shift', 'tab', 'find', 'undo', 'redo', 'up', 'save', 'escape', 'ctrl', 'alt', 'home', 'end', 'left', 'down', 'right']) {
  assert.ok(mobileIndex.includes(`data-shortcut="${shortcut}"`), `mobile editor shortcut ${shortcut} must be present`);
}
for (const handler of ['function undo()', 'function redo()', 'function findNext()', 'function moveCaret(direction)', 'function indentCode(']) {
  assert.ok(mobileMain.includes(handler), `mobile shortcut handler missing: ${handler}`);
}


assert.ok(mobileIndex.includes('id="back-to-code"'), 'output screen must have a back control');
assert.ok(!mobileIndex.includes('id="console-output"'), 'stdio must not use a separate console pane');
assert.ok(!mobileIndex.includes('id="run-status"'), 'output screen must not show compiler status text');
assert.ok(!mobileIndex.includes('id="continue-program"'), 'getch must not require a separate Continue button');
assert.ok(mobileMain.includes('function appendOutputText('), 'stdio must render into the graphics canvas');
assert.ok(mobileMain.includes('ctx.fillText(character, outputTextCursor.x, outputTextCursor.y)'), 'stdio text must be drawn on the shared canvas');
assert.ok(mobileMain.includes("outputView.addEventListener('pointerdown'"), 'tapping the output must resume getch');
assert.ok(mobileMain.includes("appShell.classList.add('output-mode')"), 'Run must switch to full-screen output mode');
assert.ok(mobileMain.includes("action.method === 'TEXT'"), 'stdio chunks must be queued with graphics output');


assert.ok(graphicsHeader.split('fflush(stdout)').length - 1 >= 15, 'graphics calls must flush events immediately for live animation');
assert.ok(!mobileMain.includes("await new Promise(resolve => requestAnimationFrame(resolve))"), 'drawing calls must not insert a frame wait after every primitive');
assert.ok(mobileMain.includes("action.method === 'DELAY'") && mobileMain.includes("setTimeout(resolve, duration)"), 'delay() must remain the explicit timed playback pause');
assert.ok(mobileMain.includes("action.method === 'GETCH'") && mobileMain.includes("keyResume = resolve"), 'getch() must still pause playback until a tap');
assert.ok(mobileMain.includes("backButton.hidden = false;"), 'Back control must appear as soon as output opens');


const turboIndex = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const turboMain = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const turboStyles = await readFile(new URL('../src/styles.css', import.meta.url), 'utf8');
const readmeSource = await readFile(new URL('../README.md', import.meta.url), 'utf8');
assert.ok(turboIndex.includes('id="turbo-c-button"'), 'homepage must expose the Turbo C 2.01 mode');
assert.ok(turboIndex.includes('id="turbo-c-frame"'), 'Turbo C mode must provide an emulator frame');
assert.ok(turboIndex.includes('https://archive.org/embed/msdos_borland_turbo_c_2.01'), 'Turbo C mode must use the official Archive.org embed');
assert.ok(turboIndex.includes('id="turbo-c-back"'), 'Turbo C mode must provide a return control');
assert.ok(turboMain.includes('function openTurboC()') && turboMain.includes('turboCIframe.src = turboCIframe.dataset.src'), 'Turbo C emulator must load on demand');
assert.ok(turboMain.includes('function closeTurboC()') && turboMain.includes("turboCBackButton.addEventListener('click', closeTurboC)"), 'Turbo C mode must be closable');
assert.ok(turboStyles.includes('.turbo-c-view') && turboStyles.includes('.turbo-c-frame'), 'Turbo C mode must have a full-screen responsive layout');
assert.ok(readmeSource.includes('not automatically transferred'), 'README must document the separate Turbo C and WCC environments');
console.log('Borland Turbo C 2.01 emulator mode wiring passed.');
