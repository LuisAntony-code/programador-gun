// =====================================================================
//  BugBlaster: la lógica del juego (el dibujo está en render.js)
//  Idea central: los PODERES del robot son el código que el jugador
//  resuelve en las terminales (más munición, escopeta, ráfaga, dash...).
// =====================================================================
const T = 32; // tamaño de una casilla
const ANCHO = 960, ALTO = 544; // tamaño de la pantalla
const GRAVEDAD = 1500, VELOCIDAD = 215, SALTO = 585;

const DIFICULTAD = {
  facil: { dmg: 0.6, hp: 0.7, spd: 0.85 },
  normal: { dmg: 1, hp: 1, spd: 1 },
  dificil: { dmg: 1.4, hp: 1.3, spd: 1.12 },
};
// Armas: cadencia, munición que gasta, velocidad de la bala, daño y duración
const ARMAS = {
  pistola: { cd: 0.28, coste: 1, vel: 580, dano: 1, vida: 0.85 },
  rifle: { cd: 0.15, coste: 1, vel: 780, dano: 1.2, vida: 1 },
  escopeta: { cd: 0.6, coste: 2, vel: 540, dano: 1, vida: 0.28 },
};
// Enemigos del mapa: tipo, ancho, alto, vida, velocidad
const ENEMIGOS = { w: ['walker', 26, 22, 2, 55], l: ['looper', 30, 20, 3, 70], f: ['flyer', 24, 24, 2, 70], s: ['shooter', 28, 28, 3, 0] };

// Los poderes salen de los retos resueltos
function computePowers(resueltos) {
  const lo = (id) => resueltos.has(id);
  return {
    ammoMax: lo('w1a') ? 12 : 6, hpMax: lo('w1b') ? 120 : 100, energyMax: lo('w1c') ? 75 : 0,
    shotgun: lo('w2a'), rifle: lo('w2b'), shield: lo('w2c'),
    burst: lo('w3c') ? 5 : lo('w3a') ? 3 : 0, dash: lo('w4a'), doubleJump: lo('w4b'), crit: lo('w4c'),
  };
}
// Código que se "instala" al resolver cada reto
const POWER_TEXT = {
  w1a: ['municion = 12', 'Tu cargador ahora guarda 12 balas.'],
  w1b: ['vida = 120', 'Tu armadura aguanta 120 puntos de vida.'],
  w1c: ['energia = 75', 'Nuevo medidor de energía para tus habilidades.'],
  w2a: ['if distancia < 3: arma = "escopeta"', '¡Cambio automático a escopeta con enemigos cerca!'],
  w2b: ['else: arma = "rifle"', 'Con enemigos lejos, tu robot usa el rifle (más rápido).'],
  w2c: ['if vida < 30: escudo = True', 'Con poca vida se activa un escudo que reduce el daño a la mitad.'],
  w3a: ['for i in range(3): disparar()', 'Ráfaga de 3 disparos con F (cuesta 25 de energía).'],
  w3b: ['contador = contador + 1', '¡Bucle roto! Los bichos-gusano ya no reaparecen.'],
  w3c: ['for n in range(1, 6): disparar()', 'Ráfaga mejorada: ¡5 disparos!'],
  w4a: ['saludar()  →  dash()', 'DASH con Shift: te vuelves invulnerable un instante (20 de energía).'],
  w4b: ['def salto(): ...', 'DOBLE SALTO: pulsa saltar otra vez en el aire.'],
  w4c: ['danio(base, critico)', 'Golpes críticos: 20% de tus disparos hacen doble daño.'],
};

// Pequeñas ayudas
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const azar = (min, max) => min + Math.random() * (max - min);
const choca = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const mantenida = (...teclas) => teclas.some((t) => G.keys.has(t));
const pulsada = (...teclas) => teclas.some((t) => G.pressed.has(t));

// Todo el estado del juego vive aquí
const G = {
  settings: { action: 'normal', code: 0, assist: false, shake: true },
  solved: new Set(), // retos resueltos
  adapt: 0, // sube si el jugador va bien, baja si necesita ayuda
  state: 'idle', // idle | play | challenge | complete
  ts: 1, // velocidad del tiempo (baja mientras se hackea)
  time: 0, acc: 0, last: 0, shake: 0, paused: false,
  keys: new Set(), pressed: new Set(),
  mouse: { x: ANCHO / 2, y: ALTO / 2, down: false, rdown: false },
  aimMode: 'mouse',
  cam: { x: 0, y: 0 },
  toasts: [],
  hooks: {}, // lo que la aplicación nos presta: openChallenge, saveProgress, onComplete
};
G.powers = computePowers(G.solved);
G.canvas = document.getElementById('game');
G.ctx = G.canvas.getContext('2d');

// ---------------------------------------------------------------------
// Teclado y ratón
// ---------------------------------------------------------------------
function activarControles() {
  const escribiendo = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName);
  window.addEventListener('keydown', (e) => {
    if (escribiendo() || G.state !== 'play') return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) G.pressed.add(e.code);
    G.keys.add(e.code);
    if (e.code === 'KeyJ' || e.code === 'KeyL') G.aimMode = 'key';
    Sound.resume();
  });
  window.addEventListener('keyup', (e) => G.keys.delete(e.code));
  window.addEventListener('blur', () => { G.keys.clear(); G.mouse.down = G.mouse.rdown = false; });
  const lienzo = G.canvas;
  const moverRaton = (e) => {
    const r = lienzo.getBoundingClientRect();
    G.mouse.x = (e.clientX - r.left) * (ANCHO / r.width);
    G.mouse.y = (e.clientY - r.top) * (ALTO / r.height);
    G.aimMode = 'mouse';
  };
  lienzo.addEventListener('mousemove', moverRaton);
  lienzo.addEventListener('mousedown', (e) => {
    moverRaton(e);
    Sound.resume();
    if (e.button === 0) G.mouse.down = true;
    if (e.button === 2) G.mouse.rdown = true;
    e.preventDefault();
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) G.mouse.down = false; if (e.button === 2) G.mouse.rdown = false; });
  lienzo.addEventListener('contextmenu', (e) => e.preventDefault());
}
activarControles();

