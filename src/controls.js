// Viraj analog, cu același semn ca în fizică: minus = dreapta, plus = stânga.

const RANGE = 48; // pixeli CSS până la viraj maxim, cam 7 mm pe telefon
export const MAX_STEER = 1.3; // degetul poate vira mai strâns decât tastele
const TAP_TIME = 220;
const TAP_DISTANCE = 14;
const FLICK_UP = 28;
const FLICK_TIME = 120;

// Cât virează scaunul pentru o deplasare a degetului. Fără zonă moartă.
export function fingerSteer(dx) {
  const v = Math.max(-1, Math.min(1, dx / RANGE));
  return -Math.sign(v) * Math.abs(v) ** 1.15 * MAX_STEER;
}

// Tragi oriunde pe ecran: stânga-dreapta virează; atingerea scurtă, gestul în sus
// sau al doilea deget = săritură.
export class Finger {
  active = false;
  auto = false; // după prima atingere accelerează singur
  steer = 0;
  #id = null;
  #anchor = 0;
  #start = null;
  #trail = []; // ultimele poziții, pentru gestul în sus
  #flicking = false;
  #jumped = false;
  #second = null; // al doilea deget; preia virajul dacă primul se ridică

  constructor(element, onJump) {
    this.onJump = onJump;
    element.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      element.setPointerCapture?.(event.pointerId);
      this.down(event.pointerId, event.clientX, event.clientY, event.timeStamp);
    });
    element.addEventListener('pointermove', (event) => this.move(event.pointerId, event.clientX, event.clientY, event.timeStamp));
    element.addEventListener('pointerup', (event) => this.up(event.pointerId, event.clientX, event.clientY, event.timeStamp));
    element.addEventListener('pointercancel', (event) => this.#release(event.pointerId, event.timeStamp));
    // Apăsarea lungă nu trebuie să deschidă meniul și să întrerupă virajul.
    element.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  down(id, x, y, time) {
    if (this.active) {
      this.#second = { id, x, y };
      this.onJump();
      return;
    }
    this.#hold(id, x, y, time);
  }

  #hold(id, x, y, time) {
    this.active = true;
    this.auto = true;
    this.steer = 0;
    this.#id = id;
    this.#anchor = x;
    this.#start = { x, y, time };
    this.#trail = [this.#start];
    this.#flicking = false;
    this.#jumped = false;
  }

  move(id, x, y, time) {
    if (this.#second?.id === id) Object.assign(this.#second, { x, y });
    if (!this.active || id !== this.#id) return;
    this.auto = true;
    // Centrul vine după deget, așa că la întoarcere răspunde imediat.
    this.#anchor = Math.max(x - RANGE, Math.min(x + RANGE, this.#anchor));
    this.steer = fingerSteer(x - this.#anchor);

    // Gestul în sus merge oricând, și în mijlocul virajului.
    const trail = this.#trail;
    trail.push({ x, y, time });
    // Punctul mai vechi rămâne dacă degetul a stat pe loc până acum.
    while (trail.length > 2 && trail[1].time <= time - FLICK_TIME) trail.shift();
    const rise = trail[0].y - y;
    if (rise < FLICK_UP / 2) this.#flicking = false;
    else if (!this.#flicking && rise > FLICK_UP && rise > Math.abs(x - trail[0].x)) {
      this.#flicking = true;
      this.#jumped = true;
      this.onJump();
    }
  }

  up(id, x, y, time) {
    if (this.active && id === this.#id && !this.#jumped) {
      const { x: startX, y: startY, time: startTime } = this.#start;
      if (time - startTime < TAP_TIME && Math.hypot(x - startX, y - startY) < TAP_DISTANCE) this.onJump();
    }
    this.#release(id, time);
  }

  #release(id, time) {
    const second = this.#second;
    if (second?.id === id) this.#second = null;
    if (id !== this.#id) return;
    this.cancel();
    if (second) {
      this.#hold(second.id, second.x, second.y, time);
      this.#jumped = true; // a sărit deja când a atins ecranul
    }
  }

  cancel() {
    this.active = false;
    this.steer = 0;
    this.#id = null;
    this.#second = null;
  }
}
