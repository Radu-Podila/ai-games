// Muzica de fundal, sirena și vocea poliției. Autorii melodiilor sunt în CREDITS.md.

import { polish } from './voicefx.js';

// gain aduce melodiile la același volum.
const PIRATES = { file: 'pirates-theme.mp3', gain: 1.8 };
const REGGAE = { file: 'reggae.mp3', gain: 0.75 };
const CATALINA = { file: 'catalina-dub.mp3', gain: 2 };
// Vara, toamna, iarna, primăvara (ordinea din seasons.js), fără aceeași melodie de două ori la rând.
const TRACKS = [PIRATES, REGGAE, CATALINA, REGGAE];
const FADE = 0.7; // secunde de liniștire înainte de melodia următoare

function readMuted() {
  try { return localStorage.getItem('chair-muted') === '1'; } catch { return false; }
}

export class Music {
  muted = readMuted();
  dizzy = false;
  slow = false; // în norul verde muzica se lungește
  song = 0; // anotimpul curent
  #track = null;
  #swapAt = 0;
  #voices = new Map(); // replică -> variante
  #speaking = null;
  #lastClip = null;
  #positions = new Map(); // fiecare melodie continuă de unde a rămas

  // Browserul permite sunetul abia după prima atingere sau tastă.
  start() {
    if (this.context || this.muted) return;
    const context = new AudioContext();
    this.context = context;
    // Un singur element pentru toate melodiile: telefoanele îl deblochează o dată, la atingere.
    this.element = new Audio();
    this.element.loop = true;
    this.element.preservesPitch = false; // încetinită, coboară ca un disc
    this.gain = context.createGain();
    this.gain.gain.value = 0;
    this.duck = context.createGain();
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.ratio.value = 10;
    context.createMediaElementSource(this.element).connect(this.gain).connect(this.duck).connect(limiter).connect(context.destination);
    this.#loadVoices();
    this.#swap();
    setInterval(() => this.#update(), 25);
    document.addEventListener('visibilitychange', () => this.#sync());
    this.#sync();
  }

  #sync() {
    if (!this.context) return;
    if (this.muted || document.hidden) {
      this.context.suspend();
      this.element.pause();
    } else {
      this.context.resume();
      this.#play();
    }
  }

  #play() {
    this.element.play().catch((error) => {
      if (error.name !== 'AbortError') console.warn('Melodia nu pornește:', error.message);
    });
  }

  // Trece la melodia anotimpului curent.
  #swap() {
    if (this.#track) this.#positions.set(this.#track, this.element.currentTime);
    this.#swapAt = 0;
    this.#track = TRACKS[this.song];
    this.element.src = `${import.meta.env.BASE_URL}music/${this.#track.file}`;
    this.element.currentTime = this.#positions.get(this.#track) ?? 0;
    this.gain.gain.setTargetAtTime(this.#track.gain, this.context.currentTime, 0.2);
    if (!this.muted && !document.hidden) this.#play();
  }

  #update() {
    if (this.context.state !== 'running') return;
    const now = this.context.currentTime;
    if (TRACKS[this.song] !== this.#track && !this.#swapAt) {
      this.#swapAt = now + FADE;
      this.gain.gain.setTargetAtTime(0, now, FADE / 4);
    }
    if (this.#swapAt && now >= this.#swapAt) this.#swap();
    // Amețit de ciuperci sau în norul verde, muzica se târăște și coboară.
    const rate = this.slow ? 0.6 : this.dizzy ? 0.85 : 1;
    if (this.element.playbackRate !== rate) this.element.playbackRate = rate;
  }

  // Sirenă pe două tonuri; level 0 o oprește.
  siren(level) {
    if (!this.context) return;
    if (!this.sirenGain) {
      if (level === 0) return;
      const { context } = this;
      this.sirenGain = context.createGain();
      this.sirenGain.gain.value = 0;
      const tone = context.createOscillator();
      tone.type = 'triangle';
      tone.frequency.value = 760;
      const swing = context.createOscillator();
      swing.type = 'square';
      swing.frequency.value = 0.9;
      const depth = context.createGain();
      depth.gain.value = 130;
      swing.connect(depth).connect(tone.frequency);
      tone.connect(this.sirenGain).connect(context.destination);
      tone.start();
      swing.start();
    }
    this.sirenGain.gain.setTargetAtTime(level, this.context.currentTime, 0.15);
  }

  // Replicile înregistrate în voci.html. Unde nu e nicio înregistrare, rămâne doar textul.
  async #loadVoices() {
    const folder = `${import.meta.env.BASE_URL}voices/`;
    try {
      const manifest = await (await fetch(`${folder}voices.json`, { cache: 'no-cache' })).json();
      await Promise.all(Object.entries(manifest).flatMap(([id, files]) => files.map(async (file) => {
        const data = await (await fetch(folder + file)).arrayBuffer();
        const clip = await polish(await this.context.decodeAudioData(data), id);
        this.#voices.set(id, [...(this.#voices.get(id) ?? []), clip]);
      })));
    } catch (error) {
      console.warn('Unele voci nu s-au încărcat:', error.message);
    }
  }

  hasVoice(id) {
    return this.#voices.has(id);
  }

  // Replicile importante o întrerup pe cea dinainte; celelalte așteaptă să fie liniște.
  say(id, important = false) {
    const clips = this.#voices.get(id);
    if (!clips || this.muted || this.context.state !== 'running') return;
    if (this.#speaking) {
      if (!important) return;
      this.#speaking.stop();
    }
    // Nu repetă aceeași variantă de două ori la rând.
    const fresh = clips.length > 1 ? clips.filter((clip) => clip !== this.#lastClip) : clips;
    const source = this.context.createBufferSource();
    source.buffer = this.#lastClip = fresh[Math.floor(Math.random() * fresh.length)];
    source.playbackRate.value = this.slow ? 0.75 : 1;
    source.connect(this.context.destination);
    source.onended = () => {
      if (this.#speaking !== source) return;
      this.#speaking = null;
      this.duck.gain.setTargetAtTime(1, this.context.currentTime, 0.2);
    };
    this.#speaking = source;
    this.duck.gain.setTargetAtTime(0.35, this.context.currentTime, 0.04); // muzica se dă la o parte
    source.start();
  }

  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem('chair-muted', this.muted ? '1' : '0'); } catch { /* fără salvare */ }
    if (!this.muted) this.start();
    this.#sync();
    return this.muted;
  }
}