// ---------------------------------------------------------------------
// Empezar un mundo: leer el mapa y crear todo lo que hay en él
// ---------------------------------------------------------------------
G.start = function (indice) {
  const mundo = Levels.WORLDS[indice];
  const nivel = mundo.level;
  Object.assign(G, {
    worldIdx: indice, world: mundo, W: nivel.width, Hh: nivel.height, levelW: nivel.width * T,
    grid: nivel.rows.map((fila) => fila.split('')), gate: new Set(),
    enemies: [], bullets: [], ebullets: [], parts: [], pops: [], pickups: [], terminals: [], checkpoints: [],
    portal: null, boss: null, arena: nivel.arena ? { ...nivel.arena, active: false } : null,
    runSolved: new Set(), chips: 0, chipTotal: 0, deaths: 0, kills: 0, hintsUsed: 0, solutionsUsed: 0, attempts: 0,
    bossDead: false, loopBroken: false, runTime: 0, toasts: [],
    banner: { t: 3.2, text: mundo.name, sub: `Mundo ${mundo.id} · ${mundo.concept}` },
    act: DIFICULTAD[G.settings.action] || DIFICULTAD.normal,
  });
  const idsTerminal = mundo.terminals.slice();
  const idsSecretos = mundo.bonus.slice();

  for (let x = 0; x < G.W; x++) {
    for (let y = 0; y < G.Hh; y++) {
      const c = G.grid[y][x];
      if (!'PTbCEwflsBoah'.includes(c)) continue;
      G.grid[y][x] = '.';
      const px = x * T, suelo = (y + 1) * T; // posición y borde inferior de la casilla
      if (c === 'P') G.start0 = { x: px + 6, y: suelo - 28 };
      else if (c === 'T' || c === 'b') {
        const id = c === 'T' ? idsTerminal.shift() : idsSecretos.shift();
        G.terminals.push({ x: px, y: suelo - 44, w: 32, h: 44, id, ch: Challenges.byId[id], solved: false, bonus: c === 'b', boss: c === 'T' && idsTerminal.length === 0 });
        if (c === 'b') G.chipTotal++;
      } else if (c === 'C') G.checkpoints.push({ x: px, y: suelo - 48, w: 32, h: 48, on: false, sx: px + 6, sy: suelo - 28 });
      else if (c === 'E') G.portal = { x: px - 8, y: suelo - 80, w: 48, h: 80, open: false };
      else if (c === 'B') crearJefe(px - 10, suelo);
      else if (c === 'o') { G.pickups.push({ t: 'chip', x: px + 8, y: y * T + 8, w: 16, h: 16, ph: Math.random() * 6 }); G.chipTotal++; }
      else if (c === 'a') G.pickups.push({ t: 'ammo', x: px + 6, y: suelo - 18, w: 20, h: 16, ph: Math.random() * 6 });
      else if (c === 'h') G.pickups.push({ t: 'hp', x: px + 6, y: suelo - 18, w: 20, h: 18, ph: Math.random() * 6 });
      else crearEnemigo(ENEMIGOS[c], px + (c === 'f' ? 4 : 0), c === 'f' ? y * T + 4 : suelo);
    }
  }
  G.terminals.sort((a, b) => a.x - b.x);
  G.signs = nivel.signs.map((s) => ({ x: s.x * T, y: (s.row + 1) * T, text: s.text }));

  G.powers = computePowers(G.solved);
  G.p = {
    x: G.start0.x, y: G.start0.y, w: 20, h: 28, vx: 0, vy: 0, onGround: false, face: 1, aim: 0, anim: 0,
    coyote: 0, jumpBuf: 0, djUsed: false, dropT: 0, inv: 0, shootCd: 0, dashT: 0, dashCd: 0, burstQ: [], burstT: 0,
    hp: G.powers.hpMax, ammo: G.powers.ammoMax, ammoAcc: 0, energy: G.powers.energyMax, dead: false, deadT: 0,
  };
  G.checkpoint = { x: G.start0.x, y: G.start0.y };
  G.cam.x = clamp(G.p.x - ANCHO / 2, 0, G.levelW - ANCHO);
  G.state = 'play'; G.ts = 1; G.paused = false; G.acc = 0;
  G.keys.clear(); G.pressed.clear();
  aviso(`Mundo ${mundo.id}: ${mundo.concept}`, mundo.theme.accent);
};

function crearEnemigo([tipo, w, h, vida, vel], x, suelo) {
  const hp = vida * G.act.hp;
  G.enemies.push({ type: tipo, x, y: suelo - h, w, h, hp, maxhp: hp, vx: 0, vy: 0, dir: Math.random() < 0.5 ? -1 : 1, spd: vel * G.act.spd, home: { x, y: suelo - h }, t: Math.random() * 5, dead: false, respawn: 0, flash: 0, cd: azar(0.5, 2), tele: 0 });
}
function crearJefe(x, suelo) {
  const def = G.world.boss, hp = def.hp * G.act.hp;
  G.boss = { type: 'boss', style: def.style, name: def.name, color: def.color, x, y: suelo - 54, w: 52, h: 54, vx: 0, vy: 0, hp, maxhp: hp, shield: true, active: false, dead: false, dir: -1, t: 0, atk: 2, dashT: 0, tele: 0, flash: 0, hop: 5, spawnT: 6, burst: 0, burstT: 0, home: { x, y: suelo - 54 } };
  G.enemies.push(G.boss);
}

