// Anotimpurile se schimbă pe distanță și se reiau la nesfârșit.
export const SEASON_LENGTH = 220; // metri
const BLEND = 35; // pe ultimii metri cerul trece spre anotimpul următor

export const SEASONS = [
  { name: 'Vara', sky: 0xb4d9c0, light: 0xf4ffe8, ground: 0x4c6b3c, sun: 0xfff1d6, power: 3.2, flake: null },
  { name: 'Toamna', sky: 0xe9c9a0, light: 0xfff0d8, ground: 0x7a5230, sun: 0xffd09a, power: 3.1, flake: { color: 0xe0752a, size: 0.2, fall: 1.6, drift: 1.6 } },
  { name: 'Iarna', sky: 0xc9dcec, light: 0xeaf4ff, ground: 0x9fb2c4, sun: 0xf2f6ff, power: 2.3, flake: { color: 0xffffff, size: 0.15, fall: 2.4, drift: 0.7 } },
  { name: 'Primăvara', sky: 0xbfe3f5, light: 0xffffff, ground: 0x7fa35a, sun: 0xfff6e0, power: 3.3, flake: { color: 0xffb3d1, size: 0.15, fall: 1, drift: 1.3 } },
];

// index = anotimpul curent, blend = cât a trecut cerul spre următorul, fade = cât de deasă e ninsoarea.
export function seasonAt(z, first = 0) {
  const at = Math.max(z, 0);
  const count = Math.floor(at / SEASON_LENGTH);
  const into = at - count * SEASON_LENGTH;
  const left = SEASON_LENGTH - into;
  return {
    index: (first + count) % SEASONS.length,
    next: (first + count + 1) % SEASONS.length,
    blend: Math.max(0, 1 - left / BLEND),
    fade: Math.min(1, left / BLEND, count === 0 ? 1 : into / BLEND),
  };
}
