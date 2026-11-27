// =====================================================================
//  Arranque del juego: menús, opciones y guardado del progreso
// =====================================================================

// ---------- Guardado (en el navegador; si no se puede, se juega igual) ----------
const CLAVE_GUARDADO = 'bugblaster.v1';
const Save = {
  data: datosIniciales(),
  load() {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE_GUARDADO));
      if (guardado) this.data = { ...datosIniciales(), ...guardado, settings: { ...datosIniciales().settings, ...guardado.settings } };
    } catch (e) { /* no hay nada guardado */ }
  },
  store() { try { localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(this.data)); } catch (e) { /* sin almacenamiento */ } },
  reset() { const opciones = this.data.settings; this.data = datosIniciales(); this.data.settings = opciones; this.store(); },
};
function datosIniciales() {
  return { solved: {}, worlds: {}, adapt: 0, settings: { action: 'normal', code: 0, assist: false, shake: true, sound: true, volume: 0.6, unlockAll: false } };
}
Save.load();

// Lo que el juego nos pide: abrir retos, guardar avances y avisar al terminar
G.hooks = {
  openChallenge: ChallengeUI.open,
  saveProgress(id, r, adapt) {
    const estrellas = r.usedSolution ? 1 : r.hints === 0 && r.attempts === 1 ? 3 : r.hints <= 1 ? 2 : 1;
    const antes = Save.data.solved[id] || { best: 0, attempts: 0 };
    Save.data.solved[id] = { best: Math.max(antes.best, estrellas), attempts: antes.attempts + r.attempts };
    Save.data.adapt = adapt;
    Save.store();
  },
  onComplete(r) {
    const antes = Save.data.worlds[r.world] || { stars: 0, chips: 0, time: r.time };
    Save.data.worlds[r.world] = { stars: Math.max(antes.stars, r.stars), chips: Math.max(antes.chips, r.chips), time: Math.min(antes.time, r.time) };
    Save.store();
    setTimeout(() => mostrar('complete', r), 900);
  },
};

// Pasa las opciones y el progreso guardado al juego
function aplicarDatos() {
  G.settings = Save.data.settings;
  G.solved = new Set(Object.keys(Save.data.solved));
  G.adapt = Save.data.adapt || 0;
  G.powers = computePowers(G.solved);
  Sound.setMuted(!Save.data.settings.sound);
  Sound.setVolume(Save.data.settings.volume);
}
aplicarDatos();

// El lienzo se ajusta al tamaño de la ventana
function ajustarLienzo() {
  const escala = Math.min(window.innerWidth / ANCHO, window.innerHeight / ALTO);
  G.canvas.style.width = Math.floor(ANCHO * escala) + 'px';
  G.canvas.style.height = Math.floor(ALTO * escala) + 'px';
}
window.addEventListener('resize', ajustarLienzo);
ajustarLienzo();
(function bucle(ahora) { G.frame(ahora); requestAnimationFrame(bucle); })(0);

// ---------- Pantallas (menús) ----------
const pantallas = document.getElementById('screens');
const estrellas = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
const tiempo = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const mundoAbierto = (i) => i === 0 || Save.data.settings.unlockAll || (Save.data.worlds[Levels.WORLDS[i - 1].id] || { stars: 0 }).stars > 0;

// Lluvia de ceros y unos del fondo
function lluvia() {
  let html = '<div class="rain" aria-hidden="true">';
  for (let i = 0; i < 38; i++) html += `<span style="left:${(i * 2.7) % 100}%;animation-delay:${-(i * 1.3) % 9}s;animation-duration:${7 + (i % 5) * 2}s">${i % 2}${(i * 7) % 2}${(i * 3) % 2}</span>`;
  return html + '</div>';
}

