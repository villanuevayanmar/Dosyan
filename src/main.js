import './styles.css';
import { examples } from './examples.js';

const $ = selector => document.querySelector(selector);
const editor = $('#code-editor');
const lineNumbers = $('#line-numbers');
const lineCount = $('#line-count');
const consoleOutput = $('#console-output');
const canvas = $('#graphics-canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const runButton = $('#run-button');
const stopButton = $('#stop-button');
const runStatus = $('#run-status');
const keyEntry = $('#key-entry');
const keyInput = $('#key-input');
const overlay = $('#screen-overlay');
const COLORS = [
  '#000000', '#0000AA', '#00AA00', '#00AAAA', '#AA0000', '#AA00AA', '#AA5500', '#AAAAAA',
  '#555555', '#5555FF', '#55FF55', '#55FFFF', '#FF5555', '#FF55FF', '#FFFF55', '#FFFFFF'
];
const STORE_KEY = 'dosyan.source.v2';

let compilerWorker = null;
let programRunning = false;
let waitingForKey = false;
let keyResume = null;
let outputBuffer = '';
let playbackQueue = [];
let playbackActive = false;
let runTimer = null;

let currentColor = 15;
let backgroundColor = 0;
let fillColor = 15;
let fillPattern = 1;
let lineStyle = 0;
let lineWidth = 1;
let viewport = { left: 0, top: 0, right: 639, bottom: 479, clip: 1 };

function setStatus(text, state = 'ready') {
  runStatus.innerHTML = `<span class="status-dot ${state}"></span><span>${text}</span>`;
}

function updateEditorMeta() {
  const count = editor.value.split('\n').length;
  lineNumbers.textContent = Array.from({ length: count }, (_, i) => i + 1).join('\n');
  lineCount.textContent = `${count} LINES`;
}

function saveSource() {
  try {
    localStorage.setItem(STORE_KEY, editor.value);
    $('#save-state').textContent = 'SAVED LOCALLY';
  } catch {
    $('#save-state').textContent = 'SAVE UNAVAILABLE';
  }
}

function appendConsoleText(text, isError = false) {
  if (!text) return;
  if (consoleOutput.textContent === 'Dosyan C/BGI lab ready.\nCompiler loads when you press RUN.') {
    consoleOutput.textContent = '';
  }
  const node = document.createElement('span');
  if (isError) node.className = 'console-error';
  node.textContent = text;
  consoleOutput.append(node);
  consoleOutput.scrollTop = consoleOutput.scrollHeight;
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
    overlay.hidden = true;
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
  let processed = 0;

  while (playbackQueue.length) {
    const action = playbackQueue.shift();
    if (action.method === 'GETCH') {
      waitingForKey = true;
      keyEntry.hidden = false;
      keyInput.focus();
      setStatus('PRESS ANY KEY TO CONTINUE', 'waiting');
      await new Promise(resolve => { keyResume = resolve; });
      keyEntry.hidden = true;
      waitingForKey = false;
      keyResume = null;
    } else if (action.method === 'DELAY') {
      const duration = Math.max(0, Math.min(2000, Number(action.args[0]) || 0));
      if (duration) await new Promise(resolve => setTimeout(resolve, duration));
    } else if (action.method === 'CLRCONSOLE') {
      consoleOutput.textContent = '';
    } else {
      draw(action.method, action.args);
    }

    processed += 1;
    if (processed % 40 === 0) await new Promise(resolve => requestAnimationFrame(resolve));
  }

  playbackActive = false;
  if (!programRunning) {
    runButton.disabled = false;
    setStatus('PROGRAM FINISHED');
  }
}

function resumePlayback() {
  if (!waitingForKey || !keyResume) return;
  keyInput.value = '';
  keyEntry.hidden = true;
  waitingForKey = false;
  keyResume();
}

function consumeOutput(text, isError = false, final = false) {
  outputBuffer += text;
  while (true) {
    const start = outputBuffer.indexOf('\x1e');
    if (start < 0) {
      if (final) {
        appendConsoleText(outputBuffer, isError);
        outputBuffer = '';
      } else if (outputBuffer.length > 0) {
        appendConsoleText(outputBuffer, isError);
        outputBuffer = '';
      }
      break;
    }

    if (start > 0) {
      appendConsoleText(outputBuffer.slice(0, start), isError);
      outputBuffer = outputBuffer.slice(start);
    }

    const end = outputBuffer.indexOf('\x1f', 1);
    if (end < 0) {
      if (final) {
        appendConsoleText(outputBuffer, isError);
        outputBuffer = '';
      }
      break;
    }

    const marker = outputBuffer.slice(1, end);
    const action = markerToAction(marker);
    if (action) enqueueAction(action);
    else appendConsoleText(outputBuffer.slice(0, end + 1), isError);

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
      stopButton.disabled = true;
      if (data.exitCode !== 0) {
        setStatus(`PROGRAM EXITED WITH CODE ${data.exitCode}`, 'error');
      } else if (!playbackActive && playbackQueue.length === 0) {
        runButton.disabled = false;
        setStatus('PROGRAM FINISHED');
      } else {
        setStatus('PLAYING GRAPHICS OUTPUT', 'running');
      }
    }
    if (data.type === 'error') {
      clearTimeout(runTimer);
      appendConsoleText(`${data.message}\n`, true);
      programRunning = false;
      runButton.disabled = false;
      stopButton.disabled = true;
      setStatus('COMPILER / RUNTIME ERROR', 'error');
    }
  };
  compilerWorker.onerror = event => {
    clearTimeout(runTimer);
    appendConsoleText(`${event.message || 'Compiler worker failed.'}\n`, true);
    programRunning = false;
    runButton.disabled = false;
    stopButton.disabled = true;
    setStatus('WORKER ERROR', 'error');
    compilerWorker?.terminate();
    compilerWorker = null;
  };
}