// ---------------------------------------------------------------------
// Utilidades: mapa, avisos y efectos
// ---------------------------------------------------------------------
G.tileAt = function (tx, ty) {
  if (tx < 0 || tx >= G.W) return '#'; // los lados del mapa son paredes
  if (ty < 0 || ty >= G.Hh) return '.';
  return G.grid[ty][tx];
};
function aviso(texto, color = '#fff') {
  G.toasts.push({ text: texto, t: 3.2, color });
  if (G.toasts.length > 4) G.toasts.shift();
}
function popup(x, y, texto, color = '#fff', grande = false) { G.pops.push({ x, y, text: texto, color, t: 0.9, big: grande }); }
function chispas(x, y, color, cantidad, fuerza, gravedad = 600) {
  for (let i = 0; i < cantidad; i++) {
    const ang = Math.random() * Math.PI * 2, vel = azar(fuerza * 0.3, fuerza);
    G.parts.push({ x, y, vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel - fuerza * 0.2, life: azar(0.3, 0.7), max: 0.7, color, size: azar(2, 5), grav: gravedad });
  }
}
const temblor = (n) => { if (G.settings.shake) G.shake = Math.max(G.shake, n); };

// Mueve un cuerpo y lo frena contra bloques. Devuelve si tocó pared o suelo
function mover(e, dt) {
  const res = { pared: false, suelo: false };
  e.onGround = false;
  // 1) horizontal
  const dirX = Math.sign(e.vx);
  e.x += e.vx * dt;
  for (let ty = Math.floor(e.y / T); ty <= Math.floor((e.y + e.h - 0.01) / T); ty++) {
    for (let tx = Math.floor(e.x / T); tx <= Math.floor((e.x + e.w - 0.01) / T); tx++) {
      if (G.tileAt(tx, ty) === '#' && dirX) { e.x = dirX > 0 ? tx * T - e.w : (tx + 1) * T; e.vx = 0; res.pared = true; }
    }
  }
  // 2) vertical (las plataformas «=» solo frenan al caer desde arriba)
  const dirY = Math.sign(e.vy), yAntes = e.y;
  e.y += e.vy * dt;
  for (let ty = Math.floor(e.y / T); ty <= Math.floor((e.y + e.h - 0.01) / T); ty++) {
    for (let tx = Math.floor(e.x / T); tx <= Math.floor((e.x + e.w - 0.01) / T); tx++) {
      const c = G.tileAt(tx, ty);
      const sobrePlataforma = c === '=' && dirY >= 0 && !(e.dropT > 0) && yAntes + e.h <= ty * T + 1.5 && e.y + e.h >= ty * T;
      if ((c === '#' && dirY) || sobrePlataforma) {
        if (dirY < 0) e.y = (ty + 1) * T; else { e.y = ty * T - e.h; res.suelo = true; }
        e.vy = 0;
      }
    }
  }
  e.onGround = res.suelo;
  return res;
}

// ---------------------------------------------------------------------
// Bucle principal
// ---------------------------------------------------------------------
G.frame = function (ahora) {
  const real = Math.min(0.1, (ahora - (G.last || ahora)) / 1000);
  G.last = ahora;
  if (!G.paused && G.state !== 'idle') {
    G.acc += real;
    for (let n = 0; G.acc >= 1 / 60 && n < 5; n++) { G.update(1 / 60); G.acc -= 1 / 60; } // pasos de tiempo fijos
  }
  if (G.state !== 'idle') G.render();
};

G.update = function (dtReal) {
  const dt = dtReal * G.ts;
  G.time += dtReal;
  if (G.state === 'complete') { actualizarEfectos(dt); G.pressed.clear(); return; }
  G.runTime += dtReal;
  if (G.banner) G.banner.t -= dtReal;
  G.toasts.forEach((t) => { t.t -= dtReal; });
  G.toasts = G.toasts.filter((t) => t.t > 0);

  if (G.state === 'play') actualizarJugador(dt); else G.p.vx = 0;
  actualizarEnemigos(dt);
  actualizarBalas(dt);
  actualizarObjetos(dt);
  revisarMundo();
  actualizarEfectos(dt);
  moverCamara(dt);
  G.pressed.clear();
  if (G.mouse.rdown) G.pressed.add('Mouse2');
};

// ---------------------------------------------------------------------
// El jugador
// ---------------------------------------------------------------------
// Hacia dónde apunta (con el modo asistido se pega al enemigo más cercano a la mira)
function apuntar() {
  const p = G.p, ox = p.x + p.w / 2, oy = p.y + 14;
  if (G.aimMode !== 'mouse') return p.face > 0 ? 0 : Math.PI;
  let ang = Math.atan2(G.mouse.y + G.cam.y - oy, G.mouse.x + G.cam.x - ox);
  if (G.settings.assist) {
    let mejor = 0.45;
    for (const e of G.enemies) {
      if (e.dead || (e.type === 'boss' && !e.active)) continue;
      const a = Math.atan2(e.y + e.h / 2 - oy, e.x + e.w / 2 - ox);
      const dif = Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang)));
      if (dif < mejor && Math.hypot(e.x - ox, e.y - oy) < 520) { mejor = dif; ang = a; }
    }
  }
  return ang;
}
// Distancia al enemigo más cercano (en píxeles)
function enemigoMasCercano() {
  const p = G.p;
  return Math.min(Infinity, ...G.enemies.filter((e) => !e.dead && !(e.type === 'boss' && !e.active)).map((e) => Math.hypot(e.x + e.w / 2 - p.x - p.w / 2, e.y + e.h / 2 - p.y - p.h / 2)));
}
// El arma cambia sola según la distancia (esto es el «if» que el jugador programó)
function armaActual() {
  if (G.powers.shotgun && enemigoMasCercano() / T < 3) return 'escopeta';
  return G.powers.rifle ? 'rifle' : 'pistola';
}
const escudoActivo = () => G.powers.shield && G.p.hp < 30;

