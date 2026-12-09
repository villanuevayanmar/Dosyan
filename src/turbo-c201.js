import { unzipSync } from 'fflate';
import { zipStore } from './runtime/zip-store.js';

const encoder = new TextEncoder();
const CRLF = '\r\n';
const MAX_ARCHIVE_BYTES = 30 * 1024 * 1024;
const MAX_UNPACKED_BYTES = 80 * 1024 * 1024;

const dosboxConfig = [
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
  'AUTOEXEC.BAT'
].join(CRLF);

function autoexecBatch(installFromDisks) {
  const lines = ['@ECHO OFF'];
  if (installFromDisks) {
    lines.push(
      'IF EXIST C:\\TC\\BIN\\TCC.EXE GOTO TC_READY',
      'CD \\TC201DISK',
      'INSTALL.EXE',
      ':TC_READY'
    );
  }
  lines.push('CD \\DOSYAN', 'CALL RUN.BAT');
  return lines.join(CRLF) + CRLF;
}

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
  'IF NOT EXIST C:\\TC\\BIN\\TCC.EXE GOTO COMPILER_MISSING',
  'IF EXIST MAIN.EXE DEL MAIN.EXE',
  'C:\\TC\\BIN\\TCC -IC:\\TC\\INCLUDE -LC:\\TC\\LIB MAIN.C C:\\TC\\LIB\\GRAPHICS.LIB > COMPILE.LOG',
  'IF ERRORLEVEL 1 GOTO COMPILE_FAILED',
  'IF NOT EXIST MAIN.EXE GOTO COMPILE_FAILED',
  'CLS',
  'MAIN.EXE',
  'GOTO END',
  '',
  ':COMPILER_MISSING',
  'CLS',
  'TURBO C 2.01 IS NOT INSTALLED',
  'CHECK THE INSTALLER AND RESTART RUN',
  'GOTO END',
  '',
  ':COMPILE_FAILED',
  'CLS',
  'TURBO C 2.01 COMPILE ERROR',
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

function unpackArchive(archiveBytes) {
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

  return files;
}

function installedCompiler(files) {
  const tcc = [...files.keys()].find(path =>
    /(?:^|[/])BIN[/]TCC[.]EXE$/.test(path) && !/(?:^|[/])DISK[123][/]/.test(path)
  );
    /(?:^|\/)BIN\/TCC\.EXE$/.test(path) && !/(?:^|\/)DISK[123]\//.test(path)
  );
    /(?:^|\\/)BIN\\/TCC\\.EXE$/.test(path) && !/(?:^|\\/)DISK[123]\\//.test(path)
  );
  if (!tcc) return null;

  const root = tcc.slice(0, -'BIN/TCC.EXE'.length);
  for (const path of [
    'BIN/TCC.EXE',
    'INCLUDE/STDIO.H',
    'INCLUDE/GRAPHICS.H',
    'LIB/C0S.OBJ',
    'LIB/CS.LIB',
    'LIB/GRAPHICS.LIB'
  ]) {
    if (!files.has(root + path)) {
      throw new Error('Turbo C files are incomplete: missing ' + path + '. Include the BIN, INCLUDE, LIB, and BGI folders.');
    }
  }

  if (![...files.keys()].some(path => path.startsWith(root + 'BGI/') && path.endsWith('.BGI'))) {
    throw new Error('The Turbo C ZIP is missing its BGI drivers folder.');
  }

  const dosFiles = {};
  for (const [key, entry] of files) {
    if (!key.startsWith(root)) continue;
    const relative = entry.path.slice(root.length);
    if (relative) dosFiles['TC/' + relative.toUpperCase()] = entry.contents;
  }
  return dosFiles;
}

function installerDisks(files) {
  const disk1Install = [...files.keys()].find(path => /(?:^|\/)DISK1\/INSTALL\.EXE$/.test(path));
  if (!disk1Install) return null;

  const disk1Index = disk1Install.lastIndexOf('DISK1/');
  const root = disk1Install.slice(0, disk1Index);
  const dosFiles = {};
  let total = 0;

  for (const disk of ['DISK1/', 'DISK2/', 'DISK3/']) {
    const prefix = root + disk;
    const entries = [...files].filter(([key]) => key.startsWith(prefix));
    if (entries.length === 0) {
      throw new Error('The Turbo C installer ZIP is missing ' + disk.slice(0, -1) + '.');
    }

    for (const [, entry] of entries) {
      const relative = entry.path.slice(prefix.length);
      if (!relative) continue;
      dosFiles['TC201DISK/' + relative.toUpperCase()] = entry.contents;
      total++;
    }
  }

  if (!dosFiles['TC201DISK/INSTALL.EXE'] || total < 10) {
    throw new Error('The Turbo C installation disks are incomplete.');
  }

  return dosFiles;
}

export function buildTurboC201Bundle(archiveBytes, source) {
  const archive = unpackArchive(archiveBytes);
  const installedFiles = installedCompiler(archive);
  const installFromDisks = !installedFiles;
  const compilerFiles = installedFiles || installerDisks(archive);

  if (!compilerFiles) {
    throw new Error('ZIP must contain an installed Turbo C folder with BIN/TCC.EXE, or the original DISK1, DISK2, and DISK3 installer folders.');
  }

  const files = { ...compilerFiles };
  const cSource = String(source ?? '').replace(/\r\n?/g, '\n');
  files['DOSYAN/MAIN.C'] = encoder.encode(cSource.replace(/\n/g, CRLF) + CRLF);
  files['DOSYAN/RUN.BAT'] = encoder.encode(runBatch);
  files['AUTOEXEC.BAT'] = encoder.encode(autoexecBatch(installFromDisks));
  files['.jsdos/dosbox.conf'] = encoder.encode(dosboxConfig);
  files['.jsdos/jsdos.json'] = encoder.encode(JSON.stringify(jsdosConfig));

  return zipStore(files);
}
