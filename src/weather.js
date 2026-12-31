import * as THREE from 'three';
import { SEASONS, seasonAt } from './seasons.js';

const COUNT = 420;
const BOX = [36, 18, 44]; // zona din jurul camerei în care cad fulgii
const wrap = (v, size) => ((v % size) + size) % size;

// Culoarea cerului, lumina și ce cade din cer: frunze, fulgi sau petale.
export class Weather {
  constructor(scene, hemisphere, sun) {
    Object.assign(this, { scene, hemisphere, sun });
    this.palette = SEASONS.map((s) => Object.fromEntries(['sky', 'light', 'ground', 'sun'].map((k) => [k, new THREE.Color(s[k])])));
    this.seeds = Array.from({ length: COUNT }, () => BOX.map((size) => Math.random() * size));
    this.fallen = 0;

    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const g = canvas.getContext('2d');
    g.fillStyle = '#fff';
    g.beginPath();
    g.ellipse(16, 16, 14, 9, 0.6, 0, 7);
    g.fill();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3));
    this.points = new THREE.Points(geometry, new THREE.PointsMaterial({
      map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
    }));
    this.points.frustumCulled = false;
    this.points.layers.set(1); // nu apar în oglindă
    scene.add(this.points);
  }

  update(dt, time, z, first, camera) {
    const { index, next, blend, fade } = seasonAt(z, first);
    const from = this.palette[index];
    const to = this.palette[next];
    this.scene.background.lerpColors(from.sky, to.sky, blend);
    this.scene.fog.color.copy(this.scene.background);
    this.hemisphere.color.lerpColors(from.light, to.light, blend);
    this.hemisphere.groundColor.lerpColors(from.ground, to.ground, blend);
    this.sun.color.lerpColors(from.sun, to.sun, blend);
    this.sun.intensity = THREE.MathUtils.lerp(SEASONS[index].power, SEASONS[next].power, blend);

    const { flake } = SEASONS[index];
    this.points.visible = Boolean(flake);
    if (!flake) return;
    this.fallen += flake.fall * dt;
    const { material, geometry } = this.points;
    material.color.setHex(flake.color);
    material.size = flake.size;
    material.opacity = 0.95 * fade;
    const p = geometry.attributes.position;
    const c = camera.position;
    this.seeds.forEach(([x, y, d], i) => {
      const sway = Math.sin(time * 1.3 + i) * flake.drift;
      p.setXYZ(
        i,
        c.x + wrap(x + sway - c.x, BOX[0]) - BOX[0] / 2,
        c.y + wrap(y - this.fallen * (0.7 + (i % 7) / 10) - c.y, BOX[1]) - BOX[1] / 2,
        c.z + wrap(d + sway * 0.5 - c.z, BOX[2]) - BOX[2] / 2,
      );
    });
    p.needsUpdate = true;
  }
}
