// Prelucrarea vocilor ca în studio. Fișierele înregistrate rămân neatinse.

const SEMITONES = 3; // cât de sus e urcată vocea
const TAIL = 0.45; // secunde pentru ecou, după ultimul cuvânt
const LOUDNESS = 0.2; // volumul mediu al vorbirii, la fel pentru toate clipurile
const OUTSIDE = ['politie', 'miros', 'arestat']; // polițistul strigă: ecou mai puternic

function filter(context, type, frequency, gain = 0, q = 0.9) {
  const node = context.createBiquadFilter();
  Object.assign(node, { type });
  node.frequency.value = frequency;
  node.gain.value = gain;
  node.Q.value = q;
  return node;
}

function compressor(context, threshold, ratio, attack, release) {
  const node = context.createDynamicsCompressor();
  Object.assign(node.threshold, { value: threshold });
  Object.assign(node.ratio, { value: ratio });
  Object.assign(node.attack, { value: attack });
  Object.assign(node.release, { value: release });
  node.knee.value = 8;
  return node;
}

// Căldură: rotunjește vârfurile și adaugă armonice, ca vocea să treacă peste muzică.
function warmth(context) {
  const node = context.createWaveShaper();
  node.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.8) / Math.tanh(1.8));
  node.oversample = '4x';
  return node;
}

function room(context) {
  const length = Math.round(context.sampleRate * 0.35);
  const impulse = context.createBuffer(1, length, context.sampleRate);
  const data = impulse.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
  const node = context.createConvolver();
  node.buffer = impulse;
  return node;
}

const chain = (...nodes) => nodes.reduce((from, to) => from.connect(to));

function level(context, value) {
  const node = context.createGain();
  node.gain.value = value;
  return node;
}

// Lungește sunetul de `ratio` ori fără să-i schimbe tonul (WSOLA): bucăți scurte,
// suprapuse acolo unde undele se potrivesc cel mai bine.
export function stretch(samples, ratio, rate) {
  const hop = Math.round(rate * 0.02);
  const search = Math.round(rate * 0.01);
  const out = new Float32Array(Math.ceil(samples.length * ratio) + 2 * hop);
  const at = (i) => (i >= 0 && i < samples.length ? samples[i] : 0);
  let previous = 0;
  for (let n = 0; n * hop < samples.length * ratio; n++) {
    let start = Math.round((n * hop) / ratio);
    if (n > 0) {
      const wanted = previous + hop; // continuarea firească a bucății dinainte
      let best = -Infinity;
      const center = start;
      for (let shift = -search; shift <= search; shift++) {
        let match = 0;
        let energy = 1e-6;
        for (let k = 0; k < hop; k += 3) {
          const v = at(center + shift + k);
          match += v * at(wanted + k);
          energy += v * v;
        }
        const score = match / Math.sqrt(energy);
        if (score > best) {
          best = score;
          start = center + shift;
        }
      }
    }
    for (let k = 0; k < 2 * hop; k++) {
      const fade = n === 0 && k < hop ? 1 : 0.5 - 0.5 * Math.cos((Math.PI * k) / hop);
      out[n * hop + k] += at(start + k) * fade;
    }
    previous = start;
  }
  return out.subarray(0, Math.ceil(samples.length * ratio));
}

// Volumul vorbirii, fără pauze.
export function loudness(samples, rate) {
  const size = Math.round(rate * 0.03);
  const frames = [];
  for (let i = 0; i + size <= samples.length; i += size) {
    let sum = 0;
    for (let k = i; k < i + size; k++) sum += samples[k] ** 2;
    frames.push(sum / size);
  }
  const top = Math.max(...frames, 0);
  const speech = frames.filter((e) => e > top * 0.01);
  return Math.sqrt(speech.reduce((a, b) => a + b, 0) / (speech.length || 1));
}

export async function polish(clip, id) {
  const rate = clip.sampleRate;
  const context = new OfflineAudioContext(1, clip.length + Math.round(rate * TAIL), rate);
  const source = context.createBufferSource();
  // Întâi mai lung, apoi redat mai repede: tonul urcă, durata rămâne aceeași.
  const ratio = 2 ** (SEMITONES / 12);
  const longer = stretch(clip.getChannelData(0), ratio, rate);
  source.buffer = context.createBuffer(1, longer.length, rate);
  source.buffer.copyToChannel(longer, 0);
  source.playbackRate.value = ratio;
  const voice = chain(
    source,
    filter(context, 'highpass', 150, 0, 0.54), // două trepte: taie bubuitul
    filter(context, 'highpass', 150, 0, 1.31),
    filter(context, 'peaking', 300, -7), // scoate sunetul de cutie
    compressor(context, -30, 4, 0.004, 0.14), // aduce șoaptele lângă strigăte
    filter(context, 'peaking', 2800, 7, 0.8), // claritate
    filter(context, 'highshelf', 5200, 7), // aer
    warmth(context),
    compressor(context, -10, 12, 0.001, 0.08),
  );
  voice.connect(context.destination);

  const outside = OUTSIDE.includes(id);
  chain(voice, room(context), level(context, outside ? 0.14 : 0.08), context.destination);
  const delay = context.createDelay(0.5);
  delay.delayTime.value = outside ? 0.13 : 0.07;
  chain(voice, delay, filter(context, 'lowpass', 2600), level(context, outside ? 0.24 : 0.1), context.destination);

  source.start();
  const result = await context.startRendering();
  const samples = result.getChannelData(0);
  const gain = LOUDNESS / (loudness(samples, rate) || 1);
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i] * gain;
    const over = Math.abs(v) - 0.65;
    samples[i] = over > 0 ? Math.sign(v) * (0.65 + 0.3 * Math.tanh(over / 0.3)) : v; // limitator moale
  }
  return result;
}
