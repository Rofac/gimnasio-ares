'use strict';
/* ---------- apariencia
   COLOR: lo elige el administrador y queda para todo el gimnasio (todas las PC, celulares, la pantalla de Acceso y la de Rutinas).
   LETRA y TAMAÑO: cada uno elige la suya y queda guardada en esa compu / ese celular. */
window.Apariencia = (() => {
  const K = 'rofac_gym_apariencia';
  const COLORES = [['azul', 'Azul', '#2f6df0', '#1f2a5c'], ['rojo', 'Rojo', '#d63a3a', '#2a1215'], ['naranja', 'Naranja', '#ec7a1c', '#3a1f0c'],
    ['verde', 'Verde', '#1f9d63', '#0d2d22'], ['violeta', 'Violeta', '#7b4fd0', '#24164a'], ['negro', 'Negro', '#4b5563', '#121417']];
  const LETRAS = [['clasica', 'Clásica', '"Segoe UI", system-ui, sans-serif'], ['redondeada', 'Redondeada', 'Poppins, sans-serif'], ['elegante', 'Elegante', 'Lora, Georgia, serif']];
  const TAMS = [['normal', 'Normal', 14], ['grande', 'Grande', 16], ['muy', 'Muy grande', 18]];
  const DEF = { letra: 'clasica', tam: 'normal' };
  const color = () => document.documentElement.dataset.pal || 'azul';
  const leer = () => { let a; try { a = Object.assign({}, DEF, JSON.parse(localStorage.getItem(K) || '{}')); } catch (e) { a = Object.assign({}, DEF); } a.pal = color(); return a; };
  const ponerColor = c => { if (!c || c === 'azul') delete document.documentElement.dataset.pal; else document.documentElement.dataset.pal = c; };
  function aplicar(a = leer()) {
    const h = document.documentElement;
    if (a.letra === 'clasica') delete h.dataset.letra; else h.dataset.letra = a.letra;
    if (a.tam === 'normal') delete h.dataset.tam; else h.dataset.tam = a.tam;
  }
  function guardar(k, v) { const a = leer(); a[k] = v; delete a.pal; try { localStorage.setItem(K, JSON.stringify(a)); } catch (e) { /* */ } aplicar(a); }
  async function guardarColor(c) {
    const antes = color(); ponerColor(c);
    try { await api('/api/config', { color: c }); toast('Color guardado para todo el gimnasio'); } catch (e) { ponerColor(antes); fallo(e); }
  }
  const esAdm = () => { try { return !!(ME && ME.rol === 'ADMIN'); } catch (e) { return false; } };
  function tarjeta(el) {
    const a = leer();
    el.innerHTML = `<p style="margin-top:0" class="muted">Se cambia al instante. El <b>color</b> es el del gimnasio: ${esAdm() ? 'lo elegís vos y' : 'lo elige el administrador y'} se ve en todas las PC y en las pantallas de Acceso y Rutinas.
      La <b>letra</b> y el <b>tamaño</b> quedan guardados sólo en este equipo (en la tablet o el celular se puede elegir otro).</p>
      <label>Color del gimnasio</label><div class="ap-fila">${COLORES.map(([k, n, c1, c2]) => `<button type="button" class="ap-color ${a.pal === k ? 'act' : ''}" data-ap="pal" data-v="${k}" ${esAdm() ? '' : 'disabled style="cursor:default;opacity:.75"'}>
        <i style="background:linear-gradient(135deg, ${c2}, ${c1})"></i>${n}</button>`).join('')}</div>
      <label>Tipo de letra</label><div class="ap-fila">${LETRAS.map(([k, n, f]) => `<button type="button" class="ap-op ${a.letra === k ? 'act' : ''}" data-ap="letra" data-v="${k}">
        <b style="font-family:${f}">${n}</b><small style="font-family:${f}">Funcional · 18:30</small></button>`).join('')}</div>
      <label>Tamaño de letra</label><div class="ap-fila">${TAMS.map(([k, n, px]) => `<button type="button" class="ap-op ${a.tam === k ? 'act' : ''}" data-ap="tam" data-v="${k}">
        <b style="font-size:${px}px">Aa</b><small>${n}</small></button>`).join('')}</div>
      <button type="button" class="btn chico" data-ap-reset>Letra y tamaño como venían</button>`;
    el.onclick = e => {
      const b = e.target.closest('[data-ap]');
      if (b && b.dataset.ap === 'pal') { if (esAdm() && b.dataset.v !== color()) guardarColor(b.dataset.v).then(() => tarjeta(el)); return; }
      if (b) { guardar(b.dataset.ap, b.dataset.v); tarjeta(el); return; }
      if (e.target.closest('[data-ap-reset]')) { try { localStorage.removeItem(K); } catch (x) { /* */ } aplicar(); tarjeta(el); toast('Listo: la letra y el tamaño volvieron a como venían'); }
    };
  }
  function ventana() { const m = modal('Apariencia', '<div id="apM"></div>', '<button class="btn pri" data-cerrar>Listo</button>', '', 'paleta'); tarjeta(m.querySelector('#apM')); }
  aplicar();
  return { aplicar, tarjeta, ventana, leer, ponerColor };
})();