function actualizarJugador(dt) {
  const p = G.p, pw = G.powers;
  if (p.dead) { p.deadT -= dt; if (p.deadT <= 0) reaparecer(); return; }
  const dir = (mantenida('KeyD', 'ArrowRight') ? 1 : 0) - (mantenida('KeyA', 'ArrowLeft') ? 1 : 0);
  const saltoMantenido = mantenida('KeyW', 'ArrowUp', 'Space'), saltoPulsado = pulsada('KeyW', 'ArrowUp', 'Space');

  // Temporizadores
  if (p.onGround) { p.coyote = 0.1; p.djUsed = false; } else p.coyote -= dt; // «coyote»: se puede saltar un instante tras salir del borde
  p.jumpBuf = saltoPulsado ? 0.12 : p.jumpBuf - dt; // se recuerda el salto pulsado un instante antes de aterrizar
  p.inv = Math.max(0, p.inv - dt); p.shootCd = Math.max(0, p.shootCd - dt);
  p.dashCd = Math.max(0, p.dashCd - dt); p.dropT = Math.max(0, p.dropT - dt); p.anim += dt;

  if (p.dashT > 0) { // durante el dash no hay gravedad
    p.dashT -= dt; p.vy = 0;
    if (Math.random() < 0.6) G.parts.push({ x: p.x + 10, y: p.y + 14, vx: 0, vy: 0, life: 0.25, max: 0.25, color: '#9ff', size: 6, grav: 0 });
    if (p.dashT <= 0) p.vx *= 0.35;
  } else {
    // Moverse: acelerar hacia la velocidad deseada
    const meta = dir * VELOCIDAD, acel = (dir ? (p.onGround ? 2400 : 1500) : (p.onGround ? 2800 : 500)) * dt;
    p.vx = p.vx < meta ? Math.min(meta, p.vx + acel) : Math.max(meta, p.vx - acel);
    p.vy = Math.min(900, p.vy + GRAVEDAD * dt);
    // Saltar
    if (p.jumpBuf > 0 && p.coyote > 0) {
      p.vy = -SALTO; p.jumpBuf = 0; p.coyote = 0; Sound.play('jump');
      chispas(p.x + 10, p.y + 28, '#9bd', 5, 90, 200);
    } else if (saltoPulsado && !p.onGround && pw.doubleJump && !p.djUsed) { // doble salto
      p.vy = -SALTO * 0.92; p.djUsed = true; Sound.play('djump');
      chispas(p.x + 10, p.y + 28, '#ffd36b', 10, 140, 100);
    }
    if (!saltoMantenido && p.vy < -230) p.vy = -230; // soltar el botón = salto más corto
    // Bajar de una plataforma con ↓
    if (pulsada('KeyS', 'ArrowDown') && p.onGround && G.tileAt(Math.floor((p.x + p.w / 2) / T), Math.floor((p.y + p.h + 1) / T)) === '=') { p.dropT = 0.22; p.y += 2; }
  }

  // Apuntar, disparar y usar habilidades
  if (G.aimMode === 'mouse') p.face = G.mouse.x + G.cam.x >= p.x + p.w / 2 ? 1 : -1; else if (dir) p.face = dir;
  p.aim = apuntar();
  if (G.mouse.down || G.keys.has('KeyJ')) disparar();
  if (pulsada('KeyF', 'KeyL', 'Mouse2') && pw.burst) empezarRafaga();
  if (pulsada('ShiftLeft', 'ShiftRight', 'KeyK') && pw.dash) empezarDash(dir);
  if (pulsada('KeyE', 'Enter')) usarTerminal();
  if (p.burstQ.length && (p.burstT -= dt) <= 0) { p.burstQ.pop(); p.burstT = 0.08; crearBala(p.aim, 720, 1.3, 0.9, 'burst'); Sound.play('burst'); }

  // Se recargan solas la munición y la energía
  if (p.ammo < pw.ammoMax) { p.ammoAcc += dt * 1.6; if (p.ammoAcc >= 1) { p.ammo++; p.ammoAcc -= 1; } } else p.ammoAcc = 0;
  if (pw.energyMax) p.energy = Math.min(pw.energyMax, p.energy + 7 * dt);

  mover(p, dt);
  if (p.y > G.Hh * T + 60) matarJugador(); // cayó al vacío
  // Pinchos
  for (let ty = Math.floor(p.y / T); ty <= Math.floor((p.y + p.h) / T); ty++) {
    for (let tx = Math.floor(p.x / T); tx <= Math.floor((p.x + p.w) / T); tx++) {
      if (G.tileAt(tx, ty) === '^' && choca(p, { x: tx * T + 4, y: ty * T + 14, w: 24, h: 18 })) { herirJugador(20, tx * T + 16); if (!p.dead) p.vy = -330; }
    }
  }
}

