// =====================================================================
//  La terminal de hackeo: la ventana donde el jugador resuelve un reto.
//  Se abre sobre el juego y al cerrarse devuelve
//  { solved, attempts, hints, usedSolution }
// =====================================================================
const MODOS = ['Guiado', 'Normal', 'Experto'];
const $ = (selector) => document.querySelector(selector);
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mezclar = (lista) => lista.slice().sort(() => Math.random() - 0.5);

// Colorea el código de Python (comentarios, textos, números, palabras clave)
function resaltar(codigo) {
  const re = /(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(\d+(?:\.\d+)?)\b|\b(def|if|elif|else|for|while|in|return|and|or|not|True|False|None|break|continue|pass)\b|\b(print|range|len|int|str|float|sum|min|max|abs)\b|(___)/g;
  const clases = ['', 'c', 's', 'n', 'k', 'f', 'b'];
  let html = '', fin = 0, m;
  while ((m = re.exec(codigo))) {
    const tipo = m.findIndex((x, i) => i > 0 && x !== undefined);
    html += esc(codigo.slice(fin, m.index)) + `<span class="t-${clases[tipo]}">${esc(m[0])}</span>`;
    fin = re.lastIndex;
  }
  return html + esc(codigo.slice(fin));
}
const sangrar = (linea) => resaltar(linea).replace(/^ +/, (e) => '&nbsp;'.repeat(e.length)); // conserva los espacios del inicio

let estado = null; // el reto que está abierto

function abrirReto(reto, opciones) {
  estado = { reto, skill: opciones.skill, hecho: opciones.done, intentos: 0, pistas: 0, usoSolucion: false, resuelto: false, respuesta: () => ({}) };
  const panel = $('#challenge');
  panel.innerHTML = `
    <div class="cpanel" role="dialog" aria-label="Terminal de hackeo" style="--accent:${opciones.world.theme.accent}">
      <div class="chead">
        <span class="cbug">🐞 ${esc(reto.bug)}</span>
        <span class="ctitle">${esc(reto.title)}${reto.bonus ? ' · <em>bonus</em>' : ''}</span>
        <span class="cskill" title="La dificultad se adapta a tu desempeño">Modo ${MODOS[estado.skill]}</span>
        <button class="cclose" title="Salir (Esc)" aria-label="Salir">✕</button>
      </div>
      <div class="cstory">${reto.story}</div>
      <div class="cbody"></div>
      <div class="chints"></div>
      <div class="cfeedback" aria-live="polite"></div>
      <div class="cfoot">
        <button class="btn ghost" id="hintBtn">💡 Pista <span class="count">(0/3)</span></button>
        <button class="btn ghost hidden" id="resetBtn">↺ Reiniciar código</button>
        <span class="spacer"></span><span class="tip">Ctrl + Enter para comprobar</span>
        <button class="btn primary" id="runBtn">▶ Comprobar</button>
      </div>
    </div>`;
  panel.classList.remove('hidden');
  const cuerpo = $('.cbody');
  ({ completar: cuerpoCompletar, predecir: cuerpoPredecir, ordenar: cuerpoOrdenar, escribir: cuerpoEscribir })[reto.type](reto, estado.skill, cuerpo);
  $('#hintBtn').onclick = darPista;
  $('#runBtn').onclick = comprobar;
  $('.cclose').onclick = () => cerrar(false);
  document.addEventListener('keydown', teclas, true);
  Sound.resume();
  setTimeout(() => { const f = $('#challenge textarea, #challenge input, #challenge .choice, #challenge .card'); if (f) f.focus(); }, 30);
}

function teclas(e) {
  if (!estado) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cerrar(false); }
  else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); if (estado.resuelto) cerrar(true); else comprobar(); }
}
function cerrar(resuelto) {
  if (!estado) return;
  document.removeEventListener('keydown', teclas, true);
  const e = estado;
  estado = null;
  $('#challenge').classList.add('hidden');
  $('#challenge').innerHTML = '';
  e.hecho({ solved: resuelto, attempts: e.intentos, hints: e.pistas, usedSolution: e.usoSolucion, id: e.reto.id });
}

// ---------------------------------------------------------------------
// Los 4 tipos de reto: cada uno arma su parte de la ventana
// ---------------------------------------------------------------------
// Botones con las opciones; al elegir una se llama a alElegir(valor)
function opciones(lista, alElegir) {
  $('.cbody').insertAdjacentHTML('beforeend', `<div class="choices">${mezclar(lista).map((o) => `<button class="choice" data-v="${esc(o)}"><code>${esc(o)}</code></button>`).join('')}</div>`);
  document.querySelectorAll('.choice').forEach((boton) => {
    boton.onclick = () => {
      document.querySelectorAll('.choice').forEach((b) => b.classList.remove('sel'));
      boton.classList.add('sel');
      alElegir(boton.dataset.v);
      Sound.play('click');
    };
  });
}
// Caja donde se escribe la respuesta (modo experto)
function cajaTexto(alCambiar) {
  const caja = $('#ans');
  caja.oninput = () => alCambiar(caja.value);
  caja.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); comprobar(); } };
}

