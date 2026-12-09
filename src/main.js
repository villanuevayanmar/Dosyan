import './styles.css';
import { examples } from './examples.js';
import { buildTurboC201Bundle } from './turbo-c201.js';

const $ = selector => document.querySelector(selector);
const editor = $('#code-editor');
const lineNumbers = $('#line-numbers');
const lineCount = $('#line-count');
const canvas = $('#graphics-canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const runButton = $('#run-button');
const runStatus = $('#run-status');
const highlight = $('#code-highlight');
const editorView = $('#editor-view');
const outputView = $('#output-view');
const appShell = $('#app');
const backButton = $('#back-to-code');
const dosboxPlayer = $('#dosbox-player');
const runnerError = $('#runner-error');
const compilerArchiveInput = $('#turbo-c-archive');
const themeColor = $('meta[name="theme-color"]');
const shortcutBar = $('#shortcut-bar');
const findPanel = $('#find-panel');
const findInput = $('#find-input');
const findNextButton = $('#find-next');
const COLORS = [
  '#000000', '#0000AA', '#00AA00', '#00AAAA', '#AA0000', '#AA00AA', '#AA5500', '#AAAAAA',
  '#555555', '#5555FF', '#55FF55', '#55FFFF', '#FF5555', '#FF55FF', '#FFFF55', '#FFFFFF'
];
const STORE_KEY = 'dosyan.source.v2';

let compilerWorker = null;
let commandInterface = null;
let dosboxRuntimePromise = null;
let compilerDatabasePromise = null;
let changesSavePromise = null;
let changesSaveTimer = null;
let dosboxRunToken = 0;
let dosboxExitPromise = Promise.resolve();
let pendingCompilerSource = null;
let programRunning = false;
let programExitCode = 0;
let waitingForKey = false;
let keyResume = null;
let outputBuffer = '';
let playbackQueue = [];
let playbackActive = false;
let runTimer = null;
let outputTextCursor = { x: 10, y: 10 };
const OUTPUT_TEXT_LINE_HEIGHT = 20;
let shiftHeld = false;
let ctrlHeld = false;
let altHeld = false;
let restoringHistory = false;
const undoStack = [];
const redoStack = [];

let currentColor = 15;
let backgroundColor = 0;
let fillColor = 15;
let fillPattern = 1;
let lineStyle = 0;
let lineWidth = 1;
let viewport = { left: 0, top: 0, right: 639, bottom: 479, clip: 1 };


function openCompilerDatabase() {
  if (compilerDatabasePromise) return compilerDatabasePromise;

  compilerDatabasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open('dosyan-tc201', 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('archives')) {
        request.result.createObjectStore('archives');
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open compiler storage.'));
  });

  return compilerDatabasePromise;
}

async function saveCompilerArchive(bytes) {
  const archive = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const database = await openCompilerDatabase();

  await new Promise((resolve, reject) => {
    const transaction = database.transaction('archives', 'readwrite');
    transaction.objectStore('archives').put(archive, 'turbo-c-2.01');
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error('Could not save the compiler ZIP.'));
    transaction.onabort = () => reject(transaction.error || new Error('Compiler storage was interrupted.'));
  });

  localStorage.setItem('dosyan.tc201.ready', '1');
}

async function loadCompilerArchive() {
  const database = await openCompilerDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('archives', 'readonly');
    const request = transaction.objectStore('archives').get('turbo-c-2.01');
    request.onsuccess = () => resolve(request.result ? new Uint8Array(request.result) : null);
    request.onerror = () => reject(request.error || new Error('Could not read the saved compiler ZIP.'));
  });
}


async function saveDosboxChanges(ci) {
  if (!ci) return;
  if (changesSavePromise) return changesSavePromise;

  changesSavePromise = (async () => {
    try {
      const changes = await ci.persist();
      if (!changes) return;

      const buffer = changes.buffer.slice(
        changes.byteOffset,
        changes.byteOffset + changes.byteLength
      );
      const database = await openCompilerDatabase();

      await new Promise((resolve, reject) => {
        const transaction = database.transaction('archives', 'readwrite');
        transaction.objectStore('archives').put(buffer, 'turbo-c-2.01-install');
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error || new Error('Could not save the Turbo C installation.'));
        transaction.onabort = () => reject(transaction.error || new Error('Turbo C save was interrupted.'));
      });
    } catch (error) {
      console.warn('Dosyan could not save the Turbo C installation.', error);
    } finally {
      changesSavePromise = null;
    }
  })();

  return changesSavePromise;
}

async function loadDosboxChanges() {
  const database = await openCompilerDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('archives', 'readonly');
    const request = transaction.objectStore('archives').get('turbo-c-2.01-install');
    request.onsuccess = () => resolve(request.result ? new Uint8Array(request.result) : null);
    request.onerror = () => reject(request.error || new Error('Could not read the Turbo C installation.'));
  });
}