// El robot mostrado como código (según los retos resueltos)
function robotComoCodigo() {
  const pw = computePowers(G.solved);
  const poderes = [];
  if (pw.shotgun) poderes.push('escopeta');
  if (pw.rifle) poderes.push('rifle');
  if (pw.shield) poderes.push('escudo');
  if (pw.burst) poderes.push('ráfaga×' + pw.burst);
  if (pw.dash) poderes.push('dash');
  if (pw.doubleJump) poderes.push('doble salto');
  if (pw.crit) poderes.push('crítico');
  const numero = (n) => `<span class="n">${n}</span>`, texto = (t) => `<span class="s">"${t}"</span>`;
  return [`<span class="k">robot</span> = {`, `  ${texto('municion')}: ${numero(pw.ammoMax)},`, `  ${texto('vida')}: ${numero(pw.hpMax)},`,
    pw.energyMax ? `  ${texto('energia')}: ${numero(pw.energyMax)},` : '', `  ${texto('poderes')}: [${poderes.map(texto).join(', ')}]`, '}'].filter(Boolean).join('\n');
}

const MENUS = {
  title: () => `${lluvia()}<div class="menu title">
    <div class="logo"><span class="bug">🐞</span><h1>Bug<span>Blaster</span></h1><p class="sub">Operación Compilar</p></div>
    <p class="tag">Corre, salta y dispara… y <b>programa en Python</b> para volverte más fuerte.</p>
    <div class="btns">
      <button class="btn primary big" data-go="worlds">▶ Jugar</button>
      <button class="btn" data-go="help">❓ Cómo se juega</button>
      <button class="btn" data-go="options">⚙ Opciones</button>
    </div>
    <p class="foot">Todo el código que escribes se ejecuta de verdad dentro del juego · sin instalar nada</p></div>`,

  worlds: () => `${lluvia()}<div class="menu wide"><h2>Elige un mundo</h2><div class="wgrid">${Levels.WORLDS.map((w, i) => {
    const guardado = Save.data.worlds[w.id], abierto = mundoAbierto(i);
    return `<div class="wcard ${abierto ? '' : 'locked'}" style="--accent:${w.theme.accent}">
      <div class="wicon">${w.icon}</div><div class="wname">Mundo ${w.id}<b>${w.name}</b></div>
      <div class="wconcept">${w.concept}</div><div class="wstars">${estrellas(guardado ? guardado.stars : 0)}</div>
      <div class="wmeta">${guardado ? `🪙 ${guardado.chips} · ⏱ ${tiempo(guardado.time)}` : abierto ? 'Sin jugar' : '🔒 Completa el mundo anterior'}</div>
      <button class="btn ${abierto ? 'primary' : ''}" data-world="${i}" ${abierto ? '' : 'disabled'}>${guardado ? 'Jugar otra vez' : 'Jugar'}</button></div>`;
  }).join('')}</div>
    <div class="robotbox"><div class="label">🤖 Tu robot (se programa con los retos que resuelves)</div><pre class="code py">${robotComoCodigo()}</pre></div>
    <div class="btns row"><button class="btn" data-go="title">← Menú</button><button class="btn" data-go="options">⚙ Opciones</button></div></div>`,

  intro: (i) => {
    const w = Levels.WORLDS[i];
    return `${lluvia()}<div class="menu" style="--accent:${w.theme.accent}"><div class="wicon big">${w.icon}</div>
      <h2>Mundo ${w.id}: ${w.name}</h2><p class="concept">Aprenderás: <b>${w.concept}</b></p>
      ${w.intro.map((p) => `<p class="story">${p}</p>`).join('')}
      <pre class="code py">${ChallengeUI.hl(w.sample)}</pre>
      <p class="hint2">Hackea ${w.terminals.length} terminales, derrota al jefe y cruza el portal. Hay <b>chips</b> y una terminal secreta por si quieres más.</p>
      <div class="btns row"><button class="btn" data-go="worlds">← Mundos</button><button class="btn primary big" data-start="${i}">▶ ¡Empezar!</button></div></div>`;
  },

  help: () => `${lluvia()}<div class="menu wide"><h2>Cómo se juega</h2><div class="helpgrid">
    <div><h3>🎮 Controles</h3><table>
      <tr><td><kbd>A</kbd> <kbd>D</kbd> / <kbd>←</kbd> <kbd>→</kbd></td><td>Moverse</td></tr>
      <tr><td><kbd>W</kbd> / <kbd>↑</kbd> / <kbd>Espacio</kbd></td><td>Saltar (mantén para saltar más alto)</td></tr>
      <tr><td><kbd>Ratón</kbd> + clic · o <kbd>J</kbd></td><td>Apuntar y disparar</td></tr>
      <tr><td><kbd>E</kbd> / <kbd>Enter</kbd></td><td>Hackear una terminal</td></tr>
      <tr><td><kbd>F</kbd> / clic derecho</td><td>Ráfaga (Mundo 3)</td></tr>
      <tr><td><kbd>Shift</kbd></td><td>Dash (Mundo 4)</td></tr>
      <tr><td><kbd>S</kbd> / <kbd>↓</kbd></td><td>Bajar de una plataforma</td></tr>
      <tr><td><kbd>Esc</kbd></td><td>Pausa</td></tr></table></div>
    <div><h3>💻 La idea</h3>
      <p>Los <b>poderes de tu robot son código</b>. En cada terminal resuelves un reto de Python y, al lograrlo, ese código <b>se instala</b>: más munición, escopeta automática, ráfagas, dash…</p>
      <p>Cada jefe tiene un <b>escudo</b>: solo cae si hackeas su terminal. El reto se adapta a ti: con pistas y sin castigo por equivocarte.</p>
      <h3>⭐ Estrellas</h3><p>★ completar · ★★ sin ver soluciones · ★★★ todos los chips y la terminal secreta.</p></div>
    </div><div class="btns row"><button class="btn primary" data-go="title">← Volver</button></div></div>`,

  options: (volverA) => {
    const o = Save.data.settings;
    const opcion = (clave, valores) => `<div class="seg" data-key="${clave}">${valores.map(([v, texto]) => `<button class="${String(o[clave]) === String(v) ? 'sel' : ''}" data-v="${v}">${texto}</button>`).join('')}</div>`;
    const interruptor = (clave) => `<button class="toggle ${o[clave] ? 'on' : ''}" data-tog="${clave}"><i></i></button>`;
    const fila = (titulo, ayuda, control) => `<div class="opt"><div><b>${titulo}</b>${ayuda ? `<small>${ayuda}</small>` : ''}</div>${control}</div>`;
    return `${lluvia()}<div class="menu wide"><h2>Opciones</h2><div class="opts">
      ${fila('Dificultad de acción', 'Reflejos: daño y vida de los enemigos', opcion('action', [['facil', 'Fácil'], ['normal', 'Normal'], ['dificil', 'Difícil']]))}
      ${fila('Dificultad de código', 'Guiado: huecos para completar · Experto: escribes todo. Se adapta mientras juegas.', opcion('code', [[0, 'Guiado'], [1, 'Normal'], [2, 'Experto']]))}
      ${fila('Modo asistido', 'Menos daño, apuntado ayudado y el tiempo se detiene al hackear', interruptor('assist'))}
      ${fila('Sacudida de pantalla', 'Efecto de impactos', interruptor('shake'))}
      ${fila('Sonido', 'Efectos de audio', interruptor('sound'))}
      ${fila('Volumen', '', `<input type="range" min="0" max="1" step="0.05" value="${o.volume}" id="vol">`)}
      ${fila('Mundos libres (modo docente)', 'Desbloquea todos los mundos', interruptor('unlockAll'))}
      ${fila('Borrar progreso', 'Reinicia estrellas y poderes', '<button class="btn danger" id="wipe">🗑 Borrar</button>')}
    </div><div class="btns row"><button class="btn primary" data-go="${volverA || 'title'}">← Volver</button></div></div>`;
  },

  pause: () => `<div class="menu small"><h2>⏸ Pausa</h2><div class="btns">
    <button class="btn primary big" data-resume>▶ Continuar</button>
    <button class="btn" data-restart>↺ Reiniciar mundo</button>
    <button class="btn" data-go="worlds" data-quit>🗺 Salir a los mundos</button></div></div>`,

  complete: (r) => `${lluvia()}<div class="menu wide win" style="--accent:${Levels.WORLDS[r.world - 1].theme.accent}">
    <h2>¡Mundo ${r.world} completado!</h2><div class="bigstars">${estrellas(r.stars)}</div>
    <div class="stats">${[[`${r.chips}/${r.chipTotal}`, 'chips'], [tiempo(r.time), 'tiempo'], [r.deaths, 'derrotas'], [r.kills, 'bugs vencidos'], [r.hints, 'pistas']].map(([n, t]) => `<div><b>${n}</b><small>${t}</small></div>`).join('')}</div>
    <div class="cols"><div><div class="label">Código que instalaste</div><ul class="inst">${r.installed.map((i) => `<li>✔ <b>${i.title}</b><code>${(POWER_TEXT[i.id] || [''])[0].replace(/</g, '&lt;')}</code></li>`).join('')}</ul></div>
    <div><div class="label">Lo aprendido</div><pre class="code py">${ChallengeUI.hl(r.sample)}</pre>
    <p class="hint2">${r.noSolutions ? '' : '⭐ Para la 2ª estrella, intenta resolver los retos sin ver la solución.<br>'}${r.allChips ? '' : '⭐ Para la 3ª, recoge todos los chips y la terminal secreta.'}</p></div></div>
    <div class="btns row"><button class="btn" data-go="worlds">🗺 Mundos</button><button class="btn" data-start="${r.world - 1}">↺ Repetir</button>
    ${r.world === Levels.WORLDS.length ? '<button class="btn primary big" data-go="title">🏆 ¡Terminaste BugBlaster!</button>' : `<button class="btn primary big" data-intro="${r.world}">Siguiente mundo ▶</button>`}</div></div>`,
};

