import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Chase } from './chase.js';
import { LEVEL_LENGTH, levelAt, multiplierAt } from './difficulty.js';
import { Finger, MAX_STEER } from './controls.js';
import { Music } from './music.js';
import { createChair, drinkCoffee, eatMushroom, GIANT, hitSpikes, readControls, slipAngle, slipOnBanana, stepChair, STEP, tiredness } from './physics.js';
import { Police } from './police.js';
import { SEASONS, seasonAt } from './seasons.js';
import { Smoke } from './smoke.js';
import { mulberry32, SURFACES, Track } from './track.js';
import { Weather } from './weather.js';
import { World } from './world.js';

const $ = (id) => document.getElementById(id);
const ui = {
  distance: $('distance'), score: $('score'), points: $('points'), level: $('level'), next: $('next-fill'), surface: $('surface'), toast: $('toast'),
  over: $('over'), result: $('result'), best: $('best'), again: $('again'), status: $('status'),
  energy: $('energy-fill'),
  title: $('over-title'), mirror: $('mirror'), gap: $('gap'), flash: $('flash'),
  sound: $('sound'), stick: $('stick'), knob: $('knob'),
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
// Pe telefon fluiditatea contează mai mult decât rezoluția: fiecare cadru pierdut întârzie comanda.
const phone = matchMedia('(pointer: coarse)').matches;
let pixelRatio = Math.min(window.devicePixelRatio, phone ? 1.75 : 2);
renderer.setPixelRatio(pixelRatio);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0xffffff, 30, 125);
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 220);
camera.layers.enable(1);

const hemisphere = new THREE.HemisphereLight(0xffffff, 0xffffff, 2.3);
scene.add(hemisphere);
const sun = new THREE.DirectionalLight(0xfff1d6, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(phone ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);
const smoke = new Smoke(scene);
const weather = new Weather(scene, hemisphere, sun);

let baseFov = 60;
function resize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  // Pe ecran îngust câmpul vizual se lărgește, ca traseul să încapă.
  const wide = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(25)) / camera.aspect));
  baseFov = Math.min(Math.max(60, wide), 84);
  camera.fov = baseFov;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', resize);
resize();

// --- Comenzi ---
const KEYS = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'jump',
};
const held = new Set();
let jumpBuffer = 0;

window.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const restartKey = event.code === 'KeyR' || (state.over && ['Enter', 'Space'].includes(event.code));
  if (restartKey && !event.repeat) {
    event.preventDefault();
    if (!state.over || performance.now() - state.overAt > 400) start();
    return;
  }
  const action = KEYS[event.code];
  if (!action) return;
  event.preventDefault();
  if (!finger.active) finger.auto = false; // înapoi pe tastatură
  if (action === 'jump' && !event.repeat) jumpBuffer = 0.15;
  held.add(action);
});
window.addEventListener('keyup', (event) => held.delete(KEYS[event.code]));
window.addEventListener('blur', () => held.clear());
const finger = new Finger(renderer.domElement, () => { jumpBuffer = 0.15; });
const music = new Music();
function showMusic() {
  ui.sound.textContent = music.muted ? 'Sunet: oprit' : 'Sunet: pornit';
  ui.sound.setAttribute('aria-pressed', String(!music.muted));
}
function toggleMusic() {
  music.toggle();
  showMusic();
}
showMusic();
ui.sound.addEventListener('click', () => {
  toggleMusic();
  ui.sound.blur(); // Space rămâne pentru săritură
});
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyM' && !event.repeat && !event.ctrlKey && !event.metaKey) toggleMusic();
  else if (KEYS[event.code]) music.start();
});
renderer.domElement.addEventListener('pointerup', () => music.start());
ui.again.addEventListener('click', () => start());

// --- Starea jocului ---
const SLOW_SECONDS = 5; // cât ține norul verde
const state = {
  slow: 0, over: false, overAt: 0, bonus: 0, far: 0, points: 0, level: 1 };
