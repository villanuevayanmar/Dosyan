import { WASI, WASIExitError } from '@wasmer/wasi';

export async function runWasi(filePath, args, { fs, path, environment }) {
  const currentDirectory = environment.PWD || '/home/wasm';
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

  if (instance.exports.memory) wasi.setMemory(instance.exports.memory);

  try {
    await wasi.start(instance);
    return 0;
  } catch (error) {
    if (error instanceof WASIExitError) return error.code || 0;
    throw error;
  }
}
