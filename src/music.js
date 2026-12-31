// Patru melodii reggae/dub originale, generate din note; câte una pentru fiecare anotimp (ordinea din seasons.js).
// Acorduri: root = basul, notes = notele chitarei (MIDI).
// bass: [pas din 16, interval față de tonică, durată în pași]; melody: măsura -> [pas, nota MIDI, durată].
const SONGS = [
  { // reggae „one drop”
    bpm: 76,
    chords: [
      { root: 33, notes: [57, 60, 64, 67] }, { root: 38, notes: [57, 62, 66] },
      { root: 33, notes: [57, 60, 64, 67] }, { root: 38, notes: [57, 62, 66] },
      { root: 29, notes: [57, 60, 65] }, { root: 31, notes: [55, 59, 62] },
      { root: 28, notes: [55, 59, 64] }, { root: 33, notes: [57, 60, 64] },
    ],
    kick: [8], snare: [8], comp: [2, 6, 10, 14], echo: [14], compType: 'sawtooth', lead: 'square',
    bass: [
      [[0, 0, 3], [6, 7, 2], [8, 12, 2], [11, 10, 1], [12, 7, 3]],
      [[2, 0, 2], [4, 0, 2], [8, 7, 3], [12, 4, 2], [14, 2, 2]],
    ],
    melody: {
      1: [[4, 76, 3], [8, 74, 2], [10, 72, 2], [12, 69, 4]],
      3: [[2, 69, 2], [4, 72, 2], [6, 74, 5], [13, 78, 3]],
      5: [[0, 71, 3], [4, 74, 2], [6, 79, 4], [12, 76, 3]],
      7: [[4, 72, 2], [6, 71, 2], [8, 69, 7]],
    },
  },
  { // roots în minor, de toamnă
    bpm: 72,
    chords: [
      { root: 38, notes: [57, 62, 65] }, { root: 38, notes: [57, 62, 65] },
      { root: 31, notes: [55, 58, 62] }, { root: 33, notes: [57, 60, 64] },
      { root: 38, notes: [57, 62, 65] }, { root: 34, notes: [58, 62, 65] },
      { root: 36, notes: [55, 60, 64] }, { root: 38, notes: [57, 62, 65] },
    ],
    kick: [8], snare: [8], comp: [2, 6, 10, 14], echo: [14], compType: 'sawtooth', lead: 'square',
    bass: [
      [[0, 0, 2], [3, 0, 1], [4, 7, 3], [8, 12, 3], [12, 7, 2], [14, 0, 2]],
      [[4, 0, 2], [6, 0, 2], [10, 7, 2], [12, 0, 4]],
    ],
    melody: {
      0: [[4, 69, 2], [6, 74, 4], [12, 77, 3]],
      1: [[0, 76, 2], [2, 74, 6]],
      3: [[2, 72, 2], [4, 76, 4], [10, 74, 2], [12, 72, 3]],
      4: [[0, 74, 6]],
      6: [[2, 79, 3], [6, 76, 2], [8, 72, 4]],
      7: [[0, 74, 9]],
    },
  },
  { // dub rar, cu mult ecou, de iarnă
    bpm: 68,
    chords: [
      { root: 28, notes: [55, 59, 64] }, { root: 28, notes: [55, 59, 64] },
      { root: 33, notes: [57, 60, 64] }, { root: 28, notes: [55, 59, 64] },
      { root: 28, notes: [55, 59, 64] }, { root: 28, notes: [55, 59, 64] },
      { root: 31, notes: [55, 59, 62] }, { root: 38, notes: [57, 62, 66] },
    ],
    kick: [8], snare: [8], comp: [2, 10], echo: [2, 10], compType: 'sawtooth', lead: 'triangle',
    bass: [
      [[0, 0, 3], [4, 0, 1], [6, 3, 2], [8, 5, 2], [10, 7, 4]],
      [[0, 12, 2], [3, 10, 2], [6, 7, 3], [12, 0, 4]],
    ],
    melody: {
      1: [[4, 71, 2], [6, 74, 2], [8, 76, 3]],
      3: [[6, 79, 2], [8, 76, 5]],
      5: [[4, 76, 1], [6, 74, 1], [8, 71, 4]],
      7: [[2, 78, 3], [8, 74, 5]],
    },
  },
  { // steppers luminos, de primăvară
    bpm: 82,
    chords: [
      { root: 31, notes: [55, 59, 62] }, { root: 36, notes: [55, 60, 64] },
      { root: 31, notes: [55, 59, 62] }, { root: 38, notes: [57, 62, 66] },
      { root: 28, notes: [55, 59, 64] }, { root: 36, notes: [55, 60, 64] },
      { root: 38, notes: [57, 62, 66] }, { root: 31, notes: [55, 59, 62] },
    ],
    kick: [0, 4, 8, 12], snare: [8], comp: [2, 6, 10, 14], echo: [6], compType: 'sawtooth', lead: 'square',
    bass: [
      [[0, 0, 3], [4, 4, 2], [6, 7, 2], [8, 9, 3], [12, 7, 3]],
      [[0, 0, 2], [2, 0, 2], [6, 7, 2], [8, 12, 3], [12, 4, 2], [14, 2, 2]],
    ],
    melody: {
      0: [[2, 74, 2], [4, 79, 3], [8, 83, 4]],
      1: [[0, 84, 3], [4, 81, 2], [6, 79, 6]],
      3: [[2, 78, 2], [4, 81, 3], [8, 78, 2], [10, 74, 4]],
      5: [[2, 76, 2], [4, 79, 2], [6, 84, 5]],
      6: [[0, 81, 3], [4, 78, 2], [6, 74, 5]],
      7: [[0, 79, 8]],
    },
  },
];

