// =====================================================================
//  Sonidos sencillos hechos con WebAudio (no usa archivos de sonido)
// =====================================================================
let audio = null;
let volumen = 0.6;
let silencio = false;

function iniciarAudio() {
  if (!audio && (window.AudioContext || window.webkitAudioContext)) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
  }
  return audio;
}

// Un pitido: frecuencia, duración, forma de onda, volumen, frecuencia final y espera
function tono(freq, dur, tipo = 'square', vol = 0.08, hasta = 0, espera = 0) {
  if (silencio || !iniciarAudio()) return;
  const t0 = audio.currentTime + espera;
  const osc = audio.createOscillator();
  const fuerza = audio.createGain();
  osc.type = tipo;
  osc.frequency.setValueAtTime(freq, t0);
  if (hasta) osc.frequency.exponentialRampToValueAtTime(hasta, t0 + dur);
  fuerza.gain.setValueAtTime(vol * volumen, t0);
  fuerza.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(fuerza);
  fuerza.connect(audio.destination);
  osc.start(t0);
  osc.stop(t0 + dur);
}

// Un golpe de ruido (explosiones, disparos fuertes)
function ruido(dur, vol = 0.2) {
  tono(100, dur, 'sawtooth', vol, 30);
  tono(60, dur, 'square', vol / 2, 20);
}

const SONIDOS = {
  shoot: () => tono(880, 0.09, 'square', 0.07, 300),
  rifle: () => tono(1100, 0.07, 'square', 0.07, 420),
  shotgun: () => ruido(0.15, 0.2),
  burst: () => tono(1000, 0.06, 'square', 0.06, 500),
  empty: () => tono(180, 0.06),
  jump: () => tono(300, 0.14, 'square', 0.07, 620),
  djump: () => tono(480, 0.14, 'triangle', 0.1, 900),
  dash: () => tono(240, 0.12, 'sawtooth', 0.07, 700),
  hit: () => tono(260, 0.07, 'square', 0.08, 140),
  kill: () => ruido(0.18, 0.2),
  hurt: () => tono(200, 0.25, 'sawtooth', 0.15, 60),
  pickup: () => { tono(660, 0.07); tono(990, 0.1, 'square', 0.08, 0, 0.06); },
  chip: () => { tono(880, 0.06, 'triangle', 0.1); tono(1320, 0.1, 'triangle', 0.1, 0, 0.05); },
  terminal: () => { tono(520, 0.08); tono(780, 0.08, 'square', 0.07, 0, 0.08); },
  good: () => { tono(523, 0.1); tono(659, 0.1, 'square', 0.09, 0, 0.1); tono(784, 0.18, 'square', 0.09, 0, 0.2); },
  bad: () => tono(220, 0.16, 'sawtooth', 0.1, 150),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tono(f, 0.22, 'square', 0.1, 0, i * 0.13)),
  checkpoint: () => { tono(600, 0.1, 'triangle', 0.1); tono(900, 0.16, 'triangle', 0.1, 0, 0.09); },
  shield: () => tono(150, 0.12, 'triangle', 0.1, 120),
  boom: () => ruido(0.5, 0.3),
  click: () => tono(700, 0.04, 'square', 0.05),
  die: () => { tono(400, 0.4, 'sawtooth', 0.12, 50); ruido(0.3, 0.15); },
};

const Sound = {
  play(nombre) { try { SONIDOS[nombre](); } catch (e) { /* sin audio */ } },
  resume() { if (iniciarAudio() && audio.state === 'suspended') audio.resume().catch(() => {}); },
  setVolume(v) { volumen = v; },
  setMuted(m) { silencio = !!m; },
};
