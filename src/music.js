// Muzica de fundal, sirena și vocea poliției. Autorii melodiilor sunt în CREDITS.md.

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
  #positions = new Map(); // fiecare melodie continuă de unde a rămas

  // Browserul permite sunetul abia după prima atingere sau tastă.
  start() {
    window.speechSynthesis?.getVoices(); // lista de voci se încarcă în fundal
    if (this.context || this.muted) return;
    const context = new AudioContext();
    this.context = context;
    // Un singur element pentru toate melodiile: telefoanele îl deblochează o dată, la atingere.
    this.element = new Audio();
    this.element.loop = true;
    this.element.preservesPitch = false; // încetinită, coboară ca un disc
    this.gain = context.createGain();
    this.gain.gain.value = 0;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -8;
    limiter.ratio.value = 10;
    context.createMediaElementSource(this.element).connect(this.gain).connect(limiter).connect(context.destination);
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

  // Vocea dispozitivului: română dacă există, altfel una cu pronunție apropiată.
  say(text) {
    if (this.muted || !('speechSynthesis' in window)) return;
    const voices = speechSynthesis.getVoices();
    const voice = ['ro', 'it', 'es', ''].map((lang) => voices.find((v) => v.lang.toLowerCase().startsWith(lang))).find(Boolean);
    if (!voice) return;
    const speech = new SpeechSynthesisUtterance(text);
    speech.voice = voice;
    speech.lang = voice.lang;
    speech.rate = 1.1;
    speech.pitch = 0.7;
    speechSynthesis.cancel();
    speechSynthesis.speak(speech);
  }

  toggle() {
    this.muted = !this.muted;
    try { localStorage.setItem('chair-muted', this.muted ? '1' : '0'); } catch { /* fără salvare */ }
    if (this.muted) window.speechSynthesis?.cancel();
    else this.start();
    this.#sync();
    return this.muted;
  }
}
