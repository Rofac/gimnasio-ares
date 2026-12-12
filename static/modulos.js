/* ================================================================ ABM genérico */
/* cfg: { tabla, icono, titulo, sub, campos:[{k,t,tipo,opts,def,ayuda}], cols:[{k,t,fmt,cls}], acciones(row) -> html, onAccion(accion,row), nuevo:'texto', pre:html } */
function campoHTML(c, v) {
  v = v ?? c.def ?? '';
  const n = `name="${c.k}"`;
  let inp;
  if (c.tipo === 'sel') inp = `<select ${n}>${(typeof c.opts === 'function' ? c.opts() : c.opts).map(([val, t]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
  else if (c.tipo === 'area') inp = `<textarea ${n}>${esc(v)}</textarea>`;
  else if (c.tipo === 'chk') return `<div class="${c.full ? 'full' : ''}"><label class="chk"><input type="checkbox" ${n} ${+v ? 'checked' : ''}> ${esc(c.t)}</label></div>`;
  else inp = `<input ${n} type="${{ num: 'number', int: 'number', date: 'date', color: 'color', time: 'time' }[c.tipo] || 'text'}" ${c.tipo === 'num' ? 'step="0.01"' : ''} value="${esc(v)}">`;
  return `<div class="${c.full ? 'full' : ''}"><label>${esc(c.t)}</label>${inp}${c.ayuda ? `<div class="muted" style="font-size:12px;margin-top:3px">${c.ayuda}</div>` : ''}</div>`;
}
function abm(cfg) {
  return async (main) => {
    main.innerHTML = cabecera(cfg.icono, cfg.titulo, cfg.sub, `<button class="btn verde grande" id="abmNuevo">${ico('mas')} ${esc(cfg.nuevo || 'Nuevo')}</button>`) +
      (cfg.pre || '') + `<div class="card"><div class="inl" style="justify-content:flex-end;margin-bottom:12px"><div class="buscador"><b>Buscar:</b><input id="abmQ" autocomplete="off"></div></div>
      <div class="tw"><table class="t" id="abmT"><thead><tr>${cfg.cols.map(c => `<th class="${c.cls || ''}">${esc(c.t)}</th>`).join('')}<th class="c">Acciones</th></tr></thead><tbody></tbody></table></div></div>`;
    let datos = [];
    const pintar = () => {
      const q = $('#abmQ').value.toLowerCase();
      const f = datos.filter(r => !q || JSON.stringify(r).toLowerCase().includes(q));
      $('#abmT tbody').innerHTML = f.map(r => `<tr data-id="${r.id}">${cfg.cols.map(c => `<td class="${c.cls || ''}">${c.fmt ? c.fmt(r[c.k], r) : esc(r[c.k])}</td>`).join('')}
        <td><div class="acc">${cfg.acciones ? cfg.acciones(r) : ''}<button class="ab violeta" data-ac="editar" data-tip="Modificar">${ico('lapiz')}</button>
        <button class="ab rosa" data-ac="borrar" data-tip="Borrar">${ico('trash')}</button></div></td></tr>`).join('')
        || `<tr><td colspan="${cfg.cols.length + 1}" class="vacio">Todavía no hay datos cargados</td></tr>`;
    };
    const cargar = async () => { datos = await api('/api/t/' + cfg.tabla); pintar(); if (cfg.post) cfg.post(datos); };
    const editar = r => {
      const m = modal((r ? 'Modificar ' : 'Nuevo ') + (cfg.singular || ''), `<div class="g2">${cfg.campos.map(c => campoHTML(c, r ? r[c.k] : undefined)).join('')}</div>`,
        `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="abmOk">${ico('check')} Guardar</button>`, cfg.ancho ? 'ancho' : '', cfg.icono);
      $('#abmOk', m).onclick = async () => {
        const d = leer($('.mb', m)); if (r) d.id = r.id;
        try { await api('/api/t/' + cfg.tabla, d); m.cerrar(); toast('Guardado'); await cargar(); await cargarCatalogos(); } catch (e) { fallo(e); }
      };
    };
    $('#abmNuevo').onclick = () => editar(null);
    $('#abmQ').oninput = pintar;
    main.onclick = async e => {
      const b = e.target.closest('[data-ac]'); if (!b) return;
      const r = datos.find(x => x.id === +b.closest('tr').dataset.id);
      if (b.dataset.ac === 'editar') return editar(r);
      if (b.dataset.ac === 'borrar') {
        if (!await confirmar(`¿Borrar <b>${esc(r[cfg.cols[0].k] ?? r.nombre)}</b>?`, 'Borrar')) return;
        try { await api(`/api/t/${cfg.tabla}/${r.id}`, undefined, 'DELETE'); toast('Borrado'); await cargar(); await cargarCatalogos(); } catch (e) { fallo(e); }
        return;
      }
      cfg.onAccion && cfg.onAccion(b.dataset.ac, r, cargar);
    };
    await cargar();
  };
}
const nombreDe = (lista, id) => (CAT[lista].find(x => x.id === id) || {}).nombre || '';

P.abonos = abm({
  tabla: 'abonos', icono: 'tag', titulo: 'Abonos / Cuotas', sub: 'Tipos de cuota que se cobran a los alumnos', nuevo: 'Nuevo abono', singular: 'abono',
  campos: [{ k: 'nombre', t: 'Nombre', full: 1 }, { k: 'precio', t: 'Precio', tipo: 'num' },
    { k: 'actividad_id', t: 'Actividad', tipo: 'sel', opts: () => [['', '(todas)'], ...CAT.actividades.map(a => [a.id, a.nombre])] },
    { k: 'duracion', t: 'Duración', tipo: 'int', def: 1 }, { k: 'duracion_tipo', t: 'Unidad', tipo: 'sel', opts: [['MESES', 'Meses'], ['DIAS', 'Días']] },
    { k: 'clases', t: 'Cantidad de clases', tipo: 'int', def: 0, ayuda: '0 = libre (sin límite de clases)', full: 1 }],
  cols: [{ k: 'nombre', t: 'Nombre' }, { k: 'precio', t: 'Precio', cls: 'r', fmt: v => money(v) },
    { k: 'duracion', t: 'Duración', fmt: (v, r) => `${v} ${r.duracion_tipo === 'DIAS' ? (v == 1 ? 'día' : 'días') : (v == 1 ? 'mes' : 'meses')}` },
    { k: 'clases', t: 'Clases', cls: 'c', fmt: v => v ? v : 'Libre' }, { k: 'actividad_id', t: 'Actividad', fmt: v => esc(nombreDe('actividades', v)) || '<span class="muted">Todas</span>' }],
});

P.actividades = abm({
  tabla: 'actividades', icono: 'pesa', titulo: 'Actividades', sub: 'Musculación, funcional, spinning, etc.', nuevo: 'Nueva actividad', singular: 'actividad',
  campos: [{ k: 'nombre', t: 'Nombre' }, { k: 'color', t: 'Color en la agenda', tipo: 'color', def: '#3b82f6' }],
  cols: [{ k: 'nombre', t: 'Nombre' }, { k: 'color', t: 'Color', fmt: v => `<span style="display:inline-block;width:40px;height:16px;border-radius:4px;background:${esc(v)}"></span>` }],
});

P.beneficios = abm({
  tabla: 'beneficios', icono: 'regalo', titulo: 'Beneficios', sub: 'Descuentos y convenios que se aplican automáticamente al cobrar', nuevo: 'Nuevo beneficio', singular: 'beneficio',
  pre: `<div class="info">${ico('info')} Asigná el beneficio en la ficha de cada alumno (botón violeta). Al cobrar, el descuento se completa solo.</div>`,
  campos: [{ k: 'nombre', t: 'Nombre (ej: Convenio empresa, Hermanos, Jubilados)', full: 1 }, { k: 'tipo', t: 'Tipo', tipo: 'sel', opts: [['PORCENTAJE', 'Porcentaje %'], ['MONTO', 'Monto fijo $']] },
    { k: 'valor', t: 'Valor', tipo: 'num' }, { k: 'descripcion', t: 'Descripción', tipo: 'area', full: 1 }],
  cols: [{ k: 'nombre', t: 'Nombre' }, { k: 'valor', t: 'Descuento', fmt: (v, r) => r.tipo === 'PORCENTAJE' ? num(v) + ' %' : money(v) }, { k: 'descripcion', t: 'Descripción' }],
});

P.proveedores = abm({
  tabla: 'proveedores', icono: 'user', titulo: 'Proveedores', sub: 'A quién le comprás bebidas, suplementos, etc.', nuevo: 'Nuevo proveedor', singular: 'proveedor',
  campos: [{ k: 'nombre', t: 'Nombre', full: 1 }, { k: 'cuit', t: 'CUIT' }, { k: 'telefono', t: 'Teléfono' }],
  cols: [{ k: 'nombre', t: 'Nombre' }, { k: 'cuit', t: 'CUIT' }, { k: 'telefono', t: 'Teléfono' }],
});

P.avisos = abm({
  tabla: 'avisos', icono: 'mega', titulo: 'Avisos en pantalla', sub: 'Mensajes que ven los alumnos al ingresar (Pantalla de Acceso)', nuevo: 'Nuevo aviso', singular: 'aviso',
  campos: [{ k: 'titulo', t: 'Título', full: 1 }, { k: 'mensaje', t: 'Mensaje', tipo: 'area', full: 1 }, { k: 'desde', t: 'Mostrar desde', tipo: 'date' },
    { k: 'hasta', t: 'Hasta', tipo: 'date' }, { k: 'en_acceso', t: 'Mostrar en la Pantalla de Acceso', tipo: 'chk', def: 1, full: 1 }],
  cols: [{ k: 'titulo', t: 'Título' }, { k: 'mensaje', t: 'Mensaje' }, { k: 'desde', t: 'Desde', fmt: v => dmy(v) || '—' }, { k: 'hasta', t: 'Hasta', fmt: v => dmy(v) || '—' },
    { k: 'en_acceso', t: 'En acceso', cls: 'c', fmt: v => v ? '✔' : '' }],
});

P.clases = abm({
  tabla: 'clases', icono: 'reloj', titulo: 'Horarios de clases', sub: 'Clases semanales con cupo para reservar turnos', nuevo: 'Nueva clase', singular: 'clase',
  campos: [{ k: 'actividad_id', t: 'Actividad', tipo: 'sel', opts: () => CAT.actividades.map(a => [a.id, a.nombre]) },
    { k: 'profesor_id', t: 'Profesor', tipo: 'sel', opts: () => [['', '(sin asignar)'], ...CAT.profesores.map(a => [a.id, a.nombre])] },
    { k: 'dia_semana', t: 'Día', tipo: 'sel', opts: DIAS.map((d, i) => [i, d]) }, { k: 'cupo', t: 'Cupo', tipo: 'int', def: 20 },
    { k: 'hora_inicio', t: 'Hora inicio', tipo: 'time', def: '18:00' }, { k: 'hora_fin', t: 'Hora fin', tipo: 'time', def: '19:00' }],
  cols: [{ k: 'dia_semana', t: 'Día', fmt: v => DIAS[v] }, { k: 'hora_inicio', t: 'Horario', fmt: (v, r) => `${v} a ${r.hora_fin}` },
    { k: 'actividad_id', t: 'Actividad', fmt: v => esc(nombreDe('actividades', v)) }, { k: 'profesor_id', t: 'Profesor', fmt: v => esc(nombreDe('profesores', v)) },
    { k: 'cupo', t: 'Cupo', cls: 'c' }],
});

P.productos = abm({
  tabla: 'productos', icono: 'caja2', titulo: 'Productos y stock', sub: 'Bebidas, suplementos, indumentaria y lo que vendas en el mostrador', nuevo: 'Nuevo producto', singular: 'producto',
  campos: [{ k: 'descripcion', t: 'Descripción', full: 1 }, { k: 'codigo', t: 'Código / cód. de barras' }, { k: 'rubro', t: 'Rubro' },
    { k: 'costo', t: 'Costo', tipo: 'num' }, { k: 'precio', t: 'Precio de venta', tipo: 'num' }, { k: 'stock', t: 'Stock inicial (sólo al crear)', tipo: 'num' },
    { k: 'stock_minimo', t: 'Stock mínimo (aviso)', tipo: 'num' }],
  cols: [{ k: 'descripcion', t: 'Descripción' }, { k: 'codigo', t: 'Código' }, { k: 'rubro', t: 'Rubro' }, { k: 'costo', t: 'Costo', cls: 'r', fmt: v => money(v) },
    { k: 'precio', t: 'Precio', cls: 'r', fmt: v => money(v) }, { k: 'stock', t: 'Stock', cls: 'r', fmt: (v, r) => `<span class="${v <= r.stock_minimo && r.stock_minimo > 0 ? 'neg' : ''}">${num(v)}</span>` }],
  acciones: () => `<button class="ab turquesa" data-ac="stock" data-tip="Ajustar stock">${ico('caja2')}</button>`,
  onAccion: async (ac, r, cargar) => {
    const v = await pedirTexto('Ajustar stock · ' + r.descripcion, 'Stock real contado', r.stock);
    if (v === null || v === '') return;
    await api(`/api/productos/${r.id}/stock`, { stock: v }); toast('Stock actualizado'); cargar();
  },
});

P.profesores = abm({
  tabla: 'profesores', icono: 'user', titulo: 'Listado de Profesores', sub: 'Profesores e instructores del gimnasio', nuevo: 'Nuevo profesor', singular: 'profesor', ancho: 1,
  campos: [{ k: 'nombre', t: 'Apellido y nombre', full: 1 }, { k: 'documento', t: 'Documento' }, { k: 'telefono', t: 'Teléfono' }, { k: 'email', t: 'Email' },
    { k: 'especialidad', t: 'Especialidad' }, { k: 'valor_hora', t: 'Valor hora ($)', tipo: 'num', ayuda: 'Para la liquidación por horas trabajadas' },
    { k: 'porcentaje', t: '% sobre cuotas de sus alumnos', tipo: 'num', ayuda: 'Para la liquidación por porcentaje (0 = no se usa)' }],
  cols: [{ k: 'nombre', t: 'Nombre' }, { k: 'especialidad', t: 'Especialidad' }, { k: 'telefono', t: 'Teléfono' },
    { k: 'valor_hora', t: 'Valor hora', cls: 'r', fmt: v => v ? money(v) : '—' }, { k: 'porcentaje', t: '%', cls: 'r', fmt: v => v ? num(v) + ' %' : '—' }],
  acciones: () => `<button class="ab verde" data-ac="fichar" data-tip="Fichar entrada/salida">${ico('reloj')}</button>`,
  onAccion: async (ac, r) => { const x = await api(`/api/profesores/${r.id}/fichar`, {}); toast(`${x.nombre}: ${x.accion === 'ENTRADA' ? 'entrada registrada' : 'salida registrada (' + num(x.horas) + ' h)'}`); },
});

/* ================================================================ PROFESORES: asistencia y liquidación */
P['prof-asistencia'] = async (main) => {
  main.innerHTML = cabecera('reloj', 'Control de asistencia', 'Entradas y salidas de los profesores',
    esAdmin() ? `<button class="btn pri" id="paNuevo">${ico('plus')} Cargar a mano</button>` : '') + `
    <div class="card"><h3>Fichar (tocá el nombre al entrar y al salir)</h3><div class="inl" id="paBot"></div></div>
    <div class="card"><div class="inl" style="margin-bottom:12px">
      <div><label>Desde</label><input type="date" id="paD" value="${primeroMes()}"></div><div><label>Hasta</label><input type="date" id="paH" value="${hoy()}"></div>
      <div><label>Profesor</label><select id="paP">${opciones(CAT.profesores, '', 'Todos')}</select></div></div>
      <div class="tw"><table class="t comp" id="paT"><thead><tr><th>Profesor</th><th>Entrada</th><th>Salida</th><th class="r">Horas</th><th>Obs.</th><th></th></tr></thead><tbody></tbody><tfoot></tfoot></table></div></div>`;
  let filas = [];
  const cargar = async () => {
    const r = await api(`/api/profesores/asistencias?desde=${$('#paD').value}&hasta=${$('#paH').value}&profesor_id=${$('#paP').value}`);
    filas = r.filas;
    $('#paBot').innerHTML = CAT.profesores.map(p => { const ab = r.abiertos.find(x => x.profesor_id === p.id);
      return `<button class="btn ${ab ? 'verde' : ''}" data-fichar="${p.id}">${ico(ab ? 'salir' : 'entrar')} ${esc(p.nombre)} ${ab ? '· adentro desde ' + ab.entrada.slice(11, 16) : ''}</button>`; }).join('')
      || '<span class="muted">Cargá los profesores en Profesores &gt; Listado.</span>';
    $('#paT tbody').innerHTML = filas.map(f => `<tr data-id="${f.id}"><td>${esc(f.nombre)}</td><td>${dmyh(f.entrada)}</td><td>${f.salida ? dmyh(f.salida) : '<span class="pill RESERVADA">ADENTRO</span>'}</td>
      <td class="r">${num(f.horas)}</td><td class="muted">${esc(f.observacion)}</td>
      <td class="r">${esAdmin() ? `<button class="btn link" data-ed="${f.id}">${ico('lapiz')}</button><button class="btn link" style="color:var(--rojo)" data-bo="${f.id}">${ico('trash')}</button>` : ''}</td></tr>`).join('')
      || '<tr><td colspan="6" class="vacio">Sin registros</td></tr>';
    $('#paT tfoot').innerHTML = `<tr><td colspan="3">Total de horas</td><td class="r">${num(filas.reduce((s, f) => s + f.horas, 0))}</td><td colspan="2"></td></tr>`;
  };
  const editar = f => {
    const m = modal(f ? 'Modificar fichada' : 'Cargar fichada', `<div class="g2">
      <div class="full"><label>Profesor</label><select name="profesor_id">${opciones(CAT.profesores, f && f.profesor_id)}</select></div>
      <div><label>Entrada</label><input type="datetime-local" name="entrada" value="${f ? f.entrada.slice(0, 16).replace(' ', 'T') : hoy() + 'T08:00'}"></div>
      <div><label>Salida</label><input type="datetime-local" name="salida" value="${f && f.salida ? f.salida.slice(0, 16).replace(' ', 'T') : ''}"></div>
      <div class="full"><label>Observación</label><input name="observacion" value="${esc(f ? f.observacion : '')}"></div></div>`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="paOk">Guardar</button>`);
    $('#paOk', m).onclick = async () => { const d = leer($('.mb', m)); if (f) d.id = f.id; try { await api('/api/profesores/asistencias', d); m.cerrar(); cargar(); } catch (e) { fallo(e); } };
  };
  ['#paD', '#paH', '#paP'].forEach(s => $(s).onchange = cargar);
  if ($('#paNuevo')) $('#paNuevo').onclick = () => editar(null);
  main.onclick = async e => {
    const fb = e.target.closest('[data-fichar]');
    if (fb) { const x = await api(`/api/profesores/${fb.dataset.fichar}/fichar`, {}); toast(`${x.nombre}: ${x.accion === 'ENTRADA' ? 'entrada' : 'salida (' + num(x.horas) + ' h)'}`); return cargar(); }
    const ed = e.target.closest('[data-ed]'); if (ed) return editar(filas.find(f => f.id === +ed.dataset.ed));
    const bo = e.target.closest('[data-bo]');
    if (bo && await confirmar('¿Borrar esta fichada?', 'Borrar')) { await api('/api/profesores/asistencias/' + bo.dataset.bo, undefined, 'DELETE'); cargar(); }
  };
  cargar();
};

