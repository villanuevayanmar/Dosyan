import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = await mkdtemp(join(tmpdir(), 'dosyan-compiler-'));
const eol = String.fromCharCode(13, 10);
const dosyan = join(root, 'DOSYAN');
const bin = join(dosyan, 'BIN');
const lib = join(dosyan, 'LIB');

await Promise.all([
  mkdir(bin, { recursive: true }),
  mkdir(lib, { recursive: true })
]);

async function fetchAsset(path, destination) {
  const url = 'https://raw.githubusercontent.com/ZaneDubya/Small-C/master/' + path;
  const response = await fetch(url);
  assert.equal(response.ok, true, 'Could not download ' + path + ': HTTP ' + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  assert.ok(bytes.length > 100, 'Downloaded asset is unexpectedly small: ' + path);
  await writeFile(destination, bytes);
}

await Promise.all([
  fetchAsset('code/bin/cc.exe', join(bin, 'CC.EXE')),
  fetchAsset('code/bin/asm.exe', join(bin, 'ASM.EXE')),
  fetchAsset('code/bin/ylink.exe', join(bin, 'YLINK.EXE')),
  fetchAsset('code/bin/stdio.h', join(dosyan, 'STDIO.H')),
  fetchAsset('code/smalllib/clib.lib', join(lib, 'CLIB.LIB')),
  fetchAsset('code/smalllib/asm.lib', join(lib, 'ASM.LIB'))
]);

for (const [source, target] of [
  ['conio.h', 'CONIO.H'],
  ['stdlib.h', 'STDLIB.H'],
  ['string.h', 'STRING.H'],
  ['ctype.h', 'CTYPE.H']
]) {
  const data = await readFile(new URL('../src/dos-include/' + source, import.meta.url), 'utf8');
  await writeFile(join(dosyan, target), data.replace(/\\r?\\n/g, eol));
}

const source = [
  '#include <stdio.h>',
  '#include <string.h>',
  '#include <stdlib.h>',
  '#include <ctype.h>',
  '#include <conio.h>',
  '',
  'int main(void)',
  '{',
  '    int file;',
  '    char expected[32];',
  '    char actual[32];',
  '    char *allocated;',
  '',
  '    clrscr();',
  '    if (kbhit()) return 9;',
  '    if (atoi("42") != 42) return 5;',
  "    if (!isdigit('4')) return 6;",
  '    allocated = malloc(32);',
  '    if (allocated == 0) return 7;',
  '    strcpy(expected, "DOSYAN_FILE_OK");',
  '    strcpy(allocated, expected);',
  '    if (strcmp(allocated, expected) != 0) return 8;',
  '    free(allocated);',
  '    file = fopen("CHECK.TXT", "w");',
  '    if (file == 0) return 2;',
  '    fprintf(file, "%s", expected);',
  '    fclose(file);',
  '',
  '    file = fopen("CHECK.TXT", "r");',
  '    if (file == 0) return 3;',
  '    fgets(actual, 32, file);',
  '    fclose(file);',
  '    if (strcmp(actual, expected) != 0) return 4;',
  '',
  '    printf("PROGRAM_OK\\n");',
  '    printf("%s\\n", actual);',
  '    return 0;',
  '}'
].join(eol) + eol;

const compileBatch = [
  '@ECHO OFF',
  'ECHO BEFORE_CC > STAGE.TXT',
  'BIN\\CC MAIN -W',
  'IF NOT EXIST MAIN.ASM GOTO FAILED',
  'ECHO AFTER_CC > STAGE.TXT',
  'BIN\\ASM MAIN',
  'IF NOT EXIST MAIN.OBJ GOTO FAILED',
  'ECHO AFTER_ASM > STAGE.TXT',
  'BIN\\YLINK MAIN.OBJ,LIB\\CLIB.LIB,LIB\\ASM.LIB -e=MAIN.EXE -d=LINK.LOG > LINK.OUT 2> LINK.ERR',
  'IF NOT EXIST MAIN.EXE GOTO FAILED',
  'ECHO AFTER_LINK > STAGE.TXT',
  'MAIN.EXE > RUN.LOG',
  'ECHO AFTER_RUN > STAGE.TXT',
  'ECHO COMPILE_OK > DONE.TXT',
  'GOTO END',
  '',
  ':FAILED',
  'ECHO BUILD_FAILED > DONE.TXT',
  'ECHO FAILED > STAGE.TXT',
  '',
  ':END'
].join(eol) + eol;

await Promise.all([
  writeFile(join(dosyan, 'MAIN.C'), source),
  writeFile(join(dosyan, 'COMPILE.BAT'), compileBatch)
]);

const dosboxConfig = [
  '[sdl]',
  'fullscreen=false',
  'fulldouble=false',
  'output=surface',
  '',
  '[dosbox]',
  'machine=svga_s3',
  'memsize=16',
  '',
  '[render]',
  'frameskip=0',
  'aspect=true',
  '',
  '[cpu]',
  'core=dynamic',
  'cycles=max',
  '',
  '[mixer]',
  'nosound=true',
  '',
  '[autoexec]',
  '@echo off',
  'mount c ' + root.replaceAll('\\\\', '/'),
  'c:',
  'echo DRIVE_OK > DRIVE.TXT',
  'cd \\DOSYAN',
  'echo DOSYAN_OK > STAGE.TXT',
  'COMPILE.BAT',
  'exit'
].join(eol) + eol;
const configPath = join(root, 'DOSYAN-TEST.CONF');
await writeFile(configPath, dosboxConfig);

const run = spawnSync('dosbox', [
  '-conf', configPath
], {
  encoding: 'utf8',
  timeout: 90000,
  env: { ...process.env, SDL_AUDIODRIVER: 'dummy', SDL_VIDEODRIVER: 'dummy' }
});

if (run.error) {
  const diagnosticFiles = [
    ['root', 'DRIVE.TXT'], ['DOSYAN', 'STAGE.TXT'], ['DOSYAN', 'DONE.TXT'],
    ['DOSYAN', 'MAIN.ASM'], ['DOSYAN', 'ASM.LOG'], ['DOSYAN', 'LINK.LOG'], ['DOSYAN', 'LINK.OUT'], ['DOSYAN', 'LINK.ERR'],
    ['DOSYAN', 'RUN.LOG'], ['DOSYAN', 'MAIN.EXE'], ['DOSYAN', 'MAIN.OBJ'], ['DOSYAN', 'MAIN.ASM']
  ];
  const diagnostic = await Promise.all(diagnosticFiles.map(async ([folder, name]) => {
    const data = await readFile(join(folder === 'root' ? root : dosyan, name)).catch(() => null);
    if (!data) return folder + '/' + name + ': MISSING';
    return folder + '/' + name + ': ' + (name.endsWith('.EXE') || name.endsWith('.OBJ') ? data.length + ' bytes' : data.toString('utf8'));
  }));
  throw new Error('DOSBox smoke test failed: ' + run.error.message + '\\n' + diagnostic.join('\\n') + '\\nstdout: ' + (run.stdout || '') + '\\nstderr: ' + (run.stderr || ''));
}
if (run.status !== 0) {
  throw new Error('DOSBox exited with status ' + run.status + '\\n' + (run.stderr || '') + '\\n' + (run.stdout || ''));
}

const done = await readFile(join(dosyan, 'DONE.TXT'), 'utf8').catch(() => '');
const output = await readFile(join(dosyan, 'RUN.LOG'), 'utf8').catch(() => '');
const compilerLog = await readFile(join(dosyan, 'CC.LOG'), 'utf8').catch(() => '');
const assemblerLog = await readFile(join(dosyan, 'ASM.LOG'), 'utf8').catch(() => '');
const linkerLog = await readFile(join(dosyan, 'LINK.LOG'), 'utf8').catch(() => '');
const fileContent = await readFile(join(dosyan, 'CHECK.TXT'), 'utf8').catch(() => '');

assert.ok(done.includes('COMPILE_OK'), 'Small-C compile/link/run sequence failed.\\n' + compilerLog + '\\n' + assemblerLog + '\\n' + linkerLog);
assert.ok(output.includes('PROGRAM_OK'), 'The DOS program did not produce its success marker. Output: ' + output);
assert.ok(output.includes('DOSYAN_FILE_OK'), 'stdio/string functions did not round-trip the file. Output: ' + output);
assert.equal(fileContent, 'DOSYAN_FILE_OK', 'File output did not match expected content.');

console.log('DOSBox compiler smoke passed: stdio, file I/O, memory allocation, string/character functions, and conio clrscr/kbhit. Interactive getch/scanf input is not covered by this headless test.');
