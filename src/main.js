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
const STORE_KEY = 'dosyan.source.v1';

let worker = null;
let sharedKeys = null;
let running = false;
let waitingForKey = false;
let runTimer = null;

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

function appendConsole(message, type = 'normal') {
  if (consoleOutput.textContent === 'Dosyan C/BGI lab ready.\nCompiler loads when you press RUN.') {
    consoleOutput.textContent = '';
  }
  const span = document.createElement('span');
  span.className = type === 'error' ? 'console-error' : '';
  span.textContent = `${message}\n`;
  consoleOutput.append(span);
  consoleOutput.scrollTop = consoleOutput.scrollHeight;
}

function color(index) {
  return COLORS[((Number(index) % 16) + 16) % 16];
}

let currentColor = 15;
let backgroundColor = 0;
let fillColor = 15;
let fillPattern = 1;
let lineStyle = 0;
let lineWidth = 1;
let viewport = { left: 0, top: 0, right: 639, bottom: 479, clip: 1 };

function canvasPoint(x, y) {
  return [viewport.left + x, viewport.top + y];
}

function inViewport() {
  ctx.save();
  ctx.beginPath();
  ctx.rect(viewport.left, viewport.top, viewport.right - viewport.left + 1, viewport.bottom - viewport.top + 1);
  ctx.clip();
}

function applyStroke() {
  ctx.strokeStyle = color(currentColor);
  ctx.lineWidth = lineWidth === 3 ? 3 : 1;
  ctx.setLineDash(lineStyle === 1 ? [1, 3] : lineStyle === 2 ? [8, 3, 2, 3] : lineStyle === 3 ? [6, 4] : []);
}

function fillShape() {
  ctx.fillStyle = color(fillColor);
  if (fillPattern === 0) return false;
  if (fillPattern !== 1) {
    ctx.save();
    ctx.fillStyle = color(fillColor);
    return true;
  }
  return true;
}

function finishFill(pattern) {
  if (pattern !== 1) ctx.restore();
}

