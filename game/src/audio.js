// Tiny WebAudio sound effects for Starlight Survey — generated beeps only, no files,
// so the game stays fully offline. Created lazily on the first user gesture.
export function createAudio() {
  let ctx = null;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
    } catch {
      return null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0) {
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, ac.currentTime + when);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + when + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(ac.currentTime + when);
      osc.stop(ac.currentTime + when + dur + 0.02);
    } catch {
      // Audio is a bonus; a failure never breaks the game.
    }
  }

  function unlock() {
    const ac = ensure();
    if (ac && ac.state === 'suspended') ac.resume().catch(() => {});
  }

  return {
    unlock,
    pickup() {
      tone(880, 0.09, 'sine', 0.12);
      tone(1320, 0.12, 'sine', 0.1, 0.06);
    },
    scan() {
      tone(523, 0.12, 'sine', 0.14);
      tone(659, 0.12, 'sine', 0.14, 0.1);
      tone(784, 0.2, 'sine', 0.14, 0.2);
    },
    hit() {
      tone(120, 0.25, 'square', 0.16);
      tone(70, 0.3, 'sawtooth', 0.12, 0.02);
    },
    dock() {
      tone(440, 0.1, 'sine', 0.1);
      tone(554, 0.14, 'sine', 0.1, 0.08);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'sine', 0.14, i * 0.13));
    },
    over() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'triangle', 0.14, i * 0.16));
    },
  };
}