function startRun() {
  if (programRunning || playbackActive) return;

  saveSource();
  consoleOutput.textContent = '';
  outputBuffer = '';
  playbackQueue = [];
  overlay.hidden = true;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ensureCompilerWorker();
  programRunning = true;
  runButton.disabled = true;
  stopButton.disabled = false;
  setStatus('STARTING C TOOLCHAIN…', 'running');
  appendConsoleText('Preparing compiler and graphics environment…\n');

  compilerWorker.postMessage({ type: 'run', source: editor.value });
  runTimer = setTimeout(() => stopRun('EXECUTION TIME LIMIT REACHED'), 60000);
}

function stopRun(message = 'PROGRAM STOPPED') {
  clearTimeout(runTimer);
  if (!programRunning && !playbackActive && !waitingForKey) return;

  compilerWorker?.terminate();
  compilerWorker = null;
  programRunning = false;
  playbackQueue = [];
  playbackActive = false;
  waitingForKey = false;
  if (keyResume) keyResume();
  keyResume = null;
  keyEntry.hidden = true;
  runButton.disabled = false;
  stopButton.disabled = true;
  setStatus(message, 'ready');
  appendConsoleText(`${message}\n`);
}

function setTab(tab) {
  document.querySelectorAll('.mobile-tab').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
  $('.editor-panel').classList.toggle('mobile-hidden', tab !== 'code');
  $('.output-panel').classList.toggle('mobile-hidden', tab === 'code');
}

editor.value = localStorage.getItem(STORE_KEY) || examples.hello;
updateEditorMeta();

editor.addEventListener('input', () => {
  updateEditorMeta();
  $('#save-state').textContent = 'UNSAVED';
  saveSource();
});

editor.addEventListener('scroll', () => { lineNumbers.scrollTop = editor.scrollTop; });
editor.addEventListener('keydown', event => {
  if (event.key === 'Tab') {
    event.preventDefault();
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    editor.setRangeText('    ', start, end, 'end');
    editor.dispatchEvent(new Event('input'));
  }
});

$('#example-select').addEventListener('change', event => {
  const next = examples[event.target.value];
  if (!next) return;
  editor.value = next;
  updateEditorMeta();
  saveSource();
});

$('#run-button').addEventListener('click', startRun);
$('#stop-button').addEventListener('click', () => stopRun());
$('#clear-screen').addEventListener('click', () => {
  backgroundColor = 0;
  ctx.fillStyle = color(backgroundColor);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  overlay.hidden = true;
});
$('#clear-console').addEventListener('click', () => { consoleOutput.textContent = ''; });
$('#download-button').addEventListener('click', () => {
  const blob = new Blob([editor.value], { type: 'text/x-c' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'main.c';
  anchor.click();
  URL.revokeObjectURL(url);
});
$('#file-input').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  if (!file) return;
  editor.value = await file.text();
  updateEditorMeta();
  saveSource();
  event.target.value = '';
});
$('#fullscreen-button').addEventListener('click', async () => {
  const target = $('#output-screen');
  if (!document.fullscreenElement) await target.requestFullscreen?.();
  else await document.exitFullscreen?.();
});
$('#send-key').addEventListener('click', resumePlayback);
$('#enter-key').addEventListener('click', resumePlayback);
keyInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') { event.preventDefault(); resumePlayback(); }
});
document.addEventListener('keydown', event => {
  if (waitingForKey && event.target !== keyInput) {
    event.preventDefault();
    resumePlayback();
  }
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    startRun();
  }
});
$('#mobile-code').addEventListener('click', () => setTab('code'));
$('#mobile-output').addEventListener('click', () => setTab('output'));

setTab('code');
window.addEventListener('beforeunload', () => compilerWorker?.terminate());