function draw(method, args) {
  if (method === 'init') {
    canvas.width = args[0] || 640;
    canvas.height = args[1] || 480;
    viewport = { left: 0, top: 0, right: canvas.width - 1, bottom: canvas.height - 1, clip: 1 };
    currentColor = 15; backgroundColor = 0; fillColor = 15; fillPattern = 1; lineStyle = 0; lineWidth = 1;
    ctx.fillStyle = color(backgroundColor);
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    overlay.hidden = true;
    return;
  }
  if (method === 'close') return;
  if (method === 'circle') {
    args = [args[0], args[1], 0, 360, args[2], args[2], 0];
    method = 'ellipse';
  }
  if (method === 'setColor') { currentColor = args[0]; return; }
  if (method === 'setBackground') { backgroundColor = args[0]; return; }
  if (method === 'setFill') { fillPattern = args[0]; fillColor = args[1]; return; }
  if (method === 'setLine') { lineStyle = args[0]; lineWidth = args[1]; return; }
  if (method === 'setViewport') { viewport = { left: args[0], top: args[1], right: args[2], bottom: args[3], clip: args[4] }; return; }
  if (method === 'clear') {
    ctx.save();
    ctx.fillStyle = color(backgroundColor);
    ctx.fillRect(viewport.left, viewport.top, viewport.right - viewport.left + 1, viewport.bottom - viewport.top + 1);
    ctx.restore();
    return;
  }

  inViewport();
  applyStroke();
  const [x, y] = args;
  switch (method) {
    case 'line': {
      const [x2, y2] = args.slice(2);
      const [sx, sy] = canvasPoint(x, y);
      const [ex, ey] = canvasPoint(x2, y2);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
      break;
    }
    case 'rectangle': {
      const [l, t] = canvasPoint(x, y);
      ctx.strokeRect(l + 0.5, t + 0.5, args[2] - x, args[3] - y);
      break;
    }
    case 'ellipse': {
      const [sx, sy] = canvasPoint(x, y);
      const start = -args[2] * Math.PI / 180;
      const end = -args[3] * Math.PI / 180;
      ctx.beginPath();
      ctx.ellipse(sx, sy, Math.abs(args[4]), Math.abs(args[5]), 0, start, end, true);
      if (args[6]) {
        const pattern = fillPattern;
        if (fillShape()) ctx.fill();
        finishFill(pattern);
      } else ctx.stroke();
      break;
    }
    case 'arc': {
      const [cx, cy] = canvasPoint(x, y);
      ctx.beginPath(); ctx.arc(cx, cy, args[4], -args[2] * Math.PI / 180, -args[3] * Math.PI / 180, true); ctx.stroke();
      break;
    }
    case 'pixel': {
      const [px, py] = canvasPoint(x, y);
      ctx.fillStyle = color(args[2]); ctx.fillRect(px, py, 1, 1);
      break;
    }
    case 'text': {
      const [tx, ty] = canvasPoint(x, y);
      ctx.fillStyle = color(currentColor); ctx.font = '15px "Courier New", monospace'; ctx.textBaseline = 'top'; ctx.fillText(args[2], tx, ty);
      break;
    }
    case 'bar': {
      const [l, t] = canvasPoint(x, y);
      if (fillPattern === 0) break;
      const pattern = fillPattern;
      if (fillShape()) ctx.fillRect(l, t, args[2] - x, args[3] - y);
      finishFill(pattern);
      break;
    }
    case 'pieslice': {
      const [cx, cy] = canvasPoint(x, y);
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, Math.abs(args[4]), -args[2] * Math.PI / 180, -args[3] * Math.PI / 180, true);
      ctx.closePath();
      const pattern = fillPattern;
      if (args[6] && fillShape()) ctx.fill(); else ctx.stroke();
      finishFill(pattern);
      break;
    }
    case 'poly': {
      const [points, filled] = args;
      if (!points.length) break;
      ctx.beginPath();
      const [px, py] = canvasPoint(points[0], points[1]);
      ctx.moveTo(px, py);
      for (let i = 2; i < points.length; i += 2) {
        const [nx, ny] = canvasPoint(points[i], points[i + 1]);
        ctx.lineTo(nx, ny);
      }
      if (filled) {
        ctx.closePath();
        const pattern = fillPattern;
        if (fillShape()) ctx.fill();
        finishFill(pattern);
      } else ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function sendKey(key) {
  if (!sharedKeys || !waitingForKey) return;
  const code = key.length === 1 ? key.charCodeAt(0) : key === 'Enter' ? 13 : key === 'Escape' ? 27 : key === 'Backspace' ? 8 : 0;
  if (!code) return;
  Atomics.store(sharedKeys, 0, code);
  Atomics.notify(sharedKeys, 0);
  waitingForKey = false;
  keyEntry.hidden = true;
  setStatus('PROGRAM RUNNING', 'running');
}

function finishRun() {
  running = false;
  waitingForKey = false;
  clearTimeout(runTimer);
  worker?.terminate();
  worker = null;
  sharedKeys = null;
  runButton.disabled = false;
  stopButton.disabled = true;
  keyEntry.hidden = true;
}

function stopRun(message = 'PROGRAM STOPPED') {
  if (!running) return;
  finishRun();
  setStatus(message, 'ready');
  appendConsole(message);
}

function handleWorkerMessage(event) {
  const data = event.data || {};
  if (data.type === 'draw') draw(data.method, data.args || []);
  if (data.type === 'stdout') appendConsole(data.text);
  if (data.type === 'compiler-log') appendConsole(data.text);
  if (data.type === 'stderr') appendConsole(data.text, 'error');
  if (data.type === 'clear-console') consoleOutput.textContent = '';
  if (data.type === 'status') setStatus(data.text, 'running');
  if (data.type === 'wait-key') {
    waitingForKey = true;
    keyEntry.hidden = false;
    keyInput.focus();
    setStatus('WAITING FOR KEY', 'waiting');
  }
  if (data.type === 'finished') {
    appendConsole(`Program finished (exit code ${data.exitCode}).`);
    finishRun();
    setStatus('PROGRAM FINISHED', 'ready');
  }
  if (data.type === 'error') {
    appendConsole(data.text, 'error');
    finishRun();
    setStatus('COMPILATION / RUNTIME ERROR', 'error');
  }
}

function startRun() {
  if (running) return;
  if (!window.crossOriginIsolated || typeof SharedArrayBuffer === 'undefined') {
    setStatus('BROWSER ISOLATION NOT ENABLED', 'error');
    appendConsole('SharedArrayBuffer is unavailable. Open the deployed Dosyan site over HTTPS; the required COOP/COEP headers must be active.', 'error');
    return;
  }
  saveSource();
  consoleOutput.textContent = '';
  overlay.hidden = true;
  draw('init', [640, 480]);
  sharedKeys = new Int32Array(new SharedArrayBuffer(8));
  worker = new Worker(new URL('./compiler.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = handleWorkerMessage;
  worker.onerror = error => {
    appendConsole(error.message || 'Worker failed.', 'error');
    finishRun();
    setStatus('WORKER ERROR', 'error');
  };
  running = true;
  waitingForKey = false;
  runButton.disabled = true;
  stopButton.disabled = false;
  setStatus('LOADING COMPILER…', 'running');
  appendConsole('Preparing the browser C compiler…');
  worker.postMessage({ type: 'run', source: editor.value, keyBuffer: sharedKeys.buffer });
  runTimer = setTimeout(() => {
    if (running && !waitingForKey) stopRun('EXECUTION TIME LIMIT REACHED');
  }, 30000);
}

function setTab(tab) {
  document.querySelectorAll('.mobile-tab').forEach(button => button.classList.toggle('active', button.dataset.tab === tab));
  $('.editor-panel').classList.toggle('mobile-hidden', tab !== 'code');
  $('.output-panel').classList.toggle('mobile-hidden', tab === 'code');
}

editor.value = localStorage.getItem(STORE_KEY) || examples.submarine;
updateEditorMeta();
editor.addEventListener('input', () => {
  updateEditorMeta();
  $('#save-state').textContent = 'UNSAVED';
  saveSource();
});
editor.addEventListener('scroll', () => { lineNumbers.scrollTop = editor.scrollTop; });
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
$('#send-key').addEventListener('click', () => {
  const value = keyInput.value;
  if (!value) return;
  sendKey(value);
  keyInput.value = '';
});
$('#enter-key').addEventListener('click', () => sendKey('Enter'));
keyInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') { event.preventDefault(); sendKey(keyInput.value || 'Enter'); keyInput.value = ''; }
});
document.addEventListener('keydown', event => {
  const typing = event.target === editor || event.target === keyInput || event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement;
  if (waitingForKey && event.target !== keyInput && !event.ctrlKey && !event.metaKey && event.key !== 'Tab') {
    event.preventDefault();
    sendKey(event.key);
  } else if (running && !waitingForKey && !typing && !event.ctrlKey && !event.metaKey && event.key !== 'Tab') {
    const code = event.key.length === 1 ? event.key.charCodeAt(0) : event.key === 'Enter' ? 13 : event.key === 'Escape' ? 27 : 0;
    if (code && sharedKeys) Atomics.store(sharedKeys, 0, code);
  }
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault();
    startRun();
  }
});
$('#mobile-code').addEventListener('click', () => setTab('code'));
$('#mobile-output').addEventListener('click', () => setTab('output'));

setTab('code');
window.addEventListener('beforeunload', () => worker?.terminate());
