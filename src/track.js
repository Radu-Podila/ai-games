import { createHazard, hazardChance } from './difficulty.js';

// Traseu infinit, generat din segmente cu suprafețe aleatorii.
// drag = frânare la rulare, grip = cât de repede dispare alunecarea laterală, push = forța picioarelor.
export const SURFACES = {
  parchet: { label: 'Parchet', drag: 0.75, grip: 200, push: 14 },
  gheata: { label: 'Gheață – aluneci!', drag: 0.45, grip: 7, push: 10 },
  covor: { label: 'Covor', drag: 0.85, grip: 200, push: 14 },
  iarba: { label: 'Iarbă – zdruncină', drag: 0.8, grip: 200, push: 14, rough: 0.018 },
  noroi: { label: 'Noroi – puțin mai greu', drag: 1, grip: 200, push: 14 },
  banda: { label: 'Bandă rapidă!', drag: 1.2, grip: 200, push: 14, belt: 8 },
  trambulina: { label: 'Trambulină!', drag: 0.2, grip: 200, push: 14, bounce: 4.5 },
};

const FEATURES = {
  parchet: ['plain', 'bumps', 'ramp', 'ramp', 'hill', 'tilt'],
  gheata: ['plain', 'bumps'],
  covor: ['plain', 'ramp', 'hill', 'tilt'],
  iarba: ['bumps', 'hill', 'tilt'],
  noroi: ['plain', 'bumps'],
  banda: ['plain', 'ramp', 'ramp'],
  trambulina: ['plain'],
};

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const COFFEE_SPACING = 12; // metri între cafele
const MUSHROOM_CHANCE = 0.52; // între două cafele la rând
const WHITE_CHANCE = 0.4; // restul sunt verzi
const PAIR_CHANCE = 0.5; // una verde și una albă, de o parte și de alta
const TRAPS = { banana: 0.16, cloud: 0.06 }; // șansa pe segment
const MUSHROOM_START = 35; // primii metri sunt liberi
const DROP = 0.5; // lungimea pe care coboară brusc capătul unei rampe

export class Track {
  // Fără `hazards` traseul nu are găuri și țepi (pentru teste).
  constructor(seed, { hazards = true } = {}) {
    this.hazards = hazards;
    this.random = mulberry32(seed);
    this.phase = [this.random() * 6.28, this.random() * 6.28];
    this.segments = [];
    this.coffeeZ = 9;
    this.coffeeSide = 0;
    this.coffeeLast = 0;
    this.add('parchet', 'plain', -10, 28, 4);
  }

  add(surface, feature, start, length, halfWidth) {
    const r = this.random;
    const segment = {
      index: this.segments.length, surface, feature, start, length, end: start + length, halfWidth,
      amount: r(), sign: r() < 0.5 ? -1 : 1, items: [],
    };
    // Șirul de cafele șerpuiește fără pauză pe tot traseul.
    const previousHalf = this.segments[segment.index - 1]?.halfWidth ?? halfWidth;
    const reach = Math.min(halfWidth, previousHalf) - 1.4;
    while (this.coffeeZ < segment.end) {
      const from = { z: this.coffeeLast, side: this.coffeeSide };
      this.coffeeSide = Math.max(-reach, Math.min(reach, this.coffeeSide + (r() * 2 - 1) * 2));
      segment.items.push({ type: 'coffee', z: this.coffeeZ, side: this.coffeeSide });
      // Ciupercile stau chiar în drum, la jumătate între cafele: trebuie ocolite.
      // Unde nu e ciupercă poate fi o gaură sau țepi, tot mai des cu distanța.
      const z = (from.z + this.coffeeZ) / 2;
      const line = (from.side + this.coffeeSide) / 2;
      if (from.z > MUSHROOM_START && r() < MUSHROOM_CHANCE) {
        const kind = r() < WHITE_CHANCE ? 'white' : 'green';
        // Pe drum lat pot sta două: alegi una sau treci printre ele.
        if (r() < PAIR_CHANCE && reach > 1.6) {
          const middle = Math.max(1.6 - reach, Math.min(reach - 1.6, line));
          segment.items.push(
            { type: 'mushroom', kind, z, side: middle - 1.65 },
            { type: 'mushroom', kind: kind === 'white' ? 'green' : 'white', z, side: middle + 1.65 },
          );
        } else {
          segment.items.push({ type: 'mushroom', kind, z, side: line + (r() * 2 - 1) * 1.1 });
        }
      } else if (r() < hazardChance(z) && this.hazards && !this.isJumpZone(z, segment)) {
        segment.items.push(createHazard(z, line, reach + 1.4, r));
      }
      this.coffeeLast = this.coffeeZ;
      this.coffeeZ += COFFEE_SPACING * (0.85 + r() * 0.3);
    }
    if (segment.index > 0) {
      const placed = segment.items.slice();
      // O cutie nu stă lângă o ciupercă, ca să rămână loc de trecere.
      const blocked = (z, side) => placed.some((c) => (c.type !== 'coffee'
        ? Math.abs(c.z - z) < 4
        : Math.abs(c.z - z) < 3 && Math.abs(c.side - side) < 1.8));
      const boxes = Math.floor(r() * 3);
      for (let k = 0; k < boxes; k++) {
        const z = start + 3 + ((length - 5) * (k + r() * 0.6)) / boxes;
        const side = (r() * 2 - 1) * (halfWidth - 0.8);
        if (!blocked(z, side)) segment.items.push({ type: 'box', z, side });
      }
      // Rar, o coajă de banană sau un nor verde, unde e loc liber.
      for (const [type, chance] of Object.entries(TRAPS)) {
        if (segment.index < 2 || surface === 'trambulina' || r() > chance) continue;
        for (let attempt = 0; attempt < 5; attempt++) {
          const z = start + 2 + r() * (length - 4);
          const side = (r() * 2 - 1) * (halfWidth - 1.2);
          if (blocked(z, side)) continue;
          segment.items.push({ type, z, side });
          break;
        }
      }
    }
    this.segments.push(segment);
    return segment;
  }

