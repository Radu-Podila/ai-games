import assert from 'node:assert/strict';
import test from 'node:test';
import { createChair, drinkCoffee, eatMushroom, hitSpikes, readControls, slipAngle, slipOnBanana, stepChair, STEP } from '../src/physics.js';
import { Chase, CHASE_SECONDS } from '../src/chase.js';
import { danger, hazardChance, multiplierAt, spikeReach, tempo } from '../src/difficulty.js';
import { Finger, fingerSteer, MAX_STEER } from '../src/controls.js';
import { SEASON_LENGTH, seasonAt } from '../src/seasons.js';
import { stretch } from '../src/voicefx.js';
import { mulberry32, SURFACES, Track } from '../src/track.js';

const idle = { push: 0, turn: 0, brake: false, jump: false };

// Un jucător simplu, care ține mijlocul traseului.
function drive(seed, seconds, energy = 1) {
  const track = new Track(seed, { hazards: false });
  const chair = createChair(track);
  const seen = new Set();
  for (let i = 0; i < seconds / STEP && !chair.fallen; i++) {
    chair.energy = energy;
    const speed = Math.hypot(chair.vx, chair.vz);
    const ahead = 3 + speed * 0.5;
    const wantedX = (track.centerX(chair.z + ahead) - chair.x) / ahead;
    const wantedVx = wantedX * Math.max(chair.vz, 3);
    const target = Math.atan2(wantedX, 1) + (wantedVx - chair.vx) * 0.12;
    const turn = Math.max(-1, Math.min(1, (target - chair.yaw) * 4));
    stepChair(chair, track, { ...idle, push: speed < 8 ? 1 : 0, turn, brake: speed > 10 });
    seen.add(chair.surface);
  }
  return { track, chair, seen };
}

test('același seed produce același traseu', () => {
  const a = new Track(7);
  const b = new Track(7);
  a.segmentAt(1000);
  b.segmentAt(1000);
  assert.deepEqual(a.segments, b.segments);
});

test('înălțimea este continuă între segmente', () => {
  const track = new Track(3);
  track.segmentAt(3000);
  for (const s of track.segments.slice(0, -1)) {
    const x = track.centerX(s.end);
    assert.ok(Math.abs(track.height(x, s.end - 1e-4) - track.height(x, s.end + 1e-4)) < 0.01);
  }
});

test('traseele aleatorii pot fi parcurse', () => {
  const seen = new Set();
  const distances = [];
  for (let seed = 1; seed <= 30; seed++) {
    const run = drive(seed, 60);
    run.seen.forEach((s) => seen.add(s));
    distances.push(Math.round(run.chair.z));
    assert.ok(Number.isFinite(run.chair.x + run.chair.y + run.chair.z));
  }
  console.log('distanțe în 60 s:', distances.join(' '));
  const good = distances.filter((d) => d > 250).length;
  assert.ok(good >= 24, `doar ${good} din 30 de trasee au trecut de 250 m`);
  assert.deepEqual([...seen].sort(), Object.keys(SURFACES).sort());
});

test('fără cafea merge foarte încet, dar nu se blochează', () => {
  const distances = [];
  for (let seed = 1; seed <= 30; seed++) distances.push(Math.round(drive(seed, 60, 0).chair.z));
  console.log('distanțe fără cafea în 60 s:', distances.join(' '));
  assert.ok(Math.min(...distances) > 80);
  assert.ok(Math.max(...distances) < 260);
});

test('la viteză mică virajul este fin și scaunul merge încotro e întors', () => {
  for (const surface of Object.keys(SURFACES).filter((s) => s !== 'trambulina')) {
    const track = new Track(1);
    Object.assign(track.segments[0], { surface, end: 200, length: 210, halfWidth: 50 });
    const chair = createChair(track);
    const run = (seconds, input) => {
      for (let i = 0; i < seconds / STEP; i++) {
        chair.energy = 0;
        stepChair(chair, track, { ...idle, ...input });
      }
    };
    run(3, { push: 1 });
    const before = chair.yaw;
    run(0.25, { push: 1, turn: 1 });
    run(0.6, { push: 1 });
    const turned = chair.yaw - before;
    assert.ok(turned > 0.1 && turned < 0.6, `${surface}: viraj ${turned}`);
    const slip = Math.abs(Math.atan2(chair.vx, chair.vz) - chair.yaw);
    assert.ok(slip < 0.2, `${surface}: alunecă ${slip}`);
  }
});

