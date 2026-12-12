// Prueba rápida: planta en régimen, recorre las 20 pantallas del gemelo y reporta errores JS.
// Uso: python3 -m http.server 8766  (en otra terminal)  →  node smoke.js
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
  // Vista detallada del Depropanizador: dibuja la escena, las 9 etiquetas en vivo y el selector de vista
  await p.evaluate(() => { localStorage.setItem('kti-twin-vista', 'det'); window.twinGoto('depropanizador'); }); await p.waitForTimeout(1200);
  const det = await p.evaluate(() => ({ tags: document.querySelectorAll('.twd-tag').length, sel: !!document.querySelector('[data-tw-vista="clasica"]') }));
  if (det.tags !== 9 || !det.sel) errs.push('Vista detallada del Depropanizador incompleta: ' + JSON.stringify(det));
  await p.click('[data-tw-vista="clasica"]'); await p.waitForTimeout(300);
  if (await p.$('.twd-tag')) errs.push('El selector "Vista clásica" no vuelve a la vista clásica');
  await p.click('[data-tw-vista="det"]'); await p.waitForTimeout(300);
  // Vista detallada en las 20 pantallas: cada una dibuja escena y al menos 2 etiquetas en vivo
  for (const a of areas) {
    await p.evaluate(x => window.twinGoto(x), a); await p.waitForTimeout(1100);
    const n = await p.evaluate(() => ({ tags: document.querySelectorAll('.twd-tag').length, eqs: document.querySelectorAll('.tw-svgel [data-tw-eq]').length }));
    if (n.tags < 2 || n.eqs < 2) errs.push(`Vista detallada incompleta en ${a}: ${JSON.stringify(n)}`);
  }
  console.log('Vista detallada OK en las 20 pantallas');
  const v = await p.evaluate(() => { const l = state.lastV; return { recontactor: l.psigRecontactor, turboRpm: l.expRpm, hotOil: state.vals.hotOilTemp }; });
  console.log('Valores en régimen:', JSON.stringify(v));
  await b.close();
  if (errs.length) { console.error('ERRORES JS:\n' + errs.join('\n')); process.exit(1); }
  console.log('OK sin errores');
})();
