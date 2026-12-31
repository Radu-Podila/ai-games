import * as THREE from 'three';

function puffTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  const gradient = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,0.9)');
  gradient.addColorStop(0.6, 'rgba(255,255,255,0.6)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gradient;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

// Un număr fix de rotocoale de fum, refolosite pe rând.
export class Smoke {
  constructor(scene, count = 170) {
    const map = puffTexture();
    this.next = 0;
    this.pending = 0;
    this.puffs = Array.from({ length: count }, () => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map, color: 0xc3c9d1, transparent: true, depthWrite: false, opacity: 0,
      }));
      sprite.visible = false;
      sprite.layers.set(1); // oglinda retrovizoare nu vede fumul
      scene.add(sprite);
      return { sprite, velocity: new THREE.Vector3(), age: 0, life: 0, size: 1 };
    });
  }

  emit(origin, vx, vz, size) {
    const puff = this.puffs[this.next];
    this.next = (this.next + 1) % this.puffs.length;
    const spread = () => (Math.random() - 0.5) * 0.5;
    puff.sprite.position.copy(origin);
    // Ia doar o parte din viteza scaunului, ca să rămână o dâră în urmă.
    puff.velocity.set(vx * 0.45 + spread(), 1.1 + Math.random() * 0.6, vz * 0.45 + spread());
    puff.age = 0;
    puff.life = 1.6 + Math.random() * 0.9;
    puff.size = size * (0.7 + Math.random() * 0.6);
    puff.sprite.material.rotation = Math.random() * 6.28;
    puff.sprite.visible = true;
  }

  update(dt, rate, origin, vx, vz, camera, size = 1) {
    this.pending += rate * dt;
    while (this.pending >= 1) {
      this.pending -= 1;
      this.emit(origin, vx, vz, 0.42 * size);
    }
    for (const puff of this.puffs) {
      if (!puff.sprite.visible) continue;
      puff.age += dt;
      const t = puff.age / puff.life;
      if (t >= 1) {
        puff.sprite.visible = false;
        continue;
      }
      puff.velocity.multiplyScalar(Math.exp(-0.5 * dt));
      puff.sprite.position.addScaledVector(puff.velocity, dt);
      puff.sprite.scale.setScalar(0.06 + puff.size * Math.sqrt(t) * 1.3);
      // Dispare lângă cameră, ca să nu acopere traseul.
      const near = THREE.MathUtils.smoothstep(puff.sprite.position.distanceTo(camera.position), 1, 3);
      puff.sprite.material.opacity = 0.75 * (1 - t) * near;
    }
  }

  clear() {
    for (const puff of this.puffs) puff.sprite.visible = false;
  }
}
