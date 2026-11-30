const fs = require('fs');
const path = require('path');

function createWavHeader(numSamples, sampleRate = 44100, numChannels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = numSamples * blockAlign;
  const buffer = Buffer.alloc(44);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);  // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(byteRate, 28);
  buffer.writeUInt16LE(blockAlign, 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  return buffer;
}

// 1. Generate Realistic Clapping (صقفة) + Celebratory Music (موسيقى)
function generateApplauseAndMusic() {
  const sampleRate = 44100;
  const duration = 3.6; // 3.6 seconds of celebration
  const numSamples = Math.floor(sampleRate * duration);
  const dataBuffer = Buffer.alloc(numSamples * 2);

  // Generate a collection of randomized clapping events
  // For realistic crowd applause, we have individual claps scattered randomly
  const claps = [];
  const clapRatePerSec = 45; // dense crowd clapping
  const totalClaps = Math.floor(clapRatePerSec * duration);

  for (let i = 0; i < totalClaps; i++) {
    const time = (i / clapRatePerSec) + (Math.random() - 0.5) * 0.05;
    if (time >= 0 && time < duration) {
      claps.push({
        time,
        amp: 0.35 + Math.random() * 0.45,
        decay: 0.025 + Math.random() * 0.02,
        freq: 1200 + Math.random() * 1400, // Hand resonance
      });
    }
  }

  // Musical Fanfare notes (Triumphant brass fanfare)
  const musicNotes = [
    { freq: 523.25, start: 0.0, end: 0.22, vol: 0.45 },   // C5
    { freq: 659.25, start: 0.15, end: 0.38, vol: 0.45 },  // E5
    { freq: 783.99, start: 0.28, end: 0.55, vol: 0.5 },   // G5
    { freq: 1046.50, start: 0.45, end: 1.4, vol: 0.6 },   // C6
    // High festive flourish
    { freq: 1318.51, start: 0.6, end: 1.8, vol: 0.5 },   // E6
    { freq: 1567.98, start: 0.8, end: 3.4, vol: 0.55 },  // G6
    // Full triumphant chord resolution (C - E - G - C)
    { freq: 523.25, start: 0.8, end: 3.4, vol: 0.35 },
    { freq: 659.25, start: 0.8, end: 3.4, vol: 0.35 },
    { freq: 783.99, start: 0.8, end: 3.4, vol: 0.4 },
    { freq: 1046.50, start: 0.8, end: 3.4, vol: 0.45 },
  ];

  // Helper arrays for simple noise filter
  let lastNoise = 0;

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    let sample = 0;

    // --- Layer A: Dense Rhythmic Applause & Clapping (صقفة) ---
    // Overall applause envelope: quick burst at t=0.05, peaks around 0.3-2.0, gentle fade
    const applauseMasterEnv = Math.min(1, t / 0.12) * Math.pow(Math.max(0, 1 - (t - 0.2) / 3.4), 0.7);

    // Continuous filtered crowd noise bed
    const rawNoise = (Math.random() * 2 - 1);
    // Bandpass-like filter for crowd presence (1kHz - 3kHz feel)
    lastNoise = 0.82 * lastNoise + 0.18 * rawNoise;
    sample += lastNoise * 0.14 * applauseMasterEnv;

    // Distinct hand-clap impulses
    for (let c = 0; c < claps.length; c++) {
      const clap = claps[c];
      if (t >= clap.time && t < clap.time + 0.05) {
        const dt = t - clap.time;
        // Fast snap attack + decay
        const snap = Math.exp(-dt / clap.decay);
        // Resonant hand-slap pop
        const pop = (Math.random() * 2 - 1) * Math.sin(2 * Math.PI * clap.freq * dt);
        sample += pop * snap * clap.amp * applauseMasterEnv * 0.38;
      }
    }

    // --- Layer B: Joyful Game-Show Fanfare Music (موسيقى احتفالية) ---
    for (const n of musicNotes) {
      if (t >= n.start && t <= n.end) {
        const noteT = t - n.start;
        const noteDur = n.end - n.start;
        const attack = Math.min(1, noteT / 0.02);
        const decay = Math.max(0, 1 - noteT / noteDur);
        const env = attack * Math.pow(decay, 1.2) * n.vol;

        // Brass + bells timbre (rich harmonic richness)
        const vibrato = 1 + 0.003 * Math.sin(2 * Math.PI * 5.5 * noteT);
        const f = n.freq * vibrato;
        const tone = 0.5 * Math.sin(2 * Math.PI * f * t) +
                     0.3 * Math.sin(2 * Math.PI * f * 2 * t) +
                     0.15 * Math.sin(2 * Math.PI * f * 3 * t) +
                     0.05 * Math.sin(2 * Math.PI * f * 4 * t);

        sample += tone * env * 0.42;
      }
    }

    // Gentle limiter / soft clipper
    sample = Math.max(-1, Math.min(1, sample * 0.75));
    const intSample = Math.floor(sample * 32767);
    dataBuffer.writeInt16LE(intSample, i * 2);
  }

  const header = createWavHeader(numSamples, sampleRate);
  return Buffer.concat([header, dataBuffer]);
}

const outDir = path.join(__dirname, '..', 'public', 'audio');
fs.writeFileSync(path.join(outDir, 'correct.wav'), generateApplauseAndMusic());

console.log('Successfully generated public/audio/correct.wav with realistic applause (صقفة) + celebratory music!');