test('ciupercile albe cresc scaunul și lasă comenzile normale', () => {
  const track = new Track(1);
  const chair = createChair(track);
  const keys = new Set(['up', 'left']);
  assert.deepEqual(readControls(keys, chair, false), { push: 1, turn: 1, brake: false, jump: false });
  let size = chair.size;
  eatMushroom(chair);
  assert.ok(chair.size > size);
  size = chair.size;
  eatMushroom(chair);
  assert.ok(chair.size > size);
  chair.vz = 5;
  assert.deepEqual(readControls(keys, chair, false), { push: 1, turn: 1, brake: false, jump: false });
  for (let i = 0; i < 20; i++) eatMushroom(chair);
  assert.ok(chair.size > 8); // crește fără limită
});

test('ciuperca verde te aduce la mărimea normală', () => {
  const chair = createChair(new Track(1));
  for (let i = 0; i < 9; i++) eatMushroom(chair);
  for (let i = 0; i < 3; i++) {
    eatMushroom(chair, 'green');
    assert.equal(chair.size, 1);
  }
});

test('săritura urcă peste un metru și jumătate', () => {
  const track = new Track(1);
  const chair = createChair(track);
  let top = 0;
  stepChair(chair, track, { ...idle, jump: true });
  while (!chair.grounded) {
    stepChair(chair, track, idle);
    top = Math.max(top, chair.y - track.height(chair.x, chair.z));
  }
  assert.ok(top > 1.5 && top < 1.8, `${top}`);
});

test('ciupercile sunt dese, dar rămâne loc de trecere', () => {
  let count = 0;
  const kinds = { white: 0, green: 0 };
  for (let seed = 1; seed <= 20; seed++) {
    const track = new Track(seed);
    track.segmentAt(1000);
    const mushrooms = track.segments.flatMap((s) => s.items).filter((i) => i.type === 'mushroom');
    count += mushrooms.length;
    for (const m of mushrooms) kinds[m.kind]++;
    for (const m of mushrooms) assert.ok(wayAround(track, mushrooms.filter((o) => o.z === m.z), 0.95, 0) !== undefined, `fără loc la ${m.z}`);
    for (const m of mushrooms) assert.ok(track.halfWidth(m.z) + Math.abs(m.side) - 0.95 > 1, `fără loc la ${m.z}`);
  }
  const perKilometre = count / 20;
  console.log('ciuperci pe km:', perKilometre, kinds);
  assert.ok(kinds.white > 0.4 * count && kinds.green > 0.3 * count);
  assert.ok(perKilometre > 48 && perKilometre < 75, `${perKilometre} pe km`);
});

// Cel mai apropiat loc liber pe lângă capcanele aflate la aceeași distanță.
function wayAround(track, group, reach, from) {
  const center = track.centerX(group[0].z);
  const room = track.halfWidth(group[0].z) - 0.4;
  const at = (m) => center + m.side;
  const wide = (m) => (m.radius ?? reach) + 0.3;
  const cost = (x) => Math.abs(x - from) + Math.abs(x - center); // aproape, dar nu lipit de margine
  return group.flatMap((m) => [at(m) - wide(m), at(m) + wide(m)])
    .filter((x) => Math.abs(x - center) < room && group.every((m) => Math.abs(x - at(m)) > wide(m) - 0.15))
    .sort((a, b) => cost(a) - cost(b))[0];
}

