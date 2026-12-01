import './dosbox-preview.css';

const runtimeBase = 'https://js-dos.com/v7/build/releases/latest/js-dos/';
const bundleUrl = '/dosyan-shell.jsdos';
const player = document.querySelector('#dosbox-player');
const status = document.querySelector('#dosbox-status');
const input = document.querySelector('#dosbox-type');
const sendButton = document.querySelector('#dosbox-send');

let commandInterface = null;

function setStatus(message, isError = false) {
  status.textContent = message;
  status.classList.toggle('error', isError);
}

function loadRuntime() {
  if (window.Dos && window.emulators) return Promise.resolve();

  const existing = document.querySelector('script[data-jsdos-runtime]');
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener('load', resolve, { once: true });
      existing.addEventListener('error', reject, { once: true });
    });
  }

  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = runtimeBase + 'js-dos.css';
  document.head.append(stylesheet);

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = runtimeBase + 'js-dos.js';
    script.dataset.jsdosRuntime = 'true';
    script.onload = resolve;
    script.onerror = () => reject(new Error('Could not load the js-dos runtime. Check your internet connection and retry.'));
    document.head.append(script);
  });
}

function pressKey(keyCode) {
  if (!commandInterface) return;
  commandInterface.simulateKeyPress(keyCode);
}

function sendText() {
  if (!commandInterface) return;
  const text = input.value;
  if (!text) return;

  for (const character of text) {
    const code = character.codePointAt(0);
    if (code > 255) continue;
    commandInterface.simulateKeyPress(code);
  }

  commandInterface.simulateKeyPress(257);
  input.value = '';
  input.focus();
}

document.querySelectorAll('[data-key]').forEach(button => {
  button.addEventListener('click', () => pressKey(Number(button.dataset.key)));
});

sendButton.addEventListener('click', sendText);
input.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    sendText();
  }
});

async function startEmulator() {
  try {
    setStatus('LOADING RUNTIME');
    await loadRuntime();

    if (!window.Dos || !window.emulators) {
      throw new Error('The js-dos runtime loaded but did not expose its browser API.');
    }

    window.emulators.pathPrefix = runtimeBase;
    setStatus('STARTING DOSBOX');

    commandInterface = await window.Dos(player).run(bundleUrl);
    document.querySelector('#dosbox-loading')?.remove();
    setStatus('DOSBOX RUNNING');

    commandInterface.events().onMessage((type, ...args) => {
      if (type === 'error') setStatus('EMULATOR ERROR: ' + args.join(' '), true);
    });
    commandInterface.events().onExit(() => {
      commandInterface = null;
      setStatus('EMULATOR STOPPED');
    });
  } catch (error) {
    setStatus('STARTUP FAILED', true);
    player.innerHTML = '<div class="loading-state" role="alert"></div>';
    player.querySelector('.loading-state').textContent = error.message || String(error);
  }
}

startEmulator();

window.addEventListener('beforeunload', () => {
  commandInterface?.exit();
});