function crearBala(ang, vel, dano, vida, tipo) {
  const p = G.p, critico = G.powers.crit && Math.random() < 0.2;
  G.bullets.push({ x: p.x + p.w / 2 + Math.cos(ang) * 14, y: p.y + 14 + Math.sin(ang) * 14, vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel, life: vida, dmg: critico ? dano * 2 : dano, crit: critico, kind: tipo });
  G.parts.push({ x: p.x + p.w / 2 + Math.cos(ang) * 14, y: p.y + 14 + Math.sin(ang) * 14, vx: 0, vy: 0, life: 0.1, max: 0.1, color: '#fff7a8', size: 6, grav: 0 });
}
function disparar() {
  const p = G.p;
  if (p.shootCd > 0) return;
  const nombre = armaActual(), arma = ARMAS[nombre];
  if (p.ammo < arma.coste) {
    p.shootCd = 0.18; Sound.play('empty');
    if (G.time - (G.sinBalas || -9) > 1.5) { popup(p.x + 10, p.y - 8, 'sin munición…', '#ff9'); G.sinBalas = G.time; }
    return;
  }
  p.ammo -= arma.coste; p.shootCd = arma.cd;
  if (nombre === 'escopeta') { // 5 perdigones en abanico
    for (let i = -2; i <= 2; i++) crearBala(p.aim + i * 0.13 + azar(-0.03, 0.03), arma.vel * azar(0.9, 1.1), arma.dano, arma.vida, 'pellet');
    Sound.play('shotgun'); temblor(3); p.vx -= Math.cos(p.aim) * 60;
  } else { crearBala(p.aim, arma.vel, arma.dano, arma.vida, nombre); Sound.play(nombre === 'rifle' ? 'rifle' : 'shoot'); }
}
function empezarRafaga() {
  const p = G.p;
  if (p.burstQ.length) return;
  if (p.energy < 25) return popup(p.x + 10, p.y - 8, 'poca energía', '#9cf');
  p.energy -= 25; p.burstQ = new Array(G.powers.burst).fill(1); p.burstT = 0;
}
function empezarDash(dir) {
  const p = G.p;
  if (p.dashCd > 0 || p.dashT > 0) return;
  if (p.energy < 20) return popup(p.x + 10, p.y - 8, 'poca energía', '#9cf');
  p.energy -= 20; p.dashT = 0.17; p.dashCd = 0.45; p.inv = Math.max(p.inv, 0.3); p.vx = (dir || p.face) * 560; p.vy = 0;
  Sound.play('dash');
}

function herirJugador(dano, desdeX) {
  const p = G.p;
  if (p.dead || p.inv > 0 || p.dashT > 0 || G.state === 'complete') return;
  let d = dano * G.act.dmg * (G.settings.assist ? 0.3 : 1);
  if (escudoActivo()) { d *= 0.5; Sound.play('shield'); }
  p.hp -= d; p.inv = 1;
  p.vx = (desdeX < p.x + p.w / 2 ? 1 : -1) * 220; p.vy = -260; // empujón
  popup(p.x + 10, p.y - 4, '-' + Math.ceil(d), '#ff6b6b');
  chispas(p.x + 10, p.y + 14, '#ff6b6b', 8, 160);
  Sound.play('hurt'); temblor(6);
  if (p.hp <= 0) { if (G.settings.assist) p.hp = 1; else matarJugador(); }
}
function matarJugador() {
  const p = G.p;
  if (p.dead) return;
  Object.assign(p, { dead: true, deadT: 1.1, hp: 0, vx: 0, vy: 0 });
  G.deaths++;
  chispas(p.x + 10, p.y + 14, '#5ad1ff', 26, 300);
  Sound.play('die'); temblor(10);
}
function reaparecer() {
  const p = G.p;
  Object.assign(p, { x: G.checkpoint.x, y: G.checkpoint.y, vx: 0, vy: 0, hp: G.powers.hpMax, ammo: G.powers.ammoMax, energy: G.powers.energyMax, inv: 1.5, dead: false, burstQ: [], dashT: 0 });
  G.ebullets = []; G.bullets = [];
  if (G.arena && G.arena.active) reiniciarJefe();
  aviso('Reiniciando desde el último checkpoint', '#9cf');
}

// ---------------------------------------------------------------------
// Enemigos y jefe
// ---------------------------------------------------------------------
function actualizarEnemigos(dt) {
  const p = G.p;
  for (const e of G.enemies) {
    if (e.type === 'boss') { actualizarJefe(e, dt); continue; }
    if (e.dead) { // los bichos-gusano reaparecen hasta que el jugador «rompe el bucle»
      if (e.type === 'looper' && !G.loopBroken && e.respawn > 0 && (e.respawn -= dt) <= 0) {
        Object.assign(e, { dead: false, hp: e.maxhp, x: e.home.x, y: e.home.y, vx: 0, vy: 0 });
        chispas(e.x + 15, e.y + 10, '#8f8', 10, 120);
      }
      continue;
    }
    e.t += dt; e.flash = Math.max(0, e.flash - dt);
    const px = p.x + p.w / 2, py = p.y + p.h / 2, ex = e.x + e.w / 2, ey = e.y + e.h / 2;
    if (e.type === 'walker' || e.type === 'looper') {
      const cerca = Math.abs(px - ex) < 260 && Math.abs(py - ey) < 90 && !p.dead;
      if (cerca) e.dir = px > ex ? 1 : -1;
      e.vx = e.dir * e.spd * (cerca ? 1.35 : 1);
      e.vy = Math.min(900, e.vy + GRAVEDAD * dt);
      const res = mover(e, dt);
      // Da la vuelta ante una pared, un borde o unos pinchos
      const frente = Math.floor((e.dir > 0 ? e.x + e.w + 3 : e.x - 3) / T);
      const suelo = G.tileAt(frente, Math.floor((e.y + e.h + 3) / T));
      if (e.onGround && (res.pared || suelo === '.' || suelo === '^' || G.tileAt(frente, Math.floor((e.y + e.h - 4) / T)) === '^')) { e.dir *= -1; e.x += e.dir * 3; }
      if (e.y > G.Hh * T + 60) e.dead = true;
    } else if (e.type === 'flyer') {
      if (Math.abs(px - ex) < 340 && !p.dead) { e.x += Math.sign(px - ex) * e.spd * dt; e.y += clamp(py - 20 - ey, -1, 1) * 38 * dt; }
      e.y += Math.sin(e.t * 2.4) * 22 * dt;
      e.x = clamp(e.x, T, G.levelW - T - e.w);
      e.y = clamp(e.y, 0, (G.Hh - 4) * T);
      e.dir = px > ex ? 1 : -1;
    } else if (e.type === 'shooter') {
      e.cd -= dt;
      const enRango = Math.abs(px - ex) < 440 && Math.abs(py - ey) < 240 && !p.dead;
      e.tele = enRango && e.cd < 0.35 ? e.cd : 0; // se ilumina antes de disparar
      if (enRango && e.cd <= 0) {
        e.cd = 2.1 / G.act.spd;
        const ang = Math.atan2(py - ey, px - ex);
        G.ebullets.push({ x: ex, y: ey - 4, vx: Math.cos(ang) * 190 * G.act.spd, vy: Math.sin(ang) * 190 * G.act.spd, life: 3, dmg: 10, r: 5, color: '#ff7a59' });
        Sound.play('shoot');
      }
      e.dir = px > ex ? 1 : -1;
    }
    if (!p.dead && choca(p, { x: e.x + 3, y: e.y + 3, w: e.w - 6, h: e.h - 6 })) herirJugador(e.type === 'flyer' ? 10 : 12, ex);
  }
}

