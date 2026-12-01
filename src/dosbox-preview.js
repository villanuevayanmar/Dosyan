import './dosbox-preview.css';

const runtimeBase = '/jsdos-runtime/';
const playerElement = document.querySelector('#dosbox-player');
const status = document.querySelector('#dosbox-status');
const encoder = new TextEncoder();
const slash = String.fromCharCode(92);
const lineBreak = String.fromCharCode(10);

let commandInterface = null;
let savePromise = null;
let saveTimer = null;
let databasePromise = null;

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
  'core=auto',
  'cputype=auto',
  'cycles=auto',
  '',
  '[mixer]',
  'nosound=true',
  '',
  '[autoexec]',
  '@echo off',
  'mount c .',
  'c:',
  'cd ' + slash + 'DOSYAN',
  'set PATH=C:' + slash + 'DOSYAN' + slash + 'BIN',
  'DWED.EXE MAIN.C'
].join(lineBreak);

const binaryFiles = [
  ['DOSYAN/DWED.EXE', '/dosyan-files/dwed/BIN/DWED.EXE'],
  ['DOSYAN/DWEDOVL.EXE', '/dosyan-files/dwed/BIN/DWEDOVL.EXE'],
  ['DOSYAN/DWEDHELP.HLP', '/dosyan-files/dwed/SRC/DWEDHELP.HLP'],
  ['DOSYAN/BIN/CC.EXE', '/dosyan-files/small-c/code/bin/cc.exe'],
  ['DOSYAN/BIN/ASM.EXE', '/dosyan-files/small-c/code/bin/asm.exe'],
  ['DOSYAN/BIN/YLINK.EXE', '/dosyan-files/small-c/code/bin/ylink.exe'],
  ['DOSYAN/STDIO.H', '/dosyan-files/small-c/code/bin/stdio.h'],
  ['DOSYAN/LICENSE-DWED.TXT', '/dosyan-files/dwed/LICENSE'],
  ['DOSYAN/LICENSE-SMALLC.TXT', '/dosyan-files/small-c/license.txt'],
  ['DOSYAN/LIB/CLIB.LIB', '/dosyan-files/small-c/code/smalllib/clib.lib']
];

