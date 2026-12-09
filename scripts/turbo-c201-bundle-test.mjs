import assert from 'node:assert/strict';
import { unzipSync } from 'fflate';
import { zipStore } from '../src/runtime/zip-store.js';
import { buildTurboC201Bundle } from '../src/turbo-c201.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function archive(files) {
  return zipStore(Object.fromEntries(
    Object.entries(files).map(([path, contents]) => [
      path,
      contents instanceof Uint8Array ? contents : encoder.encode(contents)
    ])
  ));
}

function outputFiles(bundle) {
  return unzipSync(bundle);
}

const installed = archive({
  'TurboC/BIN/TCC.EXE': 'compiler',
  'TurboC/INCLUDE/STDIO.H': 'stdio',
  'TurboC/INCLUDE/GRAPHICS.H': 'graphics',
  'TurboC/LIB/C0S.OBJ': 'startup',
  'TurboC/LIB/CS.LIB': 'runtime',
  'TurboC/LIB/GRAPHICS.LIB': 'bgi',
  'TurboC/BGI/EGAVGA.BGI': 'driver',
  'TurboC/BGI/TRIP.CHR': 'font'
});

const source = [
  '#include <stdio.h>',
  '',
  'int main(void) {',
  '    printf("DOSYAN_TC201_OK");',
  '    return 0;',
  '}'
].join('\n');

const installedBundle = outputFiles(buildTurboC201Bundle(installed, source));
assert.ok(installedBundle['TC/BIN/TCC.EXE'], 'Compiler executable was not mapped to C:\\TC.');
assert.ok(installedBundle['TC/INCLUDE/GRAPHICS.H'], 'BGI header was not mapped to C:\\TC.');
assert.ok(installedBundle['TC/LIB/GRAPHICS.LIB'], 'Graphics library was not mapped to C:\\TC.');
assert.ok(installedBundle['TC/BGI/EGAVGA.BGI'], 'BGI driver was not mapped to C:\\TC.');
assert.equal(decoder.decode(installedBundle['DOSYAN/MAIN.C']), source.replace(/\n/g, '\r\n') + '\r\n');
assert.match(decoder.decode(installedBundle['DOSYAN/RUN.BAT']), /C:\\TC\\BIN\\TCC/);
assert.match(decoder.decode(installedBundle['DOSYAN/RUN.BAT']), /GRAPHICS\.LIB/);
assert.match(decoder.decode(installedBundle['.jsdos/dosbox.conf']), /cycles=max/i);
assert.match(decoder.decode(installedBundle['.jsdos/dosbox.conf']), /AUTOEXEC\.BAT/i);
assert.match(decoder.decode(installedBundle['AUTOEXEC.BAT']), /CD \\DOSYAN/i);
assert.ok(installedBundle['.jsdos/jsdos.json']);

const disks = {};
for (let i = 1; i <= 3; i++) {
  disks['Original/DISK' + i + '/FILE' + i + '.DAT'] = 'disk ' + i;
}
disks['Original/DISK1/INSTALL.EXE'] = 'installer';
disks['Original/DISK2/BIN/TCC.EXE'] = 'compiler';
disks['Original/DISK2/INCLUDE/STDIO.H'] = 'stdio';
disks['Original/DISK2/INCLUDE/GRAPHICS.H'] = 'graphics';
disks['Original/DISK2/LIB/C0S.OBJ'] = 'startup';
disks['Original/DISK2/LIB/CS.LIB'] = 'runtime';
disks['Original/DISK3/LIB/GRAPHICS.LIB'] = 'bgi';
disks['Original/DISK3/BGI/EGAVGA.BGI'] = 'driver';

const installerBundle = outputFiles(buildTurboC201Bundle(archive(disks), source));
assert.equal(decoder.decode(installerBundle['TC201DISK/INSTALL.EXE']), 'installer');
assert.equal(decoder.decode(installerBundle['TC201DISK/BIN/TCC.EXE']), 'compiler');
assert.equal(decoder.decode(installerBundle['TC201DISK/LIB/GRAPHICS.LIB']), 'bgi');
assert.match(decoder.decode(installerBundle['.jsdos/dosbox.conf']), /AUTOEXEC\.BAT/i);
assert.match(decoder.decode(installerBundle['AUTOEXEC.BAT']), /INSTALL\.EXE/i);
assert.match(decoder.decode(installerBundle['AUTOEXEC.BAT']), /IF EXIST C:\\TC\\BIN\\TCC\.EXE/i);
assert.equal(decoder.decode(installerBundle['DOSYAN/MAIN.C']), source.replace(/\n/g, '\r\n') + '\r\n');

assert.throws(
  () => buildTurboC201Bundle(archive({ 'OTHER/README.TXT': 'not a compiler' }), source),
  /ZIP must contain/
);
assert.throws(
  () => buildTurboC201Bundle(archive({ 'TC/BIN/TCC.EXE': 'incomplete' }), source),
  /missing INCLUDE\/STDIO\.H/
);

console.log('Turbo C 2.01 bundle tests passed: installed ZIP mapping, original three-disk archive mapping, source injection, DOSBox auto-start configuration, and invalid archive checks.');