G.damageEnemy = function (e, dano, critico) {
  if (e.dead) return;
  if (e.type === 'boss' && (e.shield || !e.active)) { // el escudo del jefe no recibe daño
    if (G.time - (e.avisoEscudo || -9) > 1.4) { popup(e.x + e.w / 2, e.y - 6, e.active ? '¡Escudo! Hackea la terminal' : '…', '#9cf'); e.avisoEscudo = G.time; }
    Sound.play('shield'); chispas(e.x + e.w / 2, e.y + e.h / 2, '#6cf', 3, 100, 0);
    return;
  }
  e.hp -= dano; e.flash = 0.1; Sound.play('hit');
  popup(e.x + e.w / 2, e.y - 2, critico ? '¡CRÍTICO! ' + dano.toFixed(1) : dano.toFixed(1), critico ? '#ffd36b' : '#fff', critico);
  if (e.hp <= 0) matarEnemigo(e);
};
function matarEnemigo(e) {
  e.dead = true; G.kills++;
  const cx = e.x + e.w / 2;
  chispas(cx, e.y + e.h / 2, e.type === 'flyer' ? '#cfe8ff' : '#ff6b6b', 16, 240);
  Sound.play('kill'); temblor(4);
  if (e.type === 'looper' && !G.loopBroken) e.respawn = 4.5;
  if (e.type === 'boss') return;
  const r = Math.random(); // a veces deja munición o un botiquín
  if (r < 0.4) G.pickups.push({ t: r < 0.28 ? 'ammo' : 'hp', x: cx - 10, y: e.y + e.h - 18, w: 20, h: r < 0.28 ? 16 : 18, ph: 0 });
}

function activarArena() {
  const a = G.arena;
  a.active = true;
  for (let y = 0; y < 14; y++) { G.grid[y][a.x0] = '#'; G.gate.add(y * 10000 + a.x0); } // se cierra la puerta
  G.boss.active = true; G.boss.atk = 1.6;
  G.banner = { t: 2.6, text: G.boss.name, sub: 'JEFE · ' + (G.boss.shield ? 'tiene un escudo: ¡hackea su terminal!' : 'sin escudo') };
  temblor(6);
}
function abrirPuerta() {
  for (let y = 0; y < 14; y++) G.grid[y][G.arena.x0] = '.';
  G.gate.clear();
}
function reiniciarJefe() {
  const b = G.boss;
  G.arena.active = false;
  abrirPuerta();
  Object.assign(b, { active: false, hp: b.maxhp, x: b.home.x, y: b.home.y, vx: 0, vy: 0, dashT: 0, tele: 0, burst: 0 });
  G.enemies = G.enemies.filter((e) => !e.delJefe);
}

// El jefe se mueve, salta y ataca según su estilo (uno por mundo)
function actualizarJefe(b, dt) {
  b.flash = Math.max(0, b.flash - dt);
  if (b.dead) return;
  b.vy = Math.min(900, b.vy + GRAVEDAD * dt);
  if (!b.active) { b.vx = 0; mover(b, dt); return; }
  const p = G.p, a = G.arena, vel = G.act.spd;
  const px = p.x + p.w / 2, py = p.y + p.h / 2, ex = b.x + b.w / 2, ey = b.y + b.h / 2;
  const hacia = Math.atan2(py - ey, px - ex);
  const bala = (ang, v, color) => { G.ebullets.push({ x: ex, y: ey, vx: Math.cos(ang) * v * vel, vy: Math.sin(ang) * v * vel, life: 4, dmg: 15, r: 7, color }); Sound.play('shoot'); };
  b.t += dt; b.atk -= dt; b.hop -= dt;

  // Movimiento: embiste, se prepara para embestir, o mantiene la distancia
  if (b.dashT > 0) { b.dashT -= dt; b.vx = b.dir * 400 * vel; }
  else if (b.tele > 0) { b.tele -= dt; b.vx = 0; if (b.tele <= 0) { b.dashT = 0.75; b.dir = px > ex ? 1 : -1; Sound.play('dash'); } }
  else { b.dir = px > ex ? 1 : -1; b.vx = (Math.abs(px - ex) > 230 ? b.dir : -b.dir * 0.4) * 70 * vel; }
  if (b.hop <= 0 && b.onGround) { b.vy = -520; b.hop = azar(4, 6); }

  // Ataques
  if (b.style === 'var' && b.atk <= 0) { b.atk = 1.7 / vel; bala(hacia, 190, '#ff7a90'); } // una bola
  if (b.style === 'cond' && b.atk <= 0) { b.atk = 2 / vel; [-1, 0, 1].forEach((i) => bala(hacia + i * 0.32, 185, '#ffb347')); } // 3 balas en abanico
  if (b.style === 'func' && b.atk <= 0) { // embestida o abanico de 5
    b.atk = 3.2 / vel;
    if (Math.random() < 0.5 && b.onGround) b.tele = 0.6; else [-2, -1, 0, 1, 2].forEach((i) => bala(hacia + i * 0.26, 190, '#d7a2ff'));
  }
  if (b.style === 'loop') { // ráfaga de 3 y gusanos que reaparecen
    if (b.atk <= 0) { b.atk = 2.6 / vel; b.burst = 3; b.burstT = 0; }
    if (b.burst > 0 && (b.burstT -= dt) <= 0) { b.burstT = 0.22; b.burst--; bala(hacia, 230, '#9dff6b'); }
    if ((b.spawnT -= dt) <= 0 && G.enemies.filter((e) => e.delJefe && !e.dead).length < 2) {
      b.spawnT = 9;
      crearEnemigo(ENEMIGOS.l, b.x + 10, b.y + b.h);
      Object.assign(G.enemies[G.enemies.length - 1], { delJefe: true, hp: 2 * G.act.hp, maxhp: 2 * G.act.hp, spd: 80 * G.act.spd, home: { x: b.x, y: b.y } });
    }
  }
  mover(b, dt);
  b.x = clamp(b.x, (a.x0 + 1) * T, (a.x1 - 1) * T - b.w);
  if (b.dashT > 0 && (b.x <= (a.x0 + 1) * T + 1 || b.x >= (a.x1 - 1) * T - b.w - 1)) b.dashT = 0;
  if (!p.dead && choca(p, { x: b.x + 4, y: b.y + 4, w: b.w - 8, h: b.h - 8 })) herirJugador(20, ex);
}

