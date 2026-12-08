/* ================================================================ ALUMNOS */
const ALU = { q: '', estado: '', abono_id: '', profesor_id: '', actividad_id: '', orden: 'nombre', dir: 'asc', pagina: 1, por_pagina: 10, sel: new Set() };
try { ALU.por_pagina = +localStorage.getItem('porPagina') || 10; } catch (e) {}

P.alumnos = async (main) => {
  main.innerHTML = cabecera('users', 'Listado de Alumnos', 'Gestión de Socios del gimnasio',
    puede('alumnos_editar') ? `<button class="btn verde grande" id="btnNuevo">${ico('mas')} Nuevo alumno</button>` : '') + `
  <div class="card">
    <div class="barra-filtro">
      <button class="btn out" id="btnFiltro">${ico('filtro')} Filtro</button>
      <div class="inl" id="filtroResumen" style="flex:1"></div>
      ${esAdmin() ? `<button class="btn rojo" id="btnBorrar">${ico('trash')} Borrar</button>` : ''}
    </div>
    <div id="panelFiltro" class="g" style="display:none;margin-bottom:16px">
      <div><label>Estado</label><select id="fEstado"><option value="">Todos los activos</option>${Object.entries(ESTADOS).filter(([k]) => k !== 'INACTIVO')
        .map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}<option value="DEUDA">Con deuda</option><option value="INACTIVO">Dados de baja</option><option value="TODOS">Todos (incluye bajas)</option></select></div>
      <div><label>Abono</label><select id="fAbono">${opciones(CAT.abonos, '', 'Todos')}</select></div>
      <div style="${ME.prof ? 'display:none' : ''}"><label>Profesor</label><select id="fProf">${opciones(CAT.profesores, '', 'Todos')}</select></div>
      <div><label>Actividad</label><select id="fAct">${opciones(CAT.actividades, '', 'Todas')}</select></div>
    </div>
    <div class="inl" style="justify-content:space-between;margin-bottom:12px">
      <div class="inl"><b style="color:#3d5a99;font-size:15px">Mostrar</b><select id="porPag" style="width:80px">${[10, 25, 50, 100].map(n => `<option ${n === ALU.por_pagina ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
      <div class="buscador"><b>Buscar:</b><input id="aBuscar" placeholder="N° socio, nombre, documento" value="${esc(ALU.q)}" autocomplete="off"></div>
    </div>
    <div class="tw"><table class="t" id="tAlu"><thead><tr>
      <th style="width:30px"><input type="checkbox" id="selTodos"></th>
      <th class="ord" data-o="id">N° Socio</th><th class="ord" data-o="nombre">Nombre</th><th class="ord" data-o="documento">Doc</th>
      <th class="ord" data-o="abono">Abono</th><th class="ord c" data-o="clases">Clases</th><th class="ord" data-o="vencimiento">Vencimiento</th>
      <th class="c">Acciones</th></tr></thead><tbody></tbody></table></div>
    <div class="pag" id="pag"></div>
  </div>`;
  $('#fEstado').value = ALU.estado; $('#fAbono').value = ALU.abono_id; $('#fProf').value = ALU.profesor_id; $('#fAct').value = ALU.actividad_id;
  if (ALU.estado || ALU.abono_id || ALU.profesor_id || ALU.actividad_id) $('#panelFiltro').style.display = '';
  if ($('#btnNuevo')) $('#btnNuevo').onclick = () => fichaAlumno(null);
  $('#btnFiltro').onclick = () => { const p = $('#panelFiltro'); p.style.display = p.style.display ? '' : 'none'; };
  [['#fEstado', 'estado'], ['#fAbono', 'abono_id'], ['#fProf', 'profesor_id'], ['#fAct', 'actividad_id']].forEach(([s, k]) =>
    $(s).onchange = () => { ALU[k] = $(s).value; ALU.pagina = 1; cargarAlumnos(); });
  $('#porPag').onchange = () => { ALU.por_pagina = +$('#porPag').value; ALU.pagina = 1; try { localStorage.setItem('porPagina', ALU.por_pagina); } catch (e) {} cargarAlumnos(); };
  let t;
  $('#aBuscar').oninput = () => { clearTimeout(t); t = setTimeout(() => { ALU.q = $('#aBuscar').value; ALU.pagina = 1; cargarAlumnos(); }, 250); };
  $('#aBuscar').onkeydown = e => { if (e.key === 'Enter') { const f = $('#tAlu tbody tr[data-id]'); if (f && $$('#tAlu tbody tr[data-id]').length === 1) (puede('cobrar') ? cobrarAlumno : historialAlumno)(+f.dataset.id); } };
  $$('#tAlu th.ord').forEach(th => th.onclick = () => {
    if (ALU.orden === th.dataset.o) ALU.dir = ALU.dir === 'asc' ? 'desc' : 'asc'; else { ALU.orden = th.dataset.o; ALU.dir = 'asc'; }
    cargarAlumnos();
  });
  $('#selTodos').onchange = () => { $$('#tAlu tbody input[data-s]').forEach(c => { c.checked = $('#selTodos').checked; ALU.sel[c.checked ? 'add' : 'delete'](+c.dataset.s); }); };
  if ($('#btnBorrar')) $('#btnBorrar').onclick = () => borrarAlumnos([...ALU.sel]);
  main.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (b) {
      const id = +b.closest('tr').dataset.id;
      ({ hist: historialAlumno, cobrar: cobrarAlumno, abono: abonoAlumno, ficha: fichaAlumno, wa: whatsappAlumno, borrar: i => borrarAlumnos([i]) })[b.dataset.a](id);
      return;
    }
    const n = e.target.closest('.nombre[data-alu]'); if (n) return fichaAlumno(+n.dataset.alu);
    const c = e.target.closest('input[data-s]'); if (c) ALU.sel[c.checked ? 'add' : 'delete'](+c.dataset.s);
    const pg = e.target.closest('[data-pg]'); if (pg) { ALU.pagina = +pg.dataset.pg; cargarAlumnos(); }
  };
  ALU.sel.clear();
  await cargarAlumnos();
  $('#aBuscar').focus();
};

async function cargarAlumnos() {
  const p = new URLSearchParams({ q: ALU.q, estado: ALU.estado, abono_id: ALU.abono_id, profesor_id: ALU.profesor_id, actividad_id: ALU.actividad_id,
    orden: ALU.orden, dir: ALU.dir, pagina: ALU.pagina, por_pagina: ALU.por_pagina });
  const r = await api('/api/alumnos?' + p);
  $$('#tAlu th.ord').forEach(th => { th.classList.toggle('asc', th.dataset.o === ALU.orden && ALU.dir === 'asc'); th.classList.toggle('desc', th.dataset.o === ALU.orden && ALU.dir === 'desc'); });
  $('#tAlu tbody').innerHTML = r.filas.map(a => `<tr data-id="${a.id}">
    <td><input type="checkbox" data-s="${a.id}" ${ALU.sel.has(a.id) ? 'checked' : ''}></td>
    <td class="c muted">${a.id}</td>
    <td><span class="avatar chico">${avatarHtml(a, 30)}</span><span class="nombre" data-alu="${a.id}">${esc(a.nombre)}</span>${a.saldo > 0 && puede('cobrar') ? ` <span class="pill VENCIDO" title="Deuda">DEBE ${money(a.saldo)}</span>` : ''}${!a.activo ? ' <span class="pill INACTIVO">BAJA</span>' : ''}</td>
    <td class="muted">${esc(a.documento)}</td>
    <td>${esc(a.abono || '—')}</td>
    <td class="c">${a.abono_clases ? a.clases_restantes : '<span class="muted" title="Libre">∞</span>'}</td>
    <td><span class="venc ${a.estado}">${dmy(a.vencimiento) || '—'}</span></td>
    <td><div class="acc">
      <button class="ab amarillo" data-a="hist" data-tip="Historial">${ico('hist')}</button>
      ${puede('cobrar') ? `<button class="ab celeste" data-a="cobrar" data-tip="Cobrar">${ico('peso')}</button>
      <button class="ab turquesa" data-a="abono" data-tip="Abono y vencimiento">${ico('tag')}</button>` : ''}
      <button class="ab violeta" data-a="ficha" data-tip="Ficha del alumno">${ico('useredit')}</button>
      <button class="ab verde" data-a="wa" data-tip="WhatsApp">${ico('wa')}</button>
      ${esAdmin() ? `<button class="ab rosa" data-a="borrar" data-tip="Borrar">${ico('trash')}</button>` : ''}
    </div></td></tr>`).join('') || '<tr><td colspan="8" class="vacio">No hay alumnos para mostrar</td></tr>';
  const pags = Math.max(1, Math.ceil(r.total / ALU.por_pagina));
  const desde = r.total ? (ALU.pagina - 1) * ALU.por_pagina + 1 : 0;
  let bot = [];
  for (let i = 1; i <= pags; i++) if (i === 1 || i === pags || Math.abs(i - ALU.pagina) <= 2) bot.push(i); else if (bot[bot.length - 1] !== '…') bot.push('…');
  $('#pag').innerHTML = `<span>Mostrando ${desde} a ${Math.min(r.total, ALU.pagina * ALU.por_pagina)} de ${r.total} alumnos</span>
    <div class="pb">${ALU.pagina > 1 ? `<button data-pg="${ALU.pagina - 1}">Anterior</button>` : ''}${bot.map(b => b === '…' ? '<span>…</span>'
      : `<button data-pg="${b}" class="${b === ALU.pagina ? 'act' : ''}">${b}</button>`).join('')}${ALU.pagina < pags ? `<button data-pg="${ALU.pagina + 1}">Siguiente</button>` : ''}</div>`;
  const filtros = [];
  if (ALU.estado) filtros.push($('#fEstado').selectedOptions[0].text);
  if (ALU.abono_id) filtros.push('Abono: ' + $('#fAbono').selectedOptions[0].text);
  if (ALU.profesor_id) filtros.push('Prof.: ' + $('#fProf').selectedOptions[0].text);
  if (ALU.actividad_id) filtros.push($('#fAct').selectedOptions[0].text);
  $('#filtroResumen').innerHTML = filtros.map(f => `<span class="pill RESERVADA">${esc(f)}</span>`).join('') +
    (filtros.length ? ` <button class="btn link" id="limpiarF">Quitar filtros</button>` : '');
  if (filtros.length) $('#limpiarF').onclick = () => { Object.assign(ALU, { estado: '', abono_id: '', profesor_id: '', actividad_id: '', pagina: 1 }); ir('alumnos'); };
}
const refrescarAlumnos = () => { if (actual === 'alumnos') cargarAlumnos(); else if (actual === 'principal') recargar(); };

/* ---------------- ficha (alta / modificación) */
P['alumno-nuevo'] = async (main) => { await P.alumnos(main); fichaAlumno(null); };

async function fichaAlumno(id) {
  const a = id ? (await api('/api/alumnos/' + id)).alumno : { activo: 1 };
  const m = modal(id ? `Ficha del alumno N° ${a.id}` : 'Nuevo alumno', `
    <div class="foto-alu">
      <div class="avatar grande" id="fFoto">${avatarHtml(a, 110)}</div>
      <div class="foto-bot">
        ${puede('alumnos_editar') ? `<button type="button" class="btn out" id="fFotoCam">📷 Sacar foto</button>
        <label class="btn out" style="margin:0">🖼️ Elegir imagen<input type="file" accept="image/*" id="fFotoArch" style="display:none"></label>
        <button type="button" class="btn link" id="fFotoQuitar" style="${a.foto ? '' : 'display:none'}">Quitar foto</button>` : ''}
        <div class="muted" style="font-size:12px">${puede('alumnos_editar') ? 'Desde el celular o la tablet, "Elegir imagen" también abre la cámara.' : ''}</div>
      </div>
    </div>
    <div class="g2">
      <div class="full"><label>Apellido y nombre *</label><input name="nombre" value="${esc(a.nombre)}" autofocus></div>
      <div><label>Documento (DNI)</label><input name="documento" value="${esc(a.documento)}"></div>
      ${id ? `<div><label>N° de socio</label><input value="${a.id}" readonly></div>` : `<div><label>N° de socio (vacío = automático)</label><input name="nro_socio" inputmode="numeric"></div>`}
      <div><label>Fecha de nacimiento</label><input type="date" name="fecha_nac" value="${esc(a.fecha_nac)}"></div>
      <div><label>Sexo</label><select name="sexo"><option value=""></option>${['F', 'M', 'X'].map(s => `<option ${a.sexo === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div><label>Teléfono / WhatsApp</label><input name="telefono" value="${esc(a.telefono)}" placeholder="Ej: 11 2345-6789"></div>
      <div><label>Email</label><input name="email" type="email" value="${esc(a.email)}"></div>
      <div class="full"><label>Domicilio</label><input name="domicilio" value="${esc(a.domicilio)}"></div>
      <div><label>Contacto de emergencia</label><input name="contacto_emergencia" value="${esc(a.contacto_emergencia)}" placeholder="Nombre y teléfono"></div>
      <div><label>Apto médico vence</label><input type="date" name="apto_medico_vto" value="${esc(a.apto_medico_vto)}"></div>
      <div><label>Abono</label><select name="abono_id">${opciones(CAT.abonos, a.abono_id, '(sin abono)')}</select></div>
      <div><label>Profesor</label><select name="profesor_id" ${ME.prof ? 'disabled' : ''}>${opciones(CAT.profesores, ME.prof && !id ? ME.prof : a.profesor_id, '(sin profesor)')}</select></div>
      <div><label>Beneficio / descuento</label><select name="beneficio_id">${opciones(CAT.beneficios, a.beneficio_id, '(ninguno)')}</select></div>
      <div><label>Rutina</label><select name="rutina_id">${opciones(CAT.rutinas, a.rutina_id, '(sin rutina)')}</select></div>
      <div class="full"><label>Observaciones</label><textarea name="observaciones">${esc(a.observaciones)}</textarea></div>
    </div>`,
    `${id ? `<label class="chk" style="margin-right:auto"><input type="checkbox" id="fActivo" ${a.activo ? 'checked' : ''}> Alumno activo</label>` : ''}
     ${id && esAdmin() ? `<button class="btn link" id="fBorrarDef" style="color:var(--rojo)" title="Cuando la persona pide que se borren sus datos">Borrar definitivamente</button>` : ''}
     <button class="btn" data-cerrar>Cancelar</button>
     ${!id && puede('cobrar') ? `<button class="btn celeste" style="background:var(--celeste);color:#fff" id="fGuardarCobrar">${ico('peso')} Guardar y cobrar</button>` : ''}
     ${puede('alumnos_editar') ? `<button class="btn pri" id="fGuardar">${ico('check')} Guardar</button>` : ''}`, 'ancho', 'useredit');
  if (!puede('alumnos_editar')) $$('.mb input, .mb select, .mb textarea, #fActivo', m).forEach(i => i.disabled = true);
  // ---- foto: queda pendiente hasta que se toca Guardar
  let fotoNueva = null, fotoQuitar = false;
  const verFoto = src => { $('#fFoto', m).innerHTML = src ? `<img src="${src}" alt="">` : avatarHtml({ nombre: $('[name=nombre]', m).value }, 110);
    if ($('#fFotoQuitar', m)) $('#fFotoQuitar', m).style.display = src ? '' : 'none'; };
  if ($('#fFotoArch', m)) $('#fFotoArch', m).onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { fotoNueva = await achicarFoto(f); fotoQuitar = false; verFoto(fotoNueva); } catch (err) { fallo(err); }
  };
  if ($('#fFotoCam', m)) $('#fFotoCam', m).onclick = async () => { const f = await sacarFoto(); if (f) { fotoNueva = f; fotoQuitar = false; verFoto(f); } };
  if ($('#fFotoQuitar', m)) $('#fFotoQuitar', m).onclick = () => { fotoNueva = null; fotoQuitar = !!a.foto; verFoto(null); };
  const guardar = async cobrar => {
    const d = leer($('.mb', m)); if (id) d.id = id;
    try {
      const r = await api('/api/alumnos', d);
      try {
        if (fotoNueva) await api(`/api/alumnos/${r.id}/foto`, { imagen: fotoNueva });
        else if (fotoQuitar) await api(`/api/alumnos/${r.id}/foto`, undefined, 'DELETE');
      } catch (e) { toast('El alumno se guardó, pero la foto no: ' + e.message, 'err'); }
      if (id && !!$('#fActivo', m).checked !== !!a.activo) await api(`/api/alumnos/${id}/estado`, { activo: $('#fActivo', m).checked });
      m.cerrar(); toast(id ? 'Alumno actualizado' : `Alumno creado con N° de socio ${r.id}`);
      refrescarAlumnos();
      if (cobrar) cobrarAlumno(r.id);
    } catch (e) { fallo(e); }
  };
  if ($('#fGuardar', m)) $('#fGuardar', m).onclick = () => guardar(false);
  if ($('#fBorrarDef', m)) $('#fBorrarDef', m).onclick = () => Legal.borrar({ url: '/api/alumnos/' + id + '/borrar-definitivo', nombre: a.nombre,
    que: 'nombre, DNI, fecha de nacimiento, teléfono, email, domicilio, contacto de emergencia, apto médico, observaciones y foto',
    anonimo: 'Alumno borrado', listo: () => { m.cerrar(); toast('Datos del alumno borrados'); refrescarAlumnos(); } });
  if ($('#fGuardarCobrar', m)) $('#fGuardarCobrar', m).onclick = () => guardar(true);
}

/* ---------------- cobrar */
async function cobrarAlumno(id, abonoId) {
  const pv = await api(`/api/cobros/preview?alumno_id=${id}` + (abonoId ? `&abono_id=${abonoId}` : ''));
  const a = pv.alumno;
  const est = a.vencimiento ? (a.vencimiento < hoy() ? 'VENCIDO' : 'VIGENTE') : 'SIN_ABONO';
  const m = modal(`Cobrar · ${esc(a.nombre)}`, `
    <div class="resumen-alu">
      <div><small>N° socio</small><b>${a.id}</b></div>
      <div><small>Vence</small><b class="venc ${est}">${dmy(a.vencimiento) || '—'}</b></div>
      <div><small>Clases</small><b>${a.clases_restantes}</b></div>
      <div><small>Deuda</small><b class="${a.saldo > 0 ? 'neg' : ''}">${money(a.saldo)}</b></div>
    </div>
    <div class="tabs"><button class="act" data-t="cuota">Cobrar cuota</button>${a.saldo > 0 ? '<button data-t="deuda">Cobrar deuda</button>' : ''}</div>
    <div id="tCuota">
      <div class="g2">
        <div class="full"><label>Abono</label><select id="cAbono">${opciones(CAT.abonos, pv.abono ? pv.abono.id : '', '— elegí el abono —')}</select></div>
        <div><label>Importe</label><input id="cImp" type="number" step="0.01"></div>
        <div><label>Descuento <span id="cBen" class="muted" style="text-transform:none"></span></label><input id="cDesc" type="number" step="0.01"></div>
        <div><label>Recargo</label><input id="cRec" type="number" step="0.01"></div>
        <div><label>Nuevo vencimiento</label><input id="cVenc" type="date"></div>
        <div><label>Clases (0 = libre)</label><input id="cClases" type="number" min="0"></div>
        <div class="full"><label>Observación</label><input id="cObs" placeholder="Opcional"></div>
        <div class="full" id="cPagos"></div>
      </div>
      <div class="inl" style="justify-content:space-between;margin-top:16px"><span class="muted" id="cPeriodo"></span><div class="total-grande" id="cTotal">$ 0,00</div></div>
    </div>
    <div id="tDeuda" style="display:none">
      <div class="g2"><div><label>Monto a cobrar</label><input id="dMonto" type="number" step="0.01" value="${a.saldo}"></div>
      <div class="full" id="dPagos"></div></div>
    </div>`,
    `<button class="btn" data-cerrar>Cancelar</button>
     <button class="btn" id="cOkImp">${ico('print')} Cobrar e imprimir</button>
     <button class="btn verde" id="cOk">${ico('check')} Cobrar</button>`, '', 'peso');
  let modo = 'cuota';
  const aplicar = p => {
    if (!p.abono) { ['#cImp', '#cDesc', '#cRec', '#cVenc', '#cClases'].forEach(s => $(s, m).value = ''); total(); return; }
    $('#cImp', m).value = p.importe; $('#cDesc', m).value = p.descuento || ''; $('#cRec', m).value = p.recargo || '';
    $('#cVenc', m).value = p.vencimiento; $('#cClases', m).value = p.clases;
    $('#cBen', m).textContent = p.beneficio ? '(' + p.beneficio.nombre + ')' : '';
    $('#cPeriodo', m).textContent = `Período: ${dmy(p.desde)} al ${dmy(p.vencimiento)}`;
    total();
  };
  const totalN = () => Math.round(((+$('#cImp', m).value || 0) - (+$('#cDesc', m).value || 0) + (+$('#cRec', m).value || 0)) * 100) / 100;
  const pagosC = medioPagos($('#cPagos', m), totalN, false), pagosD = medioPagos($('#dPagos', m), () => +$('#dMonto', m).value || 0, true);
  const total = () => { $('#cTotal', m).textContent = money(totalN()); pagosC.refrescar(); };
  aplicar(pv);
  ['#cImp', '#cDesc', '#cRec'].forEach(s => $(s, m).oninput = total);
  $('#dMonto', m).oninput = () => pagosD.refrescar();
  $('#cAbono', m).onchange = async () => aplicar(await api(`/api/cobros/preview?alumno_id=${id}&abono_id=${$('#cAbono', m).value || 0}`));
  $$('.tabs button', m).forEach(b => b.onclick = () => {
    modo = b.dataset.t; $$('.tabs button', m).forEach(z => z.classList.toggle('act', z === b));
    $('#tCuota', m).style.display = modo === 'cuota' ? '' : 'none'; $('#tDeuda', m).style.display = modo === 'deuda' ? '' : 'none';
  });
  const cobrar = async imprimir => {
    try {
      let r;
      const pg = (modo === 'deuda' ? pagosD : pagosC).leer();
      if (modo === 'deuda') r = await api('/api/cobros/deuda', { alumno_id: id, monto: $('#dMonto', m).value, ...pg });
      else r = await api('/api/cobros', { alumno_id: id, abono_id: $('#cAbono', m).value, importe: $('#cImp', m).value, descuento: $('#cDesc', m).value,
        recargo: $('#cRec', m).value, vencimiento: $('#cVenc', m).value, clases: $('#cClases', m).value, observacion: $('#cObs', m).value, ...pg });
      m.cerrar(); toast('Cobro registrado');
      if (imprimir) window.open('/comprobante/' + r.id, '_blank', 'width=420,height=640');
      refrescarAlumnos(); actualizarBarra();
    } catch (e) { fallo(e); }
  };
  $('#cOk', m).onclick = () => cobrar(false);
  $('#cOkImp', m).onclick = () => cobrar(true);
}

/* ---------------- foto de perfil */
function avatarHtml(a, px) {
  if (a && a.foto && a.id) { const src = SERVIDOR.fotoAlumno(a.id); if (src) return `<img src="${src}" alt="" loading="lazy">`; }
  const ini = String((a && a.nombre) || '').trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase();
  return `<span class="ini" style="font-size:${Math.round(px * .38)}px">${esc(ini) || '👤'}</span>`;
}
// recorta al centro (cuadrada) y la achica a 480 px: queda liviana (unos 40-80 KB)
function achicarFoto(fuente) {
  return new Promise((res, rej) => {
    const hacer = img => {
      const lado = Math.min(img.naturalWidth || img.videoWidth, img.naturalHeight || img.videoHeight), T = Math.min(480, lado);
      if (!lado) return rej(new Error('No se pudo leer la imagen'));
      const c = document.createElement('canvas'); c.width = c.height = T;
      const w = img.naturalWidth || img.videoWidth, h = img.naturalHeight || img.videoHeight;
      c.getContext('2d').drawImage(img, (w - lado) / 2, (h - lado) / 2, lado, lado, 0, 0, T, T);
      res(c.toDataURL('image/jpeg', 0.85));
    };
    if (fuente instanceof HTMLVideoElement) return hacer(fuente);
    if (!/^image\//.test(fuente.type)) return rej(new Error('Elegí una foto (JPG o PNG)'));
    const url = URL.createObjectURL(fuente), img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); hacer(img); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No se pudo abrir esa imagen. Probá con otra (JPG o PNG).')); };
    img.src = url;
  });
}
// cámara de la PC (webcam). Funciona en la PC donde está instalado el programa.
function sacarFoto() {
  return new Promise(async res => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      toast('La cámara sólo se puede usar en la PC del gimnasio. Desde el celular o tablet usá "Elegir imagen".', 'err'); return res(null);
    }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false }); }
    catch (e) { toast('No se pudo abrir la cámara: revisá que esté conectada y que el navegador tenga permiso', 'err'); return res(null); }
    const m = modal('Sacar foto', `<div style="text-align:center"><video autoplay playsinline style="width:100%;max-width:520px;border-radius:12px;background:#000"></video>
      <div class="muted" style="margin-top:6px">Centrá la cara y tocá "Sacar foto"</div></div>`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn verde" id="camOk">📷 Sacar foto</button>`, '', '');
    const v = $('video', m); v.srcObject = stream;
    const cerrarOrig = m.cerrar; let listo = false;
    m.cerrar = () => { stream.getTracks().forEach(t => t.stop()); cerrarOrig(); if (!listo) { listo = true; res(null); } };   // también con Esc: apaga la cámara
    const fin = val => { listo = true; m.cerrar(); res(val); };
    $('.x', m).onclick = () => fin(null); $$('[data-cerrar]', m).forEach(b => b.onclick = () => fin(null));
    $('#camOk', m).onclick = async () => { try { fin(await achicarFoto(v)); } catch (e) { fallo(e); } };
  });
}