const textFiles = {};
textFiles['DOSYAN/DWED.CFG'] = [
  'tab_size = 4',
  'color.top = 1f',
  'color.top_hl = 1e',
  'color.text = 1f',
  'color.text_hl = 1e',
  'color.text_dl = 09',
  'color.text_sel = 70',
  'color.menu = 1f',
  'color.menu_sel = 70',
  'color.help_menu = 1f',
  'color.help_menu_sel = 70',
  'color.help = 1f',
  'color.help_hl = 1e',
  'usr.def.f5=HELP.BAT',
  'usr.def.f8=COMPILE.BAT',
  'usr.def.f9=BUILD.BAT',
  'hl.enable = 1',
  'memory=dos'
].join(lineBreak);
textFiles['DOSYAN/MAIN.C'] = [
  '#include <stdio.h>',
  '#include <conio.h>',
  '',
  'int main(void)',
  '{',
  '    clrscr();',
  '    printf("Hello from DOSYAN!");',
  '    getch();',
  '    return 0;',
  '}'
].join(lineBreak);
textFiles['DOSYAN/CONIO.H'] = [
  '#ifndef DOSYAN_CONIO_H',
  '#define DOSYAN_CONIO_H',
  '',
  'int getch(void)',
  '{',
  '#asm',
  '    mov ah, 00h',
  '    int 16h',
  '    xor ah, ah',
  '#endasm',
  '}',
  '',
  'int getche(void)',
  '{',
  '    int key;',
  '    key = getch();',
  '    putchar(key);',
  '    return key;',
  '}',
  '',
  'int kbhit(void)',
  '{',
  '#asm',
  '    mov ah, 01h',
  '    int 16h',
  '    jnz __dosyan_kbhit_yes',
  '    xor ax, ax',
  '    jmp __dosyan_kbhit_done',
  '__dosyan_kbhit_yes:',
  '    mov ax, 1',
  '__dosyan_kbhit_done:',
  '#endasm',
  '}',
  '',
  'void clrscr(void)',
  '{',
  '#asm',
  '    mov ax, 0003h',
  '    int 10h',
  '#endasm',
  '}',
  '',
  '#endif'
].join(lineBreak);
textFiles['DOSYAN/STDLIB.H'] = [
  '#ifndef DOSYAN_STDLIB_H',
  '#define DOSYAN_STDLIB_H',
  '#include <stdio.h>',
  '#endif'
].join(lineBreak);
textFiles['DOSYAN/STRING.H'] = [
  '#ifndef DOSYAN_STRING_H',
  '#define DOSYAN_STRING_H',
  '#include <stdio.h>',
  '#endif'
].join(lineBreak);
textFiles['DOSYAN/CTYPE.H'] = [
  '#ifndef DOSYAN_CTYPE_H',
  '#define DOSYAN_CTYPE_H',
  '#include <stdio.h>',
  '#endif'
].join(lineBreak);
textFiles['DOSYAN/COMPILE.BAT'] = [
  '@ECHO OFF',
  'BIN' + slash + 'CC MAIN -a -p',
  'IF ERRORLEVEL 1 GOTO FAILED',
  'BIN' + slash + 'ASM MAIN /p',
  'IF ERRORLEVEL 1 GOTO FAILED',
  'BIN' + slash + 'YLINK MAIN.OBJ,LIB' + slash + 'CLIB.LIB -e=MAIN.EXE',
  'IF ERRORLEVEL 1 GOTO FAILED',
  'ECHO BUILD SUCCESSFUL.',
  'GOTO END',
  '',
  ':FAILED',
  'ECHO.',
  'ECHO BUILD FAILED. CHECK THE COMPILER OUTPUT.',
  '',
  ':END'
].join(lineBreak);
textFiles['DOSYAN/BUILD.BAT'] = [
  '@ECHO OFF',
  'CALL COMPILE.BAT',
  'IF ERRORLEVEL 1 GOTO END',
  'IF NOT EXIST MAIN.EXE GOTO END',
  'MAIN.EXE',
  '',
  ':END'
].join(lineBreak);
textFiles['DOSYAN/HELP.BAT'] = [
  '@ECHO OFF',
  'ECHO DOSYAN SMALL-C WORKSPACE',
  'ECHO.',
  'ECHO F2  SAVE FILE',
  'ECHO F3  OPEN A FILE',
  'ECHO F5  SHOW THIS HELP',
  'ECHO F8  COMPILE AND LINK MAIN.C',
  'ECHO F9  BUILD AND RUN MAIN.EXE',
  'ECHO.',
  'ECHO This compiler is Small-C, not Borland Turbo C.',
  'ECHO Original Turbo C BGI files are not included.',
  'ECHO.',
  'PAUSE'
].join(lineBreak);
textFiles['DOSYAN/README.TXT'] = [
  'DOSYAN DOS C WORKSPACE',
  '',
  'DWED opens MAIN.C automatically.',
  'F1 Built-in help | F2 Save | F3 Open',
  'F5 Help | F8 Compile and link | F9 Build and run',
  '',
  'Compiler: Small-C 2.5 for 16-bit DOS.',
  'STDIO.H and CLIB.LIB come from the Small-C distribution.',
  'STDLIB.H, STRING.H, and CTYPE.H forward to STDIO.H.',
  'CONIO.H is a small BIOS helper, not Borland CONIO.H.',
  '',
  'This is not Borland Turbo C.',
  'Original graphics.h and BGI drivers are not included.',
  'Full ISO C and math-library compatibility are not provided.',
  'See LICENSE-DWED.TXT and LICENSE-SMALLC.TXT.'
].join(lineBreak);

const jsdosConfig = {
  layersConfig: {
    version: 2,
    layers: [{
      grid: 'honeycomb',
      title: 'DOSYAN',
      controls: [
        { row: 0, column: 0, symbol: 'F2', type: 'Key', mapTo: [291] },
        { row: 0, column: 1, symbol: 'F3', type: 'Key', mapTo: [292] },
        { row: 0, column: 2, symbol: 'F5', type: 'Key', mapTo: [294] },
        { row: 0, column: 3, symbol: 'F8', type: 'Key', mapTo: [297] },
        { row: 0, column: 4, symbol: 'F9', type: 'Key', mapTo: [298] },
        { row: 0, column: 5, symbol: 'KBD', type: 'Keyboard' }
      ]
    }]
  }
};

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
  crcTable[n] = c >>> 0;
}