// Joacă cu energia reală; dacă `collect`, conduce din cafea în cafea.
// Cu `dodge` ocolește ciupercile; `hits` numără câte a lovit, `met` câte a întâlnit.
function play(seed, seconds, collect, dodge = false, size = 1) {
  const hits = new Set();
  const chase = new Chase(mulberry32(seed));
  const results = [];
  const track = new Track(seed, { hazards: false });
  const chair = createChair(track);
  const taken = new Set();
  for (let i = 0; i < seconds / STEP && !chair.fallen; i++) {
    const speed = Math.hypot(chair.vx, chair.vz);
    track.segmentAt(chair.z + 40);
    const near = track.segments.slice(Math.max(0, track.segments.indexOf(track.segmentAt(chair.z)) - 1));
    const coffees = near.flatMap((s) => s.items).filter((c) => c.type === 'coffee' && !taken.has(c));
    let ahead = 3 + speed * 0.5;
    let aimX = track.centerX(chair.z + ahead);
    if (collect) {
      for (const c of coffees) {
        const x = track.centerX(c.z) + c.side;
        const up = track.height(x, c.z) + 0.75 - chair.y - 0.6;
        if (Math.hypot(x - chair.x, c.z - chair.z) < 0.95 && Math.abs(up) < 1.2) {
          taken.add(c);
          drinkCoffee(chair);
        }
      }
      const next = coffees.find((c) => c.z > chair.z + 1.5 && !taken.has(c));
      if (next) {
        ahead = next.z - chair.z;
        aimX = track.centerX(next.z) + next.side;
      }
    }
    for (const m of near.flatMap((s) => s.items).filter((i) => i.type === 'mushroom')) {
      const x = track.centerX(m.z) + m.side;
      const reach = 0.95 + (size - 1) * 0.45;
      const up = track.height(x, m.z) - chair.y - 0.6 * size;
      if (Math.hypot(x - chair.x, m.z - chair.z) < reach && Math.abs(up) < 1.2 * size) hits.add(m);
      if (dodge && m.z > chair.z - 0.6 && m.z < chair.z + 7) {
        const group = near.flatMap((s) => s.items).filter((i) => i.type === 'mushroom' && i.z === m.z);
        const free = wayAround(track, group, reach, chair.x);
        if (free !== undefined) {
          aimX = free;
          ahead = Math.max(m.z - chair.z, 1.5);
        }
      }
    }
    const wantedX = (aimX - chair.x) / ahead;
    const target = Math.atan2(wantedX, 1) + (wantedX * Math.max(chair.vz, 3) - chair.vx) * 0.12;
    const turn = Math.max(-1, Math.min(1, (target - chair.yaw) * 4));
    stepChair(chair, track, { ...idle, push: speed < 10 ? 1 : 0, turn });
    const result = chase.update(STEP, chair, track);
    if (result && result !== 'start') results.push(result);
  }
  const met = track.segments.flatMap((s) => s.items).filter((i) => i.type === 'mushroom' && i.z < chair.z).length;
  return { z: chair.z, taken: taken.size, results, hits: hits.size, met, fallen: chair.fallen };
}

test('ciupercile te lovesc dacă nu le ocolești, dar pot fi ocolite', () => {
  const run = (dodge, size) => {
    const all = Array.from({ length: 40 }, (_, k) => play(k + 1, 40, true, dodge, size));
    const sum = (key) => all.reduce((a, p) => a + Number(p[key]), 0);
    return { hit: sum('hits') / sum('met'), met: sum('met') / 40, coffee: sum('taken') / 40, z: sum('z') / 40, fallen: sum('fallen') };
  };
  const careless = run(false, 1);
  const careful = run(true, 1);
  console.log('ciuperci neatent:', careless, 'atent:', careful, 'uriaș atent:', run(true, 2.8));
  assert.ok(careless.hit > 0.4);
  assert.ok(careful.hit < 0.1 && careful.fallen < 8);
});

test('viteza se menține doar prinzând cafelele', () => {
  const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const seeds = Array.from({ length: 30 }, (_, k) => k + 1);
  const withCoffee = seeds.map((s) => play(s, 40, true));
  const without = seeds.map((s) => play(s, 40, false));
  const fast = average(withCoffee.map((p) => p.z));
  const slow = average(without.map((p) => p.z));
  console.log(`40 s: ${fast.toFixed(0)} m cu cafea (${average(withCoffee.map((p) => p.taken)).toFixed(0)} luate), ${slow.toFixed(0)} m fără`);
  assert.ok(fast > slow * 1.7);
});

test('cu cafea scapi de poliție, fără cafea te prinde', () => {
  const run = (collect) => {
    const all = [];
    for (let seed = 1; seed <= 40; seed++) all.push(...play(seed, 90, collect).results);
    return { total: all.length, escaped: all.filter((r) => r === 'escaped').length };
  };
  const coffee = run(true);
  const none = run(false);
  console.log('urmăriri cu cafea:', coffee, 'fără:', none);
  assert.ok(coffee.total > 30 && coffee.escaped / coffee.total > 0.75);
  assert.ok(none.total > 20 && none.escaped === 0);
});