function derrotarJefe() {
  const b = G.boss;
  b.dead = G.bossDead = true;
  chispas(b.x + b.w / 2, b.y + b.h / 2, b.color, 60, 380);
  chispas(b.x + b.w / 2, b.y + b.h / 2, '#fff', 30, 260);
  Sound.play('boom'); temblor(16);
  G.enemies.forEach((e) => { if (e.delJefe && !e.dead) matarEnemigo(e); });
  G.ebullets = [];
  for (let i = 0; i < 3; i++) G.pickups.push({ t: 'chip', x: b.x + 10 + i * 14, y: b.y + 10, w: 16, h: 16, ph: i });
  G.chipTotal += 3;
  G.banner = { t: 2.5, text: '¡' + b.name + ' derrotado!', sub: 'Cruza el portal para terminar el mundo' };
  abrirPuerta();
  G.refreshPortal();
}
// El portal se abre con las 3 terminales hackeadas y el jefe derrotado
G.refreshPortal = function () {
  G.portal.open = G.terminals.filter((t) => !t.bonus).every((t) => t.solved) && G.bossDead;
};

// ---------------------------------------------------------------------
// Balas, objetos y cosas del mundo
// ---------------------------------------------------------------------
function actualizarBalas(dt) {
  const p = G.p;
  for (const b of G.bullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (G.tileAt(Math.floor(b.x / T), Math.floor(b.y / T)) === '#') { b.life = 0; chispas(b.x, b.y, '#ffe9a0', 3, 90, 0); continue; }
    for (const e of G.enemies) {
      if (e.dead || b.life <= 0 || b.x < e.x - 2 || b.x > e.x + e.w + 2 || b.y < e.y - 2 || b.y > e.y + e.h + 2) continue;
      G.damageEnemy(e, b.dmg, b.crit);
      if (e.type === 'boss' && !e.shield && e.hp <= 0 && !G.bossDead) derrotarJefe();
      b.life = 0;
    }
  }
  G.bullets = G.bullets.filter((b) => b.life > 0);
  for (const b of G.ebullets) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (G.tileAt(Math.floor(b.x / T), Math.floor(b.y / T)) === '#') { b.life = 0; chispas(b.x, b.y, b.color, 3, 80, 0); }
    else if (!p.dead && b.x > p.x && b.x < p.x + p.w && b.y > p.y && b.y < p.y + p.h) { herirJugador(b.dmg, b.x - b.vx); b.life = 0; }
  }
  G.ebullets = G.ebullets.filter((b) => b.life > 0);
}

function actualizarObjetos(dt) {
  const p = G.p;
  for (const k of G.pickups) {
    k.ph += dt * 3;
    if (p.dead || !choca(p, k)) continue;
    if (k.t === 'chip') { G.chips++; Sound.play('chip'); chispas(k.x + 8, k.y + 8, '#ffd36b', 8, 120, 0); popup(k.x, k.y - 6, '+chip', '#ffd36b'); k.got = true; }
    else if (k.t === 'ammo' && p.ammo < G.powers.ammoMax) { p.ammo = Math.min(G.powers.ammoMax, p.ammo + 5); Sound.play('pickup'); popup(k.x, k.y - 6, '+munición', '#ffe27a'); k.got = true; }
    else if (k.t === 'hp' && p.hp < G.powers.hpMax) { p.hp = Math.min(G.powers.hpMax, p.hp + 30); Sound.play('pickup'); popup(k.x, k.y - 6, '+vida', '#7dff9b'); k.got = true; }
  }
  G.pickups = G.pickups.filter((k) => !k.got);
}

function revisarMundo() {
  const p = G.p;
  if (p.dead) return;
  for (const c of G.checkpoints) {
    if (c.on || !choca(p, c)) continue;
    c.on = true; G.checkpoint = { x: c.sx, y: c.sy };
    Sound.play('checkpoint'); aviso('Checkpoint guardado', '#7df9ff'); chispas(c.x + 16, c.y + 10, '#7df9ff', 14, 160, 0);
  }
  if (G.arena && !G.arena.active && !G.bossDead && p.x > (G.arena.x0 + 4) * T) activarArena();
  if (G.portal && G.state === 'play' && choca(p, G.portal)) {
    if (G.portal.open) G.completeLevel();
    else if (G.time - (G.avisoPortal || -9) > 2.5) {
      G.avisoPortal = G.time;
      const faltan = G.terminals.filter((t) => !t.bonus && !t.solved).length;
      aviso(faltan ? `El portal está bloqueado: faltan ${faltan} terminal(es) por hackear` : 'El portal se abre al derrotar al jefe', '#ff9');
    }
  }
  // ¿Hay una terminal cerca?
  G.nearTerminal = G.terminals.find((t) => Math.abs(t.x + 16 - (p.x + p.w / 2)) < 52 && Math.abs(t.y + 22 - (p.y + p.h / 2)) < 56) || null;
}