// Muestra una pantalla y conecta sus botones
function mostrar(nombre, dato) {
  pantallas.className = 'on';
  pantallas.innerHTML = MENUS[nombre](dato);
  const clic = (selector, accion) => pantallas.querySelectorAll(selector).forEach((b) => { b.onclick = () => { Sound.resume(); Sound.play('click'); accion(b); }; });

  clic('[data-go]', (b) => { if (b.hasAttribute('data-quit')) { G.state = 'idle'; G.paused = false; } mostrar(b.dataset.go, b.dataset.go === 'options' ? nombre : undefined); });
  clic('[data-world]', (b) => mostrar('intro', +b.dataset.world));
  clic('[data-intro]', (b) => mostrar('intro', +b.dataset.intro));
  clic('[data-start]', (b) => empezarMundo(+b.dataset.start));
  clic('[data-resume]', seguir);
  clic('[data-restart]', () => empezarMundo(G.worldIdx));

  if (nombre === 'options') {
    const guardar = () => { Save.store(); aplicarDatos(); mostrar('options', dato); };
    clic('.seg button', (b) => { const clave = b.parentNode.dataset.key; Save.data.settings[clave] = clave === 'code' ? +b.dataset.v : b.dataset.v; guardar(); });
    clic('[data-tog]', (b) => { Save.data.settings[b.dataset.tog] = !Save.data.settings[b.dataset.tog]; guardar(); });
    document.getElementById('vol').oninput = (e) => { Save.data.settings.volume = +e.target.value; Save.store(); aplicarDatos(); Sound.play('click'); };
    document.getElementById('wipe').onclick = () => { if (confirm('¿Seguro que quieres borrar todo tu progreso?')) { Save.reset(); aplicarDatos(); mostrar('options', dato); } };
  }
}

function ocultar() { pantallas.innerHTML = ''; pantallas.className = ''; }
function empezarMundo(i) { ocultar(); Sound.resume(); aplicarDatos(); G.start(i); }
function seguir() { ocultar(); G.paused = false; G.last = 0; }
function pausar() { G.paused = true; mostrar('pause'); }

// Esc o P pausan el juego (también al cambiar de pestaña)
window.addEventListener('keydown', (e) => {
  if ((e.code === 'Escape' || e.code === 'KeyP') && G.state === 'play' && !document.activeElement.matches('input,textarea')) {
    if (G.paused) seguir(); else pausar();
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play' && !G.paused) pausar(); });

mostrar('title');
window.BB = { game: G, Save, showScreen: mostrar, startWorld: empezarMundo };
