// Cât de greu e jocul la o distanță dată. Totul pornește de aici.
export const LEVEL_LENGTH = 500; // metri

// Pericolul se dublează la fiecare nivel: 1, 2, 4, 8...
export const danger = (z) => 2 ** (Math.max(z, 0) / LEVEL_LENGTH);
export const levelAt = (z) => Math.floor(Math.max(z, 0) / LEVEL_LENGTH) + 1;
// Punctele se dublează și ele, dar în trepte.
export const multiplierAt = (z) => 2 ** (levelAt(z) - 1);

const HAZARD_START = 70; // primii metri sunt fără găuri și țepi
// Șansa unei capcane în fiecare loc liber dintre două cafele.
export const hazardChance = (z) => (z < HAZARD_START ? 0 : Math.min(0.92, 0.16 * danger(z)));

// Scaunul și poliția merg tot mai repede, până la +35%.
export const tempo = (z) => 1 + 0.35 * (1 - Math.exp(-Math.max(z, 0) / 1400));

// Cât ies țepii din lateral, în metri. Stau afară cam jumătate din timp.
export function spikeReach(item, time) {
  const wave = 0.5 - 0.85 * Math.cos(2 * Math.PI * (time / item.period + item.phase));
  return item.length * Math.min(1, Math.max(0, wave));
}

const GAP = 1.7; // loc de trecere garantat pe lângă orice capcană

// O gaură sau un rând de țepi pe un drum cu jumătatea lățimii `half`.
export function createHazard(z, line, half, r) {
  if (r() < 0.55) {
    const radius = 0.75 + r() * 0.35;
    const edge = half - radius - 0.1;
    let side = Math.max(-edge, Math.min(edge, line + (r() * 2 - 1) * 0.7));
    const need = GAP + radius - half; // cât trebuie împinsă din mijloc
    if (Math.abs(side) < need) side = (side < 0 ? -1 : 1) * Math.min(need, edge);
    return { type: 'hole', z, side, radius };
  }
  const length = Math.min(2 * half - GAP, half * (0.95 + r() * 0.45));
  return { type: 'spikes', z, side: r() < 0.5 ? -1 : 1, length, period: 1.5 + 1.6 / Math.sqrt(danger(z)), phase: r() };
}
