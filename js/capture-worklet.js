// Läuft im Audio-Thread und reicht das Signal lückenlos und durchnummeriert weiter.
const BLOCK = 1024;

class CaptureProcessor extends AudioWorkletProcessor {
  #block = new Float32Array(BLOCK);
  #used = 0;

  process([input]) {
    const samples = input[0];
    if (!samples) {
      this.#used = 0;
      return true;
    }
    for (let i = 0; i < samples.length; i++) {
      this.#block[this.#used++] = samples[i];
      if (this.#used === BLOCK) {
        this.port.postMessage({ block: this.#block, firstFrame: currentFrame + i + 1 - BLOCK }, [this.#block.buffer]);
        this.#block = new Float32Array(BLOCK);
        this.#used = 0;
      }
    }
    return true;
  }
}

registerProcessor('capture', CaptureProcessor);