function actualizarEfectos(dt) {
  for (const q of G.parts) { q.life -= dt; q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
  G.parts = G.parts.filter((q) => q.life > 0).slice(-400);
  G.pops.forEach((q) => { q.t -= dt; q.y -= 28 * dt; });
  G.pops = G.pops.filter((q) => q.t > 0);
  G.shake = Math.max(0, G.shake - dt * 30);
}
function moverCamara(dt) {
  const p = G.p;
  let meta = p.x + p.w / 2 - ANCHO / 2 + p.face * 40 + clamp(p.vx, -200, 200) * 0.15;
  if (G.arena && G.arena.active && !G.bossDead) meta = ((G.arena.x0 + G.arena.x1) * T) / 2 - ANCHO / 2; // en la arena la cámara se queda quieta
  meta = clamp(meta, 0, Math.max(0, G.levelW - ANCHO));
  G.cam.x += (meta - G.cam.x) * Math.min(1, dt * 7);
}

// ---------------------------------------------------------------------
// Terminales: aquí se conecta el juego con los retos de código
// ---------------------------------------------------------------------
function usarTerminal() {
  const t = G.nearTerminal;
  if (!t) return;
  if (t.solved) return aviso('Esta terminal ya está hackeada ✓', '#7dff9b');
  G.openChallenge(t);
}

// Dificultad del reto: la elegida por el jugador, ajustada si va muy bien o muy mal
G.effectiveSkill = () => clamp(G.settings.code + (G.adapt >= 2 ? 1 : G.adapt <= -2 ? -1 : 0), 0, 2);

G.openChallenge = function (terminal) {
  G.state = 'challenge';
  G.ts = G.settings.assist ? 0 : 0.15; // el juego se ralentiza (o se pausa) mientras se hackea
  Sound.play('terminal');
  G.hooks.openChallenge(terminal.ch, {
    skill: G.effectiveSkill(), world: G.world,
    done(resultado) {
      G.state = 'play'; G.ts = 1; G.keys.clear(); G.pressed.clear();
      G.hintsUsed += resultado.hints || 0; G.attempts += resultado.attempts || 0;
      if (resultado.solved) G.onSolved(terminal, resultado);
    },
  });
};

// El jugador resolvió un reto: se instala el poder
G.onSolved = function (t, r) {
  t.solved = true; t.usedSolution = !!r.usedSolution;
  G.runSolved.add(t.id); G.solved.add(t.id);
  if (r.usedSolution) G.solutionsUsed++;
  // Dificultad adaptativa: sin ayudas sube, con muchas ayudas baja
  if (r.usedSolution || r.attempts >= 4) G.adapt = clamp(G.adapt - 1, -3, 3);
  else if (r.attempts <= 1 && !r.hints) G.adapt = clamp(G.adapt + 1, -3, 3);
  if (G.hooks.saveProgress) G.hooks.saveProgress(t.id, r, G.adapt);

  const antes = G.powers, p = G.p;
  G.powers = computePowers(G.solved);
  p.hp = Math.min(G.powers.hpMax, Math.max(p.hp, G.powers.hpMax * 0.6) + G.powers.hpMax - antes.hpMax);
  p.ammo = G.powers.ammoMax;
  if (G.powers.energyMax > antes.energyMax) p.energy = G.powers.energyMax;
  Sound.play('good'); chispas(t.x + 16, t.y + 12, '#7dff9b', 24, 220, 0); temblor(5);

  if (t.bonus) { G.chips++; popup(t.x, t.y - 12, '+chip secreto', '#ffd36b', true); }
  else if (POWER_TEXT[t.id]) {
    aviso('✔ Instalado: ' + POWER_TEXT[t.id][0], '#7dff9b');
    aviso(POWER_TEXT[t.id][1], '#cfe');
    if (t.id === 'w3b') { G.loopBroken = true; G.enemies.forEach((e) => { e.respawn = 0; }); } // ¡bucle roto!
  }
  if (t.boss && G.boss) { // al hackear la terminal del jefe se rompe su escudo
    G.boss.shield = false;
    chispas(G.boss.x + 26, G.boss.y + 27, '#6cf', 40, 320, 0);
    Sound.play('boom'); aviso('¡Escudo del jefe roto! ¡Dispárale!', '#ffd36b');
  }
  G.refreshPortal();
};

// Fin del nivel: estrellas = ★ completar, ★★ sin ver soluciones, ★★★ todos los chips y la terminal secreta
G.completeLevel = function () {
  if (G.state === 'complete') return;
  G.state = 'complete';
  Sound.play('win');
  const obligatorias = G.terminals.filter((t) => !t.bonus);
  const sinSoluciones = obligatorias.every((t) => !t.usedSolution);
  const todo = G.chips >= G.chipTotal && G.terminals.filter((t) => t.bonus).every((t) => t.solved);
  G.report = {
    world: G.world.id, stars: 1 + (sinSoluciones ? 1 : 0) + (todo ? 1 : 0), chips: G.chips, chipTotal: G.chipTotal,
    deaths: G.deaths, kills: G.kills, time: G.runTime, hints: G.hintsUsed, solutions: G.solutionsUsed, noSolutions: sinSoluciones, allChips: todo,
    installed: obligatorias.map((t) => ({ id: t.id, title: t.ch.title })), sample: G.world.sample,
  };
  if (G.hooks.onComplete) G.hooks.onComplete(G.report);
};
