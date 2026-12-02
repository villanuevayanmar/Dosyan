import { WASI, WASIExitError } from '@wasmer/wasi';
import { WasmFs } from '@wasmer/wasmfs';
import { unzipSync } from 'fflate';
import path from 'path-browserify';
import graphicsHeader from './runtime/graphics.h?raw';
import conioHeader from './runtime/conio.h?raw';

const USER = 'wasm';
const HOME = `/home/${USER}`;
const TMP = '/tmp';
const decoder = new TextDecoder();

let wasmFs = null;
let fs = null;
let environment = {};
let setupPromise = null;

function post(type, extra = {}) {
  self.postMessage({ type, ...extra });
}

function readText(buffer, offset, length) {
  if (typeof buffer === 'string') return buffer;
  const start = Number.isInteger(offset) ? offset : 0;
  const size = Number.isInteger(length) ? length : buffer.byteLength - start;
  return decoder.decode(buffer.subarray(start, start + size));
}

function installOutputCapture() {
  const originalWriteSync = fs.writeSync.bind(fs);
  fs.writeSync = (fd, buffer, offset, length, position) => {
    if (fd === 1 || fd === 2) {
      post('console', {
        text: readText(buffer, offset, length),
        isError: fd === 2
      });
    }
    return originalWriteSync(fd, buffer, offset, length, position);
  };
}

function makeDirectories() {
  fs.mkdirSync(TMP, { recursive: true });
  fs.mkdirSync(HOME, { recursive: true });
}

async function setup() {
  if (setupPromise) return setupPromise;

  setupPromise = (async () => {
    post('status', { text: 'LOADING C TOOLCHAIN…' });

    const response = await fetch('/wccfiles.zip');
    if (!response.ok) {
      throw new Error(`C toolchain download failed: HTTP ${response.status}`);
    }

    const archive = new Uint8Array(await response.arrayBuffer());
    const files = unzipSync(archive);

    wasmFs = new WasmFs();
    fs = wasmFs.fs;

    for (const [name, data] of Object.entries(files)) {
      if (!data || data.byteLength === 0) continue;
      const target = `/${name.replace(/^\/+/, '')}`;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, data);
    }

    fs.mkdirSync('/usr/include', { recursive: true });
    fs.writeFileSync('/usr/include/graphics.h', graphicsHeader);
    fs.writeFileSync('/usr/include/conio.h', conioHeader);

    environment = {
      HOME,
      INCLUDE: '/usr/include',
      LIB: '/usr/lib',
      PATH: '/usr/bin',
      PWD: HOME,
      USER
    };

    makeDirectories();
    installOutputCapture();

    if (!fs.existsSync('/usr/bin/cc')) {
      throw new Error('The downloaded toolchain does not contain /usr/bin/cc.');
    }

    post('ready', { bytes: archive.byteLength });
  })().catch(error => {
    setupPromise = null;
    throw error;
  });

  return setupPromise;
}

async function runWasi(filePath, args) {
  const currentDirectory = environment.PWD || HOME;
  const wasi = new WASI({
    args,
    env: environment,
    bindings: {
      ...WASI.defaultBindings,
      fs,
      path
    },
    preopens: {
      '/': '/',
      '.': currentDirectory
    }
  });

  const binary = fs.readFileSync(filePath);
  const { instance } = await WebAssembly.instantiate(binary, {
    wasi_snapshot_preview1: wasi.wasiImport
  });

  if (instance.exports.memory) {
    wasi.setMemory(instance.exports.memory);
  }

  try {
    await wasi.start(instance);
    return 0;
  } catch (error) {
    if (error instanceof WASIExitError) return error.code || 0;
    throw error;
  }
}

async function runProgram(source) {
  await setup();
  post('status', { text: 'COMPILING C SOURCE…' });

  const injectedSource = `#include <graphics.h>\n${source}`;
  fs.writeFileSync(`${HOME}/main.c`, injectedSource);

  const compileCode = await runWasi('/usr/bin/cc', [
    '/usr/bin/cc',
    '-o',
    'program.wasm',
    'main.c'
  ]);

  if (compileCode !== 0) {
    post('done', { exitCode: compileCode });
    return;
  }

  post('status', { text: 'RUNNING PROGRAM…' });
  const runCode = await runWasi(`${HOME}/program.wasm`, ['program.wasm']);
  post('done', { exitCode: runCode });
}

self.onmessage = async event => {
  if (event.data?.type !== 'run') return;
  try {
    await runProgram(event.data.source || '');
  } catch (error) {
    post('error', { message: error?.message || String(error) });
  }
};