P.liquidacion = async (main) => {
  const d0 = new Date(); d0.setDate(0); const finMesAnt = d0.toISOString().slice(0, 10); const iniMesAnt = finMesAnt.slice(0, 8) + '01';
  main.innerHTML = cabecera('card', 'Liquidación de profesores', 'Horas trabajadas y porcentaje sobre cuotas cobradas') + `
    <div class="card"><div class="g">
      <div><label>Profesor</label><select id="lqP">${opciones(CAT.profesores, '', '— elegí —')}</select></div>
      <div><label>Desde</label><input type="date" id="lqD" value="${iniMesAnt}"></div><div><label>Hasta</label><input type="date" id="lqH" value="${finMesAnt}"></div>
      <div style="align-self:end"><button class="btn pri" id="lqCalc">${ico('chart')} Calcular</button></div></div>
      <div id="lqRes" style="margin-top:16px"></div></div>
    <div class="card"><h3>Liquidaciones anteriores</h3><div class="tw"><table class="t comp" id="lqT"><thead><tr><th>N°</th><th>Fecha</th><th>Profesor</th><th>Período</th>
      <th class="r">Horas</th><th class="r">Total</th><th>Pagada</th><th></th></tr></thead><tbody></tbody></table></div></div>`;
  const lista = async () => {
    const l = await api('/api/liquidaciones');
    $('#lqT tbody').innerHTML = l.map(x => `<tr><td>${x.id}</td><td>${dmy(x.fecha)}</td><td>${esc(x.nombre)}</td><td>${dmy(x.desde)} al ${dmy(x.hasta)}</td>
      <td class="r">${num(x.horas)}</td><td class="r"><b>${money(x.total)}</b></td><td>${x.pagada ? '<span class="pill OK">CAJA</span>' : ''}</td>
      <td><button class="btn link" onclick="window.open('/liquidacion/${x.id}','_blank')">${ico('print')}</button></td></tr>`).join('') || '<tr><td colspan="8" class="vacio">Sin liquidaciones</td></tr>';
  };
  $('#lqCalc').onclick = async () => {
    if (!$('#lqP').value) return toast('Elegí el profesor', 'err');
    const c = await api(`/api/liquidacion/calcular?profesor_id=${$('#lqP').value}&desde=${$('#lqD').value}&hasta=${$('#lqH').value}`);
    $('#lqRes').innerHTML = `<table class="t" style="max-width:640px"><tbody>
      <tr><td>Horas trabajadas</td><td class="r">${num(c.horas)} h × ${money(c.valor_hora)}</td><td class="r"><b>${money(c.monto_horas)}</b></td></tr>
      <tr><td>Cuotas cobradas a sus alumnos</td><td class="r">${money(c.base_porcentaje)} × ${num(c.porcentaje)} %</td><td class="r"><b>${money(c.monto_porcentaje)}</b></td></tr>
      <tr><td>Extras / premios</td><td></td><td class="r"><input id="lqEx" type="number" step="0.01" style="width:130px;text-align:right"></td></tr>
      <tr><td>Descuentos / adelantos</td><td></td><td class="r"><input id="lqDe" type="number" step="0.01" style="width:130px;text-align:right"></td></tr>
      <tr><td colspan="2"><b>TOTAL A PAGAR</b></td><td class="r total-grande" id="lqTot">${money(c.total)}</td></tr></tbody></table>
      <div class="inl" style="margin-top:12px"><input id="lqObs" placeholder="Observación" style="max-width:340px">
      <label class="chk"><input type="checkbox" id="lqCaja"> Pagar con la caja (registra el egreso)</label>
      ${esAdmin() ? `<button class="btn verde" id="lqOk">${ico('check')} Guardar liquidación</button>` : '<span class="muted">Sólo un administrador puede guardar</span>'}</div>`;
    const tot = () => $('#lqTot').textContent = money(c.total + (+$('#lqEx').value || 0) - (+$('#lqDe').value || 0));
    $('#lqEx').oninput = tot; $('#lqDe').oninput = tot;
    if ($('#lqOk')) $('#lqOk').onclick = async () => {
      try {
        const r = await api('/api/liquidaciones', { profesor_id: $('#lqP').value, desde: $('#lqD').value, hasta: $('#lqH').value, extras: $('#lqEx').value,
          descuentos: $('#lqDe').value, observacion: $('#lqObs').value, pagar_caja: $('#lqCaja').checked });
        toast('Liquidación guardada'); $('#lqRes').innerHTML = ''; lista(); window.open('/liquidacion/' + r.id, '_blank');
      } catch (e) { fallo(e); }
    };
  };
  lista();
};

