import './dosbox-preview.css';

const runtimeBase = '/jsdos-runtime/';
const player = document.querySelector('#dosbox-player');
const status = document.querySelector('#dosbox-status');
const slash = String.fromCharCode(92);
const lineBreak = String.fromCharCode(10);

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
textFiles['DOSYAN/STDLIB.H'] = '#ifndef DOSYAN_STDLIB_H' + lineBreak + '#define DOSYAN_STDLIB_H' + lineBreak + '#include <stdio.h>' + lineBreak + '#endif' + lineBreak;
textFiles['DOSYAN/STRING.H'] = '#ifndef DOSYAN_STRING_H' + lineBreak + '#define DOSYAN_STRING_H' + lineBreak + '#include <stdio.h>' + lineBreak + '#endif' + lineBreak;
textFiles['DOSYAN/CTYPE.H'] = '#ifndef DOSYAN_CTYPE_H' + lineBreak + '#define DOSYAN_CTYPE_H' + lineBreak + '#include <stdio.h>' + lineBreak + '#endif' + lineBreak;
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
textFiles['DOSYAN/LICENSE-DWED.TXT'] = [
  'MIT License',
  'Copyright (c) 2020 DosWorld',
  '',
  'Permission is hereby granted, free of charge, to any person obtaining a copy',
  'of this software and associated documentation files (the "Software"), to deal',
  'in the Software without restriction, including without limitation the rights',
  'to use, copy, modify, merge, publish, distribute, sublicense, and/or sell',
  'copies of the Software, and to permit persons to whom the Software is',
  'furnished to do so, subject to the following conditions:',
  '',
  'The above copyright notice and this permission notice shall be included in all',
  'copies or substantial portions of the Software.',
  '',
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR',
  'IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,',
  'FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.'
].join(lineBreak);
textFiles['DOSYAN/LICENSE-SMALLC.TXT'] = [
  'Notice of Public Domain Status',
  '',
  'Small-C compiler and DOS runtime code are available royalty-free, subject to',
  'retaining original copyright notices and crediting prior authors.',
  '',
  'Authors: Ron Cain, James E. Hendrix Jr., and Zane Wagner (YLink).',
  'See https://github.com/ZaneDubya/Small-C for the complete upstream notice.'
].join(lineBreak);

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
  const encoder = new TextEncoder();
  const binary = await Promise.all(binaryFiles.map(async ([path, url]) => {
    const response = await fetch(url, { cache: 'force-cache' });
    if (!response.ok) throw new Error('Could not load ' + path + ' (HTTP ' + response.status + ').');
    return { path, contents: new Uint8Array(await response.arrayBuffer()) };
  }));
  const text = Object.entries(textFiles).map(([path, contents]) => ({
    path,
    contents: encoder.encode(contents)
  }));
  return [...binary, ...text];
}

function startDosBox(initFs) {
  status.textContent = 'STARTING DOSBOX';
  window.Dos(player, {
    dosboxConf,
    initFs,
    noSocialLinks: true,
    jsdosConf: {
      layersConfig: {
        version: 2,
        layers: [{
          grid: 'honeycomb',
          title: 'DOSYAN',
          controls: [
            { row: 0, column: 0, symbol: 'F2', type: 'Key', mapTo: [291] },
            { row: 0, column: 1, symbol: 'F5', type: 'Key', mapTo: [294] },
            { row: 0, column: 2, symbol: 'F8', type: 'Key', mapTo: [297] },
            { row: 0, column: 3, symbol: 'F9', type: 'Key', mapTo: [298] }
          ]
        }]
      }
    },
    onEvent: event => {
      if (event === 'ci-ready') {
        player.querySelector('.loading-state')?.remove();
        status.textContent = 'DOSYAN READY';
      }
      if (event === 'ci-exit') status.textContent = 'DOSBOX STOPPED';
    }
  });
}

async function start() {
  try {
    status.textContent = 'LOADING DOSBOX';
    await loadRuntime();
    window.emulators.pathPrefix = runtimeBase;
    const initFs = await loadDosFiles();
    startDosBox(initFs);
  } catch (error) {
    status.textContent = 'STARTUP FAILED';
    player.replaceChildren();
    const message = document.createElement('p');
    message.className = 'runtime-error';
    message.textContent = error?.message || 'DOSBox failed to start.';
    player.append(message);
  }
}

start();
