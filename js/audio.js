// Mikrofonzugriff über die Web Audio API.
import { windowSize } from './pitch.js';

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

export class Microphone {
  #stream = null;
  #context = null;
  #analyser = null;
  #time = null;
  #spectrum = null;

  /** @param {() => void} onLost wird aufgerufen, wenn das System das Mikrofon entzieht */
  constructor(onLost) {
    this.onLost = onLost;
  }

  get running() {
    return this.#analyser !== null;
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
      await context.resume();
    } catch (error) {
      stream?.getTracks().forEach((track) => track.stop());
      context.close();
      throw new MicrophoneError(CODES[error.name] ?? 'unknown', error);
    }

    const analyser = context.createAnalyser();
    analyser.fftSize = windowSize(context.sampleRate);
    analyser.minDecibels = -90;
    analyser.maxDecibels = -20;
    analyser.smoothingTimeConstant = 0.6;
    const source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    stream.getAudioTracks()[0].addEventListener('ended', () => {
      if (this.#stream !== stream) return;
      this.stop();
      this.onLost();
    });

    this.#stream = stream;
    this.#context = context;
    this.#analyser = analyser;
    this.#time = new Float32Array(analyser.fftSize);
    this.#spectrum = new Uint8Array(analyser.frequencyBinCount);
  }

  stop() {
    this.#stream?.getTracks().forEach((track) => track.stop());
    this.#context?.close();
    this.#stream = this.#context = this.#analyser = null;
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
