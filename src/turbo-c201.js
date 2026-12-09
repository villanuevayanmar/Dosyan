import { unzipSync } from 'fflate';
import { zipStore } from './runtime/zip-store.js';

const encoder = new TextEncoder();
const CRLF = '\r\n';
const MAX_ARCHIVE_BYTES = 30 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 80 * 1024 * 1024;

const dosboxConf = [
  '[sdl]',
  'fullscreen=false',
  'fulldouble=false',
  'output=surface',
  '',
  '[dosbox]',
  'language=',
  'machine=svga_s3',
  'captures=capture',
  'memsize=16',
  '',
  '[render]',
  'frameskip=0',
  'aspect=true',
  'scaler=normal2x',
  '',
  '[cpu]',
  'core=dynamic',
  'cputype=auto',
  'cycles=max',
  '',
  '[mixer]',
  'nosound=true',
  '',
  '[autoexec]',
  '@echo off',
  'mount c .',
  'c:',
  'cd \\DOSYAN',
  'RUN.BAT'
].join(CRLF);

const jsdosConfig = {
  layersConfig: {
    version: 2,
    layers: [{
      grid: 'honeycomb',
      title: 'Dosyan',
      controls: [
        { row: 0, column: 0, symbol: 'KBD', type: 'Keyboard' }
      ]
    }]
  }
};

const runBatch = [
  '@ECHO OFF',
  'IF EXIST MAIN.EXE DEL MAIN.EXE',
  'TCC -IC:\\TC\\INCLUDE -LC:\\TC\\LIB MAIN.C C:\\TC\\LIB\\GRAPHICS.LIB > COMPILE.LOG',
  'IF ERRORLEVEL 1 GOTO COMPILE_FAILED',
  'IF NOT EXIST MAIN.EXE GOTO COMPILE_FAILED',
  'CLS',
  'MAIN.EXE',
  'GOTO END',
  '',
  ':COMPILE_FAILED',
  'CLS',
  'ECHO TURBO C 2.01 COMPILE ERROR',
  'ECHO.',
  'TYPE COMPILE.LOG',
  '',
  ':END'
].join(CRLF) + CRLF;

function normalizePath(name) {
  const path = name.replaceAll('\\', '/').replace(/^\.\/+/, '');
  if (!path || path.startsWith('/') || path.includes('\0')) return null;
  const parts = path.split('/');
  if (parts.some(part => !part || part === '.' || part === '..' || part.includes(':'))) return null;
  return parts.join('/');
}

function findFile(files, path) {
  return files.get(path.toUpperCase());
}

function unpackCompiler(archiveBytes) {
  if (!(archiveBytes instanceof Uint8Array)) archiveBytes = new Uint8Array(archiveBytes);
  if (archiveBytes.byteLength === 0 || archiveBytes.byteLength > MAX_ARCHIVE_BYTES) {
    throw new Error('Select a Turbo C 2.01 ZIP smaller than 30 MB.');
  }

  let archive;
  try {
    archive = unzipSync(archiveBytes);
  } catch {
    throw new Error('The selected file is not a readable ZIP archive.');
  }

  const files = new Map();
  let unpackedBytes = 0;
  for (const [name, contents] of Object.entries(archive)) {
    const path = normalizePath(name);
    if (!path || name.endsWith('/') || !contents?.byteLength) continue;
    unpackedBytes += contents.byteLength;
    if (unpackedBytes > MAX_UNPACKED_BYTES) {
      throw new Error('The extracted compiler archive is too large for this device.');
    }
    files.set(path.toUpperCase(), { path, contents });
  }

  if (files.size > 5000) {
    throw new Error('The compiler ZIP contains too many files.');
  }

  const tcc = [...files.keys()].find(path => /(?:^|\/)BIN\/TCC\.EXE$/.test(path));
  if (!tcc) {
    throw new Error('This ZIP does not contain BIN/TCC.EXE. Use an installed Turbo C 2.01 folder ZIP, not floppy images or an installer.');
  }

  const root = tcc.slice(0, -'BIN/TCC.EXE'.length);
  const required = [
    'BIN/TCC.EXE',
    'INCLUDE/STDIO.H',
    'INCLUDE/GRAPHICS.H',
    'LIB/C0S.OBJ',
    'LIB/CS.LIB',
    'LIB/GRAPHICS.LIB'
  ];

  for (const path of required) {
    if (!findFile(files, root + path)) {
      throw new Error('Turbo C files are incomplete: missing ' + path + '. Include the BIN, INCLUDE, and LIB folders.');
    }
  }

  const hasBgiDriver = [...files.keys()].some(path =>
    path.startsWith(root + 'BGI/') && path.endsWith('.BGI')
  );
  if (!hasBgiDriver) {
    throw new Error('The Turbo C ZIP is missing its BGI drivers folder.');
  }

  const dosFiles = {};
  for (const [key, entry] of files) {
    if (!key.startsWith(root)) continue;
    const relative = entry.path.slice(root.length);
    if (!relative) continue;
    dosFiles['TC/' + relative.toUpperCase()] = entry.contents;
  }

  return dosFiles;
}

export function buildTurboC201Bundle(archiveBytes, source) {
  const files = unpackCompiler(archiveBytes);
  const cSource = String(source ?? '').replace(/\r\n?/g, '\n');
  files['DOSYAN/MAIN.C'] = encoder.encode(cSource.replace(/\n/g, CRLF) + CRLF);
  files['DOSYAN/RUN.BAT'] = encoder.encode(runBatch);
  files['.jsdos/dosbox.conf'] = encoder.encode(dosboxConf);
  files['.jsdos/jsdos.json'] = encoder.encode(JSON.stringify(jsdosConfig));
  return zipStore(files);
}

export function isTurboC201Archive(archiveBytes) {
  try {
    unpackCompiler(archiveBytes);
    return true;
  } catch {
    return false;
  }
}