async function loadDosboxRuntime() {
  if (window.Dos && window.emulators) return;
  if (dosboxRuntimePromise) return dosboxRuntimePromise;

  dosboxRuntimePromise = (async () => {
    if (!document.querySelector('[data-dosbox-runtime-style]')) {
      const stylesheet = document.createElement('link');
      stylesheet.rel = 'stylesheet';
      stylesheet.href = '/jsdos-runtime/js-dos.css';
      stylesheet.dataset.dosboxRuntimeStyle = 'true';
      document.head.append(stylesheet);
    }

    if (!window.Dos) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = '/jsdos-runtime/js-dos.js';
        script.onload = resolve;
        script.onerror = () => {
          script.remove();
          reject(new Error('DOSBox could not load. Check your internet connection and try again.'));
        };
        document.head.append(script);
      });
    }

    if (!window.Dos || !window.emulators) {
      throw new Error('The DOSBox runtime did not initialize.');
    }
  })().catch(error => {
    dosboxRuntimePromise = null;
    throw error;
  });

  return dosboxRuntimePromise;
}

function showRunnerError(message) {
  runnerError.textContent = message;
  runnerError.hidden = false;
}

async function launchTurboC201(bundle) {
  await dosboxExitPromise;
  const runToken = ++dosboxRunToken;
  programRunning = true;
  updateRunControls();
  showOutput();
  dosboxPlayer.replaceChildren();
  runnerError.hidden = true;

  try {
    await loadDosboxRuntime();
    if (runToken !== dosboxRunToken) return;
    if (changesSavePromise) await changesSavePromise;
    const changes = await loadDosboxChanges();
    if (runToken !== dosboxRunToken) return;
    window.emulators.pathPrefix = '/jsdos-runtime/';

    const bundleUrl = URL.createObjectURL(new Blob([bundle], { type: 'application/octet-stream' }));
    const changesUrl = changes
      ? URL.createObjectURL(new Blob([changes], { type: 'application/octet-stream' }))
      : undefined;

    try {
      const dos = window.Dos(dosboxPlayer, {
        noSideBar: true,
        noSocialLinks: true
      });
      const ci = await dos.run(bundleUrl, changesUrl);
      if (runToken !== dosboxRunToken) {
        await ci.exit();
        return;
      }
      commandInterface = ci;
      changesSaveTimer = window.setInterval(() => {
        void saveDosboxChanges(commandInterface);
      }, 10000);
    } finally {
      URL.revokeObjectURL(bundleUrl);
      if (changesUrl) URL.revokeObjectURL(changesUrl);
    }
  } catch (error) {
    if (runToken !== dosboxRunToken) return;
    commandInterface = null;
    programRunning = false;
    updateRunControls();
    showRunnerError(error?.message || 'Turbo C 2.01 could not start in DOSBox.');
  }
}

function setStatus(text, state = 'ready') {
  if (!runStatus) return;
  runStatus.innerHTML = `<span class="status-dot ${state}"></span><span>${text}</span>`;
}

const KEYWORDS = new Set('auto break case char const continue default do double else enum extern float for goto if int long register return short signed sizeof static struct switch typedef union unsigned void volatile while'.split(' '));
const GRAPHICS_CONSTANTS = new Set('DETECT VGA VGAHI CGA CGAHI EGA EGAHI BLACK BLUE GREEN CYAN RED MAGENTA BROWN LIGHTGRAY DARKGRAY LIGHTBLUE LIGHTGREEN LIGHTCYAN LIGHTRED LIGHTMAGENTA YELLOW WHITE SOLID_LINE DOTTED_LINE CENTER_LINE DASHED_LINE USERBIT_LINE NORM_WIDTH THICK_WIDTH EMPTY_FILL SOLID_FILL LINE_FILL LTSLASH_FILL SLASH_FILL BKSLASH_FILL LTBKSLASH_FILL HATCH_FILL XHATCH_FILL INTERLEAVE_FILL WIDE_DOT_FILL CLOSE_DOT_FILL USER_FILL COPY_PUT XOR_PUT OR_PUT AND_PUT NOT_PUT grOk MAXCOLORS'.split(' '));
const TOKEN_PATTERN = /\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|^\s*#.*$|\b(?:auto|break|case|char|const|continue|default|do|double|else|enum|extern|float|for|goto|if|int|long|register|return|short|signed|sizeof|static|struct|switch|typedef|union|unsigned|void|volatile|while)\b|\b(?:DETECT|VGA|VGAHI|CGA|CGAHI|EGA|EGAHI|BLACK|BLUE|GREEN|CYAN|RED|MAGENTA|BROWN|LIGHTGRAY|DARKGRAY|LIGHTBLUE|LIGHTGREEN|LIGHTCYAN|LIGHTRED|LIGHTMAGENTA|YELLOW|WHITE|SOLID_LINE|DOTTED_LINE|CENTER_LINE|DASHED_LINE|USERBIT_LINE|NORM_WIDTH|THICK_WIDTH|EMPTY_FILL|SOLID_FILL|LINE_FILL|LTSLASH_FILL|SLASH_FILL|BKSLASH_FILL|LTBKSLASH_FILL|HATCH_FILL|XHATCH_FILL|INTERLEAVE_FILL|WIDE_DOT_FILL|CLOSE_DOT_FILL|USER_FILL|COPY_PUT|XOR_PUT|OR_PUT|AND_PUT|NOT_PUT|grOk|MAXCOLORS)\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*(?=\s*\()/gm;

