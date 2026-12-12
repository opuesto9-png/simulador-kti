// Pruebas de regresión: comportamientos acordados con Maxi (definidos en tests/checks.js).
// Uso: python -m http.server 8766  (en otra terminal)  →  node tests/regresion.js
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const url = process.env.SIM_URL || 'http://localhost:8766/index.html';
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  // Sin internet: clima y fuentes cortados para que la prueba no dependa de la red
  await p.route(/open-meteo|fonts\.g/, r => r.abort());
  // Azar con semilla fija: la prueba da siempre igual
  await p.addInitScript(() => {
    let s = 12345;
    Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.waitForTimeout(1500);

  await p.addScriptTag({ path: path.join(__dirname, 'checks.js') });
  const res = await p.evaluate(() => ktiChecks());
  let fallas = 0;
  for (const r of res) {
    if (!r.ok) fallas++;
    console.log(`${r.ok ? 'OK   ' : 'FALLA'} ${r.name}${r.detail ? '  (' + r.detail + ')' : ''}`);
  }
  await b.close();
  if (errs.length) { console.error('ERRORES JS:\n' + errs.join('\n')); process.exit(1); }
  if (fallas) { console.error(`\n${fallas} prueba(s) fallaron.`); process.exit(1); }
  console.log(`\nOK: ${res.length} pruebas pasaron.`);
})();