/* ---------------- medios de pago: uno solo o varios (ej. $20.000 efectivo + $10.000 transferencia) */
function medioPagos(cont, getTotal, sinCta) {
  let filas = [{ medio: 'EFECTIVO', monto: null }];
  const pintar = () => {
    const tot = getTotal(), varios = filas.length > 1;
    if (varios) {      // la última línea se completa sola con lo que falta
      const otras = filas.slice(0, -1).reduce((t, f) => t + (+f.monto || 0), 0);
      if (!filas[filas.length - 1].tocado) filas[filas.length - 1].monto = Math.max(0, Math.round((tot - otras) * 100) / 100);
    }
    const suma = filas.reduce((t, f) => t + (+f.monto || 0), 0), dif = Math.round((tot - suma) * 100) / 100;
    cont.innerHTML = `<label>Medio de pago</label>
      ${filas.map((f, i) => `<div class="inl pago-fila" style="gap:8px;margin-bottom:6px">
        <select data-i="${i}" class="pgMedio" style="flex:1">${opcMedios(f.medio, sinCta)}</select>
        ${varios ? `<input data-i="${i}" class="pgMonto" type="number" step="0.01" min="0" style="width:140px" value="${f.monto ?? ''}" placeholder="Monto">
        <button type="button" class="btn out pgQuitar" data-i="${i}" title="Quitar este medio">✕</button>` : ''}</div>`).join('')}
      <div class="inl" style="justify-content:space-between">
        <button type="button" class="btn link pgMas">+ Pagar con otro medio</button>
        ${varios ? `<span class="${Math.abs(dif) > 0.004 ? 'neg' : 'muted'}" style="font-weight:600">${Math.abs(dif) > 0.004 ? (dif > 0 ? 'Falta ' + money(dif) : 'Sobra ' + money(-dif)) : '✔ Suma ' + money(suma)}</span>` : ''}
      </div>`;
    $$('.pgMedio', cont).forEach(s => s.onchange = () => { filas[+s.dataset.i].medio = s.value; });
    $$('.pgMonto', cont).forEach(x => x.oninput = () => {
      const i = +x.dataset.i; filas[i].monto = x.value; filas[i].tocado = true;
      clearTimeout(cont._t); cont._t = setTimeout(() => { const pos = x.selectionStart; pintar(); const n = $(`.pgMonto[data-i="${i}"]`, cont); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }, 500);
    });
    $$('.pgQuitar', cont).forEach(b => b.onclick = () => { filas.splice(+b.dataset.i, 1); if (filas.length === 1) filas[0] = { medio: filas[0].medio, monto: null }; pintar(); });
    $('.pgMas', cont).onclick = () => {
      if (filas.length === 1) filas[0].monto = null;
      const usados = filas.map(f => f.medio), otro = ['TRANSFERENCIA', 'EFECTIVO', 'DEBITO', 'MERCADOPAGO', 'CREDITO'].find(x => !usados.includes(x)) || 'EFECTIVO';
      if (filas.length === 1) { filas[0].monto = null; filas[0].tocado = false; }
      filas.push({ medio: otro, monto: null }); pintar();
      const prim = $('.pgMonto', cont); if (prim) prim.focus();
    };
  };
  pintar();
  return {
    refrescar: pintar,
    leer: () => filas.length === 1 ? { medio: filas[0].medio } : { medio: 'MIXTO', pagos: filas.map(f => ({ medio: f.medio, monto: +f.monto || 0 })) },
  };
}

