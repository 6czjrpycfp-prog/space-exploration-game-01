// Synthesized sound: no audio files, everything is WebAudio oscillators and filtered noise.
// Created on the first user gesture; silent until then, and M toggles it off.

export function createAudio() {
  let ctx = null;
  let master = null;
  let thrustNodes = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, vol, filterFreq) {
    if (!ensure() || muted) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol || 0.25, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.35;
      if (thrustNodes) thrustNodes.gain.gain.value = muted ? 0 : 0.05;
      return muted;
    },
    isMuted() { return muted; },
    scanTick() { tone(880, 0.08, 'sine', 0.08); },
    scanDone() { tone(660, 0.12, 'sine', 0.2); setTimeout(() => tone(990, 0.2, 'sine', 0.2), 90); },
    pickup() { tone(1180, 0.1, 'triangle', 0.18, 1560); },
    hit() { noiseBurst(0.25, 0.4, 700); tone(110, 0.25, 'sawtooth', 0.25, 55); },
    flareWarn() { tone(440, 0.3, 'square', 0.12); setTimeout(() => tone(440, 0.3, 'square', 0.12), 320); },
    dock() { tone(520, 0.15, 'sine', 0.15); setTimeout(() => tone(780, 0.2, 'sine', 0.15), 120); },
    win() {
      const notes = [523, 659, 784, 1047];
      notes.forEach((n, i) => setTimeout(() => tone(n, 0.35, 'triangle', 0.22), i * 140));
    },
    over() {
      const notes = [392, 330, 262, 196];
      notes.forEach((n, i) => setTimeout(() => tone(n, 0.4, 'sawtooth', 0.15), i * 180));
    },
    thrustStart() {
      if (!ensure() || muted || thrustNodes) return;
      const len = ctx.sampleRate;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 420;
      const g = ctx.createGain();
      g.gain.value = 0.05;
      src.connect(filter); filter.connect(g); g.connect(master);
      src.start();
      thrustNodes = { src, gain: g };
    },
    thrustStop() {
      if (!thrustNodes) return;
      try { thrustNodes.src.stop(); } catch { /* already stopped */ }
      thrustNodes = null;
    },
  };
}
