import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from './track.js';

const r = mulberry32(2024);
const between = (a, b) => a + r() * (b - a);

// Pune culoarea în vârfuri, ca o plantă întreagă să fie un singur obiect de desenat.
function paint(geometry, bottom, top = bottom) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  const p = g.attributes.position;
  const a = new THREE.Color(bottom);
  const b = new THREE.Color(top);
  const c = new THREE.Color();
  const colors = [];
  for (let i = 0; i < p.count; i += 3) {
    const shade = between(0.88, 1.1);
    for (let k = i; k < i + 3; k++) {
      c.lerpColors(a, b, (p.getY(k) - min.y) / (max.y - min.y || 1)).multiplyScalar(shade);
      colors.push(c.r, c.g, c.b);
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

function blob(x, y, z, radius, bottom, top) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position;
  const phase = r() * 6;
  for (let i = 0; i < p.count; i++) {
    const [px, py, pz] = [p.getX(i), p.getY(i), p.getZ(i)];
    const bump = 1 + 0.13 * Math.sin(px * 5 + phase) * Math.cos(pz * 5 - phase) + 0.08 * Math.sin(py * 9 + phase);
    p.setXYZ(i, px * bump, py * bump * 0.7, pz * bump);
  }
  g.scale(radius, radius, radius);
  g.translate(x, y, z);
  return paint(g, bottom, top);
}

function rod(from, to, r1, r2, bottom, top = bottom, sides = 7) {
  const a = new THREE.Vector3(...from);
  const d = new THREE.Vector3(...to).sub(a);
  const g = new THREE.CylinderGeometry(r2, r1, d.length(), sides, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
  g.translate(a.x + d.x / 2, a.y + d.y / 2, a.z + d.z / 2);
  return paint(g, bottom, top);
}

// Frunză arcuită, îndoită pe mijloc.
function leaf(x, y, z, angle, length, width, rise, droop, bottom, top) {
  const steps = 6;
  const point = (t, side) => {
    const out = length * t;
    const w = width * Math.sin(Math.PI * (0.12 + 0.88 * t)) * side;
    const h = rise * t - droop * t * t - Math.abs(w) * 0.35;
    return [
      x + Math.cos(angle) * out - Math.sin(angle) * w, y + h,
      z + Math.sin(angle) * out + Math.cos(angle) * w,
    ];
  };
  const v = [];
  for (let i = 0; i < steps; i++) {
    const [t, u] = [i / steps, (i + 1) / steps];
    for (const s of [-1, 1]) {
      v.push(...point(t, 0), ...point(u, 0), ...point(u, s), ...point(t, 0), ...point(u, s), ...point(t, s));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(v.length).fill(0), 3));
  return paint(g, bottom, top);
}

// Culorile coroanelor [jos, sus], în ordinea din seasons.js.
const LEAVES = [
  [[0x17431f, 0x3f8f35], [0x1d5230, 0x57a83c], [0x274f1a, 0x7bb53a]],
  [[0x8a2f12, 0xe8702a], [0xa8641a, 0xf5bd38], [0x7a1f1a, 0xcf402c]],
  [[0x7f9bb0, 0xffffff], [0x8fa9ba, 0xf4faff], [0x9ab2c4, 0xffffff]],
  [[0xcf6f9b, 0xffcfe2], [0x4f8f3a, 0xb2e070], [0xe39ab8, 0xfff0f6]],
];

function tree([dark, light], lianas) {
  const parts = [rod([0, -24, 0], [0, 7, 0], 1.1, 0.5, 0x33251a, 0x6b5138, 9)];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.28 + r();
    const x = Math.cos(a) * between(2, 3.4);
    const z = Math.sin(a) * between(2, 3.4);
    const y = between(7, 10);
    parts.push(rod([0, 4.5, 0], [x, y, z], 0.26, 0.12, 0x5b4430), blob(x, y, z, between(2.4, 3.3), dark, light));
    if (!lianas) continue;
    const lx = x * 1.25;
    const lz = z * 1.25;
    parts.push(rod([lx, y - 0.5, lz], [lx + 0.3, y - between(4, 8), lz], 0.05, 0.05, 0x3d6b2a, 0x3d6b2a, 5));
  }
  parts.push(blob(0, 10.5, 0, 3.6, dark, light));
  return mergeGeometries(parts);
}

// Brad cu zăpadă pe crengi.
function pine(height) {
  const parts = [rod([0, -24, 0], [0, 2, 0], 0.7, 0.35, 0x33251a, 0x5b4430, 8)];
  for (let i = 0; i < 5; i++) {
    const g = new THREE.ConeGeometry((1 - i * 0.17) * height * 0.3, height * 0.34, 11, 1);
    g.rotateY(i);
    g.translate(0, height * (0.2 + i * 0.17), 0);
    parts.push(paint(g, 0x1f5a45, 0xf6fbff));
  }
  return mergeGeometries(parts);
}

// Mesteacăn subțire.
function birch([dark, light]) {
  const parts = [rod([0, -20, 0], [0.4, 6, 0], 0.26, 0.12, 0xb9b2a4, 0xf4f0e6)];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    parts.push(blob(0.3 + Math.cos(a) * 0.8, 4 + i * 0.9, Math.sin(a) * 0.8, between(1, 1.4), dark, light));
  }
  return mergeGeometries(parts);
}