test('uriaș fiind, polițistul e trimis în junglă', () => {
  for (const [size, expected] of [[1, 'caught'], [2.5, 'crushed']]) {
    const track = new Track(1);
    const chase = new Chase(mulberry32(1));
    const chair = { ...createChair(track), z: 200, vz: 0, size };
    assert.equal(chase.update(STEP, chair, track), 'start');
    let result = null;
    for (let t = 0; t < CHASE_SECONDS && !result; t += STEP) result = chase.update(STEP, chair, track);
    assert.equal(result, expected);
  }
});

test('pe banană te învârți o dată, dar mergi tot înainte', () => {
  const track = new Track(1);
  Object.assign(track.segments[0], { end: 900, length: 910, halfWidth: 500 });
  const chair = createChair(track);
  chair.vz = 10;
  slipOnBanana(chair);
  const from = chair.z;
  let last = 0;
  while (chair.slip > 0) {
    stepChair(chair, track, { ...idle, push: 1 });
    if (chair.slip > 0) {
      assert.ok(slipAngle(chair) >= last);
      last = slipAngle(chair);
    }
  }
  assert.ok(last > 6 && last < 6.3);
  assert.equal(slipAngle(chair), 0);
  assert.ok(chair.z - from > 6 && Math.abs(chair.yaw) < 0.01 && !chair.fallen);
});

test('capcanele sunt rare și au loc liber', () => {
  const count = { banana: 0, cloud: 0 };
  for (let seed = 1; seed <= 40; seed++) {
    const track = new Track(seed);
    track.segmentAt(1000);
    for (const s of track.segments) for (const i of s.items) if (i.type in count) count[i.type]++;
  }
  console.log('pe km: banane', count.banana / 40, 'nori', count.cloud / 40);
  assert.ok(count.banana / 40 > 4 && count.banana / 40 < 11);
  assert.ok(count.cloud / 40 > 1 && count.cloud / 40 < 5);
});

test('norul verde aduce poliția imediat', () => {
  const track = new Track(1);
  const chase = new Chase(mulberry32(1));
  const chair = { ...createChair(track), z: 50, vz: 8 };
  chase.smell(chair);
  assert.equal(chase.update(STEP, chair, track), null);
  chair.z = 66;
  assert.equal(chase.update(STEP, chair, track), 'start');
});

test('anotimpurile se reiau la nesfârșit', () => {
  const order = Array.from({ length: 9 }, (_, k) => seasonAt((k + 0.5) * SEASON_LENGTH, 2).index);
  assert.deepEqual(order, [2, 3, 0, 1, 2, 3, 0, 1, 2]);
  for (let z = -10; z < 2000; z += 1) {
    const s = seasonAt(z);
    assert.ok(s.blend >= 0 && s.blend <= 1 && s.fade >= 0 && s.fade <= 1);
  }
});

test('pe toate suprafețele prinzi viteză', () => {
  for (const surface of Object.keys(SURFACES).filter((s) => s !== 'trambulina')) {
    const track = new Track(1);
    Object.assign(track.segments[0], { surface, end: 900, length: 910, halfWidth: 500 });
    const chair = createChair(track);
    for (let t = 0; t < 4; t += STEP) {
      chair.energy = 1;
      stepChair(chair, track, { ...idle, push: 1 });
    }
    assert.ok(Math.hypot(chair.vx, chair.vz) > 11.5, `${surface}: ${chair.vz}`);
  }
});

test('vocea se lungește fără să-și schimbe tonul', () => {
  const rate = 24000;
  const ratio = 2 ** (3 / 12);
  const sound = Float32Array.from({ length: rate }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 180 * i) / rate));
  const longer = stretch(sound, ratio, rate);
  assert.ok(Math.abs(longer.length / sound.length - ratio) < 0.001);
  const middle = longer.subarray(2400, 24000);
  let crossings = 0;
  for (let i = 1; i < middle.length; i++) if (middle[i - 1] < 0 && middle[i] >= 0) crossings++;
  assert.ok(Math.abs(crossings / (middle.length / rate) - 180) < 3);
  assert.ok(Math.max(...middle) < 0.56 && Math.max(...middle) > 0.44);
});

