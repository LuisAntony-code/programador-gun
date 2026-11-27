// =====================================================================
//  PyMini: un mini-intérprete de Python (versión sencilla)
//  Lee el código del jugador y lo ejecuta de verdad, con errores en español.
//  Funciona en 3 pasos:  1) leerTokens  2) parsear  3) ejecutar
//  Soporta: variables, números, textos, listas, if/elif/else, while, for,
//  def/return, f-strings y funciones básicas (print, len, range, str, int...)
// =====================================================================

// Los decimales se guardan "envueltos" para distinguir 2 de 2.0
class Dec { constructor(n) { this.n = n; } }

const tiene = (obj, clave) => Object.prototype.hasOwnProperty.call(obj, clave);
const esNumero = (x) => typeof x === 'number' || x instanceof Dec || typeof x === 'boolean';
const valor = (x) => (x instanceof Dec ? x.n : Number(x));

// Lanza un error de Python con tipo, mensaje y línea
function fallo(tipo, mensaje, linea) {
  const e = new Error(mensaje);
  e.tipo = tipo;
  e.linea = linea;
  throw e;
}

// Cómo se ve un valor al imprimirlo
function repr(x) {
  if (x === null) return 'None';
  if (x === true) return 'True';
  if (x === false) return 'False';
  if (x instanceof Dec) return Number.isInteger(x.n) ? x.n.toFixed(1) : String(x.n);
  if (typeof x === 'string') return "'" + x + "'";
  if (Array.isArray(x)) return '[' + x.map(repr).join(', ') + ']';
  if (x && x.nombre) return '<función ' + x.nombre + '>';
  return String(x);
}
const aTexto = (x) => (typeof x === 'string' ? x : repr(x));

function tipoEs(x) {
  if (x === null) return 'None (nada)';
  if (typeof x === 'string') return 'un texto';
  if (typeof x === 'boolean') return 'un valor True/False';
  if (x instanceof Dec) return 'un número decimal';
  if (typeof x === 'number') return 'un número entero';
  return Array.isArray(x) ? 'una lista' : 'una función';
}

const verdadero = (x) => (x instanceof Dec ? x.n !== 0 : Array.isArray(x) ? x.length > 0 : Boolean(x));