let track;
let world;
let chair;
let model;
let police;
let chase;
let firstSeason = 0;
let season = 0;
let smelled = false; // poliția a pornit din cauza norului
let pace = 1; // viteza timpului: 0.5 în norul verde
let parts;
let time = 0;
let accumulator = 0;
let pushing = false;
const previousPose = { x: 0, y: 0, z: 0, yaw: 0 };
const view = { x: 0, y: 0, z: 0, yaw: 0 }; // poziția desenată, între doi pași de fizică
let cameraYaw = 0;
let exhale = 1.5; // secunde până la următorul nor mare de fum
let cough = 0;
let warned = false;
let size = 1; // mărimea afișată, crește lin spre chair.size
const normal = new THREE.Vector3(0, 1, 0);

function readBest() {
  try { return Number(localStorage.getItem('chair-best')) || 0; } catch { return 0; }
}

function toast(text) {
  const label = document.createElement('span');
  label.textContent = text;
  ui.toast.replaceChildren(label);
  ui.toast.classList.remove('show');
  void ui.toast.offsetWidth; // repornește animația
  ui.toast.classList.add('show');
}

function copyPose(to, from) {
  to.x = from.x;
  to.y = from.y;
  to.z = from.z;
  to.yaw = from.yaw;
}

// Interpolează între pași, ca mișcarea să fie lină la orice frecvență a ecranului.
function updateView() {
  const t = accumulator / STEP;
  for (const key of ['x', 'y', 'z', 'yaw']) view[key] = previousPose[key] + (chair[key] - previousPose[key]) * t;
}

function start() {
  world?.dispose();
  const wanted = Number(new URLSearchParams(location.search).get('seed'));
  const seed = wanted || Math.floor(Math.random() * 2 ** 31);
  track = new Track(seed);
  firstSeason = seed % SEASONS.length; // fiecare tură începe în alt anotimp
  season = firstSeason;
  music.song = season;
  world = new World(scene, track, seed, firstSeason);
  chair = createChair(track);
  smelled = false;
  pace = 1;
  chase = new Chase(mulberry32(seed ^ 0x2f6e2b1));
  police.reset();
  music.siren(0);
  copyPose(previousPose, chair);
  copyPose(view, chair);
  finger.cancel();
  Object.assign(state, { over: false, intro: true, bonus: 0, far: 0, points: 0, level: 1, slow: 0 });
  held.clear();
  jumpBuffer = 0;
  accumulator = 0;
  cameraYaw = 0;
  warned = false;
  size = 1;
  smoke.clear();
  normal.set(0, 1, 0);
  ui.over.hidden = true;
  camera.position.set(0, chair.y + 3, -6);
}

const totalScore = () => Math.floor(state.points) + state.bonus;
const times = () => multiplierAt(state.far); // de câte ori se înmulțesc punctele acum

function finish(title = 'Ai căzut de pe scaun!') {
  ui.title.textContent = title;
  music.siren(0);
  state.over = true;
  state.overAt = performance.now();
  const score = totalScore();
  const best = Math.max(readBest(), score);
  try { localStorage.setItem('chair-best', best); } catch { /* fără salvare */ }
  ui.result.textContent = `${score} puncte`;
  ui.best.textContent = score === best ? 'Record nou!' : `Record: ${best}`;
  ui.over.hidden = false;
}

function handleEvent(event) {
  if (event === 'hole') {
    toast('Gaură!');
    music.say(music.hasVoice('gaura') ? 'gaura' : 'copaci', true);
  }
  if (event.trick) {
    const points = event.trick * 25 * times();
    state.bonus += points;
    toast(`Rotație ${event.trick * 360}°  +${points}`);
  }
}

