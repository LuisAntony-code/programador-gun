// =====================================================================
//  Los retos de programación (Python) y cómo se revisan.
//  Tipos de reto:
//    completar → rellena el hueco «___»
//    ordenar   → ordena las líneas para que el programa dé la salida pedida
//    predecir  → ¿qué imprimirá este código?
//    escribir  → escribe (o corrige) código; se prueba con casos de prueba
//  Siempre se EJECUTA el código con PyMini: no se comparan textos "de memoria".
//  skill (dificultad): 0 = guiado, 1 = normal, 2 = experto
// =====================================================================
// En el navegador PyMini ya existe; en Node (pruebas) hay que cargarlo
const Py = typeof require !== 'undefined' ? require('./pyinterp.js') : PyMini;
const BLANK = '___';

const LIST = [
  {
    id: 'w1a', world: 1, type: 'completar', bug: 'NameError', title: 'Munición',
    story: 'El Bug Variable borró tu munición. ¡Guarda 10 balas en una variable llamada <b>municion</b>!',
    code: 'municion = ___',
    choices: ['10', '"balas"', 'diez'], solution: '10', accept: ['10'],
    explain: 'Una <b>variable</b> es una cajita con nombre. Aquí <code>municion</code> guarda el número 10, y tu robot ya puede cargar más balas.',
    hints: ['Una variable guarda un valor. ¿Qué valor es un número que puedes contar?', 'El valor va a la derecha del signo «=». Quieres 10 balas.', 'Escribe 10 en el hueco: <code>municion = 10</code>'],
  },
  {
    id: 'w1b', world: 1, type: 'ordenar', bug: 'Orden de ejecución', title: 'Cálculo de vida',
    story: 'Para curarte, tu robot calcula la vida que le queda tras un golpe. <b>Ordena las líneas</b> para que el programa muestre <code>70</code>.',
    lines: ['vida = 100', 'dano = 30', 'vida = vida - dano', 'print(vida)'],
    extra: ['vida = 0'], expectOut: '70',
    solution: ['vida = 100', 'dano = 30', 'vida = vida - dano', 'print(vida)'],
    explain: 'Python lee el código <b>de arriba hacia abajo</b>: primero hay que crear las variables y después usarlas.',
    hints: ['Python ejecuta línea por línea, de arriba hacia abajo. Una variable debe existir antes de usarla.', 'Primero crea <code>vida</code> y <code>dano</code>. Luego resta. Al final, muestra el resultado.', 'Orden: vida = 100 · dano = 30 · vida = vida - dano · print(vida)'],
  },
  {
    id: 'w1c', world: 1, type: 'escribir', boss: true, bug: 'Jefe: Bug Variable', title: 'Terminal del Jefe',
    story: '¡Hackea al jefe! Crea la variable <b>energia</b> con valor 50, súmale 25 y muéstrala con <code>print</code>. Debe imprimir <code>75</code>.',
    starter: ['energia = ___\nenergia = energia + ___\nprint(___)', '# 1) crea energia con valor 50\n# 2) súmale 25\n# 3) imprímela\n', ''],
    tests: [
      { label: 'imprime 75', expectOut: '75' },
    ],
    require: [{ re: /energia\s*=/, msg: 'Crea la variable <code>energia</code> con «=».' }, { re: /print\s*\(/, msg: 'Usa <code>print(...)</code> para mostrar el resultado.' }],
    solution: 'energia = 50\nenergia = energia + 25\nprint(energia)',
    explain: 'Las variables pueden cambiar: <code>energia = energia + 25</code> lee el valor viejo, le suma 25 y lo guarda otra vez.',
    hints: ['Son tres pasos: crear la variable, sumarle, y mostrarla.', 'Para sumar a una variable: <code>energia = energia + 25</code>. Para mostrarla: <code>print(energia)</code>.', 'energia = 50 · energia = energia + 25 · print(energia)'],
  },
  {
    id: 'w1x', world: 1, type: 'predecir', bonus: true, bug: 'Chip secreto', title: 'Chip secreto',
    story: 'Un chip de datos se abre si adivinas la salida. <b>¿Qué imprime este código?</b>',
    code: 'energia = 5\nenergia = energia + 3\nenergia = energia * 2\nprint(energia)',
    choices: ['8', '16', '10', '13'], solution: '16',
    explain: 'Paso a paso: 5 → 5 + 3 = 8 → 8 × 2 = 16.',
    hints: ['Sigue el código línea por línea y anota el valor de <code>energia</code> en cada paso.', 'Empieza en 5. Luego +3, y después ×2.', 'La respuesta es 16.'],
  },
  {
    id: 'w2a', world: 2, type: 'completar', bug: 'Fantasma Null', title: 'Escopeta cercana',
    story: 'Un Fantasma Null bloquea la puerta. Si está <b>cerca</b> (distancia menor que 3), el robot debe cambiar a escopeta. ¿Qué operador falta?',
    code: 'distancia = 2\nif distancia ___ 3:\n    print("escopeta")\nelse:\n    print("rifle")',
    choices: ['<', '>', '=='], solution: '<', expectOut: 'escopeta',
    explain: 'Un <b>if</b> decide con una condición. <code>2 &lt; 3</code> es verdadero, así que se ejecuta el bloque del <code>if</code> y no el del <code>else</code>.',
    hints: ['Queremos escopeta cuando la distancia es MENOR que 3.', 'El símbolo «&lt;» significa «menor que».', 'Escribe &lt; en el hueco: <code>if distancia &lt; 3:</code>'],
  },
  {
    id: 'w2b', world: 2, type: 'escribir', kind: 'corregir', bug: 'Error de sintaxis', title: 'Compuerta rota',
    story: 'El Error de Sintaxis rompió esta compuerta. <b>Corrige el código</b> para que imprima <code>a mitad</code>.',
    starter: ['vida = 40\nif vida = 40:   # ← aquí está el error\n    print("a mitad")\nelse:\n    print("otra cosa")', 'vida = 40\nif vida = 40:\n    print("a mitad")\nelse:\n    print("otra cosa")', 'vida = 40\nif vida = 40:\n    print("a mitad")\nelse:\n    print("otra cosa")'],
    tests: [
      { label: 'imprime a mitad', expectOut: 'a mitad' },
    ],
    solution: 'vida = 40\nif vida == 40:\n    print("a mitad")\nelse:\n    print("otra cosa")',
    explain: 'Un solo «=» <b>guarda</b> un valor. Dos «==» <b>comparan</b>. En un <code>if</code> casi siempre quieres comparar.',
    hints: ['Lee el mensaje de error: te dice qué signo usar para comparar.', 'En el <code>if</code> estás comparando, no guardando. Cambia «=» por otra cosa.', 'Debe ser <code>if vida == 40:</code>'],
  },
  {
    id: 'w2c', world: 2, type: 'escribir', boss: true, bug: 'Jefe: Si-Entonces', title: 'Terminal del Jefe',
    story: 'La variable <b>vida</b> ya existe. Escribe un <b>if / else</b>: si <code>vida &lt; 30</code> imprime <code>peligro</code>; si no, imprime <code>ok</code>.',
    starter: ['if vida ___ 30:\n    print("___")\nelse:\n    print("___")', '# La variable vida ya existe.\n# Escribe tu if / else aquí:\n', ''],
    tests: [
      { label: 'vida = 20', prelude: 'vida = 20\n', expectOut: 'peligro' },
      { label: 'vida = 90', prelude: 'vida = 90\n', expectOut: 'ok' },
      { label: 'vida = 29', prelude: 'vida = 29\n', expectOut: 'peligro' },
      { label: 'vida = 30', prelude: 'vida = 30\n', expectOut: 'ok' },
    ],
    require: [{ re: /\bif\b/, msg: 'Usa un <code>if</code> para decidir.' }],
    solution: 'if vida < 30:\n    print("peligro")\nelse:\n    print("ok")',
    explain: 'Tu programa funciona con <b>cualquier</b> valor de vida: el robot decide solo. ¡Eso es programar!',
    hints: ['Estructura: <code>if condición:</code> y debajo (con 4 espacios) lo que se hace; luego <code>else:</code>.', 'La condición es <code>vida &lt; 30</code>. Los textos van entre comillas dentro de print.', 'if vida &lt; 30: ⏎ &nbsp;&nbsp;&nbsp;&nbsp;print("peligro") ⏎ else: ⏎ &nbsp;&nbsp;&nbsp;&nbsp;print("ok")'],
  },
  {
    id: 'w2x', world: 2, type: 'ordenar', bonus: true, bug: 'Chip secreto', title: 'Chip secreto',
    story: 'Ordena la cadena de decisiones para que el robot imprima <code>normal</code>.',
    lines: ['energia = 50', 'if energia > 80:', '    print("turbo")', 'elif energia > 30:', '    print("normal")', 'else:', '    print("ahorro")'],
    extra: ['    print("max")'], expectOut: 'normal',
    solution: ['energia = 50', 'if energia > 80:', '    print("turbo")', 'elif energia > 30:', '    print("normal")', 'else:', '    print("ahorro")'],
    explain: '<code>elif</code> significa «si no, pero si…». Python revisa las condiciones en orden y ejecuta solo la primera verdadera.',
    hints: ['Primero se crea la variable. Luego va el <code>if</code>, después los <code>elif</code>, y al final el <code>else</code>.', 'Cada <code>print</code> va justo debajo de su condición.', 'Sigue el orden en que está en la solución: energia, if, turbo, elif, normal, else, ahorro.'],
  },
  {
    id: 'w3a', world: 3, type: 'completar', bug: 'Bug Repetidor', title: 'Ráfaga de 3',
    story: 'Tu robot debe disparar una <b>ráfaga de 3 balas</b>. ¿Cuántas veces tiene que repetir el bucle?',
    code: 'for i in range(___):\n    print("pew")',
    choices: ['2', '3', '4'], solution: '3', expectOut: 'pew\npew\npew',
    explain: 'Un <b>for</b> repite un bloque. <code>range(3)</code> hace que el bloque se ejecute 3 veces: ¡una ráfaga!',
    hints: ['Cuenta cuántas veces quieres ver «pew».', 'range(N) repite exactamente N veces.', 'Escribe 3 en el hueco.'],
  },
  {
    id: 'w3b', world: 3, type: 'escribir', kind: 'corregir', bug: 'Bucle Infinito', title: 'El bucle que no termina',
    story: 'Un <b>Bucle Infinito</b> bloquea la fábrica: este código nunca termina. <b>Arréglalo</b> para que imprima «pew» 3 veces y se detenga.',
    starter: ['contador = 0\nwhile contador < 3:\n    print("pew")\n    # ← falta algo aquí que cambie contador', 'contador = 0\nwhile contador < 3:\n    print("pew")', 'contador = 0\nwhile contador < 3:\n    print("pew")'],
    tests: [
      { label: 'imprime pew 3 veces', expectOut: 'pew\npew\npew' },
    ],
    solution: 'contador = 0\nwhile contador < 3:\n    print("pew")\n    contador = contador + 1',
    explain: 'Un <code>while</code> sigue mientras su condición sea verdadera. Si <code>contador</code> nunca cambia, ¡nunca termina! Hay que actualizarlo dentro del bucle.',
    hints: ['La condición es <code>contador &lt; 3</code>. ¿Qué pasa con <code>contador</code> en cada vuelta?', 'Dentro del bucle falta una línea que <b>aumente</b> <code>contador</code>.', 'Agrega, con 4 espacios: <code>contador = contador + 1</code>'],
  },
  {
    id: 'w3c', world: 3, type: 'escribir', boss: true, bug: 'Jefe: Bucle Maestro', title: 'Terminal del Jefe',
    story: 'Imprime los números del <b>1 al 5</b>, uno por línea, usando un <b>bucle</b>.',
    starter: ['for numero in range(___, ___):\n    print(numero)', '# Usa un bucle for con range(...)\n', ''],
    tests: [
      { label: 'imprime 1 al 5', expectOut: '1\n2\n3\n4\n5' },
    ],
    require: [{ re: /\b(for|while)\b/, msg: 'Usa un bucle (<code>for</code> o <code>while</code>) en vez de escribir cinco print.' }],
    solution: 'for n in range(1, 6):\n    print(n)',
    explain: '<code>range(1, 6)</code> empieza en 1 y se detiene <i>antes</i> del 6. ¡Cinco vueltas!',
    hints: ['Un <code>for</code> con <code>range</code> cuenta por ti.', '<code>range(a, b)</code> va desde a hasta b-1. Para llegar al 5, b debe ser 6.', 'for n in range(1, 6): ⏎ &nbsp;&nbsp;&nbsp;&nbsp;print(n)'],
  },
  {
    id: 'w3x', world: 3, type: 'predecir', bonus: true, bug: 'Chip secreto', title: 'Chip secreto',
    story: '¿Qué imprime este bucle?',
    code: 'total = 0\nfor i in range(4):\n    total = total + 2\nprint(total)',
    choices: ['4', '6', '8', '10'], solution: '8',
    explain: 'El bucle da 4 vueltas y en cada una suma 2: 2 + 2 + 2 + 2 = 8.',
    hints: ['¿Cuántas vueltas da <code>range(4)</code>?', 'Cada vuelta suma 2 a <code>total</code>.', '4 vueltas × 2 = 8.'],
  },
  {
    id: 'w4a', world: 4, type: 'completar', bug: 'Función sin llamar', title: 'Llamar a la función',
    story: 'Definiste una función pero tu robot no obedece: ¡hay que <b>llamarla</b>! ¿Qué va después de <code>saludar</code>?',
    code: 'def saludar():\n    print("hola")\n\nsaludar___',
    choices: ['()', '[]', ':'], solution: '()', expectOut: 'hola',
    explain: '<code>def</code> <b>crea</b> la función; los paréntesis <code>()</code> la <b>ejecutan</b>. Una función es una receta que puedes usar muchas veces.',
    hints: ['Definir una función no la ejecuta todavía.', 'Para ejecutarla se escriben paréntesis después de su nombre.', 'Escribe () en el hueco: <code>saludar()</code>'],
  },
  {
    id: 'w4b', world: 4, type: 'ordenar', bug: 'Función desordenada', title: 'Cuadrado',
    story: 'Ordena el código para que imprima el cuadrado de 5: <code>25</code>.',
    lines: ['def cuadrado(n):', '    return n * n', 'print(cuadrado(5))'],
    extra: ['    return n + n'], expectOut: '25',
    solution: ['def cuadrado(n):', '    return n * n', 'print(cuadrado(5))'],
    explain: '<code>return</code> devuelve el resultado de la función. Primero se <b>define</b> la función y luego se <b>usa</b>.',
    hints: ['Una función se define antes de usarla.', 'El <code>return</code> va dentro de la función (con sangría).', 'def, return, y por último el print.'],
  },
  {
    id: 'w4c', world: 4, type: 'escribir', boss: true, bug: 'Jefe: Función Maestra', title: 'Terminal del Jefe',
    story: 'Crea la función <b>danio(base, critico)</b>: si <code>critico</code> es <code>True</code> devuelve el <b>doble</b> de <code>base</code>; si no, devuelve <code>base</code>.',
    starter: ['def danio(base, critico):\n    if critico:\n        return ___\n    else:\n        return ___', '# Define la función danio(base, critico)\n', ''],
    tests: [
      { label: 'danio(10, True)', call: 'danio(10, True)', expect: '20' },
      { label: 'danio(10, False)', call: 'danio(10, False)', expect: '10' },
      { label: 'danio(7, True)', call: 'danio(7, True)', expect: '14' },
    ],
    require: [{ re: /def\s+danio\s*\(/, msg: 'Define la función con <code>def danio(base, critico):</code>' }],
    solution: 'def danio(base, critico):\n    if critico:\n        return base * 2\n    else:\n        return base',
    explain: '¡Combinaste <b>función + parámetros + if</b>! Eso es lo que hacen los videojuegos de verdad para calcular el daño.',
    hints: ['Una función recibe datos (parámetros) y <code>return</code> devuelve un resultado.', 'Dentro usa un <code>if critico:</code>. Si es verdadero devuelve <code>base * 2</code>, si no <code>base</code>.', 'def danio(base, critico): ⏎ &nbsp;&nbsp;&nbsp;&nbsp;if critico: ⏎ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;return base * 2 ⏎ &nbsp;&nbsp;&nbsp;&nbsp;return base'],
  },
  {
    id: 'w4x', world: 4, type: 'predecir', bonus: true, bug: 'Chip secreto', title: 'Chip secreto',
    story: '¿Qué imprime este código?',
    code: 'def doble(n):\n    return n * 2\n\nprint(doble(4) + 1)',
    choices: ['8', '9', '10', '12'], solution: '9',
    explain: '<code>doble(4)</code> devuelve 8, y luego se le suma 1: 9.',
    hints: ['Resuelve primero lo que está dentro: <code>doble(4)</code>.', 'doble(4) = 8. Después, +1.', 'La respuesta es 9.'],
  },
];

const byId = {};
LIST.forEach((reto) => { byId[reto.id] = reto; });

// Quita espacios al final de cada línea y saltos de línea sobrantes
const limpiar = (texto) => String(texto).replace(/\r/g, '').split('\n').map((l) => l.trimEnd()).join('\n').replace(/^\n+|\n+$/g, '');

// «Línea 3: mensaje»
function friendlyError(error) {
  return error ? (error.line ? `Línea ${error.line}: ` : '') + error.msg : '';
}

// Lo que debe imprimir un reto (en «predecir» se calcula ejecutando el código)
function expectedOutput(reto) {
  if (reto.type === 'predecir') return limpiar(Py.run(reto.code).output);
  return reto.expectOut == null ? null : limpiar(reto.expectOut);
}

// Código inicial del editor según la dificultad
function starterFor(reto, skill) {
  return (reto.starter || [])[skill] || '';
}

// Ejecuta un código y revisa que imprima lo esperado
function revisarSalida(codigo, esperado) {
  const r = Py.run(codigo);
  if (!r.ok) return { ok: false, error: r.error, output: r.output, message: friendlyError(r.error) };
  const ok = limpiar(r.output) === limpiar(esperado);
  const message = ok ? '' : `El programa imprimió «${limpiar(r.output) || '(nada)'}» pero debía imprimir «${limpiar(esperado)}».`;
  return { ok, output: r.output, message };
}

// Revisa un reto de «escribir»: requisitos + todos los casos de prueba
function revisarCodigo(reto, codigo) {
  if (!codigo.replace(/#.*$/gm, '').trim()) return { ok: false, message: 'Escribe tu código en el editor.' };
  if (codigo.includes(BLANK)) return { ok: false, message: 'Todavía quedan huecos «___» por rellenar.' };
  for (const req of reto.require || []) {
    if (!req.re.test(codigo)) return { ok: false, message: req.msg };
  }
  const results = [];
  let primerError = null, primeraSalida = '';
  reto.tests.forEach((prueba, i) => {
    const antes = prueba.prelude || ''; // código previo, por ejemplo: vida = 20
    const r = Py.run(antes + codigo, { lineOffset: antes.split('\n').length - 1 });
    if (i === 0) primeraSalida = r.output;
    let resultado;
    if (!r.ok) {
      resultado = { ok: false, label: prueba.label, got: friendlyError(r.error), isError: true };
      primerError = primerError || r.error;
    } else if (prueba.call !== undefined) {
      const ev = r.evalExpr(prueba.call); // por ejemplo: danio(10, True)
      resultado = { ok: ev.ok && ev.value === prueba.expect, label: prueba.label, got: ev.ok ? ev.value : friendlyError(ev.error), want: prueba.expect, isError: !ev.ok };
      if (!ev.ok) primerError = primerError || ev.error;
    } else {
      const got = limpiar(r.output), want = limpiar(prueba.expectOut);
      resultado = { ok: got === want, label: prueba.label, got, want };
    }
    results.push(resultado);
  });
  const ok = results.every((x) => x.ok);
  const message = ok ? '' : primerError ? friendlyError(primerError) : 'Algún caso de prueba falló. Revisa la lista de abajo.';
  return { ok, results, output: primeraSalida, error: primerError, message };
}

// Revisa la respuesta del jugador. resp = { value } | { lines } | { code }
function validate(reto, resp) {
  if (reto.type === 'completar') {
    const valor = String(resp.value === undefined ? '' : resp.value).trim();
    if (!valor) return { ok: false, message: 'Elige o escribe algo para rellenar el hueco.' };
    if (reto.expectOut != null) return revisarSalida(reto.code.replace(BLANK, valor), reto.expectOut);
    const ok = reto.accept.includes(valor);
    return { ok, message: ok ? '' : 'Esa no es la respuesta. ¡Prueba otra o pide una pista!' };
  }
  if (reto.type === 'predecir') {
    const valor = limpiar(resp.value === undefined ? '' : resp.value).replace(/^["']|["']$/g, '');
    if (!valor) return { ok: false, message: 'Escribe o elige tu respuesta.' };
    const ok = valor === expectedOutput(reto);
    return { ok, message: ok ? '' : 'Casi. Sigue el código línea por línea, anotando cuánto vale cada variable.' };
  }
  if (reto.type === 'ordenar') {
    const usadas = resp.lines || [];
    if (!usadas.length) return { ok: false, message: 'Arrastra o toca las líneas para armar tu programa.' };
    if (usadas.slice().sort().join('\n') !== reto.lines.slice().sort().join('\n')) {
      return { ok: false, message: usadas.length > reto.lines.length ? 'Sobra alguna línea: no todas las tarjetas se usan.' : 'Faltan líneas: usa todas las tarjetas necesarias.' };
    }
    return revisarSalida(usadas.join('\n'), reto.expectOut);
  }
  return revisarCodigo(reto, String(resp.code || ''));
}

// La respuesta correcta, en el formato de validate() (para las pruebas)
function solutionSubmission(reto) {
  if (reto.type === 'completar') return { value: reto.solution };
  if (reto.type === 'predecir') return { value: expectedOutput(reto) };
  if (reto.type === 'ordenar') return { lines: reto.solution };
  return { code: reto.solution };
}

const Challenges = { LIST, byId, validate, expectedOutput, starterFor, solutionSubmission, friendlyError, normOut: limpiar, BLANK };
if (typeof module !== 'undefined') module.exports = Challenges;
