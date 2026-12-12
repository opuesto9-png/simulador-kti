# Simulador KTI — guía para Claude Code

Simulador de entrenamiento de operador de la **Planta de Gas KTI** (turboexpansor, Fluxus/Pluspetrol, Centenario – Neuquén).
Lo usa Maxi (operador de planta) en su compu para practicar escenarios. Respondé y escribí la interfaz **en español rioplatense**.

## Qué es
- App web PWA de un solo archivo: `index.html` (HTML + CSS + JS, sin build ni dependencias).
- Se publica en GitHub Pages desde este repo (`opuesto9-png/simulador-kti`, rama `main`, archivos sueltos en la raíz, sin carpetas).
- `sw.js`: service worker cache-first. **No hace falta tocar `VERSION`**: el workflow de publicación la reemplaza sola por fecha + commit, así la app instalada siempre se actualiza. La app detecta la versión nueva sola (barra "Hay una actualización").
- `*.jpg`: capturas reales del DCS Honeywell Experion, una por pantalla. Se muestran como "captura real" de referencia. Si agregás una, sumala a `ASSETS` en `sw.js`.
- `docs/`: PFD ACEN-101-PL-Y-032 rev 2 (diseño original) y foto de la pantalla Expansor con tags.

## Regla de oro
**La operación real manda.** Las capturas del DCS y lo que dice Maxi tienen prioridad sobre el PFD/P&ID (diseño de hace ~40 años). Antes de dibujar o cambiar una pantalla, mirá la captura `.jpg` correspondiente. Ante dudas de proceso, preguntale a Maxi en vez de inventar (él a veces lee solo parte de las preguntas: repreguntá lo que quede sin respuesta).

## Estructura de `index.html` (aprox. por línea)
| Zona | Qué hay |
|---|---|
| `<script>` 1 (~1819–7169) | Motor del simulador |
| `const state` (~1885) | Estado global: `vessels`, `pumps`, `reboilers`, `aeros`, `compressors` (`MC_KEYS`), `recompressors` (`RC_KEYS`), `boosterRecycleSP/PV`, `jtOpen`, `tic0201`, etc. |
| `applyColdResetPreset()` (~2213) | Arranque desde planta fría (se llama al cargar) |
| `const AREAS` (~2353) | Las 20 pantallas: `sec`, `gauges`, `zones` (límites de alarma) |
| `triggerPlantESD()` (~2919) | Parada de emergencia |
| `stepPhysics()` (~4692) | Física; corre `simSpeed` veces por tick de 1 s. Al final arma `state.lastV` (~5078) |
| `tick()` (~5647) | Bucle principal (`setInterval(tick,1000)`) |
| `<script>` 2 (~7170–9279) | **Gemelo 3D** (vista oficial): IIFE que dibuja SVG isométrico por área |
| ~9063 | Datos de diseño del PFD (`PFD`, `pfdKeys`, `pfdHtml`) |
| `<script>` 3 (~9280) | "Promote": pasa piezas del panel viejo al gemelo y oculta la solapa Panel de Control |
| `<script>` 4 (~9347) | Registro del service worker y aviso de actualización |

### Convenciones del gemelo
- Leer valores con `state.lastV` (helper `V(key)`), **no** `state.vals`.
- Escenas por tipo (`C.kind`): col, deet, refdeet, storage, hx, exp, rc, recont, sep, comp, gas1, plant, filt, tow, regen, ha, hb, ho, fuel.
- Helpers SVG: `line`, `rd` (lectura), `ctl` (caja controlador A/M/C con SP/PV), `valve`, `pump`, `aero2x2`, `hDrum`, `vDrum`, `column`, `reboiler`, `tColor`.
- Panel lateral: `valsHtml` / `controlsHtml`; acciones `data-tw-act` → `cryoAct` / `recepAct` / `deshAct` / `servAct`.
- Navegación: `window.twinGoto(areaId)`.
- **Vista detallada** (`<script>` propio antes del gemelo, `window.KTIIso`): motor isométrico real en metros (`box`, `lathe`, `pipe`, `gateValve`, `controlValve`, `platformArc`, `railingArc`, `grp`). `KTIIso.depro(f)` arma la geometría del Depropanizador; se rearma solo cuando cambia qué está en marcha (bombas, ventiladores, flujos) y las etiquetas se refrescan cada segundo (`renderDet` en el gemelo). Las otras 18 escenas están en `KTIIso.scenes[kind]` (piezas: `vVessel`, `hVessel`, `exch`, `pumpU`, `aeroU`, `compPkg`, `turbo`, `furnace`, `tank`, `coldBox`, `shelter`, `rack`); cada una marca con `T(eq, punto, offset)` dónde va la etiqueta de cada equipo. Qué cambia el dibujo de cada tipo está en `DYN[kind]`; las etiquetas leen los dos primeros KPI que muestra el panel lateral para ese equipo (`kpisOf`), salvo los casos de `DET_CUSTOM`. Las 20 pantallas están en `DET_AREAS`; el selector "Vista detallada / Vista clásica" se guarda en `localStorage` (`kti-twin-vista`).