function escapeHTML(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function renderHighlight() {
  const source = editor.value;
  let cursor = 0;
  const output = [];

  for (const match of source.matchAll(TOKEN_PATTERN)) {
    const token = match[0];
    const start = match.index;
    output.push(escapeHTML(source.slice(cursor, start)));

    let type = 'token-function';
    if (token.startsWith('//') || token.startsWith('/*')) type = 'token-comment';
    else if (token.startsWith('"') || token.startsWith("'")) type = 'token-string';
    else if (token.trimStart().startsWith('#')) type = 'token-preprocessor';
    else if (KEYWORDS.has(token)) type = 'token-keyword';
    else if (GRAPHICS_CONSTANTS.has(token)) type = 'token-constant';
    else if (/^\d/.test(token)) type = 'token-number';

    output.push(`<span class="${type}">${escapeHTML(token)}</span>`);
    cursor = start + token.length;
  }

  output.push(escapeHTML(source.slice(cursor)));
  highlight.innerHTML = output.join('') || ' ';
}

function updateEditorMeta() {
  const count = editor.value.split('\n').length;
  lineNumbers.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
  lineCount.textContent = `${count} LINES`;
  renderHighlight();
}

function saveSource() {
  try {
    localStorage.setItem(STORE_KEY, editor.value);
    $('#save-state').textContent = 'Saved';
  } catch {
    $('#save-state').textContent = 'Not saved';
  }
}

function appendOutputText(text, isError = false) {
  if (!text) return;

  ctx.save();
  ctx.fillStyle = isError ? '#ff7777' : '#ffffff';
  ctx.font = '16px "Courier New", monospace';
  ctx.textBaseline = 'top';

  for (const character of text) {
    if (character === '\r') {
      outputTextCursor.x = 10;
      continue;
    }
    if (character === '\n') {
      outputTextCursor.x = 10;
      outputTextCursor.y += OUTPUT_TEXT_LINE_HEIGHT;
      continue;
    }
    if (character === '\t') {
      const tabWidth = ctx.measureText(' ').width * 4;
      outputTextCursor.x = 10 + (Math.floor((outputTextCursor.x - 10) / tabWidth) + 1) * tabWidth;
      continue;
    }
    if (character === '\b') {
      outputTextCursor.x = Math.max(10, outputTextCursor.x - ctx.measureText(' ').width);
      continue;
    }

    const width = ctx.measureText(character).width;
    if (outputTextCursor.x + width > canvas.width - 10) {
      outputTextCursor.x = 10;
      outputTextCursor.y += OUTPUT_TEXT_LINE_HEIGHT;
    }
    ctx.fillText(character, outputTextCursor.x, outputTextCursor.y);
    outputTextCursor.x += width;
  }

  ctx.restore();
}

function color(index) {
  return COLORS[((Number(index) % 16) + 16) % 16];
}

function canvasPoint(x, y) {
  return [viewport.left + x, viewport.top + y];
}

function clipViewport() {
  ctx.save();
  if (viewport.clip) {
    ctx.beginPath();
    ctx.rect(
      viewport.left,
      viewport.top,
      viewport.right - viewport.left + 1,
      viewport.bottom - viewport.top + 1
    );
    ctx.clip();
  }
}

function applyStroke() {
  ctx.strokeStyle = color(currentColor);
  ctx.lineWidth = lineWidth === 3 ? 3 : 1;
  ctx.setLineDash(
    lineStyle === 1 ? [1, 3] :
    lineStyle === 2 ? [8, 3, 2, 3] :
    lineStyle === 3 ? [6, 4] : []
  );
}

function draw(method, args = []) {
  if (method === 'INIT') {
    canvas.width = 640;
    canvas.height = 480;
    viewport = { left: 0, top: 0, right: 639, bottom: 479, clip: 1 };
    currentColor = 15;
    backgroundColor = 0;
    fillColor = 15;
    fillPattern = 1;
    lineStyle = 0;
    lineWidth = 1;
    ctx.fillStyle = color(backgroundColor);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    outputTextCursor = { x: 10, y: 10 };
    canvas.hidden = false;
    return;
  }

  if (method === 'CLOSE') return;
  if (method === 'COLOR') { currentColor = Number(args[0]); return; }
  if (method === 'BGCOLOR') { backgroundColor = Number(args[0]); return; }
  if (method === 'FILLSTYLE') { fillPattern = Number(args[0]); fillColor = Number(args[1]); return; }
  if (method === 'LINESTYLE') { lineStyle = Number(args[0]); lineWidth = Number(args[1]); return; }
  if (method === 'VIEWPORT') {
    viewport = {
      left: Number(args[0]), top: Number(args[1]),
      right: Number(args[2]), bottom: Number(args[3]), clip: Number(args[4])
    };
    return;
  }
  if (method === 'CLEAR') {
    ctx.save();
    ctx.fillStyle = color(backgroundColor);
    ctx.fillRect(
      viewport.left, viewport.top,
      viewport.right - viewport.left + 1,
      viewport.bottom - viewport.top + 1
    );
    ctx.restore();
    outputTextCursor = { x: 10, y: 10 };
    return;
  }

  clipViewport();
  applyStroke();
  const [x, y] = args.map(Number);

  switch (method) {
    case 'LINE': {
      const [x2, y2] = args.slice(2).map(Number);
      const [sx, sy] = canvasPoint(x, y);
      const [ex, ey] = canvasPoint(x2, y2);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      break;
    }
    case 'RECTANGLE': {
      const [left, top] = canvasPoint(x, y);
      ctx.strokeRect(left + 0.5, top + 0.5, Number(args[2]) - x, Number(args[3]) - y);
      break;
    }
    case 'CIRCLE':
    case 'ELLIPSE':
    case 'FILLELLIPSE': {
      const rx = method === 'CIRCLE' ? Number(args[2]) : Number(args[4] ?? args[2]);
      const ry = method === 'CIRCLE' ? Number(args[2]) : Number(args[5] ?? args[3]);
      const start = method === 'ELLIPSE' ? -Number(args[2]) * Math.PI / 180 : 0;
      const end = method === 'ELLIPSE' ? -Number(args[3]) * Math.PI / 180 : Math.PI * 2;
      const [cx, cy] = canvasPoint(x, y);
      ctx.beginPath();
      ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), 0, start, end, true);
      if (method === 'FILLELLIPSE') {
        ctx.fillStyle = color(fillColor);
        ctx.fill();
      } else {
        ctx.stroke();
      }
      break;
    }
    case 'ARC': {
      const [cx, cy] = canvasPoint(x, y);
      const radius = Number(args[4]);
      ctx.beginPath();
      ctx.arc(cx, cy, radius, -Number(args[2]) * Math.PI / 180, -Number(args[3]) * Math.PI / 180, true);
      ctx.stroke();
      break;
    }
    case 'PIXEL': {
      const [px, py] = canvasPoint(x, y);
      ctx.fillStyle = color(args[2]);
      ctx.fillRect(px, py, 1, 1);
      break;
    }
    case 'TEXT': {
      const [tx, ty] = canvasPoint(x, y);
      ctx.fillStyle = color(currentColor);
      ctx.font = '15px "Courier New", monospace';
      ctx.textBaseline = 'top';
      ctx.fillText(args.slice(2).join('|'), tx, ty);
      break;
    }
    case 'BAR': {
      const [left, top] = canvasPoint(x, y);
      if (fillPattern !== 0) {
        ctx.fillStyle = color(fillColor);
        ctx.fillRect(left, top, Number(args[2]) - x, Number(args[3]) - y);
      }
      break;
    }
    case 'BAR3D': {
      const [left, top] = canvasPoint(x, y);
      const right = Number(args[2]);
      const bottom = Number(args[3]);
      const depth = Number(args[4]);
      const [isLeft, isTop] = canvasPoint(left, top);
      ctx.fillStyle = color(fillColor);
      ctx.fillRect(isLeft, isTop, right - x, bottom - y);
      ctx.strokeRect(isLeft + 0.5, isTop + 0.5, right - x, bottom - y);
      ctx.beginPath();
      ctx.moveTo(isLeft, isTop);
      ctx.lineTo(isLeft + depth, isTop - depth);
      ctx.lineTo(isLeft + right - x + depth, isTop - depth);
      ctx.lineTo(isLeft + right - x, isTop);
      ctx.moveTo(isLeft + right - x, isTop);
      ctx.lineTo(isLeft + right - x + depth, isTop - depth);
      ctx.lineTo(isLeft + right - x + depth, isTop + bottom - y - depth);
      ctx.lineTo(isLeft + right - x, isTop + bottom - y);
      ctx.stroke();
      break;
    }
    case 'PIESLICE':
    case 'SECTOR': {
      const rx = method === 'PIESLICE' ? Number(args[4]) : Number(args[4]);
      const ry = method === 'PIESLICE' ? rx : Number(args[5]);
      const start = -Number(args[2]) * Math.PI / 180;
      const end = -Number(args[3]) * Math.PI / 180;
      const [cx, cy] = canvasPoint(x, y);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.ellipse(cx, cy, Math.abs(rx), Math.abs(ry), 0, start, end, true);
      ctx.closePath();
      ctx.fillStyle = color(fillColor);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'POLY': {
      const pointCount = Number(args[0]);
      const filled = Number(args[1]) === 1;
      const coordinates = args.slice(2).map(Number);
      if (!pointCount || coordinates.length < pointCount * 2) break;
      const [startX, startY] = canvasPoint(coordinates[0], coordinates[1]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      for (let i = 2; i < pointCount * 2; i += 2) {
        const [px, py] = canvasPoint(coordinates[i], coordinates[i + 1]);
        ctx.lineTo(px, py);
      }
      if (filled) {
        ctx.closePath();
        ctx.fillStyle = color(fillColor);
        ctx.fill();
      }
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function markerToAction(marker) {
  const parts = marker.split('|');
  if (parts[0] !== '@DOSYAN') return null;
  const method = parts[1];
  if (!method) return null;
  return { method, args: parts.slice(2) };
}

function enqueueAction(action) {
  playbackQueue.push(action);
  void drainPlaybackQueue();
}

async function drainPlaybackQueue() {
  if (playbackActive) return;

  playbackActive = true;
  while (playbackQueue.length) {
    const action = playbackQueue.shift();
    if (action.method === 'TEXT') {
      appendOutputText(action.text, action.isError);
    } else if (action.method === 'GETCH') {
      waitingForKey = true;
      updateRunControls();
      await new Promise(resolve => { keyResume = resolve; });
      waitingForKey = false;
      keyResume = null;
    } else if (action.method === 'DELAY') {
      const duration = Math.max(0, Math.min(65535, Number(action.args[0]) || 0));
      if (duration) await new Promise(resolve => setTimeout(resolve, duration));
    } else if (action.method === 'CLRCONSOLE') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      outputTextCursor = { x: 10, y: 10 };
    } else {
      draw(action.method, action.args);
    }
  }

  playbackActive = false;
  updateRunControls();
  if (!programRunning && programExitCode !== 0) setStatus(`PROGRAM EXITED WITH CODE ${programExitCode}`, 'error');
}

function resumePlayback() {
  if (!waitingForKey || !keyResume) return;
  waitingForKey = false;
  keyResume();
}

function consumeOutput(text, isError = false, final = false) {
  outputBuffer += text;
  while (true) {
    const start = outputBuffer.indexOf('\x1e');
    if (start < 0) {
      if (final) {
        enqueueAction({ method: 'TEXT', text: outputBuffer, isError });
        outputBuffer = '';
      } else if (outputBuffer.length > 0) {
        enqueueAction({ method: 'TEXT', text: outputBuffer, isError });
        outputBuffer = '';
      }
      break;
    }

    if (start > 0) {
      enqueueAction({ method: 'TEXT', text: outputBuffer.slice(0, start), isError });
      outputBuffer = outputBuffer.slice(start);
    }

    const end = outputBuffer.indexOf('\x1f', 1);
    if (end < 0) {
      if (final) {
        enqueueAction({ method: 'TEXT', text: outputBuffer, isError });
        outputBuffer = '';
      }
      break;
    }

    const marker = outputBuffer.slice(1, end);
    const action = markerToAction(marker);
    if (action) enqueueAction(action);
    else enqueueAction({ method: 'TEXT', text: outputBuffer.slice(0, end + 1), isError });

    outputBuffer = outputBuffer.slice(end + 1);
    if (outputBuffer.startsWith('\n')) outputBuffer = outputBuffer.slice(1);
  }
}

function ensureCompilerWorker() {
  if (compilerWorker) return;
  compilerWorker = new Worker(new URL('./compiler.worker.js', import.meta.url), { type: 'module' });
  compilerWorker.onmessage = event => {
    const data = event.data || {};
    if (data.type === 'status') setStatus(data.text, 'running');
    if (data.type === 'ready') setStatus('C TOOLCHAIN READY', 'ready');
    if (data.type === 'console') consumeOutput(data.text, data.isError);
    if (data.type === 'done') {
      clearTimeout(runTimer);
      consumeOutput('', false, true);
      programRunning = false;
      programExitCode = data.exitCode || 0;
      if (programExitCode !== 0) {
        setStatus(`PROGRAM EXITED WITH CODE ${programExitCode}`, 'error');
      } else if (!playbackActive && playbackQueue.length === 0) {
        setStatus('PROGRAM FINISHED');
      } else {
        setStatus('RENDERING OUTPUT', 'running');
      }
      updateRunControls();
    }
    if (data.type === 'error') {
      clearTimeout(runTimer);
      enqueueAction({ method: 'TEXT', text: `${data.message}\n`, isError: true });
      programRunning = false;
      programExitCode = 1;
      setStatus('COMPILER / RUNTIME ERROR', 'error');
      updateRunControls();
    }
  };
  compilerWorker.onerror = event => {
    clearTimeout(runTimer);
    enqueueAction({ method: 'TEXT', text: `${event.message || 'Compiler worker failed.'}\n`, isError: true });
    programRunning = false;
    programExitCode = 1;
    setStatus('WORKER ERROR', 'error');
    updateRunControls();
    compilerWorker?.terminate();
    compilerWorker = null;
  };
}

function updateRunControls() {
  runButton.hidden = programRunning || playbackActive || waitingForKey;
}

function showOutput() {
  editor.blur();
  findPanel.hidden = true;
  shortcutBar.hidden = true;
  editorView.hidden = true;
  outputView.hidden = false;
  canvas.hidden = true;
  backButton.hidden = false;
  appShell.classList.add('output-mode');
  themeColor?.setAttribute('content', '#000000');
}

function showCode() {
  appShell.classList.remove('output-mode');
  themeColor?.setAttribute('content', '#202326');
  outputView.hidden = true;
  canvas.hidden = true;
  runnerError.hidden = true;
  findPanel.hidden = true;
  editorView.hidden = false;
  requestAnimationFrame(() => editor.focus({ preventScroll: true }));
}

async function startRun() {
  if (programRunning || playbackActive || waitingForKey) return;

  saveSource();
  const source = editor.value;

  if (localStorage.getItem('dosyan.tc201.ready') !== '1') {
    pendingCompilerSource = source;
    compilerArchiveInput.value = '';
    compilerArchiveInput.click();
    return;
  }

  try {
    const archive = await loadCompilerArchive();
    if (!archive) {
      localStorage.removeItem('dosyan.tc201.ready');
      window.alert('Select your Turbo C 2.01 ZIP when you tap Run again.');
      return;
    }
    await launchTurboC201(buildTurboC201Bundle(archive, source));
  } catch (error) {
    window.alert(error?.message || 'The saved Turbo C 2.01 files could not be opened.');
  }
}

function stopRun(message = 'PROGRAM STOPPED') {
  clearTimeout(runTimer);
  if (!programRunning && !playbackActive && !waitingForKey) return;

  compilerWorker?.terminate();
  compilerWorker = null;
  programRunning = false;
  programExitCode = 0;
  playbackQueue = [];
  playbackActive = false;
  waitingForKey = false;
  if (keyResume) keyResume();
  keyResume = null;
  updateRunControls();
  if (message) enqueueAction({ method: 'TEXT', text: `${message}\n`, isError: true });
}

async function returnToEditor() {
  dosboxRunToken++;
  const current = commandInterface;
  commandInterface = null;
  clearInterval(changesSaveTimer);
  changesSaveTimer = null;
  programRunning = false;
  playbackQueue = [];
  playbackActive = false;
  waitingForKey = false;
  if (keyResume) keyResume();
  keyResume = null;
  updateRunControls();
  showCode();

  dosboxExitPromise = (async () => {
    if (current) {
      await saveDosboxChanges(current);
      try {
        await current.exit();
      } catch {
        // The editor is already restored; a stopped emulator needs no further action.
      }
    }
    dosboxPlayer.replaceChildren();
  })();
  await dosboxExitPromise;
}

function editorSnapshot() {
  return {
    value: editor.value,
    start: editor.selectionStart,
    end: editor.selectionEnd,
    direction: editor.selectionDirection
  };
}

function rememberUndo() {
  if (restoringHistory) return;
  undoStack.push(editorSnapshot());
  if (undoStack.length > 250) undoStack.shift();
  redoStack.length = 0;
}

function restoreEditorState(state) {
  restoringHistory = true;
  editor.value = state.value;
  editor.setSelectionRange(state.start, state.end, state.direction || 'none');
  updateEditorMeta();
  saveSource();
  restoringHistory = false;
  editor.focus({ preventScroll: true });
}

function undo() {
  if (!undoStack.length) return;
  redoStack.push(editorSnapshot());
  restoreEditorState(undoStack.pop());
}

function redo() {
  if (!redoStack.length) return;
  undoStack.push(editorSnapshot());
  restoreEditorState(redoStack.pop());
}

function updateModifierButtons() {
  for (const [name, active] of [['shift', shiftHeld], ['ctrl', ctrlHeld], ['alt', altHeld]]) {
    const button = shortcutBar.querySelector(`[data-shortcut="${name}"]`);
    button?.classList.toggle('active', active);
    button?.setAttribute('aria-pressed', String(active));
  }
}

function replaceSelection(value) {
  rememberUndo();
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  editor.setRangeText(value, start, end, 'end');
  editor.dispatchEvent(new Event('input', { bubbles: true }));
  editor.focus({ preventScroll: true });
}

function indentCode(outdent = false) {
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  const value = editor.value;

  if (start === end) {
    if (!outdent) {
      replaceSelection('    ');
      return;
    }
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const spaces = value.slice(lineStart, start).match(/^ {1,4}/)?.[0];
    if (spaces) {
      rememberUndo();
      editor.setRangeText('', lineStart, lineStart + spaces.length, 'end');
      editor.dispatchEvent(new Event('input', { bubbles: true }));
    }
    editor.focus({ preventScroll: true });
    return;
  }

  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const selected = value.slice(lineStart, end);
  const lines = selected.split('\n');
  const transformed = lines.map(line => {
    if (!outdent) return '    ' + line;
    return line.replace(/^ {1,4}/, '');
  }).join('\n');

  rememberUndo();
  const nextEnd = lineStart + transformed.length;
  editor.setRangeText(transformed, lineStart, end, 'select');
  editor.setSelectionRange(lineStart, nextEnd);
  editor.dispatchEvent(new Event('input', { bubbles: true }));
  editor.focus({ preventScroll: true });
}

function wordBoundary(position, direction) {
  const value = editor.value;
  if (direction < 0) {
    let i = position;
    while (i > 0 && /\s/.test(value[i - 1])) i--;
    while (i > 0 && /[A-Za-z0-9_]/.test(value[i - 1])) i--;
    return i;
  }
  let i = position;
  while (i < value.length && /[A-Za-z0-9_]/.test(value[i])) i++;
  while (i < value.length && /\s/.test(value[i])) i++;
  return i;
}

function moveCaret(direction) {
  const value = editor.value;
  const start = editor.selectionStart;
  const end = editor.selectionEnd;
  const hasSelection = start !== end;
  const active = hasSelection && editor.selectionDirection === 'backward' ? start : end;
  const base = !shiftHeld && hasSelection
    ? (direction === 'left' || direction === 'up' || direction === 'home' ? start : end)
    : active;
  let target = base;

  if (direction === 'left') target = (altHeld || ctrlHeld) ? wordBoundary(base, -1) : Math.max(0, base - 1);
  if (direction === 'right') target = (altHeld || ctrlHeld) ? wordBoundary(base, 1) : Math.min(value.length, base + 1);
  if (direction === 'home' || (ctrlHeld && direction === 'up')) {
    target = ctrlHeld ? 0 : value.lastIndexOf('\n', Math.max(0, base - 1)) + 1;
  }
  if (direction === 'end' || (ctrlHeld && direction === 'down')) {
    if (ctrlHeld) target = value.length;
    else {
      const lineEnd = value.indexOf('\n', base);
      target = lineEnd < 0 ? value.length : lineEnd;
    }
  }
  if (direction === 'up' || direction === 'down') {
    const lineStart = value.lastIndexOf('\n', Math.max(0, base - 1)) + 1;
    const column = base - lineStart;
    const lineEnd = value.indexOf('\n', lineStart);
    const currentEnd = lineEnd < 0 ? value.length : lineEnd;
    if (direction === 'up' && lineStart > 0) {
      const previousEnd = lineStart - 1;
      const previousStart = value.lastIndexOf('\n', Math.max(0, previousEnd - 1)) + 1;
      target = Math.min(previousStart + column, previousEnd);
    } else if (direction === 'down' && currentEnd < value.length) {
      const nextStart = currentEnd + 1;
      const nextEnd = value.indexOf('\n', nextStart);
      target = Math.min(nextStart + column, nextEnd < 0 ? value.length : nextEnd);
    }
  }

  if (shiftHeld) {
    const anchor = hasSelection
      ? (editor.selectionDirection === 'backward' ? end : start)
      : start;
    editor.setSelectionRange(anchor, target, target < anchor ? 'backward' : 'forward');
  } else {
    editor.setSelectionRange(target, target);
  }
  editor.focus({ preventScroll: true });
  const lineHeight = parseFloat(getComputedStyle(editor).lineHeight) || 24;
  const line = value.slice(0, target).split('\n').length - 1;
  const visibleTop = line * lineHeight;
  if (visibleTop < editor.scrollTop) editor.scrollTop = visibleTop;
  else if (visibleTop + lineHeight > editor.scrollTop + editor.clientHeight) {
    editor.scrollTop = visibleTop - editor.clientHeight + lineHeight;
  }
  highlight.scrollTop = editor.scrollTop;
  lineNumbers.scrollTop = editor.scrollTop;
}

function findNext() {
  const query = findInput.value;
  if (!query) return;
  const value = editor.value;
  const from = editor.selectionEnd;
  let index = value.toLowerCase().indexOf(query.toLowerCase(), from);
  if (index < 0) index = value.toLowerCase().indexOf(query.toLowerCase(), 0);
  if (index < 0) return;
  showCode();
  editor.setSelectionRange(index, index + query.length);
  const line = value.slice(0, index).split('\n').length - 1;
  editor.scrollTop = Math.max(0, line * (parseFloat(getComputedStyle(editor).lineHeight) || 24) - editor.clientHeight / 3);
  highlight.scrollTop = editor.scrollTop;
  lineNumbers.scrollTop = editor.scrollTop;
}

function openFind() {
  findPanel.hidden = false;
  shortcutBar.hidden = false;
  findInput.focus({ preventScroll: true });
  findInput.select();
}

function closeFind() {
  findPanel.hidden = true;
  editor.focus({ preventScroll: true });
}

editor.value = localStorage.getItem(STORE_KEY) || examples.hello;
updateEditorMeta();
saveSource();

editor.addEventListener('beforeinput', event => {
  if (!restoringHistory && !event.inputType?.startsWith('history')) rememberUndo();
});

editor.addEventListener('input', () => {
  updateEditorMeta();
  $('#save-state').textContent = 'Unsaved';
  saveSource();
});

editor.addEventListener('focus', () => {
  shortcutBar.hidden = false;
});

editor.addEventListener('blur', event => {
  if (event.relatedTarget?.closest?.('.shortcut-bar, .find-panel')) return;
  shortcutBar.hidden = true;
});

editor.addEventListener('scroll', () => {
  lineNumbers.scrollTop = editor.scrollTop;
  highlight.scrollTop = editor.scrollTop;
  highlight.scrollLeft = editor.scrollLeft;
});

editor.addEventListener('keydown', event => {
  if (ctrlHeld) {
    const key = event.key.toLowerCase();
    const actions = {
      a: () => editor.select(),
      z: undo,
      y: redo,
      f: openFind,
      s: saveSource,
      enter: startRun
    };
    if (actions[key]) {
      event.preventDefault();
      actions[key]();
      ctrlHeld = false;
      updateModifierButtons();
      return;
    }
  }

  if (event.key === 'Escape') {
    event.preventDefault();
    findPanel.hidden = true;
    shiftHeld = false;
    ctrlHeld = false;
    altHeld = false;
    editor.blur();
    shortcutBar.hidden = true;
    updateModifierButtons();
    return;
  }

  const arrows = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right'
  };
  if (arrows[event.key] && (shiftHeld || ctrlHeld || altHeld || event.shiftKey || event.ctrlKey || event.altKey)) {
    event.preventDefault();
    const oldShift = shiftHeld;
    const oldCtrl = ctrlHeld;
    const oldAlt = altHeld;
    shiftHeld = shiftHeld || event.shiftKey;
    ctrlHeld = ctrlHeld || event.ctrlKey;
    altHeld = altHeld || event.altKey;
    moveCaret(arrows[event.key]);
    shiftHeld = oldShift;
    ctrlHeld = oldCtrl;
    altHeld = oldAlt;
    updateModifierButtons();
    return;
  }

  if (event.key === 'Tab') {
    event.preventDefault();
    indentCode(event.shiftKey || shiftHeld);
  }
});

shortcutBar.addEventListener('pointerdown', event => {
  if (event.target.closest('button')) event.preventDefault();
});

shortcutBar.addEventListener('click', event => {
  const button = event.target.closest('button[data-shortcut]');
  if (!button) return;
  const action = button.dataset.shortcut;

  if (action === 'shift') shiftHeld = !shiftHeld;
  else if (action === 'ctrl') ctrlHeld = !ctrlHeld;
  else if (action === 'alt') altHeld = !altHeld;
  else if (action === 'tab') indentCode(shiftHeld);
  else if (action === 'find') openFind();
  else if (action === 'undo') undo();
  else if (action === 'redo') redo();
  else if (action === 'save') saveSource();
  else if (action === 'escape') {
    findPanel.hidden = true;
    findInput.blur();
    shiftHeld = false;
    ctrlHeld = false;
    altHeld = false;
    editor.blur();
    shortcutBar.hidden = true;
  } else if (action === 'up' || action === 'down' || action === 'left' || action === 'right' || action === 'home' || action === 'end') {
    moveCaret(action);
  }

  if (action !== 'find' && action !== 'escape') editor.focus({ preventScroll: true });
  updateModifierButtons();
});

findNextButton.addEventListener('click', findNext);
findInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    findNext();
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    closeFind();
  }
});
$('#find-close').addEventListener('click', closeFind);

