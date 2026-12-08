/* ================================================================ INFORMES */
const INF = { desde: primeroMes(), hasta: hoy() };
const fmtCelda = (v, tipo) => {
  if (tipo === '$') return money(v);
  if (tipo === 'n') return v === null || v === undefined || v === '' ? '' : num(v);
  if (tipo === 'pct') return num(v) + ' %';
  if (tipo === 'f') return dmy(v);
  if (tipo === 'fh') return dmyh(v);
  if (tipo === 'medio') return MEDIOS[v] || esc(v);
  if (tipo === 'mes') { const m = ['', 'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']; return v ? `${m[+v.slice(5, 7)]} ${v.slice(0, 4)}` : ''; }
  return esc(v);
};
const textoCelda = (v, tipo) => tipo === '$' || tipo === 'n' || tipo === 'pct' ? String(v ?? '').replace('.', ',') : tipo === 'f' ? dmy(v) : tipo === 'fh' ? dmyh(v) : tipo === 'medio' ? (MEDIOS[v] || v) : (v ?? '');

P.informe = async (main, nombre) => {
  const extra = INF['x_' + nombre] || {};
  const qs = new URLSearchParams({ desde: INF.desde, hasta: INF.hasta, ...extra });
  const r = await api(`/api/informes/${nombre}?${qs}`);
  const filtroExtra = nombre === 'cobros' ? `<div><label>Medio</label><select id="ifMed"><option value="">Todos</option>${opcMedios(extra.medio || '')}</select></div>`
    : nombre === 'seguimiento' ? `<div><label>Días sin venir</label><input id="ifDias" type="number" value="${r.param_dias}" style="width:100px"></div>` : '';
  const pers = r.personalizado ? `<div class="g" style="margin-top:12px">
      <div><label>Estado</label><select id="ipE"><option value="">Todos los activos</option>${Object.entries(ESTADOS).filter(([k]) => k !== 'INACTIVO').map(([k, v]) => `<option value="${k}" ${extra.estado === k ? 'selected' : ''}>${v}</option>`).join('')}
        <option value="DEUDA" ${extra.estado === 'DEUDA' ? 'selected' : ''}>Con deuda</option><option value="INACTIVO" ${extra.estado === 'INACTIVO' ? 'selected' : ''}>Dados de baja</option></select></div>
      <div><label>Abono</label><select id="ipA">${opciones(CAT.abonos, extra.abono_id, 'Todos')}</select></div>
      <div><label>Profesor</label><select id="ipP">${opciones(CAT.profesores, extra.profesor_id, 'Todos')}</select></div>
      <div><label>Actividad</label><select id="ipAc">${opciones(CAT.actividades, extra.actividad_id, 'Todas')}</select></div>
      <div><label>Beneficio</label><select id="ipB">${opciones(CAT.beneficios, extra.beneficio_id, 'Todos')}</select></div>
      <div><label>Rutina</label><select id="ipR">${opciones(CAT.rutinas, extra.rutina_id, 'Todas')}</select></div></div>
      <div style="margin-top:12px"><label>Columnas</label><div class="inl">${r.disponibles.map(c => `<label class="chk"><input type="checkbox" data-col="${c.k}" ${r.columnas.some(x => x.k === c.k) ? 'checked' : ''}> ${esc(c.t)}</label>`).join('')}</div></div>
      <div style="margin-top:12px"><button class="btn pri" id="ipOk">${ico('filtro')} Aplicar</button></div>` : '';
  const maxBarra = r.barra ? Math.max(1, ...r.filas.map(f => f[r.barra] || 0)) : 1;
  let cuerpo;
  if (nombre === 'mapa_calor') {
    const vals = Object.values(r.mapa); const mx = Math.max(1, ...vals);
    const horas = [...Array(18)].map((_, i) => i + 6);
    cuerpo = `<div class="tw"><table class="calor"><thead><tr><th></th>${horas.map(h => `<th>${h}h</th>`).join('')}</tr></thead><tbody>
      ${DIAS.map((d, di) => `<tr><th style="text-align:right">${d}</th>${horas.map(h => { const n = r.mapa[di + '-' + h] || 0; const a = n / mx;
        return `<td style="background:${n ? `rgba(226,59,74,${0.15 + a * 0.85})` : 'var(--card2)'};color:${a > .4 ? '#fff' : 'var(--txt)'}" title="${d} ${h}hs: ${n} ingresos">${n || ''}</td>`; }).join('')}</tr>`).join('')}
      </tbody></table></div><p class="muted">Cuanto más rojo, más gente entra en ese día y horario. Total de ingresos del período: <b>${vals.reduce((s, x) => s + x, 0)}</b>.</p>`;
  } else {
    cuerpo = `${r.resumen ? `<div class="inl" style="margin-bottom:12px">${r.resumen.map(x => `<span class="pill RESERVADA" style="font-size:13px">${esc(x.t)}: ${money(x.v)}</span>`).join('')}</div>` : ''}
      <div class="tw"><table class="t comp" id="infT"><thead><tr>${r.columnas.map(c => `<th class="${['$', 'n', 'pct'].includes(c.tipo) ? 'r' : ''}">${esc(c.t)}</th>`).join('')}
        ${r.barra ? '<th style="width:160px"></th>' : ''}${r.accion ? '<th class="noprint"></th>' : ''}</tr></thead>
      <tbody>${r.filas.map((f, i) => `<tr>${r.columnas.map(c => `<td class="${['$', 'n', 'pct'].includes(c.tipo) ? 'r' : ''}">${fmtCelda(f[c.k], c.tipo)}</td>`).join('')}
        ${r.barra ? `<td><div class="hbar" style="width:${(f[r.barra] || 0) / maxBarra * 100}%"></div></td>` : ''}
        ${r.accion ? `<td class="noprint r" style="white-space:nowrap">${r.accion === 'comprobante' ? `<button class="btn link" data-imp="${f.id}">${ico('print')}</button>`
          : r.accion === 'deuda' ? `<button class="ab celeste" data-cob="${f.id}" data-tip="Cobrar">${ico('peso')}</button> <button class="ab verde" data-wa="${f.id}" data-tip="WhatsApp">${ico('wa')}</button>`
          : `<button class="ab verde" data-wa="${f.id}" data-tip="WhatsApp">${ico('wa')}</button>`}</td>` : ''}</tr>`).join('')
        || `<tr><td colspan="${r.columnas.length + 2}" class="vacio">Sin datos para este período</td></tr>`}</tbody>
      ${Object.keys(r.totales || {}).length ? `<tfoot><tr>${r.columnas.map((c, i) => `<td class="${['$', 'n', 'pct'].includes(c.tipo) ? 'r' : ''}">${c.k in r.totales ? (typeof r.totales[c.k] === 'string' ? esc(r.totales[c.k]) : fmtCelda(r.totales[c.k], c.tipo)) : i === 0 ? 'TOTAL (' + r.filas.length + ')' : ''}</td>`).join('')}
        ${r.barra ? '<td></td>' : ''}${r.accion ? '<td class="noprint"></td>' : ''}</tr></tfoot>` : ''}</table></div>
      ${r.nota ? `<p class="muted" style="font-size:12px">${esc(r.nota)}</p>` : ''}`;
  }
  main.innerHTML = cabecera('chart', r.titulo, r.sin_fechas ? 'Situación actual' : `Del ${dmy(r.desde)} al ${dmy(r.hasta)}`,
    `<button class="btn" id="ifCsv">${ico('bajar')} Excel (CSV)</button><button class="btn pri" onclick="window.print()">${ico('print')} Imprimir</button>`) + `
    <div class="card">${r.sin_fechas && !filtroExtra ? '' : `<div class="barra-filtro">${r.sin_fechas ? '' : `<div><label>Desde</label><input type="date" id="ifD" value="${INF.desde}"></div>
      <div><label>Hasta</label><input type="date" id="ifH" value="${INF.hasta}"></div>
      <div class="inl" style="align-self:end">${['Hoy', 'Este mes', 'Mes pasado', 'Este año'].map(t => `<button class="btn chico" data-rg="${t}">${t}</button>`).join('')}</div>`}${filtroExtra}</div>`}
      ${pers}${cuerpo}</div>`;
  const recargarInf = () => ir('inf:' + nombre);
  if ($('#ifD')) {
    $('#ifD').onchange = () => { INF.desde = $('#ifD').value; recargarInf(); };
    $('#ifH').onchange = () => { INF.hasta = $('#ifH').value; recargarInf(); };
  }
  if ($('#ifMed')) $('#ifMed').onchange = () => { INF['x_' + nombre] = { medio: $('#ifMed').value }; recargarInf(); };
  if ($('#ifDias')) $('#ifDias').onchange = () => { INF['x_' + nombre] = { dias: $('#ifDias').value }; recargarInf(); };
  if ($('#ipOk')) $('#ipOk').onclick = () => {
    INF['x_' + nombre] = { estado: $('#ipE').value, abono_id: $('#ipA').value, profesor_id: $('#ipP').value, actividad_id: $('#ipAc').value,
      beneficio_id: $('#ipB').value, rutina_id: $('#ipR').value, cols: $$('[data-col]').filter(c => c.checked).map(c => c.dataset.col).join(',') };
    recargarInf();
  };
  $('#ifCsv').onclick = () => {
    if (nombre === 'mapa_calor') return toast('Este informe es sólo gráfico', 'err');
    const lineas = [r.columnas.map(c => c.t).join(';'), ...r.filas.map(f => r.columnas.map(c => `"${String(textoCelda(f[c.k], c.tipo)).replace(/"/g, '""')}"`).join(';'))];
    const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${nombre}_${INF.desde}_${INF.hasta}.csv`; a.click();
  };
  main.onclick = e => {
    const rg = e.target.closest('[data-rg]');
    if (rg) {
      const h = hoy(), y = h.slice(0, 4);
      if (rg.dataset.rg === 'Hoy') { INF.desde = h; INF.hasta = h; }
      else if (rg.dataset.rg === 'Este mes') { INF.desde = primeroMes(); INF.hasta = h; }
      else if (rg.dataset.rg === 'Este año') { INF.desde = y + '-01-01'; INF.hasta = h; }
      else { const d = new Date(); d.setDate(0); INF.hasta = d.toISOString().slice(0, 10); INF.desde = INF.hasta.slice(0, 8) + '01'; }
      return recargarInf();
    }
    const im = e.target.closest('[data-imp]'); if (im) return window.open('/comprobante/' + im.dataset.imp, '_blank', 'width=420,height=640');
    const cb = e.target.closest('[data-cob]'); if (cb) return cobrarAlumno(+cb.dataset.cob);
    const w = e.target.closest('[data-wa]'); if (w) return whatsappAlumno(+w.dataset.wa, nombre === 'cuenta_corriente' ? 'Deuda' : undefined);
  };
};