function simulate(dt) {
  accumulator += dt;
  jumpBuffer = Math.max(0, jumpBuffer - dt);
  while (accumulator >= STEP) {
    accumulator -= STEP;
    const input = readControls(held, chair, jumpBuffer > 0, finger);
    pushing = input.push > 0;
    copyPose(previousPose, chair);
    const events = stepChair(chair, track, input);
    if (events.includes('jump')) jumpBuffer = 0;
    events.forEach(handleEvent);
  }
  if (chair.z > state.far) {
    state.points += (chair.z - state.far) * times();
    state.far = chair.z;
  }

  for (const hit of world.update(chair, time, dt)) {
    if (hit === 'coffee') {
      state.bonus += 10 * times();
      drinkCoffee(chair);
      chair.vx += Math.sin(chair.yaw) * 2;
      chair.vz += Math.cos(chair.yaw) * 2;
      ui.energy.parentElement.classList.remove('sip');
      void ui.energy.offsetWidth;
      ui.energy.parentElement.classList.add('sip');
    } else if (hit === 'mushroom') {
      music.say('ciuperca');
      eatMushroom(chair);
      state.bonus += 15 * times();
      toast(`Ciupercă albă! Crești! +${15 * times()}`);
    } else if (hit === 'green mushroom') {
      music.say('ciuperca');
      const shrank = chair.size > 1;
      eatMushroom(chair, 'green');
      state.bonus += 15 * times();
      toast(`Ciupercă verde! ${shrank ? 'Ești iar normal' : 'Ești deja normal'}! +${15 * times()}`);
    } else if (hit === 'banana') {
      slipOnBanana(chair);
      toast('Banană! Te învârți!');
    } else if (hit === 'cloud') {
      state.slow = SLOW_SECONDS;
      state.bonus += 20 * times();
      smelled = !chase.active;
      chase.smell(chair);
      toast(`Fum dubios… totul e leneș +${20 * times()}`);
    } else if (hit === 'spikes') {
      hitSpikes(chair);
      toast('Țepi! Au!');
      music.say(music.hasVoice('tepi') ? 'tepi' : 'cutie', true);
    } else if (chair.size > GIANT) {
      state.bonus += 5 * times();
      toast(`Zdrobit! +${5 * times()}`);
    } else {
      chair.vx *= 0.55;
      chair.vz *= 0.55;
      toast('Au!');
      music.say('cutie');
    }
  }
  if (chair.energy < 0.25 && !warned) {
    warned = true;
    music.say('cafea');
    toast('Tuse, tuse… vreau cafea!');
  } else if (chair.energy > 0.5) {
    warned = false;
  }
  const current = seasonAt(chair.z, firstSeason).index;
  if (current !== season) {
    season = current;
    music.song = season;
    if (!chase.active) toast(`${SEASONS[season].name}!`);
  }
  const level = levelAt(state.far);
  if (level > state.level) {
    state.level = level;
    toast(`Nivelul ${level}! Puncte ×${times()}`);
  }
  updateChase(dt);
  if (chair.fallen && !state.over) finish(chair.trapped ? 'Ai căzut în gaură!' : undefined);
}

function updateChase(dt) {
  let result = chase.update(dt, chair, track);
  if (chase.active && world.slipPolice(chase.position(chair, track))) result = chase.end(chair, 'slipped');
  if (result === 'start') {
    music.say(smelled ? 'miros' : 'politie', true);
    const shout = smelled ? 'Poliția! Miroase ciudat aici!' : 'Poliția! Trage scaunul pe dreapta!';
    smelled = false;
    toast(shout);
  } else if (result) {
    police.leave(result, chair);
    music.say({ escaped: 'scapat', slipped: 'banana', crushed: 'copaci', caught: 'arestat' }[result], true);
    if (result === 'escaped') {
      state.bonus += 50 * times();
      toast(`Ai scăpat de poliție! +${50 * times()}`);
    } else if (result === 'slipped') {
      state.bonus += 75 * times();
      toast(`Polițistul a călcat pe banană! +${75 * times()}`);
    } else if (result === 'crushed') {
      state.bonus += 40 * times();
      toast(`L-ai trimis în copaci! +${40 * times()}`);
    } else {
      finish('Ești arestat!');
    }
  }
  music.siren(chase.active ? 0.03 + 0.09 * Math.max(0, 1 - chase.gap / 17) : 0);
}

const upright = new THREE.Vector3(0, 1, 0);
const targetNormal = new THREE.Vector3();
const yawRotation = new THREE.Quaternion();
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