/* ---------------- abono / vencimiento (corrección sin cobrar) */
async function abonoAlumno(id) {
  const a = (await api('/api/alumnos/' + id)).alumno;
  const m = modal(`Abono y vencimiento · ${esc(a.nombre)}`, `
    <div class="info">${ico('info')} Esto corrige el abono, vencimiento o clases <b>sin registrar un cobro</b>. Para cobrar usá el botón $.</div>
    <div class="g2">
      <div class="full"><label>Abono</label><select id="xAb">${opciones(CAT.abonos, a.abono_id, '(sin abono)')}</select></div>
      <div><label>Vencimiento</label><input type="date" id="xVen" value="${esc(a.vencimiento)}"></div>
      <div><label>Clases restantes</label><input type="number" id="xCl" value="${a.clases_restantes}"></div>
    </div>`, `<button class="btn" data-cerrar>Cancelar</button><button class="btn verde" id="xCob">${ico('peso')} Ir a cobrar</button><button class="btn pri" id="xOk">Guardar</button>`, '', 'tag');
  $('#xOk', m).onclick = async () => {
    try { await api(`/api/alumnos/${id}/abono`, { abono_id: $('#xAb', m).value, vencimiento: $('#xVen', m).value, clases: $('#xCl', m).value }); m.cerrar(); toast('Datos actualizados'); refrescarAlumnos(); }
    catch (e) { fallo(e); }
  };
  $('#xCob', m).onclick = () => { m.cerrar(); cobrarAlumno(id, $('#xAb', m).value); };
}

