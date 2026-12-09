/* ================================================================ utilidades */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$ ' + Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = n => Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 });
const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const dmy = s => s && s.length >= 10 ? `${s.slice(8, 10)}-${s.slice(5, 7)}-${s.slice(0, 4)}` : (s || '');
const dmyh = s => s && s.length >= 16 ? `${dmy(s)} ${s.slice(11, 16)}` : dmy(s);
const sumarDias = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const primeroMes = () => hoy().slice(0, 8) + '01';
const MEDIOS = { EFECTIVO: 'Efectivo', DEBITO: 'Débito', CREDITO: 'Crédito', TRANSFERENCIA: 'Transferencia', MERCADOPAGO: 'Mercado Pago', CTA_CTE: 'Cuenta corriente' };
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const ESTADOS = { VIGENTE: 'Al día', POR_VENCER: 'Por vencer', VENCIDO: 'Vencido', SIN_ABONO: 'Sin abono', INACTIVO: 'Inactivo' };
const opciones = (lista, sel, vacio, campo = 'nombre') => (vacio !== undefined ? `<option value="">${esc(vacio)}</option>` : '') +
  lista.map(x => `<option value="${x.id}" ${String(x.id) === String(sel ?? '') ? 'selected' : ''}>${esc(x[campo])}</option>`).join('');
