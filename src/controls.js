// Viraj analog: -1 (dreapta) .. +1 (stânga), la fel ca în fizică.

const RANGE = 80; // pixeli CSS până la viraj maxim, cam 12 mm pe telefon
const TAP_TIME = 220;
const TAP_DISTANCE = 12;
const FLICK_UP = 45;

// Cât virează scaunul pentru o deplasare a degetului. Fără zonă moartă.
export function fingerSteer(dx) {
  const v = Math.max(-1, Math.min(1, dx / RANGE));
  return -Math.sign(v) * Math.abs(v) ** 1.15;
}

// Tragi oriunde pe ecran: stânga-dreapta virează, atingere scurtă sau gest în sus = săritură.
export class Finger {
  active = false;
  auto = false; // după prima atingere accelerează singur
  steer = 0;
  #id = null;
  #anchor = 0;
  #start = null;
  #flicked = false;

  constructor(element, onJump) {
    this.onJump = onJump;
    element.addEventListener('pointerdown', (event) => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      event.preventDefault();
      if (this.active) {
        this.onJump(); // al doilea deget sare
        return;
      }
      element.setPointerCapture?.(event.pointerId);
      this.down(event.pointerId, event.clientX, event.clientY, event.timeStamp);
    });
    element.addEventListener('pointermove', (event) => this.move(event.pointerId, event.clientX, event.clientY, event.timeStamp));
    element.addEventListener('pointerup', (event) => this.up(event.pointerId, event.clientX, event.clientY, event.timeStamp));
    element.addEventListener('pointercancel', (event) => this.cancel(event.pointerId));
  }

  down(id, x, y, time) {
    this.active = true;
    this.auto = true;
    this.steer = 0;
    this.#id = id;
    this.#anchor = x;
    this.#start = { x, y, time };
    this.#flicked = false;
  }

  move(id, x, y, time) {
    if (!this.active || id !== this.#id) return;
    this.auto = true;
    // Centrul vine după deget, așa că la întoarcere răspunde imediat.
    this.#anchor = Math.max(x - RANGE, Math.min(x + RANGE, this.#anchor));
    this.steer = fingerSteer(x - this.#anchor);
    const { x: startX, y: startY, time: startTime } = this.#start;
    if (!this.#flicked && time - startTime < 300 && startY - y > FLICK_UP && startY - y > Math.abs(x - startX)) {
      this.#flicked = true;
      this.onJump();
    }
  }

  up(id, x, y, time) {
    if (!this.active || id !== this.#id) return;
    const { x: startX, y: startY, time: startTime } = this.#start;
    const tapped = time - startTime < TAP_TIME && Math.hypot(x - startX, y - startY) < TAP_DISTANCE;
    if (tapped && !this.#flicked) this.onJump();
    this.cancel(id);
  }

  cancel(id = this.#id) {
    if (id !== this.#id) return;
    this.active = false;
    this.steer = 0;
    this.#id = null;
  }
}
