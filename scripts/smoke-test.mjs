import assert from 'node:assert/strict';
import { runClang } from '@yowasp/clang';
import { WASI, File, OpenFile, ConsoleStdout, PreopenDirectory } from '@bjorn3/browser_wasi_shim';
import { readFile } from 'node:fs/promises';

const runtime = new URL('../src/runtime/', import.meta.url);
const [graphicsHeader, graphicsSource, conioHeader, conioSource] = await Promise.all([
  readFile(new URL('graphics.h', runtime), 'utf8'),
  readFile(new URL('graphics.c', runtime), 'utf8'),
  readFile(new URL('conio.h', runtime), 'utf8'),
  readFile(new URL('conio.c', runtime), 'utf8')
]);

const source = `#include <graphics.h>
#include <conio.h>
#include <stdio.h>
int main(void) {
    int gd = DETECT, gm;
    initgraph(&gd, &gm, "C:\\\\TC\\\\BGI");
    setcolor(YELLOW);
    circle(200, 200, 50);
    rectangle(100, 100, 300, 230);
    line(10, 10, 20, 20);
    outtextxy(40, 40, "BGI test");
    printf("BGI smoke test\\n");
    getch();
    closegraph();
    return 0;
}`;

const output = await runClang([
  'clang', '--target=wasm32-wasi', '-std=gnu89', '-O0',
  '-Wno-implicit-function-declaration', '-Wl,--export-memory', '-I.',
  'main.c', 'graphics.c', 'conio.c', '-o', 'program.wasm'
], {
  'main.c': source,
  'graphics.h': graphicsHeader,
  'graphics.c': graphicsSource,
  'conio.h': conioHeader,
  'conio.c': conioSource
});

const wasmBytes = output['program.wasm'];
assert.ok(wasmBytes, 'compiler should emit program.wasm');
const module = await WebAssembly.compile(wasmBytes);
const calls = [];
const host = {
  dosyan_bgi_init: (...args) => calls.push(['init', ...args]),
  dosyan_bgi_close: () => calls.push(['close']),
  dosyan_bgi_clear: () => calls.push(['clear']),
  dosyan_bgi_set_color: value => calls.push(['color', value]),
  dosyan_bgi_set_background: value => calls.push(['background', value]),
  dosyan_bgi_set_fill: (...args) => calls.push(['fill', ...args]),
  dosyan_bgi_set_line: (...args) => calls.push(['line-style', ...args]),
  dosyan_bgi_set_viewport: (...args) => calls.push(['viewport', ...args]),
  dosyan_bgi_line: (...args) => calls.push(['line', ...args]),
  dosyan_bgi_rectangle: (...args) => calls.push(['rectangle', ...args]),
  dosyan_bgi_circle: (...args) => calls.push(['circle', ...args]),
  dosyan_bgi_ellipse: (...args) => calls.push(['ellipse', ...args]),
  dosyan_bgi_arc: (...args) => calls.push(['arc', ...args]),
  dosyan_bgi_pixel: (...args) => calls.push(['pixel', ...args]),
  dosyan_bgi_get_pixel: () => 0,
  dosyan_bgi_text: (...args) => calls.push(['text', ...args]),
  dosyan_bgi_bar: (...args) => calls.push(['bar', ...args]),
  dosyan_bgi_pieslice: (...args) => calls.push(['pieslice', ...args]),
  dosyan_bgi_poly: (...args) => calls.push(['poly', ...args]),
  dosyan_console_clear: () => calls.push(['console-clear']),
  dosyan_getch: () => 13,
  dosyan_kbhit: () => 0,
  dosyan_delay: () => {}
};
const env = {};
for (const item of WebAssembly.Module.imports(module)) {
  if (item.module === 'env') {
    assert.ok(host[item.name], `host function ${item.name} should exist`);
    env[item.name] = host[item.name];
  }
}
const stdoutDecoder = new TextDecoder();
const stdout = new ConsoleStdout(buffer => calls.push(['stdout', stdoutDecoder.decode(buffer, { stream: true })]));
const wasi = new WASI(['program'], [], [
  new OpenFile(new File([])),
  stdout,
  new ConsoleStdout(buffer => calls.push(['stderr', new TextDecoder().decode(buffer)])),
  new PreopenDirectory('.', [])
]);
const instance = await WebAssembly.instantiate(module, {
  wasi_snapshot_preview1: wasi.wasiImport,
  env
});
wasi.start(instance);

for (const name of ['init', 'circle', 'rectangle', 'line', 'text', 'close']) {
  assert.ok(calls.some(call => call[0] === name), `program should emit ${name}`);
}
assert.ok(calls.some(call => call[0] === 'stdout' && call[1].includes('BGI smoke test')));
console.log('Dosyan smoke test passed.');