function cuerpoCompletar(reto, skill, cuerpo) {
  const escribiendo = skill >= 2;
  const [antes, despues] = reto.code.split(BLANK);
  const hueco = escribiendo ? '<input class="blank-input" id="ans" spellcheck="false" autocomplete="off" placeholder="…">' : '<span class="blank" id="blank">&nbsp;&nbsp;?&nbsp;&nbsp;</span>';
  cuerpo.innerHTML = `<div class="label">Completa el hueco:</div><pre class="code">${resaltar(antes)}${hueco}${resaltar(despues)}</pre><div class="out hidden" id="out"></div>`;
  let valor = '';
  estado.respuesta = () => ({ value: valor });
  if (escribiendo) cajaTexto((v) => { valor = v; });
  else opciones(reto.choices, (v) => { valor = v; $('#blank').textContent = ' ' + v + ' '; });
}

function cuerpoPredecir(reto, skill, cuerpo) {
  const escribiendo = skill >= 2;
  cuerpo.innerHTML = `<div class="label">Tu respuesta:</div><pre class="code">${resaltar(reto.code)}</pre>` +
    (escribiendo ? '<div class="typed"><span>Imprimirá:</span> <input class="blank-input" id="ans" spellcheck="false" autocomplete="off" placeholder="escribe la salida"></div>' : '');
  let valor = '';
  estado.respuesta = () => ({ value: valor });
  if (escribiendo) cajaTexto((v) => { valor = v; });
  else opciones(reto.choices, (v) => { valor = v; });
}

function cuerpoOrdenar(reto, skill, cuerpo) {
  const todas = reto.lines.concat(skill >= 2 ? reto.extra : []); // en modo experto hay tarjetas de más
  let banco = mezclar(todas.map((_, i) => i)); // tarjetas disponibles
  let programa = []; // tarjetas ya colocadas, en orden
  cuerpo.innerHTML = `<div class="ordenar">
      <div class="zone"><div class="label">Tarjetas disponibles <small>(toca una para usarla)</small></div><div class="bank" id="bank"></div></div>
      <div class="zone"><div class="label">Tu programa <small>(arrastra o usa ▲ ▼ para ordenar)</small></div><div class="prog" id="prog"></div></div>
    </div><div class="out hidden" id="out"></div>`;
  let arrastrando = null;
  const dibujar = () => {
    $('#bank').innerHTML = banco.map((i) => `<button class="card" data-i="${i}"><code>${sangrar(todas[i])}</code></button>`).join('') || '<em class="muted">(vacío)</em>';
    $('#prog').innerHTML = programa.map((i, k) => `<div class="card inprog" draggable="true" data-k="${k}"><span class="ln">${k + 1}</span><code>${sangrar(todas[i])}</code><span class="mv"><button data-up="${k}">▲</button><button data-dn="${k}">▼</button><button data-rm="${k}">✕</button></span></div>`).join('') || '<em class="muted">Aquí armarás tu programa…</em>';
    document.querySelectorAll('#bank .card').forEach((b) => { b.onclick = () => { banco = banco.filter((x) => x !== +b.dataset.i); programa.push(+b.dataset.i); Sound.play('click'); dibujar(); }; });
    document.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { banco.push(programa.splice(+b.dataset.rm, 1)[0]); dibujar(); }; });
    document.querySelectorAll('[data-up]').forEach((b) => { b.onclick = () => { mover(+b.dataset.up, -1); }; });
    document.querySelectorAll('[data-dn]').forEach((b) => { b.onclick = () => { mover(+b.dataset.dn, 1); }; });
    document.querySelectorAll('.inprog').forEach((tarjeta) => { // arrastrar y soltar
      tarjeta.ondragstart = () => { arrastrando = +tarjeta.dataset.k; };
      tarjeta.ondragover = (e) => e.preventDefault();
      tarjeta.ondrop = (e) => { e.preventDefault(); programa.splice(+tarjeta.dataset.k, 0, programa.splice(arrastrando, 1)[0]); dibujar(); };
    });
  };
  const mover = (k, salto) => { // intercambia una tarjeta con su vecina
    if (k + salto < 0 || k + salto >= programa.length) return;
    [programa[k], programa[k + salto]] = [programa[k + salto], programa[k]];
    dibujar();
  };
  dibujar();
  estado.respuesta = () => ({ lines: programa.map((i) => todas[i]) });
}

