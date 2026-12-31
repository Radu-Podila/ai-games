import { tempo } from './difficulty.js';
import { SURFACES } from './track.js';

export const STEP = 1 / 120;
const GRAVITY = 9.8;
const TAU = Math.PI * 2;
// Cofeina se consumă mai ales pe distanță: trebuie prinse cam două cafele din trei.
const ENERGY_METRES = 70;
const ENERGY_SECONDS = 60;
const COFFEE_ENERGY = 0.3;

// 0 = odihnit, 1 = epuizat; viteza scade treptat de la 80% energie în jos.
export const tiredness = (chair) => Math.min(1, Math.max(0, (0.8 - chair.energy) / 0.8));

export function drinkCoffee(chair) {
  chair.energy = Math.min(1, chair.energy + COFFEE_ENERGY);
}

const GROWTH = 0.36; // cât crește la fiecare ciupercă verde, fără limită
const JUMP_SPEED = 5.7; // cam 1,6 m înălțime
const INVERTED_SECONDS = 7;

// Cea verde îl crește și îi inversează comenzile, cea albă îl aduce la mărimea normală.
export function eatMushroom(chair, kind = 'green') {
  if (kind === 'white') {
    chair.size = 1;
    return;
  }
  chair.size += GROWTH;
  chair.inverted = INVERTED_SECONDS;
}

export const GIANT = 1.9; // de la mărimea asta zdrobește cutii și nu mai încape în găuri

// Țepii îl încetinesc și îi varsă cafeaua.
export function hitSpikes(chair) {
  chair.energy = Math.max(0, chair.energy - 0.35);
  chair.vx *= 0.35;
  chair.vz *= 0.35;
}

export const SLIP_SECONDS = 0.75;

// Coaja de banană: se învârte o dată complet, abia mai poate vira, dar merge înainte.
export function slipOnBanana(chair) {
  chair.slip = SLIP_SECONDS;
}

// Cât s-a învârtit pe banană, în radiani; doar desenul se rotește, direcția rămâne.
export function slipAngle(chair) {
  const t = 1 - chair.slip / SLIP_SECONDS;
  return chair.slip > 0 ? TAU * t * t * (3 - 2 * t) : 0;
}

// Transformă tastele apăsate în comenzi, ținând cont de ciuperci.
// Cu degetul (`finger.auto`) accelerează singur și se inversează doar virajul.
export function readControls(held, chair, jump, finger = null) {
  const flip = chair.inverted > 0;
  if (finger?.auto) return { push: 1, turn: flip ? -finger.steer : finger.steer, brake: false, jump };
  const up = held.has(flip ? 'down' : 'up');
  const down = held.has(flip ? 'up' : 'down');
  const turn = (held.has('left') ? 1 : 0) - (held.has('right') ? 1 : 0);
  const slow = Math.hypot(chair.vx, chair.vz) < 1.5;
  return { push: (up ? 1 : 0) - (down && slow ? 1 : 0), turn: flip ? -turn : turn, brake: down, jump };
}

export function createChair(track) {
  return {
    x: 0, y: track.height(0, 0), z: 0,
    vx: 0, vy: 0, vz: 0,
    yaw: 0, spin: 0,
    grounded: true, airTime: 0, airSpin: 0,
    fallen: false, surface: 'parchet', time: 0, energy: 1, size: 1, inverted: 0, slip: 0, trapped: false,
  };
}