const frequency = (midi) => 440 * 2 ** ((midi - 69) / 12);

export class Band {
  constructor(context) {
    this.context = context;
    this.detune = 0;
    this.output = context.createGain();
    this.output.gain.value = 0.32;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -10;
    limiter.ratio.value = 8;
    this.output.connect(limiter).connect(context.destination);

    // Ecou de tip dub pentru chitară și melodică.
    this.echo = context.createGain();
    this.echo.gain.value = 0.35;
    const delay = context.createDelay(1);
    this.delay = delay.delayTime;
    this.use(0);
    const feedback = context.createGain();
    feedback.gain.value = 0.38;
    const soften = context.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 1800;
    this.echo.connect(delay).connect(soften).connect(this.output);
    soften.connect(feedback).connect(delay);

    const length = context.sampleRate * 0.4;
    this.noise = context.createBuffer(1, length, context.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  }

  use(index) {
    this.song = SONGS[index];
    this.delay.value = 45 / this.song.bpm;
  }

  envelope(time, attack, hold, release, level, ...targets) {
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + attack);
    gain.gain.setValueAtTime(level, time + Math.max(attack, hold));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(attack, hold) + release);
    targets.forEach((target) => gain.connect(target));
    return gain;
  }

  tone(type, midi, time, length, cutoff, gain) {
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency(midi);
    oscillator.detune.value = this.detune;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    oscillator.connect(filter).connect(gain);
    oscillator.start(time);
    oscillator.stop(time + length);
    return oscillator;
  }

  hit(time, type, cutoff, length, level) {
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = cutoff;
    source.connect(filter).connect(this.envelope(time, 0.001, 0.002, length, level, this.output));
    source.start(time);
    source.stop(time + length + 0.05);
  }

  playStep(index, time, step) {
    const { song } = this;
    const bar = Math.floor(index / 16) % song.chords.length;
    const beat = index % 16;
    const chord = song.chords[bar];

    if (beat % 2 === 0) this.hit(time, 'highpass', 7500, beat % 4 === 2 ? 0.09 : 0.035, beat % 4 === 2 ? 0.16 : 0.1);
    if (song.kick.includes(beat)) {
      const kick = this.context.createOscillator();
      kick.frequency.setValueAtTime(125, time);
      kick.frequency.exponentialRampToValueAtTime(45, time + 0.12);
      kick.connect(this.envelope(time, 0.002, 0.03, 0.22, 0.75, this.output));
      kick.start(time);
      kick.stop(time + 0.3);
    }
    if (song.snare.includes(beat)) this.hit(time, 'bandpass', 1900, 0.09, 0.45);
    if (bar === 7 && beat >= 12) this.hit(time, 'bandpass', 700 + (15 - beat) * 260, 0.09, 0.3);

    for (const [at, interval, length] of song.bass[bar % song.bass.length]) {
      if (at !== beat) continue;
      const hold = length * step * 0.8;
      const gain = this.envelope(time, 0.012, hold, 0.08, 0.5, this.output);
      this.tone('triangle', chord.root + interval, time, hold + 0.12, 420, gain);
      this.tone('sine', chord.root + interval, time, hold + 0.12, 420, gain);
    }

    if (song.comp.includes(beat)) {
      const gain = this.envelope(time, 0.004, 0.035, 0.07, 0.085, this.output, ...(song.echo.includes(beat) ? [this.echo] : []));
      for (const note of chord.notes) this.tone(song.compType, note + 12, time, 0.14, 2400, gain);
    }

    for (const [at, midi, length] of song.melody[bar] ?? []) {
      if (at !== beat) continue;
      const hold = length * step * 0.85;
      const gain = this.envelope(time, 0.04, hold, 0.14, 0.1, this.output, this.echo);
      const voice = this.tone(song.lead, midi, time, hold + 0.2, song.lead === 'square' ? 1500 : 3500, gain);
      const vibrato = this.context.createOscillator();
      const depth = this.context.createGain();
      vibrato.frequency.value = 5.2;
      depth.gain.value = 14;
      vibrato.connect(depth).connect(voice.detune);
      vibrato.start(time);
      vibrato.stop(time + hold + 0.2);
    }
  }
}

