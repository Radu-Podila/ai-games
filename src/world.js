import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { spikeReach } from './difficulty.js';
import { plantSegment, preparePlants } from './plants.js';
import { seasonAt } from './seasons.js';
import { mulberry32 } from './track.js';

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size, mulberry32(size + 11));
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function speckle(g, n, r, colors, count, size) {
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[Math.floor(r() * colors.length)];
    g.fillRect(r() * n, r() * n, size * (0.5 + r()), size * (0.5 + r()));
  }
}

const meadow = (base, spots) => (g, n, r) => {
  g.fillStyle = base;
  g.fillRect(0, 0, n, n);
  speckle(g, n, r, spots, 2600, 4);
};
// Iarba se schimbă odată cu anotimpul (ordinea din seasons.js; vara e cea din PAINT).
const MEADOWS = [
  null,
  meadow('#a8842f', ['#8a6a24', '#c99a3a', '#cf6a2c']),
  meadow('#e6eef5', ['#cfdde9', '#ffffff', '#dbe6ef']),
  meadow('#63b048', ['#4f9a3a', '#8bd163', '#ffc4dc', '#ffe98a']),
];

const PAINT = {
  parchet(g, n, r) {
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 2; j++) {
        g.fillStyle = `hsl(${28 + r() * 6} 52% ${46 + r() * 12}%)`;
        g.fillRect((i * n) / 4, ((j + (i % 2) / 2) * n) / 2 - n / 4, n / 4 - 2, n / 2 - 2);
        g.fillRect((i * n) / 4, ((j + (i % 2) / 2) * n) / 2 + n * 0.75, n / 4 - 2, n / 2 - 2);
      }
    }
  },
  gheata(g, n, r) {
    g.fillStyle = '#6cc4ea';
    g.fillRect(0, 0, n, n);
    g.strokeStyle = '#ffffffb0';
    for (let i = 0; i < 14; i++) {
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      g.moveTo(r() * n, r() * n);
      g.lineTo(r() * n, r() * n);
      g.stroke();
    }
  },
  covor(g, n, r) {
    g.fillStyle = '#8d2740';
    g.fillRect(0, 0, n, n);
    speckle(g, n, r, ['#7c1f36', '#a23450'], 2500, 3);
    g.strokeStyle = '#e8b75a';
    g.lineWidth = 6;
    g.strokeRect(n * 0.2, n * 0.2, n * 0.6, n * 0.6);
  },
  iarba: meadow('#4f9a3a', ['#3f8330', '#67b34a', '#8acb5c']),
  noroi(g, n, r) {
    g.fillStyle = '#5a3d28';
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = r() < 0.5 ? '#4a312060' : '#6d4c3460';
      g.beginPath();
      g.ellipse(n * (0.15 + r() * 0.7), n * (0.15 + r() * 0.7), 8 + r() * 28, 5 + r() * 16, r() * 3, 0, 7);
      g.fill();
    }
  },
  banda(g, n) {
    g.fillStyle = '#2b2f3a';
    g.fillRect(0, 0, n, n);
    g.strokeStyle = '#ffd23f';
    g.lineWidth = n * 0.1;
    // Pânza este răsturnată pe verticală, deci vârful săgeții e sus = înainte.
    for (const y of [0.45, 0.95]) {
      g.beginPath();
      g.moveTo(n * 0.2, n * y);
      g.lineTo(n * 0.5, n * (y - 0.25));
      g.lineTo(n * 0.8, n * y);
      g.stroke();
    }
  },
  trambulina(g, n) {
    g.fillStyle = '#7a3fe0';
    g.fillRect(0, 0, n, n);
    g.fillStyle = '#ff7ac8';
    g.fillRect(0, 0, n / 2, n / 2);
    g.fillRect(n / 2, n / 2, n / 2, n / 2);
  },
};