// input: { push: -1..1, turn: -1..1 (stânga = +1), brake, jump }
// Întoarce evenimentele pasului: 'jump', 'land', 'bounce', { trick: rotații }.
export function stepChair(chair, track, input, dt = STEP) {
  const c = chair;
  const events = [];
  c.time += dt;
  c.energy = Math.max(0, c.energy - dt / ENERGY_SECONDS - (Math.hypot(c.vx, c.vz) * dt) / ENERGY_METRES);
  c.inverted = Math.max(0, c.inverted - dt);
  c.slip = Math.max(0, c.slip - dt);
  const tired = tiredness(c);

  // Cu cât merge mai încet, cu atât virează mai fin; rotațiile rapide în aer cer viteză.
  const pace = Math.hypot(c.vx, c.vz);
  const turnRate = c.grounded
    ? 1.6 + 1.2 * Math.min(pace / 8, 1)
    : 1.3 + 5.2 * Math.min(Math.max((pace - 3) / 4, 0), 1);
  // Pe roți comanda se aplică pe loc, fără inerție; doar în aer rotația se leagă puțin.
  const wantedSpin = input.turn * turnRate * (c.slip > 0 ? 0.35 : 1);
  c.spin = c.grounded ? wantedSpin : c.spin + (wantedSpin - c.spin) * Math.min(1, 40 * dt);
  c.yaw += c.spin * dt;

  if (c.grounded && !c.trapped && c.size <= GIANT && track.holeAt(c.x, c.z)) {
    c.trapped = true;
    c.grounded = false;
    c.airTime = c.airSpin = 0;
    c.vx *= 0.15;
    c.vz *= 0.15;
    events.push('hole');
  }

  const segment = track.segmentAt(c.z);
  const surface = SURFACES[segment.surface];

  if (c.grounded) {
    c.surface = segment.surface;
    const e = 0.08;
    const clamp = (v) => Math.max(-0.7, Math.min(0.7, v));
    const gx = clamp((track.height(c.x + e, c.z) - track.height(c.x - e, c.z)) / (2 * e));
    const gz = clamp((track.height(c.x, c.z + e) - track.height(c.x, c.z - e)) / (2 * e));
    const fx = Math.sin(c.yaw);
    const fz = Math.cos(c.yaw);

    // Odihnit, pleacă de pe loc cu un impuls puternic, care se stinge până la 7 m/s.
    const launch = 1 + 2 * (1 - tired) * Math.max(0, 1 - pace / 7);
    const push = input.push * surface.push * (input.push < 0 ? 0.5 : launch) * tempo(c.z);
    c.vx += (fx * push - GRAVITY * gx) * dt;
    c.vz += (fz * push - GRAVITY * gz + (surface.belt ?? 0)) * dt;

    // Alunecarea laterală se stinge după aderența suprafeței.
    const side = c.vx * fz - c.vz * fx;
    // La viteză mică merge exact încotro e întors, chiar și pe gheață.
    const slowGrip = 6 * Math.max(0, 1 - pace / 5);
    const grip = side * (1 - Math.exp(-(surface.grip + slowGrip) * dt));
    const before = Math.hypot(c.vx, c.vz);
    c.vx -= fz * grip;
    c.vz += fx * grip;
    // În viraj viteza se întoarce odată cu scaunul, nu se pierde.
    const after = Math.hypot(c.vx, c.vz);
    if (after > 0.01 && c.vx * fx + c.vz * fz > 0 && !input.brake) {
      const carry = 1 + (before / after - 1) * 0.85;
      c.vx *= carry;
      c.vz *= carry;
    }

    const speed = Math.hypot(c.vx, c.vz);
    const drag = surface.drag + 0.02 * speed + tired * 4.2 + (input.brake ? 0.6 + Math.min(surface.grip, 12) * 0.5 : 0);
    const keep = Math.exp(-drag * dt);
    c.vx *= keep;
    c.vz *= keep;
    c.vy = c.vx * gx + c.vz * gz;

    if (input.jump) {
      c.vy = Math.max(c.vy, 0) + JUMP_SPEED;
      c.grounded = false;
      events.push('jump');
    } else if (surface.bounce) {
      c.vy = surface.bounce;
      c.grounded = false;
      events.push('bounce');
    }
    if (!c.grounded) {
      c.airTime = 0;
      c.airSpin = 0;
    }
  }

  if (!c.grounded) {
    // Puțin control în aer, ca săriturile să poată fi corectate.
    const airPush = c.trapped ? 0 : input.push * 5 * (1 - 0.7 * tired);
    c.vx += Math.sin(c.yaw) * airPush * dt;
    c.vz += Math.cos(c.yaw) * airPush * dt;
    const keep = Math.exp(-0.35 * dt);
    c.vx *= keep;
    c.vz *= keep;
  }

  const wasGrounded = c.grounded;
  c.vy -= GRAVITY * dt;
  c.x += c.vx * dt;
  c.y += c.vy * dt;
  c.z += c.vz * dt;

  const onTrack = !c.trapped && track.isOnTrack(c.x, c.z);
  const ground = track.height(c.x, c.z);

  if (onTrack && c.y <= ground && c.y > ground - 1) {
    c.y = ground;
    if (!wasGrounded) {
      c.grounded = true;
      events.push('land');
      const turns = Math.floor((Math.abs(c.airSpin) + 0.6) / TAU);
      if (turns > 0) events.push({ trick: turns });
    }
  } else if (onTrack && wasGrounded && c.y - ground < 0.03) {
    c.y = ground; // rămâne lipit de denivelările mici
  } else {
    if (wasGrounded) {
      c.airTime = 0;
      c.airSpin = 0;
    }
    c.grounded = false;
    c.airTime += dt;
    c.airSpin += c.spin * dt;
  }

  if (c.y < ground - (c.trapped ? 5 : 14)) c.fallen = true;
  return events;
}
