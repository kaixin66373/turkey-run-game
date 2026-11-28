// All sound is synthesized with WebAudio: no audio files, no network. The context is
// created lazily on the first user gesture (browsers block audio before that), and every
// effect is a short oscillator/noise envelope.
export function createAudio() {
  let context = null;
  let muted = false;
  let musicTimer = null;

  function ensure() {
    if (!context) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(freq, dur, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, volume = 0.2, delay = 0, lowpass = 1200) {
    const ac = ensure();
    if (!ac || muted) return;
    const t0 = ac.currentTime + delay;
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start(t0);
  }

  // A light, cheerful music-box loop while running: C major pentatonic, one note a
  // beat. Started on play, stopped on pause / end.
  const MELODY = [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440];
  let beat = 0;
  function startMusic() {
    if (musicTimer !== null) return;
    beat = 0;
    musicTimer = window.setInterval(() => {
      if (muted) return;
      tone(MELODY[beat % MELODY.length], 0.22, 'triangle', 0.05);
      beat += 1;
    }, 300);
  }
  function stopMusic() {
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    /** Call from any user gesture so the context is allowed to start. */
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) stopMusic();
      return muted;
    },
    jump() {
      tone(280, 0.16, 'sine', 0.14, 620);
    },
    slide() {
      noise(0.12, 0.1, 0, 900);
    },
    corn() {
      tone(880, 0.09, 'sine', 0.14);
      tone(1318, 0.12, 'sine', 0.12, null, 0.07);
    },
    nearMiss() {
      noise(0.18, 0.12, 0, 2400);
      tone(1200, 0.1, 'sine', 0.06, 1800);
    },
    hit() {
      noise(0.22, 0.25, 0, 700);
      tone(140, 0.25, 'sawtooth', 0.16, 60);
    },
    spotted() {
      tone(660, 0.1, 'square', 0.07);
      tone(660, 0.1, 'square', 0.07, null, 0.14);
    },
    hide() {
      tone(392, 0.1, 'sine', 0.1);
      tone(523.25, 0.14, 'sine', 0.1, null, 0.08);
    },
    stage() {
      tone(523.25, 0.12, 'triangle', 0.12);
      tone(659.25, 0.12, 'triangle', 0.12, null, 0.1);
      tone(783.99, 0.2, 'triangle', 0.12, null, 0.2);
    },
    win() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.25, 'triangle', 0.14, null, i * 0.13));
    },
    lose() {
      [392, 349.23, 311.13, 261.63].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.09, null, i * 0.16));
    },
    startMusic,
    stopMusic,
  };
}