/* ================================================================ USUARIOS y CONFIGURACIÓN */
P.usuarios = async (main) => {
  if (!esAdmin()) { main.innerHTML = cabecera('llave', 'Usuarios', '') + '<div class="card">Sólo un administrador puede ver esta pantalla.</div>'; return; }
  main.innerHTML = cabecera('users', 'Gestión de Usuarios', 'Administre los accesos al sistema, asigne permisos y supervise el registro de actividad de cada operador.',
    `<button class="btn verde grande" id="uNuevo">${ico('mas')} Nuevo usuario</button>`) + `
    <div class="card">
      <button class="btn grande" id="uAct" style="width:100%;justify-content:center;background:var(--celeste);color:#fff;border:0;margin-bottom:16px">${ico('hist')} Actividad usuario</button>
      <div class="inl" style="justify-content:flex-end;margin-bottom:12px"><div class="buscador"><b>Buscar:</b><input id="uQ" autocomplete="off"></div></div>
      <div class="tw"><table class="t" id="uT"><thead><tr><th>Nombre de usuario</th><th>Nombre</th><th>Tipo</th><th>Profesor / alcance</th><th>Permisos</th>
        <th>Último movimiento</th><th>Estado</th><th class="c">Acciones</th></tr></thead><tbody></tbody></table></div></div>`;
  let D = { usuarios: [], permisos: [], presets: {} };
  const CORTO = { alumnos_ver: 'Ver alumnos', alumnos_editar: 'Cargar alumnos', asistencias: 'Asistencias', cobrar: 'Cobrar', caja: 'Caja',
    ventas: 'Compra/Venta', informes_dinero: 'Informes $', liquidacion: 'Liquidación', informes_alumnos: 'Informes alumnos', profesores: 'Profesores',
    turnos: 'Turnos', rutinas: 'Rutinas', avisos: 'Avisos', puntos: 'Puntos' };
  const DINERO = ['cobrar', 'caja', 'ventas', 'informes_dinero', 'liquidacion'];
  const pintar = () => {
    const q = $('#uQ').value.toLowerCase();
    $('#uT tbody').innerHTML = D.usuarios.filter(u => !q || (u.usuario + ' ' + u.nombre).toLowerCase().includes(q)).map(u => {
      const perms = (u.permisos || '').split(',').filter(Boolean);
      return `<tr><td><b>${esc(u.usuario.toUpperCase())}</b></td><td>${esc(u.nombre)}</td>
      <td>${u.rol === 'ADMIN' ? '<span class="pill RESERVADA" style="font-size:12px">Administrador</span>' : '<span class="pill" style="background:#ece9ff;color:#5b4fc7;font-size:12px">Común</span>'}</td>
      <td>${u.rol === 'ADMIN' ? '<span class="muted">Todo</span>' : (u.profesor ? esc(u.profesor) : '<span class="muted">—</span>') + (u.solo_sus_alumnos ? '<br><span class="muted" style="font-size:12px">sólo sus alumnos</span>' : '')}</td>
      <td style="max-width:320px">${u.rol === 'ADMIN' ? '<span class="muted">Acceso total</span>' : perms.length ? perms.map(k => `<span class="pill ${DINERO.includes(k) ? 'POR_VENCER' : 'SIN_ABONO'}" style="margin:1px">${esc(CORTO[k] || k)}</span>`).join(' ') : '<span class="neg">Ninguno</span>'}</td>
      <td class="muted">${dmyh(u.ultima) || '—'}</td>
      <td><span class="pill ${u.activo ? 'OK' : 'INACTIVO'}">${u.activo ? 'ACTIVO' : 'INACTIVO'}</span></td>
      <td><div class="acc"><button class="ab amarillo" data-act="${esc(u.usuario)}" data-tip="Actividad">${ico('hist')}</button>
        <button class="ab violeta" data-u="${u.id}" data-tip="Modificar">${ico('lapiz')}</button>
        ${u.usuario !== ME.usuario ? `<button class="ab rosa" data-del="${u.id}" data-tip="Eliminar">${ico('trash')}</button>` : ''}</div></td></tr>`; }).join('');
  };
  const cargar = async () => { D = await api('/api/usuarios'); pintar(); };
  const editar = u => {
    const sel = new Set(u ? (u.permisos || '').split(',').filter(Boolean) : D.presets['Profesor']);
    const grupos = [...new Set(D.permisos.map(p => p.grupo))];
    const m = modal(u ? 'Modificar usuario' : 'Nuevo usuario', `<div class="g2">
      <div><label>Usuario (para entrar, sin espacios)</label><input name="usuario" value="${esc(u ? u.usuario : '')}" autocomplete="off" autocapitalize="none" ${u && u.usuario.includes('@') ? 'readonly' : ''}></div>
      <div><label>Nombre (sale en comprobantes y registros)</label><input name="nombre" value="${esc(u ? u.nombre : '')}"></div>
      <div><label>${u ? 'Nueva contraseña (vacío = no cambia)' : 'Contraseña (6 o más letras o números)'}</label><input name="clave" type="password" autocomplete="new-password" ${u && u.usuario.includes('@') ? 'disabled placeholder="Se cambia con Cambiar mi contraseña"' : ''}></div>
      <div><label>Tipo de usuario</label><select name="rol" id="uRol"><option value="USUARIO">Común (permisos limitados)</option>
        <option value="ADMIN" ${u && u.rol === 'ADMIN' ? 'selected' : ''}>Administrador (acceso total)</option></select></div>
      ${u ? `<div class="full"><label class="chk"><input type="checkbox" name="activo" ${u.activo ? 'checked' : ''}> Usuario activo (si lo desactivás no puede entrar más)</label></div>` : ''}
    </div>
    <div id="uPerms" style="margin-top:16px">
      <div class="card" style="background:var(--card2);margin-bottom:12px;padding:14px">
        <div class="g2"><div><label>Es el usuario de un profesor</label><select name="profesor_id" id="uProf">${opciones(CAT.profesores, u && u.profesor_id, '(no, es otro empleado)')}</select></div>
        <div style="align-self:end"><label class="chk"><input type="checkbox" name="solo_sus_alumnos" id="uSolo" ${u && u.solo_sus_alumnos ? 'checked' : ''}> Ve y carga <b>sólo sus alumnos</b> (opcional)</label></div></div>
        <div class="muted" style="font-size:12px;margin-top:6px">Dejalo sin tildar para que vea y gestione a todos los alumnos. Con "sólo sus alumnos": los alumnos que cargue quedan a su nombre, no ve los de los demás profesores,
          y si tiene "Cobrar" o "Informes de dinero" cobra y ve los informes <b>sólo de sus alumnos</b>. Nunca ve Caja, Compra/Venta, Liquidación ni los informes generales del gimnasio (Ingresos, Compra/Venta, Cobros por profesor).</div>
      </div>
      <div class="inl" style="margin-bottom:10px"><b>Permisos</b><span class="muted">Plantillas:</span>
        ${Object.keys(D.presets).map(k => `<button class="btn chico" type="button" data-pre="${esc(k)}">${esc(k)}</button>`).join('')}
        <button class="btn chico" type="button" data-pre="">Ninguno</button></div>
      <div class="g2">${grupos.map(gr => `<div><div style="font-weight:800;color:${gr === 'Dinero' ? 'var(--rojo)' : 'var(--pri)'};margin:6px 0">${esc(gr)}${gr === 'Dinero' ? ' (facturación, ingresos/egresos)' : ''}</div>
        ${D.permisos.filter(p => p.grupo === gr).map(p => `<label class="chk" style="font-weight:500;margin:6px 0"><input type="checkbox" data-perm="${p.k}" ${sel.has(p.k) ? 'checked' : ''}> ${esc(p.t)}</label>`).join('')}</div>`).join('')}</div>
      <div class="muted" style="font-size:12px;margin-top:10px">Los usuarios comunes nunca pueden: eliminar cobros, borrar alumnos, cambiar precios de abonos, usuarios ni la configuración.</div>
    </div>`, `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="uOk">${ico('check')} Guardar</button>`, 'ancho', 'llave');
    const vis = () => { $('#uPerms', m).style.display = $('#uRol', m).value === 'ADMIN' ? 'none' : ''; };
    $('#uRol', m).onchange = vis; vis();
    $$('[data-pre]', m).forEach(b => b.onclick = () => {
      const p = new Set(D.presets[b.dataset.pre] || []);
      $$('[data-perm]', m).forEach(c => c.checked = p.has(c.dataset.perm));
    });
    $('#uOk', m).onclick = async () => {
      const d = leer($('.mb', m)); if (u) d.id = u.id;
      d.permisos = $$('[data-perm]', m).filter(c => c.checked).map(c => c.dataset.perm);
      try { await api('/api/usuarios', d); m.cerrar(); toast('Usuario guardado'); cargar(); } catch (e) { fallo(e); }
    };
  };
  const actividad = async usuario => {
    const m = modal('Actividad de usuarios', `<div class="inl" style="margin-bottom:12px">
      <div><label>Usuario</label><select id="aU"><option value="">Todos</option>${D.usuarios.map(u => `<option ${u.usuario === usuario ? 'selected' : ''}>${esc(u.usuario)}</option>`).join('')}</select></div>
      <div><label>Desde</label><input type="date" id="aD" value="${primeroMes()}"></div><div><label>Hasta</label><input type="date" id="aH" value="${hoy()}"></div></div>
      <div class="tw" style="max-height:60vh;overflow:auto"><table class="t comp" id="aT"><thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th></tr></thead><tbody></tbody></table></div>`,
      '<button class="btn pri" data-cerrar>Cerrar</button>', 'xl', 'hist');
    const c = async () => {
      const l = await api(`/api/actividad?usuario=${encodeURIComponent($('#aU', m).value)}&desde=${$('#aD', m).value}&hasta=${$('#aH', m).value}`);
      $('#aT tbody', m).innerHTML = l.map(x => `<tr><td style="white-space:nowrap">${dmyh(x.fecha)}</td><td><b>${esc(x.usuario)}</b></td>
        <td class="${/ELIMIN|ANUL|Borr/.test(x.accion) ? 'neg' : ''}">${esc(x.accion)}</td><td class="muted">${esc(x.detalle)}</td></tr>`).join('') || '<tr><td colspan="4" class="vacio">Sin actividad</td></tr>';
    };
    ['#aU', '#aD', '#aH'].forEach(s => $(s, m).onchange = c); c();
  };
  $('#uNuevo').onclick = () => editar(null);
  $('#uAct').onclick = () => actividad('');
  $('#uQ').oninput = pintar;
  main.onclick = e => {
    const b = e.target.closest('[data-u]'); if (b) return editar(D.usuarios.find(u => u.id === +b.dataset.u));
    const a = e.target.closest('[data-act]'); if (a) return actividad(a.dataset.act);
    const del = e.target.closest('[data-del]');
    if (del) {
      const u = D.usuarios.find(x => x.id === +del.dataset.del);
      confirmar(`¿Eliminar el usuario <b>${esc(u.usuario)}</b>?<br><span class="muted">Ya no va a poder entrar. Lo que hizo (cobros, alumnos cargados) y su registro de actividad se conservan.</span>`, 'Eliminar')
        .then(async ok => { if (!ok) return; try { await api('/api/usuarios/' + u.id, undefined, 'DELETE'); toast('Usuario eliminado'); cargar(); } catch (x) { fallo(x); } });
    }
  };
  cargar();
};