const opcMedios = (sel, sinCta) => Object.entries(MEDIOS).filter(([k]) => !(sinCta && k === 'CTA_CTE'))
  .map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v}</option>`).join('');

async function api(url, datos, metodo) {
  const opt = datos !== undefined ? { method: metodo || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) }
    : (metodo ? { method: metodo } : {});
  const r = await fetch(url, opt);
  if (r.status === 401) { NUBE.salir('inactivo'); throw new Error('Sesión vencida'); }   /* nube: vuelve al ingreso */
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Error ' + r.status);
  return j;
}

function toast(msg, tipo = 'ok') {
  const d = document.createElement('div');
  d.className = tipo; d.textContent = msg;
  $('#toast').appendChild(d);
  setTimeout(() => d.remove(), tipo === 'err' ? 6000 : 3200);
}
const fallo = e => toast(e.message || String(e), 'err');

/* ---------------- modal genérico: devuelve el elemento; cerrar con m.cerrar() */
function modal(titulo, cuerpo, botones = '', clase = '', icono = '') {
  const bg = document.createElement('div');
  bg.className = 'mbg';
  bg.innerHTML = `<div class="modal ${clase}"><div class="mh">${icono ? ico(icono) : ''}<span>${titulo}</span><span class="x">${ico('x')}</span></div>
    <div class="mb">${cuerpo}</div>${botones ? `<div class="mf">${botones}</div>` : ''}</div>`;
  document.body.appendChild(bg);
  bg.cerrar = () => { bg.remove(); document.removeEventListener('keydown', esc_); };
  const esc_ = e => { if (e.key === 'Escape' && document.querySelectorAll('.mbg').length && document.querySelectorAll('.mbg')[document.querySelectorAll('.mbg').length - 1] === bg) bg.cerrar(); };
  document.addEventListener('keydown', esc_);
  $('.x', bg).onclick = bg.cerrar;
  $$('[data-cerrar]', bg).forEach(b => b.onclick = bg.cerrar);
  setTimeout(() => { const f = $('[autofocus]', bg) || $('.mb input:not([type=checkbox]):not([readonly]), .mb select', bg); f && f.focus(); }, 30);
  return bg;
}
function confirmar(msg, txtSi = 'Aceptar', peligro = true) {
  return new Promise(res => {
    const m = modal('Confirmar', `<div style="font-size:15px;line-height:1.5">${msg}</div>`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn ${peligro ? 'rojo' : 'pri'}" id="cfSi">${txtSi}</button>`);
    $('.x', m).onclick = () => { m.cerrar(); res(false); };
    $('[data-cerrar]', m).onclick = () => { m.cerrar(); res(false); };
    $('#cfSi', m).onclick = () => { m.cerrar(); res(true); };
    setTimeout(() => $('#cfSi', m).focus(), 40);
  });
}
function pedirTexto(titulo, label, valor = '') {
  return new Promise(res => {
    const m = modal(titulo, `<label>${label}</label><input id="ptx" value="${esc(valor)}" autofocus>`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="ptOk">Aceptar</button>`);
    const ok = () => { const v = $('#ptx', m).value; m.cerrar(); res(v); };
    $('#ptOk', m).onclick = ok;
    $('#ptx', m).onkeydown = e => { if (e.key === 'Enter') ok(); };
    $('.x', m).onclick = () => { m.cerrar(); res(null); };
  });
}
/* lee los campos [name] de un contenedor */
function leer(el) {
  const o = {};
  $$('[name]', el).forEach(i => { o[i.name] = i.type === 'checkbox' ? (i.checked ? 1 : 0) : i.value; });
  return o;
}

/* buscador de alumnos con autocompletado. onSel(alumno) */
function autocompletarAlumno(input, onSel) {
  let lista = null, t = null, items = [], idx = -1;
  const cerrar = () => { lista && lista.remove(); lista = null; };
  input.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      const q = input.value.trim();
      if (q.length < 2) return cerrar();
      items = await api('/api/alumnos/buscar?q=' + encodeURIComponent(q));
      cerrar(); idx = -1;
      lista = document.createElement('div');
      lista.className = 'ac-list';
      const r = input.getBoundingClientRect();
      Object.assign(lista.style, { left: r.left + 'px', top: (r.bottom + 4) + 'px', width: Math.max(r.width, 300) + 'px', position: 'fixed' });
      lista.innerHTML = items.length ? items.map((a, i) => `<div data-i="${i}"><b>${esc(a.nombre)}</b> <span class="muted">· N° ${a.id} · ${esc(a.documento || '')}</span></div>`).join('')
        : '<div class="muted">Sin resultados</div>';
      document.body.appendChild(lista);
      $$('[data-i]', lista).forEach(d => d.onmousedown = e => { e.preventDefault(); elegir(+d.dataset.i); });
    }, 200);
  });
  const elegir = i => { const a = items[i]; if (!a) return; input.value = a.nombre; input.dataset.id = a.id; cerrar(); onSel && onSel(a); };
  input.addEventListener('keydown', e => {
    if (!lista) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); idx = Math.max(0, Math.min(items.length - 1, idx + (e.key === 'ArrowDown' ? 1 : -1)));
      $$('[data-i]', lista).forEach((d, i) => d.classList.toggle('sel', i === idx));
    } else if (e.key === 'Enter') { e.preventDefault(); elegir(idx < 0 ? 0 : idx); }
  });
  input.addEventListener('blur', () => setTimeout(cerrar, 150));
}

/* ================================================================ íconos (SVG propios, funcionan sin internet) */
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 12 0v1M16 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a8 8 0 0 1 16 0v1"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.4a2 2 0 0 0 2 1.6h8.6a2 2 0 0 0 2-1.6L22 7H6"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  caja: '<rect x="3" y="11" width="18" height="10" rx="2"/><path d="M7 11V5h10v6M10 8h4M7 16h2M11 16h2M15 16h2"/>',
  mega: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 8a5 5 0 0 1 0 8M18 5a9 9 0 0 1 0 14"/>',
  regalo: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
  chart: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-6"/>',
  pesa: '<path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/>',
  puerta: '<path d="M13 4h3a2 2 0 0 1 2 2v14M2 20h20M13 20V3.6a1 1 0 0 0-1.2-1L6 4v16"/><path d="M10 12h.01"/>',
  hist: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 3"/>',
  peso: '<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  tag: '<path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  useredit: '<circle cx="10" cy="7" r="4"/><path d="M3 21v-1a7 7 0 0 1 9.5-6.5M18.4 12.6a2 2 0 0 1 2.9 2.9L16 20.9l-3.5 1 1-3.5z"/>',
  wa: '<path d="M3 21l1.7-5A9 9 0 1 1 8 19.3z"/><path d="M9 9.2c.2 2.9 2.9 5.6 5.8 5.8l1.2-1.4-2-1.1-1 .7a4.2 4.2 0 0 1-2.1-2.1l.7-1-1.1-2z"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
  mas: '<circle cx="12" cy="12" r="10"/><path d="M12 8v8M8 12h8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  filtro: '<path d="M22 3H2l8 9.5V19l4 2v-8.5z"/>',
  lupa: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
  ayuda: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01"/>',
  salir: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  luna: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  paleta: '<path d="M12 3a9 9 0 100 18c1.1 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.3-.5-.7-.5-1.2 0-.9.8-1.7 1.7-1.7H16a5 5 0 005-5c0-4-4-7.2-9-7.2z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10.5" cy="7" r="1.2"/><circle cx="15" cy="7.5" r="1.2"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  pin: '<path d="M12 17v5M9 10.8a2 2 0 0 1-1.1 1.8l-1.8.9A2 2 0 0 0 5 15.2V17h14v-1.8a2 2 0 0 0-1.1-1.8l-1.8-.9A2 2 0 0 1 15 10.8V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
  der: '<path d="m9 18 6-6-6-6"/>', izq: '<path d="m15 18-6-6 6-6"/>',
  okc: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
  lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  web: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  bajar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  subir: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  lapiz: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  reloj: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  fuego: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3.3.4 1.5 1.3 2.8 2.5 2.8z"/>',
  ia: '<path d="M12 3l1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  caja2: '<path d="M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8"/>',
  salud: '<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z"/>',
  alerta: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
  conf: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
  llave: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  entrar: '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l5-5-5-5M15 12H3"/>',
  ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  menos: '<circle cx="12" cy="12" r="10"/><path d="M8 12h8"/>',
  copiar: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
};
const ico = (n, extra = '') => `<svg class="i" viewBox="0 0 24 24" ${extra}>${ICONS[n] || ''}</svg>`;

/* ================================================================ estado y catálogos */
let ME = null, CFG = {};
const CAT = { abonos: [], profesores: [], actividades: [], beneficios: [], rutinas: [], premios: [] };
async function cargarCatalogos() {
  const [ab, pr, ac, be, ru, pm] = await Promise.all(['/api/t/abonos', '/api/t/profesores', '/api/t/actividades', '/api/t/beneficios', '/api/rutinas', '/api/t/premios'].map(u => api(u)));
  Object.assign(CAT, { abonos: ab, profesores: pr, actividades: ac, beneficios: be, rutinas: ru, premios: pm });
}
const esAdmin = () => ME && ME.rol === 'ADMIN';

/* ================================================================ menú */
const MENU = [
  { id: 'principal', t: 'Principal', i: 'home' },
  { t: 'Alumnos', i: 'users', titulo: 'ALUMNOS', sub: [
    { id: 'alumnos', t: 'Listado de Alumnos', i: 'lista', p: 'alumnos_ver' }, { id: 'alumno-nuevo', t: 'Nuevo Alumno', i: 'mas', p: 'alumnos_editar' },
    { id: 'asistencias', t: 'Asistencias del día', i: 'okc', p: 'asistencias' }, { id: 'importar', t: 'Importar alumnos', i: 'subir', p: 'ADMIN' }] },
  { t: 'Profesores', i: 'user', titulo: 'PROFESORES', sub: [
    { id: 'profesores', t: 'Listado Profesor', i: 'lista', p: 'ADMIN' }, { id: 'prof-asistencia', t: 'Control de asistencia', i: 'reloj', p: 'profesores' },
    { id: 'liquidacion', t: 'Liquidación', i: 'card', p: 'liquidacion' }] },
  { t: 'Datos', i: 'db', titulo: 'DATOS', sub: [
    { id: 'abonos', t: 'Abonos / Cuotas', i: 'tag', p: 'ADMIN' }, { id: 'actividades', t: 'Actividades', i: 'pesa', p: 'ADMIN' },
    { id: 'beneficios', t: 'Beneficios / Descuentos', i: 'regalo', p: 'ADMIN' }, { id: 'usuarios', t: 'Usuarios del sistema', i: 'llave', p: 'ADMIN' },
    { id: 'config', t: 'Configuración', i: 'conf', p: 'ADMIN' }] },
  { t: 'Turnos', i: 'cal', titulo: 'TURNOS', sub: [
    { id: 'agenda', t: 'Agenda semanal / reservas', i: 'cal', p: 'turnos' }, { id: 'clases', t: 'Horarios de clases', i: 'reloj', p: 'turnos' }] },
  { t: 'Compra/Venta', i: 'cart', titulo: 'COMPRA / VENTA', sub: [
    { id: 'vender', t: 'Vender productos', i: 'cart', p: 'ventas' }, { id: 'ventas', t: 'Ventas realizadas', i: 'lista', p: 'ventas' },
    { id: 'productos', t: 'Productos y stock', i: 'caja2', p: 'ventas' }, { id: 'compras', t: 'Compras a proveedores', i: 'bajar', p: 'ventas' },
    { id: 'proveedores', t: 'Proveedores', i: 'user', p: 'ventas' }] },
  { id: 'factura', t: 'Factura Elec.', i: 'file', off: true, p: 'ADMIN' },
  { id: 'debito', t: 'Débito Automático', i: 'card', off: true, p: 'ADMIN' },
  { id: 'caja', t: 'Caja', i: 'caja', p: 'caja' },
  { t: 'Avisos', i: 'mega', titulo: 'AVISOS', sub: [
    { id: 'avisos-wa', t: 'Avisos por WhatsApp', i: 'wa', p: 'avisos' }, { id: 'avisos', t: 'Avisos en pantalla de acceso', i: 'mega', p: 'avisos' }] },
  { id: 'puntos', t: 'Puntos', i: 'star', p: 'puntos' },
  { t: 'Informes', i: 'chart', titulo: 'INFORMES / GRÁFICOS', sub: [
    { sec: 'Cobro cuota', p: 'informes_dinero' },
    { id: 'inf:cobros', t: 'Listado Cobros', i: 'lista', p: 'informes_dinero' }, { id: 'cobros-web', t: 'Cobros web (MP)', i: 'web', off: true, p: 'ADMIN' },
    { id: 'inf:cobros_alumno', t: 'Cobros por Alumno', i: 'user', p: 'informes_dinero' }, { id: 'inf:cobros_eliminados', t: 'Cobros Eliminados', i: 'trash', p: 'informes_dinero' },
    { hr: 1, p: 'informes_dinero' },
    { id: 'inf:personalizado', t: 'Informes Personalizados', i: 'filtro', p: 'informes_alumnos' }, { id: 'inf:compra_venta', t: 'Informe Compra/Venta', i: 'cart', p: 'informes_dinero', gral: 1 },
    { id: 'inf:cuenta_corriente', t: 'Informe Cobros Cuenta Cte.', i: 'file', p: 'informes_dinero' }, { id: 'inf:cobros_abono', t: 'Informe Cobros por Abono', i: 'tag', p: 'informes_dinero' },
    { id: 'inf:cobros_profesor', t: 'Informe Cobros por Profesor', i: 'user', p: 'informes_dinero', gral: 1 }, { id: 'inf:alumnos_profesor', t: 'Informe Alumnos por Profesor', i: 'users', p: 'informes_alumnos' },
    { id: 'inf:ingresos', t: 'Informe Ingresos', i: 'chart', p: 'informes_dinero', gral: 1 }, { id: 'ia', t: 'Uso de IA', i: 'ia', off: true, p: 'ADMIN' },
    { id: 'inf:seguimiento', t: 'Seguimiento de Asistencias', i: 'okc', p: 'informes_alumnos' }, { id: 'inf:asistencias', t: 'Ranking de Asistencias', i: 'star', p: 'informes_alumnos' },
    { id: 'inf:mapa_calor', t: 'Mapa de Calor Alumnos', i: 'fuego', p: 'informes_alumnos' }, { id: 'inf:altas', t: 'Altas de alumnos', i: 'mas', p: 'informes_alumnos' },
    { id: 'inf:apto_medico', t: 'Apto médico vencido', i: 'salud', p: 'informes_alumnos' }] },
  { t: 'Pantalla Rutinas', i: 'pesa', titulo: 'RUTINAS', sub: [
    { id: 'rutinas', t: 'Armar rutinas', i: 'lapiz', p: 'rutinas' }, { id: 'ext:/pantalla-rutinas', t: 'Abrir pantalla para alumnos', i: 'ext' }] },
  { id: 'ext:/acceso', t: 'Pantalla Acceso', i: 'puerta', p: 'asistencias' },
];
/* permisos: 'ADMIN' = sólo administrador; sin p = todos */
const puedeItem = x => puede(x.p) && !(x.gral && ME.prof);
const puede = p => (p === 'ventas' && ME && !ME.modulo_ventas) ? false : !p || (ME && (ME.rol === 'ADMIN' || (p !== 'ADMIN' && ME.permisos.includes(p))));
let MENU_VIS = [];
/* Lo que no está habilitado (Factura Elec., Débito Automático, Cobros web, IA y Compra/Venta si no lo pagó) no se muestra.
   Compra/Venta es un módulo extra: aparece sólo con MODULO_VENTAS = True en app.py. */
const menuBase = () => MENU.filter(m => !m.off && !(m.t === 'Compra/Venta' && !(ME && ME.modulo_ventas)))
  .map(m => m.sub ? { ...m, sub: m.sub.filter(s => !s.off && !(s.id === 'inf:compra_venta' && !(ME && ME.modulo_ventas))) } : m);
function menuVisible() {
  return menuBase().map(m => m.sub ? { ...m, sub: m.sub.filter(puedeItem) } : m)
    .filter(m => m.sub ? m.sub.some(s => s.id) : puede(m.p))
    .map(m => m.sub ? { ...m, sub: m.sub.filter((s, i, arr) => !(s.sec || s.hr) || arr.slice(i + 1).some(x => x.id && !x.sec && !x.hr)) } : m);
}

function pintarMenu() {
  MENU_VIS = menuVisible();
  $('#menu').innerHTML = MENU_VIS.map((m, i) => `<div class="mi ${m.off ? 'off' : ''}" data-m="${i}" title="${esc(m.t)}">${ico(m.i)}<span>${esc(m.t)}</span>
    ${m.sub ? ico('der', 'class="i flecha"') : m.off ? ico('lock', 'class="i candado"') : ''}</div>`).join('');
  $$('#menu .mi').forEach(el => el.onclick = e => {
    const m = MENU_VIS[+el.dataset.m];
    if (!m.sub) { cerrarFly(); cerrarMenuMov(); return ir(m.id); }
    if (esMovil()) { abrirSubMovil(m, el); e.stopPropagation(); return; }
    abrirFly(m, el);
    e.stopPropagation();
  });
}
/* celular y tablet: el menú entra desde la izquierda (botón ☰) y los submenús se abren adentro, como acordeón */
const esMovil = () => matchMedia('(max-width: 900px)').matches;
const cerrarMenuMov = () => document.body.classList.remove('menu-abierto');
function abrirSubMovil(m, el) {
  const ya = el.nextElementSibling && el.nextElementSibling.classList.contains('subm');
  $$('#menu .subm').forEach(x => x.remove()); $$('#menu .mi.abierto').forEach(x => x.classList.remove('abierto'));
  if (ya) return;
  el.classList.add('abierto');
  el.insertAdjacentHTML('afterend', `<div class="subm">${m.sub.map((s, i) => s.sec ? `<div class="fs">${esc(s.sec)}</div>` : s.hr ? '<hr>'
    : `<div class="fi" data-i="${i}">${ico(s.i)} <span>${esc(s.t)}</span></div>`).join('')}</div>`);
  $$('.fi', el.nextElementSibling).forEach(d => d.onclick = ev => { ev.stopPropagation(); cerrarMenuMov(); ir(m.sub[+d.dataset.i].id); });
}
document.addEventListener('DOMContentLoaded', () => {
  const b = document.getElementById('btnMenuMov'), v = document.getElementById('velo');
  if (b) b.onclick = e => { e.stopPropagation(); document.body.classList.toggle('menu-abierto'); };
  if (v) v.onclick = cerrarMenuMov;
});
function abrirFly(m, el) {
  const f = $('#flyout');
  f.innerHTML = `<div class="ft">${esc(m.titulo)}</div>` + m.sub.map((s, i) => s.sec ? `<div class="fs">${ico('peso', 'style="width:14px"')} ${esc(s.sec)}</div>`
    : s.hr ? '<hr>' : `<div class="fi ${s.off ? 'off' : ''}" data-i="${i}">${ico(s.i)} ${esc(s.t)} ${s.off ? ico('lock', 'style="width:13px;margin-left:auto"') : ''}</div>`).join('');
  const r = el.getBoundingClientRect();
  f.classList.add('act');
  f.style.left = (r.right + 6) + 'px';
  f.style.top = Math.max(8, Math.min(r.top - 8, innerHeight - f.offsetHeight - 10)) + 'px';
  $$('.fi', f).forEach(d => d.onclick = () => { cerrarFly(); ir(m.sub[+d.dataset.i].id); });
}
const cerrarFly = () => $('#flyout').classList.remove('act');
document.addEventListener('click', e => {
  if (!e.target.closest('#flyout') && !e.target.closest('#menu')) cerrarFly();
  if (!e.target.closest('#notifs') && !e.target.closest('#btnNotif')) $('#notifs').classList.remove('act');
});

/* ================================================================ navegación */
const P = {};          // pantallas: P[nombre] = async (main, arg) => {}
let actual = '';
async function ir(id, arg) {
  if (!id) return;
  if (id.startsWith('ext:')) { window.open(id.slice(4), '_blank'); return; }
  if (id.startsWith('inf:')) { arg = id.slice(4); id = 'informe'; }
  if (!P[id]) id = 'principal';
  const req = id === 'informe' ? (MENU.flatMap(m => m.sub || [m]).find(x => x.id === 'inf:' + arg) || {}).p
    : (MENU.flatMap(m => m.sub || [m]).find(x => x.id === id) || {}).p;
  if (id === 'alumno-nuevo' && !puede('alumnos_editar')) id = 'principal';
  else if ((req && !puede(req)) || (id === 'informe' && ME.prof && ['ingresos', 'compra_venta', 'cobros_profesor'].includes(arg))) { toast('No tenés permiso para esa sección', 'err'); id = 'principal'; }
  actual = id;
  const hash = '#' + id + (arg && typeof arg === 'string' ? '/' + arg : '');
  if (location.hash !== hash) history.replaceState(null, '', hash);
  $$('#menu .mi').forEach(el => {
    const m = MENU_VIS[+el.dataset.m];
    el.classList.toggle('act', m.id === id || !!(m.sub && m.sub.some(s => s.id === id || (id === 'informe' && s.id === 'inf:' + arg))));
  });
  const main = $('#main');
  main.onclick = null; main.oninput = null; main.onchange = null;
  main.innerHTML = '<div class="muted" style="padding:30px">Cargando…</div>';
  try { await P[id](main, arg); } catch (e) { main.innerHTML = `<div class="card neg">${esc(e.message)}</div>`; }
  if (main.isConnected && window.RespaldoUI && ME && ME.rol === 'ADMIN') RespaldoUI.enganchar(main, id, () => ir('config'));
  window.scrollTo(0, 0);
}
const recargar = () => ir(actual, location.hash.split('/')[1]);
/* logo del gimnasio arriba del menú: si subió uno se ve la imagen; si no, las iniciales */
function pintarLogo() {
  const l = $('#logo'); if (!l) return;
  l.classList.toggle('con-img', !!ME.logo_v);
  if (ME.logo_v) l.innerHTML = `<img src="${SERVIDOR.logo()}" alt="">`;
  else l.textContent = (ME.gym || 'GYM').split(/\s+/).filter(w => w.length > 1 && !/^(de|del|la|el|los|las)$/i.test(w)).slice(0, 3).map(w => w[0]).join('').toUpperCase() || 'GYM';
}

function cabecera(icono, titulo, sub, der = '') {
  return `<div class="ph"><div><h1>${ico(icono)} ${esc(titulo)}</h1>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div><div class="der">${der}</div></div>`;
}

/* ================================================================ barra superior */
async function iniciar() {
  try { ME = await api('/api/me'); } catch (e) { return; }
  await cargarCatalogos();
  Legal.revisar();     // términos de uso: si el administrador todavía no los aceptó, aparece el cartel
  $('#gymNom').textContent = ME.gym || '';
  const ini = (ME.gym || 'GYM').split(/\s+/).filter(w => w.length > 1 && !/^(de|del|la|el|los|las)$/i.test(w)).slice(0, 3).map(w => w[0]).join('').toUpperCase();
  $('#logo').textContent = ini || 'GYM';
  pintarLogo();
  if (window.Apariencia) Apariencia.ponerColor(ME.color);
  $('#topTit').textContent = (ME.gym || 'Gimnasio') + ' - Gestión';
  document.title = (ME.gym || 'Gimnasio') + ' - Gestión';
  $('#usr').innerHTML = `${ico('user')}<span class="lbl"> ${esc(ME.nombre)}</span>`;
  $('#btnAyuda').innerHTML = ico('ayuda') + '<span class="lbl"> Ayuda</span>';
  $('#btnSalir').innerHTML = ico('salir');
  $('#btnMini').innerHTML = ico('pin', 'style="width:15px;height:15px"');
  $('#btnApar').innerHTML = ico('paleta', 'style="width:15px;height:15px"');
  $('#btnApar').onclick = () => Apariencia.ventana();
  const tema = () => $('#btnTema').innerHTML = ico(document.documentElement.dataset.theme === 'dark' ? 'sol' : 'luna', 'style="width:15px;height:15px"');
  tema();
  $('#btnTema').onclick = () => {
    const d = document.documentElement.dataset.theme === 'dark' ? '' : 'dark';
    document.documentElement.dataset.theme = d; try { localStorage.setItem('tema', d); } catch (e) {} tema();
  };
  if (document.documentElement.classList.contains('mini-pre')) document.body.classList.add('mini');
  $('#btnMini').onclick = () => { document.body.classList.toggle('mini'); try { localStorage.setItem('mini', document.body.classList.contains('mini') ? '1' : '0'); } catch (e) {} };
  $('#btnSalir').onclick = async () => { try { await api('/api/logout', {}); } catch (e) {} NUBE.salir(); };
  $('#btnAyuda').onclick = ayuda;
  $('#btnNotif').onclick = verNotifs;
  $('#cajaBadge').onclick = () => ir('caja');
  if (!puede('caja')) $('#cajaBadge').style.display = 'none';
  pintarMenu();
  pintarBannerLic();
  vigilarInactividad();
  actualizarBarra();
  setInterval(actualizarBarra, 60000);
  const [id, arg] = location.hash.slice(1).split('/');
  ir(id || 'principal', arg);
  if (ME.clave_default) setTimeout(() => toast('Seguridad: el usuario "admin" todavía tiene la contraseña "admin". Cambiala en Datos > Usuarios.', 'err'), 800);
}
/* Si nadie toca el programa, vuelve a la pantalla de ingreso (el servidor también lo controla) */
function vigilarInactividad() {
  const min = ME.minutos_inactividad || 0;
  if (!min) return;
  let ultimo = Date.now();
  ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { ultimo = Date.now(); }, { passive: true }));
  setInterval(() => { if (Date.now() - ultimo > min * 60000) NUBE.salir('inactivo'); }, 20000);
}
function pintarBannerLic() {
  const l = ME.licencia, b = $('#bannerLic');
  if (!l || (l.activa && !l.por_vencer)) { b.style.display = 'none'; return; }
  b.className = l.bloqueado ? 'bloq' : 'prueba';
  b.innerHTML = `${ico(l.bloqueado ? 'lock' : 'alerta')} ${esc(l.mensaje)} <u>${l.bloqueado ? 'Cargar licencia' : l.por_vencer ? 'Cargar la clave nueva' : 'Activar licencia'} →</u>`;
  b.style.display = 'flex';
  if (!esAdmin()) { $('u', b).remove(); b.style.cursor = 'default'; b.onclick = null; return; }
  b.onclick = () => ir('config');
}
async function actualizarBarra() {
  try {
    const [n, c] = await Promise.all([api('/api/notificaciones'), puede('caja') ? api('/api/caja/estado') : { abierta: false }]);
    $('#btnNotif').innerHTML = ico('bell') + '<span class="lbl"> Notificaciones</span>' + (n.length ? `<span class="badge">${n.length}</span>` : '');
    $('#btnNotif')._n = n;
    $('#cajaBadge').textContent = c.abierta ? 'CAJA ABIERTA' : 'CAJA CERRADA';
    $('#cajaBadge').classList.toggle('ab', c.abierta);
  } catch (e) {}
}
function verNotifs() {
  const n = $('#btnNotif')._n || [];
  const el = $('#notifs');
  el.innerHTML = n.length ? n.map((x, i) => `<div class="n" data-i="${i}">${ico(x.ico)} ${esc(x.texto)}</div>`).join('')
    : '<div class="n muted">No hay notificaciones</div>';
  el.classList.toggle('act');
  $$('[data-i]', el).forEach(d => d.onclick = () => {
    const x = n[+d.dataset.i]; el.classList.remove('act');
    if (x.ir === 'alumnos') { ALU.estado = x.filtro || ''; ir('alumnos'); } else if (x.ir === 'informe') ir('inf:' + x.informe); else ir(x.ir);
  });
}
function ayuda() {
  modal('Ayuda rápida', `<div style="line-height:1.65">
    <b>Cobrar una cuota:</b> en Alumnos &gt; Listado, botón celeste <b>$</b> de la fila. El vencimiento nuevo se calcula solo (se puede cambiar).<br>
    <b>Botones de cada alumno:</b> amarillo = historial (pagos y asistencias) · celeste = cobrar · turquesa = abono, vencimiento y clases ·
    violeta = ficha del alumno · verde = WhatsApp · rojo = borrar.<br>
    <b>Pantalla de acceso:</b> abrila en otra ventana o en una PC/tablet en la entrada. El alumno escribe su DNI o N° de socio y el sistema
    controla vencimiento y clases, registra la asistencia y descuenta la clase.<br>
    <b>Caja:</b> abrir con el fondo inicial, durante el día se suman los cobros y ventas; al cerrar se cuenta el efectivo y se ve la diferencia.<br>
    <b>Eliminar un cobro</b> (sólo administrador): desde el historial del alumno. Si es el último pago, el alumno vuelve al vencimiento anterior.
    Queda registrado en Informes &gt; Cobros Eliminados.<br>
    <b>Cuenta corriente:</b> al cobrar elegí "Cuenta corriente" para dejarlo debiendo; luego se cobra la deuda desde el mismo botón $.<br>
    <b>En la nube:</b> entrás desde la tablet, el celular o la notebook con tu usuario y contraseña, estés donde estés. Lo que guarda un equipo lo ven todos al instante. Sin internet se puede mirar, pero no guardar.<br>
    <b>Respaldo:</b> los datos quedan en la nube. Igual conviene descargar una copia cada tanto desde Datos &gt; Configuración.
    </div>`, '<button class="btn pri" data-cerrar>Entendido</button>', 'ancho', 'ayuda');
}

/* ================================================================ PRINCIPAL */
P.principal = async (main) => {
  let modoCumple = 'activos';
  const d = await api('/api/dashboard?cumples=' + modoCumple);
  const lic = ME.licencia;
  const x = d.datos;
  const max = Math.max(1, ...d.semana.map(s => s.n));
  const dias14 = [...Array(14)].map((_, i) => sumarDias(hoy(), i - 13));
  main.innerHTML = cabecera('home', 'Principal', 'Panel de control') + `
    <div class="sesion">
      <div class="box box-ses">${ico('user', 'style="width:30px;height:30px;color:var(--pri)"')}<div><small>SESIÓN INICIADA</small><b>${esc(ME.nombre.toUpperCase())}</b><span class="tag">${ME.rol === 'ADMIN' ? 'Administrador' : ME.prof ? 'Profesor' : 'Común'}</span></div></div>
      ${esAdmin() ? `<div class="box" style="cursor:pointer" id="boxLic">${ico(lic.activa && !lic.por_vencer ? 'okc' : 'alerta', `style="color:${lic.activa && !lic.por_vencer ? 'var(--ok)' : 'var(--naranja)'}"`)}<span style="font-size:15px">${esc(lic.mensaje)}</span></div>` : ''}
      ${puede('asistencias') ? `<div class="box" style="cursor:pointer" id="boxAcc">${ico('puerta', 'style="color:var(--pri)"')}<span style="font-size:15px">Abrir pantalla de acceso</span></div>` : ''}
    </div>
    <div class="info info-menu">${ico('info')} Usá el menú lateral para las opciones de tu perfil. Las estadísticas se actualizan con cada cobro y cada ingreso.</div>
    <div class="kpis">
      <div class="kpi" data-f="" style="--c:var(--pri)"><small>${ME.prof ? 'Mis alumnos activos' : 'Alumnos activos'}</small><b>${x.activos}</b></div>
      <div class="kpi" data-f="VIGENTE" style="--c:var(--ok)"><small>Al día</small><b>${x.vigentes}</b></div>
      <div class="kpi" data-f="POR_VENCER" style="--c:var(--porvencer)"><small>Por vencer</small><b>${x.por_vencer}</b></div>
      <div class="kpi" data-f="VENCIDO" style="--c:var(--vencido)"><small>Vencidos</small><b>${x.vencidos}</b></div>
      <div class="kpi" data-ir="asistencias" style="--c:var(--violeta)"><small>Ingresos hoy</small><b>${x.asistencias_hoy}</b></div>
      ${'cobrado_hoy' in x ? `<div class="kpi" data-ir="inf:cobros" style="--c:var(--verde)"><small>Cobrado hoy</small><b>${money(x.cobrado_hoy)}</b></div>
      <div class="kpi" data-ir="${ME.prof ? 'inf:cobros' : 'inf:ingresos'}" style="--c:var(--turquesa)"><small>${ME.prof ? 'Cobrado a mis alumnos (mes)' : 'Cobrado este mes'}</small><b>${money(x.cobrado_mes)}</b></div>
      <div class="kpi" data-f="DEUDA" style="--c:var(--rosa)"><small>Deuda cta. cte.</small><b>${money(x.deuda_total)}</b></div>` : ''}
    </div>
    <div class="cols2">
      <div class="card"><div class="inl" style="justify-content:space-between;margin-bottom:6px"><h3 style="margin:0">Próximos cumpleaños</h3>
        <div class="seg"><button data-c="activos" class="act">Solo activos</button><button data-c="todos">Todos</button></div></div>
        <div id="cumples"></div></div>
      <div>
        <div class="card"><h3>Ingresos al gimnasio (últimos 14 días)</h3>
          <div class="barras">${dias14.map(dd => { const s = d.semana.find(z => z.dia === dd); const n = s ? s.n : 0;
            return `<div style="height:${n / max * 100}%" title="${dmy(dd)}: ${n}"><span>${n || ''}</span></div>`; }).join('')}</div>
          <div class="barras-l">${dias14.map(dd => `<span>${dd.slice(8)}</span>`).join('')}</div></div>
        <div class="card"><h3>Últimos ingresos</h3><table class="t comp"><tbody>${d.ultimos.map(u => `<tr><td>${dmyh(u.fecha).slice(11)}</td>
          <td><span class="nombre" data-alu="${u.alumno_id}">${esc(u.nombre)}</span></td><td class="r"><span class="pill ${u.resultado}">${u.resultado === 'OK' ? 'OK' : 'RECHAZADO'}</span></td></tr>`).join('')
          || '<tr><td class="vacio">Todavía no hay ingresos</td></tr>'}</tbody></table></div>
      </div>
    </div>`;
  const pintarCumples = lista => $('#cumples').innerHTML = lista.length ? lista.map(c => `<div class="cumple"><span class="nm nombre" data-alu="${c.id}">${esc(c.nombre)}</span>
      <span class="muted">${c.dias === 0 ? '<b class="pos">¡HOY! 🎂</b>' : dmy(c.fecha).slice(0, 5)} · ${c.edad} años
      ${c.telefono ? `<button class="ab verde" style="width:28px;height:26px;margin-left:6px" data-wa="${c.id}" data-tip="Saludar">${ico('wa')}</button>` : ''}</span></div>`).join('')
    : '<div class="muted" style="padding:12px 0">No hay cumpleaños en los próximos 30 días.</div>';
  pintarCumples(d.cumples);
  $$('.seg button', main).forEach(b => b.onclick = async () => {
    $$('.seg button', main).forEach(z => z.classList.toggle('act', z === b));
    pintarCumples((await api('/api/dashboard?cumples=' + b.dataset.c)).cumples);
  });
  main.onclick = e => {
    const a = e.target.closest('[data-alu]'); if (a) return historialAlumno(+a.dataset.alu);
    const w = e.target.closest('[data-wa]'); if (w) return whatsappAlumno(+w.dataset.wa, 'Cumpleaños');
    const k = e.target.closest('.kpi');
    if (k) { if (k.dataset.ir) return ir(k.dataset.ir); if (!puede('alumnos_ver')) return; ALU.estado = k.dataset.f; ALU.pagina = 1; ir('alumnos'); }
  };
  if ($('#boxLic')) $('#boxLic').onclick = () => ir('config');
  if ($('#boxAcc')) $('#boxAcc').onclick = () => window.open('/acceso', '_blank');
};

/* pantallas deshabilitadas (se ven en el menú pero no están activas en esta versión) */
const deshabilitado = (icono, titulo, texto) => async main => {
  main.innerHTML = cabecera(icono, titulo, 'Módulo no habilitado') + `<div class="aviso-off">${ico('lock', 'style="width:34px;height:34px"')}
    <div><b style="font-size:16px">Este módulo está deshabilitado en esta versión.</b><br>${texto}</div></div>`;
};
P.factura = deshabilitado('file', 'Factura Electrónica', 'Para emitir facturas electrónicas (ARCA/AFIP) consultá por la habilitación del módulo. Los cobros se siguen registrando normalmente con comprobante interno no fiscal.');
P.compraventa = deshabilitado('cart', 'Compra / Venta', 'Venta de productos en el mostrador (bebidas, suplementos, indumentaria), control de stock, compras y proveedores. Es un módulo adicional: consultá por su habilitación.');
P.debito = deshabilitado('card', 'Débito Automático', 'La adhesión de alumnos al débito automático con tarjeta todavía no está disponible.');
P['cobros-web'] = deshabilitado('web', 'Cobros web (Mercado Pago)', 'Los cobros online por link de pago no están habilitados. Los pagos por Mercado Pago se pueden registrar a mano eligiendo el medio "Mercado Pago" al cobrar.');
P.ia = deshabilitado('ia', 'Uso de IA', 'Las funciones de inteligencia artificial no están incluidas en esta versión.');

window.NUBE_INICIAR = iniciar;      /* nube: lo llama el ingreso (nube/entrar.js) cuando ya entró y bajaron los datos */
