/* Informes (app.py → inf_*): mismas consultas que el programa de PC */
(function () {
  'use strict';
  const S = window.SERVIDOR;
  const { q, val, r2, hoy, hoyN, iso, aFecha, int, fp, fpc, MEDIO_TXT, SQL_ALU, filtroAlumnos, getConfig, estadoAlumno, err } = S;
  const col = (k, t, tipo = 'txt') => ({ k, t, tipo });
  const suma = (filas, k) => filas.reduce((s, f) => s + (Number(f[k]) || 0), 0);

  function infCobros(desde, h2, a) {
    let sql = "SELECT c.id, c.fecha, c.alumno_id, al.nombre AS alumno, c.concepto, c.periodo_hasta, CASE WHEN c.medio = 'MIXTO' THEN c.medios ELSE c.medio END AS medio, c.descuento, c.total, c.operador FROM cobros c JOIN alumnos al ON al.id = c.alumno_id WHERE c.estado = 'ACTIVO' AND c.fecha >= ? AND c.fecha <= ?" + fp('al');
    const p = [desde, h2];
    if (a.medio) { sql += ' AND c.id IN (SELECT cobro_id FROM cobro_pagos WHERE medio = ?)'; p.push(a.medio); }
    const filas = q(sql + ' ORDER BY c.fecha DESC', p);
    const porm = {}, ids = filas.map(f => f.id);
    for (let i = 0; i < ids.length; i += 900) {
      const lote = ids.slice(i, i + 900);
      q(`SELECT medio, SUM(monto) AS m FROM cobro_pagos WHERE cobro_id IN (${lote.map(() => '?').join(',')}) GROUP BY medio`, lote)
        .forEach(r => { if (!a.medio || r.medio === a.medio) porm[r.medio] = (porm[r.medio] || 0) + r.m; });
    }
    return { titulo: 'Listado de cobros', columnas: [col('id', 'N°'), col('fecha', 'Fecha', 'fh'), col('alumno_id', 'Socio'), col('alumno', 'Alumno'), col('concepto', 'Concepto'),
      col('periodo_hasta', 'Vence', 'f'), col('medio', 'Medio', 'medio'), col('descuento', 'Desc.', '$'), col('total', 'Total', '$'), col('operador', 'Operador')],
    filas, totales: { total: r2(suma(filas, 'total')), descuento: r2(suma(filas, 'descuento')) },
    resumen: Object.entries(porm).sort((x, y) => y[1] - x[1]).map(([k, v]) => ({ t: MEDIO_TXT[k] || k, v: r2(v) })), accion: 'comprobante' };
  }
  function infCobrosAlumno(desde, h2) {
    const filas = q("SELECT al.id, al.nombre, COUNT(c.id) AS cantidad, COALESCE(SUM(c.total),0) AS total, MAX(c.fecha) AS ultimo, al.vencimiento, al.saldo FROM cobros c JOIN alumnos al ON al.id = c.alumno_id WHERE c.estado = 'ACTIVO' AND c.fecha >= ? AND c.fecha <= ? " + fp('al') + ' GROUP BY al.id ORDER BY total DESC', [desde, h2]);
    return { titulo: 'Cobros por alumno', columnas: [col('id', 'Socio'), col('nombre', 'Alumno'), col('cantidad', 'Pagos', 'n'), col('total', 'Total', '$'), col('ultimo', 'Último pago', 'fh'),
      col('vencimiento', 'Vence', 'f'), col('saldo', 'Deuda', '$')], filas, totales: { total: r2(suma(filas, 'total')), cantidad: suma(filas, 'cantidad') } };
  }
  function infCobrosEliminados(desde, h2) {
    const filas = q("SELECT c.id, c.fecha, al.nombre AS alumno, c.concepto, CASE WHEN c.medio = 'MIXTO' THEN c.medios ELSE c.medio END AS medio, c.total, c.operador, c.eliminado_fecha, c.eliminado_por, c.eliminado_motivo FROM cobros c JOIN alumnos al ON al.id = c.alumno_id WHERE c.estado = 'ELIMINADO' AND c.eliminado_fecha >= ? AND c.eliminado_fecha <= ?" + fp('al') + ' ORDER BY c.eliminado_fecha DESC', [desde, h2]);
    return { titulo: 'Cobros eliminados', columnas: [col('id', 'N°'), col('fecha', 'Cobrado', 'fh'), col('alumno', 'Alumno'), col('concepto', 'Concepto'), col('medio', 'Medio', 'medio'),
      col('total', 'Total', '$'), col('operador', 'Cobró'), col('eliminado_fecha', 'Eliminado', 'fh'), col('eliminado_por', 'Eliminó'), col('eliminado_motivo', 'Motivo')],
    filas, totales: { total: r2(suma(filas, 'total')) } };
  }
  function infCobrosAbono(desde, h2) {
    const filas = q("SELECT COALESCE(ab.nombre, c.concepto) AS abono, COUNT(*) AS cantidad, COALESCE(SUM(c.total),0) AS total, COALESCE(SUM(c.descuento),0) AS descuentos FROM cobros c LEFT JOIN abonos ab ON ab.id = c.abono_id WHERE c.estado = 'ACTIVO' AND c.tipo = 'CUOTA' AND c.fecha >= ? AND c.fecha <= ?" + fpc() + ' GROUP BY abono ORDER BY total DESC', [desde, h2]);
    const tot = suma(filas, 'total') || 1; filas.forEach(f => { f.pct = r2(f.total * 100 / tot); });
    return { titulo: 'Cobros por abono', columnas: [col('abono', 'Abono'), col('cantidad', 'Cobros', 'n'), col('descuentos', 'Descuentos', '$'), col('total', 'Total', '$'), col('pct', '% del total', 'pct')],
      filas, totales: { total: r2(suma(filas, 'total')), cantidad: suma(filas, 'cantidad') }, barra: 'total' };
  }
  function infCobrosProfesor(desde, h2) {
    const filas = q("SELECT COALESCE(p.nombre, '(sin profesor)') AS profesor, COUNT(*) AS cantidad, COALESCE(SUM(c.total),0) AS total FROM cobros c LEFT JOIN profesores p ON p.id = c.profesor_id WHERE c.estado = 'ACTIVO' AND c.tipo = 'CUOTA' AND c.fecha >= ? AND c.fecha <= ? GROUP BY profesor ORDER BY total DESC", [desde, h2]);
    return { titulo: 'Cobros por profesor', columnas: [col('profesor', 'Profesor'), col('cantidad', 'Cobros', 'n'), col('total', 'Total', '$')], filas,
      totales: { total: r2(suma(filas, 'total')), cantidad: suma(filas, 'cantidad') }, barra: 'total' };
  }
  function infAlumnosProfesor() {
    const h = hoy();
    const filas = q("SELECT COALESCE(p.nombre, '(sin profesor)') AS profesor, COUNT(*) AS alumnos, SUM(CASE WHEN a.vencimiento >= ? THEN 1 ELSE 0 END) AS vigentes, SUM(CASE WHEN a.vencimiento != '' AND a.vencimiento < ? THEN 1 ELSE 0 END) AS vencidos FROM alumnos a LEFT JOIN profesores p ON p.id = a.profesor_id WHERE a.activo = 1" + fp() + ' GROUP BY profesor ORDER BY alumnos DESC', [h, h]);
    return { titulo: 'Alumnos por profesor (actual)', columnas: [col('profesor', 'Profesor'), col('alumnos', 'Alumnos', 'n'), col('vigentes', 'Al día', 'n'), col('vencidos', 'Vencidos', 'n')],
      filas, totales: { alumnos: suma(filas, 'alumnos'), vigentes: suma(filas, 'vigentes'), vencidos: suma(filas, 'vencidos') }, barra: 'alumnos', sin_fechas: true };
  }
  function infCuentaCorriente() {
    const filas = q("SELECT a.id, a.nombre, a.telefono, a.saldo, (SELECT MAX(fecha) FROM cobros WHERE alumno_id = a.id AND tipo = 'DEUDA' AND estado = 'ACTIVO') AS ultimo_pago FROM alumnos a WHERE a.saldo > 0.009" + fp() + ' ORDER BY a.saldo DESC');
    return { titulo: 'Cuenta corriente: alumnos con deuda', columnas: [col('id', 'Socio'), col('nombre', 'Alumno'), col('telefono', 'Teléfono'), col('ultimo_pago', 'Último pago', 'fh'), col('saldo', 'Debe', '$')],
      filas, totales: { saldo: r2(suma(filas, 'saldo')) }, sin_fechas: true, accion: 'deuda' };
  }
  function infCompraVenta(desde, h2) {
    const p = [desde, h2, desde, h2, desde, h2, desde, h2];
    const filas = q("SELECT p.descripcion, COALESCE((SELECT SUM(i.cantidad) FROM venta_items i JOIN ventas v ON v.id = i.venta_id WHERE i.producto_id = p.id AND v.estado = 'EMITIDA' AND v.fecha >= ? AND v.fecha <= ?),0) AS vendidos, COALESCE((SELECT SUM(i.total) FROM venta_items i JOIN ventas v ON v.id = i.venta_id WHERE i.producto_id = p.id AND v.estado = 'EMITIDA' AND v.fecha >= ? AND v.fecha <= ?),0) AS ventas, COALESCE((SELECT SUM(i.cantidad) FROM compra_items i JOIN compras c ON c.id = i.compra_id WHERE i.producto_id = p.id AND c.fecha >= ? AND c.fecha <= ?),0) AS comprados, COALESCE((SELECT SUM(i.cantidad * i.costo) FROM compra_items i JOIN compras c ON c.id = i.compra_id WHERE i.producto_id = p.id AND c.fecha >= ? AND c.fecha <= ?),0) AS compras, p.costo, p.stock FROM productos p WHERE p.activo = 1 ORDER BY ventas DESC", p);
    filas.forEach(f => { f.ganancia = r2(f.ventas - f.vendidos * f.costo); });
    return { titulo: 'Informe compra / venta', columnas: [col('descripcion', 'Producto'), col('vendidos', 'Vendidos', 'n'), col('ventas', 'Ventas', '$'), col('ganancia', 'Ganancia est.', '$'),
      col('comprados', 'Comprados', 'n'), col('compras', 'Compras', '$'), col('stock', 'Stock', 'n')], filas,
    totales: Object.fromEntries(['ventas', 'ganancia', 'compras'].map(k => [k, r2(suma(filas, k))])) };
  }
  function infIngresos(desde, h2) {
    const meses = {};
    const add = (sql, clave) => q(sql, [desde, h2]).forEach(r => { meses[r.mes] = meses[r.mes] || { mes: r.mes, cuotas: 0, deudas: 0, ventas: 0, ingresos_caja: 0, egresos: 0 }; meses[r.mes][clave] = r2(r.m); });
    add("SELECT substr(fecha,1,7) AS mes, SUM(cobrado) AS m FROM cobros WHERE estado = 'ACTIVO' AND tipo = 'CUOTA' AND fecha >= ? AND fecha <= ? GROUP BY mes", 'cuotas');
    add("SELECT substr(fecha,1,7) AS mes, SUM(total) AS m FROM cobros WHERE estado = 'ACTIVO' AND tipo = 'DEUDA' AND fecha >= ? AND fecha <= ? GROUP BY mes", 'deudas');
    add("SELECT substr(fecha,1,7) AS mes, SUM(total) AS m FROM ventas WHERE estado = 'EMITIDA' AND medio != 'CTA_CTE' AND fecha >= ? AND fecha <= ? GROUP BY mes", 'ventas');
    add("SELECT substr(fecha,1,7) AS mes, SUM(importe) AS m FROM caja_movimientos WHERE tipo = 'INGRESO' AND fecha >= ? AND fecha <= ? GROUP BY mes", 'ingresos_caja');
    add("SELECT substr(fecha,1,7) AS mes, SUM(importe) AS m FROM caja_movimientos WHERE tipo = 'EGRESO' AND concepto NOT LIKE 'Retiro%' AND fecha >= ? AND fecha <= ? GROUP BY mes", 'egresos');
    const filas = Object.values(meses).sort((a, b) => a.mes < b.mes ? -1 : 1);
    filas.forEach(f => { f.total = r2(f.cuotas + f.deudas + f.ventas + f.ingresos_caja); f.resultado = r2(f.total - f.egresos); });
    return { titulo: 'Ingresos por mes', columnas: [col('mes', 'Mes', 'mes'), col('cuotas', 'Cuotas', '$'), col('deudas', 'Cobro deudas', '$'), col('ventas', 'Ventas', '$'),
      col('ingresos_caja', 'Otros ingresos', '$'), col('total', 'Total ingresos', '$'), col('egresos', 'Egresos (caja)', '$'), col('resultado', 'Resultado', '$')], filas,
    totales: Object.fromEntries(['cuotas', 'deudas', 'ventas', 'ingresos_caja', 'total', 'egresos', 'resultado'].map(k => [k, r2(suma(filas, k))])), barra: 'total',
    nota: 'No incluye lo vendido a cuenta corriente hasta que se cobra. Los retiros de efectivo no se cuentan como gasto.' };
  }
  function infSeguimiento(desde, h2, a) {
    const dias = int(a.dias || getConfig().dias_ausencia || 10) || 10, lim = iso(hoyN() - dias);
    const filas = q("SELECT * FROM (SELECT a.id, a.nombre, a.telefono, a.vencimiento, ab.nombre AS abono, (SELECT MAX(fecha) FROM asistencias s WHERE s.alumno_id = a.id AND s.resultado = 'OK') AS ultima, (SELECT COUNT(*) FROM asistencias s WHERE s.alumno_id = a.id AND s.resultado = 'OK' AND s.fecha >= ? AND s.fecha <= ?) AS en_periodo, a.fecha_alta FROM alumnos a LEFT JOIN abonos ab ON ab.id = a.abono_id WHERE a.activo = 1 AND a.vencimiento >= ?" + fp() + ") x WHERE COALESCE(x.ultima, x.fecha_alta, '') < ? ORDER BY x.ultima", [desde, h2, hoy(), lim]);
    filas.forEach(f => { const d0 = aFecha(f.ultima || f.fecha_alta); f.dias = d0 !== null ? hoyN() - d0 : null; });
    return { titulo: `Seguimiento: alumnos al día que no vienen hace ${dias} días o más`, columnas: [col('id', 'Socio'), col('nombre', 'Alumno'), col('telefono', 'Teléfono'), col('abono', 'Abono'),
      col('vencimiento', 'Vence', 'f'), col('ultima', 'Última asistencia', 'fh'), col('dias', 'Días sin venir', 'n'), col('en_periodo', 'Asist. en período', 'n')], filas, totales: {}, param_dias: dias, accion: 'whatsapp' };
  }
  function infAsistencias(desde, h2) {
    const filas = q("SELECT a.id, a.nombre, COUNT(*) AS asistencias, MAX(s.fecha) AS ultima FROM asistencias s JOIN alumnos a ON a.id = s.alumno_id WHERE s.resultado = 'OK' AND s.fecha >= ? AND s.fecha <= ?" + fp() + ' GROUP BY a.id ORDER BY asistencias DESC', [desde, h2]);
    return { titulo: 'Ranking de asistencias', columnas: [col('id', 'Socio'), col('nombre', 'Alumno'), col('asistencias', 'Asistencias', 'n'), col('ultima', 'Última', 'fh')], filas,
      totales: { asistencias: suma(filas, 'asistencias') }, barra: 'asistencias' };
  }
  function infMapaCalor(desde, h2) {
    const m = {};
    q("SELECT CAST(strftime('%w', fecha) AS INTEGER) AS d, CAST(substr(fecha,12,2) AS INTEGER) AS h, COUNT(*) AS n FROM asistencias s JOIN alumnos a ON a.id = s.alumno_id WHERE resultado = 'OK' AND fecha >= ? AND fecha <= ?" + fp() + ' GROUP BY d, h', [desde, h2])
      .forEach(r => { m[`${(r.d + 6) % 7}-${r.h}`] = r.n; });
    return { titulo: 'Mapa de calor de asistencias (día y hora)', mapa: m, filas: [], columnas: [] };
  }
  function infAptoMedico() {
    const filas = q("SELECT id, nombre, telefono, apto_medico_vto, vencimiento FROM alumnos WHERE activo = 1 AND (apto_medico_vto = '' OR apto_medico_vto < ?) AND vencimiento >= ?" + fp('alumnos') + ' ORDER BY apto_medico_vto', [hoy(), hoy()]);
    return { titulo: 'Alumnos al día sin apto médico vigente', columnas: [col('id', 'Socio'), col('nombre', 'Alumno'), col('telefono', 'Teléfono'), col('apto_medico_vto', 'Apto vence', 'f'), col('vencimiento', 'Cuota vence', 'f')],
      filas, totales: {}, sin_fechas: true };
  }
  function infAltas(desde, h2) {
    const filas = q('SELECT a.id, a.nombre, a.documento, a.telefono, a.fecha_alta, ab.nombre AS abono FROM alumnos a LEFT JOIN abonos ab ON ab.id = a.abono_id WHERE a.fecha_alta >= ? AND a.fecha_alta <= ?' + fp() + ' ORDER BY a.fecha_alta DESC', [desde, h2]);
    return { titulo: 'Altas de alumnos (nuevos socios)', columnas: [col('id', 'Socio'), col('nombre', 'Alumno'), col('documento', 'Documento'), col('telefono', 'Teléfono'), col('abono', 'Abono'), col('fecha_alta', 'Alta', 'f')],
      filas, totales: { nombre: `${filas.length} alumnos` } };
  }
  function infPersonalizado(desde, h2, a) {
    const [where, p] = filtroAlumnos(a);
    const filas = q(SQL_ALU + where + ' ORDER BY a.nombre', p), cfg = getConfig();
    filas.forEach(f => { f.estado = estadoAlumno(f, cfg); });
    const disponibles = [col('id', 'Socio'), col('nombre', 'Nombre'), col('documento', 'Documento'), col('telefono', 'Teléfono'), col('email', 'Email'), col('fecha_nac', 'Nacimiento', 'f'),
      col('domicilio', 'Domicilio'), col('abono', 'Abono'), col('profesor', 'Profesor'), col('vencimiento', 'Vence', 'f'), col('clases_restantes', 'Clases', 'n'), col('saldo', 'Deuda', '$'),
      col('puntos', 'Puntos', 'n'), col('estado', 'Estado'), col('fecha_alta', 'Alta', 'f'), col('apto_medico_vto', 'Apto médico', 'f'), col('observaciones', 'Observaciones')];
    const elegidas = (a.cols || 'id,nombre,documento,telefono,abono,vencimiento,estado').split(',');
    return { titulo: `Informe personalizado de alumnos (${filas.length})`, columnas: disponibles.filter(c => elegidas.includes(c.k)), disponibles, filas, totales: {}, sin_fechas: true, personalizado: true };
  }
  function infAsistenciasDia(desde, h2, a) {
    const f = a.fecha || hoy();
    return { titulo: 'Asistencias del día', columnas: [], filas: q('SELECT s.*, al.nombre FROM asistencias s JOIN alumnos al ON al.id = s.alumno_id WHERE s.fecha >= ? AND s.fecha <= ?' + fp('al') + ' ORDER BY s.id DESC', [f, f + ' 23:59:59']), totales: {} };
  }
  const INF_PERMISO = { asistencias_dia: 'asistencias', personalizado: 'informes_alumnos', alumnos_profesor: 'informes_alumnos', seguimiento: 'informes_alumnos', asistencias: 'informes_alumnos',
    mapa_calor: 'informes_alumnos', altas: 'informes_alumnos', apto_medico: 'informes_alumnos' };
  const INF_GENERALES = new Set(['ingresos', 'compra_venta', 'cobros_profesor']);
  const INFORMES = { asistencias_dia: infAsistenciasDia, cobros: infCobros, cobros_alumno: infCobrosAlumno, cobros_eliminados: infCobrosEliminados, cobros_abono: infCobrosAbono,
    cobros_profesor: infCobrosProfesor, alumnos_profesor: infAlumnosProfesor, cuenta_corriente: infCuentaCorriente, compra_venta: infCompraVenta, ingresos: infIngresos,
    seguimiento: infSeguimiento, asistencias: infAsistencias, mapa_calor: infMapaCalor, apto_medico: infAptoMedico, altas: infAltas, personalizado: infPersonalizado };

  S.R('GET', '/api/informes/<nombre>', 'informe', ({ params, args }) => {
    const f = INFORMES[params.nombre]; if (!f) err('No existe', 404);
    const perm = INF_PERMISO[params.nombre] || 'informes_dinero';
    if (S.PROF() !== null && INF_GENERALES.has(params.nombre)) return { error: 'Este informe es del gimnasio completo: sólo lo ve el administrador', __status: 403 };
    if (params.nombre === 'compra_venta' && !S.MODULO_VENTAS()) return { error: 'El módulo Compra/Venta no está habilitado', __status: 403 };
    if (!S.puede(perm)) return { error: 'No tenés permiso para ver este informe', __status: 403 };
    const desde = args.desde || hoy().slice(0, 8) + '01', hasta = args.hasta || hoy();
    return Object.assign(f(desde, hasta + ' 23:59:59', args), { desde, hasta });
  });
})();