P.config = async (main) => {
  const c = await api('/api/config');
  const L = c.licencia_estado;
  const sel = (k, ops) => `<select name="${k}">${ops.map(([v, t]) => `<option value="${v}" ${c[k] === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const inp = (k, t, tipo = 'text', ayuda = '') => `<div><label>${t}</label><input name="${k}" type="${tipo}" value="${esc(c[k])}">${ayuda ? `<div class="muted" style="font-size:12px;margin-top:3px">${ayuda}</div>` : ''}</div>`;
  main.innerHTML = cabecera('conf', 'Configuración', 'Datos del gimnasio y reglas del sistema', esAdmin() ? `<button class="btn verde grande" id="cfOk">${ico('check')} Guardar cambios</button>` : '') + `
    <div id="cfForm">
    <div class="card"><h3>Datos del gimnasio</h3><div class="g">
      ${inp('nombre_gym', 'Nombre del gimnasio', 'text', 'Tiene que coincidir con el de la licencia. Es el que se ve en la pantalla de ingreso.')}${inp('razon_social', 'Razón social')}${inp('cuit', 'CUIT')}
      ${inp('domicilio', 'Domicilio')}${inp('telefono', 'Teléfono')}</div></div>
    <div class="card"><h3>Cuotas y acceso</h3><div class="g">
      <div><label>Al renovar una cuota que todavía no venció</label>${sel('renovacion_desde', [['VENCIMIENTO', 'Sumar desde el vencimiento actual'], ['HOY', 'Contar desde el día del pago']])}</div>
      ${inp('dias_por_vencer', 'Días para avisar "por vencer"', 'number')}${inp('dias_gracia', 'Días de tolerancia después del vencimiento', 'number', 'Puede entrar X días con la cuota vencida')}
      ${inp('recargo_vencido', 'Recargo % si paga vencido', 'number', '0 = sin recargo')}
      <div><label>Ingreso más de una vez por día</label>${sel('una_entrada_por_dia', [['1', 'Descontar una sola clase por día'], ['0', 'Descontar clase en cada ingreso']])}</div>
      <div><label>Caja</label>${sel('caja_obligatoria', [['0', 'Permitir cobrar con la caja cerrada'], ['1', 'Exigir la caja abierta para cobrar']])}</div>
      ${inp('dias_ausencia', 'Seguimiento: avisar si no viene hace (días)', 'number')}</div></div>
    <div class="card"><h3>Seguridad</h3><div class="g">
      ${inp('minutos_inactividad', 'Cerrar la sesión si nadie usa el programa (minutos)', 'number', '0 = no cerrar nunca. Vale para todos los equipos (tablet, celulares, notebook). La Pantalla de Acceso no se corta.')}</div></div>
    <div class="card"><h3>Puntos</h3><div class="g">${inp('puntos_por_asistencia', 'Puntos por cada asistencia', 'number')}${inp('puntos_por_cobro', 'Puntos por cada pago de cuota', 'number')}</div></div>
    <div class="card"><h3>Mensajes de WhatsApp</h3>
      <p class="muted" style="margin-top:0">Podés usar: {nombre} {nombre_completo} {abono} {vencimiento} {gym} {dias} {saldo}</p>
      <div class="g2">${inp('prefijo_pais', 'Prefijo internacional (Argentina celulares: 549)')}<div></div>
      ${[['msg_vencido', 'Cuota vencida'], ['msg_por_vencer', 'Cuota por vencer'], ['msg_cumple', 'Cumpleaños'], ['msg_ausente', 'Alumno que no viene']]
        .map(([k, t]) => `<div><label>${t}</label><textarea name="${k}">${esc(c[k])}</textarea></div>`).join('')}</div></div>
    <div class="card"><h3>Licencia</h3>
      <div class="inl" style="margin-bottom:10px">${ico(L.activa && !L.por_vencer ? 'okc' : 'alerta', `style="color:${L.activa && !L.por_vencer ? 'var(--ok)' : 'var(--naranja)'}"`)} <b>${esc(L.mensaje)}</b></div>
      <div class="g2"><div><label>Código del gimnasio</label><div class="inl"><input id="cfEq" value="${esc(L.equipo || '')}" readonly style="font-family:monospace;font-size:17px;font-weight:700;letter-spacing:1px;max-width:220px">
        <button class="btn chico" type="button" id="cfEqCopy">${ico('copiar')} Copiar</button></div>
        <div class="muted" style="font-size:12px;margin-top:3px">Mandale este código y el nombre del gimnasio a tu proveedor para recibir la clave. Sirve para todos los equipos del gimnasio.</div></div>
      <div><label>Clave de licencia</label><textarea name="licencia" style="min-height:64px;font-family:monospace;font-size:12px;word-break:break-all">${esc(c.licencia)}</textarea>
        <div class="muted" style="font-size:12px;margin-top:3px">Pegá la clave completa y tocá Guardar cambios.</div></div></div></div>
    </div>
    <div class="card"><h3>${ico('paleta')} Apariencia</h3><div id="cfApar"></div></div>
    <div class="card"><h3>Logo del gimnasio</h3><div class="inl" style="gap:16px;align-items:center">
      <div class="logo-prev" id="cfLogoPrev"></div>
      <div><p class="muted" style="margin-top:0">Aparece arriba del menú (en lugar de las iniciales), en la pantalla de ingreso y en las pantallas de Acceso y Rutinas.
        Conviene una imagen cuadrada (JPG o PNG).</p>
        <div class="inl"><label class="btn pri" style="cursor:pointer">${ico('subir')} Elegir imagen<input type="file" id="cfLogoF" accept="image/*" hidden></label>
        <button class="btn" type="button" id="cfLogoQ">${ico('trash')} Quitar logo</button></div></div></div></div>
    <div class="card"><h3>Respaldo y seguridad</h3><div class="inl">
      ${esAdmin() ? `<button class="btn pri" onclick="NUBE.descargarCopia()">${ico('bajar')} Descargar copia de la base de datos</button>` : ''}
      <div id="copiaInfo"></div>
      <button class="btn" id="cfClave">${ico('llave')} Cambiar mi contraseña</button></div>
      <p class="muted">Los datos están en la nube del gimnasio y cada equipo tiene una copia. Igual conviene descargar una copia de vez en cuando (por ejemplo una vez por mes) y guardarla en un pendrive o en el mail. El archivo también se puede abrir con el programa de PC.</p></div>
    <div class="card"><h3>Acerca de</h3>
      <div class="acerca">
        <div class="acerca-logo">${esc(window.MARCA || 'RoFac')}</div>
        <div><b style="font-size:16px">${esc(window.MARCA || 'RoFac')}</b>
          <div class="muted">Versión ${esc(window.VERSION || '')}</div>
          <div style="margin-top:6px">${ico(L.activa && !L.por_vencer ? 'okc' : 'alerta', `style="width:16px;height:16px;color:${L.activa && !L.por_vencer ? 'var(--ok)' : 'var(--naranja)'}"`)} ${esc(L.mensaje)}</div>
          <button class="btn chico" type="button" style="margin-top:10px" onclick="Legal.ver()">Términos y privacidad</button></div>
      </div></div>
    ${esAdmin() ? `<div class="card"><h3>Este equipo</h3>
      <div class="inl"><button class="btn" id="cfSalirEq">${ico('salir')} Salir y borrar los datos de este equipo</button>
        <span class="muted">Usalo si este celular o computadora deja de usarse en el gimnasio. Los datos siguen en la nube; sólo se borra la copia de este equipo.</span></div></div>` : ''}`;
  if (!esAdmin()) $$('#cfForm input, #cfForm select, #cfForm textarea').forEach(i => i.disabled = true);
  if (L.bloqueado) $$('#cfForm input, #cfForm select, #cfForm textarea').forEach(i => { if (!['licencia', 'nombre_gym'].includes(i.name) && i.id !== 'cfEq') i.disabled = true; });
  if ($('#cfOk')) $('#cfOk').onclick = async () => {
    try { await api('/api/config', leer($('#cfForm'))); toast('Configuración guardada'); ME = await api('/api/me'); CFG = await api('/api/config'); $('#gymNom').textContent = ME.gym; pintarLogo(); pintarBannerLic(); ir('config'); }
    catch (e) { fallo(e); }
  };
  if ($('#cfApar')) Apariencia.tarjeta($('#cfApar'));
  const prevLogo = () => { $('#cfLogoPrev').innerHTML = ME.logo_v ? `<img src="${SERVIDOR.logo()}" alt="">` : `<span>${esc($('#logo').textContent || 'GYM')}</span>`; $('#cfLogoQ').hidden = !ME.logo_v; };
  prevLogo();
  $('#cfLogoF').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try {
      const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('Esa imagen no se pudo abrir. Probá con un JPG o PNG.')); i.src = URL.createObjectURL(f); });
      const lado = 400, k = Math.min(1, lado / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const r = await api('/api/logo', { imagen: cv.toDataURL('image/png') });
      ME.logo_v = r.logo_v; pintarLogo(); prevLogo(); toast('Logo guardado');
    } catch (er) { fallo(er); }
  };
  $('#cfLogoQ').onclick = async () => {
    if (!await confirmar('¿Quitar el logo? Vuelven a aparecer las iniciales del gimnasio.', 'Quitar')) return;
    try { await api('/api/logo', undefined, 'DELETE'); ME.logo_v = 0; pintarLogo(); prevLogo(); toast('Logo quitado'); } catch (er) { fallo(er); }
  };
  $('#cfEqCopy').onclick = async () => {
    const t = `Gimnasio: ${$('[name=nombre_gym]').value}\nCódigo de equipo: ${$('#cfEq').value}`;
    try { await navigator.clipboard.writeText(t); toast('Copiado: pegalo en WhatsApp'); } catch (e) { $('#cfEq').select(); document.execCommand('copy'); toast('Código copiado'); }
  };
  if ($('#cfSalirEq')) $('#cfSalirEq').onclick = async () => {
    if (!await confirmar('¿Salir y borrar la copia de los datos que tiene este equipo?<br><span class="muted">No se borra nada de la nube: desde los otros equipos se sigue viendo todo. Para volver a usar este equipo hay que entrar de nuevo con usuario y contraseña.</span>', 'Salir y borrar')) return;
    try { await api('/api/logout', {}); } catch (e) {}
    await NUBE.borrarDatosDeEsteEquipo(); NUBE.salir();
  };
  $('#cfClave').onclick = () => {
    const m = modal('Cambiar mi contraseña', `<div class="g"><div><label>Contraseña actual</label><input type="password" name="actual"></div>
      <div><label>Contraseña nueva</label><input type="password" name="nueva"></div></div>`, `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="ccOk">Cambiar</button>`);
    $('#ccOk', m).onclick = async () => { try { await api('/api/me/clave', leer($('.mb', m))); m.cerrar(); toast('Contraseña cambiada'); } catch (e) { fallo(e); } };
  };
};

