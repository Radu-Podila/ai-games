import * as THREE from 'three';

const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

// Partea vizibilă a poliției: modelul, girofarul și oglinda retrovizoare.
export class Police {
  constructor(scene, model) {
    this.model = model;
    model.visible = false;
    model.traverse((object) => { if (object.isMesh) object.castShadow = true; });
    this.red = model.getObjectByName('SirenRed');
    this.blue = model.getObjectByName('SirenBlue');
    this.shins = ['ShinL', 'ShinR'].map((name) => model.getObjectByName(name));
    this.arm = model.getObjectByName('ArmR');
    this.light = new THREE.PointLight(0xff2020, 0, 14, 1.6);
    scene.add(model, this.light);
    this.camera = new THREE.PerspectiveCamera(48, 2, 0.1, 120);
    this.leaving = null;
    this.yaw = 0;
  }

  reset() {
    this.model.visible = false;
    this.model.rotation.set(0, 0, 0);
    this.light.intensity = 0;
    this.leaving = null;
  }

  // result: 'escaped' rămâne în urmă, 'crushed' zboară în copaci, 'slipped' cade pe banană.
  leave(result, chair) {
    if (result === 'caught') return;
    const side = Math.random() < 0.5 ? -1 : 1;
    this.leaving = {
      time: 0,
      velocity: result === 'crushed'
        ? new THREE.Vector3(side * 9, 9, 4)
        : new THREE.Vector3(chair.vx, 0, chair.vz).multiplyScalar(result === 'slipped' ? 0.7 : 0.3),
      crushed: result === 'crushed',
      slipped: result === 'slipped',
    };
  }

  update(dt, time, chase, chair, track) {
    const { model } = this;
    if (chase.active) {
      const p = chase.position(chair, track);
      model.visible = true;
      this.leaving = null;
      model.position.set(p.x, p.y, p.z);
      this.yaw += (p.yaw - this.yaw) * damp(8, dt);
      model.rotation.set(0, this.yaw, 0);
      this.shins.forEach((shin, i) => { shin.rotation.x = Math.sin(time * 13 + i * Math.PI) * 0.55; });
      this.arm.rotation.x = -1.5 + Math.sin(time * 7) * 0.25; // face semn să oprești
    } else if (this.leaving) {
      const { velocity, crushed, slipped } = this.leaving;
      this.leaving.time += dt;
      if (crushed) {
        velocity.y -= 9.8 * dt;
        model.rotation.x += 7 * dt;
        model.rotation.z += 5 * dt;
      }
      if (slipped) {
        // Se învârte și se răstoarnă pe o parte.
        velocity.multiplyScalar(Math.exp(-1.8 * dt));
        model.rotation.y += 16 * Math.exp(-2 * this.leaving.time) * dt;
        model.rotation.z = 1.45 * Math.min(1, (this.leaving.time / 0.7) ** 2);
      }
      model.position.addScaledVector(velocity, dt);
      if (!crushed) model.position.y = track.height(model.position.x, model.position.z);
      if (this.leaving.time > 2.2) this.reset();
    }
    if (!model.visible) return;
    const red = Math.sin(time * 9) > 0;
    this.red.scale.setScalar(red ? 1.15 : 0.8);
    this.blue.scale.setScalar(red ? 0.8 : 1.15);
    this.light.color.set(red ? 0xff2020 : 0x2050ff);
    this.light.intensity = 14;
    this.light.position.copy(model.position);
    this.light.position.y += 1.7;
  }

  // Desenează imaginea din spate peste zona `rect` a ecranului.
  renderMirror(renderer, scene, view, size, rect) {
    const { camera, model } = this;
    const dx = model.position.x - view.x;
    const dz = model.position.z - view.z;
    const distance = Math.hypot(dx, dz) || 1;
    const offset = Math.min(0.6 * size, distance * 0.4);
    camera.position.set(view.x + (dx / distance) * offset, view.y + 1.5 * size, view.z + (dz / distance) * offset);
    camera.lookAt(model.position.x, model.position.y + 0.9, model.position.z);
    // Aproape, câmpul e larg; departe, apropie imaginea ca să-l vezi bine.
    camera.fov = THREE.MathUtils.clamp(300 / distance, 22, 62);
    camera.aspect = rect.width / rect.height;
    camera.updateProjectionMatrix();

    const y = window.innerHeight - rect.bottom;
    renderer.shadowMap.autoUpdate = false;
    renderer.setScissorTest(true);
    renderer.setScissor(rect.left, y, rect.width, rect.height);
    renderer.setViewport(rect.left, y, rect.width, rect.height);
    renderer.render(scene, camera);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
    renderer.shadowMap.autoUpdate = true;
  }
}