runButton.addEventListener('click', startRun);
backButton.addEventListener('click', returnToEditor);
compilerArchiveInput.addEventListener('change', async () => {
  const file = compilerArchiveInput.files?.[0];
  if (!file) {
    pendingCompilerSource = null;
    return;
  }

  const source = pendingCompilerSource ?? editor.value;
  pendingCompilerSource = null;

  try {
    const archive = new Uint8Array(await file.arrayBuffer());
    const bundle = buildTurboC201Bundle(archive, source);
    await saveCompilerArchive(archive);
    await launchTurboC201(bundle);
  } catch (error) {
    window.alert(error?.message || 'The Turbo C 2.01 ZIP could not be imported.');
  }
});
outputView.addEventListener('pointerdown', event => {
  if (!waitingForKey || event.target.closest('#back-to-code')) return;
  event.preventDefault();
  resumePlayback();
});

document.addEventListener('keydown', event => {
  if (waitingForKey && event.target !== editor) {
    event.preventDefault();
    resumePlayback();
  }
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    startRun();
  }
});

function syncAppViewport() {
  const height = window.visualViewport?.height || window.innerHeight;
  document.documentElement.style.setProperty('--app-height', `${height}px`);
}

syncAppViewport();
window.visualViewport?.addEventListener('resize', syncAppViewport);
window.addEventListener('resize', syncAppViewport);

window.addEventListener('pagehide', () => {
  void saveDosboxChanges(commandInterface);
});

window.addEventListener('beforeunload', () => {
  compilerWorker?.terminate();
  commandInterface?.exit();
});