function animateModel(dt) {
  const speed = Math.hypot(chair.vx, chair.vz);
  size += (chair.size - size) * damp(5, dt);
  model.scale.setScalar(size);
  // Camera se depărtează când e uriaș, deci și ceața.
  const away = Math.max(1, size ** 0.75);
  scene.fog.near = 30 * away;
  scene.fog.far = 125 * Math.min(away, 1.6);
  if (chair.grounded) {
    const e = 0.3;
    targetNormal.set(
      track.height(view.x - e, view.z) - track.height(view.x + e, view.z), 2 * e,
      track.height(view.x, view.z - e) - track.height(view.x, view.z + e),
    ).normalize();
  } else {
    targetNormal.copy(upright);
  }
  normal.lerp(targetNormal, damp(12, dt)).normalize();
  model.quaternion.setFromUnitVectors(upright, normal);
  model.quaternion.multiply(yawRotation.setFromAxisAngle(upright, view.yaw + slipAngle(chair)));

  const rough = chair.grounded ? SURFACES[chair.surface].rough ?? 0 : 0;
  model.position.set(view.x, view.y + Math.abs(Math.sin(time * 40)) * rough * Math.min(speed / 4, 1), view.z);

  // Rotilele se orientează după direcția de mers și se învârt.
  const direction = Math.atan2(chair.vx, chair.vz) - view.yaw;
  for (const wheel of parts.wheels) {
    if (speed > 0.3) wheel.rotation.y = direction;
    if (chair.grounded) wheel.rotation.x += (speed / 0.05) * dt * 0.25;
  }

  const kick = pushing && !state.over && !state.intro && chair.grounded ? Math.sin(time * 11) : 0;
  const ease = damp(30, dt);
  const airborne = !chair.grounded && chair.airTime > 0.12;
  parts.ShinL.rotation.x += ((airborne ? -0.9 : kick * 0.85) - parts.ShinL.rotation.x) * ease;
  parts.ShinR.rotation.x += ((airborne ? -0.5 : -kick * 0.85) - parts.ShinR.rotation.x) * ease;
  const arms = airborne ? -2 + Math.sin(time * 16) * 0.35 : 0;
  parts.ArmL.rotation.x += (arms - parts.ArmL.rotation.x) * ease;
  parts.ArmR.rotation.x += (arms - parts.ArmR.rotation.x) * ease;
  parts.Upper.rotation.y += (-chair.spin * 0.12 - parts.Upper.rotation.y) * ease;
  parts.Upper.rotation.z += (-chair.spin * 0.08 - parts.Upper.rotation.z) * ease;
  // Se apleacă în față când împinge, cu un impuls la fiecare picior.
  parts.Upper.rotation.x += ((kick ? 0.07 + Math.abs(kick) * 0.06 : 0) - parts.Upper.rotation.x) * ease;
  parts.Head.rotation.y += (chair.spin * 0.2 - parts.Head.rotation.y) * ease;
}

const smokeOrigin = new THREE.Vector3();

function animateSmoke(dt) {
  const tired = tiredness(chair);
  model.updateMatrixWorld(true);
  parts.SmokeTip.getWorldPosition(smokeOrigin);
  smoke.update(dt, 20 + tired * 22, smokeOrigin, chair.vx, chair.vz, camera, size);

  // Din când în când scoate un nor mare; obosit, mai des și cu tuse.
  exhale -= dt;
  if (exhale <= 0) {
    exhale = 2.6 - tired * 1.2;
    cough = 0.6;
    for (let i = 0; i < 9; i++) smoke.emit(smokeOrigin, chair.vx, chair.vz, 0.7 * size);
  }
  cough = Math.max(0, cough - dt);
  const shake = cough > 0 ? Math.sin(cough * 38) * 0.12 * tired : 0;
  parts.Head.rotation.x += (tired * 0.3 + shake - parts.Head.rotation.x) * damp(14, dt);
}

const eye = new THREE.Vector3();
const target = new THREE.Vector3();

