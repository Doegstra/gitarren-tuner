// Künstliche Gitarrentöne für die Tests.

/** Zufallszahlen mit festem Startwert, damit jeder Lauf gleich ist. */
export function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param {number} frequency
 * @param {number} sampleRate
 * @param {{partials: number[], noise?: number, decay?: number, damping?: number, stiffness?: number}} sound
 *   `damping`: Hohe Teiltöne klingen schneller ab, je Sekunde um damping · Frequenz².
 *   `stiffness`: Obertöne liegen wie bei echten Saiten etwas zu hoch.
 */
export function tone(frequency, sampleRate, sound, { length = 4096, seed = 1, level = 0.2 } = {}) {
  const { partials, noise = 0, decay = 0, damping = 0, stiffness = 0 } = sound;
  const rnd = random(seed);
  const parts = partials.map((amp, k) => {
    const f = frequency * (k + 1) * Math.sqrt((1 + stiffness * (k + 1) ** 2) / (1 + stiffness));
    return {
      amp,
      step: (2 * Math.PI * f) / sampleRate,
      phase: rnd() * 2 * Math.PI,
      fade: Math.exp((-damping * f * f) / sampleRate),
    };
  });
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    let v = 0;
    for (const part of parts) {
      v += part.amp * Math.sin(part.step * i + part.phase);
      part.amp *= part.fade;
    }
    out[i] = level * (v * Math.exp((-decay * i) / sampleRate) + noise * (rnd() * 2 - 1));
  }
  return out;
}

/** Angeschlagene Saite wie am Handymikrofon: steif, Höhen klingen schneller ab, Grundton schwach. */
export function pluck(frequency, sampleRate, { stiffness = 0.00012, decay = 0.6, ...options } = {}) {
  const partials = Array.from({ length: Math.min(30, Math.floor(8000 / frequency)) }, (_, k) => {
    const f = frequency * (k + 1);
    const mic = 1 / Math.sqrt(1 + (200 / f) ** 4);
    return (mic * Math.sin(Math.PI * (k + 1) * 0.17)) / (k + 1) / (1 + (f / 3000) ** 2);
  });
  return tone(frequency, sampleRate, { partials, stiffness, decay, damping: 8e-7 }, options);
}