// Joacă pe traseul adevărat, cu găuri și țepi. `careful` le ocolește.
function survive(seed, careful, seconds = 240) {
  const track = new Track(seed);
  const chair = createChair(track);
  const taken = new Set();
  const out = { z: 0, holes: 0, spikes: 0, points: 0 };
  for (let i = 0; i < seconds / STEP && !chair.fallen; i++) {
    const time = i * STEP;
    const speed = Math.hypot(chair.vx, chair.vz);
    const { index } = track.segmentAt(chair.z + 40);
    const items = track.segments.slice(Math.max(0, index - 6), index + 1).flatMap((s) => s.items).filter((m) => m.z > chair.z - 1.2 && !taken.has(m));
    let ahead = 3 + speed * 0.5;
    let aim = track.centerX(chair.z + ahead);
    const x = (m) => track.centerX(m.z) + m.side;
    const coffee = items.filter((m) => m.type === 'coffee').sort((a, b) => a.z - b.z);
    if (coffee[0] && Math.hypot(x(coffee[0]) - chair.x, coffee[0].z - chair.z) < 0.95) {
      taken.add(coffee[0]);
      drinkCoffee(chair);
    }
    const next = coffee.find((m) => m.z > chair.z + 1.5 && !taken.has(m));
    if (next) [aim, ahead] = [x(next), next.z - chair.z];
    const trap = items.filter((m) => ['hole', 'spikes', 'mushroom'].includes(m.type) && m.z < chair.z + 9).sort((a, b) => a.z - b.z)[0];
    if (careful && trap) {
      const half = track.halfWidth(trap.z);
      const center = track.centerX(trap.z);
      if (trap.type === 'spikes') {
        const free = 2 * half - trap.length;
        aim = center - trap.side * (half - free / 2);
      } else {
        aim = wayAround(track, items.filter((m) => m.z === trap.z), 0.95, chair.x) ?? aim;
      }
      ahead = Math.max(trap.z - chair.z, 1.5);
    }
    for (const m of items) {
      if (m.type !== 'spikes' || Math.abs(m.z - chair.z) > 0.6) continue;
      const inside = Math.abs(track.centerX(m.z) + m.side * track.halfWidth(m.z) - chair.x);
      const reach = spikeReach(m, time);
      if (reach > 0.2 && inside < reach + 0.25 && chair.y - track.height(chair.x, m.z) < 0.75) {
        taken.add(m);
        out.spikes++;
        hitSpikes(chair);
      }
    }
    const wanted = (aim - chair.x) / ahead;
    const target = Math.atan2(wanted, 1) + (wanted * Math.max(chair.vz, 3) - chair.vx) * 0.12;
    const before = chair.z;
    if (stepChair(chair, track, { ...idle, push: speed < 10 * tempo(chair.z) ? 1 : 0, turn: Math.max(-1, Math.min(1, (target - chair.yaw) * 5)) }).includes('hole')) out.holes++;
    if (chair.fallen && !chair.trapped) out.edge = track.segmentAt(chair.z - 8).surface + '/' + track.segmentAt(chair.z - 8).feature;
    out.points += Math.max(0, chair.z - before) * multiplierAt(chair.z);
  }
  out.z = chair.z;
  return out;
}

test('dificultatea și punctele cresc exponențial', () => {
  for (const z of [0, 300, 1000]) assert.ok(Math.abs(danger(z + 500) / danger(z) - 2) < 1e-9);
  assert.deepEqual([0, 499, 500, 1000, 1500].map(multiplierAt), [1, 1, 2, 4, 8]);
  assert.equal(hazardChance(50), 0);
  assert.ok(tempo(0) === 1 && tempo(5000) < 1.36);
  const count = [0, 0, 0, 0];
  for (let seed = 1; seed <= 40; seed++) {
    const track = new Track(seed);
    track.segmentAt(2000);
    for (const m of track.segments.flatMap((s) => s.items)) if (['hole', 'spikes'].includes(m.type) && m.z < 2000) count[Math.floor(m.z / 500)] += 1 / 40;
  }
  console.log('găuri și țepi pe nivel:', count.map((n) => n.toFixed(1)).join(' '));
  assert.ok(count[0] < count[1] && count[1] < count[2]);
});