function moveCamera(dt) {
  if (state.intro) {
    // Până la prima comandă, camera arată personajul din față.
    const angle = view.yaw + 0.35 + Math.sin(time * 0.6) * 0.45;
    camera.position.set(view.x + Math.sin(angle) * 2.4, view.y + 1.45, view.z + Math.cos(angle) * 2.4);
    camera.lookAt(target.set(view.x, view.y + 0.85, view.z));
    sun.target.position.set(view.x, view.y, view.z);
    sun.position.set(view.x + 10, view.y + 24, view.z + 8);
    return;
  }
  // În aer camera păstrează direcția, ca să se vadă rotațiile.
  // La viteză mică îl urmează mereu, altfel comenzile par inversate.
  const slow = Math.hypot(chair.vx, chair.vz) < 5;
  if (chair.grounded || slow) {
    const difference = Math.atan2(Math.sin(view.yaw - cameraYaw), Math.cos(view.yaw - cameraYaw));
    cameraYaw += difference * damp(slow ? 7 : 8, dt);
  }
  const fx = Math.sin(cameraYaw);
  const fz = Math.cos(cameraYaw);
  const offTrack = view.y < track.height(view.x, view.z) - 1;
  if (!offTrack) {
    const back = (chase.active ? 6.4 : 5.2) * size ** 0.75; // se depărtează pe măsură ce crește
    eye.set(view.x - fx * back, view.y + 2.9 * size ** 0.75, view.z - fz * back);
    camera.position.lerp(eye, damp(10, dt));
    // Câmpul vizual se deschide cu viteza, ca să simți accelerația.
    const rush = Math.min(Math.max((Math.hypot(chair.vx, chair.vz) - 5) / 9, 0), 1);
    camera.fov += (Math.min(baseFov + rush * 11, 92) - camera.fov) * damp(4, dt);
    camera.updateProjectionMatrix();
  }
  target.set(view.x + (offTrack ? 0 : fx * 2.5), view.y + 0.9 * size, view.z + (offTrack ? 0 : fz * 2.5));
  camera.lookAt(target);
  sun.target.position.set(view.x, view.y, view.z);
  sun.position.set(view.x + 10, view.y + 24, view.z - 8);
}

// Punctajul plutește deasupra capului și crește cu fiecare nivel.
const overHead = new THREE.Vector3();
let shownBonus = 0;

function updateScore() {
  ui.score.hidden = state.intro || state.over;
  if (state.bonus > shownBonus) {
    ui.points.classList.remove('pop');
    void ui.points.offsetWidth;
    ui.points.classList.add('pop');
  }
  shownBonus = state.bonus;
  if (ui.score.hidden) return;
  camera.updateMatrixWorld();
  overHead.set(0, 1.6 * size, 0).applyQuaternion(model.quaternion).add(model.position).project(camera);
  // Nu urcă peste mesaje, oricât de uriaș e scaunul.
  const narrow = innerWidth <= 720;
  const top = narrow && !ui.mirror.hidden ? 400 : innerHeight * 0.38;
  const x = Math.min(Math.max((overHead.x + 1) / 2, 0.15), 0.85) * innerWidth;
  const y = Math.min(Math.max(((1 - overHead.y) / 2) * innerHeight, top), innerHeight - 20);
  ui.score.style.transform = `translate(${x}px, ${y}px)`;
  ui.points.style.fontSize = `${(narrow ? 14 : 18) + Math.min(state.level - 1, 6) * (narrow ? 0.5 : 1)}px`;
  ui.points.textContent = totalScore();
}

