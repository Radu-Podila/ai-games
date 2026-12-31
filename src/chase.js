import { tempo } from './difficulty.js';

// Urmărirea poliției: logica pură, fără grafică.

export const CHASE_SECONDS = 15;
const START_GAP = 14; // metri în spate când pornește sirena
const MAX_GAP = 17;
const WARNING_SECONDS = 2.5; // timp de reacție înainte să se apropie
const POLICE_SPEED = 7.4; // sub viteza cu cofeină, peste cea fără
const CRUSH_SIZE = 1.9;
const SURFACE_PACE = { noroi: 0.9 }; // și el merge puțin mai greu prin noroi

export class Chase {
  constructor(random) {
    this.random = random;
    this.active = false;
    this.gap = START_GAP;
    this.time = 0;
    this.nextAt = 130 + random() * 40;
    this.trail = [];
  }

  // Întoarce null, 'start', 'escaped', 'crushed' sau 'caught'.
  update(dt, chair, track) {
    const last = this.trail[this.trail.length - 1];
    if (!last || chair.z > last.z + 0.25) this.trail.push({ x: chair.x, z: chair.z });
    while (this.trail.length > 2 && this.trail[1].z < chair.z - 40) this.trail.shift();

    if (!this.active) {
      if (chair.z < this.nextAt) return null;
      this.active = true;
      this.time = 0;
      this.gap = START_GAP;
      return 'start';
    }

    this.time += dt;
    const pace = SURFACE_PACE[track.segmentAt(chair.z - this.gap).surface] ?? 1;
    const top = POLICE_SPEED * tempo(chair.z);
    const speed = this.time < WARNING_SECONDS ? Math.min(chair.vz, top) : top * pace;
    this.gap = Math.min(MAX_GAP, this.gap + (chair.vz - speed) * dt);

    if (this.gap <= 1 + chair.size * 0.35) return this.end(chair, chair.size > CRUSH_SIZE ? 'crushed' : 'caught');
    if (this.time >= CHASE_SECONDS) return this.end(chair, 'escaped');
    return null;
  }

  // Norul verde: poliția pornește imediat, dacă nu e deja pe urmele tale.
  smell(chair) {
    if (!this.active) this.nextAt = Math.min(this.nextAt, chair.z + 15);
  }

  end(chair, result) {
    this.active = false;
    this.nextAt = chair.z + 170 + this.random() * 120;
    return result;
  }

  // Polițistul merge exact pe urmele tale.
  position(chair, track) {
    const z = chair.z - this.gap;
    let x = track.centerX(z);
    let yaw = 0;
    for (let i = this.trail.length - 1; i > 0; i--) {
      const a = this.trail[i - 1];
      const b = this.trail[i];
      if (a.z > z) continue;
      const t = Math.min((z - a.z) / (b.z - a.z), 1);
      x = a.x + (b.x - a.x) * t;
      yaw = Math.atan2(b.x - a.x, b.z - a.z);
      break;
    }
    return { x, y: track.height(x, z), z, yaw };
  }
}
