import './dosbox-preview.css';

const runtimeBase = '/jsdos-runtime/';
const bundleUrl = '/dosyan-shell.jsdos';
const player = document.querySelector('#dosbox-player');
const status = document.querySelector('#dosbox-status');

let commandInterface = null;
let runtimePromise = null;

function setStatus(message) {
  status.textContent = message;
}

function loadRuntime() {
  if (window.Dos && window.emulators) return Promise.resolve();
  if (runtimePromise) return runtimePromise;

  runtimePromise = new Promise((resolve, reject) => {
    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = runtimeBase + 'js-dos.css';
    document.head.append(stylesheet);

    const script = document.createElement('script');
    script.src = runtimeBase + 'js-dos.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('DOSBox runtime could not be loaded.'));
    document.head.append(script);
  });

  return runtimePromise;
}

async function startEmulator() {
  try {
    setStatus('Starting DOSBox');
    await loadRuntime();

    if (!window.Dos || !window.emulators) {
      throw new Error('DOSBox runtime did not initialize.');
    }

    window.emulators.pathPrefix = runtimeBase;
    commandInterface = await window.Dos(player).run(bundleUrl);
    player.querySelector('.loading-state')?.remove();

    commandInterface.events().onMessage((type, ...args) => {
      if (type === 'error') {
        setStatus('DOSBox error: ' + args.join(' '));
      }
    });

    commandInterface.events().onExit(() => {
      commandInterface = null;
      setStatus('DOSBox stopped');
    });

    setStatus('DOSBox ready');
  } catch (error) {
    setStatus(error?.message || 'DOSBox failed to start');
    player.replaceChildren();

    const message = document.createElement('p');
    message.className = 'runtime-error';
    message.textContent = error?.message || 'DOSBox failed to start.';
    player.append(message);
  }
}

startEmulator();

window.addEventListener('pagehide', () => {
  commandInterface?.exit();
}, { once: true });