function cuerpoEscribir(reto, skill, cuerpo) {
  const inicio = Challenges.starterFor(reto, skill);
  cuerpo.innerHTML = `<div class="label">${reto.kind === 'corregir' ? 'Corrige el código (el error está escondido):' : 'Escribe tu código:'}</div>
    <textarea class="editor" id="ed" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea><div class="out hidden" id="out"></div>`;
  const editor = $('#ed');
  editor.value = inicio;
  editor.rows = Math.max(7, Math.min(11, inicio.split('\n').length + 2));
  editor.onkeydown = (e) => { // la tecla Tab escribe 4 espacios
    if (e.key !== 'Tab') return;
    e.preventDefault();
    const pos = editor.selectionStart;
    editor.value = editor.value.slice(0, pos) + '    ' + editor.value.slice(editor.selectionEnd);
    editor.selectionStart = editor.selectionEnd = pos + 4;
  };
  $('#resetBtn').classList.remove('hidden');
  $('#resetBtn').onclick = () => { editor.value = inicio; editor.focus(); };
  estado.respuesta = () => ({ code: editor.value });
}

// ---------------------------------------------------------------------
// Comprobar la respuesta y dar pistas
// ---------------------------------------------------------------------
function comprobar() {
  if (!estado || estado.resuelto) return;
  const { reto } = estado;
  const r = Challenges.validate(reto, estado.respuesta());
  const mensaje = $('.cfeedback'), consola = $('#out');
  estado.intentos++;

  if (consola) { // lo que imprimió el programa (o el error)
    const salida = r.output ? String(r.output) : '';
    consola.classList.remove('hidden');
    consola.innerHTML = r.error
      ? `<div class="olabel">Consola</div><pre class="err">${esc(Challenges.friendlyError(r.error))}</pre>${salida ? `<pre>${esc(salida)}</pre>` : ''}`
      : `<div class="olabel">Salida de tu programa</div><pre>${esc(salida) || '<span class="muted">(no imprimió nada)</span>'}</pre>`;
  }
  const casos = (r.results || []).map((t) => `<li class="${t.ok ? 'pass' : 'fail'}"><b>${t.ok ? '✔' : '✖'}</b> <span>${esc(t.label || '')}</span>${t.ok ? '' : `<small>${t.isError ? esc(t.got) : `esperado <code>${esc(t.want)}</code> · obtuvo <code>${esc(t.got || '(nada)')}</code>`}</small>`}</li>`).join('');
  const listaCasos = casos ? `<div class="olabel">Casos de prueba</div><ul class="tests">${casos}</ul>` : '';

  if (r.ok) {
    estado.resuelto = true;
    Sound.play('good');
    const estrellas = estado.usoSolucion ? '' : estado.pistas === 0 && estado.intentos === 1 ? '★★★' : estado.pistas <= 1 ? '★★' : '★';
    mensaje.className = 'cfeedback ok';
    mensaje.innerHTML = `<div class="big">✔ ¡Correcto! <span class="stars">${estrellas}</span></div><div class="exp">${reto.explain}</div>${listaCasos}`;
    $('.cfoot').innerHTML = '<span class="spacer"></span><span class="tip">Ctrl + Enter</span><button class="btn primary big" id="okBtn">Instalar y continuar ▶</button>';
    $('#okBtn').onclick = () => cerrar(true);
    $('#okBtn').focus();
    document.querySelectorAll('.cbody textarea, .cbody input, .cbody .choice, .cbody .card, .cbody .mv button').forEach((x) => { x.disabled = true; });
  } else {
    Sound.play('bad');
    mensaje.className = 'cfeedback bad';
    mensaje.innerHTML = `<div class="big">✖ Todavía no. <span class="muted">¡Sin penalización, vuelve a intentarlo!</span></div><div class="msg">${esc(r.message || '').replace(/«([^»]+)»/g, '<code>$1</code>')}</div>${listaCasos}`;
    if (estado.intentos >= 3 && estado.pistas === 0) darPista(); // al tercer fallo se ofrece una pista sola
    else if (estado.intentos >= 2) $('#hintBtn').classList.add('pulse');
    const ventana = $('.cpanel');
    ventana.classList.remove('shake'); void ventana.offsetWidth; ventana.classList.add('shake');
  }
}

function darPista() {
  if (!estado || estado.resuelto || estado.pistas >= 3) return;
  const { reto } = estado, n = estado.pistas++;
  let html = `<div class="hint"><b>Pista ${n + 1}:</b> ${reto.hints[n]}</div>`;
  if (n === 2) { // la tercera pista enseña la solución
    estado.usoSolucion = true;
    const solucion = reto.type === 'escribir' ? reto.solution : reto.type === 'ordenar' ? reto.solution.join('\n') : reto.type === 'completar' ? reto.code.replace(BLANK, reto.solution) : '';
    if (solucion) html += `<pre class="code sol">${resaltar(solucion)}</pre><div class="muted">Esta es la solución. Escríbela tú mismo para practicar.</div>`;
  }
  $('.chints').insertAdjacentHTML('beforeend', html);
  const boton = $('#hintBtn');
  boton.classList.remove('pulse');
  boton.innerHTML = estado.pistas >= 3 ? '💡 Pista <span class="count">(3/3)</span>' : `${estado.pistas === 2 ? '🔓 Ver solución' : '💡 Pista'} <span class="count">(${estado.pistas}/3)</span>`;
  boton.disabled = estado.pistas >= 3;
}

const ChallengeUI = { open: abrirReto, hl: resaltar };
