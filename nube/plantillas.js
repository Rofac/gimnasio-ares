/* Documentos para imprimir (los templates de Flask, en JavaScript): comprobante, liquidación, rutina, caja y términos.
   window.open('/comprobante/12') → el motor llama a PLANTILLAS.render('/comprobante/12') y lo escribe en la ventana nueva. */
(function () {
  'use strict';
  const S = () => window.SERVIDOR;
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ar = n => Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dmy = s => { s = s || ''; return s.length >= 10 ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}${s.slice(10, 16)}` : s; };
  const MT = { EFECTIVO: 'Efectivo', DEBITO: 'Débito', CREDITO: 'Crédito', TRANSFERENCIA: 'Transferencia', MERCADOPAGO: 'Mercado Pago', CTA_CTE: 'Cuenta corriente' };
  const marca = () => `${window.MARCA || 'RoFac'} v${window.VERSION || ''}`;
  const pie = () => `<div style="text-align:center;font-size:9px;color:#999;margin-top:14px">Sistema de gestión ${e(marca())}</div>`;
  const botones = `<div class="noprint"><button onclick="window.print()">Imprimir</button> <button onclick="window.close()">Cerrar</button></div>`;
  const nada = msg => `<!doctype html><meta charset="utf-8"><body style="font-family:Arial;padding:30px">${e(msg)}</body>`;
  function permiso(p) { S().cargarG(); if (!S().puede(p)) throw new Error('No tenés permiso para ver esto'); }

  function comprobante(c, cfg, titulo, items, pagos) {
    let det = '';
    if (items) det = items.map(i => `<tr><td>${Math.round(i.cantidad * 100) / 100} x ${e(i.descripcion)}</td><td class="r">${ar(i.total)}</td></tr>`).join('');
    else {
      det = `<tr><td>${e(c.concepto)}</td><td class="r">${ar(c.importe)}</td></tr>`;
      if (c.periodo_hasta) det += `<tr><td colspan="2">Período ${dmy(c.periodo_desde)} al ${dmy(c.periodo_hasta)}</td></tr>`;
      if (c.descuento) det += `<tr><td>Descuento</td><td class="r">-${ar(c.descuento)}</td></tr>`;
      if (c.recargo) det += `<tr><td>Recargo</td><td class="r">${ar(c.recargo)}</td></tr>`;
    }
    const pago = pagos && pagos.length > 1 ? `<tr><td colspan="2">Pagó con:</td></tr>` + pagos.map(p => `<tr><td>&nbsp; ${e(MT[p.medio] || p.medio)}</td><td class="r">$ ${ar(p.monto)}</td></tr>`).join('')
      : `<tr><td>Pago</td><td class="r">${e(MT[c.medio] || c.medio)}</td></tr>`;
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${e(titulo)} N° ${c.id}</title>
<style>@page { size:80mm auto; margin:3mm; } body { font-family:"Courier New", monospace; font-size:12px; width:72mm; margin:0 auto; color:#000; }
.c { text-align:center; } .r { text-align:right; } h2 { font-size:15px; margin:4px 0; } hr { border:0; border-top:1px dashed #000; margin:6px 0; }
table { width:100%; border-collapse:collapse; } td { padding:1px 0; vertical-align:top; } .tot { font-size:16px; font-weight:bold; }
.noprint { margin:12px 0; text-align:center; } @media print { .noprint { display:none; } }</style></head>
<body onload="setTimeout(function(){window.print()},300)">
<div class="c"><h2>${e(cfg.nombre_gym)}</h2>${cfg.razon_social ? e(cfg.razon_social) + '<br>' : ''}${cfg.cuit ? 'CUIT ' + e(cfg.cuit) + '<br>' : ''}${cfg.domicilio ? e(cfg.domicilio) + '<br>' : ''}${cfg.telefono ? 'Tel. ' + e(cfg.telefono) : ''}</div><hr>
<div class="c"><b>${e(titulo)}</b><br>N° ${String(c.id).padStart(8, '0')}<br>${dmy(c.fecha)}</div><hr>
${c.nombre ? `Socio N° ${c.alumno_id}<br><b>${e(c.nombre)}</b>${c.documento ? '<br>DNI ' + e(c.documento) : ''}<hr>` : ''}
<table>${det}</table><hr>
<table><tr class="tot"><td>TOTAL</td><td class="r">$ ${ar(c.total)}</td></tr>${pago}</table>
${['ELIMINADO', 'ANULADA'].includes(c.estado) ? `<hr><div class="c"><b>*** ${e(c.estado)} ***</b></div>` : ''}
${c.saldo > 0 ? `<hr>Saldo pendiente: $ ${ar(c.saldo)}` : ''}<hr>
${c.operador ? 'Atendió: ' + e(c.operador) + '<br>' : ''}<div class="c">Comprobante no válido como factura<br>¡Gracias!</div>
<div class="noprint"><button onclick="window.print()">Imprimir</button> <button onclick="window.close()">Cerrar</button></div>
<div style="text-align:center;font-size:10px;color:#777;margin-top:8px">Sistema de gestión ${e(marca())}</div></body></html>`;
  }

  function liquidacion(l, cfg) {
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Liquidación N° ${l.id}</title>
<style>body { font-family:Arial, sans-serif; font-size:14px; max-width:640px; margin:24px auto; color:#000; padding:0 12px; }
table { width:100%; border-collapse:collapse; margin:14px 0; } td { padding:6px; border-bottom:1px solid #ccc; } .r { text-align:right; }
.tot td { font-weight:bold; font-size:17px; border-top:2px solid #000; } .noprint { margin:14px 0; } @media print { .noprint { display:none; } }</style></head>
<body onload="setTimeout(function(){window.print()},300)">${botones}
<h2>${e(cfg.nombre_gym)}</h2><h3>Liquidación N° ${l.id} · ${dmy(l.fecha)}</h3>
<p><b>${e(l.nombre)}</b>${l.documento ? ' · DNI ' + e(l.documento) : ''}<br>Período: ${dmy(l.desde)} al ${dmy(l.hasta)}</p>
<table><tr><td>Horas trabajadas: ${l.horas} h x $ ${ar(l.valor_hora)}</td><td class="r">${ar(l.monto_horas)}</td></tr>
<tr><td>${l.porcentaje} % sobre cuotas cobradas ($ ${ar(l.base_porcentaje)})</td><td class="r">${ar(l.monto_porcentaje)}</td></tr>
${l.extras ? `<tr><td>Extras</td><td class="r">${ar(l.extras)}</td></tr>` : ''}${l.descuentos ? `<tr><td>Descuentos / adelantos</td><td class="r">-${ar(l.descuentos)}</td></tr>` : ''}
<tr class="tot"><td>TOTAL</td><td class="r">$ ${ar(l.total)}</td></tr></table>
${l.observacion ? `<p>Obs.: ${e(l.observacion)}</p>` : ''}<br><br><br><p>Recibí conforme: ______________________</p>${pie()}</body></html>`;
  }

  function rutina(r, ej, cfg, alumno) {
    const dias = {}; ej.forEach(x => { (dias[x.dia] = dias[x.dia] || []).push(x); });
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Rutina ${e(r.nombre)}</title>
<style>body { font-family:Arial, sans-serif; font-size:13px; max-width:800px; margin:20px auto; color:#000; padding:0 12px; }
h1 { margin:0; font-size:22px; } h3 { margin:16px 0 4px; background:#eee; padding:4px 8px; }
table { width:100%; border-collapse:collapse; } th, td { border:1px solid #bbb; padding:5px 7px; text-align:left; } th { background:#f4f4f4; font-size:12px; }
.noprint { margin:14px 0; } @media print { .noprint { display:none; } }</style></head>
<body onload="setTimeout(function(){window.print()},300)">${botones}
<div>${e(cfg.nombre_gym)}</div><h1>${e(r.nombre)}</h1>
<p>${alumno ? `<b>Alumno:</b> ${e(alumno.nombre)} · ` : ''}${r.objetivo ? `<b>Objetivo:</b> ${e(r.objetivo)} · ` : ''}${r.nivel ? `<b>Nivel:</b> ${e(r.nivel)}` : ''}</p>
${r.observaciones ? `<p>${e(r.observaciones)}</p>` : ''}
${Object.entries(dias).map(([d, ejs]) => `<h3>${e(d)}</h3><table><tr><th>Ejercicio</th><th>Series</th><th>Reps</th><th>Carga</th><th>Descanso</th><th>Notas</th></tr>
${ejs.map(x => `<tr><td><b>${e(x.ejercicio)}</b></td><td>${e(x.series)}</td><td>${e(x.repeticiones)}</td><td>${e(x.carga)}</td><td>${e(x.descanso)}</td><td>${e(x.notas)}</td></tr>`).join('')}</table>`).join('')}
${pie()}</body></html>`;
  }

  function cajaInforme(t, r, cfg) {
    const nomM = { EFECTIVO: 'Efectivo', DEBITO: 'Débito', CREDITO: 'Crédito', TRANSFERENCIA: 'Transferencia', MERCADOPAGO: 'Mercado Pago', CTA_CTE: 'Cuenta corriente (no ingresa)' };
    const cerrada = t.estado === 'CERRADA';
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Caja N° ${t.id}</title>
<style>body { font-family:Arial, sans-serif; font-size:13px; max-width:720px; margin:20px auto; color:#000; padding:0 12px; }
h2 { margin:0; } table { width:100%; border-collapse:collapse; margin:8px 0 14px; } th, td { padding:4px 6px; border-bottom:1px solid #ccc; text-align:left; }
.r { text-align:right; } th { background:#eee; } .tot td { font-weight:bold; border-top:2px solid #000; } .noprint { margin:14px 0; } @media print { .noprint { display:none; } }</style></head>
<body>${botones}
<h2>${e(cfg.nombre_gym)} · ${cerrada ? 'Cierre de caja' : 'Informe parcial de caja'} N° ${t.id}</h2>
<p>Apertura: ${dmy(t.apertura)} (${e(t.operador_apertura)})${t.cierre ? ` · Cierre: ${dmy(t.cierre)} (${e(t.operador_cierre)})` : ''}</p>
<table><tr><th>Medio</th><th class="r">Cuotas</th><th class="r">Ventas</th><th class="r">Devoluciones</th><th class="r">Neto</th></tr>
${r.medios.map(m => `<tr><td>${e(nomM[m.medio] || m.medio)}</td><td class="r">${ar(m.cuotas)}</td><td class="r">${ar(m.ventas)}</td><td class="r">${ar(m.devoluciones)}</td><td class="r">${ar(m.neto)}</td></tr>`).join('')}
<tr class="tot"><td colspan="4">Total cobrado</td><td class="r">${ar(r.total_cobrado)}</td></tr></table>
${r.movimientos.length ? `<table><tr><th>Hora</th><th>Movimiento</th><th>Usuario</th><th class="r">Importe</th></tr>${r.movimientos.map(m => `<tr><td>${e((m.fecha || '').slice(11, 16))}</td><td>${e(m.tipo)}: ${e(m.concepto)}</td><td>${e(m.operador)}</td><td class="r">${m.tipo === 'EGRESO' ? '-' : ''}${ar(m.importe)}</td></tr>`).join('')}</table>` : ''}
<table><tr><td>Fondo inicial</td><td class="r">${ar(r.fondo)}</td></tr><tr><td>+ Efectivo cobrado (neto)</td><td class="r">${ar(r.efectivo_neto)}</td></tr>
<tr><td>+ Ingresos de efectivo</td><td class="r">${ar(r.ingresos)}</td></tr><tr><td>- Egresos / retiros</td><td class="r">${ar(r.egresos)}</td></tr>
<tr class="tot"><td>Efectivo que debería haber</td><td class="r">${ar(r.esperado)}</td></tr>
${cerrada ? `<tr><td>Efectivo contado</td><td class="r">${ar(t.efectivo_contado)}</td></tr><tr class="tot"><td>Diferencia</td><td class="r">${ar(t.diferencia)}</td></tr>${t.observacion ? `<tr><td colspan="2">Obs.: ${e(t.observacion)}</td></tr>` : ''}` : ''}
</table><p>Cobros de cuota: ${r.cobros_n} · Ventas: ${r.ventas_n}</p><br><br><p>Firma: ______________________</p>${pie()}</body></html>`;
  }

  function cajaPeriodo(r, cfg, det, ventasOn) {
    const fila = c => `<tr><td>${c.id}</td><td>${dmy(c.fecha)}</td><td>${e(c.alumno)}</td><td>${c.tipo === 'DEUDA' ? 'Pago de deuda' : e(c.concepto)}</td><td>${e(MT[c.medio] || c.medio)}</td><td>${e(c.operador)}</td><td class="r">${ar(c.total)}</td></tr>`;
    const medios = r.medios.filter(m => m.medio !== 'CTA_CTE');
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Caja del ${dmy(r.desde)} al ${dmy(r.hasta)}</title>
<style>body { font-family:Arial, sans-serif; font-size:12.5px; max-width:900px; margin:20px auto; color:#000; padding:0 12px; }
h2 { margin:0 0 4px; } h3 { margin:18px 0 4px; font-size:14px; border-bottom:2px solid #000; padding-bottom:2px; }
table { width:100%; border-collapse:collapse; margin:6px 0 10px; } th, td { padding:3px 6px; border-bottom:1px solid #ccc; text-align:left; }
.r { text-align:right; } th { background:#eee; } .tot td { font-weight:bold; border-top:2px solid #000; } .muted { color:#555; font-size:11px; } .neg { color:#b00; }
.kp { display:flex; gap:10px; flex-wrap:wrap; margin:10px 0; } .kp div { border:1px solid #bbb; border-radius:6px; padding:6px 10px; min-width:150px; }
.kp small { display:block; color:#555; font-size:11px; } .kp b { font-size:16px; }
.noprint { margin:0 0 14px; padding:10px; background:#f3f5f9; border-radius:8px; display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
.noprint input { padding:4px; } .noprint button { padding:5px 10px; cursor:pointer; }
@media print { .noprint { display:none; } body { margin:0 auto; } h3 { break-after:avoid; } tr { break-inside:avoid; } }</style></head>
<body>
<div class="noprint">Desde <input type="date" id="pd" value="${e(r.desde)}"> hasta <input type="date" id="ph" value="${e(r.hasta)}">
  <label><input type="checkbox" id="pdet" ${det ? 'checked' : ''}> Con el detalle de cada cobro</label>
  <button type="button" onclick="ver()">Ver</button><button type="button" onclick="mes(0)">Este mes</button><button type="button" onclick="mes(-1)">Mes anterior</button>
  <span style="flex:1"></span><button type="button" onclick="window.print()">🖨 Imprimir</button> <button type="button" onclick="window.close()">Cerrar</button></div>
<script>
function ver(d, h) { var P = window.NUBE_PADRE || window.opener; d = d || document.getElementById('pd').value; h = h || document.getElementById('ph').value;
  P.NUBE.pintarDocumento('/caja/periodo?desde=' + d + '&hasta=' + h + '&det=' + (document.getElementById('pdet').checked ? 1 : 0), window); }
function mes(n) { var h = new Date(), d = new Date(h.getFullYear(), h.getMonth() + n, 1), f = n === 0 ? h : new Date(h.getFullYear(), h.getMonth() + n + 1, 0);
  var iso = function (x) { return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }; ver(iso(d), iso(f)); }
</script>
<h2>${e(cfg.nombre_gym)} · Informe de caja por período</h2><div>Del <b>${dmy(r.desde)}</b> al <b>${dmy(r.hasta)}</b></div>
<div class="kp"><div><small>Total cobrado (todos los medios)</small><b>$ ${ar(r.total)}</b></div><div><small>Efectivo cobrado</small><b>$ ${ar(r.efectivo)}</b></div>
<div><small>Egresos / retiros de efectivo</small><b>$ ${ar(r.egresos)}</b></div>
<div><small>Cobros de cuota · de deuda${ventasOn ? ' · ventas' : ''}</small><b>${r.n_cuotas} · ${r.n_deudas}${ventasOn ? ' · ' + r.ventas.length : ''}</b></div></div>
<h3>Por medio de pago</h3><table><tr><th>Medio</th><th class="r">Cuotas</th><th class="r">Cobro de deudas</th>${ventasOn ? '<th class="r">Ventas</th>' : ''}<th class="r">Total</th></tr>
${medios.length ? medios.map(m => `<tr><td>${e(MT[m.medio] || m.medio)}</td><td class="r">${ar(m.cuotas)}</td><td class="r">${ar(m.deudas)}</td>${ventasOn ? `<td class="r">${ar(m.ventas)}</td>` : ''}<td class="r"><b>${ar(m.total)}</b></td></tr>`).join('') : '<tr><td colspan="5" class="muted">No hay cobros en estas fechas</td></tr>'}
<tr class="tot"><td colspan="${ventasOn ? 4 : 3}">Total cobrado</td><td class="r">${ar(r.total)}</td></tr></table>
${r.cta_cte ? `<div class="muted">Además quedaron $ ${ar(r.cta_cte)} a cuenta corriente (no es dinero que entró: se cobra cuando lo pagan).</div>` : ''}
<h3>Efectivo</h3><table><tr><td>Efectivo cobrado</td><td class="r">${ar(r.efectivo)}</td></tr>
${r.conceptos.map(c => `<tr><td>${c.tipo === 'INGRESO' ? '+ Ingreso' : '− Egreso'}: ${e(c.concepto)}</td><td class="r ${c.tipo === 'EGRESO' ? 'neg' : ''}">${c.tipo === 'EGRESO' ? '-' : ''}${ar(c.importe)}</td></tr>`).join('')}
<tr class="tot"><td>Efectivo neto del período</td><td class="r">${ar(r.efectivo_neto)}</td></tr></table>
<h3>Día por día</h3><table><tr><th>Día</th>${r.cols.map(m => `<th class="r">${e(MT[m] || m)}</th>`).join('')}<th class="r">Total cobrado</th><th class="r">Ingresos ef.</th><th class="r">Egresos ef.</th></tr>
${r.dias.length ? r.dias.map(d => `<tr><td>${dmy(d.dia)}</td>${d.medios.map(v => `<td class="r">${v ? ar(v) : '-'}</td>`).join('')}<td class="r"><b>${ar(d.total)}</b></td><td class="r">${d.ingresos ? ar(d.ingresos) : '-'}</td><td class="r">${d.egresos ? '-' + ar(d.egresos) : '-'}</td></tr>`).join('') : '<tr><td colspan="9" class="muted">Sin movimientos</td></tr>'}
<tr class="tot"><td>Total</td>${r.tot_cols.map(v => `<td class="r">${ar(v)}</td>`).join('')}<td class="r">${ar(r.tot_dias)}</td><td class="r">${ar(r.ingresos)}</td><td class="r">-${ar(r.egresos)}</td></tr></table>
${r.cierres.length ? `<h3>Cierres de caja</h3><table><tr><th>N°</th><th>Apertura</th><th>Cierre</th><th>Cerró</th><th class="r">Fondo</th><th class="r">Esperado</th><th class="r">Contado</th><th class="r">Diferencia</th></tr>
${r.cierres.map(c => `<tr><td>${c.id}</td><td>${dmy(c.apertura)}</td><td>${dmy(c.cierre)}</td><td>${e(c.operador_cierre)}</td><td class="r">${ar(c.fondo_inicial)}</td><td class="r">${ar(c.efectivo_esperado)}</td><td class="r">${ar(c.efectivo_contado)}</td><td class="r ${(c.diferencia || 0) < 0 ? 'neg' : ''}">${ar(c.diferencia)}</td></tr>`).join('')}
<tr class="tot"><td colspan="7">Suma de diferencias (faltante / sobrante)</td><td class="r ${r.dif_total < 0 ? 'neg' : ''}">${ar(r.dif_total)}</td></tr></table>` : ''}
${det ? `<h3>Detalle de cobros (${r.cobros.length})</h3><table><tr><th>N°</th><th>Fecha</th><th>Alumno</th><th>Concepto</th><th>Medio</th><th>Atendió</th><th class="r">Importe</th></tr>
${r.cobros.length ? r.cobros.map(fila).join('') : '<tr><td colspan="7" class="muted">Sin cobros</td></tr>'}
<tr class="tot"><td colspan="6">Total de los cobros${r.cta_cte ? ` (incluye $ ${ar(r.cta_cte)} que quedaron a cuenta corriente)` : ''}</td><td class="r">${ar(r.cobros.reduce((s, c) => s + c.total, 0))}</td></tr></table>
${r.ventas.length ? `<h3>Detalle de ventas (${r.ventas.length})</h3><table><tr><th>N°</th><th>Fecha</th><th>Productos</th><th>Cliente</th><th>Medio</th><th class="r">Importe</th></tr>${r.ventas.map(v => `<tr><td>${v.id}</td><td>${dmy(v.fecha)}</td><td>${e(v.items || '')}</td><td>${e(v.alumno || '')}</td><td>${e(MT[v.medio] || v.medio)}</td><td class="r">${ar(v.total)}</td></tr>`).join('')}</table>` : ''}
${r.movimientos.length ? `<h3>Ingresos y egresos de efectivo</h3><table><tr><th>Fecha</th><th>Movimiento</th><th>Usuario</th><th class="r">Importe</th></tr>${r.movimientos.map(m => `<tr><td>${dmy(m.fecha)}</td><td>${m.tipo === 'INGRESO' ? 'Ingreso' : 'Egreso'}: ${e(m.concepto)}</td><td>${e(m.operador)}</td><td class="r ${m.tipo === 'EGRESO' ? 'neg' : ''}">${m.tipo === 'EGRESO' ? '-' : ''}${ar(m.importe)}</td></tr>`).join('')}</table>` : ''}
${r.eliminados.length ? `<h3>Cobros eliminados en estas fechas (no se suman)</h3><table><tr><th>N°</th><th>Cobrado</th><th>Eliminado</th><th>Alumno</th><th>Concepto</th><th>Eliminó</th><th>Motivo</th><th class="r">Importe</th></tr>${r.eliminados.map(c => `<tr><td>${c.id}</td><td>${dmy(c.fecha)}</td><td>${dmy(c.eliminado_fecha)}</td><td>${e(c.alumno)}</td><td>${e(c.concepto)}</td><td>${e(c.eliminado_por)}</td><td>${e(c.eliminado_motivo)}</td><td class="r">${ar(c.total)}</td></tr>`).join('')}</table>` : ''}` : ''}
<p class="muted">Incluye todos los cobros vigentes con fecha en el período, aunque se hayan hecho con la caja cerrada. Los cobros eliminados no se suman.</p>
<br><p>Firma: ______________________</p>${pie()}</body></html>`;
  }

  /* ---------------- términos y privacidad (versión NUBE). NOTA: los tiene que revisar un abogado antes de vender. */
  function textosLegales() {
    const T = [
      ['Licencia, no venta', 'El Cliente recibe una licencia de uso del programa, no exclusiva e intransferible, para el gimnasio indicado (el código del gimnasio figura en la licencia). El programa sigue siendo del Proveedor (RoFac).'],
      ['Prueba gratis', 'El programa se puede usar gratis 30 días para conocerlo. Terminada la prueba sin licencia, queda en modo sólo lectura: se pueden ver los datos y hacer copias, pero no cargar nada nuevo.'],
      ['Duración y renovación', 'La licencia dura el plazo acordado al comprarla, o es permanente si así se acordó. Al vencer sin renovarse, el programa pasa a sólo lectura. Los datos no se borran por falta de pago y siempre se pueden descargar.'],
      ['Precio', 'El precio es el acordado al comprar. No hay cargos ocultos ni cobros automáticos: el Proveedor no cobra nada desde el programa.'],
      ['Devoluciones', 'La prueba gratis sirve para evaluar el programa antes de pagar. Si después de activada la licencia aparece una falla grave que el Proveedor no resuelve en 15 días, el Cliente puede pedir la devolución proporcional del tiempo no usado. Esto no quita los derechos que la ley le dé al Cliente.'],
      ['Soporte y actualizaciones', 'Mientras la licencia esté vigente, el Proveedor da soporte por WhatsApp y entrega sin costo las actualizaciones que corrigen errores. Las funciones nuevas a pedido se presupuestan aparte.'],
      ['Dónde quedan los datos', 'Lo que se carga queda guardado en la nube del gimnasio (servicio Firebase de Google) y una copia en cada equipo desde el que se usa el programa. Los datos son del Cliente. El Proveedor no los usa ni los comparte; sólo puede mirarlos si el Cliente se lo pide para darle soporte.'],
      ['Servicio en internet', 'El programa necesita internet para guardar. Sin conexión se puede mirar lo último que bajó cada equipo. La nube es un servicio de un tercero (Google), que puede tener cortes o cambios ajenos al Proveedor; en ese caso el Proveedor hará lo razonable para restablecer el funcionamiento.'],
      ['Copias de seguridad', 'Aunque los datos estén en la nube, conviene que el Cliente descargue cada tanto una copia desde Configuración y la guarde en un lugar seguro. El Proveedor no responde por datos borrados o cambiados por los usuarios del Cliente, ni por pérdidas causadas por el servicio de terceros.'],
      ['Usuarios y contraseñas', 'Cada persona que usa el programa debe tener su propio usuario. El Cliente es responsable de cuidar las contraseñas y de desactivar los usuarios de quienes dejan de trabajar en el gimnasio.'],
      ['Responsabilidad', 'El programa se entrega tal como está y el Proveedor corrige los errores que se le informen. Los informes y cálculos son una ayuda para el negocio y no reemplazan al contador ni las obligaciones ante ARCA u otros organismos. La responsabilidad del Proveedor no supera lo pagado por la licencia en los últimos 12 meses. No responde por ganancias perdidas, multas ni errores de carga.'],
      ['Datos de otras personas', 'El Cliente es el responsable de los datos de sus alumnos que cargue en el programa (Ley 25.326 de Protección de Datos Personales). Le corresponde informarles, pedir su consentimiento cuando haga falta (incluido el de padres o tutores en el caso de menores) y borrar los datos de una persona cuando lo pida. El programa tiene un botón para borrarla definitivamente.'],
      ['Cuentas corrientes', 'Los saldos de cuenta corriente se calculan con lo que se carga en el programa. Son una ayuda para el control y no son por sí solos un documento que pruebe una deuda. El Cliente es el único responsable de decidir a quién le da crédito y de cobrar.'],
      ['Uso permitido', 'No se puede copiar, revender, prestar ni modificar el programa, ni intentar saltear la licencia o la prueba.'],
      ['Cambios', 'El Proveedor puede actualizar estos términos. La versión nueva se muestra en el programa y rige desde que el Cliente la acepta.'],
      ['Ley aplicable', 'Se aplica la ley argentina. Ante cualquier diferencia, las partes intentan primero resolverla de buena fe; si no, intervienen los tribunales ordinarios de la Provincia del Chaco.'],
    ];
    return {
      version: (S() && S().LEGAL_VERSION) || '', encabezado: 'Al usar el programa, el gimnasio que lo usa ("el Cliente") acepta estos términos con RoFac ("el Proveedor").',
      terminos: T.map(([titulo, texto], i) => ({ n: i + 1, titulo, texto })),
      privacidad: [
        'Los datos que se cargan son del gimnasio. RoFac no los vende ni los usa para otra cosa.',
        'Qué se guarda: lo que el gimnasio carga (por ejemplo nombre, DNI, teléfono, domicilio, apto médico, foto, cuotas, asistencias y pagos). El programa no pide más datos de los necesarios.',
        'Dónde: en la nube del gimnasio (Firebase, de Google) y una copia en cada equipo desde el que se entra con usuario y contraseña. No hay publicidad ni cookies de seguimiento.',
        'Quién lo ve: sólo los usuarios que el gimnasio crea, cada uno con los permisos que le da el administrador.',
        'Cuándo sale información: sólo cuando el usuario lo elige, por ejemplo al mandar un mensaje por WhatsApp, imprimir o descargar una copia.',
        'Responsable de los datos: el gimnasio. Las personas cargadas pueden pedirle ver, corregir o borrar sus datos, y el gimnasio lo hace desde el programa (Modificar, o Borrar definitivamente).',
        'Menores: para guardar datos o fotos de menores de edad conviene tener la autorización del padre, madre o tutor. Es decisión y responsabilidad del gimnasio.',
      ],
    };
  }
  function paginaTerminos() {
    const t = textosLegales(), v = (t.version || '').slice(0, 10);
    return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Términos y privacidad</title>
<style>body{font-family:'Segoe UI',Arial,sans-serif;max-width:780px;margin:auto;padding:24px 18px;line-height:1.55;color:#222;background:#fff}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:26px 0 8px}
p,li{font-size:14.5px}.m{color:#777;font-size:13px}ol{padding-left:22px}li{margin-bottom:8px}@media print{.np{display:none}}</style></head><body>
<h1>Términos de licencia y uso</h1><div class="m">Versión ${v.slice(8)}/${v.slice(5, 7)}/${v.slice(0, 4)}</div><p>${e(t.encabezado)}</p>
<ol>${t.terminos.map(x => `<li><b>${e(x.titulo)}.</b> ${e(x.texto)}</li>`).join('')}</ol><h2>Aviso de privacidad</h2><ul>${t.privacidad.map(x => `<li>${e(x)}</li>`).join('')}</ul>
<p class="m">Sistema de gestión ${e(marca())}</p><p class="np" style="text-align:center;margin-top:24px"><button onclick="window.print()">Imprimir</button></p></body></html>`;
  }

  /* ---------------- render(url) */
  function render(url) {
    const u = new URL(url, 'http://x'), p = u.pathname, a = Object.fromEntries(u.searchParams.entries());
    if (p === '/terminos') return paginaTerminos();
    const s = S(), cfg = s.getConfig();
    let m;
    if ((m = /^\/comprobante\/(\d+)$/.exec(p))) {
      permiso('cobrar');
      const c = s.q1('SELECT c.*, a.nombre, a.documento, a.vencimiento AS venc_actual, a.saldo FROM cobros c JOIN alumnos a ON a.id = c.alumno_id WHERE c.id = ?', [+m[1]]);
      if (!c) return nada('No existe ese comprobante');
      s.chequearAlumno(c.alumno_id);
      return comprobante(c, cfg, 'COMPROBANTE DE PAGO', null, s.q('SELECT medio, monto FROM cobro_pagos WHERE cobro_id = ? ORDER BY id', [+m[1]]));
    }
    if ((m = /^\/comprobante-venta\/(\d+)$/.exec(p))) {
      permiso('ventas');
      const v = s.q1('SELECT v.*, a.nombre, a.documento FROM ventas v LEFT JOIN alumnos a ON a.id = v.alumno_id WHERE v.id = ?', [+m[1]]);
      if (!v) return nada('No existe esa venta');
      return comprobante(v, cfg, 'COMPROBANTE DE VENTA', s.q('SELECT * FROM venta_items WHERE venta_id = ?', [+m[1]]), null);
    }
    if ((m = /^\/liquidacion\/(\d+)$/.exec(p))) {
      permiso('liquidacion');
      const l = s.q1('SELECT l.*, p.nombre, p.documento FROM liquidaciones l JOIN profesores p ON p.id = l.profesor_id WHERE l.id = ?', [+m[1]]);
      return l ? liquidacion(l, cfg) : nada('No existe esa liquidación');
    }
    if ((m = /^\/rutina\/(\d+)$/.exec(p))) {
      permiso('rutinas');
      const r = s.q1('SELECT * FROM rutinas WHERE id = ?', [+m[1]]); if (!r) return nada('No existe esa rutina');
      const al = a.alumno ? s.q1('SELECT nombre FROM alumnos WHERE id = ?', [+a.alumno]) : null;
      return rutina(r, s.q('SELECT * FROM rutina_ejercicios WHERE rutina_id = ? ORDER BY dia, orden, id', [+m[1]]), cfg, al);
    }
    if ((m = /^\/caja\/(\d+)\/informe$/.exec(p))) {
      permiso('caja');
      const t = s.q1('SELECT * FROM turnos_caja WHERE id = ?', [+m[1]]); if (!t) return nada('No existe esa caja');
      return cajaInforme(t, t.resumen ? JSON.parse(t.resumen) : s.cajaResumen(t), cfg);
    }
    if (p === '/caja/periodo') {
      permiso('caja');
      let desde = (a.desde || s.hoy().slice(0, 8) + '01').slice(0, 10), hasta = (a.hasta || s.hoy()).slice(0, 10);
      if (hasta < desde) [desde, hasta] = [hasta, desde];
      const r = s.cajaPeriodo(desde, hasta);
      return cajaPeriodo(r, cfg, (a.det || '1') !== '0', s.MODULO_VENTAS() || r.ventas.length > 0);
    }
    return nada('No se encontró: ' + p);
  }

  window.PLANTILLAS = { render, textosLegales, paginaTerminos };
})();