  // După rampe și trambuline scaunul zboară, deci acolo nu punem capcane.
  isJumpZone(z, segment) {
    return [...this.segments.slice(-2), segment].some((s) => (s.surface === 'trambulina' || s.feature === 'ramp')
      && z > s.start - 2 && z < (s.surface === 'trambulina' ? s.end : s.start) + 14);
  }

  // Gaura în care se află punctul, dacă există.
  holeAt(x, z) {
    const { index } = this.segmentAt(z);
    for (const segment of [this.segments[index], this.segments[index + 1]]) {
      for (const item of segment?.items ?? []) {
        if (item.type !== 'hole' || Math.abs(item.z - z) > item.radius) continue;
        // Abia când centrul scaunului trece de margine cade înăuntru.
        if (Math.hypot(this.centerX(item.z) + item.side - x, item.z - z) < item.radius * 0.8) return item;
      }
    }
    return null;
  }

  addRandom() {
    const r = this.random;
    const last = this.segments[this.segments.length - 1];
    const surfaces = Object.keys(SURFACES).filter((name) => name !== last.surface);
    const surface = surfaces[Math.floor(r() * surfaces.length)];
    const features = FEATURES[surface];
    const feature = features[Math.floor(r() * features.length)];
    const narrow = Math.min(last.end / 1200, 1); // traseul se îngustează treptat
    if (surface === 'trambulina') return this.add(surface, feature, last.end, 10, 4.8);
    return this.add(surface, feature, last.end, 14 + Math.floor(r() * 12), 4.5 - narrow * 1.5 - r());
  }

  segmentAt(z) {
    while (this.segments[this.segments.length - 1].end <= z) this.addRandom();
    let low = 0;
    let high = this.segments.length - 1;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (this.segments[mid].end <= z) low = mid + 1;
      else high = mid;
    }
    return this.segments[low];
  }

  centerX(z) {
    const ease = Math.min(Math.max(z / 40, 0), 1);
    const [a, b] = this.phase;
    return ease * ease * (9 * Math.sin(z / 36 + a) + 2.5 * Math.sin(z / 14 + b));
  }

  halfWidth(z) {
    const s = this.segmentAt(z);
    if (s.index === 0) return s.halfWidth;
    const t = Math.min((z - s.start) / 2, 1);
    const previous = this.segments[s.index - 1].halfWidth;
    return previous + (s.halfWidth - previous) * t;
  }

  height(x, z) {
    const s = this.segmentAt(z);
    const t = (z - s.start) / s.length;
    const window = Math.sin(Math.PI * Math.min(Math.max(t, 0), 1)) ** 2;
    let y = -0.07 * z;
    if (s.feature === 'bumps') {
      y += window * (0.12 + s.amount * 0.12) * Math.sin((z - s.start) * 1.6);
    } else if (s.feature === 'hill') {
      y += window * (0.7 + s.amount * 0.9);
    } else if (s.feature === 'tilt') {
      y += window * s.sign * (0.06 + s.amount * 0.08) * (x - this.centerX(z));
    } else if (s.feature === 'ramp') {
      const local = z - s.start - 2;
      const top = 0.8 + s.amount * 0.7;
      if (local > 0 && local <= 7) y += top * (local / 7) ** 2;
      else if (local > 7 && local < 7 + DROP) y += top * (1 - (local - 7) / DROP);
    }
    return y;
  }

  isOnTrack(x, z) {
    return z > -10 && Math.abs(x - this.centerX(z)) <= this.halfWidth(z);
  }
}