function readMuted() {
  try { return localStorage.getItem('chair-muted') === '1'; } catch { return false; }
}

export class Music {
  muted = readMuted();
  dizzy = false;
  slow = false; // în norul verde muzica se lungește
  song = 0; // melodia dorită; se schimbă la începutul măsurii următoare
  #playing = 0;
  #index = 0;
  #next = 0;

  // Browserul permite sunetul abia după prima atingere sau tastă.
  start() {
    window.speechSynthesis?.getVoices(); // lista de voci se încarcă în fundal
    if (this.context || this.muted) return;
    this.context = new AudioContext();
    this.band = new Band(this.context);
    this.#next = this.context.currentTime + 0.08;
    setInterval(() => this.#schedule(), 25);
    document.addEventListener('visibilitychange', () => this.#sync());
    this.#sync();
  }

  #sync() {
    if (!this.context) return;
    if (this.muted || document.hidden) this.context.suspend();
    else this.context.resume();
  }

  #schedule() {
    if (this.context.state !== 'running') return;
    const now = this.context.currentTime;
    if (this.#next < now) this.#next = now + 0.05;
    // Amețit de ciuperci, muzica se târăște și coboară.
    this.band.detune = this.slow ? -500 : this.dizzy ? -220 : 0;
    while (this.#next < now + 0.15) {
      if (this.#index % 16 === 0 && this.#playing !== this.song) {
        this.#playing = this.song;
        this.band.use(this.song);
        this.#index = 0;
      }
      const { bpm, chords } = this.band.song;
      const step = 60 / (bpm * (this.slow ? 0.55 : this.dizzy ? 0.79 : 1)) / 4;
      this.band.playStep(this.#index, this.#next, step);
      this.#index = (this.#index + 1) % (16 * chords.length);
      this.#next += step;
    }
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