// ---------------------------------------------------------------------
// PASO 1: convertir el texto en "tokens" (palabras, números, símbolos)
// ---------------------------------------------------------------------
const PALABRAS = ['if', 'elif', 'else', 'while', 'for', 'in', 'def', 'return', 'pass', 'break', 'continue', 'and', 'or', 'not'];
const NO_SOPORTADAS = ['import', 'from', 'class', 'try', 'except', 'with', 'lambda', 'global', 'del', 'raise'];
const PIEZA = /\s*(?:(#.*)|(\d+\.\d+|\d+)|(f?"[^"]*"|f?'[^']*')|([A-Za-z_À-ɏ][\wÀ-ɏ]*)|(\*\*=|\/\/=|==|!=|<=|>=|\+=|-=|\*=|\/=|%=|\/\/|\*\*|[-+*\/%<>=()\[\],:.]))/y;

function leerTokens(codigo) {
  const tokens = [];
  const niveles = [0]; // sangrías abiertas
  const filas = codigo.replace(/\r/g, '').split('\n');

  filas.forEach((fila, i) => {
    const linea = i + 1;
    if (fila.trim() === '' || fila.trim()[0] === '#') return; // vacía o comentario

    // Sangría: cuántos espacios hay al inicio
    const espacios = fila.match(/^[ \t]*/)[0].replace(/\t/g, '    ').length;
    if (espacios > niveles[niveles.length - 1]) {
      niveles.push(espacios);
      tokens.push({ t: 'INDENT', linea });
    }
    while (espacios < niveles[niveles.length - 1]) {
      niveles.pop();
      tokens.push({ t: 'DEDENT', linea });
    }
    if (espacios !== niveles[niveles.length - 1]) fallo('IndentationError', 'La sangría (los espacios al inicio) no coincide con la de ningún bloque anterior.', linea);

    // Piezas de la línea
    PIEZA.lastIndex = 0;
    while (fila.slice(PIEZA.lastIndex).trim() !== '') {
      const desde = PIEZA.lastIndex;
      const m = PIEZA.exec(fila);
      if (!m) {
        const c = fila.slice(desde).trim()[0];
        if (c === '"' || c === "'") fallo('SyntaxError', 'Falta cerrar las comillas de un texto.', linea);
        fallo('SyntaxError', `No entiendo el símbolo «${c}».`, linea);
      }
      if (m[1]) break; // comentario
      if (m[2]) tokens.push({ t: 'num', v: m[2].includes('.') ? new Dec(parseFloat(m[2])) : parseInt(m[2], 10), linea });
      else if (m[3]) tokens.push({ t: m[3][0] === 'f' ? 'fstr' : 'texto', v: m[3].replace(/^f/, '').slice(1, -1).replace(/\\n/g, '\n'), linea });
      else if (m[4]) tokens.push({ t: 'nombre', v: m[4], linea });
      else tokens.push({ t: 'op', v: m[5], linea });
    }
    tokens.push({ t: 'NL', linea });
  });

  while (niveles.length > 1) { niveles.pop(); tokens.push({ t: 'DEDENT' }); }
  tokens.push({ t: 'FIN', linea: filas.length });
  return tokens;
}

// ---------------------------------------------------------------------
// PASO 2: construir el "árbol" del programa (qué instrucciones hay)
// ---------------------------------------------------------------------
const NIVELES = [['or'], ['and'], null, ['+', '-'], ['*', '/', '//', '%']]; // el nivel 2 son las comparaciones
const COMPARADORES = ['==', '!=', '<', '>', '<=', '>=', 'in'];

function parsear(tokens, soloExpresion) {
  let p = 0;
  const ver = () => tokens[p];
  const tomar = () => tokens[p++];
  const esOp = (v) => ver().t === 'op' && ver().v === v;
  const esPal = (v) => ver().t === 'nombre' && ver().v === v;
  const error = (msg, linea) => fallo('SyntaxError', msg, linea || ver().linea || tokens[p - 1].linea);

  // --- Expresiones (de menor a mayor prioridad) ---
  function binaria(nivel) {
    if (nivel === NIVELES.length) return potencia();
    if (nivel === 2) return comparacion();
    let a = binaria(nivel + 1);
    while ((ver().t === 'op' || ver().t === 'nombre') && NIVELES[nivel].includes(ver().v)) {
      const op = tomar();
      const b = binaria(nivel + 1);
      a = { t: op.v === 'and' || op.v === 'or' ? 'log' : 'bin', op: op.v, a, b, linea: op.linea };
    }
    return a;
  }
  // a < b < c  funciona como en Python (se revisan todas las comparaciones)
  function comparacion() {
    if (esPal('not')) { const k = tomar(); return { t: 'no', e: comparacion(), linea: k.linea }; }
    const izq = binaria(3);
    const pares = [];
    for (;;) {
      let op = ver().v;
      if (ver().t === 'op' && COMPARADORES.includes(op)) tomar();
      else if (esPal('in')) tomar();
      else if (esPal('not') && tokens[p + 1].v === 'in') { tomar(); tomar(); op = 'not in'; }
      else break;
      pares.push([op, binaria(3)]);
    }
    return pares.length ? { t: 'cmp', izq, pares, linea: ver().linea } : izq;
  }
  function potencia() {
    let base = unario();
    if (esOp('**')) { const k = tomar(); base = { t: 'bin', op: '**', a: base, b: potencia(), linea: k.linea }; }
    return base;
  }
  function unario() {
    if (esOp('-')) { const k = tomar(); return { t: 'bin', op: '-', a: { t: 'const', v: 0 }, b: potencia(), linea: k.linea }; }
    return postfijo();
  }
  function listaHasta(cierre) {
    const items = [];
    while (!esOp(cierre)) {
      items.push(expresion());
      if (esOp(',')) tomar();
      else if (!esOp(cierre)) error(`Faltan comas o falta cerrar «${cierre}».`);
    }
    tomar();
    return items;
  }
  function postfijo() {
    let e = atomo();
    for (;;) {
      const linea = ver().linea;
      if (esOp('(')) { tomar(); e = { t: 'llamada', f: e, args: listaHasta(')'), linea }; }
      else if (esOp('[')) { tomar(); const i = expresion(); if (!esOp(']')) error('Falta cerrar el corchete «]».'); tomar(); e = { t: 'indice', obj: e, i, linea }; }
      else if (esOp('.')) { tomar(); e = { t: 'metodo', obj: e, nombre: tomar().v, linea }; }
      else return e;
    }
  }
  function atomo() {
    const k = tomar();
    if (k.t === 'num' || k.t === 'texto') return { t: 'const', v: k.v, linea: k.linea };
    if (k.t === 'fstr') return { t: 'fstr', partes: partirFstring(k.v, k.linea), linea: k.linea };
    if (k.t === 'nombre') {
      if (k.v === 'True' || k.v === 'False') return { t: 'const', v: k.v === 'True' };
      if (k.v === 'None') return { t: 'const', v: null };
      if (PALABRAS.includes(k.v)) error(`«${k.v}» es una palabra reservada de Python y aquí no puede ir.`, k.linea);
      return { t: 'nombre', v: k.v, linea: k.linea };
    }
    if (k.t === 'op' && k.v === '(') { const e = expresion(); if (!esOp(')')) error('Falta cerrar el paréntesis «)».'); tomar(); return e; }
    if (k.t === 'op' && k.v === '[') return { t: 'lista', items: listaHasta(']') };
    if (k.t === 'NL' || k.t === 'FIN') error('La línea termina antes de tiempo: parece que falta algo.', k.linea);
    error(`Algo no cuadra cerca de «${k.v}». Revisa que esté bien escrito.`, k.linea);
  }
  const expresion = () => binaria(0);

  // --- Instrucciones ---
  function bloque() {
    if (!esOp(':')) error('Falta el signo «:» al final de la línea.', tokens[p - 1].linea);
    const dosPuntos = tomar();
    if (ver().t !== 'NL') { const s = simple(); if (ver().t === 'NL') tomar(); return [s]; } // if x: print(1)
    tomar();
    if (ver().t !== 'INDENT') error('Después de «:» hace falta escribir el bloque en las líneas siguientes, con sangría (4 espacios).', dosPuntos.linea);
    tomar();
    const cuerpo = [];
    while (ver().t !== 'DEDENT' && ver().t !== 'FIN') cuerpo.push(instruccion());
    if (ver().t === 'DEDENT') tomar();
    return cuerpo;
  }
  function condicion() {
    const e = expresion();
    if (esOp('=')) error('Para comparar se usan dos signos «==». Un solo «=» sirve para guardar un valor en una variable.');
    return e;
  }
  function si() {
    const linea = tomar().linea; // if o elif
    const cond = condicion();
    const cuerpo = bloque();
    let sino = [];
    if (esPal('elif')) sino = [si()];
    else if (esPal('else')) { tomar(); sino = bloque(); }
    return { t: 'si', cond, cuerpo, sino, linea };
  }
  function simple() {
    const k = ver();
    if (k.t === 'nombre' && ['pass', 'break', 'continue'].includes(k.v)) { tomar(); return { t: { pass: 'nada', break: 'romper', continue: 'continuar' }[k.v], linea: k.linea }; }
    if (esPal('return')) {
      tomar();
      return { t: 'devolver', valor: ver().t === 'NL' ? null : expresion(), linea: k.linea };
    }
    const e = expresion();
    if (esOp('=')) {
      tomar();
      if (e.t === 'const') error('Al lado izquierdo del «=» debe ir el nombre de una variable (por ejemplo: vida = 100), no un valor.', k.linea);
      if (e.t !== 'nombre' && e.t !== 'indice') error('Al lado izquierdo del «=» debe ir el nombre de una variable.', k.linea);
      return { t: 'asignar', destino: e, valor: expresion(), linea: k.linea };
    }
    if (ver().t === 'op' && ['+=', '-=', '*=', '/=', '%=', '//=', '**='].includes(ver().v)) {
      const op = tomar().v.slice(0, -1);
      return { t: 'aug', op, destino: e, valor: expresion(), linea: k.linea };
    }
    return { t: 'expr', e, linea: k.linea };
  }
  function instruccion() {
    const k = ver();
    if (k.t === 'INDENT') error('Sangría inesperada: esta línea tiene espacios de más al inicio.');
    if (k.t === 'nombre') {
      if (NO_SOPORTADAS.includes(k.v)) error(`«${k.v}» todavía no está disponible en este mini-Python del juego.`);
      if (k.v === 'if') return si();
      if (k.v === 'else' || k.v === 'elif') error(`«${k.v}» solo puede ir justo después de un bloque «if» (con la misma sangría).`);
      if (k.v === 'while') { tomar(); const cond = condicion(); return { t: 'mientras', cond, cuerpo: bloque(), linea: k.linea }; }
      if (k.v === 'for') {
        tomar();
        const v = tomar();
        if (v.t !== 'nombre' || !esPal('in')) error('Un for se escribe así: for i in range(3):', k.linea);
        tomar();
        const iter = expresion();
        return { t: 'para', variable: v.v, iter, cuerpo: bloque(), linea: k.linea };
      }
      if (k.v === 'def') {
        tomar();
        const nombre = tomar().v;
        if (!esOp('(')) error('Después del nombre de la función van paréntesis: def nombre():', k.linea);
        tomar();
        const params = [];
        while (!esOp(')')) { params.push(tomar().v); if (esOp(',')) tomar(); else if (!esOp(')')) error('Faltan comas o paréntesis en la definición de la función.', k.linea); }
        tomar();
        return { t: 'def', nombre, params, cuerpo: bloque(), linea: k.linea };
      }
    }
    const s = simple();
    if (ver().t === 'NL') tomar();
    else if (ver().t !== 'FIN') error(`Algo no cuadra cerca de «${ver().v}». Revisa que esté bien escrito.`);
    return s;
  }

  // f"vida: {vida}"  →  partes de texto y expresiones
  function partirFstring(texto, linea) {
    return texto.split(/(\{[^}]*\})/).filter((x) => x !== '').map((parte) => {
      if (parte[0] !== '{') return { texto: parte };
      const [codigo, formato] = parte.slice(1, -1).split(/:(?=\.\d+f$)/);
      if (!codigo.trim()) fallo('SyntaxError', 'En un f-string hay unas llaves {} vacías.', linea);
      return { e: parsear(leerTokens(codigo), true), formato };
    });
  }

  if (soloExpresion) return expresion();
  const programa = [];
  while (ver().t !== 'FIN') programa.push(instruccion());
  return programa;
}

// ---------------------------------------------------------------------
// PASO 3: ejecutar el programa
// ---------------------------------------------------------------------
function correr(codigo, opciones = {}) {
  const salida = [];
  const global = {}; // variables del programa
  let pasos = 0, profundidad = 0, letras = 0;

  // Cada instrucción cuenta como un "paso": así un bucle infinito se detiene
  function paso(linea) {
    if (++pasos > 40000) fallo('Timeout', 'Tu programa tardó demasiado y se detuvo: puede haber un bucle que nunca termina. Revisa que la condición del while llegue a ser falsa.', linea);
  }
  function escribir(texto) {
    letras += texto.length;
    if (letras > 20000) fallo('Timeout', 'Tu programa imprimió demasiado texto: puede haber un bucle que nunca termina.');
    salida.push(texto);
  }

  // Sugerencia «¿Quisiste decir…?» usando cuántas letras cambian
  function distancia(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  }
  function buscar(nombre, ambito, linea) {
    if (tiene(ambito, nombre)) return ambito[nombre];
    if (tiene(global, nombre)) return global[nombre];
    if (tiene(integradas, nombre)) return integradas[nombre];
    const conocidos = Object.keys(ambito).concat(Object.keys(global), Object.keys(integradas));
    const mejor = conocidos.sort((a, b) => distancia(nombre, a) - distancia(nombre, b))[0];
    const pista = mejor && distancia(nombre.toLowerCase(), mejor.toLowerCase()) <= Math.max(1, nombre.length / 3) ? ` ¿Quisiste decir «${mejor}»?` : ' ¿La creaste antes con «=»? Las mayúsculas y minúsculas importan.';
    fallo('NameError', `No existe nada llamado «${nombre}».${pista}`, linea);
  }

  // Funciones que Python ya trae
  const integradas = {
    print: (a) => { escribir(a.map(aTexto).join(' ') + '\n'); return null; },
    len: ([x], l) => (typeof x === 'string' || Array.isArray(x) ? x.length : fallo('TypeError', `len() no funciona con ${tipoEs(x)}.`, l)),
    range: (a, l) => {
      if (!a.length || !a.every((x) => typeof x === 'number')) fallo('TypeError', 'range() necesita números enteros.', l);
      const [ini, fin, salto] = a.length === 1 ? [0, a[0], 1] : [a[0], a[1], a[2] || 1];
      const lista = [];
      for (let i = ini; salto > 0 ? i < fin : i > fin; i += salto) lista.push(i);
      return lista;
    },
    str: ([x]) => aTexto(x),
    int: ([x], l) => {
      if (typeof x === 'string' && !/^\s*-?\d+\s*$/.test(x)) fallo('ValueError', `No se puede convertir ${repr(x)} en un número entero.`, l);
      return typeof x === 'string' ? parseInt(x, 10) : Math.trunc(valor(x));
    },
    float: ([x], l) => (isNaN(Number(valor(x))) ? fallo('ValueError', `No se puede convertir ${repr(x)} en un número decimal.`, l) : new Dec(Number(valor(x)))),
    abs: ([x]) => (x instanceof Dec ? new Dec(Math.abs(x.n)) : Math.abs(x)),
    round: ([x]) => Math.round(valor(x)),
    min: (a) => (a.length === 1 ? a[0] : a).reduce((m, x) => (valor(x) < valor(m) ? x : m)),
    max: (a) => (a.length === 1 ? a[0] : a).reduce((m, x) => (valor(x) > valor(m) ? x : m)),
    sum: ([lista]) => lista.reduce((s, x) => operar('+', s, x), 0),
    input: (a, l) => fallo('RuntimeError', 'input() no está disponible dentro del juego: los datos ya vienen dados en cada reto.', l),
  };

  // Operaciones aritméticas (+ - * / // % **)
  function operar(op, a, b, linea) {
    if (op === '+' && typeof a === 'string' && typeof b === 'string') return a + b;
    if (op === '+' && Array.isArray(a) && Array.isArray(b)) return a.concat(b);
    if (op === '*' && typeof a === 'string' && typeof b === 'number') return a.repeat(Math.max(0, b));
    if (!esNumero(a) || !esNumero(b)) {
      const ayuda = op === '+' && (typeof a === 'string' || typeof b === 'string') ? ' Para unir un texto con un número, convierte el número con str(...).' : '';
      fallo('TypeError', `No se puede usar «${op}» entre ${tipoEs(a)} y ${tipoEs(b)}.${ayuda}`, linea);
    }
    const x = valor(a), y = valor(b);
    if (['/', '//', '%'].includes(op) && y === 0) fallo('ZeroDivisionError', 'No se puede dividir entre cero.', linea);
    const r = { '+': x + y, '-': x - y, '*': x * y, '/': x / y, '//': Math.floor(x / y), '%': ((x % y) + y) % y, '**': Math.pow(x, y) }[op];
    return a instanceof Dec || b instanceof Dec || op === '/' || (op === '**' && y < 0) ? new Dec(r) : r;
  }
  const igual = (a, b) => (esNumero(a) && esNumero(b) ? valor(a) === valor(b) : Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((x, i) => igual(x, b[i])) : a === b);
  function comparar(op, a, b, linea) {
    if (op === '==') return igual(a, b);
    if (op === '!=') return !igual(a, b);
    if (op === 'in' || op === 'not in') {
      const esta = typeof b === 'string' ? b.includes(a) : Array.isArray(b) ? b.some((x) => igual(x, a)) : fallo('TypeError', `No se puede usar «in» con ${tipoEs(b)}.`, linea);
      return op === 'in' ? esta : !esta;
    }
    const mismoTipo = (esNumero(a) && esNumero(b)) || (typeof a === 'string' && typeof b === 'string');
    if (!mismoTipo) fallo('TypeError', `No se puede comparar ${tipoEs(a)} con ${tipoEs(b)} usando «${op}».`, linea);
    const x = typeof a === 'string' ? a : valor(a), y = typeof b === 'string' ? b : valor(b);
    return op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y;
  }

  function posicion(lista, i, linea) {
    if (typeof i !== 'number') fallo('TypeError', 'El número de posición (índice) debe ser un entero.', linea);
    const k = i < 0 ? lista.length + i : i;
    if (k < 0 || k >= lista.length) fallo('IndexError', `La posición ${i} no existe: tiene ${lista.length} elemento(s) y empieza en la posición 0.`, linea);
    return k;
  }

  function evaluar(n, ambito) {
    switch (n.t) {
      case 'const': return n.v;
      case 'nombre': return buscar(n.v, ambito, n.linea);
      case 'lista': return n.items.map((e) => evaluar(e, ambito));
      case 'bin': return operar(n.op, evaluar(n.a, ambito), evaluar(n.b, ambito), n.linea);
      case 'no': return !verdadero(evaluar(n.e, ambito));
      case 'log': { const a = evaluar(n.a, ambito); return (n.op === 'and') === verdadero(a) ? evaluar(n.b, ambito) : a; }
      case 'cmp': {
        let izq = evaluar(n.izq, ambito);
        for (const [op, e] of n.pares) {
          const der = evaluar(e, ambito);
          if (!comparar(op, izq, der, n.linea)) return false;
          izq = der;
        }
        return true;
      }
      case 'fstr': return n.partes.map((x) => {
        if (x.texto !== undefined) return x.texto;
        const v = evaluar(x.e, ambito);
        return x.formato ? valor(v).toFixed(parseInt(x.formato.slice(1), 10)) : aTexto(v);
      }).join('');
      case 'indice': {
        const obj = evaluar(n.obj, ambito), i = evaluar(n.i, ambito);
        if (typeof obj !== 'string' && !Array.isArray(obj)) fallo('TypeError', `No se puede usar [ ] sobre ${tipoEs(obj)}.`, n.linea);
        return obj[posicion(obj, i, n.linea)];
      }
      case 'metodo': fallo('TypeError', `«.${n.nombre}» debe usarse con paréntesis: algo.${n.nombre}(...)`, n.linea); break;
      case 'llamada': {
        if (n.f.t === 'metodo') return llamarMetodo(evaluar(n.f.obj, ambito), n.f.nombre, n.args.map((a) => evaluar(a, ambito)), n.linea);
        return llamar(evaluar(n.f, ambito), n.args.map((a) => evaluar(a, ambito)), n.linea);
      }
    }
  }

  function llamar(f, args, linea) {
    paso(linea);
    if (typeof f === 'function') return f(args, linea); // función integrada
    if (!f || !f.cuerpo) fallo('TypeError', `No se puede «llamar» a ${tipoEs(f)} como si fuera una función. ¿Pusiste paréntesis de más?`, linea);
    if (args.length !== f.params.length) fallo('TypeError', `${f.nombre}() necesita ${f.params.length} dato(s) y le pasaste ${args.length}.`, linea);
    if (profundidad > 120) fallo('RecursionError', 'La función se llama a sí misma demasiadas veces sin parar (recursión sin fin).', linea);
    const local = {}; // variables propias de la función
    f.params.forEach((nombre, i) => { local[nombre] = args[i]; });
    profundidad++;
    const r = ejecutar(f.cuerpo, local);
    profundidad--;
    return r && r.t === 'devolver' ? r.v : null;
  }

  function llamarMetodo(obj, nombre, args, linea) {
    if (typeof obj === 'string' && nombre === 'upper') return obj.toUpperCase();
    if (typeof obj === 'string' && nombre === 'lower') return obj.toLowerCase();
    if (Array.isArray(obj) && nombre === 'append') { obj.push(args[0]); return null; }
    if (Array.isArray(obj) && nombre === 'pop') return obj.length ? obj.pop() : fallo('IndexError', 'No se puede sacar un elemento de una lista vacía.', linea);
    return fallo('TypeError', `${tipoEs(obj)} no tiene la acción «.${nombre}()».`, linea);
  }

  function asignar(destino, v, ambito) {
    if (destino.t === 'nombre') { (profundidad > 0 ? ambito : global)[destino.v] = v; return; }
    const lista = evaluar(destino.obj, ambito);
    if (!Array.isArray(lista)) fallo('TypeError', `No se puede asignar con [ ] sobre ${tipoEs(lista)}.`, destino.linea);
    lista[posicion(lista, evaluar(destino.i, ambito), destino.linea)] = v;
  }

  // Ejecuta una lista de instrucciones. Devuelve una señal si hay return/break/continue
  function ejecutar(lista, ambito) {
    for (const s of lista) {
      const r = una(s, ambito);
      if (r) return r;
    }
  }
  function una(s, ambito) {
    paso(s.linea);
    switch (s.t) {
      case 'expr': evaluar(s.e, ambito); break;
      case 'asignar': asignar(s.destino, evaluar(s.valor, ambito), ambito); break;
      case 'aug': asignar(s.destino, operar(s.op, evaluar(s.destino, ambito), evaluar(s.valor, ambito), s.linea), ambito); break;
      case 'si': return ejecutar(verdadero(evaluar(s.cond, ambito)) ? s.cuerpo : s.sino, ambito);
      case 'mientras':
        while (verdadero(evaluar(s.cond, ambito))) {
          paso(s.linea);
          const r = ejecutar(s.cuerpo, ambito);
          if (r && r.t === 'romper') break;
          if (r && r.t === 'devolver') return r;
        }
        break;
      case 'para': {
        const cosas = evaluar(s.iter, ambito);
        if (typeof cosas !== 'string' && !Array.isArray(cosas)) fallo('TypeError', `No se puede recorrer ${tipoEs(cosas)} con un for. Usa una lista, un texto o range(...).`, s.linea);
        for (const x of Array.from(cosas)) {
          paso(s.linea);
          (profundidad > 0 ? ambito : global)[s.variable] = x;
          const r = ejecutar(s.cuerpo, ambito);
          if (r && r.t === 'romper') break;
          if (r && r.t === 'devolver') return r;
        }
        break;
      }
      case 'def': (profundidad > 0 ? ambito : global)[s.nombre] = { nombre: s.nombre, params: s.params, cuerpo: s.cuerpo }; break;
      case 'devolver':
        if (profundidad === 0) fallo('SyntaxError', '«return» solo se puede usar dentro de una función (dentro de un def).', s.linea);
        return { t: 'devolver', v: s.valor ? evaluar(s.valor, ambito) : null };
      case 'romper': case 'continuar': return { t: s.t };
    }
  }

  // ----- Correr el programa -----
  const desfase = opciones.lineOffset || 0;
  const traducir = (e) => {
    if (!e.tipo) throw e; // error nuestro (no del jugador)
    return { type: e.tipo, msg: e.message, line: e.linea ? Math.max(1, e.linea - desfase) : null };
  };
  let error = null;
  try {
    const r = ejecutar(parsear(leerTokens(codigo)), global);
    if (r && (r.t === 'romper' || r.t === 'continuar')) fallo('SyntaxError', '«break» y «continue» solo se pueden usar dentro de un bucle (for o while).');
  } catch (e) { error = traducir(e); }

  return {
    ok: !error,
    output: salida.join(''),
    error,
    // Evalúa una expresión (por ejemplo danio(10, True)) con las variables del programa
    evalExpr(texto) {
      try { return { ok: true, value: repr(evaluar(parsear(leerTokens(texto), true), global)) }; }
      catch (e) { return { ok: false, error: traducir(e) }; }
    },
  };
}

const PyMini = { run: correr };
if (typeof module !== 'undefined') module.exports = PyMini;
