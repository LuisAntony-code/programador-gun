// =====================================================================
//  Todo el dibujo del juego (con formas de Canvas, sin imágenes)
// =====================================================================
const MONO = '14px Consolas, "Courier New", monospace';
const SANS = '"Segoe UI", sans-serif';

// Pequeñas ayudas para dibujar
const rect = (x, y, w, h, color) => { G.ctx.fillStyle = color; G.ctx.fillRect(x, y, w, h); };
const circulo = (x, y, r, color) => { const c = G.ctx; c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); };
const redondo = (x, y, w, h, r, color) => { const c = G.ctx; c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const texto = (t, x, y, color, fuente = '13px ' + SANS, alinear = 'left') => {
  const c = G.ctx;
  c.font = fuente; c.fillStyle = color; c.textAlign = alinear; c.fillText(t, x, y); c.textAlign = 'left';
};
// Cuadro oscuro con borde (para paneles y avisos)
function panel(x, y, w, h, borde, alfa = 0.8) {
  const c = G.ctx;
  c.beginPath(); c.roundRect(x, y, w, h, 8);
  c.fillStyle = `rgba(5,12,24,${alfa})`; c.fill();
  c.strokeStyle = borde; c.lineWidth = 1.5; c.stroke();
}

G.render = function () {
  const c = G.ctx;
  c.save();
  fondo();
  c.translate(-Math.round(G.cam.x) + (Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  dibujarMapa();
  dibujarObjetos();
  G.enemies.forEach(dibujarEnemigo);
  dibujarBalas();
  if (!G.p.dead) dibujarJugador();
  dibujarEfectos();
  c.restore();
  dibujarHud();
};

// ---------------------------------------------------------------------
// Fondo: cielo, edificios lejanos y lluvia de ceros y unos
// ---------------------------------------------------------------------
function fondo() {
  const c = G.ctx, tema = G.world.theme;
  const cielo = c.createLinearGradient(0, 0, 0, ALTO);
  cielo.addColorStop(0, tema.sky1); cielo.addColorStop(1, tema.sky2);
  c.fillStyle = cielo; c.fillRect(0, 0, ANCHO, ALTO);
  const desfase = G.cam.x * 0.25; // los edificios lejanos se mueven más lento
  for (let i = -1; i < 16; i++) {
    const n = Math.floor(desfase / 70) + i, x = n * 70 - desfase;
    const alto = 110 + (((n * 7919) % 11) + 11) % 11 * 17;
    rect(x, ALTO - alto - 40, 56, alto + 40, tema.far);
    for (let y = ALTO - alto - 30; y < ALTO - 50; y += 16) rect(x + 6, y, 44, 4, 'rgba(255,255,255,0.06)');
  }
  c.fillStyle = tema.accent; c.font = '12px monospace';
  for (let i = 0; i < 46; i++) {
    c.globalAlpha = 0.07 + (i % 5) * 0.025;
    c.fillText((i + Math.floor(G.time * 1.5)) % 2, ((i * 97 - G.cam.x * 0.5) % (ANCHO + 60) + ANCHO + 60) % (ANCHO + 60) - 30, (i * 53 + G.time * (14 + (i % 4) * 9)) % (ALTO + 20));
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------------
// El mapa: bloques, plataformas, pinchos y la puerta del jefe
// ---------------------------------------------------------------------
function dibujarMapa() {
  const tema = G.world.theme;
  const desde = Math.max(0, Math.floor(G.cam.x / T)), hasta = Math.min(G.W - 1, Math.floor((G.cam.x + ANCHO) / T) + 1);
  for (let ty = 0; ty < G.Hh; ty++) {
    for (let tx = desde; tx <= hasta; tx++) {
      const c = G.grid[ty][tx], x = tx * T, y = ty * T;
      if (c === '#' && G.gate.has(ty * 10000 + tx)) { // puerta del jefe: barrera láser
        rect(x, y, T, T, 'rgba(255,60,90,0.18)');
        rect(x + 12, y, 8, T, `rgba(255,90,120,${0.5 + 0.3 * Math.sin(G.time * 8 + ty)})`);
      } else if (c === '#') {
        rect(x, y, T, T, tema.tile);
        rect(x, y + T - 2, T, 2, 'rgba(0,0,0,0.22)');
        rect(x + T - 2, y, 2, T, 'rgba(0,0,0,0.22)');
        if (!G.grid[ty - 1] || G.grid[ty - 1][tx] !== '#') rect(x, y, T, 4, tema.tileTop); // borde brillante arriba
      } else if (c === '=') {
        rect(x, y, T, 6, tema.tileTop);
        rect(x, y + 6, T, 3, 'rgba(0,0,0,0.35)');
      } else if (c === '^') {
        G.ctx.fillStyle = '#d7dde6';
        for (let i = 0; i < 3; i++) { G.ctx.beginPath(); G.ctx.moveTo(x + i * 11 - 1, y + T); G.ctx.lineTo(x + i * 11 + 5.5, y + 12); G.ctx.lineTo(x + i * 11 + 12, y + T); G.ctx.fill(); }
      }
    }
  }
}

// ---------------------------------------------------------------------
// Carteles, checkpoints, terminales, portal y objetos que se recogen
// ---------------------------------------------------------------------
function dibujarObjetos() {
  const c = G.ctx, tema = G.world.theme, p = G.p;
  for (const s of G.signs) { // carteles con globo de texto cuando te acercas
    rect(s.x + 14, s.y - 16, 4, 16, '#6b4f2a');
    redondo(s.x + 3, s.y - 34, 26, 18, 3, '#c9a15c');
    texto('i', s.x + 14, s.y - 21, '#5a3d17', 'bold 12px monospace');
    if (Math.abs(p.x + 10 - (s.x + 16)) < 90) {
      c.font = '13px ' + SANS;
      const palabras = s.text.split(' '), lineas = [''];
      palabras.forEach((w) => { if (c.measureText(lineas[lineas.length - 1] + ' ' + w).width > 250) lineas.push(w); else lineas[lineas.length - 1] += (lineas[lineas.length - 1] ? ' ' : '') + w; });
      const w = Math.max(...lineas.map((l) => c.measureText(l).width)) + 20, h = lineas.length * 17 + 14;
      panel(s.x + 16 - w / 2, s.y - 44 - h, w, h, tema.accent, 0.92);
      lineas.forEach((l, i) => texto(l, s.x + 26 - w / 2, s.y - 25 - h + i * 17, '#e8f4ff'));
    }
  }
  for (const k of G.checkpoints) {
    rect(k.x + 14, k.y, 4, 48, '#334');
    c.fillStyle = k.on ? tema.glow : '#667';
    c.beginPath(); c.moveTo(k.x + 18, k.y + 2); c.lineTo(k.x + 34, k.y + 9); c.lineTo(k.x + 18, k.y + 18); c.fill();
  }
  G.terminals.forEach(dibujarTerminal);
  if (G.portal) dibujarPortal();
  for (const k of G.pickups) {
    const y = k.y + Math.sin(k.ph) * 3;
    if (k.t === 'chip') { redondo(k.x - 3, y - 3, 22, 22, 3, 'rgba(255,246,168,0.3)'); redondo(k.x, y, 16, 16, 3, '#ffd36b'); rect(k.x + 4, y + 4, 8, 8, '#7a5a00'); }
    else if (k.t === 'ammo') { redondo(k.x, y, 20, 16, 3, '#e0b341'); for (let i = 0; i < 3; i++) rect(k.x + 4 + i * 5, y + 3, 3, 10, '#6b4e00'); }
    else { redondo(k.x, y, 20, 18, 3, '#f4f7fb'); rect(k.x + 8, y + 3, 4, 12, '#e63946'); rect(k.x + 4, y + 7, 12, 4, '#e63946'); }
  }
}

function dibujarTerminal(t) {
  const c = G.ctx, color = t.bonus ? '#ffd36b' : G.world.theme.accent;
  redondo(t.x + 2, t.y + 6, 28, 34, 4, '#1b2433');
  redondo(t.x + 5, t.y + 9, 22, 20, 3, t.solved ? '#06210f' : '#04111a');
  c.strokeStyle = t.solved ? '#7dff9b' : color; c.lineWidth = 2;
  c.beginPath(); c.roundRect(t.x + 2, t.y + 6, 28, 34, 4); c.stroke();
  if (t.solved) texto('✓', t.x + 10, t.y + 25, '#7dff9b', 'bold 14px monospace');
  else texto(Math.floor(G.time * 2) % 2 ? '>_' : '> ', t.x + 8, t.y + 24, color, 'bold 14px monospace');
  if (t.boss && !t.solved) texto('!', t.x + 14, t.y + 2, '#ff5d73', 'bold 14px monospace');
  if (t === G.nearTerminal) { // aviso «[E] Hackear terminal»
    const mensaje = t.solved ? 'Terminal hackeada ✓' : '[E] Hackear terminal';
    c.font = 'bold 13px ' + SANS;
    const w = c.measureText(mensaje).width + 18;
    panel(t.x + 16 - w / 2, t.y - 30, w, 22, color, 0.92);
    texto(mensaje, t.x + 16 - w / 2 + 9, t.y - 14, '#fff', 'bold 13px ' + SANS);
  }
}

function dibujarPortal() {
  const c = G.ctx, po = G.portal;
  c.save(); c.translate(po.x + po.w / 2, po.y + po.h / 2);
  for (let i = 0; i < 4; i++) {
    c.strokeStyle = po.open ? `hsla(${180 + i * 25 + G.time * 60}, 100%, 70%, 0.8)` : 'rgba(255,90,110,0.5)';
    c.lineWidth = 3; c.beginPath();
    c.ellipse(0, 0, 20 - i * 3, 38 - i * 5, G.time * (po.open ? 1.5 : 0.2) * (i % 2 ? 1 : -1), 0, Math.PI * 2); c.stroke();
  }
  if (!po.open) texto('🔒', 0, 6, 'rgba(255,90,110,0.9)', 'bold 18px monospace', 'center');
  c.restore();
}

// ---------------------------------------------------------------------
// El robot
// ---------------------------------------------------------------------
function dibujarJugador() {
  const c = G.ctx, p = G.p;
  if (p.inv > 0 && Math.floor(G.time * 20) % 2 === 0 && p.dashT <= 0) return; // parpadea al recibir daño
  const cx = p.x + p.w / 2, pies = p.y + p.h;
  const paso = p.onGround && Math.abs(p.vx) > 25 ? Math.sin(p.anim * 16) * 4 : 0; // piernas al correr
  c.save(); c.translate(cx, pies); c.scale(p.face, 1);
  if (p.dashT > 0) for (let i = 1; i <= 3; i++) rect(-10 - i * 12, -26, 18, 22, 'rgba(153,255,255,0.35)'); // estela del dash
  rect(-7 + paso, -8, 5, 8, '#243a55'); rect(2 - paso, -8, 5, 8, '#243a55'); // piernas
  redondo(-9, -21, 18, 15, 4, '#5ad1ff'); rect(-3, -17, 6, 4, '#ffd36b'); // cuerpo
  redondo(-8, -30, 16, 11, 4, '#8ae2ff'); redondo(-6, -28, 12, 6, 2, '#0b1d33'); // cabeza y visor
  rect(-5, -27, 3, 3, escudoActivo() ? '#ff9' : '#7dffb0'); rect(0, -27, 3, 3, escudoActivo() ? '#ff9' : '#7dffb0'); // ojos
  rect(-1, -34, 2, 5, '#8ae2ff'); rect(-2, -37, 4, 4, Math.floor(G.time * 3) % 2 ? '#ff5d73' : '#7a2634'); // antena
  c.restore();
  // El arma apunta hacia donde apunta el ratón
  const arma = armaActual();
  c.save(); c.translate(cx, pies - 14); c.rotate(p.aim);
  if (Math.cos(p.aim) < 0) c.scale(1, -1);
  rect(2, -3, arma === 'pistola' ? 14 : 19, 6, '#394b66');
  rect(arma === 'escopeta' ? 16 : 12, -2, 7, 4, { escopeta: '#ff9a3c', rifle: '#7dffb0', pistola: '#cfe3ff' }[arma]);
  c.restore();
  if (escudoActivo()) { c.strokeStyle = `rgba(255,236,120,${0.5 + 0.3 * Math.sin(G.time * 10)})`; c.lineWidth = 3; c.beginPath(); c.arc(cx, pies - 16, 24, 0, Math.PI * 2); c.stroke(); }
}

// ---------------------------------------------------------------------
// Enemigos y jefe
// ---------------------------------------------------------------------
function dibujarEnemigo(e) {
  const c = G.ctx, cx = e.x + e.w / 2, cy = e.y + e.h / 2, blanco = e.flash > 0;
  if (e.dead) { // el bicho-gusano muestra cuánto falta para reaparecer
    if (e.type === 'looper' && e.respawn > 0) { texto('↻', e.home.x + 6, e.home.y + 16, 'rgba(157,255,107,0.5)', 'bold 20px monospace'); texto(e.respawn.toFixed(1), e.home.x + 4, e.home.y + 30, 'rgba(157,255,107,0.5)', '11px monospace'); }
    return;
  }
  if (e.type === 'boss') return dibujarJefe(e);
  if (e.type === 'walker') { // escarabajo rojo
    c.save(); c.translate(cx, e.y + e.h); c.scale(e.dir, 1);
    c.strokeStyle = '#3a1520'; c.lineWidth = 2;
    for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 7, -6); c.lineTo(i * 7 + Math.sin(e.t * 12) * 3 * (i % 2 ? 1 : -1), 0); c.stroke(); }
    c.fillStyle = blanco ? '#fff' : '#d1495b'; c.beginPath(); c.ellipse(0, -11, 13, 10, 0, Math.PI, 0); c.fill();
    rect(-13, -11, 26, 5, blanco ? '#fff' : '#d1495b'); rect(6, -13, 5, 5, '#fff'); rect(9, -12, 2, 3, '#111');
    c.restore();
    texto('bug', cx - 9, e.y - 2, 'rgba(255,255,255,0.6)', 'bold 9px monospace');
  } else if (e.type === 'looper') { // gusano verde
    for (let i = 4; i >= 0; i--) circulo(e.x + (e.dir > 0 ? i * 6 : e.w - 8 - i * 6) + 4, e.y + e.h - 8 + Math.sin(e.t * 8 + i) * 3, i ? 5.5 : 7, blanco ? '#fff' : i ? '#3fa028' : '#58c93a');
    rect(e.x + (e.dir > 0 ? 9 : e.w - 11), e.y + e.h - 14, 4, 4, '#fff');
    texto('∞', cx - 4, e.y - 3, '#9dff6b', 'bold 11px monospace');
  } else if (e.type === 'flyer') { // fantasma «null»
    c.globalAlpha = blanco ? 1 : 0.88; c.fillStyle = blanco ? '#fff' : '#d8ecff';
    c.beginPath(); c.arc(cx, cy - 2, 12, Math.PI, 0); c.lineTo(cx + 12, cy + 12);
    for (let i = 0; i < 4; i++) c.lineTo(cx + 12 - (i + 1) * 6, cy + (i % 2 ? 12 : 6));
    c.fill(); c.globalAlpha = 1;
    rect(cx - 7 + e.dir * 2, cy - 6, 4, 6, '#16233a'); rect(cx + 2 + e.dir * 2, cy - 6, 4, 6, '#16233a');
    texto('null', cx - 9, cy + 6, 'rgba(30,50,80,0.8)', 'bold 9px monospace');
  } else if (e.type === 'shooter') { // torreta «ERR»
    rect(e.x, e.y + 14, e.w, 14, '#3a4252');
    circulo(cx, e.y + 14, 12, blanco ? '#fff' : '#566178');
    c.save(); c.translate(cx, e.y + 10); c.rotate(Math.atan2(G.p.y + 14 - e.y - 8, G.p.x + 10 - cx)); rect(0, -3, 16, 6, '#2a303d'); c.restore();
    circulo(cx, e.y + 10, 4.5, e.tele > 0 ? '#ffe44d' : '#ff3b52');
    texto('ERR', cx - 10, e.y + 27, '#ff7a8a', 'bold 9px monospace');
  }
  if (e.hp < e.maxhp) { rect(e.x, e.y - 9, e.w, 4, 'rgba(0,0,0,0.5)'); rect(e.x, e.y - 9, e.w * clamp(e.hp / e.maxhp, 0, 1), 4, '#ff5d73'); }
}

function dibujarJefe(b) {
  const c = G.ctx, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const color = b.flash > 0 || (b.tele > 0 && Math.floor(G.time * 20) % 2) ? '#fff' : b.color;
  c.save(); c.translate(cx, cy);
  redondo(-26, -27, 52, 54, 12, color);
  redondo(-20, -4, 40, 26, 6, 'rgba(0,0,0,0.28)');
  c.fillStyle = color;
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * 10 - 5, -26); c.lineTo(i * 10, -37 + Math.abs(i) * 3); c.lineTo(i * 10 + 5, -26); c.fill(); }
  rect(-16, -18, 12, 9, '#fff'); rect(4, -18, 12, 9, '#fff'); // ojos
  rect(-12 + b.dir * 2, -17, 5, 7, '#111'); rect(8 + b.dir * 2, -17, 5, 7, '#111');
  c.strokeStyle = '#111'; c.lineWidth = 3; c.beginPath(); c.moveTo(-18, -22); c.lineTo(-4, -16); c.moveTo(18, -22); c.lineTo(4, -16); c.stroke(); // cejas
  texto({ var: 'x = ?', cond: 'if ?', loop: '∞', func: 'f()' }[b.style], 0, 14, b.color, 'bold 15px Consolas, monospace', 'center');
  c.restore();
  if (b.shield) { // el escudo se rompe hackeando la terminal
    c.strokeStyle = `rgba(110,200,255,${0.45 + 0.25 * Math.sin(G.time * 6)})`; c.lineWidth = 4;
    c.beginPath(); c.arc(cx, cy, 46, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(110,200,255,0.15)'; c.fill();
    texto('ESCUDO', cx, cy - 52, 'rgba(190,235,255,0.6)', 'bold 11px monospace', 'center');
  }
  if (b.tele > 0) texto('!', cx - 4, b.y - 42, 'rgba(255,255,255,0.8)', 'bold 20px monospace');
}

function dibujarBalas() {
  const c = G.ctx;
  for (const b of G.bullets) {
    c.save(); c.translate(b.x, b.y); c.rotate(Math.atan2(b.vy, b.vx));
    rect(-7, -2, 14, 4, b.crit ? '#ffd36b' : b.kind === 'burst' ? '#9ff6ff' : b.kind === 'rifle' ? '#7dffb0' : '#fff7a8');
    c.restore();
  }
  for (const b of G.ebullets) { circulo(b.x, b.y, b.r + 4, b.color + '55'); circulo(b.x, b.y, b.r, b.color); }
}

function dibujarEfectos() {
  const c = G.ctx;
  for (const q of G.parts) { c.globalAlpha = clamp(q.life / q.max, 0, 1); rect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size, q.color); }
  c.globalAlpha = 1;
  for (const q of G.pops) { // números de daño y avisos pequeños
    c.globalAlpha = clamp(q.t / 0.5, 0, 1);
    texto(q.text, q.x + 1, q.y + 1, '#000', (q.big ? 'bold 17px ' : 'bold 13px ') + SANS);
    texto(q.text, q.x, q.y, q.color, (q.big ? 'bold 17px ' : 'bold 13px ') + SANS);
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------------
// HUD: el estado del robot se muestra como código
// ---------------------------------------------------------------------
function dibujarHud() {
  const c = G.ctx, p = G.p, pw = G.powers, tema = G.world.theme;
  // [nombre, valor, color, barra (0-1), color de la barra]
  const filas = [
    ['vida', Math.ceil(Math.max(0, p.hp)), '#7dff9b', p.hp / pw.hpMax, '#e63946'],
    ['municion', Math.floor(p.ammo), '#ffd36b', p.ammo / pw.ammoMax, '#e0b341'],
  ];
  if (pw.energyMax) filas.push(['energia', Math.floor(p.energy), '#6cd0ff', p.energy / pw.energyMax, '#39a6ff']);
  filas.push(['arma', '"' + armaActual() + '"', '#ff9ad5']);
  if (pw.shotgun) { const d = enemigoMasCercano() / T; filas.push(['distancia', isFinite(d) ? Math.min(d, 9.9).toFixed(1) : 'None', '#c7b8ff']); }
  panel(10, 10, 232, filas.length * 22 + 14, tema.accent);
  filas.forEach(([nombre, valor, color, barra, colorBarra], i) => {
    const y = 32 + i * 22;
    texto(nombre + ' =', 20, y, '#9fb7d4', MONO);
    texto(String(valor), 20 + c.measureText(nombre + ' = ').width + 6, y, color, MONO);
    if (barra !== undefined) { rect(150, y - 9, 80, 7, 'rgba(255,255,255,0.12)'); rect(150, y - 9, 80 * clamp(barra, 0, 1), 7, colorBarra); }
  });

  // Mundo y progreso (arriba a la derecha)
  const obligatorias = G.terminals.filter((t) => !t.bonus);
  const datos = [`Mundo ${G.world.id} · ${G.world.name}`, `terminales: ${obligatorias.filter((t) => t.solved).length}/${obligatorias.length}`, `chips: ${G.chips}/${G.chipTotal}`];
  c.font = 'bold 13px ' + SANS;
  const ancho = Math.max(...datos.map((d) => c.measureText(d).width)) + 24;
  panel(ANCHO - ancho - 10, 10, ancho, 72, tema.accent);
  datos.forEach((d, i) => texto(d, ANCHO - ancho + 2, 32 + i * 21, i ? '#dfeaff' : tema.accent, 'bold 13px ' + SANS));

  // Habilidades que ya tienes
  [[pw.burst, 'F', 'ráfaga', p.energy >= 25], [pw.dash, 'Shift', 'dash', p.energy >= 20], [pw.doubleJump, '2×↑', 'doble salto', true]]
    .filter((h) => h[0]).forEach((h, i) => texto(`[${h[1]}] ${h[2]}`, 14 + i * 110, ALTO - 14, h[3] ? 'rgba(125,255,155,0.9)' : 'rgba(255,255,255,0.35)', 'bold 12px ' + SANS));

  // Barra de vida del jefe
  const b = G.boss;
  if (b && b.active && !b.dead) {
    rect(ANCHO / 2 - 194, 16, 388, 22, 'rgba(0,0,0,0.6)');
    rect(ANCHO / 2 - 190, 20, 380, 14, '#3a1020');
    rect(ANCHO / 2 - 190, 20, 380 * clamp(b.hp / b.maxhp, 0, 1), 14, b.shield ? '#6cc8ff' : b.color);
    texto(b.name + (b.shield ? '  🛡 escudo activo: hackea la terminal' : ''), ANCHO / 2, 56, '#fff', 'bold 12px ' + SANS, 'center');
  }

  // Avisos y banner
  G.toasts.forEach((t, i) => {
    c.globalAlpha = clamp(t.t / 0.6, 0, 1); c.font = 'bold 15px ' + SANS;
    const w = c.measureText(t.text).width + 26;
    redondo(ANCHO / 2 - w / 2, 74 + i * 32, w, 27, 7, 'rgba(5,12,24,0.85)');
    texto(t.text, ANCHO / 2, 92 + i * 32, t.color, 'bold 15px ' + SANS, 'center');
  });
  c.globalAlpha = 1;
  if (G.banner && G.banner.t > 0) {
    c.globalAlpha = Math.min(1, G.banner.t / 0.6);
    rect(0, ALTO / 2 - 70, ANCHO, 120, 'rgba(0,0,0,0.55)');
    texto(G.banner.text, ANCHO / 2, ALTO / 2 - 14, tema.accent, 'bold 40px ' + SANS, 'center');
    texto(G.banner.sub, ANCHO / 2, ALTO / 2 + 24, '#fff', '18px ' + SANS, 'center');
    c.globalAlpha = 1;
  }

  // Mira, pantalla de derrota y destello rojo al recibir daño
  if (G.aimMode === 'mouse' && G.state === 'play' && !p.dead) {
    const { x, y } = G.mouse;
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineWidth = 1.5;
    c.beginPath(); c.arc(x, y, 8, 0, 7); c.moveTo(x - 13, y); c.lineTo(x - 4, y); c.moveTo(x + 4, y); c.lineTo(x + 13, y); c.moveTo(x, y - 13); c.lineTo(x, y - 4); c.moveTo(x, y + 4); c.lineTo(x, y + 13); c.stroke();
  }
  if (p.dead) { rect(0, 0, ANCHO, ALTO, 'rgba(80,0,10,0.35)'); texto('💥 ¡Bug aplastado!', ANCHO / 2, ALTO / 2, '#fff', 'bold 34px ' + SANS, 'center'); }
  if (p.inv > 0.7) rect(0, 0, ANCHO, ALTO, `rgba(255,0,0,${(p.inv - 0.7) * 0.5})`);
}