function updateHud() {
  const slipped = !chase.active && Boolean(police.leaving?.slipped); // îl mai vezi cum cade
  const chased = (chase.active || slipped) && !state.over;
  document.body.classList.toggle('chased', chased);
  ui.mirror.hidden = !chased;
  ui.flash.hidden = !chased;
  if (chased) {
    ui.gap.textContent = slipped ? 'A alunecat!' : `Poliția: ${Math.max(1, Math.round(chase.gap))} m`;
    ui.mirror.classList.toggle('close', !slipped && chase.gap < 6);
  }
  ui.stick.hidden = !finger.active || state.over;
  if (finger.active) ui.knob.style.transform = `translateX(${(-finger.steer / MAX_STEER) * 60}px)`;
  ui.distance.textContent = `${Math.floor(state.far)} m`;
  ui.level.textContent = `Nivelul ${state.level} · puncte ×${times()}`;
  ui.next.style.transform = `scaleX(${(state.far % LEVEL_LENGTH) / LEVEL_LENGTH})`;
  const snowy = chair.surface === 'iarba' && SEASONS[season].name === 'Iarna';
  ui.surface.textContent = snowy ? 'Zăpadă – zdruncină' : SURFACES[chair.surface].label;
  ui.energy.style.transform = `scaleX(${chair.energy})`;
  const slow = state.slow > 0 && !state.over;
  music.slow = slow;
  renderer.domElement.style.filter = slow ? 'sepia(0.45) hue-rotate(45deg) saturate(1.5)' : '';
  ui.energy.classList.toggle('low', chair.energy < 0.25);
}

// Dacă telefonul nu ține pasul, scade rezoluția treptat până merge fluid.
let slowTime = 0;
let slowFrames = 0;
function keepSmooth(seconds) {
  if (!phone || pixelRatio <= 1 || seconds > 0.25) return; // pauză, nu cadru lent
  slowTime += seconds;
  slowFrames++;
  if (slowTime < 1) return;
  if (slowFrames / slowTime < 50) {
    pixelRatio = Math.max(1, pixelRatio - 0.25);
    renderer.setPixelRatio(pixelRatio);
  }
  slowTime = slowFrames = 0;
}

let previous = performance.now();
function frame(now) {
  keepSmooth((now - previous) / 1000);
  const real = Math.min(Math.max((now - previous) / 1000, 0), 0.05);
  previous = now;
  if (!state.over) state.slow = Math.max(0, state.slow - real);
  pace += ((state.slow > 0 && !state.over ? 0.5 : 1) - pace) * damp(6, real);
  const dt = real * pace; // în norul verde tot jocul merge cu încetinitorul
  time += dt;
  if (state.intro) {
    world.update(chair, time, dt);
    if (held.size > 0 || jumpBuffer > 0 || finger.active) state.intro = false;
  } else if (!state.over) {
    simulate(dt);
  }
  updateView();
  animateModel(dt);
  moveCamera(dt);
  animateSmoke(dt);
  weather.update(dt, time, view.z, firstSeason, camera);
  police.update(dt, time, chase, chair, track);
  updateHud();
  updateScore();
  renderer.render(scene, camera);
  if (!ui.mirror.hidden) police.renderMirror(renderer, scene, view, size, ui.mirror.getBoundingClientRect());
}

const loader = new GLTFLoader();
const load = (name) => loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`);
Promise.all([load('chair-hippie'), load('chair-police')]).then(
  ([man, officer]) => {
    model = man.scene;
    police = new Police(scene, officer.scene);
    model.traverse((object) => { if (object.isMesh) object.castShadow = true; });
    parts = Object.fromEntries(['Upper', 'Head', 'ArmL', 'ArmR', 'ShinL', 'ShinR', 'SmokeTip'].map((name) => [name, model.getObjectByName(name)]));
    parts.wheels = [0, 1, 2, 3, 4].map((i) => model.getObjectByName(`Wheel${i}`));
    parts.wheels.forEach((wheel) => { wheel.rotation.order = 'YXZ'; });
    scene.add(model);
    start();
    ui.status.hidden = true;
    renderer.setAnimationLoop(frame);
    if (import.meta.env.DEV) window.__game = { get chair() { return chair; }, get track() { return track; }, get chase() { return chase; }, get police() { return police; }, get world() { return world; }, held, state, renderer, music, finger, view };
  },
  (error) => {
    console.error(error);
    ui.status.textContent = 'Modelul nu a putut fi încărcat. Reîncarcă pagina.';
  },
);