## Comportamientos ya acordados con Maxi (no romper)
- Arranca desde planta fría y los tiempos de estabilización son realistas (velocidades 1/4/10/30×).
- Controladores de nivel en AUTO desde el arranque en frío.
- Acumuladores de reflujo propano/butano llenos **no** son condición de paro.
- Hot oil D82.1101: inventario cerrado; el nivel varía con bombas, demanda de reboilers y hornos. Sube ~13 °F/min.
- Reboilers: válvulas de hot oil en AUTO/MAN con pasos finos y transferencia sin salto.
- Fraccionamiento: las torres se llenan en cadena a partir de la criogenia/turbo.
- **Expansor**: hay UNA sola recirculación, **FIC0301** (entre entrada y salida del booster, de donde toman los recompresores, válvula NO, normal SP 60 %). Cerrarla sube la presión del recontactor (PIC0306) y la descarga del booster (PIC0302). La **JT es PIC0301A** (SP 840): abre sola cuando el turbo se detiene (<3000 rpm) o con ESD. `state.recircOpen` quedó fijo en 0 (legado).
- TIC0201 (calentador gas de regeneración D21.0201): CAS por defecto, SP desde la secuencia de torres (485 °F calentando, 100 °F fuera de calentamiento); AUTO y MAN operables.
- Compresores de entrada y recompresores se arrancan/paran por máquina.
- Clima en vivo de Centenario (viento, lluvia, temperatura) afecta los aeroenfriadores.

## Pendientes / preguntas abiertas
- Calibrar el expansor con la foto del 08/11 (FIC0301 53 %, PIC0306 262 psig): falta saber el SP del PIC0305 y cuánto se mueve la presión por cada 10 % de recirculación.
- "Selector" (58,56 en la pantalla Expansor): no está modelado; falta saber qué selecciona.
- Ciclo de torres deshidratadoras comprimido a 60 s por torre: falta duración real de cada paso.
- Totalizadores estáticos en Medición/Totales/Gas Combustible: falta saber qué son.

## Probar
```bash
python3 -m http.server 8766          # en la carpeta del repo
# abrir http://localhost:8766/index.html
npm test                             # requiere: npm i && npx playwright install chromium
```
- `regresion.js` + `checks.js`: verifican los **comportamientos acordados** de arriba (FIC0301 sube/baja PIC0306 y PIC0302, la JT abre con ESD o turbo <3000 rpm, FIC0301 abre con ESD, acumuladores llenos no disparan, hot oil ~13 °F/min, reboilers AUTO→MAN sin salto, LIC en AUTO y TIC0201 en CAS en frío). Corren la física paso a paso (1 paso = 1 s) con azar de semilla fija.
- `smoke.js`: arranca la planta en régimen, recorre las 20 pantallas del gemelo y falla si hay errores de JavaScript.
- Si cambiás un comportamiento acordado con Maxi, actualizá también su prueba en `checks.js`. Si agregás uno nuevo, sumale una prueba.
- Sin Node: con el servidor andando, en la consola del navegador cargá `checks.js` (instrucciones al principio del archivo) y corré `await ktiChecks()`.

## Publicar
`git add -A && git commit -m "..." && git push`. El workflow `.github/workflows/publicar.yml` corre las pruebas y, **solo si pasan**, publica en GitHub Pages con `VERSION` nueva (1–3 min). Si fallan, queda en línea la versión anterior: mirá el error en la pestaña Actions del repo.
(Requiere, una sola vez: Settings → Pages → Source: "GitHub Actions".)