/* ================================================================ TURNOS */
let semanaRef = hoy();
P.agenda = async (main) => {
  const r = await api('/api/turnos/semana?fecha=' + semanaRef);
  main.innerHTML = cabecera('cal', 'Agenda semanal', 'Clases con cupo y reservas de los alumnos',
    `<button class="btn" id="agAnt">${ico('izq')}</button><button class="btn" id="agHoy">Hoy</button><button class="btn" id="agSig">${ico('der')}</button>
     <button class="btn pri" onclick="ir('clases')">${ico('reloj')} Horarios</button>`) + `
    <div class="muted" style="margin:-8px 0 14px">Semana del ${dmy(r.dias[0])} al ${dmy(r.dias[6])}</div>
    <div class="agenda">${r.dias.map((d, i) => `<div class="dia ${d === hoy() ? 'hoy' : ''}"><div class="dt">${DIAS[i]} ${d.slice(8)}/${d.slice(5, 7)}</div>
      ${r.clases.filter(c => c.dia_semana === i).map(c => `<div class="clase" style="background:${esc(c.color || '#3b82f6')}" data-c="${c.id}" data-f="${c.fecha}">
        <b>${c.hora_inicio}</b> ${esc(c.actividad || '')}<br>${esc(c.profesor || '')}<br>${ico('users', 'style="width:13px;height:13px"')} ${c.reservas}/${c.cupo}</div>`).join('')
        || '<div class="muted" style="text-align:center;font-size:12px">—</div>'}</div>`).join('')}</div>
    ${r.clases.length ? '' : `<div class="info" style="margin-top:16px">${ico('info')} Todavía no hay clases. Cargalas en Turnos &gt; Horarios de clases.</div>`}`;
  $('#agAnt').onclick = () => { semanaRef = sumarDias(r.dias[0], -7); ir('agenda'); };
  $('#agSig').onclick = () => { semanaRef = sumarDias(r.dias[0], 7); ir('agenda'); };
  $('#agHoy').onclick = () => { semanaRef = hoy(); ir('agenda'); };
  main.onclick = e => { const c = e.target.closest('.clase'); if (c) reservasClase(r.clases.find(x => x.id === +c.dataset.c), c.dataset.f); };
};
async function reservasClase(c, fecha) {
  const m = modal(`${esc(c.actividad || 'Clase')} · ${DIAS[c.dia_semana]} ${dmy(fecha)} ${c.hora_inicio}`, `
    <div class="inl" style="margin-bottom:12px"><input id="rsBus" placeholder="Agregar alumno (nombre, DNI o N°)" autocomplete="off" style="max-width:360px"><span class="muted" id="rsCupo"></span></div>
    <table class="t comp" id="rsT"><thead><tr><th>Alumno</th><th>Vence</th><th>Estado</th><th class="r">Acciones</th></tr></thead><tbody></tbody></table>`,
    '<button class="btn pri" data-cerrar>Cerrar</button>', 'ancho', 'cal');
  const cargar = async () => {
    const l = await api(`/api/turnos/${c.id}/${fecha}`);
    $('#rsCupo', m).textContent = `${l.length} de ${c.cupo} lugares`;
    $('#rsT tbody', m).innerHTML = l.map(x => `<tr><td>${esc(x.nombre)}</td><td class="venc ${x.vencimiento < hoy() ? 'VENCIDO' : 'VIGENTE'}">${dmy(x.vencimiento)}</td>
      <td><span class="pill ${x.estado}">${x.estado}</span></td><td class="r" style="white-space:nowrap">
      <button class="btn chico verde" data-e="PRESENTE" data-r="${x.id}">Presente</button> <button class="btn chico" data-e="AUSENTE" data-r="${x.id}">Ausente</button>
      <button class="btn chico" data-e="CANCELADA" data-r="${x.id}">Cancelar</button></td></tr>`).join('') || '<tr><td colspan="4" class="vacio">Sin reservas</td></tr>';
    $$('[data-e]', m).forEach(b => b.onclick = async () => { try { await api('/api/turnos/reserva/' + b.dataset.r, { estado: b.dataset.e }); cargar(); } catch (e) { fallo(e); } });
  };
  autocompletarAlumno($('#rsBus', m), async a => {
    try { await api('/api/turnos/reservar', { clase_id: c.id, alumno_id: a.id, fecha }); $('#rsBus', m).value = ''; cargar(); } catch (e) { fallo(e); }
  });
  const cerrarOrig = m.cerrar; m.cerrar = () => { cerrarOrig(); if (actual === 'agenda') ir('agenda'); };
  $('.x', m).onclick = m.cerrar; $$('[data-cerrar]', m).forEach(b => b.onclick = m.cerrar);
  cargar();
}

/* ================================================================ COMPRA / VENTA */
P.vender = async (main) => {
  const prods = await api('/api/t/productos');
  const carrito = [];
  let alumno = null;
  main.innerHTML = cabecera('cart', 'Vender productos', 'Venta de mostrador: bebidas, suplementos, accesorios') + `
    <div class="cols2" style="grid-template-columns:1.4fr 1fr">
      <div class="card"><div class="inl" style="margin-bottom:12px"><input id="vQ" placeholder="Buscar producto o escanear código" autocomplete="off"></div><div class="prod-grid" id="vG"></div></div>
      <div class="card"><h3>Venta</h3>
        <table class="t comp" id="vC"><thead><tr><th>Producto</th><th class="c">Cant.</th><th class="r">Total</th><th></th></tr></thead><tbody></tbody></table>
        <div class="g2" style="margin-top:14px"><div class="full"><label>Alumno (opcional)</label><input id="vAlu" placeholder="Buscar alumno" autocomplete="off"></div>
          <div class="full"><label>Medio de pago</label><select id="vMed">${opcMedios('EFECTIVO')}</select></div></div>
        <div class="total-grande" id="vTot" style="margin:14px 0">$ 0,00</div>
        <div class="inl" style="justify-content:flex-end"><button class="btn" id="vLimpiar">Limpiar</button><button class="btn" id="vOkImp">${ico('print')} Cobrar e imprimir</button>
        <button class="btn verde grande" id="vOk">${ico('check')} Cobrar</button></div></div></div>`;
  const grid = () => {
    const q = $('#vQ').value.toLowerCase();
    $('#vG').innerHTML = prods.filter(p => !q || (p.descripcion + ' ' + p.codigo + ' ' + p.rubro).toLowerCase().includes(q)).map(p =>
      `<div class="prod" data-p="${p.id}"><b>${esc(p.descripcion)}</b><span class="muted" style="font-size:12px">Stock: ${num(p.stock)}</span><div class="pr">${money(p.precio)}</div></div>`).join('')
      || '<div class="muted">No hay productos. Cargalos en Compra/Venta &gt; Productos.</div>';
  };
  const pintar = () => {
    $('#vC tbody').innerHTML = carrito.map((it, i) => `<tr><td>${esc(it.descripcion)}</td><td class="c" style="white-space:nowrap"><button class="btn link" data-m="${i}">−</button>${num(it.cantidad)}<button class="btn link" data-p2="${i}">+</button></td>
      <td class="r">${money(it.cantidad * it.precio)}</td><td><button class="btn link" style="color:var(--rojo)" data-x="${i}">${ico('x')}</button></td></tr>`).join('') || '<tr><td colspan="4" class="vacio">Tocá un producto para agregarlo</td></tr>';
    $('#vTot').textContent = money(carrito.reduce((s, x) => s + x.cantidad * x.precio, 0));
  };
  const avisoStock = id => { const p = prods.find(x => x.id === id), it = carrito.find(x => x.producto_id === id); if (p && it && it.cantidad > p.stock && it.cantidad - 1 <= p.stock) toast(`Ojo: de «${p.descripcion}» quedan ${num(Math.max(0, p.stock))} en stock`, 'error'); };
  const agregar = p => { const it = carrito.find(x => x.producto_id === p.id); if (it) it.cantidad++; else carrito.push({ producto_id: p.id, descripcion: p.descripcion, precio: p.precio, cantidad: 1 }); pintar(); avisoStock(p.id); };
  $('#vQ').oninput = grid;
  $('#vQ').onkeydown = e => { if (e.key === 'Enter') { const q = $('#vQ').value.trim(); const p = prods.find(x => x.codigo && x.codigo === q) || (prods.filter(x => x.descripcion.toLowerCase().includes(q.toLowerCase())).length === 1 && prods.find(x => x.descripcion.toLowerCase().includes(q.toLowerCase()))); if (p) { agregar(p); $('#vQ').value = ''; grid(); } } };
  autocompletarAlumno($('#vAlu'), a => alumno = a);
  $('#vAlu').addEventListener('input', () => { if (!$('#vAlu').value) alumno = null; });
  main.onclick = e => {
    const p = e.target.closest('[data-p]'); if (p) return agregar(prods.find(x => x.id === +p.dataset.p));
    const mm = e.target.closest('[data-m]'); if (mm) { const it = carrito[+mm.dataset.m]; it.cantidad--; if (it.cantidad <= 0) carrito.splice(+mm.dataset.m, 1); return pintar(); }
    const pp = e.target.closest('[data-p2]'); if (pp) { carrito[+pp.dataset.p2].cantidad++; pintar(); return avisoStock(carrito[+pp.dataset.p2].producto_id); }
    const x = e.target.closest('[data-x]'); if (x) { carrito.splice(+x.dataset.x, 1); pintar(); }
  };
  const cobrar = async imp => {
    if (!carrito.length) return toast('Agregá algún producto', 'error');
    const sin = carrito.filter(it => { const p = prods.find(x => x.id === it.producto_id); return p && it.cantidad > p.stock; });
    if (sin.length && !await confirmar('No alcanza el stock de: ' + sin.map(x => x.descripcion).join(', ') + '. ¿Vender igual? (el stock quedará en negativo hasta que cargues la compra)', 'Vender igual')) return;
    try {
      const r = await api('/api/ventas', { items: carrito, medio: $('#vMed').value, alumno_id: alumno ? alumno.id : null });
      toast('Venta registrada'); if (imp) window.open('/comprobante-venta/' + r.id, '_blank', 'width=420,height=640');
      actualizarBarra(); ir('vender');
    } catch (e) { fallo(e); }
  };
  $('#vOk').onclick = () => cobrar(false); $('#vOkImp').onclick = () => cobrar(true);
  $('#vLimpiar').onclick = () => ir('vender');
  grid(); pintar(); $('#vQ').focus();
};

