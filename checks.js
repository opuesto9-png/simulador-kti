// Pruebas de regresión de los comportamientos acordados con Maxi (ver CLAUDE.md, "no romper").
// Corren adentro de la página: usan `state`, `stepPhysics()`, etc. 1 paso de física = 1 s simulado.
// Las usa tests/regresion.js (Playwright). También se pueden correr a mano en la consola del navegador:
//   const s=document.createElement('script'); s.src='tests/checks.js'; document.head.append(s);
//   (después) await ktiChecks()
window.ktiChecks = async function ktiChecks(){
  const results = [];
  const run = (n) => { for (let i = 0; i < n; i++) stepPhysics(); };
  const check = (name, fn) => {
    try {
      const r = fn();
      results.push({ name, ok: !!r.ok, detail: r.detail || '' });
    } catch (e) {
      results.push({ name, ok: false, detail: 'Error: ' + e.message });
    }
  };
  const f1 = (x) => Number(x).toFixed(1);
  const regimen = (seg = 600) => { applySteadyStatePreset(); run(seg); };

  simSpeed = 0; // pausamos el bucle propio: los pasos los damos nosotros

  // 1. Arranque en frío: LIC en AUTO, TIC0201 en CAS, sin ESD
  check('Frío: controladores de nivel en AUTO', () => {
    applyColdResetPreset();
    const man = Object.entries(state.vessels).filter(([, v]) => v.mode !== 'AUTO').map(([k]) => k);
    return { ok: man.length === 0, detail: man.length ? 'No AUTO: ' + man.join(', ') : '' };
  });
  check('Frío: TIC0201 en CAS por defecto', () => {
    applyColdResetPreset();
    return { ok: state.tic0201.mode === 'CAS', detail: 'modo=' + state.tic0201.mode };
  });
  check('Frío: 30 min sin tocar nada no dispara ESD', () => {
    applyColdResetPreset(); run(1800);
    return { ok: !state.esdActive, detail: state.esdCause };
  });

  // 2. Régimen estable
  check('Régimen: 10 min estable sin ESD y en rango', () => {
    regimen();
    const p = state.lastV.psigRecontactor, rpm = state.vals.expRpmPV;
    const ok = !state.esdActive && p >= 245 && p <= 285 && rpm > 3000 && state.jtOpen < 5;
    return { ok, detail: `ESD=${state.esdActive} ${state.esdCause} · PIC0306=${f1(p)} psig · turbo=${f1(rpm)} rpm · JT=${f1(state.jtOpen)}%` };
  });

  // 3. FIC0301: cerrarla sube PIC0306 (recontactor) y PIC0302 (descarga booster)
  check('FIC0301: cerrar sube PIC0306 y PIC0302', () => {
    regimen();
    const p0 = state.lastV.psigRecontactor, b0 = state.lastV.boosterPSIG;
    state.boosterRecycleSP = 40; run(120);
    const p1 = state.lastV.psigRecontactor, b1 = state.lastV.boosterPSIG;
    return { ok: p1 - p0 > 8 && b1 - b0 > 8, detail: `PIC0306 ${f1(p0)}→${f1(p1)} · PIC0302 ${f1(b0)}→${f1(b1)}` };
  });
  check('FIC0301: abrir baja PIC0306 y frena el turbo', () => {
    regimen();
    const p0 = state.lastV.psigRecontactor, r0 = state.vals.expRpmPV;
    state.boosterRecycleSP = 80; run(300);
    const p1 = state.lastV.psigRecontactor, r1 = state.vals.expRpmPV;
    return { ok: p0 - p1 > 8 && r0 - r1 > 500, detail: `PIC0306 ${f1(p0)}→${f1(p1)} · turbo ${f1(r0)}→${f1(r1)} rpm` };
  });

  // 4. JT (PIC0301A): abre sola con ESD o con el turbo detenido
  check('JT abre sola con ESD', () => {
    regimen();
    triggerPlantESD('prueba'); run(30);
    return { ok: state.jtOpen > 90, detail: `JT=${f1(state.jtOpen)}%` };
  });
  check('JT abre sola con el turbo detenido (<3000 rpm)', () => {
    regimen();
    state.expRpmSP = 0; run(400);
    return { ok: state.vals.expRpmPV < 3000 && state.jtOpen > 90, detail: `turbo=${f1(state.vals.expRpmPV)} rpm · JT=${f1(state.jtOpen)}%` };
  });
  check('FIC0301 (NO) abre con la ESD', () => {
    regimen();
    triggerPlantESD('prueba'); run(60);
    return { ok: state.boosterRecyclePV > 90, detail: `FIC0301 SP=${f1(state.boosterRecycleSP)} PV=${f1(state.boosterRecyclePV)}%` };
  });

  // 5. Acumuladores de reflujo llenos NO paran la planta
  check('Acumuladores propano/butano llenos no disparan ESD', () => {
    regimen();
    ['lvlD820501', 'lvlD820502'].forEach(k => { state.vessels[k].pv = 100; state.vals[k] = 100; });
    run(120);
    return { ok: !state.esdActive, detail: state.esdCause };
  });

  // 6. Hot oil: sube ~13 °F/min
  check('Hot oil calienta ~13 °F/min', () => {
    regimen();
    state.vals.hotOilTemp = 200; run(1);
    const t0 = state.vals.hotOilTemp; run(60);
    const rate = state.vals.hotOilTemp - t0;
    return { ok: rate > 10 && rate < 16, detail: `${f1(rate)} °F/min` };
  });

  // 7. Reboilers: pasar de AUTO a MAN sin salto
  check('Reboilers: AUTO→MAN sin salto', () => {
    regimen(900);
    const saltos = ['deet', 'depro', 'debu'].map(k => {
      const r = state.reboilers[k];
      const antes = rebSpEff(r); r.mode = 'MAN'; const despues = rebSpEff(r); r.mode = 'AUTO';
      return [k, Math.abs(despues - antes)];
    });
    const malos = saltos.filter(([, d]) => d > 3);
    return { ok: malos.length === 0, detail: saltos.map(([k, d]) => `${k} ${f1(d)} °F`).join(' · ') };
  });

  return results;
};
