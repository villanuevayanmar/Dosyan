import { runClang } from '@yowasp/clang';
import {
  WASI,
  File,
  OpenFile,
  ConsoleStdout,
  PreopenDirectory
} from '@bjorn3/browser_wasi_shim';
import graphicsHeader from './runtime/graphics.h?raw';
import graphicsSource from './runtime/graphics.c?raw';
import conioHeader from './runtime/conio.h?raw';
import conioSource from './runtime/conio.c?raw';

let keyState;
let wasmMemory;
const decoder = new TextDecoder();

function print(type, text) {
  self.postMessage({ type, text: String(text) });
}

function readCString(pointer) {
  if (!wasmMemory || pointer === 0) return '';
  const bytes = new Uint8Array(wasmMemory.buffer);
  let end = pointer;
  while (end < bytes.length && bytes[end] !== 0) end++;
  return decoder.decode(bytes.subarray(pointer, end));
}

function waitForKey() {
  if (!keyState) return 0;
  print('wait-key', 'PROGRAM WAITING FOR A KEY');
  while (Atomics.load(keyState, 0) === 0) {
    Atomics.wait(keyState, 0, 0);
  }
  return Atomics.exchange(keyState, 0, 0);
}

function hostImports() {
  const draw = (method, args) => self.postMessage({ type: 'draw', method, args });
  return {
    dosyan_bgi_init: (width, height) => draw('init', [width, height]),
    dosyan_bgi_close: () => draw('close', []),
    dosyan_bgi_clear: () => draw('clear', []),
    dosyan_bgi_set_color: color => draw('setColor', [color]),
    dosyan_bgi_set_background: color => draw('setBackground', [color]),
    dosyan_bgi_set_fill: (pattern, color) => draw('setFill', [pattern, color]),
    dosyan_bgi_set_line: (style, width) => draw('setLine', [style, width]),
    dosyan_bgi_set_viewport: (left, top, right, bottom, clip) => draw('setViewport', [left, top, right, bottom, clip]),
    dosyan_bgi_line: (x1, y1, x2, y2) => draw('line', [x1, y1, x2, y2]),
    dosyan_bgi_rectangle: (left, top, right, bottom) => draw('rectangle', [left, top, right, bottom]),
    dosyan_bgi_circle: (x, y, radius) => draw('circle', [x, y, radius]),
    dosyan_bgi_ellipse: (x, y, start, end, rx, ry, fill) => draw('ellipse', [x, y, start, end, rx, ry, fill]),
    dosyan_bgi_arc: (x, y, start, end, radius) => draw('arc', [x, y, start, end, radius]),
    dosyan_bgi_pixel: (x, y, color) => draw('pixel', [x, y, color]),
    dosyan_bgi_get_pixel: () => 0,
    dosyan_bgi_text: (x, y, pointer) => draw('text', [x, y, readCString(pointer)]),
    dosyan_bgi_bar: (left, top, right, bottom) => draw('bar', [left, top, right, bottom]),
    dosyan_bgi_pieslice: (x, y, start, end, rx, ry, fill) => draw('pieslice', [x, y, start, end, rx, ry, fill]),
    dosyan_bgi_poly: (pointer, count, fill) => {
      if (!wasmMemory || count < 0 || count > 10000) return;
      const values = new Int32Array(wasmMemory.buffer, pointer, count * 2);
      draw('poly', [Array.from(values), fill]);
    },
    dosyan_console_clear: () => print('clear-console', ''),
    dosyan_getch: waitForKey,
    dosyan_kbhit: () => keyState && Atomics.load(keyState, 0) !== 0 ? 1 : 0,
    dosyan_delay: milliseconds => {
      if (keyState && milliseconds > 0) Atomics.wait(keyState, 1, 0, Math.min(milliseconds, 60000));
    }
  };
}

async function compileAndRun({ source, keyBuffer }) {
  keyState = new Int32Array(keyBuffer);
  self.postMessage({ type: 'status', text: 'COMPILING C SOURCE…' });

  const files = {
    'main.c': source,
    'graphics.h': graphicsHeader,
    'graphics.c': graphicsSource,
    'conio.h': conioHeader,
    'conio.c': conioSource
  };
  const output = await runClang([
    'clang',
    '--target=wasm32-wasi',
    '-std=gnu89',
    '-O0',
    '-Wno-implicit-function-declaration',
    '-Wno-int-conversion',
    '-Wl,--export-memory',
    '-I.',
    'main.c',
    'graphics.c',
    'conio.c',
    '-o',
    'program.wasm'
  ], files, {
    stdout: text => print('compiler-log', text),
    stderr: text => print('compiler-log', text)
  });

  const wasmBytes = output['program.wasm'];
  if (!wasmBytes) throw new Error('The compiler did not produce program.wasm.');

  self.postMessage({ type: 'status', text: 'STARTING GRAPHICS PROGRAM…' });
  const stdoutDecoder = new TextDecoder();
  const stderrDecoder = new TextDecoder();
  const stdout = new ConsoleStdout(buffer => print('stdout', stdoutDecoder.decode(buffer, { stream: true })));
  const stderr = new ConsoleStdout(buffer => print('stderr', stderrDecoder.decode(buffer, { stream: true })));
  const fds = [
    new OpenFile(new File([])),
    stdout,
    stderr,
    new PreopenDirectory('.', [])
  ];
  const wasi = new WASI(['program'], [], fds);
  const module = await WebAssembly.compile(wasmBytes);
  const instance = await WebAssembly.instantiate(module, {
    wasi_snapshot_preview1: wasi.wasiImport,
    env: hostImports()
  });
  wasmMemory = instance.exports.memory;
  if (!wasmMemory) throw new Error('The program memory was not exported.');
  const exitCode = wasi.start(instance);
  self.postMessage({ type: 'finished', exitCode });
}

self.onmessage = async event => {
  if (event.data?.type !== 'run') return;
  try {
    await compileAndRun(event.data);
  } catch (error) {
    print('error', error?.message || error);
  }
};