function crc32(data) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) c = crcTable[(c ^ data[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function concatBytes(parts) {
  const result = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    result.set(part, offset);
    offset += part.length;
  }
  return result;
}

function zipStore(files) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const entries = Object.entries(files);

  for (const [name, content] of entries) {
    const nameBytes = encoder.encode(name);
    const data = content instanceof Uint8Array ? content : encoder.encode(content);
    const checksum = crc32(data);

    const local = new Uint8Array(30 + nameBytes.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034B50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0x21, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, nameBytes.length, true);
    localView.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    localParts.push(local, data);

    const central = new Uint8Array(46 + nameBytes.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014B50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0x21, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length + data.length;
  }

  const centralDirectory = concatBytes(centralParts);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054B50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralDirectory.length, true);
  endView.setUint32(16, offset, true);
  endView.setUint16(20, 0, true);

  return concatBytes([...localParts, centralDirectory, end]);
}

function openSaveDatabase() {
  if (databasePromise) return databasePromise;

  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open('dosyan-workspace', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('saves');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local save storage.'));
  });

  return databasePromise;
}

async function loadSavedChanges() {
  try {
    const database = await openSaveDatabase();
    return await new Promise((resolve, reject) => {
      const transaction = database.transaction('saves', 'readonly');
      const request = transaction.objectStore('saves').get('workspace');
      request.onsuccess = () => resolve(request.result ? new Uint8Array(request.result) : null);
      request.onerror = () => reject(request.error);
    });
  } catch (error) {
    console.warn('DOSYAN local save storage is unavailable.', error);
    return null;
  }
}

async function storeSavedChanges(changes) {
  const buffer = changes.buffer.slice(changes.byteOffset, changes.byteOffset + changes.byteLength);
  const database = await openSaveDatabase();

  await new Promise((resolve, reject) => {
    const transaction = database.transaction('saves', 'readwrite');
    transaction.objectStore('saves').put(buffer, 'workspace');
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error || new Error('Local save was interrupted.'));
  });
}

async function persistChanges() {
  if (!commandInterface) return;
  if (savePromise) return savePromise;

  savePromise = (async () => {
    try {
      const changes = await commandInterface.persist();
      await storeSavedChanges(changes);
    } catch (error) {
      console.warn('DOSYAN could not save this session.', error);
    } finally {
      savePromise = null;
    }
  })();

  return savePromise;
}

async function loadRuntime() {
  if (window.Dos && window.emulators) return;

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = runtimeBase + 'js-dos.css';
  document.head.append(stylesheet);

  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = runtimeBase + 'js-dos.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('DOSBox runtime could not be loaded.'));
    document.head.append(script);
  });
}

async function loadDosFiles() {
  status.textContent = 'LOADING DOS FILES';

  const binary = await Promise.all(binaryFiles.map(async ([path, url]) => {
    const response = await fetch(url, { cache: 'force-cache' });
    if (!response.ok) throw new Error('Could not load ' + path + ' (HTTP ' + response.status + ').');
    return [path, new Uint8Array(await response.arrayBuffer())];
  }));

  const files = Object.fromEntries(binary);
  for (const [path, contents] of Object.entries(textFiles)) files[path] = encoder.encode(contents);
  files['.jsdos/dosbox.conf'] = encoder.encode(dosboxConf);
  files['.jsdos/jsdos.json'] = encoder.encode(JSON.stringify(jsdosConfig));

  return zipStore(files);
}

async function startDosBox(bundle) {
  status.textContent = 'STARTING DOSBOX';

  const baseUrl = URL.createObjectURL(new Blob([bundle], { type: 'application/octet-stream' }));
  const savedChanges = await loadSavedChanges();
  const changesUrl = savedChanges
    ? URL.createObjectURL(new Blob([savedChanges], { type: 'application/octet-stream' }))
    : undefined;

  try {
    window.emulators.pathPrefix = runtimeBase;
    const dos = window.Dos(playerElement, {
      noSideBar: true,
      noSocialLinks: true
    });
    commandInterface = await dos.run(baseUrl, changesUrl);
    status.textContent = 'DOSYAN READY';
    playerElement.querySelector('.loading-state')?.remove();

    saveTimer = window.setInterval(persistChanges, 10000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') persistChanges();
    });
    window.addEventListener('pagehide', persistChanges);
  } finally {
    URL.revokeObjectURL(baseUrl);
    if (changesUrl) URL.revokeObjectURL(changesUrl);
  }
}

async function start() {
  try {
    status.textContent = 'LOADING DOSBOX';
    await loadRuntime();
    const bundle = await loadDosFiles();
    await startDosBox(bundle);
  } catch (error) {
    status.textContent = 'STARTUP FAILED';
    playerElement.replaceChildren();
    const message = document.createElement('p');
    message.className = 'runtime-error';
    message.textContent = error?.message || 'DOSBox failed to start.';
    playerElement.append(message);
  }
}

start();