test('pe lângă orice capcană rămâne loc de trecere', () => {
  let nearest = Infinity;
  for (let seed = 1; seed <= 60; seed++) {
    const track = new Track(seed);
    track.segmentAt(3000);
    const traps = track.segments.flatMap((s) => s.items).filter((m) => ['hole', 'spikes', 'mushroom'].includes(m.type)).sort((a, b) => a.z - b.z);
    traps.forEach((m, i) => {
      if (i && m.z !== traps[i - 1].z) nearest = Math.min(nearest, m.z - traps[i - 1].z);
      const half = track.halfWidth(m.z);
      if (m.type === 'hole') assert.ok(half + Math.abs(m.side) - m.radius > 1.5, `gaură la ${m.z}`);
      if (m.type === 'spikes') assert.ok(2 * half - m.length > 1.5, `țepi la ${m.z}`);
    });
  }
  assert.ok(nearest > 9, `prea aproape: ${nearest}`);
});

test('cu atenție ajungi departe, fără atenție nu', () => {
  const run = (careful) => Array.from({ length: 40 }, (_, k) => survive(k + 1, careful));
  const median = (list) => list.sort((a, b) => a - b)[list.length >> 1];
  for (const careful of [true, false]) {
    const all = run(careful);
    console.log(careful ? 'atent:' : 'neatent:', 'metri', median(all.map((r) => Math.round(r.z))), 'puncte', median(all.map((r) => Math.round(r.points))), 'în gaură', all.filter((r) => r.holes).length, '/40 țepi', all.reduce((a, r) => a + r.spikes, 0), 'pe margine', JSON.stringify(all.filter((r) => r.edge).reduce((a, r) => ({ ...a, [r.edge]: (a[r.edge] ?? 0) + 1 }), {})), 'cel mai departe', Math.round(Math.max(...all.map((r) => r.z))));
  }
  assert.ok(median(run(true).map((r) => r.z)) > 1.8 * median(run(false).map((r) => r.z)));
});

test('uriașul trece peste găuri, iar țepii nu îi schimbă mărimea', () => {
  const track = new Track(1);
  track.segments[0].items.push({ type: 'hole', z: 8, side: 0, radius: 1 });
  for (const size of [1, 2.44]) {
    const chair = { ...createChair(track), z: 5, vz: 10, size };
    chair.x = track.centerX(8);
    chair.y = track.height(chair.x, 5);
    for (let i = 0; i < 3 / STEP && !chair.fallen; i++) stepChair(chair, track, idle);
    assert.equal(chair.trapped, size === 1);
    assert.equal(chair.fallen, size === 1);
  }
  const giant = { ...createChair(track), size: 2.44, vz: 10 };
  hitSpikes(giant);
  assert.equal(giant.size, 2.44);
  assert.ok(giant.energy < 0.7 && giant.vz < 5);
});

test('cafelele sunt dese pe tot traseul', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const track = new Track(seed);
    track.segmentAt(2000);
    const z = track.segments.flatMap((s) => s.items).filter((c) => c.type === 'coffee').map((c) => c.z);
    for (let k = 1; k < z.length; k++) assert.ok(z[k] - z[k - 1] > 8 && z[k] - z[k - 1] < 15);
  }
});

test('fiecare milimetru al degetului schimbă virajul', () => {
  assert.equal(Math.abs(fingerSteer(0)), 0);
  let last = 0;
  for (let px = 1; px <= 48; px++) {
    const right = fingerSteer(px);
    assert.ok(right < last, `${px}px`);
    assert.equal(fingerSteer(-px), -right);
    last = right;
  }
  assert.equal(last, -MAX_STEER);
});

function touch() {
  let jumps = 0;
  const finger = new Finger({ addEventListener() {} }, () => jumps++);
  return { finger, jumps: () => jumps };
}

test('la întoarcerea degetului virajul se schimbă în 60 px', () => {
  const { finger } = touch();
  finger.down(1, 200, 500, 0);
  finger.move(1, 350, 500, 100);
  assert.equal(finger.steer, -MAX_STEER);
  finger.move(1, 290, 500, 130);
  assert.ok(finger.steer > 0.2, `${finger.steer}`);
});