// Coajă de banană: patru fâșii căzute în jurul cotorului.
function bananaPeel() {
  const parts = [new THREE.CylinderGeometry(0.035, 0.07, 0.2, 8).translate(0, 0.33, 0)];
  for (let i = 0; i < 4; i++) {
    const strip = new THREE.TorusGeometry(0.25, 0.085, 6, 10, 1.75);
    strip.scale(1, 1, 0.9).translate(0.25, 0, 0).rotateZ(0.1).rotateY(i * 1.57 + 0.4);
    parts.push(strip);
  }
  return mergeGeometries(parts).scale(1.35, 1.1, 1.35);
}

// Un rând de țepi pe o bârnă: vârfuri spre jucător, în sus și unul mare în capăt.
function spikeRow(length) {
  const parts = [];
  const cone = (radius, height) => new THREE.ConeGeometry(radius, height, 8).translate(0, height / 2, 0);
  const count = Math.floor(length / 0.34);
  for (let i = 0; i < count; i++) {
    const x = -0.17 - i * 0.34;
    parts.push(cone(0.09, 0.42).rotateX(-Math.PI / 2).translate(x, 0.42, -0.1));
    parts.push(cone(0.09, 0.4).translate(x, 0.5, 0));
  }
  parts.push(cone(0.15, 0.5).rotateZ(-Math.PI / 2).translate(0, 0.42, 0));
  return mergeGeometries(parts);
}

