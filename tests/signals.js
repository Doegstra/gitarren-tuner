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
 * @param {{partials: number[], noise?: number, decay?: number, stiffness?: number}} sound
 *   `stiffness`: Obertöne liegen wie bei echten Saiten etwas zu hoch.
 */
export function tone(frequency, sampleRate, sound, { length = 4096, seed = 1, level = 0.2 } = {}) {
  const { partials, noise = 0, decay = 0, stiffness = 0 } = sound;
  const rnd = random(seed);
  const parts = partials.map((amp, k) => ({
    amp,
    step: (2 * Math.PI * frequency * (k + 1) * Math.sqrt((1 + stiffness * (k + 1) ** 2) / (1 + stiffness))) / sampleRate,
    phase: rnd() * 2 * Math.PI,
  }));
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    let v = 0;
    for (const { amp, step, phase } of parts) v += amp * Math.sin(step * i + phase);
    out[i] = level * (v * Math.exp((-decay * i) / sampleRate) + noise * (rnd() * 2 - 1));
  }
  return out;
}