test('sare cu atingere, cu gest în sus în viraj și cu al doilea deget', () => {
  const tap = touch();
  tap.finger.down(1, 200, 500, 0);
  tap.finger.up(1, 204, 503, 90);
  assert.equal(tap.jumps(), 1);

  const { finger, jumps } = touch();
  finger.down(1, 200, 500, 0);
  finger.move(1, 240, 500, 400);
  finger.move(1, 242, 485, 2000);
  finger.move(1, 243, 465, 2016);
  finger.move(1, 243, 440, 2032);
  assert.equal(jumps(), 1);
  assert.ok(finger.steer < -0.5); // virajul continuă
  finger.move(1, 243, 440, 2300);
  finger.move(1, 243, 440, 2500);
  finger.move(1, 243, 400, 2520);
  assert.equal(jumps(), 2);

  finger.down(2, 80, 600, 2600);
  assert.equal(jumps(), 3);
  finger.up(1, 243, 400, 2700); // al doilea deget preia virajul
  finger.move(2, 40, 600, 2750);
  assert.ok(finger.active && finger.steer > 0.5);
  finger.up(2, 40, 600, 2760);
  assert.ok(!finger.active && finger.steer === 0);
  assert.equal(jumps(), 3);
});

test('mișcarea lentă în sus nu sare', () => {
  const { finger, jumps } = touch();
  finger.down(1, 200, 500, 0);
  for (let i = 1; i <= 60; i++) finger.move(1, 200, 500 - i * 2, i * 16);
  assert.equal(jumps(), 0);
});

test('cu degetul accelerează singur, și după o ciupercă', () => {
  const chair = createChair(new Track(1));
  const finger = { auto: true, steer: 0.4 };
  assert.deepEqual(readControls(new Set(), chair, false, finger), { push: 1, turn: 0.4, brake: false, jump: false });
  eatMushroom(chair);
  assert.deepEqual(readControls(new Set(), chair, false, finger), { push: 1, turn: 0.4, brake: false, jump: false });
});

test('comanda de viraj se simte pe loc și se oprește pe loc', () => {
  for (const surface of ['parchet', 'iarba', 'covor', 'noroi', 'banda']) {
    const track = new Track(1);
    Object.assign(track.segments[0], { surface, end: 900, length: 910, halfWidth: 500 });
    const chair = createChair(track);
    const direction = () => Math.atan2(chair.vx, chair.vz);
    const run = (seconds, turn) => {
      for (let i = 0; i < Math.round(seconds / STEP); i++) {
        chair.energy = 1;
        stepChair(chair, track, { ...idle, push: 1, turn });
      }
    };
    run(2, 0);
    run(0.05, 1);
    const turned = direction();
    assert.ok(turned > 0.08, `${surface}: ${turned}`);
    run(0.1, 0);
    assert.ok(Math.abs(direction() - turned) < 0.03, `${surface} continuă să vireze`);
  }
});

test('energia scade în timp și crește cu fiecare cafea', () => {
  const track = new Track(1);
  const chair = createChair(track);
  for (let i = 0; i < 61 / STEP; i++) stepChair(chair, track, { ...idle, brake: true });
  assert.equal(chair.energy, 0);
  drinkCoffee(chair);
  assert.ok(chair.energy > 0.2);
  for (let i = 0; i < 5; i++) drinkCoffee(chair);
  assert.equal(chair.energy, 1);
});

test('în afara traseului scaunul cade', () => {
  const track = new Track(1);
  const chair = createChair(track);
  chair.x = 20;
  for (let i = 0; i < 5 / STEP; i++) stepChair(chair, track, idle);
  assert.ok(chair.fallen);
});

test('săritura aterizează, iar rotația completă în aer dă bonus', () => {
  const track = new Track(1);
  const chair = createChair(track);
  chair.y += 6;
  chair.vz = 8;
  chair.grounded = false;
  const events = [];
  for (let i = 0; i < 2 / STEP && !chair.grounded; i++) {
    events.push(...stepChair(chair, track, { ...idle, turn: 1 }));
  }
  assert.ok(chair.grounded);
  assert.ok(events.some((e) => e.trick >= 1));
});