// Paharul de carton: alb, cu panou albastru, desenat de două ori de jur împrejur.
function cupTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 400;
  const g = canvas.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 1024, 400);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const x of [0, 512]) {
    g.save();
    g.beginPath();
    g.rect(x, 0, 512, 400);
    g.clip();
    g.fillStyle = '#9aa3ad';
    g.font = '18px sans-serif';
    g.fillText('espress yourself  -  espress yourself  -  espress yourself', x + 256, 36, 500);
    g.fillStyle = g.strokeStyle = '#17498f';
    g.fillRect(x + 156, 150, 200, 250);
    // Bucăți din literele mari, tăiate de marginea desenului.
    g.lineWidth = 34;
    g.beginPath();
    g.arc(x + 20, 145, 62, -Math.PI / 2, Math.PI / 2);
    g.stroke();
    g.beginPath();
    g.moveTo(x + 400, 400);
    g.quadraticCurveTo(x + 440, 330, x + 470, 250);
    g.lineTo(x + 512, 250);
    g.lineTo(x + 512, 400);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = '900 46px "Arial Black", sans-serif';
    g.fillText('LAVAZZA', x + 256, 190, 182);
    g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

// Spuma văzută de sus: maro pe margine, cremă deschisă la mijloc.
const foamTexture = () => canvasTexture(128, (g, n) => {
  g.fillStyle = '#c58a4e';
  g.fillRect(0, 0, n, n);
  const cream = g.createRadialGradient(n * 0.44, n * 0.5, n * 0.05, n / 2, n / 2, n * 0.46);
  cream.addColorStop(0, '#fff4df');
  cream.addColorStop(0.55, '#f0d3a4');
  cream.addColorStop(1, '#c58a4e');
  g.fillStyle = cream;
  g.fillRect(0, 0, n, n);
});

// Discul de spumă, puțin bombat peste buza paharului.
function foamDome() {
  const dome = new THREE.SphereGeometry(0.192, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.24, 1);
  const { position, uv } = dome.attributes;
  for (let i = 0; i < position.count; i++) uv.setXY(i, 0.5 + position.getX(i) / 0.4, 0.5 + position.getZ(i) / 0.4);
  return dome;
}

// Luminează puțin singur, ca paharul să se vadă bine și la umbră.
const paperMaterial = (map) => new THREE.MeshStandardMaterial({
  map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.22, roughness: 0.6,
});

const puffTexture = () => canvasTexture(64, (g, n) => {
  const shade = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  shade.addColorStop(0, '#ffffffff');
  shade.addColorStop(0.5, '#ffffff99');
  shade.addColorStop(1, '#ffffff00');
  g.fillStyle = shade;
  g.fillRect(0, 0, n, n);
});

const ROUGHNESS = { gheata: 0.08, parchet: 0.45, noroi: 0.5, trambulina: 0.4 };

// La ce distanță te atinge fiecare lucru.
const REACH = { box: 0.8, coffee: 0.95, mushroom: 0.95, banana: 0.75, cloud: 1.3 };

function sway(mesh, time) {
  mesh.children.forEach((puff, i) => { puff.position.y = 0.5 + (i % 4) * 0.42 + Math.sin(time * 1.4 + i) * 0.14; });
}

function pulse(mesh, time) {
  const s = 1.25 + Math.sin(time * 4) * 0.08;
  mesh.scale.set(s, 2.5 - s, s);
}

export class World {
  constructor(scene, track, seed, firstSeason = 0) {
    preparePlants();
    this.firstSeason = firstSeason;
    this.scene = scene;
    this.track = track;
    this.random = mulberry32(seed ^ 0x5bd1e995);
    this.chunks = new Map();
    this.next = 0;
  }

  static assets() {
    World.shared ??= {
      surfaces: Object.fromEntries(Object.entries(PAINT).map(([name, draw]) => [
        name,
        new THREE.MeshStandardMaterial({ map: canvasTexture(256, draw), roughness: ROUGHNESS[name] ?? 0.95 }),
      ])),
      meadows: MEADOWS.map((draw) => draw && new THREE.MeshStandardMaterial({ map: canvasTexture(256, draw), roughness: 0.95 })),
      skirt: new THREE.MeshStandardMaterial({ color: 0x4b3a22, side: THREE.DoubleSide }),
      unitBox: new THREE.BoxGeometry(1, 1, 1),
      cardboard: new THREE.MeshStandardMaterial({
        map: canvasTexture(128, (g, n) => {
          g.fillStyle = '#c39258';
          g.fillRect(0, 0, n, n);
          g.fillStyle = '#e4cfa0';
          g.fillRect(n * 0.42, 0, n * 0.16, n);
        }),
      }),
      steel: new THREE.MeshStandardMaterial({ color: 0xdfe6ec, metalness: 0.55, roughness: 0.3, emissive: 0x20262c }),
      warning: new THREE.MeshStandardMaterial({ color: 0xc4261d, emissive: 0x3a0603, roughness: 0.6 }),
      strip: new THREE.MeshBasicMaterial({ color: 0xc4261d, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      pit: new THREE.MeshBasicMaterial({ color: 0x050407, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
      rim: new THREE.MeshStandardMaterial({ color: 0xffb52e, emissive: 0x4a2c00, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
      peel: bananaPeel(),
      yellow: new THREE.MeshStandardMaterial({ color: 0xffd21f, emissive: 0x5a4200, roughness: 0.5 }),
      puff: new THREE.SpriteMaterial({ map: puffTexture(), color: 0x5fd035, transparent: true, opacity: 0.6, depthWrite: false }),
      stem: new THREE.CylinderGeometry(0.13, 0.2, 0.55, 16),
      cap: new THREE.SphereGeometry(0.46, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
      dot: new THREE.SphereGeometry(0.085, 12, 8),
      green: new THREE.MeshStandardMaterial({ color: 0x18c93a, emissive: 0x0a5a18, roughness: 0.35, side: THREE.DoubleSide }),
      pale: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x4a4a55, roughness: 0.35, side: THREE.DoubleSide }),
      blue: new THREE.MeshStandardMaterial({ color: 0x3d63d8, emissive: 0x0c1a50, roughness: 0.4 }),
      cup: new THREE.CylinderGeometry(0.2, 0.14, 0.5, 32, 1, true),
      cupRim: new THREE.TorusGeometry(0.2, 0.011, 8, 32).rotateX(Math.PI / 2),
      foam: foamDome(),
      paper: paperMaterial(cupTexture()),
      crema: paperMaterial(foamTexture()),
      white: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x554433 }),
    };
    return World.shared;
  }

  build(segment) {
    const A = World.assets();
    const { track, random: r } = this;
    const season = seasonAt((segment.start + segment.end) / 2, this.firstSeason).index;
    const group = new THREE.Group();
    const columns = 8;
    const rows = segment.length * 2;
    const positions = [];
    const uvs = [];
    const indices = [];
    const skirt = [];
    const skirtIndices = [];

    for (let i = 0; i <= rows; i++) {
      // Rămâne în segmentul curent și la ultimul rând.
      const z = Math.min(segment.start + i / 2, segment.end - 1e-6);
      const half = track.halfWidth(z);
      const center = track.centerX(z);
      for (let j = 0; j <= columns; j++) {
        const x = center + half * ((2 * j) / columns - 1);
        const y = track.height(x, z);
        positions.push(x, y, z);
        uvs.push((x - center) / 2, (z - segment.start) / 2);
        if (j === 0 || j === columns) skirt.push(x, y, z, x, y - 0.5, z);
        if (i < rows && j < columns) {
          const a = i * (columns + 1) + j;
          const b = a + columns + 1;
          indices.push(a, b, a + 1, a + 1, b, b + 1);
        }
      }
      if (i < rows) {
        const k = i * 4;
        for (const s of [k, k + 2]) skirtIndices.push(s, s + 1, s + 4, s + 4, s + 1, s + 5);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const road = new THREE.Mesh(geometry, (segment.surface === 'iarba' && A.meadows[season]) || A.surfaces[segment.surface]);
    road.receiveShadow = true;
    group.add(road);

    const sides = new THREE.BufferGeometry();
    sides.setAttribute('position', new THREE.Float32BufferAttribute(skirt, 3));
    sides.setIndex(skirtIndices);
    sides.computeVertexNormals();
    group.add(new THREE.Mesh(sides, A.skirt));

    plantSegment(group, track, segment, r, season);

    const own = [geometry, sides];
    const items = segment.items.map((data) => this.buildItem(data, group, own));
    this.scene.add(group);
    this.chunks.set(segment.index, { group, items, own, segment });
  }

  // Pată care urmează forma drumului: un poligon între două contururi.
  patchOnRoad(points, material, own) {
    const positions = points.flatMap(([x, z]) => [x, this.track.height(x, z) + 0.012, z]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    own.push(geometry);
    return new THREE.Mesh(geometry, material);
  }

  buildHole(data, own) {
    const A = World.assets();
    const cx = this.track.centerX(data.z) + data.side;
    const ring = (radius, i) => {
      const a = (i / 28) * Math.PI * 2;
      const wobble = radius * (1 + 0.06 * Math.sin(a * 5 + data.z));
      return [cx + Math.cos(a) * wobble, data.z - Math.sin(a) * wobble];
    };
    const inner = [];
    const outer = [];
    for (let i = 0; i < 28; i++) {
      for (const [list, radius] of [[inner, data.radius], [outer, data.radius + 0.16]]) {
        // Inele concentrice, ca pata să stea lipită și pe denivelări.
        for (let k = 0; k < 4; k++) {
          const [p, q] = [(radius * k) / 4, (radius * (k + 1)) / 4];
          list.push(ring(q, i), ring(q, i + 1), ring(p, i), ring(p, i), ring(q, i + 1), ring(p, i + 1));
        }
      }
    }
    const mesh = new THREE.Group();
    mesh.add(this.patchOnRoad(outer, A.rim, own), this.patchOnRoad(inner, A.pit, own));
    return mesh;
  }

  buildSpikes(data, own) {
    const A = World.assets();
    const { track } = this;
    const { z, side, length } = data;
    const edge = track.centerX(z) + side * track.halfWidth(z);
    const y = track.height(edge, z);
    const mesh = new THREE.Group();
    // Grupul privește spre interiorul drumului: axa x intră pe drum.
    const rail = new THREE.Group();
    rail.position.set(edge, y, z);
    if (side > 0) rail.scale.x = -1;
    rail.rotation.z = Math.atan2(track.height(edge - side * length, z) - y, length) * -side;
    const slider = new THREE.Group();
    const row = spikeRow(length + 0.3);
    own.push(row);
    const beam = new THREE.Mesh(A.unitBox, A.warning);
    beam.scale.set(length + 0.6, 0.2, 0.2);
    beam.position.set(-(length + 0.6) / 2, 0.42, 0);
    slider.add(beam, new THREE.Mesh(row, A.steel));
    const post = new THREE.Mesh(A.unitBox, A.warning);
    post.scale.set(0.35, 1.1, 0.5);
    post.position.set(-0.3, 0.35, 0);
    rail.add(slider, post);
    // Dunga roșie arată până unde ajung.
    const strip = [];
    for (let i = 0; i < 6; i++) {
      const [a, b] = [edge - side * (length * i) / 6, edge - side * (length * (i + 1)) / 6].sort((p, q) => p - q);
      strip.push([a, z - 0.45], [a, z + 0.45], [b, z - 0.45], [b, z - 0.45], [a, z + 0.45], [b, z + 0.45]);
    }
    mesh.add(rail, this.patchOnRoad(strip, A.strip, own));
    return { mesh, slider, edge, y };
  }

  buildItem(data, group, own = []) {
    if (data.type === 'hole' || data.type === 'spikes') {
      const built = data.type === 'hole' ? { mesh: this.buildHole(data, own) } : this.buildSpikes(data, own);
      built.slider?.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      group.add(built.mesh);
      return { type: data.type, data, ...built, active: true, velocity: null };
    }
    const A = World.assets();
    const x = this.track.centerX(data.z) + data.side;
    const y = this.track.height(x, data.z);
    let mesh;
    if (data.type === 'coffee') {
      mesh = new THREE.Group();
      const rim = new THREE.Mesh(A.cupRim, A.white);
      const foam = new THREE.Mesh(A.foam, A.crema);
      rim.position.y = 0.25;
      foam.position.y = 0.245;
      mesh.add(new THREE.Mesh(A.cup, A.paper), rim, foam);
      mesh.scale.setScalar(1.4);
      mesh.position.set(x, y + 0.75, data.z);
    } else if (data.type === 'mushroom') {
      mesh = new THREE.Group();
      const stem = new THREE.Mesh(A.stem, A.white);
      stem.position.y = 0.27;
      const cap = new THREE.Mesh(A.cap, data.kind === 'white' ? A.pale : A.green);
      cap.position.y = 0.47;
      mesh.add(stem, cap);
      for (const [polar, turn] of [[0.05, 0], [0.75, 0.3], [0.75, 1.6], [0.75, 2.9], [0.75, 4.2], [0.75, 5.4], [1.3, 1], [1.3, 2.2], [1.3, 3.5], [1.3, 4.8], [1.3, 6]]) {
        const dot = new THREE.Mesh(A.dot, data.kind === 'white' ? A.blue : A.white);
        dot.position.setFromSphericalCoords(0.44, polar, turn).add(cap.position);
        mesh.add(dot);
      }
      mesh.position.set(x, y, data.z);
    } else if (data.type === 'banana') {
      mesh = new THREE.Mesh(A.peel, A.yellow);
      mesh.position.set(x, y + 0.03, data.z);
      mesh.rotation.y = data.side * 3;
    } else if (data.type === 'cloud') {
      mesh = new THREE.Group();
      for (let i = 0; i < 11; i++) {
        const puff = new THREE.Sprite(A.puff);
        puff.position.set(Math.cos(i * 2.4) * 0.85, 0.5 + (i % 4) * 0.42, Math.sin(i * 2.4) * 0.85);
        puff.scale.setScalar(1.5 + (i % 3) * 0.35);
        mesh.add(puff);
      }
      mesh.position.set(x, y, data.z);
    } else {
      mesh = new THREE.Mesh(A.unitBox, A.cardboard);
      mesh.scale.setScalar(0.75);
      mesh.position.set(x, y + 0.375, data.z);
      mesh.rotation.y = data.side;
    }
    mesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    group.add(mesh);
    return { type: data.type, kind: data.kind, mesh, baseY: mesh.position.y, active: true, velocity: null };
  }

  // Generează în față, șterge în spate, animă obiectele și întoarce ce a atins scaunul.
  update(chair, time, dt) {
    this.track.segmentAt(chair.z + 160);
    while (this.track.segments[this.next]?.start < chair.z + 160) this.build(this.track.segments[this.next++]);

    const hits = [];
    for (const [index, chunk] of this.chunks) {
      if (chunk.segment.end < chair.z - 40) {
        this.remove(index, chunk);
        continue;
      }
      for (const item of chunk.items) {
        if (item.type === 'hole') continue; // căderea e în fizică
        if (item.type === 'spikes') {
          const out = spikeReach(item.data, time);
          item.slider.position.x = out;
          const inside = Math.abs(item.edge - chair.x); // cât de departe e scaunul de marginea cu țepi
          const near = Math.abs(item.data.z - chair.z) < 0.35 + 0.25 * chair.size;
          if (item.active && !chair.trapped && near && out > 0.2 && inside < out + 0.25 * chair.size && chair.y - item.y < 0.75) {
            item.active = false; // înțeapă o singură dată
            hits.push('spikes');
          }
          continue;
        }
        const p = item.mesh.position;
        if (item.velocity) {
          item.velocity.y -= 9.8 * dt;
          p.addScaledVector(item.velocity, dt);
          item.mesh.rotation.x += 6 * dt;
          item.mesh.rotation.z += 4 * dt;
        } else if (item.active) {
          if (item.type === 'coffee') {
            item.mesh.rotation.y = time * 2.5;
            p.y = item.baseY + Math.sin(time * 3 + p.z) * 0.1;
          }
          if (item.type === 'mushroom') pulse(item.mesh, time);
          if (item.type === 'cloud') sway(item.mesh, time);
          const reach = REACH[item.type] + (chair.size - 1) * 0.45;
          if (item.type === 'banana' && chair.y - p.y > 0.25) continue; // ai sărit peste ea
          if (Math.hypot(p.x - chair.x, p.z - chair.z) < reach && Math.abs(p.y - chair.y - 0.6 * chair.size) < 1.2 * chair.size) {
            item.active = false;
            hits.push(item.kind === 'green' ? 'green mushroom' : item.type);
            if (item.type === 'coffee' || item.type === 'mushroom') item.mesh.visible = false;
            else if (item.type !== 'cloud') item.velocity = new THREE.Vector3(chair.vx * 1.2, 5, chair.vz * 1.2);
          }
        }
      }
    }
    return hits;
  }

  // Polițistul calcă pe o banană rămasă aproape de drumul lui.
  slipPolice(position) {
    for (const { items } of this.chunks.values()) {
      for (const item of items) {
        if (item.type !== 'banana' || !item.active) continue;
        const p = item.mesh.position;
        if (Math.hypot(p.x - position.x, p.z - position.z) > 1.6) continue;
        item.active = false;
        item.velocity = new THREE.Vector3(2, 5, -3);
        return true;
      }
    }
    return false;
  }

  remove(index, chunk) {
    this.scene.remove(chunk.group);
    chunk.own.forEach((geometry) => geometry.dispose());
    this.chunks.delete(index);
  }

  dispose() {
    for (const [index, chunk] of this.chunks) this.remove(index, chunk);
  }
}
