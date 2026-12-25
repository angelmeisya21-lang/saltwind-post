// Saltwind Post — tiny WebAudio sound: sea wash, gull cries and the post
// bell. No audio files; every sound is synthesised after the first input.
let context = null;
let muted = false;

/** Start the audio context (call from a user gesture). */
export function startAudio() {
  if (context || typeof window === 'undefined' || !window.AudioContext) return;
  context = new window.AudioContext();
  const length = context.sampleRate * 2;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.5;
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = context.createGain();
  gain.gain.value = 0.035;
  const swell = context.createOscillator();
  swell.frequency.value = 0.09;
  const swellGain = context.createGain();
  swellGain.gain.value = 0.02;
  swell.connect(swellGain);
  swellGain.connect(gain.gain);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(context.destination);
  source.start();
  swell.start();
}

function tone(freq, at, dur, type = 'sine', volume = 0.12) {
  if (!context || muted) return;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, context.currentTime + at);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + at + dur);
  osc.connect(gain);
  gain.connect(context.destination);
  osc.start(context.currentTime + at);
  osc.stop(context.currentTime + at + dur);
}

/** Sound for a game event: pickup, deliver, board, dock, shell, finish. */
export function playEvent(event) {
  if (event === 'pickup') { tone(660, 0, 0.16); tone(880, 0.1, 0.2); }
  else if (event === 'deliver') { tone(784, 0, 0.2); tone(988, 0.12, 0.2); tone(1319, 0.24, 0.34); }
  else if (event === 'board' || event === 'dock') { tone(392, 0, 0.25, 'triangle'); tone(523, 0.14, 0.3, 'triangle'); }
  else if (event === 'shell') tone(1568, 0, 0.14, 'sine', 0.07);
  else if (event === 'finish') [659, 784, 988, 1319, 1568].forEach((f, i) => tone(f, i * 0.16, 0.4));
}

/** Toggle mute; returns the new muted flag. */
export function toggleMute() {
  muted = !muted;
  return muted;
}