// Tufiș înzăpezit, cu boabe roșii.
function snowBush(berries) {
  const parts = [blob(0, 0.3, 0, 0.55, 0x7f9bb0, 0xffffff), blob(0.4, 0.2, 0.2, 0.36, 0x7f9bb0, 0xffffff)];
  if (berries) for (let i = 0; i < 6; i++) parts.push(blob(Math.cos(i) * 0.48, 0.45 + (i % 3) * 0.1, Math.sin(i) * 0.48, 0.07, 0xc81f30));
  return mergeGeometries(parts);
}

function palm() {
  const parts = [];
  const lean = between(0.8, 1.8);
  const at = (t) => [lean * t * t, -18 + 22 * t, 0];
  for (let i = 0; i < 9; i++) {
    parts.push(rod(at(i / 9), at((i + 1) / 9), 0.36 - i * 0.015, 0.28 - i * 0.015, 0x6e5437, 0x9a7a50, 8));
  }
  const [x, y, z] = at(1);
  for (let i = 0; i < 10; i++) {
    parts.push(leaf(x, y, z, (i / 10) * 6.28 + r() * 0.3, between(2.9, 3.5), 0.42, between(1, 1.9), between(2.3, 3.2), 0x1f6b2c, 0x7cc142));
  }
  for (let i = 0; i < 3; i++) parts.push(blob(x + Math.cos(i * 2) * 0.32, y - 0.25, Math.sin(i * 2) * 0.32, 0.23, 0x4a2f18, 0x7a5128));
  return mergeGeometries(parts);
}

function fern(flower, dark = 0x1c5a27, light = 0x6fc043) {
  const parts = [];
  for (let i = 0; i < 9; i++) {
    parts.push(leaf(0, 0, 0, (i / 9) * 6.28, between(0.75, 1.05), 0.13, between(0.7, 1.1), between(0.8, 1.2), dark, light));
  }
  if (flower) {
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      parts.push(
        rod([0, 0, 0], [Math.cos(a) * 0.25, 0.6, Math.sin(a) * 0.25], 0.018, 0.018, 0x3d7a2c, 0x3d7a2c, 5),
        blob(Math.cos(a) * 0.25, 0.63, Math.sin(a) * 0.25, 0.12, flower, flower),
      );
    }
  }
  return mergeGeometries(parts);
}

const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, side: THREE.DoubleSide });

// tall = copacii mari, slim = cei de lângă drum, low = plantele de pe margine, floor = vegetația de jos.
const BUILD = [
  () => ({ tall: LEAVES[0].map((c) => tree(c, true)), slim: [palm(), palm()], low: [fern(), fern(0xe63b5a), fern(0xffb52e)] }),
  () => ({ tall: LEAVES[1].map((c) => tree(c)), slim: LEAVES[1].map(birch), low: [fern(null, 0x7a3a14, 0xe39a35), fern(null, 0x6b4a1a, 0xd9b441), fern(0xc9402c, 0x7a3a14, 0xd98a35)] }),
  () => ({ tall: [pine(13), pine(16), pine(11)], slim: [pine(7), pine(9), birch(LEAVES[2][0])], low: [snowBush(false), snowBush(true)] }),
  () => ({ tall: LEAVES[3].map((c) => tree(c)), slim: [birch(LEAVES[3][0]), birch(LEAVES[3][1])], low: [0xff6fa5, 0xffe14d, 0xb27bff, 0xffffff].map((c) => fern(c, 0x2f7a2c, 0x9adf5a)) }),
];
const cache = [];

function assets(season) {
  cache[season] ??= { ...BUILD[season](), floor: LEAVES[season].map(([dark, light]) => blob(0, 0, 0, 1, dark, light)) };
  return cache[season];
}

// Le construiește dinainte, ca jocul să nu se oprească la schimbarea anotimpului.
export const preparePlants = () => BUILD.forEach((_, season) => assets(season));

// Plantele din jurul unui segment de traseu.
export function plantSegment(group, track, segment, random, season) {
  const A = assets(season);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const range = (a, b) => a + random() * (b - a);
  const add = (geometry, offset, lift, scale, shadow) => {
    const z = segment.start + random() * segment.length;
    const x = track.centerX(z);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x + offset(z), track.height(x, z) + lift, z);
    mesh.rotation.y = random() * 6.28;
    mesh.scale.setScalar(scale);
    mesh.castShadow = shadow;
    group.add(mesh);
  };
  const amount = segment.length / 20;
  for (const side of [-1, 1]) {
    for (let i = 0; i < Math.round(2 * amount); i++) add(pick(A.tall), () => side * range(13, 20), range(-1, 2), range(0.9, 1.2), true);
    for (let i = 0; i < Math.round(3 * amount); i++) add(pick(A.tall), () => side * range(20, 42), range(-3, 4), range(1, 1.5), false);
    for (let i = 0; i < Math.round(2 * amount); i++) add(pick(A.slim), () => side * range(8.8, 14), range(-2, 1.5), range(0.9, 1.1), true);
    for (let i = 0; i < Math.round(8 * amount); i++) add(pick(A.low), (z) => side * (track.halfWidth(z) + range(0.25, 0.6)), -0.5, range(0.8, 1.25), true);
    for (let i = 0; i < Math.round(6 * amount); i++) add(pick(A.floor), () => side * range(1, 40), range(-15, -10), range(5, 8), false);
  }
}