/* ---------------- whatsapp */
async function whatsappAlumno(id, plantilla) {
  const w = await api(`/api/alumnos/${id}/whatsapp`);
  if (!w.wa) return toast('El alumno no tiene teléfono cargado', 'err');
  const m = modal('Enviar WhatsApp', `
    <div class="inl" style="margin-bottom:10px"><b>Teléfono:</b> ${esc(w.telefono)} <span class="muted">(+${w.wa})</span></div>
    <label>Plantilla</label><select id="wPl"><option value="">Mensaje sugerido</option>${Object.keys(w.plantillas).map(k => `<option ${k === plantilla ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select>
    <div style="margin-top:12px"><label>Mensaje</label><textarea id="wMsg" style="min-height:120px">${esc(plantilla ? w.plantillas[plantilla] : w.mensaje)}</textarea></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn verde" id="wOk">${ico('wa')} Abrir WhatsApp</button>`, '', 'wa');
  $('#wPl', m).onchange = () => $('#wMsg', m).value = $('#wPl', m).value ? w.plantillas[$('#wPl', m).value] : w.mensaje;
  $('#wOk', m).onclick = () => {
    const msg = $('#wMsg', m).value;
    window.open(`https://wa.me/${w.wa}?text=${encodeURIComponent(msg)}`, '_blank');
    api('/api/avisos/registrar', { alumno_id: id, tipo: $('#wPl', m).value || 'WHATSAPP', mensaje: msg }).catch(() => {});
    m.cerrar();
  };
}

/* ---------------- borrar */
async function borrarAlumnos(ids) {
  if (!ids.length) return toast('Marcá con la casilla los alumnos que querés borrar', 'err');
  if (!esAdmin()) return toast('Sólo un administrador puede borrar alumnos', 'err');
  if (!await confirmar(`¿Borrar ${ids.length === 1 ? 'el alumno seleccionado' : ids.length + ' alumnos'}?<br><span class="muted">Los que tienen pagos o asistencias no se borran: quedan dados de baja (se pueden reactivar desde la ficha).</span>`, 'Borrar')) return;
  try {
    const r = await api('/api/alumnos/borrar', { ids });
    toast(`${r.borrados} borrado(s)` + (r.bajas ? `, ${r.bajas} dado(s) de baja` : ''));
    ALU.sel.clear(); refrescarAlumnos();
  } catch (e) { fallo(e); }
}

/* ---------------- historial */
async function historialAlumno(id) {
  const h = await api('/api/alumnos/' + id);
  const a = h.alumno;
  const m = modal(`Historial · ${esc(a.nombre)}`, `
    <div class="resumen-alu">
      <div><small>N° socio</small><b>${a.id}</b></div><div><small>Documento</small><b>${esc(a.documento || '—')}</b></div>
      <div><small>Abono</small><b>${esc(a.abono || '—')}</b></div>
      <div><small>Vence</small><b class="venc ${a.estado}">${dmy(a.vencimiento) || '—'}</b></div>
      <div><small>Clases</small><b>${a.abono_clases ? a.clases_restantes : 'Libre'}</b></div>
      ${puede('cobrar') ? `<div><small>Deuda</small><b class="${a.saldo > 0 ? 'neg' : ''}">${money(a.saldo)}</b></div>` : ''}
      <div><small>Puntos</small><b>${a.puntos}</b></div>
      <div><small>Estado</small><b><span class="pill ${a.estado}">${ESTADOS[a.estado]}</span></b></div>
    </div>
    <div class="tabs">${puede('cobrar') ? `<button data-t="cob">Pagos (${h.cobros.length})</button>` : ''}${puede('asistencias') ? `<button data-t="asi">Asistencias (${h.asistencias.length})</button>` : ''}
      <button data-t="pts">Puntos</button>${puede('ventas') ? '<button data-t="ven">Compras</button>' : ''}<button data-t="avi">Avisos enviados</button></div>
    <div data-p="cob"><div class="tw"><table class="t comp"><thead><tr><th>N°</th><th>Fecha</th><th>Concepto</th><th>Período</th><th>Medio</th><th class="r">Total</th><th>Estado</th><th></th></tr></thead><tbody>
      ${h.cobros.map(c => `<tr><td>${c.id}</td><td>${dmyh(c.fecha)}</td><td>${esc(c.concepto)}</td><td>${c.periodo_hasta ? 'hasta ' + dmy(c.periodo_hasta) : ''}</td>
        <td>${c.medio === 'MIXTO' ? esc(c.medios) : (MEDIOS[c.medio] || c.medio)}</td><td class="r">${money(c.total)}</td><td><span class="pill ${c.estado}" title="${esc(c.eliminado_motivo)}">${c.estado}</span></td>
        <td class="r" style="white-space:nowrap"><button class="btn link" data-imp="${c.id}" title="Reimprimir">${ico('print')}</button>
        ${c.estado === 'ACTIVO' && esAdmin() ? `<button class="btn link" style="color:var(--rojo)" data-del="${c.id}" title="Eliminar cobro">${ico('trash')}</button>` : ''}</td></tr>`).join('')
        || '<tr><td colspan="8" class="vacio">Sin pagos</td></tr>'}</tbody></table></div></div>
    <div data-p="asi" style="display:none"><div style="margin-bottom:10px"><button class="btn pri chico" id="hAsis">${ico('okc')} Registrar asistencia ahora</button></div>
      <table class="t comp"><thead><tr><th>Fecha</th><th>Origen</th><th>Resultado</th><th>Detalle</th></tr></thead><tbody>
      ${h.asistencias.map(s => `<tr><td>${dmyh(s.fecha)}</td><td>${s.origen}</td><td><span class="pill ${s.resultado}">${s.resultado}</span></td><td class="muted">${esc(s.motivo)}</td></tr>`).join('')
        || '<tr><td colspan="4" class="vacio">Sin asistencias</td></tr>'}</tbody></table></div>
    <div data-p="pts" style="display:none"><table class="t comp"><thead><tr><th>Fecha</th><th>Motivo</th><th class="r">Puntos</th></tr></thead><tbody>
      ${h.puntos.map(p => `<tr><td>${dmyh(p.fecha)}</td><td>${esc(p.motivo)}</td><td class="r ${p.puntos < 0 ? 'neg' : 'pos'}">${p.puntos > 0 ? '+' : ''}${p.puntos}</td></tr>`).join('')
        || '<tr><td colspan="3" class="vacio">Sin movimientos</td></tr>'}</tbody></table></div>
    <div data-p="ven" style="display:none"><table class="t comp"><thead><tr><th>N°</th><th>Fecha</th><th>Medio</th><th class="r">Total</th><th>Estado</th></tr></thead><tbody>
      ${h.ventas.map(v => `<tr><td>${v.id}</td><td>${dmyh(v.fecha)}</td><td>${MEDIOS[v.medio]}</td><td class="r">${money(v.total)}</td><td><span class="pill ${v.estado}">${v.estado}</span></td></tr>`).join('')
        || '<tr><td colspan="5" class="vacio">Sin compras</td></tr>'}</tbody></table></div>
    <div data-p="avi" style="display:none"><table class="t comp"><thead><tr><th>Fecha</th><th>Tipo</th><th>Mensaje</th><th>Usuario</th></tr></thead><tbody>
      ${h.avisos.map(v => `<tr><td>${dmyh(v.fecha)}</td><td>${esc(v.tipo)}</td><td class="muted">${esc(v.mensaje)}</td><td>${esc(v.operador)}</td></tr>`).join('')
        || '<tr><td colspan="4" class="vacio">Sin avisos</td></tr>'}</tbody></table></div>`,
    `<button class="btn" id="hFicha">${ico('useredit')} Ficha</button>${puede('cobrar') ? `<button class="btn verde" id="hCobrar">${ico('peso')} Cobrar</button>` : ''}<button class="btn pri" data-cerrar>Cerrar</button>`, 'xl', 'hist');
  const tab0 = $('.tabs button', m);
  $$('[data-p]', m).forEach(p => p.style.display = p.dataset.p === tab0.dataset.t ? '' : 'none'); tab0.classList.add('act');
  $$('.tabs button', m).forEach(b => b.onclick = () => {
    $$('.tabs button', m).forEach(z => z.classList.toggle('act', z === b));
    $$('[data-p]', m).forEach(p => p.style.display = p.dataset.p === b.dataset.t ? '' : 'none');
  });
  $('#hFicha', m).onclick = () => { m.cerrar(); fichaAlumno(id); };
  if ($('#hCobrar', m)) $('#hCobrar', m).onclick = () => { m.cerrar(); cobrarAlumno(id); };
  $('#hAsis', m).onclick = async () => {
    const r = await api(`/api/alumnos/${id}/asistencia`, {});
    if (r.ok) { toast(r.repetido ? r.motivo : 'Asistencia registrada'); m.cerrar(); historialAlumno(id); refrescarAlumnos(); return; }
    if (await confirmar(`No puede ingresar: <b>${esc(r.motivo)}</b><br>¿Registrar la asistencia igual (autorización manual)?`, 'Autorizar', false)) {
      await api(`/api/alumnos/${id}/asistencia`, { forzar: true }); toast('Ingreso autorizado'); m.cerrar(); historialAlumno(id); refrescarAlumnos();
    }
  };
  $$('[data-imp]', m).forEach(b => b.onclick = () => window.open('/comprobante/' + b.dataset.imp, '_blank', 'width=420,height=640'));
  $$('[data-del]', m).forEach(b => b.onclick = async () => {
    const motivo = await pedirTexto('Eliminar cobro N° ' + b.dataset.del, 'Motivo de la eliminación (queda registrado)');
    if (motivo === null) return;
    try {
      const r = await api(`/api/cobros/${b.dataset.del}/eliminar`, { motivo });
      toast(r.restaurado ? 'Cobro eliminado. El alumno volvió a su vencimiento anterior.' : 'Cobro eliminado (no era el último pago: el vencimiento no se modificó).');
      m.cerrar(); historialAlumno(id); refrescarAlumnos(); actualizarBarra();
    } catch (e) { fallo(e); }
  });
}

/* ---------------- asistencias del día */
P.asistencias = async (main) => {
  main.innerHTML = cabecera('okc', 'Asistencias', 'Ingresos registrados y registro manual',
    `<button class="btn pri" onclick="window.open('/acceso','_blank')">${ico('puerta')} Abrir pantalla de acceso</button>`) + `
    <div class="card"><h3>Registrar ingreso manual</h3>
      <div class="inl"><input id="asBus" placeholder="Buscar alumno por nombre, DNI o N° de socio" style="max-width:420px" autocomplete="off"></div>
      <div id="asRes" style="margin-top:12px"></div></div>
    <div class="card"><div class="inl" style="margin-bottom:12px"><label>Fecha</label><input type="date" id="asF" value="${hoy()}" style="width:170px"></div>
      <div class="tw"><table class="t comp" id="asT"><thead><tr><th>Hora</th><th>Socio</th><th>Alumno</th><th>Origen</th><th>Resultado</th><th>Detalle</th></tr></thead><tbody></tbody></table></div></div>`;
  const cargar = async () => {
    const r = await api(`/api/informes/asistencias_dia?fecha=${$('#asF').value}`).catch(() => null);
    $('#asT tbody').innerHTML = r && r.filas.length ? r.filas.map(s => `<tr><td>${s.fecha.slice(11, 16)}</td><td>${s.alumno_id}</td>
      <td><span class="nombre" data-alu="${s.alumno_id}">${esc(s.nombre)}</span></td><td>${s.origen}</td><td><span class="pill ${s.resultado}">${s.resultado}</span></td><td class="muted">${esc(s.motivo)}</td></tr>`).join('')
      : '<tr><td colspan="6" class="vacio">Sin registros ese día</td></tr>';
  };
  $('#asF').onchange = cargar;
  autocompletarAlumno($('#asBus'), async a => {
    const r = await api(`/api/alumnos/${a.id}/asistencia`, {});
    $('#asRes').innerHTML = `<div class="${r.ok ? 'info' : 'aviso-off'}">${ico(r.ok ? 'okc' : 'alerta')} <b>${esc(r.nombre)}</b>: ${esc(r.motivo)}
      ${r.clases !== null && r.clases !== undefined ? ` · Clases restantes: <b>${r.clases}</b>` : ''} ${!r.ok ? `<button class="btn chico pri" id="asForzar">Autorizar igual</button>` : ''}</div>`;
    if (!r.ok) $('#asForzar').onclick = async () => { await api(`/api/alumnos/${a.id}/asistencia`, { forzar: true }); toast('Ingreso autorizado'); $('#asRes').innerHTML = ''; cargar(); };
    $('#asBus').value = ''; cargar();
  });
  main.onclick = e => { const n = e.target.closest('[data-alu]'); if (n) historialAlumno(+n.dataset.alu); };
  cargar();
};

/* ---------------- importar */
P.importar = async (main) => {
  main.innerHTML = cabecera('subir', 'Importar alumnos', 'Pasar los socios desde otro sistema o una planilla') + `
    <div class="card" style="max-width:760px">
      <p>Guardá la planilla como <b>CSV</b> (en Excel: Archivo &gt; Guardar como &gt; CSV). La primera fila tiene que tener los títulos.
      Se reconocen las columnas: <b>nombre</b> (obligatoria), documento/dni, telefono/celular, email, fecha_nac/nacimiento, vencimiento y numero/nro socio.</p>
      <p class="muted">Los alumnos con un documento que ya existe se saltean. Las fechas pueden estar como 31/12/2026 o 2026-12-31.</p>
      <div class="inl"><input type="file" id="impF" accept=".csv,.txt" style="max-width:380px"><button class="btn pri" id="impOk">${ico('subir')} Importar</button></div>
      <div id="impR" style="margin-top:14px"></div>
    </div>
    <div class="card" style="max-width:760px"><h3>${ico('db')} Pasar todo desde el programa de PC</h3>
      <p>Si el gimnasio ya usaba el <b>Sistema Gimnasio de PC</b>, se pueden traer todos sus datos: alumnos, cuotas cobradas, caja, profesores, rutinas, etc.</p>
      <p class="muted">En la PC: Datos &gt; Configuración &gt; <b>Descargar copia de la base de datos</b> (o el archivo <i>datos\\gimnasio.db</i>). Las fotos y los usuarios no se pasan: los usuarios se vuelven a crear en Datos &gt; Usuarios.
      Sólo se puede hacer con el gimnasio en la nube todavía vacío (sin alumnos).</p>
      <div class="inl"><input type="file" id="impDb" accept=".db" style="max-width:380px">
        <select id="impDias"><option value="120">Asistencias: últimos 4 meses</option><option value="365">Asistencias: último año</option><option value="0">Asistencias: todas</option></select>
        <button class="btn pri" id="impDbOk">${ico('subir')} Pasar los datos</button></div>
      <div id="impDbR" style="margin-top:14px"></div>
    </div>`;
  $('#impDbOk').onclick = async () => {
    const f = $('#impDb').files[0]; if (!f) return toast('Elegí el archivo gimnasio.db', 'err');
    $('#impDbOk').disabled = true; $('#impDbR').innerHTML = '<div class="muted">Subiendo… no cierres esta pantalla.</div>';
    try {
      const r = await IMPORTAR_PC.importar(new Uint8Array(await f.arrayBuffer()), +$('#impDias').value);
      $('#impDbR').innerHTML = `<div class="info">${ico('okc')} Listo: ${esc(r.resumen)}</div>`;
      await cargarCatalogos(); toast('Datos pasados a la nube');
    } catch (e) { $('#impDbR').innerHTML = ''; fallo(e); }
    $('#impDbOk').disabled = false;
  };
  $('#impOk').onclick = async () => {
    const f = $('#impF').files[0]; if (!f) return toast('Elegí el archivo', 'err');
    const fd = new FormData(); fd.append('archivo', f);
    const r = await fetch('/api/importar/alumnos', { method: 'POST', body: fd }); const j = await r.json();
    if (!r.ok) return toast(j.error, 'err');
    $('#impR').innerHTML = `<div class="info">${ico('okc')} Se importaron <b>${j.nuevos}</b> alumnos. ${j.repetidos ? j.repetidos + ' ya existían.' : ''}</div>`;
  };
};