P.ventas = async (main) => {
  main.innerHTML = cabecera('lista', 'Ventas realizadas', 'Ventas de productos') + `<div class="card"><div class="inl" style="margin-bottom:12px">
    <div><label>Desde</label><input type="date" id="vlD" value="${hoy()}"></div><div><label>Hasta</label><input type="date" id="vlH" value="${hoy()}"></div></div>
    <div class="tw"><table class="t comp" id="vlT"><thead><tr><th>N°</th><th>Fecha</th><th>Detalle</th><th>Alumno</th><th>Medio</th><th class="r">Total</th><th>Estado</th><th></th></tr></thead><tbody></tbody><tfoot></tfoot></table></div></div>`;
  const cargar = async () => {
    const l = await api(`/api/ventas?desde=${$('#vlD').value}&hasta=${$('#vlH').value}`);
    $('#vlT tbody').innerHTML = l.map(v => `<tr><td>${v.id}</td><td>${dmyh(v.fecha)}</td><td class="muted">${esc(v.detalle)}</td><td>${esc(v.alumno || '')}</td><td>${MEDIOS[v.medio]}</td>
      <td class="r">${money(v.total)}</td><td><span class="pill ${v.estado}">${v.estado}</span></td><td class="r" style="white-space:nowrap">
      <button class="btn link" onclick="window.open('/comprobante-venta/${v.id}','_blank','width=420,height=640')">${ico('print')}</button>
      ${v.estado === 'EMITIDA' && esAdmin() ? `<button class="btn link" style="color:var(--rojo)" data-an="${v.id}">${ico('trash')}</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="8" class="vacio">Sin ventas</td></tr>';
    $('#vlT tfoot').innerHTML = `<tr><td colspan="5">Total</td><td class="r">${money(l.filter(v => v.estado === 'EMITIDA').reduce((s, v) => s + v.total, 0))}</td><td colspan="2"></td></tr>`;
  };
  $('#vlD').onchange = cargar; $('#vlH').onchange = cargar;
  main.onclick = async e => { const b = e.target.closest('[data-an]'); if (b && await confirmar('¿Anular la venta? Se devuelve el stock.', 'Anular')) { try { await api(`/api/ventas/${b.dataset.an}/anular`, {}); cargar(); } catch (x) { fallo(x); } } };
  cargar();
};

P.compras = async (main) => {
  const [prods, provs] = await Promise.all([api('/api/t/productos'), api('/api/t/proveedores')]);
  main.innerHTML = cabecera('bajar', 'Compras a proveedores', 'Ingreso de mercadería: suma stock y actualiza el costo') + `
    <div class="card"><div class="g"><div><label>Proveedor</label><select id="coP">${opciones(provs, '', '(sin proveedor)')}</select></div>
      <div><label>N° de factura / remito</label><input id="coC"></div></div>
      <table class="t comp" style="margin-top:14px" id="coT"><thead><tr><th>Producto</th><th style="width:120px">Cantidad</th><th style="width:150px">Costo unitario</th><th class="r">Subtotal</th><th></th></tr></thead><tbody></tbody></table>
      <div class="inl" style="margin-top:10px"><button class="btn" id="coAdd">${ico('plus')} Agregar renglón</button><div style="flex:1"></div>
        <label class="chk"><input type="checkbox" id="coCaja"> Pagar con la caja</label><b style="font-size:20px" id="coTot">$ 0,00</b><button class="btn verde" id="coOk">${ico('check')} Registrar compra</button></div></div>
    <div class="card"><h3>Compras anteriores</h3><table class="t comp" id="coL"><thead><tr><th>N°</th><th>Fecha</th><th>Proveedor</th><th>Comprobante</th><th>Detalle</th><th class="r">Total</th></tr></thead><tbody></tbody></table></div>`;
  const fila = () => `<tr><td><select class="cP">${opciones(prods, '', '— producto —', 'descripcion')}</select></td><td><input class="cQ" type="number" step="any" value="1"></td>
    <td><input class="cC" type="number" step="0.01"></td><td class="r cS">$ 0,00</td><td><button class="btn link" style="color:var(--rojo)" data-x>${ico('x')}</button></td></tr>`;
  const tot = () => { let t = 0; $$('#coT tbody tr').forEach(tr => { const s = (+$('.cQ', tr).value || 0) * (+$('.cC', tr).value || 0); t += s; $('.cS', tr).textContent = money(s); }); $('#coTot').textContent = money(t); };
  $('#coAdd').onclick = () => { $('#coT tbody').insertAdjacentHTML('beforeend', fila()); };
  $('#coAdd').click();
  main.oninput = tot;
  main.onchange = e => { if (e.target.classList.contains('cP')) { const p = prods.find(x => x.id === +e.target.value); const tr = e.target.closest('tr'); if (p && !$('.cC', tr).value) $('.cC', tr).value = p.costo || ''; tot(); } };
  main.onclick = e => { if (e.target.closest('[data-x]')) { e.target.closest('tr').remove(); tot(); } };
  $('#coOk').onclick = async () => {
    const items = $$('#coT tbody tr').map(tr => ({ producto_id: +$('.cP', tr).value, cantidad: $('.cQ', tr).value, costo: $('.cC', tr).value })).filter(i => i.producto_id);
    try { await api('/api/compras', { proveedor_id: $('#coP').value || null, comprobante: $('#coC').value, items, pagar_caja: $('#coCaja').checked }); toast('Compra registrada'); ir('compras'); }
    catch (e) { fallo(e); }
  };
  const l = await api('/api/compras');
  $('#coL tbody').innerHTML = l.map(c => `<tr><td>${c.id}</td><td>${dmy(c.fecha)}</td><td>${esc(c.proveedor || '')}</td><td>${esc(c.comprobante)}</td><td class="muted">${esc(c.detalle)}</td><td class="r">${money(c.total)}</td></tr>`).join('')
    || '<tr><td colspan="6" class="vacio">Sin compras</td></tr>';
};

/* ================================================================ CAJA */
function informePeriodo() {
  const iso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  const h = new Date();
  const m = modal('Informe de caja por período', `<p class="muted">Suma todo lo cobrado en esas fechas, separado por medio de pago y día por día.</p>
    <div class="inl" style="margin-bottom:10px"><button class="btn" data-mes="0">Este mes</button><button class="btn" data-mes="-1">Mes anterior</button></div>
    <div class="g2"><div><label>Desde</label><input type="date" id="ipD" value="${iso(new Date(h.getFullYear(), h.getMonth(), 1))}"></div>
    <div><label>Hasta</label><input type="date" id="ipH" value="${iso(h)}"></div>
    <div class="full"><label class="chk"><input type="checkbox" id="ipDet" checked> Con el detalle de cada cobro</label></div></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="ipOk">${ico('print')} Ver informe</button>`);
  $$('[data-mes]', m).forEach(b => b.onclick = () => {
    const n = +b.dataset.mes;
    $('#ipD', m).value = iso(new Date(h.getFullYear(), h.getMonth() + n, 1));
    $('#ipH', m).value = iso(n === 0 ? h : new Date(h.getFullYear(), h.getMonth() + n + 1, 0));
  });
  $('#ipOk', m).onclick = () => {
    window.open(`/caja/periodo?desde=${$('#ipD', m).value}&hasta=${$('#ipH', m).value}&det=${$('#ipDet', m).checked ? 1 : 0}`, '_blank');
    m.cerrar();
  };
}
P.caja = async (main) => {
  const e = await api('/api/caja/estado');
  const periodo = `<button class="btn" id="cjPer">${ico('chart')} Informe por mes / período</button>`;
  const cierres = `<div class="card"><h3>Cierres anteriores</h3><div class="tw"><table class="t comp"><thead><tr><th>N°</th><th>Apertura</th><th>Cierre</th><th>Cerró</th>
    <th class="r">Esperado</th><th class="r">Contado</th><th class="r">Diferencia</th><th></th></tr></thead><tbody>${e.cierres.map(c => `<tr><td>${c.id}</td><td>${dmyh(c.apertura)}</td>
    <td>${dmyh(c.cierre)}</td><td>${esc(c.operador_cierre)}</td><td class="r">${money(c.efectivo_esperado)}</td><td class="r">${money(c.efectivo_contado)}</td>
    <td class="r ${c.diferencia < 0 ? 'neg' : c.diferencia > 0 ? 'pos' : ''}">${money(c.diferencia)}</td>
    <td><button class="btn link" onclick="window.open('/caja/${c.id}/informe','_blank')">${ico('print')}</button></td></tr>`).join('') || '<tr><td colspan="8" class="vacio">Sin cierres</td></tr>'}</tbody></table></div></div>`;
  if (!e.abierta) {
    main.innerHTML = cabecera('caja', 'Caja', 'La caja está cerrada', periodo) + `<div class="card" style="max-width:520px"><h3>Abrir caja</h3>
      <label>Fondo inicial (cambio en efectivo)</label><div class="inl"><input id="cjF" type="number" step="0.01" value="0" style="max-width:200px"><button class="btn verde" id="cjA">${ico('entrar')} Abrir caja</button></div></div>` + cierres;
    $('#cjPer').onclick = informePeriodo;
    $('#cjA').onclick = async () => { try { await api('/api/caja/abrir', { fondo: $('#cjF').value }); toast('Caja abierta'); actualizarBarra(); ir('caja'); } catch (x) { fallo(x); } };
    return;
  }
  const r = e.resumen;
  main.innerHTML = cabecera('caja', 'Caja', `Abierta el ${dmyh(e.turno.apertura)} por ${e.turno.operador_apertura}`,
    `<button class="btn" id="cjIng">${ico('mas')} Ingreso</button><button class="btn" id="cjEgr">${ico('menos')} Egreso / retiro</button>
     <button class="btn" onclick="window.open('/caja/${e.turno.id}/informe','_blank')">${ico('print')} Informe parcial</button>${periodo}<button class="btn rojo" id="cjC">${ico('lock')} Cerrar caja</button>`) + `
    <div class="kpis">
      <div class="kpi" style="--c:var(--txt2)"><small>Fondo inicial</small><b>${money(r.fondo)}</b></div>
      <div class="kpi" style="--c:var(--verde)"><small>Efectivo que debería haber</small><b>${money(r.esperado)}</b></div>
      <div class="kpi" style="--c:var(--pri)"><small>Total cobrado (todos los medios)</small><b>${money(r.total_cobrado)}</b></div>
      <div class="kpi" style="--c:var(--violeta)"><small>Cobros de cuota / ventas</small><b>${r.cobros_n} / ${r.ventas_n}</b></div>
    </div>
    <div class="cols2"><div class="card"><h3>Por medio de pago</h3><table class="t comp"><thead><tr><th>Medio</th><th class="r">Cuotas</th><th class="r">Ventas</th><th class="r">Devoluc.</th><th class="r">Neto</th></tr></thead>
      <tbody>${r.medios.map(x => `<tr><td>${MEDIOS[x.medio] || x.medio}</td><td class="r">${money(x.cuotas)}</td><td class="r">${money(x.ventas)}</td><td class="r">${money(x.devoluciones)}</td><td class="r"><b>${money(x.neto)}</b></td></tr>`).join('')
        || '<tr><td colspan="5" class="vacio">Todavía no hay cobros</td></tr>'}</tbody></table>
      <p class="muted" style="font-size:12px">Cuenta corriente no es dinero que entra a la caja: es lo que quedó debiendo.</p></div>
    <div class="card"><h3>Ingresos y egresos de efectivo</h3><table class="t comp"><tbody>${r.movimientos.map(m => `<tr><td>${m.fecha.slice(11, 16)}</td><td>${esc(m.concepto)}</td>
      <td class="r ${m.tipo === 'EGRESO' ? 'neg' : 'pos'}">${m.tipo === 'EGRESO' ? '−' : '+'} ${money(m.importe)}</td><td><button class="btn link" style="color:var(--rojo)" data-bm="${m.id}">${ico('x')}</button></td></tr>`).join('')
      || '<tr><td class="vacio">Sin movimientos</td></tr>'}</tbody></table></div></div>` + cierres;
  const mov = tipo => {
    const m = modal(tipo === 'INGRESO' ? 'Ingreso de efectivo' : 'Egreso / retiro de efectivo', `<div class="g2">
      <div class="full"><label>Concepto</label><input id="mvC" list="mvL"><datalist id="mvL">${e.conceptos[tipo].map(c => `<option>${esc(c)}</option>`).join('')}</datalist></div>
      <div><label>Importe</label><input id="mvI" type="number" step="0.01"></div></div>`, `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="mvOk">Registrar</button>`);
    $('#mvOk', m).onclick = async () => { try { await api('/api/caja/movimiento', { tipo, concepto: $('#mvC', m).value, importe: $('#mvI', m).value }); m.cerrar(); ir('caja'); } catch (x) { fallo(x); } };
  };
  $('#cjPer').onclick = informePeriodo;
  $('#cjIng').onclick = () => mov('INGRESO'); $('#cjEgr').onclick = () => mov('EGRESO');
  main.onclick = async ev => { const b = ev.target.closest('[data-bm]'); if (b && await confirmar('¿Borrar el movimiento?', 'Borrar')) { await api('/api/caja/movimiento/' + b.dataset.bm, undefined, 'DELETE'); ir('caja'); } };
  $('#cjC').onclick = () => {
    const bil = [20000, 10000, 2000, 1000, 500, 200, 100, 50];
    const m = modal('Cerrar caja (arqueo)', `<p>Contá el efectivo de la caja. Podés escribir el total o la cantidad de billetes.</p>
      <div class="g3">${bil.map(b => `<div><label>$ ${num(b)}</label><input type="number" min="0" data-b="${b}"></div>`).join('')}<div><label>Monedas / otros $</label><input type="number" step="0.01" data-b="1"></div></div>
      <div class="g2" style="margin-top:14px"><div><label>Efectivo contado</label><input id="ccT" type="number" step="0.01"></div><div><label>Debería haber</label><input value="${r.esperado}" readonly></div>
      <div class="full"><label>Observación</label><input id="ccO"></div></div><div class="total-grande" id="ccD" style="margin-top:10px"></div>`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn rojo" id="ccOk">${ico('lock')} Cerrar caja</button>`, 'ancho', 'caja');
    const dif = () => { const d = (+$('#ccT', m).value || 0) - r.esperado; $('#ccD', m).innerHTML = `Diferencia: <span class="${d < 0 ? 'neg' : d > 0 ? 'pos' : ''}">${money(d)}</span>`; };
    $$('[data-b]', m).forEach(i => i.oninput = () => { $('#ccT', m).value = $$('[data-b]', m).reduce((s, x) => s + (+x.value || 0) * +x.dataset.b, 0); dif(); });
    $('#ccT', m).oninput = dif; dif();
    $('#ccOk', m).onclick = async () => {
      try { const x = await api('/api/caja/cerrar', { contado: $('#ccT', m).value, observacion: $('#ccO', m).value }); m.cerrar(); toast('Caja cerrada'); window.open(`/caja/${x.id}/informe`, '_blank'); actualizarBarra(); ir('caja'); }
      catch (z) { fallo(z); }
    };
  };
};

/* ================================================================ AVISOS POR WHATSAPP */
let tipoAviso = 'vencidos';
P['avisos-wa'] = async (main) => {
  const tipos = { vencidos: 'Cuota vencida (últimos 30 días)', por_vencer: 'Por vencer', cumples: 'Cumpleaños de hoy', ausentes: 'No vienen hace días' };
  main.innerHTML = cabecera('wa', 'Avisos por WhatsApp', 'Recordatorios a los alumnos en un par de clics') + `
    <div class="info">${ico('info')} Cada botón abre WhatsApp (Web o la aplicación) con el mensaje ya escrito: sólo tenés que apretar Enviar. Los textos se cambian en Datos &gt; Configuración.</div>
    <div class="card"><div class="tabs">${Object.entries(tipos).map(([k, v]) => `<button data-t="${k}" class="${k === tipoAviso ? 'act' : ''}">${v}</button>`).join('')}</div>
      <div class="inl" style="margin-bottom:12px"><span id="awN" class="muted"></span><div style="flex:1"></div><button class="btn verde" id="awSig">${ico('wa')} Enviar al siguiente</button></div>
      <div class="tw"><table class="t comp" id="awT"><thead><tr><th>Alumno</th><th>Teléfono</th><th>Vence</th><th>Mensaje</th><th></th></tr></thead><tbody></tbody></table></div></div>`;
  const l = await api('/api/avisos/whatsapp?tipo=' + tipoAviso);
  $('#awN').textContent = `${l.length} alumno(s) con teléfono`;
  $('#awT tbody').innerHTML = l.map((a, i) => `<tr data-i="${i}"><td><b>${esc(a.nombre)}</b>${a.dias !== undefined && a.dias !== '' ? `<br><span class="muted">${a.dias} días sin venir</span>` : ''}</td>
    <td>${esc(a.telefono)}</td><td class="venc ${a.vencimiento < hoy() ? 'VENCIDO' : 'VIGENTE'}">${dmy(a.vencimiento)}</td><td class="muted" style="max-width:420px">${esc(a.mensaje)}</td>
    <td><button class="ab verde" data-env="${i}" data-tip="Enviar">${ico('wa')}</button></td></tr>`).join('') || '<tr><td colspan="5" class="vacio">No hay alumnos para avisar</td></tr>';
  const enviar = i => {
    const a = l[i]; if (!a) return;
    window.open(`https://wa.me/${a.wa}?text=${encodeURIComponent(a.mensaje)}`, '_blank');
    api('/api/avisos/registrar', { alumno_id: a.id, tipo: tipos[tipoAviso], mensaje: a.mensaje }).catch(() => {});
    const tr = $(`#awT tr[data-i="${i}"]`); tr.style.opacity = .45; tr.dataset.ok = 1;
  };
  $$('.tabs button', main).forEach(b => b.onclick = () => { tipoAviso = b.dataset.t; ir('avisos-wa'); });
  main.onclick = e => { const b = e.target.closest('[data-env]'); if (b) enviar(+b.dataset.env); };
  $('#awSig').onclick = () => { const tr = $$('#awT tr[data-i]').find(t => !t.dataset.ok); if (tr) enviar(+tr.dataset.i); else toast('Ya se enviaron todos'); };
};

/* ================================================================ PUNTOS */
P.puntos = async (main) => {
  const d = await api('/api/puntos');
  main.innerHTML = cabecera('star', 'Puntos', 'Los alumnos suman puntos por venir y por pagar; los canjean por premios') + `
    <div class="cols2"><div>
      <div class="card"><h3>Canjear premio</h3><div class="g2"><div class="full"><label>Alumno</label><input id="ptA" placeholder="Buscar alumno" autocomplete="off"></div>
        <div class="full"><label>Premio</label><select id="ptP">${CAT.premios.map(p => `<option value="${p.id}">${esc(p.nombre)} (${p.puntos} pts)</option>`).join('')}</select></div></div>
        <div class="inl" style="margin-top:12px"><span id="ptInfo" class="muted"></span><div style="flex:1"></div>
        ${esAdmin() ? `<button class="btn" id="ptAj">Ajuste manual</button>` : ''}<button class="btn verde" id="ptOk">${ico('regalo')} Canjear</button></div></div>
      <div class="card"><div class="inl" style="justify-content:space-between"><h3 style="margin:0">Premios</h3>${esAdmin() ? `<button class="btn chico pri" id="prN">${ico('plus')} Nuevo premio</button>` : ''}</div>
        <table class="t comp" style="margin-top:10px"><tbody>${CAT.premios.map(p => `<tr><td>${esc(p.nombre)}</td><td class="r"><b>${p.puntos}</b> pts</td>
        <td class="r">${esAdmin() ? `<button class="btn link" style="color:var(--rojo)" data-bp="${p.id}">${ico('trash')}</button>` : ''}</td></tr>`).join('') || '<tr><td class="vacio">Sin premios cargados</td></tr>'}</tbody></table></div>
      <div class="card"><h3>Últimos movimientos</h3><table class="t comp"><tbody>${d.movimientos.slice(0, 25).map(m => `<tr><td>${dmyh(m.fecha)}</td><td>${esc(m.nombre)}</td><td class="muted">${esc(m.motivo)}</td>
        <td class="r ${m.puntos < 0 ? 'neg' : 'pos'}">${m.puntos > 0 ? '+' : ''}${m.puntos}</td></tr>`).join('') || '<tr><td class="vacio">Sin movimientos</td></tr>'}</tbody></table></div></div>
    <div class="card"><h3>Ranking</h3><table class="t comp"><tbody>${d.ranking.map((a, i) => `<tr><td style="width:36px"><b>${i + 1}</b></td><td><span class="nombre" data-alu="${a.id}">${esc(a.nombre)}</span></td>
      <td class="r"><b>${a.puntos}</b> pts</td></tr>`).join('') || '<tr><td class="vacio">Todavía nadie sumó puntos</td></tr>'}</tbody></table></div></div>`;
  let alu = null;
  autocompletarAlumno($('#ptA'), a => { alu = a; $('#ptInfo').innerHTML = `Tiene <b>${a.puntos}</b> puntos`; });
  $('#ptOk').onclick = async () => {
    if (!alu) return toast('Elegí el alumno', 'err');
    try { await api('/api/puntos/canje', { alumno_id: alu.id, premio_id: $('#ptP').value }); toast('Canje registrado'); ir('puntos'); } catch (e) { fallo(e); }
  };
  if ($('#ptAj')) $('#ptAj').onclick = async () => {
    if (!alu) return toast('Elegí el alumno', 'err');
    const v = await pedirTexto('Ajuste de puntos · ' + alu.nombre, 'Puntos a sumar (negativo para restar)'); if (!v) return;
    await api('/api/puntos/ajuste', { alumno_id: alu.id, puntos: v }); toast('Ajuste registrado'); ir('puntos');
  };
  if ($('#prN')) $('#prN').onclick = () => {
    const m = modal('Nuevo premio', `<div class="g2"><div><label>Premio</label><input name="nombre"></div><div><label>Puntos necesarios</label><input name="puntos" type="number"></div></div>`,
      `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="prOk">Guardar</button>`);
    $('#prOk', m).onclick = async () => { try { await api('/api/t/premios', leer($('.mb', m))); m.cerrar(); await cargarCatalogos(); ir('puntos'); } catch (e) { fallo(e); } };
  };
  main.onclick = async e => {
    const n = e.target.closest('[data-alu]'); if (n) return historialAlumno(+n.dataset.alu);
    const b = e.target.closest('[data-bp]'); if (b && await confirmar('¿Borrar el premio?', 'Borrar')) { await api('/api/t/premios/' + b.dataset.bp, undefined, 'DELETE'); await cargarCatalogos(); ir('puntos'); }
  };
};

/* ================================================================ RUTINAS */
P.rutinas = async (main) => {
  const l = await api('/api/rutinas');
  main.innerHTML = cabecera('pesa', 'Rutinas', 'Armá rutinas y asignalas a los alumnos. Ellos las ven en la Pantalla Rutinas con su DNI.',
    `<button class="btn" onclick="window.open('/pantalla-rutinas','_blank')">${ico('ext')} Pantalla para alumnos</button><button class="btn verde grande" id="ruN">${ico('mas')} Nueva rutina</button>`) + `
    <div class="card"><table class="t"><thead><tr><th>Rutina</th><th>Objetivo</th><th>Nivel</th><th class="c">Ejercicios</th><th class="c">Alumnos</th><th class="c">Acciones</th></tr></thead><tbody>
    ${l.map(r => `<tr><td><span class="nombre" data-r="${r.id}">${esc(r.nombre)}</span></td><td>${esc(r.objetivo)}</td><td>${esc(r.nivel)}</td><td class="c">${r.ejercicios}</td><td class="c">${r.alumnos}</td>
      <td><div class="acc"><button class="ab violeta" data-r="${r.id}" data-tip="Modificar">${ico('lapiz')}</button><button class="ab celeste" data-imp="${r.id}" data-tip="Imprimir">${ico('print')}</button>
      <button class="ab turquesa" data-dup="${r.id}" data-tip="Duplicar">${ico('copiar')}</button><button class="ab rosa" data-bo="${r.id}" data-tip="Borrar">${ico('trash')}</button></div></td></tr>`).join('')
      || '<tr><td colspan="6" class="vacio">Todavía no hay rutinas</td></tr>'}</tbody></table></div>`;
  $('#ruN').onclick = () => editorRutina(null);
  main.onclick = async e => {
    const r = e.target.closest('[data-r]'); if (r) return editorRutina(+r.dataset.r);
    const i = e.target.closest('[data-imp]'); if (i) return window.open('/rutina/' + i.dataset.imp, '_blank');
    const d = e.target.closest('[data-dup]'); if (d) return editorRutina(+d.dataset.dup, true);
    const b = e.target.closest('[data-bo]');
    if (b && await confirmar('¿Borrar la rutina? Los alumnos que la tienen asignada quedan sin rutina.', 'Borrar')) { await api('/api/rutinas/' + b.dataset.bo, undefined, 'DELETE'); await cargarCatalogos(); ir('rutinas'); }
  };
};
async function editorRutina(id, duplicar) {
  const d = id ? await api('/api/rutinas/' + id) : { rutina: {}, ejercicios: [], alumnos: [] };
  const r = d.rutina;
  if (duplicar) { r.nombre = r.nombre + ' (copia)'; d.alumnos = []; }
  const asignar = [];
  const filaEj = e => `<tr><td><input class="eD" value="${esc(e.dia || 'Día 1')}" style="width:90px"></td><td><input class="eE" value="${esc(e.ejercicio || '')}" placeholder="Ej: Press banca"></td>
    <td><input class="eS" value="${esc(e.series || '')}" style="width:60px"></td><td><input class="eR" value="${esc(e.repeticiones || '')}" style="width:80px"></td>
    <td><input class="eC" value="${esc(e.carga || '')}" style="width:80px"></td><td><input class="eDe" value="${esc(e.descanso || '')}" style="width:80px"></td>
    <td><input class="eN" value="${esc(e.notas || '')}"></td><td><button class="btn link" style="color:var(--rojo)" data-x>${ico('x')}</button></td></tr>`;
  const m = modal(id && !duplicar ? 'Modificar rutina' : 'Nueva rutina', `<div class="g">
      <div><label>Nombre</label><input id="rN" value="${esc(r.nombre)}"></div><div><label>Objetivo</label><input id="rO" value="${esc(r.objetivo)}" placeholder="Hipertrofia, tonificación…"></div>
      <div><label>Nivel</label><input id="rL" value="${esc(r.nivel)}" placeholder="Principiante, intermedio…"></div></div>
    <div style="margin-top:12px"><label>Observaciones</label><input id="rB" value="${esc(r.observaciones)}"></div>
    <div class="tw" style="margin-top:14px"><table class="t comp" id="rT"><thead><tr><th>Día</th><th>Ejercicio</th><th>Series</th><th>Reps</th><th>Carga</th><th>Descanso</th><th>Notas</th><th></th></tr></thead>
      <tbody>${(d.ejercicios.length ? d.ejercicios : [{}, {}, {}]).map(filaEj).join('')}</tbody></table></div>
    <button class="btn chico" id="rAdd" style="margin-top:8px">${ico('plus')} Agregar ejercicio</button>
    <div style="margin-top:16px"><label>Alumnos con esta rutina</label><div class="inl" id="rAl">${d.alumnos.map(a => `<span class="pill RESERVADA">${esc(a.nombre)} <a href="#" data-q="${a.id}" style="color:inherit">✕</a></span>`).join('')}</div>
      <input id="rAs" placeholder="Asignar a un alumno (buscar)" autocomplete="off" style="max-width:360px;margin-top:8px"></div>`,
    `<button class="btn" data-cerrar>Cancelar</button><button class="btn pri" id="rOk">${ico('check')} Guardar</button>`, 'xl', 'pesa');
  $('#rAdd', m).onclick = () => { const ult = $$('#rT tbody tr', m).pop(); $('#rT tbody', m).insertAdjacentHTML('beforeend', filaEj({ dia: ult ? $('.eD', ult).value : 'Día 1' })); };
  $('#rT', m).onclick = e => { if (e.target.closest('[data-x]')) e.target.closest('tr').remove(); };
  autocompletarAlumno($('#rAs', m), a => { asignar.push(a.id); $('#rAl', m).insertAdjacentHTML('beforeend', `<span class="pill OK">${esc(a.nombre)} (nuevo)</span>`); $('#rAs', m).value = ''; });
  $('#rAl', m).onclick = async e => { const q = e.target.closest('[data-q]'); if (!q) return; e.preventDefault(); await api(`/api/rutinas/${id}/quitar/${q.dataset.q}`, {}); q.parentElement.remove(); };
  $('#rOk', m).onclick = async () => {
    const ejercicios = $$('#rT tbody tr', m).map(tr => ({ dia: $('.eD', tr).value, ejercicio: $('.eE', tr).value, series: $('.eS', tr).value, repeticiones: $('.eR', tr).value,
      carga: $('.eC', tr).value, descanso: $('.eDe', tr).value, notas: $('.eN', tr).value }));
    try {
      await api('/api/rutinas', { id: duplicar ? null : id, nombre: $('#rN', m).value, objetivo: $('#rO', m).value, nivel: $('#rL', m).value, observaciones: $('#rB', m).value, ejercicios, asignar });
      m.cerrar(); toast('Rutina guardada'); await cargarCatalogos(); if (actual === 'rutinas') ir('rutinas');
    } catch (e) { fallo(e); }
  };
}
