// Mikrofonzugriff über die Web Audio API.
import { windowSize } from './pitch.js';

/** So lange darf der Browser zum Starten oder Fortsetzen der Audioverarbeitung brauchen. */
const RESUME_MS = 3000;

/** Fehlercodes: 'insecure', 'denied', 'missing', 'busy', 'unknown'. */
export class MicrophoneError extends Error {
  constructor(code, cause) {
    super(code, { cause });
    this.code = code;
  }
}

const CODES = {
  NotAllowedError: 'denied',
  SecurityError: 'denied',
  NotFoundError: 'missing',
  NotReadableError: 'busy',
  AbortError: 'busy',
};

/** Wie context.resume(), aber mit Zeitlimit: Ohne Antippen bleibt es sonst in manchen Browsern hängen. */
async function resume(context) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Audio startet nicht')), RESUME_MS);
  });
  try {
    await Promise.race([context.resume(), limit]);
  } finally {
    clearTimeout(timer);
  }
}

export class Microphone {
  #stream = null;
  #context = null;
  #analyser = null;
  #time = null;
  #spectrum = null;
  #capture = null;

  /** @param {() => void} onLost wird aufgerufen, wenn das System das Mikrofon entzieht */
  constructor(onLost) {
    this.onLost = onLost;
    /** Erhält das Signal lückenlos: (block, firstFrame) => void */
    this.onBlock = null;
  }

  get running() {
    return this.#analyser !== null;
  }

  /** Kommen gerade neue Daten an? Bei einer Unterbrechung liefert der Analyser nur alte. */
  get live() {
    return this.#context?.state === 'running';
  }

  get sampleRate() {
    return this.#context.sampleRate;
  }

  async start() {
    this.stop();
    if (!navigator.mediaDevices?.getUserMedia) throw new MicrophoneError('insecure');
    // Noch während des Antippens anlegen, sonst bleibt der Kontext angehalten.
    const context = new AudioContext();
    let stream = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      await resume(context);
      this.#connect(context, stream);
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      context.close();
      this.#stream = this.#context = this.#analyser = this.#capture = null;
      throw new MicrophoneError(CODES[error.name] ?? 'unknown', error);
    }
  }

  #connect(context, stream) {
    const analyser = context.createAnalyser();
    analyser.fftSize = windowSize(context.sampleRate);
    analyser.minDecibels = -90;
    analyser.maxDecibels = -20;
    analyser.smoothingTimeConstant = 0.6;
    const source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    this.#stream = stream;
    this.#context = context;
    this.#analyser = analyser;
    this.#time = new Float32Array(analyser.fftSize);
    this.#spectrum = new Uint8Array(analyser.frequencyBinCount);
    this.#startCapture(context, source);
    stream.getAudioTracks()[0].addEventListener('ended', () => {
      if (this.#stream === stream) this.#lose();
    });
    context.addEventListener('statechange', () => this.#recover(context));
  }

  /** Das System hat die Audioverarbeitung angehalten, zum Beispiel für einen Anruf. */
  async #recover(context) {
    if (this.#context !== context || context.state === 'running') return;
    try {
      await resume(context);
    } catch {
      // Inzwischen kann die App im Hintergrund sein, dann ist das Mikrofon schon gestoppt.
      if (this.#context === context && !this.live) this.#lose();
    }
  }

  #lose() {
    this.stop();
    this.onLost();
  }

  /** Nur der Strobe-Modus braucht das. Klappt es nicht, läuft der Rest trotzdem. */
  async #startCapture(context, source) {
    try {
      await context.audioWorklet.addModule(new URL('./capture-worklet.js', import.meta.url));
      if (this.#context !== context) return;
      const node = new AudioWorkletNode(context, 'capture', { numberOfOutputs: 0 });
      node.port.onmessage = ({ data }) => {
        if (this.#context === context) this.onBlock?.(data.block, data.firstFrame);
      };
      source.connect(node);
      this.#capture = node; // Verweis halten, sonst darf der Browser den Knoten aufräumen.
    } catch (error) {
      console.warn('Strobe nicht verfügbar:', error);
    }
  }

  stop() {
    this.#stream?.getTracks().forEach((track) => track.stop());
    this.#context?.close();
    this.#stream = this.#context = this.#analyser = this.#capture = null;
  }

  /** Aktuelles Signal, −1 bis 1. */
  readWave() {
    this.#analyser.getFloatTimeDomainData(this.#time);
    return this.#time;
  }

  /** Aktuelles Spektrum, 0 bis 255 je Frequenzband. */
  readSpectrum() {
    this.#analyser.getByteFrequencyData(this.#spectrum);
    return this.#spectrum;
  }
}
