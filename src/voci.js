import { LINES } from './lines.js';
import { polish } from './voicefx.js';

const RATE = 24000;
const MAX_SECONDS = 6;
const message = document.getElementById('message');
const list = document.getElementById('lines');
let manifest = {};
let recording = null; // { line, recorder, timer }
let player = null;
let speakers;

function element(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

// Taie liniștea de la capete și aduce toate clipurile la același volum.
export function clean(samples, rate) {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  if (peak < 0.005) return null;
  const loud = peak * 0.06;
  let from = 0;
  let to = samples.length - 1;
  while (Math.abs(samples[from]) < loud) from++;
  while (Math.abs(samples[to]) < loud) to--;
  from = Math.max(0, from - Math.round(rate * 0.04));
  to = Math.min(samples.length, to + Math.round(rate * 0.12));
  return samples.slice(from, to).map((v) => v * (0.9 / peak));
}

export function wav(samples, rate) {
  const view = new DataView(new ArrayBuffer(44 + samples.length * 2));
  const text = (at, value) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, v)) * 32767, true));
  return view.buffer;
}

async function call(method, query = '', body = undefined) {
  const response = await fetch(`/__voci${query}`, { method, body, headers: { 'x-voci': '1' } });
  if (!response.headers.get('content-type')?.includes('json')) throw new Error('Pagina merge doar cu „npm run dev”.');
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

async function save(line, blob) {
  const offline = new OfflineAudioContext(1, 1, RATE);
  let audio;
  try {
    audio = await offline.decodeAudioData(await blob.arrayBuffer());
  } catch {
    throw new Error('Nu pot citi fișierul ăsta ca sunet.');
  }
  const mono = new Float32Array(Math.min(audio.length, RATE * MAX_SECONDS * 2));
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const channel = audio.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += channel[i] / audio.numberOfChannels;
  }
  const samples = clean(mono, RATE);
  if (!samples) throw new Error('Nu se aude nimic. Verifică microfonul și încearcă din nou.');
  manifest = await call('POST', `?line=${line.id}`, new Blob([wav(samples, RATE)]));
}

// Rulează o acțiune și arată rezultatul sus în pagină.
async function attempt(action, done) {
  message.textContent = '';
  try {
    await action();
    message.textContent = done;
  } catch (error) {
    message.textContent = error.name === 'NotAllowedError' || error.name === 'NotFoundError'
      ? 'Nu am acces la microfon. Permite-l în browser sau deschide pagina în Chrome.'
      : error.message;
  }
  render();
}

// Se aude exact ca în joc, cu efecte cu tot.
async function listen(line, name) {
  speakers ??= new AudioContext();
  await speakers.resume();
  const data = await (await fetch(`/voices/${name}`)).arrayBuffer();
  const clip = await polish(await speakers.decodeAudioData(data), line.id);
  player?.stop();
  player = speakers.createBufferSource();
  player.buffer = clip;
  player.connect(speakers.destination);
  player.start();
}

async function record(line) {
  if (recording) {
    if (recording.line === line) recording.recorder?.stop();
    return;
  }
  recording = { line };
  player?.stop();
  await attempt(async () => {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const parts = [];
      recorder.ondataavailable = (event) => parts.push(event.data);
      const stopped = new Promise((resolve) => { recorder.onstop = resolve; });
      recorder.start();
      recording.recorder = recorder;
      const timer = setTimeout(() => recorder.state === 'recording' && recorder.stop(), MAX_SECONDS * 1000);
      render();
      await stopped;
      clearTimeout(timer);
      await save(line, new Blob(parts, { type: recorder.mimeType }));
    } finally {
      stream?.getTracks().forEach((track) => track.stop());
      recording = null;
    }
  }, `Salvat: ${line.when}.`);
}

function render() {
  list.replaceChildren(...LINES.map((line) => {
    const section = element('section');
    const actions = element('div', '', 'actions');
    const on = recording?.line === line && Boolean(recording.recorder);
    const button = element('button', on ? 'Stop' : 'Înregistrează', on ? 'record on' : 'record');
    button.disabled = Boolean(recording) && !on;
    button.setAttribute('aria-label', `${button.textContent}: ${line.when}`);
    button.onclick = () => record(line);
    const file = element('label', 'Pune un fișier', 'file');
    const input = element('input');
    input.type = 'file';
    input.accept = 'audio/*';
    input.disabled = Boolean(recording);
    input.onchange = () => input.files[0] && attempt(() => save(line, input.files[0]), `Salvat: ${line.when}.`);
    file.append(input);
    actions.append(button, file);
    section.append(element('h2', line.when), element('p', `„${line.example}”`), actions);
    (manifest[line.id] ?? []).forEach((name, i) => {
      const take = element('div', '', 'take');
      const play = element('button', 'Ascultă');
      play.onclick = () => attempt(() => listen(line, name), '');
      const remove = element('button', 'Șterge');
      remove.onclick = () => attempt(async () => { manifest = await call('DELETE', `?line=${line.id}&file=${encodeURIComponent(name)}`); }, 'Șters.');
      take.append(element('span', `Varianta ${i + 1}`), play, remove);
      section.append(take);
    });
    return section;
  }));
}

attempt(async () => { manifest = await call('GET'); }, '');
