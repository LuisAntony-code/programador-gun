# BugBlaster

Juego 2D para aprender Python: corres, saltas y disparas, y resuelves retos de código para mejorar a tu robot.

## Jugar

Abre `BugBlaster/index.html` en el navegador.

| Tecla | Acción |
|---|---|
| `A` `D` / `←` `→` | Moverse |
| `W` / `↑` / `Espacio` | Saltar |
| Ratón + clic, o `J` | Disparar |
| `E` | Hackear una terminal |
| `F` | Ráfaga |
| `Shift` | Dash |
| `Esc` | Pausa |

## Archivos

- `js/pyinterp.js`: ejecuta el código Python del jugador
- `js/challenges.js`: los retos
- `js/levels.js`: los mundos
- `js/game.js`: la lógica del juego
- `js/render.js`: el dibujo
- `js/challenge-ui.js`: la ventana de los retos
- `js/main.js`: menús y guardado
- `js/audio.js`: sonidos

## Pruebas

```bash
node BugBlaster/tests/interp.test.js
node BugBlaster/tests/challenges.test.js
node BugBlaster/tests/levels.test.js
node BugBlaster/tests/ui.e2e.js
node BugBlaster/tests/bot.e2e.js
```
