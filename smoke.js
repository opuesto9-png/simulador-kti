// Prueba rápida: planta en régimen, recorre las 20 pantallas del gemelo y reporta errores JS.
// Uso: python3 -m http.server 8766  (en otra terminal)  →  node tests/smoke.js
const { chromium } = require('playwright');
(async () => {
  const url = process.env.SIM_URL || 'http://localhost:8766/index.html';
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(url); await p.waitForTimeout(1500);
  await p.click('#btn-preset-run'); await p.waitForTimeout(2000);
  const areas = await p.evaluate(() => AREAS.map(a => a.id));
  for (const a of areas) {
    await p.evaluate(x => window.twinGoto(x), a); await p.waitForTimeout(150);
    const eqs = await p.$$eval('.tw-li', els => els.map(e => e.dataset.twEq));
    for (const e of eqs) { await p.locator(`.tw-li[data-tw-eq="${e}"]`).dispatchEvent('pointerdown'); await p.waitForTimeout(40); }
  }
  console.log(`Pantallas recorridas: ${areas.length}`);
  const v = await p.evaluate(() => { const l = state.lastV; return { recontactor: l.psigRecontactor, turboRpm: l.expRpm, hotOil: state.vals.hotOilTemp }; });
  console.log('Valores en régimen:', JSON.stringify(v));
  await b.close();
  if (errs.length) { console.error('ERRORES JS:\n' + errs.join('\n')); process.exit(1); }
  console.log('OK sin errores');
})();
