/* RoFac · Gimnasio en la nube — SERVIDOR (dentro del navegador)
   Es la traducción a JavaScript de app.py, logic.py y caja.py del programa de PC: mismas direcciones (/api/…),
   mismas consultas SQL y mismas reglas. Las pantallas (static/*.js) no saben que no hay un servidor: piden /api/… como siempre. */
(function () {
  'use strict';
  const N = () => window.NUBE;
  const q = (s, p) => N().q(s, p), q1 = (s, p) => N().q1(s, p), val = (s, p) => N().val(s, p), run = (s, p) => N().run(s, p);

  class ErrorNegocio extends Error { constructor(m, status) { super(m); this.status = status || 400; } }
  const err = (m, s) => { throw new ErrorNegocio(m, s); };

  /* ------------------------------------------------------------ fechas (todas "de calendario", sin problemas de horario) */
  const dos = n => String(n).padStart(2, '0');
  const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; };
  const ahora = () => { const d = new Date(); return `${hoy()} ${dos(d.getHours())}:${dos(d.getMinutes())}:${dos(d.getSeconds())}`; };
  function aFecha(s) {          // 'YYYY-MM-DD…' -> número de día (UTC) o null
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); if (!m) return null;
    const t = Date.UTC(+m[1], +m[2] - 1, +m[3]); const d = new Date(t);
    if (d.getUTCFullYear() !== +m[1] || d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) return null;
    return t / 86400000;
  }
  const iso = n => { const d = new Date(n * 86400000); return `${d.getUTCFullYear()}-${dos(d.getUTCMonth() + 1)}-${dos(d.getUTCDate())}`; };
  const hoyN = () => aFecha(hoy());
  const sumarDias = (n, k) => n + k;
  function sumarMeses(n, k) {
    const d = new Date(n * 86400000); let y = d.getUTCFullYear(), m = d.getUTCMonth() + k;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    const ult = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return Date.UTC(y, m, Math.min(d.getUTCDate(), ult)) / 86400000;
  }
  const dmyBarra = n => { const s = iso(n); return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`; };
  const weekday = n => (new Date(n * 86400000).getUTCDay() + 6) % 7;      // 0 = lunes, como Python

  /* ------------------------------------------------------------ números */
  function numAr(x) {
    if (x === null || x === undefined || x === '') return 0;
    if (typeof x === 'number') return x;
    if (typeof x === 'boolean') return x ? 1 : 0;
    let t = String(x).trim();
    if (t !== '' && !isNaN(Number(t))) return Number(t);
    t = t.replace(/\$/g, '').replace(/ /g, '');
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if ((t.match(/\./g) || []).length > 1) t = t.replace(/\./g, '');
    const n = Number(t);
    if (t === '' || isNaN(n)) err(`Revisá el número: "${x}" no es un importe válido`);
    return n;
  }
  const r2 = x => { const n = numAr(x); return Math.round((n + (n >= 0 ? 1e-9 : -1e-9)) * 100) / 100; };
  const ar = n => Number(n || 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const int = v => { const n = parseInt(v, 10); return isNaN(n) ? 0 : n; };
  const esDigitos = s => /^\d+$/.test(String(s ?? ''));
  const strip = v => typeof v === 'string' ? v.trim() : (v === null || v === undefined ? '' : String(v));

  /* ------------------------------------------------------------ configuración y permisos (db.py) */
  const DEFAULT_CONFIG = {
    nombre_gym: 'MI GIMNASIO', razon_social: '', cuit: '', domicilio: '', telefono: '', renovacion_desde: 'VENCIMIENTO', dias_gracia: '0',
    dias_por_vencer: '5', una_entrada_por_dia: '1', puntos_por_asistencia: '1', puntos_por_cobro: '10', dias_ausencia: '10', caja_obligatoria: '0',
    recargo_vencido: '0',
    msg_vencido: 'Hola {nombre}! Te recordamos que tu cuota de {abono} venció el {vencimiento}. Te esperamos en {gym} 💪',
    msg_por_vencer: 'Hola {nombre}! Tu cuota de {abono} vence el {vencimiento}. Podés renovarla en recepción. {gym}',
    msg_cumple: '¡Feliz cumpleaños {nombre}! 🎉 Todo el equipo de {gym} te desea un gran día.',
    msg_ausente: 'Hola {nombre}! Hace {dias} días que no te vemos por {gym}. ¡Te esperamos para seguir entrenando!',
    prefijo_pais: '549', licencia: '', fe_habilitada: '0', minutos_inactividad: '30', color: 'azul',
  };
  const PERMISOS = [
    ['alumnos_ver', 'Alumnos', 'Ver el listado y la ficha de los alumnos'], ['alumnos_editar', 'Alumnos', 'Cargar alumnos nuevos y modificar sus datos'],
    ['asistencias', 'Alumnos', 'Ver asistencias y registrar ingresos (también Pantalla de Acceso)'],
    ['cobrar', 'Dinero', 'Cobrar cuotas, ver pagos de los alumnos y corregir vencimientos'], ['caja', 'Dinero', 'Caja: apertura, ingresos/egresos y cierre'],
    ['ventas', 'Dinero', 'Compra/Venta: vender productos, stock, compras y proveedores'],
    ['informes_dinero', 'Dinero', 'Informes de dinero: cobros, ingresos, cuenta corriente, compra/venta'], ['liquidacion', 'Dinero', 'Liquidación de profesores'],
    ['informes_alumnos', 'Informes', 'Informes de alumnos: seguimiento, ranking, mapa de calor, altas, apto médico'],
    ['profesores', 'Profesores', 'Ver profesores y fichar entrada/salida'], ['turnos', 'Otros', 'Turnos: agenda, reservas y horarios'],
    ['rutinas', 'Otros', 'Armar y asignar rutinas'], ['avisos', 'Otros', 'Avisos por WhatsApp y avisos en pantalla'], ['puntos', 'Otros', 'Puntos y canje de premios'],
  ];
  const PRESET_RECEPCION = ['alumnos_ver', 'alumnos_editar', 'asistencias', 'cobrar', 'caja', 'ventas', 'profesores', 'turnos', 'rutinas', 'avisos', 'puntos'];
  const PRESET_PROFESOR = ['alumnos_ver', 'alumnos_editar', 'asistencias', 'cobrar', 'informes_alumnos', 'turnos', 'rutinas'];
  const getConfig = () => { const c = {}; q('SELECT clave, valor FROM config').forEach(r => { c[r.clave] = r.valor; }); return c; };
  const MODULO_VENTAS = () => !!(window.CONFIG_NUBE || {}).moduloVentas;
  const PALETAS = ['azul', 'rojo', 'naranja', 'verde', 'violeta', 'negro'];
  const colorActual = () => { const c = (getConfig().color || 'azul'); return PALETAS.includes(c) ? c : 'azul'; };

  /* ------------------------------------------------------------ sesión del que está usando el programa */
  let G = {};
  function cargarG() {
    const yo = N().yo; if (!yo) err('Sesión vencida: volvé a ingresar', 401);
    const u = q1('SELECT * FROM usuarios WHERE uid = ? AND activo = 1', [yo.uid]);
    if (!u) err('Tu usuario fue desactivado', 401);
    const permisos = new Set((u.permisos || '').split(',').filter(Boolean));
    const prof = (u.rol !== 'ADMIN' && u.solo_sus_alumnos) ? (u.profesor_id || -1) : null;
    if (prof !== null) ['caja', 'ventas', 'liquidacion'].forEach(k => permisos.delete(k));
    G = { rol: u.rol, permisos, prof, uid: u.uid, id: u.id, usuario: u.usuario, nombre: u.nombre || u.usuario, fila: u };
  }
  const puede = permiso => (permiso === 'ventas' && !MODULO_VENTAS()) ? false : G.rol === 'ADMIN' || G.permisos.has(permiso);
  const PROF = () => G.prof;
  const operador = () => G.nombre || G.usuario || '';
  function chequearAlumno(aid) {
    if (PROF() === null) return;
    const r = q1('SELECT profesor_id FROM alumnos WHERE id = ?', [aid]);
    if (!r || r.profesor_id !== PROF()) err('Ese alumno no está asignado a vos');
  }
  const soloAdmin = () => { if (G.rol !== 'ADMIN') err('Esta acción sólo la puede hacer un usuario ADMINISTRADOR'); };
  function registrarActividad(usuario, accion, detalle) {
    try { run('INSERT INTO actividad(fecha, usuario, accion, detalle) VALUES (?,?,?,?)', [ahora(), usuario, accion, String(detalle || '').slice(0, 300)]); } catch (e) {}
  }

  /* ------------------------------------------------------------ licencia (licencia.py), con el código del gimnasio */
  const DIAS_PRUEBA = 30, AVISO_VENCE = 7;
  const normNombre = n => (n || '').toUpperCase().normalize('NFC').split('').filter(ch => /[\p{L}\p{N}]/u.test(ch)).join('');
  async function verificar(clave, nombre) {
    const equipo = await N().codigoEquipo();
    const demo = { activa: false, demo: true, equipo };
    clave = (clave || '').split(/\s+/).join('').toUpperCase();
    if (!clave) return Object.assign(demo, { mensaje: 'Licencia de prueba' });
    const partes = clave.split('-'); const pre = partes.shift(), v = partes.shift(), firma = partes.join('-');
    if (!firma || pre !== 'GYM' || !v || v.length !== 8 || !esDigitos(v)) return Object.assign(demo, { mensaje: 'La clave de licencia no es válida' });
    const datos = `${normNombre(nombre)}|${v}|${equipo.replace(/-/g, '').toUpperCase()}`;
    if (!await N().verificarFirma(firma, datos)) return Object.assign(demo, { mensaje: `La clave no corresponde a "${nombre}" en este gimnasio` });
    const vence = `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6)}`;
    if (v !== '99991231' && vence < hoy()) return Object.assign(demo, { vence, mensaje: `Licencia vencida el ${v.slice(6)}/${v.slice(4, 6)}/${v.slice(0, 4)}` });
    return { activa: true, demo: false, equipo, vence: v === '99991231' ? '' : vence, mensaje: 'Licencia activa' + (v === '99991231' ? '' : ` hasta ${v.slice(6)}/${v.slice(4, 6)}/${v.slice(0, 4)}`) };
  }
  function fechasPrueba(cfg) {
    const h = hoy(), creado = (N().horaServidor() || '').slice(0, 10);
    const inicio = [cfg.prueba_inicio, creado, h].filter(Boolean).sort()[0];
    const ultima = [cfg.prueba_ultima].filter(Boolean).concat([h]).sort().pop();
    return { inicio, ultima: ultima > h ? ultima : h, atrasado: h < (cfg.prueba_ultima || h), anotar: cfg.prueba_inicio !== inicio || (cfg.prueba_ultima || '') < h };
  }
  async function estadoLicencia(cfg) {
    const lic = await verificar(cfg.licencia, cfg.nombre_gym);
    if (lic.activa) {
      lic.bloqueado = false;
      if (lic.vence) {
        const dias = aFecha(lic.vence) - hoyN();
        if (dias <= AVISO_VENCE) {
          const v = lic.vence; lic.por_vencer = true; lic.dias_restantes = dias;
          lic.mensaje = `Tu licencia vence ${dias === 0 ? 'HOY' : dias === 1 ? 'mañana' : `en ${dias} días`} (${v.slice(8)}/${v.slice(5, 7)}/${v.slice(0, 4)}). Pedí la renovación para no quedar en sólo lectura.`;
        }
      }
      return lic;
    }
    const f = fechasPrueba(cfg);
    const usados = aFecha(f.ultima) - aFecha(f.inicio), restan = DIAS_PRUEBA - usados;
    lic.dias_restantes = Math.max(restan, 0);
    if (lic.vence) { lic.bloqueado = true; lic.mensaje += '. El sistema quedó en modo sólo lectura.'; }
    else if (f.atrasado) { lic.bloqueado = true; lic.mensaje = 'La fecha de este equipo está atrasada. Corregila para seguir usando el sistema.'; }
    else if (restan <= 0) { lic.bloqueado = true; lic.mensaje = `Terminó el período de prueba de ${DIAS_PRUEBA} días. El sistema está en modo sólo lectura.`; }
    else { lic.bloqueado = false; lic.mensaje = 'Versión de prueba: ' + (restan === 1 ? 'último día' : `quedan ${restan} días`); }
    return lic;
  }
  function anotarPrueba() {        // dentro de cada guardado: recuerda el primer día y el último día visto (para que no se pueda "atrasar el reloj")
    const cfg = getConfig(), f = fechasPrueba(cfg);
    if (f.anotar) {
      run("INSERT OR REPLACE INTO config(clave, valor) VALUES ('prueba_inicio', ?)", [f.inicio]);
      run("INSERT OR REPLACE INTO config(clave, valor) VALUES ('prueba_ultima', ?)", [f.ultima]);
    }
  }

  /* ------------------------------------------------------------ términos (legal.py) */
  const LEGAL_VERSION = '2026-12-08-nube';
  const legalAceptado = cfg => (cfg || {}).legal_version === LEGAL_VERSION;

  /* ============================================================ logic.py */
  const MEDIOS = ['EFECTIVO', 'DEBITO', 'CREDITO', 'TRANSFERENCIA', 'MERCADOPAGO', 'CTA_CTE'];
  const MEDIO_TXT = { EFECTIVO: 'Efectivo', DEBITO: 'Débito', CREDITO: 'Crédito', TRANSFERENCIA: 'Transferencia', MERCADOPAGO: 'Mercado Pago', CTA_CTE: 'Cuenta corriente' };
  const turnoAbierto = () => q1("SELECT * FROM turnos_caja WHERE estado = 'ABIERTA' ORDER BY id DESC LIMIT 1");
  function turnoParaCobrar(cfg, medio) {
    const t = turnoAbierto();
    if (!t && cfg.caja_obligatoria === '1' && medio !== 'CTA_CTE') err('La caja está cerrada. Abrila en Caja antes de cobrar.');
    return t ? t.id : null;
  }
  function sumarPuntos(alumnoId, puntos, motivo, oper = '') {
    puntos = int(puntos); if (!puntos) return;
    run('INSERT INTO puntos_mov(alumno_id, fecha, puntos, motivo, operador) VALUES (?,?,?,?,?)', [alumnoId, ahora(), puntos, motivo, oper]);
    run('UPDATE alumnos SET puntos = MAX(0, puntos + ?) WHERE id = ?', [puntos, alumnoId]);
  }
  function estadoAlumno(a, cfg) {
    if (!a.activo) return 'INACTIVO';
    const v = aFecha(a.vencimiento); if (v === null) return 'SIN_ABONO';
    const h = hoyN(); if (v < h) return 'VENCIDO';
    const dias = int((cfg || {}).dias_por_vencer || 5) || 5;
    return (v - h) <= dias ? 'POR_VENCER' : 'VIGENTE';
  }
  function calcularRenovacion(alumno, abono, cfg) {
    const h = hoyN(), venc = aFecha(alumno.vencimiento);
    const continua = (cfg.renovacion_desde || 'VENCIMIENTO') === 'VENCIMIENTO' && venc !== null && venc >= h;
    const inicio = continua ? venc : h;
    const n = int(abono.duracion) || 1;
    let nuevo;
    if (abono.duracion_tipo === 'DIAS') nuevo = continua ? inicio + n : h + n - 1;
    else if (continua) nuevo = sumarMeses(venc + 1, n) - 1;
    else nuevo = sumarMeses(h, n);
    const desde = continua ? venc + 1 : h;
    return [iso(desde), iso(nuevo), int(abono.clases)];
  }
  function previewCobro(alumnoId, abonoId) {
    const cfg = getConfig();
    const a = q1('SELECT * FROM alumnos WHERE id = ?', [alumnoId]); if (!a) err('Alumno inexistente');
    const ab = q1('SELECT * FROM abonos WHERE id = ?', [abonoId || a.abono_id || 0]);
    if (!ab) return { alumno: a, abono: null };
    const [desde, venc, clases] = calcularRenovacion(a, ab, cfg);
    let desc = 0, ben = null;
    if (a.beneficio_id) {
      ben = q1('SELECT * FROM beneficios WHERE id = ? AND activo = 1', [a.beneficio_id]);
      if (ben) desc = ben.tipo === 'PORCENTAJE' ? ab.precio * ben.valor / 100 : ben.valor;
    }
    let recargo = 0; const va = aFecha(a.vencimiento);
    if (va !== null && va < hoyN() && numAr(cfg.recargo_vencido || 0)) recargo = ab.precio * numAr(cfg.recargo_vencido) / 100;
    return { alumno: a, abono: ab, desde, vencimiento: venc, clases, importe: r2(ab.precio), descuento: r2(Math.min(desc, ab.precio)), recargo: r2(recargo), beneficio: ben };
  }
  function listaPagos(medio, pagos, total, permitirCta = true) {
    let lista;
    if (!pagos || !pagos.length) lista = [{ medio, monto: r2(total) }];
    else {
      const junt = {};
      for (const p of pagos) {
        const m = (p.medio || '').toUpperCase();
        let monto; try { monto = r2(Number(p.monto || 0)); } catch (e) { err('Revisá los montos de los medios de pago'); }
        if (isNaN(monto)) err('Revisá los montos de los medios de pago');
        if (monto < 0) err('Los montos no pueden ser negativos');
        if (monto === 0) continue;
        junt[m] = r2((junt[m] || 0) + monto);
      }
      lista = Object.entries(junt).map(([m, v]) => ({ medio: m, monto: v }));
      if (!lista.length) lista = [{ medio: (pagos[0].medio || medio || 'EFECTIVO').toUpperCase(), monto: r2(total) }];
      const suma = r2(lista.reduce((s, p) => s + p.monto, 0));
      if (Math.abs(suma - r2(total)) > 0.01) err(`Los medios de pago suman $${ar(suma)} y el total es $${ar(total)}: tienen que dar lo mismo`);
    }
    for (const p of lista) {
      if (!MEDIOS.includes(p.medio)) err('Medio de pago inválido');
      if (p.medio === 'CTA_CTE' && !permitirCta) err('La deuda no se puede pagar con cuenta corriente');
    }
    const cta = r2(lista.filter(p => p.medio === 'CTA_CTE').reduce((s, p) => s + p.monto, 0));
    return [lista, lista.length === 1 ? lista[0].medio : 'MIXTO', cta];
  }
  const textoMedios = lista => lista.length === 1 ? (MEDIO_TXT[lista[0].medio] || lista[0].medio) : lista.map(p => `${MEDIO_TXT[p.medio] || p.medio} $${ar(p.monto)}`).join(' + ');
  const guardarPagos = (cid, lista) => lista.forEach(p => run('INSERT INTO cobro_pagos(cobro_id, medio, monto) VALUES (?,?,?)', [cid, p.medio, p.monto]));

  function cobrarCuota(alumnoId, abonoId, medio = 'EFECTIVO', importe, descuento = 0, recargo = 0, vencimiento, clases, observacion = '', oper = '', pagos) {
    if ((!pagos || !pagos.length) && !MEDIOS.includes(medio)) err('Medio de pago inválido');
    const cfg = getConfig();
    const a = q1('SELECT * FROM alumnos WHERE id = ?', [alumnoId]); if (!a) err('Alumno inexistente');
    const ab = q1('SELECT * FROM abonos WHERE id = ?', [abonoId]); if (!ab) err('Elegí el abono a cobrar');
    const [desde, vencCalc, clasesCalc] = calcularRenovacion(a, ab, cfg);
    const venc = String(vencimiento || vencCalc).slice(0, 10);
    if (aFecha(venc) === null) err('Fecha de vencimiento inválida');
    clases = (clases === null || clases === undefined || clases === '') ? clasesCalc : int(clases);
    importe = r2(importe === null || importe === undefined || importe === '' ? ab.precio : importe);
    descuento = r2(descuento); recargo = r2(recargo);
    const total = r2(importe - descuento + recargo);
    if (total < 0) err('El descuento no puede superar el importe');
    const [lista, med, cta] = listaPagos(medio, pagos, total);
    const turno = turnoParaCobrar(cfg, cta >= total ? 'CTA_CTE' : 'EFECTIVO');
    const cid = run(`INSERT INTO cobros(fecha, tipo, alumno_id, abono_id, profesor_id, concepto, periodo_desde, periodo_hasta, importe,
      descuento, recargo, total, medio, operador, turno_id, observacion, venc_anterior, clases_anterior, abono_anterior, cobrado, medios)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [ahora(), 'CUOTA', alumnoId, abonoId, a.profesor_id, ab.nombre, desde, venc, importe, descuento, recargo, total, med, oper, turno,
      String(observacion || '').slice(0, 200), a.vencimiento, a.clases_restantes, a.abono_id, r2(total - cta), textoMedios(lista)]).lastrowid;
    guardarPagos(cid, lista);
    run('UPDATE alumnos SET abono_id = ?, vencimiento = ?, clases_restantes = ?, activo = 1 WHERE id = ?', [abonoId, venc, clases, alumnoId]);
    if (cta > 0) run('UPDATE alumnos SET saldo = saldo + ? WHERE id = ?', [cta, alumnoId]);
    sumarPuntos(alumnoId, cfg.puntos_por_cobro, 'Pago de cuota', oper);
    return cid;
  }
  function cobrarDeuda(alumnoId, monto, medio, oper = '', pagos) {
    monto = r2(monto); if (monto <= 0) err('El monto debe ser mayor a cero');
    const [lista, med] = listaPagos(medio, pagos, monto, false);
    const cfg = getConfig();
    const a = q1('SELECT * FROM alumnos WHERE id = ?', [alumnoId]); if (!a) err('Alumno inexistente');
    if (monto > r2(a.saldo) + 0.001) err(`El monto supera la deuda del alumno (${Number(a.saldo).toFixed(2)})`);
    const turno = turnoParaCobrar(cfg, med);
    const cid = run(`INSERT INTO cobros(fecha, tipo, alumno_id, concepto, importe, total, medio, operador, turno_id, cobrado, medios) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [ahora(), 'DEUDA', alumnoId, 'Pago de cuenta corriente', monto, monto, med, oper, turno, monto, textoMedios(lista)]).lastrowid;
    guardarPagos(cid, lista);
    run('UPDATE alumnos SET saldo = saldo - ? WHERE id = ?', [monto, alumnoId]);
    return cid;
  }
  function eliminarCobro(cid, motivo, oper) {
    if (!strip(motivo)) err('Indicá el motivo de la eliminación');
    const c = q1('SELECT * FROM cobros WHERE id = ?', [cid]);
    if (!c || c.estado !== 'ACTIVO') err('El cobro no existe o ya fue eliminado');
    let restaurado = false;
    if (c.tipo === 'CUOTA') {
      const ultimo = val("SELECT MAX(id) AS m FROM cobros WHERE alumno_id = ? AND tipo = 'CUOTA' AND estado = 'ACTIVO'", [c.alumno_id]);
      if (ultimo === cid) {
        run('UPDATE alumnos SET vencimiento = ?, clases_restantes = ?, abono_id = COALESCE(?, abono_id) WHERE id = ?', [c.venc_anterior, c.clases_anterior, c.abono_anterior, c.alumno_id]);
        restaurado = true;
      }
      const cta = r2(val("SELECT COALESCE(SUM(monto),0) AS m FROM cobro_pagos WHERE cobro_id = ? AND medio = 'CTA_CTE'", [cid]));
      if (cta > 0) {
        const saldo = val('SELECT saldo FROM alumnos WHERE id = ?', [c.alumno_id]);
        if (r2(saldo) < cta) err('Este cobro quedó (en todo o en parte) en cuenta corriente y el alumno ya pagó parte de esa deuda. Eliminá primero los pagos de deuda.');
        run('UPDATE alumnos SET saldo = saldo - ? WHERE id = ?', [cta, c.alumno_id]);
      }
    } else if (c.tipo === 'DEUDA') run('UPDATE alumnos SET saldo = saldo + ? WHERE id = ?', [c.total, c.alumno_id]);
    const t = turnoAbierto();
    run("UPDATE cobros SET estado = 'ELIMINADO', eliminado_fecha = ?, eliminado_por = ?, eliminado_motivo = ?, eliminado_turno_id = ? WHERE id = ?",
      [ahora(), oper, strip(motivo).slice(0, 200), t ? t.id : null, cid]);
    return restaurado;
  }
  function buscarAlumnoAcceso(texto) {
    texto = strip(texto); if (!texto) return null;
    let a = q1("SELECT * FROM alumnos WHERE documento = ? AND documento != '' ORDER BY activo DESC LIMIT 1", [texto]);
    if (!a && esDigitos(texto)) a = q1('SELECT * FROM alumnos WHERE id = ?', [int(texto)]);
    return a;
  }
  function registrarAcceso(texto, origen = 'ACCESO', alumnoId = null, forzar = false) {
    const cfg = getConfig();
    let a = alumnoId ? q1('SELECT * FROM alumnos WHERE id = ?', [alumnoId]) : buscarAlumnoAcceso(texto);
    if (!a) return { ok: false, motivo: 'No se encontró ningún alumno con ese documento o número de socio.' };
    const ab = q1('SELECT * FROM abonos WHERE id = ?', [a.abono_id || 0]);
    const h = hoyN(), venc = aFecha(a.vencimiento), gracia = int(cfg.dias_gracia || 0);
    let motivo = '';
    if (!a.activo) motivo = 'Alumno dado de baja.';
    else if (venc === null) motivo = 'No tiene un abono cobrado.';
    else if (venc + gracia < h) motivo = `Cuota vencida el ${dmyBarra(venc)}.`;
    else if (ab && ab.clases && a.clases_restantes <= 0) motivo = 'No le quedan clases disponibles.';
    const yaHoy = q1("SELECT 1 AS x FROM asistencias WHERE alumno_id = ? AND resultado = 'OK' AND fecha >= ?", [a.id, iso(h)]);
    if (yaHoy && !motivo && cfg.una_entrada_por_dia === '1' && !forzar) return ficha(a, cfg, true, 'Ya registró su ingreso hoy (no se descontó otra clase).', true);
    if (motivo && !forzar) {
      run('INSERT INTO asistencias(alumno_id, fecha, origen, resultado, motivo) VALUES (?,?,?,?,?)', [a.id, ahora(), origen, 'RECHAZADO', motivo]);
      return ficha(a, cfg, false, motivo);
    }
    run('INSERT INTO asistencias(alumno_id, fecha, origen, resultado, motivo) VALUES (?,?,?,?,?)', [a.id, ahora(), origen, 'OK', motivo ? 'Ingreso autorizado manualmente: ' + motivo : '']);
    if (ab && ab.clases && a.clases_restantes > 0) run('UPDATE alumnos SET clases_restantes = clases_restantes - 1 WHERE id = ?', [a.id]);
    sumarPuntos(a.id, cfg.puntos_por_asistencia, 'Asistencia');
    a = q1('SELECT * FROM alumnos WHERE id = ?', [a.id]);
    return ficha(a, cfg, true, '¡Bienvenido/a!');
  }
  function ficha(a, cfg, ok, motivo, repetido = false) {
    const ab = q1('SELECT * FROM abonos WHERE id = ?', [a.abono_id || 0]);
    const venc = aFecha(a.vencimiento), h = hoyN();
    const cumple = !!(a.fecha_nac && a.fecha_nac.slice(5, 10) === hoy().slice(5, 10));
    const avisos = q("SELECT titulo, mensaje FROM avisos WHERE activo = 1 AND en_acceso = 1 AND (desde = '' OR desde <= ?) AND (hasta = '' OR hasta >= ?) ORDER BY id DESC LIMIT 3", [hoy(), hoy()]);
    const apto = aFecha(a.apto_medico_vto);
    return {
      ok, motivo, repetido, id: a.id, nombre: a.nombre, foto: a.foto ? fotoAlumno(a.id) : '',
      abono: ab ? ab.nombre : '—', vencimiento: a.vencimiento, dias_restantes: venc !== null ? venc - h : null,
      clases: ab && ab.clases ? a.clases_restantes : null, saldo: a.saldo, puntos: a.puntos, cumple,
      apto_vencido: apto !== null && apto < h, avisos, estado: estadoAlumno(a, cfg),
    };
  }
  const fotoAlumno = aid => val('SELECT data FROM fotos WHERE alumno_id = ?', [aid]) || '';
  function emitirVenta(items, medio, alumnoId, oper) {
    if (!items || !items.length) err('No hay productos en la venta');
    if (!MEDIOS.includes(medio)) err('Medio de pago inválido');
    if (medio === 'CTA_CTE' && !alumnoId) err('Para vender a cuenta corriente elegí el alumno');
    const cfg = getConfig(), turno = turnoParaCobrar(cfg, medio);
    let total = 0; const lineas = [];
    for (const it of items) {
      const p = q1('SELECT * FROM productos WHERE id = ?', [it.producto_id]); if (!p) err('Producto inexistente');
      const cant = (it.cantidad === null || it.cantidad === undefined || it.cantidad === '') ? 1 : Number(it.cantidad);
      const precio = r2(it.precio === undefined ? p.precio : it.precio);
      if (!(cant > 0)) err(`La cantidad de «${p.descripcion}» tiene que ser mayor a cero`);
      if (precio < 0) err(`El precio de «${p.descripcion}» no puede ser negativo`);
      lineas.push([p, cant, precio, r2(cant * precio)]); total += cant * precio;
    }
    const vid = run('INSERT INTO ventas(fecha, alumno_id, total, medio, operador, turno_id) VALUES (?,?,?,?,?,?)', [ahora(), alumnoId || null, r2(total), medio, oper, turno]).lastrowid;
    for (const [p, cant, precio, tot] of lineas) {
      run('INSERT INTO venta_items(venta_id, producto_id, descripcion, cantidad, precio, total) VALUES (?,?,?,?,?,?)', [vid, p.id, p.descripcion, cant, precio, tot]);
      run('UPDATE productos SET stock = stock - ? WHERE id = ?', [cant, p.id]);
    }
    if (medio === 'CTA_CTE') run('UPDATE alumnos SET saldo = saldo + ? WHERE id = ?', [r2(total), alumnoId]);
    return vid;
  }
  function anularVenta(vid) {
    const v = q1('SELECT * FROM ventas WHERE id = ?', [vid]);
    if (!v || v.estado !== 'EMITIDA') err('La venta no existe o ya está anulada');
    for (const it of q('SELECT * FROM venta_items WHERE venta_id = ?', [vid])) if (it.producto_id) run('UPDATE productos SET stock = stock + ? WHERE id = ?', [it.cantidad, it.producto_id]);
    if (v.medio === 'CTA_CTE' && v.alumno_id) run('UPDATE alumnos SET saldo = saldo - ? WHERE id = ?', [v.total, v.alumno_id]);
    const t = turnoAbierto();
    run("UPDATE ventas SET estado = 'ANULADA', anulada_turno_id = ? WHERE id = ?", [t ? t.id : null, vid]);
  }
  function registrarCompra(proveedorId, comprobante, items, pagarCaja, oper) {
    if (!items || !items.length) err('Cargá al menos un producto');
    const total = r2(items.reduce((s, i) => s + Number(i.cantidad || 0) * Number(i.costo || 0), 0));
    const t = pagarCaja ? turnoAbierto() : null;
    if (pagarCaja && !t) err('Para pagar con la caja, abrila primero');
    const cid = run('INSERT INTO compras(fecha, proveedor_id, comprobante, total, pagada_caja, operador) VALUES (?,?,?,?,?,?)', [ahora(), proveedorId || null, comprobante || '', total, pagarCaja ? 1 : 0, oper]).lastrowid;
    for (const i of items) {
      const cant = Number(i.cantidad || 0), costo = Number(i.costo || 0);
      if (cant <= 0) continue;
      run('INSERT INTO compra_items(compra_id, producto_id, cantidad, costo) VALUES (?,?,?,?)', [cid, i.producto_id, cant, costo]);
      run('UPDATE productos SET stock = stock + ?, costo = CASE WHEN ? > 0 THEN ? ELSE costo END WHERE id = ?', [cant, costo, costo, i.producto_id]);
    }
    if (pagarCaja && total > 0) run('INSERT INTO caja_movimientos(turno_id, fecha, tipo, concepto, importe, operador) VALUES (?,?,?,?,?,?)', [t.id, ahora(), 'EGRESO', `Compra de mercadería #${cid}`, total, oper]);
    return cid;
  }
  const segundos = s => { const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(s || ''); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) / 1000 : null; };
  function ficharProfesor(pid) {
    const p = q1('SELECT * FROM profesores WHERE id = ? AND activo = 1', [pid]); if (!p) err('Profesor inexistente');
    const ab = q1("SELECT * FROM profesor_asistencias WHERE profesor_id = ? AND salida = '' ORDER BY id DESC LIMIT 1", [pid]);
    if (ab) {
      const fin = ahora(), horas = (segundos(fin) - segundos(ab.entrada)) / 3600;
      run('UPDATE profesor_asistencias SET salida = ?, horas = ? WHERE id = ?', [fin, r2(horas), ab.id]);
      return { accion: 'SALIDA', horas: r2(horas), nombre: p.nombre };
    }
    run('INSERT INTO profesor_asistencias(profesor_id, entrada) VALUES (?,?)', [pid, ahora()]);
    return { accion: 'ENTRADA', nombre: p.nombre };
  }
  function calcularLiquidacion(pid, desde, hasta) {
    const p = q1('SELECT * FROM profesores WHERE id = ?', [pid]); if (!p) err('Profesor inexistente');
    const h2 = hasta + ' 23:59:59';
    const horas = val('SELECT COALESCE(SUM(horas),0) AS h FROM profesor_asistencias WHERE profesor_id = ? AND entrada >= ? AND entrada <= ?', [pid, desde, h2]);
    const base = val("SELECT COALESCE(SUM(total),0) AS b FROM cobros WHERE profesor_id = ? AND tipo = 'CUOTA' AND estado = 'ACTIVO' AND fecha >= ? AND fecha <= ?", [pid, desde, h2]);
    const mh = r2(horas * p.valor_hora), mp = r2(base * p.porcentaje / 100);
    return { profesor: p, desde, hasta, horas: r2(horas), valor_hora: p.valor_hora, monto_horas: mh, base_porcentaje: r2(base), porcentaje: p.porcentaje, monto_porcentaje: mp, total: r2(mh + mp) };
  }
  function canjearPremio(alumnoId, premioId, oper) {
    const a = q1('SELECT * FROM alumnos WHERE id = ?', [alumnoId]), pr = q1('SELECT * FROM premios WHERE id = ? AND activo = 1', [premioId]);
    if (!a || !pr) err('Alumno o premio inexistente');
    if (a.puntos < pr.puntos) err(`No le alcanzan los puntos (tiene ${a.puntos}, necesita ${pr.puntos})`);
    sumarPuntos(alumnoId, -pr.puntos, 'Canje: ' + pr.nombre, oper);
  }

  /* ============================================================ caja.py */
  const ORDEN = ['EFECTIVO', 'DEBITO', 'CREDITO', 'TRANSFERENCIA', 'MERCADOPAGO', 'CTA_CTE'];
  const ordenM = m => ORDEN.includes(m) ? ORDEN.indexOf(m) : 99;
  const CONCEPTOS = { EGRESO: ['Retiro de efectivo', 'Pago a proveedor', 'Gasto del gimnasio', 'Pago a profesor', 'Limpieza / mantenimiento', 'Otro egreso'], INGRESO: ['Aporte de cambio', 'Ingreso extra', 'Otro ingreso'] };
  const porMedio = (sql, p) => { const o = {}; q(sql, p).forEach(r => { o[r.medio] = r2(r.m); }); return o; };
  const sumarD = (...ds) => { const o = {}; ds.forEach(d => Object.entries(d).forEach(([k, v]) => { o[k] = r2((o[k] || 0) + v); })); return o; };
  function cajaResumen(t) {
    const tid = t.id;
    const cuotas = porMedio("SELECT p.medio, SUM(p.monto) AS m FROM cobro_pagos p JOIN cobros c ON c.id = p.cobro_id WHERE c.turno_id = ? AND c.estado = 'ACTIVO' GROUP BY p.medio", [tid]);
    const ventas = porMedio("SELECT medio, SUM(total) AS m FROM ventas WHERE turno_id = ? AND estado = 'EMITIDA' GROUP BY medio", [tid]);
    const dev = sumarD(
      porMedio("SELECT p.medio, SUM(p.monto) AS m FROM cobro_pagos p JOIN cobros c ON c.id = p.cobro_id WHERE c.estado = 'ELIMINADO' AND c.eliminado_turno_id = ? AND (c.turno_id IS NULL OR c.turno_id != ?) GROUP BY p.medio", [tid, tid]),
      porMedio("SELECT medio, SUM(total) AS m FROM ventas WHERE estado = 'ANULADA' AND anulada_turno_id = ? AND (turno_id IS NULL OR turno_id != ?) GROUP BY medio", [tid, tid]));
    const medios = [...new Set([...Object.keys(cuotas), ...Object.keys(ventas), ...Object.keys(dev)])].sort((a, b) => ordenM(a) - ordenM(b)).map(m => {
      const c = cuotas[m] || 0, v = ventas[m] || 0, d = dev[m] || 0; return { medio: m, cuotas: c, ventas: v, devoluciones: d, neto: r2(c + v - d) };
    });
    const ef = (medios.find(x => x.medio === 'EFECTIVO') || {}).neto || 0;
    const movs = q('SELECT * FROM caja_movimientos WHERE turno_id = ? ORDER BY id', [tid]);
    const ingresos = r2(movs.filter(m => m.tipo === 'INGRESO').reduce((s, m) => s + m.importe, 0));
    const egresos = r2(movs.filter(m => m.tipo === 'EGRESO').reduce((s, m) => s + m.importe, 0));
    return {
      desde: t.apertura, hasta: t.cierre || ahora(), fondo: t.fondo_inicial, medios, ingresos, egresos, movimientos: movs, efectivo_neto: ef,
      esperado: r2(t.fondo_inicial + ef + ingresos - egresos), total_cobrado: r2(medios.filter(x => x.medio !== 'CTA_CTE').reduce((s, x) => s + x.neto, 0)),
      cobros_n: val("SELECT COUNT(*) AS n FROM cobros WHERE turno_id = ? AND estado = 'ACTIVO'", [tid]),
      ventas_n: val("SELECT COUNT(*) AS n FROM ventas WHERE turno_id = ? AND estado = 'EMITIDA'", [tid]),
    };
  }
  function cajaAbrir(fondo, oper) {
    fondo = r2(fondo); if (fondo < 0) err('El fondo inicial no puede ser negativo');
    if (turnoAbierto()) err('Ya hay una caja abierta');
    return run('INSERT INTO turnos_caja(apertura, operador_apertura, fondo_inicial) VALUES (?,?,?)', [ahora(), oper || '', fondo]).lastrowid;
  }
  function cajaMovimiento(tipo, concepto, importe, oper) {
    importe = r2(importe);
    if (!['INGRESO', 'EGRESO'].includes(tipo)) err('Tipo de movimiento inválido');
    if (importe <= 0) err('El importe debe ser mayor a cero');
    if (!strip(concepto)) err('Indicá el concepto');
    const t = turnoAbierto(); if (!t) err('La caja está cerrada: abrila primero');
    run('INSERT INTO caja_movimientos(turno_id, fecha, tipo, concepto, importe, operador) VALUES (?,?,?,?,?,?)', [t.id, ahora(), tipo, strip(concepto).slice(0, 80), importe, oper || '']);
  }
  function cajaBorrarMov(mid) {
    const t = turnoAbierto();
    if (!t || !q1('SELECT 1 AS x FROM caja_movimientos WHERE id = ? AND turno_id = ?', [mid, t.id])) err('Sólo se pueden borrar movimientos de la caja abierta');
    run('DELETE FROM caja_movimientos WHERE id = ?', [mid]);
  }
  function cajaCerrar(contado, observacion, oper) {
    contado = r2(contado);
    let t = turnoAbierto(); if (!t) err('No hay una caja abierta');
    t = Object.assign({}, t, { cierre: ahora() });
    const res = cajaResumen(t), dif = r2(contado - res.esperado);
    run("UPDATE turnos_caja SET cierre = ?, estado = 'CERRADA', operador_cierre = ?, efectivo_esperado = ?, efectivo_contado = ?, diferencia = ?, observacion = ?, resumen = ? WHERE id = ?",
      [t.cierre, oper || '', res.esperado, contado, dif, String(observacion || '').slice(0, 200), JSON.stringify(res), t.id]);
    return [t.id, dif];
  }
  function cajaPeriodo(desde, hasta) {
    const h2 = hasta + ' 23:59:59', rng = [desde, h2];
    const pm = sql => { const o = {}; q(sql, rng).forEach(r => { o[r.medio] = r2((o[r.medio] || 0) + r.m); }); return o; };
    const base = "SELECT p.medio, SUM(p.monto) AS m FROM cobro_pagos p JOIN cobros c ON c.id = p.cobro_id WHERE c.estado = 'ACTIVO' AND c.fecha >= ? AND c.fecha <= ? AND c.tipo %s GROUP BY p.medio";
    const cuotas = pm(base.replace('%s', "!= 'DEUDA'")), deudas = pm(base.replace('%s', "= 'DEUDA'"));
    const ventas = pm("SELECT medio, SUM(total) AS m FROM ventas WHERE estado = 'EMITIDA' AND fecha >= ? AND fecha <= ? GROUP BY medio");
    const medios = [...new Set([...Object.keys(cuotas), ...Object.keys(deudas), ...Object.keys(ventas)])].sort((a, b) => ordenM(a) - ordenM(b)).map(m => {
      const c = cuotas[m] || 0, d = deudas[m] || 0, v = ventas[m] || 0; return { medio: m, cuotas: c, deudas: d, ventas: v, total: r2(c + d + v) };
    });
    const total = r2(medios.filter(x => x.medio !== 'CTA_CTE').reduce((s, x) => s + x.total, 0));
    const dias = {};
    const sumarDia = sql => q(sql, rng).forEach(r => { if (r.medio === 'CTA_CTE') return; const d = dias[r.dia] = dias[r.dia] || {}; d[r.medio] = r2((d[r.medio] || 0) + r.m); });
    sumarDia("SELECT substr(c.fecha,1,10) AS dia, p.medio, SUM(p.monto) AS m FROM cobro_pagos p JOIN cobros c ON c.id = p.cobro_id WHERE c.estado = 'ACTIVO' AND c.fecha >= ? AND c.fecha <= ? GROUP BY dia, p.medio");
    sumarDia("SELECT substr(fecha,1,10) AS dia, medio, SUM(total) AS m FROM ventas WHERE estado = 'EMITIDA' AND fecha >= ? AND fecha <= ? GROUP BY dia, medio");
    const cols = [...new Set(Object.values(dias).flatMap(d => Object.keys(d)))].sort((a, b) => ordenM(a) - ordenM(b));
    const movs = q('SELECT * FROM caja_movimientos WHERE fecha >= ? AND fecha <= ? ORDER BY fecha, id', rng);
    movs.forEach(m => { const d = dias[m.fecha.slice(0, 10)] = dias[m.fecha.slice(0, 10)] || {}; const k = m.tipo === 'INGRESO' ? '_ing' : '_egr'; d[k] = r2((d[k] || 0) + m.importe); });
    const filasDia = Object.keys(dias).sort().map(dia => { const d = dias[dia]; return { dia, medios: cols.map(m => d[m] || 0), total: r2(cols.reduce((s, m) => s + (d[m] || 0), 0)), ingresos: d._ing || 0, egresos: d._egr || 0 }; });
    const totCols = cols.map((_, i) => r2(filasDia.reduce((s, f) => s + f.medios[i], 0)));
    const ingresos = r2(movs.filter(m => m.tipo === 'INGRESO').reduce((s, m) => s + m.importe, 0));
    const egresos = r2(movs.filter(m => m.tipo === 'EGRESO').reduce((s, m) => s + m.importe, 0));
    const conc = {}; movs.forEach(m => { const k = m.tipo + '\u0001' + m.concepto; conc[k] = r2((conc[k] || 0) + m.importe); });
    const efectivo = (medios.find(x => x.medio === 'EFECTIVO') || {}).total || 0;
    const cierres = q("SELECT id, apertura, cierre, operador_cierre, fondo_inicial, efectivo_esperado, efectivo_contado, diferencia FROM turnos_caja WHERE estado = 'CERRADA' AND cierre >= ? AND cierre <= ? ORDER BY id", rng);
    const cobros = q("SELECT c.id, c.fecha, a.nombre AS alumno, c.tipo, c.concepto, CASE WHEN c.medio = 'MIXTO' THEN c.medios ELSE c.medio END AS medio, c.total, c.operador FROM cobros c LEFT JOIN alumnos a ON a.id = c.alumno_id WHERE c.estado = 'ACTIVO' AND c.fecha >= ? AND c.fecha <= ? ORDER BY c.fecha, c.id", rng);
    const ventasDet = q("SELECT v.id, v.fecha, a.nombre AS alumno, v.medio, v.total, v.operador, (SELECT GROUP_CONCAT(i.cantidad || ' x ' || i.descripcion, ', ') FROM venta_items i WHERE i.venta_id = v.id) AS items FROM ventas v LEFT JOIN alumnos a ON a.id = v.alumno_id WHERE v.estado = 'EMITIDA' AND v.fecha >= ? AND v.fecha <= ? ORDER BY v.fecha, v.id", rng);
    const eliminados = q("SELECT c.id, c.fecha, c.eliminado_fecha, a.nombre AS alumno, c.concepto, c.total, c.eliminado_por, c.eliminado_motivo FROM cobros c LEFT JOIN alumnos a ON a.id = c.alumno_id WHERE c.estado = 'ELIMINADO' AND c.eliminado_fecha >= ? AND c.eliminado_fecha <= ? ORDER BY c.eliminado_fecha", rng);
    return {
      desde, hasta, medios, total, cta_cte: (medios.find(x => x.medio === 'CTA_CTE') || {}).total || 0, cols, dias: filasDia, tot_cols: totCols,
      tot_dias: r2(totCols.reduce((s, v) => s + v, 0)), movimientos: movs, ingresos, egresos,
      conceptos: Object.keys(conc).sort().map(k => { const [tipo, concepto] = k.split('\u0001'); return { tipo, concepto, importe: conc[k] }; }),
      efectivo, efectivo_neto: r2(efectivo + ingresos - egresos), cierres, dif_total: r2(cierres.reduce((s, c) => s + (c.diferencia || 0), 0)),
      cobros, ventas: ventasDet, eliminados, n_cuotas: cobros.filter(c => c.tipo !== 'DEUDA').length, n_deudas: cobros.filter(c => c.tipo === 'DEUDA').length,
    };
  }

  /* ============================================================ rutas (app.py) */
  const RUTAS = [];
  /* R(método, patrón, nombre, función, {perm, admin, sinTx, kiosco}) */
  function R(metodo, patron, nombre, fn, op = {}) {
    const claves = []; const re = new RegExp('^' + patron.replace(/<(int:)?(\w+)>/g, (_, i, k) => { claves.push([k, !!i]); return i ? '(\\d+)' : '([^/]+)'; }) + '$');
    RUTAS.push({ metodo, re, claves, nombre, fn, op });
  }
  const ACCIONES = {
    alumno_guardar: 'Guardó alumno', alumno_abono: 'Corrigió abono/vencimiento', alumno_estado: 'Cambió estado de alumno', alumnos_borrar: 'Borró alumnos',
    alumno_asistencia: 'Registró asistencia manual', cobro_crear: 'Cobró cuota', cobro_deuda: 'Cobró deuda', cobro_eliminar: 'ELIMINÓ un cobro',
    venta_crear: 'Vendió productos', venta_anular: 'ANULÓ una venta', compra_crear: 'Registró compra', producto_ajuste: 'Ajustó stock', caja_abrir: 'Abrió la caja',
    caja_movimiento: 'Movimiento de caja', caja_borrar_mov: 'Borró movimiento de caja', caja_cerrar: 'Cerró la caja', liquidacion_guardar: 'Liquidó profesor',
    profesores_asistencia_manual: 'Cargó fichada de profesor', profesores_asistencia_borrar: 'Borró fichada de profesor', tabla_guardar: 'Modificó datos',
    tabla_borrar: 'Borró datos', config_guardar: 'Cambió la configuración', usuario_guardar: 'Modificó usuarios', importar_alumnos: 'Importó alumnos',
    rutina_guardar: 'Guardó rutina', rutina_borrar: 'Borró rutina', puntos_canje: 'Canjeó puntos', puntos_ajuste: 'Ajustó puntos', turno_reservar: 'Reservó turno',
  };
  function anotarActividad(nombre, params, d, res) {
    if (!ACCIONES[nombre]) return;
    const det = Object.entries(params || {}).map(([k, v]) => `${k} ${v}`);
    for (const k of ['nombre', 'alumno_id', 'abono_id', 'medio', 'monto', 'importe', 'motivo', 'concepto', 'usuario', 'fondo', 'contado'])
      if (d && d[k] !== undefined && d[k] !== null && d[k] !== '') det.push(`${k}: ${d[k]}`);
    if (nombre === 'cobro_crear' && res) det.unshift(`cobro N° ${res.id}`);
    registrarActividad(G.usuario, ACCIONES[nombre], det.join(' · '));
  }
  const PERMITIDO_BLOQUEADO = new Set(['/api/copia/hecha', '/api/copia/aviso', '/api/legal/aceptar', '/api/logout', '/api/config', '/api/me/clave']);
  const LIBRES_LEGAL = new Set(['/api/logout', '/api/legal/aceptar', '/api/me/clave']);

  async function atender(metodo, url, cuerpo, archivo) {
    const u = new URL(url, 'http://x');
    const ruta = RUTAS.find(r => r.metodo === metodo && r.re.test(u.pathname));
    if (!ruta) return { cuerpo: { error: 'No existe: ' + u.pathname }, status: 404 };
    const m = ruta.re.exec(u.pathname), params = {};
    ruta.claves.forEach(([k, i], n) => { params[k] = i ? int(m[n + 1]) : decodeURIComponent(m[n + 1]); });
    const args = Object.fromEntries(u.searchParams.entries());
    cargarG();
    if (ruta.op.perm && !puede(ruta.op.perm)) return { cuerpo: { error: 'No tenés permiso para esta sección. Pedíselo al administrador.' }, status: 403 };
    if (ruta.op.admin && G.rol !== 'ADMIN') err('Esta acción sólo la puede hacer un usuario ADMINISTRADOR');
    const cfg = getConfig();
    const lic = await estadoLicencia(cfg);
    const escribe = metodo !== 'GET';
    if (escribe && !LIBRES_LEGAL.has(u.pathname) && !legalAceptado(cfg))
      return { cuerpo: { error: 'Antes de empezar, el administrador tiene que aceptar los términos de uso (se muestran al entrar con el usuario administrador).', legal: true }, status: 403 };
    if (escribe && lic.bloqueado && !PERMITIDO_BLOQUEADO.has(u.pathname))
      return { cuerpo: { error: lic.mensaje + ' Para seguir usándolo cargá la licencia en Datos > Configuración.', bloqueado: true }, status: 403 };
    const req = { args, d: cuerpo || {}, params, archivo, lic, cfg, path: u.pathname };
    let res;
    if (ruta.op.sinTx) res = await ruta.fn(req);
    else if (escribe) res = await N().hacer(() => { cargarG(); anotarPrueba(); const r = ruta.fn(req); anotarActividad(ruta.nombre, params, req.d, r); return r; });
    else res = ruta.fn(req);
    if (res && res.__status) { const s = res.__status; delete res.__status; return { cuerpo: res, status: s }; }
    return { cuerpo: res };
  }

  /* -------- primera vez: datos iniciales del gimnasio (como init_db) */
  function inicializar({ gym, nombre, email, uid }) {
    for (const [k, v] of Object.entries(DEFAULT_CONFIG)) run('INSERT OR IGNORE INTO config(clave, valor) VALUES (?, ?)', [k, v]);
    run("INSERT OR REPLACE INTO config(clave, valor) VALUES ('nombre_gym', ?)", [gym]);
    run("INSERT OR REPLACE INTO config(clave, valor) VALUES ('prueba_inicio', ?)", [hoy()]);
    run("INSERT OR REPLACE INTO config(clave, valor) VALUES ('prueba_ultima', ?)", [hoy()]);
    if (!val('SELECT COUNT(*) AS n FROM usuarios')) run("INSERT INTO usuarios(usuario, nombre, rol, uid, email_auth) VALUES (?,?,?,?,?)", [email, nombre, 'ADMIN', uid, email]);
    if (!val('SELECT COUNT(*) AS n FROM actividades'))
      [['Musculación', '#3b82f6'], ['Funcional', '#f59e0b'], ['Spinning', '#ef4444'], ['Yoga', '#10b981']].forEach(([n, c]) => run('INSERT INTO actividades(nombre, color) VALUES (?,?)', [n, c]));
    if (!val('SELECT COUNT(*) AS n FROM abonos'))
      [['Cuota Mensual Libre', 30000, 1, 'MESES', 0], ['Cuota Estudiante', 24000, 1, 'MESES', 24], ['2 veces por semana', 20000, 1, 'MESES', 8], ['2 semanas', 12000, 14, 'DIAS', 10], ['Pase diario', 4000, 1, 'DIAS', 1]]
        .forEach(x => run('INSERT INTO abonos(nombre, precio, duracion, duracion_tipo, clases, actividad_id) VALUES (?,?,?,?,?,1)', x));
    registrarActividad(email, 'Creó la cuenta del gimnasio en la nube', gym);
    return true;
  }

  /* ---------------------------------------------------------------- sesión y "yo" */
  R('GET', '/api/actividad', 'actividad_listar', ({ args }) => {
    const desde = args.desde || hoy().slice(0, 8) + '01', hasta = (args.hasta || hoy()) + ' 23:59:59';
    let sql = 'SELECT * FROM actividad WHERE fecha >= ? AND fecha <= ?'; const p = [desde, hasta];
    if (args.usuario) { sql += ' AND usuario = ?'; p.push(args.usuario); }
    return q(sql + ' ORDER BY id DESC LIMIT 2000', p);
  }, { admin: true });

  /* ---------------------------------------------------------------- recordatorio de copia de seguridad (cada 7 días) */
  const fechaPrimera = () => { try { const r = q1('SELECT MIN(fecha) AS f FROM actividad'); return r && r.f ? String(r.f).slice(0, 10) : ''; } catch (e) { return ''; } };
  R('GET', '/api/copia/estado', 'copia_estado', () => {
    const c = getConfig(), ultima = c.copia_ultima || '', ref = ultima || fechaPrimera() || hoy();
    const dias = Math.max(0, Math.round((new Date(hoy() + 'T12:00:00') - new Date(ref.slice(0, 10) + 'T12:00:00')) / 86400000));
    return { ultima, dias, off: c.copia_aviso_off === '1', admin: G.rol === 'ADMIN' };
  });
  R('POST', '/api/copia/hecha', 'copia_hecha', () => {
    run('INSERT OR REPLACE INTO config(clave, valor) VALUES (?, ?)', ['copia_ultima', hoy()]);
    registrarActividad(G.usuario, 'Bajó una copia de seguridad de los datos');
    return { ok: true };
  });
  R('POST', '/api/copia/aviso', 'copia_aviso', ({ d }) => {
    const off = int(d.off) ? '1' : '0';
    run('INSERT OR REPLACE INTO config(clave, valor) VALUES (?, ?)', ['copia_aviso_off', off]);
    registrarActividad(G.usuario, off === '1' ? 'APAGÓ el recordatorio de copia de seguridad (aceptó que guardar copias es responsabilidad del negocio)' : 'Prendió el recordatorio de copia de seguridad');
    return { ok: true };
  }, { admin: true });
  R('POST', '/api/logout', 'logout', () => { N().hacer(() => registrarActividad(G.usuario, 'Salió del sistema')).catch(() => {}); return { ok: true }; }, { sinTx: true });
  R('GET', '/api/me', 'me', ({ cfg, lic }) => {
    const perm = G.rol === 'ADMIN' ? PERMISOS.map(p => p[0]) : [...G.permisos].sort();
    const l = G.rol === 'ADMIN' ? lic : Object.fromEntries(['activa', 'demo', 'bloqueado', 'mensaje', 'por_vencer'].map(k => [k, lic[k]]));
    return { usuario: G.usuario, nombre: G.nombre, rol: G.rol, permisos: perm, minutos_inactividad: int(cfg.minutos_inactividad || 0), prof: PROF(),
      gym: cfg.nombre_gym, licencia: l, clave_default: false, modulo_ventas: MODULO_VENTAS(), color: colorActual(), logo_v: cfg.logo_v || 0,
      es_mail: (G.usuario || '').includes('@'), nube: true, sin_red: !!N().sinRed };
  });
  R('POST', '/api/me/clave', 'cambiar_clave', async ({ d }) => {
    if ((d.nueva || '').length < 6) err('La contraseña nueva debe tener al menos 6 letras o números');
    await N().cambiarMiClave(d.actual || '', d.nueva);
    await N().hacer(() => registrarActividad(G.usuario, 'Cambió su contraseña'));
    return { ok: true };
  }, { sinTx: true });

  /* ---------------------------------------------------------------- tablas simples */
  const TABLAS = {
    actividades: { campos: { nombre: 'txt', color: 'txt' }, orden: 'nombre', admin: true },
    abonos: { campos: { nombre: 'txt', precio: 'num', duracion: 'int', duracion_tipo: 'txt', clases: 'int', actividad_id: 'id' }, orden: 'nombre', admin: true },
    profesores: { campos: { nombre: 'txt', documento: 'txt', telefono: 'txt', email: 'txt', especialidad: 'txt', valor_hora: 'num', porcentaje: 'num' }, orden: 'nombre', admin: true },
    beneficios: { campos: { nombre: 'txt', tipo: 'txt', valor: 'num', descripcion: 'txt' }, orden: 'nombre', admin: true },
    productos: { campos: { codigo: 'txt', descripcion: 'txt', rubro: 'txt', costo: 'num', precio: 'num', stock_minimo: 'num' }, orden: 'descripcion', admin: false, perm: 'ventas' },
    proveedores: { campos: { nombre: 'txt', cuit: 'txt', telefono: 'txt' }, orden: 'nombre', admin: false, perm: 'ventas' },
    avisos: { campos: { titulo: 'txt', mensaje: 'txt', desde: 'txt', hasta: 'txt', en_acceso: 'int' }, orden: 'id DESC', admin: false, perm: 'avisos' },
    premios: { campos: { nombre: 'txt', puntos: 'int' }, orden: 'puntos', admin: true },
    clases: { campos: { actividad_id: 'id', profesor_id: 'id', dia_semana: 'int', hora_inicio: 'txt', hora_fin: 'txt', cupo: 'int' }, orden: 'dia_semana, hora_inicio', admin: false, perm: 'turnos' },
  };
  function valorCampo(tipo, v) {
    if (tipo === 'num' || tipo === 'int') { const n = numAr(v); if (n < 0) err('Los importes y cantidades no pueden ser negativos'); return tipo === 'num' ? n : Math.trunc(n); }
    if (tipo === 'id') return (v === null || v === undefined || v === '' || v === 0 || v === '0') ? null : int(v);
    return typeof v === 'string' ? v.trim() : (v === null || v === undefined ? '' : String(v));
  }
  const tabla = t => TABLAS[t] || err('No existe', 404);
  R('GET', '/api/t/<t>', 'tabla_listar', ({ params }) => { const t = tabla(params.t); return q(`SELECT * FROM ${params.t} WHERE activo = 1 ORDER BY ${t.orden}`); });
  R('POST', '/api/t/<t>', 'tabla_guardar', ({ params, d }) => {
    const nom = params.t, t = tabla(nom);
    if ((t.admin && G.rol !== 'ADMIN') || (t.perm && !puede(t.perm))) err('No tenés permiso para modificar esto');
    const ks = Object.keys(t.campos), primero = ks[0];
    if (t.campos[primero] === 'txt' && !strip(d[primero]) && nom !== 'productos') err(`Completá el campo ${primero}`);
    if (nom === 'productos' && !strip(d.descripcion)) err('Completá la descripción');
    const vals = ks.map(k => valorCampo(t.campos[k], d[k]));
    let nid;
    if (d.id) { run(`UPDATE ${nom} SET ${ks.map(k => k + ' = ?').join(', ')} WHERE id = ?`, [...vals, d.id]); nid = d.id; }
    else {
      nid = run(`INSERT INTO ${nom}(${ks.join(', ')}) VALUES (${ks.map(() => '?').join(',')})`, vals).lastrowid;
      if (nom === 'productos' && Number(d.stock || 0)) run('UPDATE productos SET stock = ? WHERE id = ?', [Number(d.stock), nid]);
    }
    return { id: nid };
  });
  R('DELETE', '/api/t/<t>/<int:rid>', 'tabla_borrar', ({ params }) => {
    const t = tabla(params.t);
    if ((t.admin && G.rol !== 'ADMIN') || (t.perm && !puede(t.perm))) err('No tenés permiso para borrar esto');
    run(`UPDATE ${params.t} SET activo = 0 WHERE id = ?`, [params.rid]);
    return { ok: true };
  });

  /* ---------------------------------------------------------------- principal */
  R('GET', '/api/dashboard', 'dashboard', ({ args }) => {
    const cfg = getConfig(), h = hoy(), pv = iso(hoyN() + (int(cfg.dias_por_vencer || 5) || 5)), mes = h.slice(0, 7) + '-01';
    const one = (sql, p = []) => val(sql, p);
    const pr = PROF(); let datos, fa = '', fs = '';
    if (pr !== null) {
      fa = ` AND profesor_id = ${pr}`; fs = ` AND alumno_id IN (SELECT id FROM alumnos WHERE profesor_id = ${pr})`;
      datos = {
        activos: one('SELECT COUNT(*) FROM alumnos WHERE activo = 1' + fa), vigentes: one('SELECT COUNT(*) FROM alumnos WHERE activo = 1 AND vencimiento >= ?' + fa, [h]),
        vencidos: one("SELECT COUNT(*) FROM alumnos WHERE activo = 1 AND vencimiento != '' AND vencimiento < ?" + fa, [h]),
        por_vencer: one('SELECT COUNT(*) FROM alumnos WHERE activo = 1 AND vencimiento >= ? AND vencimiento <= ?' + fa, [h, pv]),
        asistencias_hoy: one("SELECT COUNT(*) FROM asistencias WHERE resultado = 'OK' AND fecha >= ?" + fs, [h]),
      };
      if (puede('informes_dinero')) {
        datos.cobrado_hoy = one("SELECT COALESCE(SUM(cobrado),0) FROM cobros WHERE estado = 'ACTIVO' AND fecha >= ?" + fs, [h]);
        datos.cobrado_mes = one("SELECT COALESCE(SUM(cobrado),0) FROM cobros WHERE estado = 'ACTIVO' AND fecha >= ?" + fs, [mes]);
        datos.deuda_total = one('SELECT COALESCE(SUM(saldo),0) FROM alumnos WHERE saldo > 0' + fa);
      }
    } else {
      datos = {
        activos: one('SELECT COUNT(*) FROM alumnos WHERE activo = 1'), vigentes: one('SELECT COUNT(*) FROM alumnos WHERE activo = 1 AND vencimiento >= ?', [h]),
        vencidos: one("SELECT COUNT(*) FROM alumnos WHERE activo = 1 AND vencimiento != '' AND vencimiento < ?", [h]),
        por_vencer: one('SELECT COUNT(*) FROM alumnos WHERE activo = 1 AND vencimiento >= ? AND vencimiento <= ?', [h, pv]),
        asistencias_hoy: one("SELECT COUNT(*) FROM asistencias WHERE resultado = 'OK' AND fecha >= ?", [h]),
        cobrado_hoy: one("SELECT COALESCE(SUM(cobrado),0) FROM cobros WHERE estado = 'ACTIVO' AND fecha >= ?", [h]) + one("SELECT COALESCE(SUM(total),0) FROM ventas WHERE estado = 'EMITIDA' AND medio != 'CTA_CTE' AND fecha >= ?", [h]),
        cobrado_mes: one("SELECT COALESCE(SUM(cobrado),0) FROM cobros WHERE estado = 'ACTIVO' AND fecha >= ?", [mes]) + one("SELECT COALESCE(SUM(total),0) FROM ventas WHERE estado = 'EMITIDA' AND medio != 'CTA_CTE' AND fecha >= ?", [mes]),
        altas_mes: one('SELECT COUNT(*) FROM alumnos WHERE fecha_alta >= ?', [mes]), deuda_total: one('SELECT COALESCE(SUM(saldo),0) FROM alumnos WHERE saldo > 0'),
      };
      if (!puede('informes_dinero')) ['cobrado_hoy', 'cobrado_mes', 'deuda_total'].forEach(k => delete datos[k]);
    }
    const solo = (args.cumples || 'activos') === 'activos';
    const cumples = [];
    const hN = hoyN(), hy = +h.slice(0, 4);
    for (const a of q("SELECT id, nombre, fecha_nac, telefono, vencimiento, activo FROM alumnos WHERE fecha_nac != ''" + fa + (solo ? ' AND activo = 1 AND vencimiento >= ?' : ''), solo ? [h] : [])) {
      const f = aFecha(a.fecha_nac); if (f === null) continue;
      const fd = iso(f);
      const en = y => { const t = aFecha(`${y}${fd.slice(4)}`); return t === null ? aFecha(`${y}-03-01`) : t; };
      let prox = en(hy); let anio = hy;
      if (prox < hN) { prox = en(hy + 1); anio = hy + 1; }
      const dias = prox - hN;
      if (dias <= 30) cumples.push({ id: a.id, nombre: a.nombre, fecha: iso(prox), dias, edad: anio - +fd.slice(0, 4), telefono: a.telefono });
    }
    cumples.sort((a, b) => a.dias - b.dias);
    const ultimos = q('SELECT s.fecha, s.resultado, s.motivo, a.nombre, a.id AS alumno_id FROM asistencias s JOIN alumnos a ON a.id = s.alumno_id WHERE 1=1' + fa.replace('profesor_id', 'a.profesor_id') + ' ORDER BY s.id DESC LIMIT 8');
    const semana = q("SELECT substr(fecha,1,10) AS dia, COUNT(*) AS n FROM asistencias WHERE resultado = 'OK' AND fecha >= ? " + fs + ' GROUP BY dia ORDER BY dia', [iso(hN - 13)]);
    return { datos, cumples: cumples.slice(0, 12), ultimos: puede('asistencias') ? ultimos : [], semana };
  });
  R('GET', '/api/notificaciones', 'notificaciones', () => {
    const cfg = getConfig(), h = hoy(), out = [];
    const fa = PROF() !== null ? ` AND profesor_id = ${PROF()}` : '';
    let n = val('SELECT COUNT(*) FROM alumnos WHERE activo = 1 AND vencimiento = ?' + fa, [h]);
    if (n) out.push({ ico: 'alerta', texto: `${n} alumno(s) vencen hoy`, ir: 'alumnos', filtro: 'POR_VENCER' });
    n = val("SELECT COUNT(*) FROM alumnos WHERE activo = 1 AND fecha_nac != '' AND substr(fecha_nac,6,5) = ?" + fa, [h.slice(5)]);
    if (n) out.push({ ico: 'regalo', texto: `${n} cumpleaños hoy`, ir: 'principal' });
    n = val('SELECT COUNT(*) FROM productos WHERE activo = 1 AND stock <= stock_minimo AND stock_minimo > 0');
    if (n && puede('ventas')) out.push({ ico: 'caja', texto: `${n} producto(s) con stock bajo`, ir: 'productos' });
    n = val("SELECT COUNT(*) FROM alumnos WHERE activo = 1 AND apto_medico_vto != '' AND apto_medico_vto < ? AND vencimiento >= ?" + fa, [h, h]);
    if (n && puede('informes_alumnos')) out.push({ ico: 'salud', texto: `${n} alumno(s) activos con apto médico vencido`, ir: 'informe', informe: 'apto_medico' });
    if (puede('caja') && !turnoAbierto() && cfg.caja_obligatoria === '1') out.push({ ico: 'caja', texto: 'La caja está cerrada', ir: 'caja' });
    if (N().sinRed) out.unshift({ ico: 'alerta', texto: 'Sin conexión con la nube: estás viendo lo último que bajó este equipo', ir: 'principal' });
    return out;
  });

  /* ---------------------------------------------------------------- alumnos */
  const ORDEN_ALU = { id: 'a.id', nombre: 'a.nombre COLLATE NOCASE', documento: 'a.documento', abono: 'ab.nombre', clases: 'a.clases_restantes', vencimiento: 'a.vencimiento', saldo: 'a.saldo' };
  function filtroAlumnos(args) {
    const cfg = getConfig(), h = hoy(), pv = iso(hoyN() + (int(cfg.dias_por_vencer || 5) || 5));
    const w = ['COALESCE(a.borrado, 0) = 0'], p = [];
    const estado = args.estado || '';
    if (estado === 'INACTIVO') w.push('a.activo = 0'); else if (estado !== 'TODOS') w.push('a.activo = 1');
    if (estado === 'VENCIDO') { w.push("a.vencimiento != '' AND a.vencimiento < ?"); p.push(h); }
    else if (estado === 'POR_VENCER') { w.push('a.vencimiento >= ? AND a.vencimiento <= ?'); p.push(h, pv); }
    else if (estado === 'VIGENTE') { w.push('a.vencimiento >= ?'); p.push(h); }
    else if (estado === 'SIN_ABONO') w.push("(a.vencimiento = '' OR a.vencimiento IS NULL)");
    else if (estado === 'DEUDA') w.push('a.saldo > 0');
    for (const k of ['abono_id', 'profesor_id', 'beneficio_id', 'rutina_id']) if (args[k]) { w.push(`a.${k} = ?`); p.push(int(args[k])); }
    if (args.actividad_id) { w.push('ab.actividad_id = ?'); p.push(int(args.actividad_id)); }
    if (PROF() !== null) { w.push('a.profesor_id = ?'); p.push(PROF()); }
    const qq = strip(args.q);
    if (qq) { w.push('(a.nombre LIKE ? OR a.documento LIKE ? OR CAST(a.id AS TEXT) = ? OR a.telefono LIKE ?)'); p.push('%' + qq + '%', qq + '%', qq, '%' + qq + '%'); }
    return [' WHERE ' + w.join(' AND '), p];
  }
  const SQL_ALU = 'SELECT a.*, ab.nombre AS abono, ab.clases AS abono_clases, pr.nombre AS profesor FROM alumnos a LEFT JOIN abonos ab ON ab.id = a.abono_id LEFT JOIN profesores pr ON pr.id = a.profesor_id';
  R('GET', '/api/alumnos', 'alumnos_listar', ({ args }) => {
    const [where, p] = filtroAlumnos(args);
    const orden = ORDEN_ALU[args.orden] || 'a.nombre COLLATE NOCASE', dire = args.dir === 'desc' ? 'DESC' : 'ASC';
    const por = Math.min(Math.max(int(args.por_pagina || 10) || 10, 1), 1000), pag = Math.max(int(args.pagina || 1) || 1, 1);
    const total = val('SELECT COUNT(*) FROM alumnos a LEFT JOIN abonos ab ON ab.id = a.abono_id' + where, p);
    const filas = q(SQL_ALU + where + ` ORDER BY ${orden} ${dire}, a.id LIMIT ? OFFSET ?`, [...p, por, (pag - 1) * por]);
    const cfg = getConfig(); filas.forEach(f => { f.estado = estadoAlumno(f, cfg); });
    return { total, filas };
  }, { perm: 'alumnos_ver' });
  R('GET', '/api/alumnos/buscar', 'alumnos_buscar', ({ args }) => {
    const qq = strip(args.q), fa = PROF() !== null ? ` AND profesor_id = ${PROF()}` : '';
    return q('SELECT id, nombre, documento, saldo, puntos, vencimiento FROM alumnos WHERE activo = 1 AND COALESCE(borrado, 0) = 0 AND (nombre LIKE ? OR documento LIKE ? OR CAST(id AS TEXT) = ?)' + fa + ' ORDER BY nombre LIMIT 15', ['%' + qq + '%', qq + '%', qq]);
  });
  R('GET', '/api/alumnos/<int:aid>', 'alumno_ficha', ({ params }) => {
    const aid = params.aid, a = q1(SQL_ALU + ' WHERE a.id = ?', [aid]); if (!a) err('No existe', 404);
    chequearAlumno(aid);
    const out = { alumno: a,
      cobros: q('SELECT c.*, ab.nombre AS abono FROM cobros c LEFT JOIN abonos ab ON ab.id = c.abono_id WHERE c.alumno_id = ? ORDER BY c.id DESC LIMIT 100', [aid]),
      asistencias: q('SELECT * FROM asistencias WHERE alumno_id = ? ORDER BY id DESC LIMIT 100', [aid]),
      puntos: q('SELECT * FROM puntos_mov WHERE alumno_id = ? ORDER BY id DESC LIMIT 50', [aid]),
      ventas: q('SELECT * FROM ventas WHERE alumno_id = ? ORDER BY id DESC LIMIT 50', [aid]),
      avisos: q('SELECT * FROM avisos_enviados WHERE alumno_id = ? ORDER BY id DESC LIMIT 30', [aid]) };
    out.alumno.estado = estadoAlumno(a, getConfig());
    if (!puede('cobrar')) { out.cobros = []; out.alumno.saldo = null; }
    if (!puede('ventas')) out.ventas = [];
    if (!puede('asistencias')) out.asistencias = [];
    return out;
  }, { perm: 'alumnos_ver' });
  const CAMPOS_ALU = ['nombre', 'documento', 'fecha_nac', 'sexo', 'telefono', 'email', 'domicilio', 'contacto_emergencia', 'apto_medico_vto', 'observaciones', 'abono_id', 'profesor_id', 'beneficio_id', 'rutina_id'];
  R('POST', '/api/alumnos', 'alumno_guardar', ({ d }) => {
    const nombre = strip(d.nombre); if (!nombre) err('El nombre es obligatorio');
    const doc = String(d.documento || '').split('').filter(ch => /[\p{L}\p{N}]/u.test(ch)).join('');
    const vals = {};
    CAMPOS_ALU.forEach(k => { const v = d[k]; vals[k] = (typeof v === 'string' || v === null || v === undefined) ? strip(v) : v; });
    vals.nombre = nombre; vals.documento = doc;
    for (const k of ['abono_id', 'profesor_id', 'beneficio_id', 'rutina_id']) vals[k] = (vals[k] === '' || vals[k] === null || vals[k] === 0 || vals[k] === '0') ? null : int(vals[k]);
    if (PROF() !== null) vals.profesor_id = PROF();
    if (d.id) chequearAlumno(int(d.id));
    if (doc) {
      const dup = q1('SELECT id, nombre, activo, profesor_id FROM alumnos WHERE documento = ? AND id != ?', [doc, d.id || 0]);
      if (dup) {
        if (PROF() !== null && dup.profesor_id !== PROF()) err(`El DNI ${doc} ya está cargado en otro alumno (socio N° ${dup.id}) que no está asignado a vos. Revisá el número o pedile al administrador que te lo asigne.`);
        err(`El DNI ${doc} ya está cargado en el socio N° ${dup.id} (${dup.nombre})${dup.activo ? '' : ', que está dado de baja'}. Revisá el documento: no se pueden cargar dos alumnos con el mismo DNI.`);
      }
    }
    let aid;
    if (d.id) { run(`UPDATE alumnos SET ${CAMPOS_ALU.map(k => k + ' = ?').join(', ')} WHERE id = ?`, [...CAMPOS_ALU.map(k => vals[k]), d.id]); aid = d.id; }
    else {
      const nro = esDigitos(d.nro_socio) ? int(d.nro_socio) : null;
      if (nro && q1('SELECT 1 AS x FROM alumnos WHERE id = ?', [nro])) err(`El N° de socio ${nro} ya está usado`);
      const cols = (nro ? ['id'] : []).concat(CAMPOS_ALU, ['fecha_alta']);
      aid = run(`INSERT INTO alumnos(${cols.join(', ')}) VALUES (${cols.map(() => '?').join(',')})`, (nro ? [nro] : []).concat(CAMPOS_ALU.map(k => vals[k]), [hoy()])).lastrowid;
    }
    return { id: aid };
  }, { perm: 'alumnos_editar' });
  R('POST', '/api/alumnos/<int:aid>/foto', 'alumno_foto_subir', ({ params, d }) => {
    const dato = d.imagen || '';
    if (!/^data:image\/(jpeg|png);base64,/.test(dato)) err('El archivo no es una foto (JPG o PNG)');
    if (dato.length > 700000) err('La foto es demasiado grande');
    chequearAlumno(params.aid);
    if (!q1('SELECT 1 AS x FROM alumnos WHERE id = ?', [params.aid])) err('No existe', 404);
    const version = ahora().replace(/\D/g, '');
    run('INSERT OR REPLACE INTO fotos(alumno_id, data) VALUES (?, ?)', [params.aid, dato]);
    run('UPDATE alumnos SET foto = ? WHERE id = ?', [version, params.aid]);
    return { foto: version };
  }, { perm: 'alumnos_editar' });
  R('DELETE', '/api/alumnos/<int:aid>/foto', 'alumno_foto_quitar', ({ params }) => {
    chequearAlumno(params.aid);
    run("UPDATE alumnos SET foto = '' WHERE id = ?", [params.aid]); run('DELETE FROM fotos WHERE alumno_id = ?', [params.aid]);
    return { ok: true };
  }, { perm: 'alumnos_editar' });
  R('POST', '/api/alumnos/<int:aid>/abono', 'alumno_abono', ({ params, d }) => {
    chequearAlumno(params.aid);
    const venc = String(d.vencimiento || '').slice(0, 10);
    if (venc && aFecha(venc) === null) err('Fecha inválida');
    run('UPDATE alumnos SET abono_id = ?, vencimiento = ?, clases_restantes = ? WHERE id = ?', [d.abono_id ? int(d.abono_id) : null, venc, int(d.clases || 0), params.aid]);
    return { ok: true };
  }, { perm: 'cobrar' });
  R('POST', '/api/alumnos/<int:aid>/estado', 'alumno_estado', ({ params, d }) => {
    chequearAlumno(params.aid); run('UPDATE alumnos SET activo = ? WHERE id = ?', [d.activo ? 1 : 0, params.aid]); return { ok: true };
  }, { perm: 'alumnos_editar' });
  R('POST', '/api/alumnos/borrar', 'alumnos_borrar', ({ d }) => {
    let borrados = 0, bajas = 0;
    for (const i of (d.ids || []).map(int)) {
      const tiene = q1('SELECT 1 AS x FROM cobros WHERE alumno_id = ? UNION SELECT 1 FROM asistencias WHERE alumno_id = ? UNION SELECT 1 FROM ventas WHERE alumno_id = ?', [i, i, i]);
      if (tiene) { run('UPDATE alumnos SET activo = 0 WHERE id = ?', [i]); bajas++; }
      else { run('DELETE FROM reservas WHERE alumno_id = ?', [i]); run('DELETE FROM puntos_mov WHERE alumno_id = ?', [i]); run('DELETE FROM fotos WHERE alumno_id = ?', [i]); run('DELETE FROM alumnos WHERE id = ?', [i]); borrados++; }
    }
    return { borrados, bajas };
  }, { admin: true });
  R('POST', '/api/alumnos/<int:aid>/asistencia', 'alumno_asistencia', ({ params, d }) => { chequearAlumno(params.aid); return registrarAcceso(null, 'MANUAL', params.aid, !!d.forzar); }, { perm: 'asistencias' });
  R('POST', '/api/alumnos/<int:aid>/borrar-definitivo', 'alumno_borrar_definitivo', ({ params, d }) => {
    if (strip(d.confirmar).toUpperCase() !== 'BORRAR') return { error: 'Para confirmar escribí BORRAR', __status: 400 };
    const a = q1('SELECT * FROM alumnos WHERE id = ?', [params.aid]); if (!a) return { error: 'No existe ese alumno', __status: 404 };
    const s = r2(a.saldo);
    if (Math.abs(s) > 0.009) err(`No se puede borrar: ${s > 0 ? 'debe' : 'tiene a favor'} $ ${ar(Math.abs(s))}. Primero hay que saldar la cuenta corriente.`);
    run("UPDATE alumnos SET nombre = 'Alumno borrado', documento = '', fecha_nac = '', sexo = '', telefono = '', email = '', domicilio = '', contacto_emergencia = '', apto_medico_vto = '', observaciones = '', foto = '', rutina_id = NULL, beneficio_id = NULL, activo = 0, borrado = 1 WHERE id = ?", [params.aid]);
    run('DELETE FROM fotos WHERE alumno_id = ?', [params.aid]);
    run("UPDATE avisos_enviados SET mensaje = '' WHERE alumno_id = ?", [params.aid]);
    run("UPDATE reservas SET estado = 'CANCELADA' WHERE alumno_id = ? AND estado = 'RESERVADA' AND fecha >= ?", [params.aid, hoy()]);
    for (const t of [...new Set([a.nombre, a.documento, a.telefono, a.email].map(x => strip(x)).filter(x => x.length >= 3))].sort((x, y) => y.length - x.length)) {
      const re = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
      for (const r of q('SELECT id, detalle FROM actividad WHERE detalle LIKE ?', ['%' + t + '%'])) run('UPDATE actividad SET detalle = ? WHERE id = ?', [r.detalle.replace(re, 'Alumno borrado'), r.id]);
    }
    registrarActividad(G.usuario, 'Borró definitivamente los datos de un alumno', `Socio N° ${params.aid}`);
    return { ok: true };
  }, { admin: true });

  /* ---------------------------------------------------------------- cobros */
  R('GET', '/api/cobros/preview', 'cobro_preview', ({ args }) => { chequearAlumno(int(args.alumno_id)); return previewCobro(int(args.alumno_id), args.abono_id !== undefined ? int(args.abono_id) : null); }, { perm: 'cobrar' });
  R('POST', '/api/cobros', 'cobro_crear', ({ d }) => {
    chequearAlumno(int(d.alumno_id));
    return { id: cobrarCuota(int(d.alumno_id), int(d.abono_id || 0), d.medio || 'EFECTIVO', d.importe, d.descuento || 0, d.recargo || 0, d.vencimiento, d.clases, d.observacion || '', operador(), d.pagos) };
  }, { perm: 'cobrar' });
  R('POST', '/api/cobros/deuda', 'cobro_deuda', ({ d }) => { chequearAlumno(int(d.alumno_id)); return { id: cobrarDeuda(int(d.alumno_id), d.monto, d.medio || 'EFECTIVO', operador(), d.pagos) }; }, { perm: 'cobrar' });
  R('POST', '/api/cobros/<int:cid>/eliminar', 'cobro_eliminar', ({ params, d }) => ({ restaurado: eliminarCobro(params.cid, d.motivo, operador()) }), { admin: true });

  /* ---------------------------------------------------------------- acceso */
  R('POST', '/api/acceso', 'acceso', ({ d }) => registrarAcceso(d.texto, 'ACCESO', null, false), { perm: 'asistencias' });
  R('GET', '/api/rutina-por-documento', 'rutina_por_documento', ({ args }) => {
    const a = buscarAlumnoAcceso(args.doc); if (!a) err('No se encontró el alumno');
    if (!a.rutina_id) err(`${a.nombre} todavía no tiene una rutina asignada. Consultá con tu profesor.`);
    return { alumno: a.nombre, rutina: q1('SELECT * FROM rutinas WHERE id = ?', [a.rutina_id]), ejercicios: q('SELECT * FROM rutina_ejercicios WHERE rutina_id = ? ORDER BY dia, orden, id', [a.rutina_id]) };
  });

  /* ---------------------------------------------------------------- profesores */
  R('POST', '/api/profesores/<int:pid>/fichar', 'profesor_fichar', ({ params }) => ficharProfesor(params.pid), { perm: 'profesores' });
  R('GET', '/api/profesores/asistencias', 'profesores_asistencias', ({ args }) => {
    const desde = args.desde || hoy().slice(0, 8) + '01', hasta = (args.hasta || hoy()) + ' 23:59:59';
    let sql = 'SELECT x.*, p.nombre FROM profesor_asistencias x JOIN profesores p ON p.id = x.profesor_id WHERE x.entrada >= ? AND x.entrada <= ?'; const par = [desde, hasta];
    if (args.profesor_id) { sql += ' AND x.profesor_id = ?'; par.push(int(args.profesor_id)); }
    return { filas: q(sql + ' ORDER BY x.entrada DESC', par), abiertos: q("SELECT x.profesor_id, x.entrada FROM profesor_asistencias x WHERE x.salida = ''") };
  }, { perm: 'profesores' });
  R('POST', '/api/profesores/asistencias', 'profesores_asistencia_manual', ({ d }) => {
    let ent = String(d.entrada || '').replace('T', ' '), sal = String(d.salida || '').replace('T', ' ');
    if (ent.length === 16) ent += ':00'; if (sal.length === 16) sal += ':00';
    const e = segundos(ent), s = sal ? segundos(sal) : null;
    if (e === null || (sal && s === null)) err('Fecha u hora inválida');
    const horas = s !== null ? r2((s - e) / 3600) : 0;
    if (horas < 0) err('La salida es anterior a la entrada');
    if (d.id) run('UPDATE profesor_asistencias SET profesor_id = ?, entrada = ?, salida = ?, horas = ?, observacion = ? WHERE id = ?', [int(d.profesor_id), ent, sal, horas, d.observacion || '', d.id]);
    else run('INSERT INTO profesor_asistencias(profesor_id, entrada, salida, horas, observacion) VALUES (?,?,?,?,?)', [int(d.profesor_id), ent, sal, horas, d.observacion || '']);
    return { ok: true };
  }, { admin: true });
  R('DELETE', '/api/profesores/asistencias/<int:xid>', 'profesores_asistencia_borrar', ({ params }) => { run('DELETE FROM profesor_asistencias WHERE id = ?', [params.xid]); return { ok: true }; }, { admin: true });
  R('GET', '/api/liquidacion/calcular', 'liquidacion_calcular', ({ args }) => calcularLiquidacion(int(args.profesor_id), args.desde, args.hasta), { perm: 'liquidacion' });
  R('GET', '/api/liquidaciones', 'liquidaciones_listar', () => q('SELECT l.*, p.nombre FROM liquidaciones l JOIN profesores p ON p.id = l.profesor_id ORDER BY l.id DESC LIMIT 200'), { perm: 'liquidacion' });
  R('POST', '/api/liquidaciones', 'liquidacion_guardar', ({ d }) => {
    const c = calcularLiquidacion(int(d.profesor_id), d.desde, d.hasta);
    const extras = r2(d.extras), desc = r2(d.descuentos), total = r2(c.total + extras - desc), pagar = !!d.pagar_caja, t = turnoAbierto();
    if (pagar && !t) err('Para pagar con la caja, abrila primero');
    const id = run(`INSERT INTO liquidaciones(fecha, profesor_id, desde, hasta, horas, valor_hora, monto_horas, base_porcentaje, porcentaje, monto_porcentaje, extras, descuentos, total, observacion, pagada, operador) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [ahora(), c.profesor.id, d.desde, d.hasta, c.horas, c.valor_hora, c.monto_horas, c.base_porcentaje, c.porcentaje, c.monto_porcentaje, extras, desc, total, d.observacion || '', pagar ? 1 : 0, operador()]).lastrowid;
    if (pagar && total > 0) run('INSERT INTO caja_movimientos(turno_id, fecha, tipo, concepto, importe, operador) VALUES (?,?,?,?,?,?)', [t.id, ahora(), 'EGRESO', ('Liquidación ' + c.profesor.nombre).slice(0, 80), total, operador()]);
    return { id };
  }, { admin: true });

  /* ---------------------------------------------------------------- turnos */
  R('GET', '/api/turnos/semana', 'turnos_semana', ({ args }) => {
    const base = aFecha(args.fecha) ?? hoyN(), lunes = base - weekday(base);
    const dias = [...Array(7)].map((_, i) => iso(lunes + i));
    const clases = q('SELECT c.*, ac.nombre AS actividad, ac.color, p.nombre AS profesor FROM clases c LEFT JOIN actividades ac ON ac.id = c.actividad_id LEFT JOIN profesores p ON p.id = c.profesor_id WHERE c.activo = 1 ORDER BY c.hora_inicio');
    const cuenta = {}; q("SELECT clase_id, fecha, COUNT(*) AS n FROM reservas WHERE estado != 'CANCELADA' AND fecha >= ? AND fecha <= ? GROUP BY clase_id, fecha", [dias[0], dias[6]]).forEach(r => { cuenta[r.clase_id + '|' + r.fecha] = r.n; });
    clases.forEach(c => { c.fecha = dias[c.dia_semana]; c.reservas = cuenta[c.id + '|' + c.fecha] || 0; });
    return { dias, clases };
  }, { perm: 'turnos' });
  R('GET', '/api/turnos/<int:clase_id>/<fecha>', 'turno_reservas', ({ params }) => q("SELECT r.*, a.nombre, a.documento, a.vencimiento, a.clases_restantes FROM reservas r JOIN alumnos a ON a.id = r.alumno_id WHERE r.clase_id = ? AND r.fecha = ? AND r.estado != 'CANCELADA' ORDER BY a.nombre", [params.clase_id, params.fecha]), { perm: 'turnos' });
  R('POST', '/api/turnos/reservar', 'turno_reservar', ({ d }) => {
    const c = q1('SELECT * FROM clases WHERE id = ? AND activo = 1', [d.clase_id]); if (!c) err('Clase inexistente');
    const n = val("SELECT COUNT(*) FROM reservas WHERE clase_id = ? AND fecha = ? AND estado != 'CANCELADA'", [c.id, d.fecha]);
    if (n >= c.cupo) err(`La clase está completa (cupo ${c.cupo})`);
    const ex = q1('SELECT * FROM reservas WHERE clase_id = ? AND alumno_id = ? AND fecha = ?', [c.id, d.alumno_id, d.fecha]);
    if (ex && ex.estado !== 'CANCELADA') err('El alumno ya tiene reservado este turno');
    if (ex) run("UPDATE reservas SET estado = 'RESERVADA', creada = ? WHERE id = ?", [ahora(), ex.id]);
    else run('INSERT INTO reservas(clase_id, alumno_id, fecha, creada) VALUES (?,?,?,?)', [c.id, int(d.alumno_id), d.fecha, ahora()]);
    return { ok: true };
  }, { perm: 'turnos' });
  R('POST', '/api/turnos/reserva/<int:rid>', 'turno_reserva_estado', ({ params, d }) => {
    const estado = d.estado; if (!['RESERVADA', 'PRESENTE', 'AUSENTE', 'CANCELADA'].includes(estado)) err('Estado inválido');
    const r = q1('SELECT * FROM reservas WHERE id = ?', [params.rid]); if (!r) err('No existe', 404);
    let res = null;
    if (estado === 'PRESENTE' && r.estado !== 'PRESENTE') { res = registrarAcceso(null, 'TURNO', r.alumno_id); if (!res.ok) err('No se puede dar el presente: ' + res.motivo); }
    run('UPDATE reservas SET estado = ? WHERE id = ?', [estado, params.rid]);
    return { ok: true, acceso: res };
  }, { perm: 'turnos' });

  /* ---------------------------------------------------------------- compra/venta */
  R('POST', '/api/ventas', 'venta_crear', ({ d }) => ({ id: emitirVenta(d.items || [], d.medio || 'EFECTIVO', d.alumno_id, operador()) }), { perm: 'ventas' });
  R('GET', '/api/ventas', 'ventas_listar', ({ args }) => q("SELECT v.*, a.nombre AS alumno, (SELECT GROUP_CONCAT(descripcion || ' x' || cantidad, ', ') FROM venta_items WHERE venta_id = v.id) AS detalle FROM ventas v LEFT JOIN alumnos a ON a.id = v.alumno_id WHERE v.fecha >= ? AND v.fecha <= ? ORDER BY v.id DESC", [args.desde || hoy(), (args.hasta || hoy()) + ' 23:59:59']), { perm: 'ventas' });
  R('POST', '/api/ventas/<int:vid>/anular', 'venta_anular', ({ params }) => { anularVenta(params.vid); return { ok: true }; }, { admin: true });
  R('POST', '/api/compras', 'compra_crear', ({ d }) => ({ id: registrarCompra(d.proveedor_id, d.comprobante, d.items || [], !!d.pagar_caja, operador()) }), { perm: 'ventas' });
  R('GET', '/api/compras', 'compras_listar', () => q("SELECT c.*, p.nombre AS proveedor, (SELECT GROUP_CONCAT(pr.descripcion || ' x' || i.cantidad, ', ') FROM compra_items i JOIN productos pr ON pr.id = i.producto_id WHERE i.compra_id = c.id) AS detalle FROM compras c LEFT JOIN proveedores p ON p.id = c.proveedor_id ORDER BY c.id DESC LIMIT 200"), { perm: 'ventas' });
  R('POST', '/api/productos/<int:pid>/stock', 'producto_ajuste', ({ params, d }) => { run('UPDATE productos SET stock = ? WHERE id = ?', [Number(d.stock || 0), params.pid]); return { ok: true }; }, { perm: 'ventas' });

  /* ---------------------------------------------------------------- caja */
  R('GET', '/api/caja/estado', 'caja_estado', () => {
    const t = turnoAbierto();
    const out = { abierta: !!t, cierres: q("SELECT id, apertura, cierre, operador_cierre, fondo_inicial, efectivo_esperado, efectivo_contado, diferencia FROM turnos_caja WHERE estado = 'CERRADA' ORDER BY id DESC LIMIT 40"), conceptos: CONCEPTOS };
    if (t) { out.turno = t; out.resumen = cajaResumen(t); }
    return out;
  }, { perm: 'caja' });
  R('POST', '/api/caja/abrir', 'caja_abrir', ({ d }) => ({ id: cajaAbrir(d.fondo, operador()) }), { perm: 'caja' });
  R('POST', '/api/caja/movimiento', 'caja_movimiento', ({ d }) => { cajaMovimiento(d.tipo, d.concepto, d.importe, operador()); return { ok: true }; }, { perm: 'caja' });
  R('DELETE', '/api/caja/movimiento/<int:mid>', 'caja_borrar_mov', ({ params }) => { cajaBorrarMov(params.mid); return { ok: true }; }, { perm: 'caja' });
  R('POST', '/api/caja/cerrar', 'caja_cerrar', ({ d }) => { const [id, diferencia] = cajaCerrar(d.contado, d.observacion, operador()); return { id, diferencia }; }, { perm: 'caja' });

  /* ---------------------------------------------------------------- avisos */
  function msg(plantilla, a, cfg, extra) {
    const v = a.vencimiento || '';
    const datos = Object.assign({ nombre: titulo((a.nombre || '').split(' ')[0]), nombre_completo: a.nombre || '', abono: a.abono || '', vencimiento: v ? `${v.slice(8, 10)}/${v.slice(5, 7)}/${v.slice(0, 4)}` : '',
      gym: cfg.nombre_gym || '', dias: '', saldo: ar(a.saldo) }, extra || {});
    let out = plantilla || '';
    for (const [k, x] of Object.entries(datos)) out = out.split('{' + k + '}').join(String(x));
    return out;
  }
  const titulo = s => (s || '').toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
  function telefonoWa(tel, pref = '549') {
    let t = String(tel || '').replace(/\D/g, ''); if (!t) return '';
    if (t.startsWith('54')) return t;
    if (t.startsWith('0')) t = t.slice(1);
    if (t.length > 10 && t.slice(2, 5).includes('15')) t = t.replace('15', '');
    return pref + t;
  }
  const fp = (alias = 'a') => PROF() !== null ? ` AND ${alias}.profesor_id = ${PROF()}` : '';
  const fpc = (alias = 'c') => PROF() !== null ? ` AND ${alias}.alumno_id IN (SELECT id FROM alumnos WHERE profesor_id = ${PROF()})` : '';
  R('GET', '/api/avisos/whatsapp', 'avisos_whatsapp', ({ args }) => {
    const tipo = args.tipo || 'vencidos', cfg = getConfig(), h = hoy(), pv = iso(hoyN() + (int(cfg.dias_por_vencer || 5) || 5));
    const base = SQL_ALU + " WHERE a.activo = 1 AND a.telefono != '' " + fp() + ' ';
    let filas, plantilla;
    if (tipo === 'vencidos') { filas = q(base + 'AND a.vencimiento < ? AND a.vencimiento >= ? ORDER BY a.vencimiento DESC', [h, iso(hoyN() - (int(args.dias || 30) || 30))]); plantilla = cfg.msg_vencido; }
    else if (tipo === 'por_vencer') { filas = q(base + 'AND a.vencimiento >= ? AND a.vencimiento <= ? ORDER BY a.vencimiento', [h, pv]); plantilla = cfg.msg_por_vencer; }
    else if (tipo === 'cumples') { filas = q(base + 'AND substr(a.fecha_nac,6,5) = ?', [h.slice(5)]); plantilla = cfg.msg_cumple; }
    else {
      const dias = int(cfg.dias_ausencia || 10) || 10, lim = iso(hoyN() - dias);
      filas = q('SELECT * FROM (' + base + "AND a.vencimiento >= ?) x WHERE COALESCE((SELECT MAX(fecha) FROM asistencias s WHERE s.alumno_id = x.id AND s.resultado = 'OK'), x.fecha_alta) < ?", [h, lim]);
      plantilla = cfg.msg_ausente;
      filas.forEach(f => { const ult = val("SELECT MAX(fecha) FROM asistencias WHERE alumno_id = ? AND resultado = 'OK'", [f.id]); f.ultima = ult || ''; const d0 = aFecha(ult || f.fecha_alta); f.dias = d0 !== null ? hoyN() - d0 : ''; });
    }
    const pref = cfg.prefijo_pais || '549';
    filas.forEach(f => { f.mensaje = msg(plantilla, f, cfg, tipo === 'ausentes' ? { dias: f.dias ?? '' } : {}); f.wa = telefonoWa(f.telefono, pref); });
    return filas;
  }, { perm: 'avisos' });
  R('GET', '/api/alumnos/<int:aid>/whatsapp', 'alumno_whatsapp', ({ params }) => {
    chequearAlumno(params.aid);
    const cfg = getConfig(), a = q1(SQL_ALU + ' WHERE a.id = ?', [params.aid]); if (!a) err('No existe', 404);
    const est = estadoAlumno(a, cfg), tipo = { VENCIDO: 'msg_vencido', POR_VENCER: 'msg_por_vencer' }[est] || '';
    const pn = titulo(a.nombre.split(' ')[0]);
    return { wa: telefonoWa(a.telefono, cfg.prefijo_pais || '549'), telefono: a.telefono, mensaje: tipo ? msg(cfg[tipo], a, cfg) : `Hola ${pn}! `,
      plantillas: { 'Cuota vencida': msg(cfg.msg_vencido, a, cfg), 'Por vencer': msg(cfg.msg_por_vencer, a, cfg), 'Cumpleaños': msg(cfg.msg_cumple, a, cfg),
        Deuda: `Hola ${pn}! Te recordamos que tenés un saldo pendiente de $ ${ar(a.saldo)} en ${cfg.nombre_gym}.` } };
  }, { perm: 'alumnos_ver' });
  R('POST', '/api/avisos/registrar', 'aviso_registrar', ({ d }) => { run('INSERT INTO avisos_enviados(fecha, alumno_id, tipo, mensaje, operador) VALUES (?,?,?,?,?)', [ahora(), d.alumno_id, d.tipo || 'WHATSAPP', String(d.mensaje || '').slice(0, 500), operador()]); return { ok: true }; });

  /* ---------------------------------------------------------------- puntos */
  R('GET', '/api/puntos', 'puntos_ranking', () => ({ ranking: q('SELECT id, nombre, puntos FROM alumnos WHERE activo = 1 AND puntos > 0' + fp('alumnos') + ' ORDER BY puntos DESC LIMIT 50'),
    movimientos: q('SELECT m.*, a.nombre FROM puntos_mov m JOIN alumnos a ON a.id = m.alumno_id ORDER BY m.id DESC LIMIT 100') }), { perm: 'puntos' });
  R('POST', '/api/puntos/canje', 'puntos_canje', ({ d }) => { canjearPremio(int(d.alumno_id), int(d.premio_id), operador()); return { ok: true }; }, { perm: 'puntos' });
  R('POST', '/api/puntos/ajuste', 'puntos_ajuste', ({ d }) => { sumarPuntos(int(d.alumno_id), int(d.puntos || 0), d.motivo || 'Ajuste manual', operador()); return { ok: true }; }, { admin: true });

  /* ---------------------------------------------------------------- rutinas */
  R('GET', '/api/rutinas', 'rutinas_listar', () => q('SELECT r.*, (SELECT COUNT(*) FROM alumnos a WHERE a.rutina_id = r.id AND a.activo = 1) AS alumnos, (SELECT COUNT(*) FROM rutina_ejercicios e WHERE e.rutina_id = r.id) AS ejercicios FROM rutinas r WHERE r.activo = 1 ORDER BY r.nombre'));
  R('GET', '/api/rutinas/<int:rid>', 'rutina_ver', ({ params }) => {
    const r = q1('SELECT * FROM rutinas WHERE id = ?', [params.rid]); if (!r) err('No existe', 404);
    return { rutina: r, ejercicios: q('SELECT * FROM rutina_ejercicios WHERE rutina_id = ? ORDER BY dia, orden, id', [params.rid]), alumnos: q('SELECT id, nombre FROM alumnos WHERE rutina_id = ? AND activo = 1 ORDER BY nombre', [params.rid]) };
  }, { perm: 'rutinas' });
  R('POST', '/api/rutinas', 'rutina_guardar', ({ d }) => {
    if (!strip(d.nombre)) err('Poné un nombre a la rutina');
    const vals = [strip(d.nombre), d.objetivo || '', d.nivel || '', d.observaciones || ''];
    let rid;
    if (d.id) { run('UPDATE rutinas SET nombre = ?, objetivo = ?, nivel = ?, observaciones = ? WHERE id = ?', [...vals, d.id]); rid = d.id; }
    else rid = run('INSERT INTO rutinas(nombre, objetivo, nivel, observaciones) VALUES (?,?,?,?)', vals).lastrowid;
    run('DELETE FROM rutina_ejercicios WHERE rutina_id = ?', [rid]);
    (d.ejercicios || []).forEach((e, i) => { if (strip(e.ejercicio)) run('INSERT INTO rutina_ejercicios(rutina_id, dia, orden, ejercicio, series, repeticiones, carga, descanso, notas) VALUES (?,?,?,?,?,?,?,?,?)', [rid, e.dia || 'Día 1', i, strip(e.ejercicio), e.series || '', e.repeticiones || '', e.carga || '', e.descanso || '', e.notas || '']); });
    (d.asignar || []).forEach(aid => run('UPDATE alumnos SET rutina_id = ? WHERE id = ?', [rid, int(aid)]));
    return { id: rid };
  }, { perm: 'rutinas' });
  R('POST', '/api/rutinas/<int:rid>/quitar/<int:aid>', 'rutina_quitar', ({ params }) => { run('UPDATE alumnos SET rutina_id = NULL WHERE id = ? AND rutina_id = ?', [params.aid, params.rid]); return { ok: true }; }, { perm: 'rutinas' });
  R('DELETE', '/api/rutinas/<int:rid>', 'rutina_borrar', ({ params }) => { run('UPDATE rutinas SET activo = 0 WHERE id = ?', [params.rid]); run('UPDATE alumnos SET rutina_id = NULL WHERE rutina_id = ?', [params.rid]); return { ok: true }; }, { perm: 'rutinas' });

  /* ---------------------------------------------------------------- configuración, logo y usuarios */
  R('GET', '/api/config', 'config_leer', ({ cfg, lic }) => Object.assign({}, cfg, { licencia_estado: lic }), { admin: true });
  R('POST', '/api/config', 'config_guardar', async ({ d, lic, params }) => {
    await N().hacer(() => {
      cargarG();
      for (const [k, v] of Object.entries(d)) if (k in DEFAULT_CONFIG && k !== 'fe_habilitada' && (['licencia', 'nombre_gym'].includes(k) || !lic.bloqueado))
        run('INSERT OR REPLACE INTO config(clave, valor) VALUES (?, ?)', [k, String(v)]);
      anotarActividad('config_guardar', params, d);
    });
    const cfg = getConfig();      // lo que se ve en la pantalla de ingreso (antes de entrar)
    if (cfg.nombre_gym !== N().PUB.nombre || colorActual() !== N().PUB.color) N().ponerPublico({ nombre: cfg.nombre_gym, color: colorActual() }).catch(() => {});
    return { ok: true };
  }, { admin: true, sinTx: true });
  /* el logo va aparte (en "fotos", N° 0) para no agrandar la configuración */
  R('POST', '/api/logo', 'logo_subir', async ({ d }) => {
    const dato = d.imagen || '';
    if (!/^data:image\/png;base64,/.test(dato)) err('El archivo no es una imagen (JPG o PNG)');
    if (dato.length > 900000) err('La imagen es demasiado grande');
    const v = Date.now();
    await N().hacer(() => {
      cargarG();
      run('INSERT OR REPLACE INTO fotos(alumno_id, data) VALUES (0, ?)', [dato]);
      run("INSERT OR REPLACE INTO config(clave, valor) VALUES ('logo_v', ?)", [String(v)]);
      registrarActividad(G.usuario, 'Cambió el logo del gimnasio');
    });
    N().ponerPublico({ logo: dato.length < 300000 ? dato : '' }).catch(() => {});
    return { logo_v: v };
  }, { admin: true, sinTx: true });
  R('DELETE', '/api/logo', 'logo_quitar', async () => {
    await N().hacer(() => {
      cargarG();
      run('DELETE FROM fotos WHERE alumno_id = 0'); run("DELETE FROM config WHERE clave = 'logo_v'");
      registrarActividad(G.usuario, 'Quitó el logo del gimnasio');
    });
    N().ponerPublico({ logo: '' }).catch(() => {});
    return { ok: true };
  }, { admin: true, sinTx: true });
  R('GET', '/api/usuarios', 'usuarios_listar', () => ({
    usuarios: q('SELECT u.id, u.usuario, u.nombre, u.rol, u.activo, u.permisos, u.profesor_id, u.solo_sus_alumnos, p.nombre AS profesor, (SELECT MAX(fecha) FROM actividad x WHERE x.usuario = u.usuario) AS ultima FROM usuarios u LEFT JOIN profesores p ON p.id = u.profesor_id ORDER BY u.rol, u.usuario'),
    permisos: PERMISOS.map(([k, grupo, t]) => ({ k, grupo, t })), presets: { Profesor: PRESET_PROFESOR, 'Recepción': PRESET_RECEPCION },
  }), { admin: true });
  /* usuarios: además de la fila, cada uno tiene su cuenta en la nube (mail interno) y su permiso de entrada (miembros) */
  R('POST', '/api/usuarios', 'usuario_guardar', async ({ d }) => {
    const usuario = strip(d.usuario).toLowerCase();
    if (!usuario) err('Indicá el nombre de usuario');
    if (!usuario.includes('@') && !/^[a-z0-9._-]+$/.test(N().slug(usuario)) ) err('El usuario sólo puede tener letras, números, punto o guion');
    if (!usuario.includes('@') && N().slug(usuario) !== usuario) err('Escribí el usuario sin espacios ni acentos (por ejemplo: recepcion, juan.perez)');
    const rol = d.rol === 'ADMIN' ? 'ADMIN' : 'USUARIO';
    const validos = new Set(PERMISOS.map(p => p[0]));
    const permisos = rol !== 'ADMIN' ? (d.permisos || []).filter(k => validos.has(k)).join(',') : '';
    const profId = esDigitos(d.profesor_id) ? int(d.profesor_id) : null;
    const solo = rol !== 'ADMIN' && d.solo_sus_alumnos ? 1 : 0;
    if (solo && !profId) err('Para que vea sólo sus alumnos, elegí a qué profesor corresponde el usuario');
    const activo = d.activo === undefined ? 1 : (d.activo ? 1 : 0);
    const otro = q1('SELECT id FROM usuarios WHERE usuario = ? AND id != ?', [usuario, int(d.id || 0)]);
    if (otro) err('Ese nombre de usuario ya existe');
    let fila = d.id ? q1('SELECT * FROM usuarios WHERE id = ?', [int(d.id)]) : null;
    if (d.id && !fila) err('El usuario no existe');
    if (fila && fila.id === G.id && (rol !== 'ADMIN' || !activo)) err('No podés quitarte el rol de administrador ni desactivarte a vos mismo');
    if (fila && fila.usuario !== usuario && fila.usuario.includes('@')) err('El usuario principal (el mail) no se puede renombrar');
    if (!fila && usuario.includes('@')) err('Para los empleados usá un nombre de usuario (sin @). El mail es sólo para la cuenta principal.');
    // cuenta en la nube (sólo si es nuevo o si le cambian la contraseña)
    let cuenta = null;
    if (!fila) { if ((d.clave || '').length < 6) err('La contraseña debe tener al menos 6 letras o números'); cuenta = await N().crearUsuarioNube(usuario, d.clave); }
    else if (d.clave) {
      if (fila.usuario.includes('@')) err('La contraseña de la cuenta principal (el mail) se cambia en "Cambiar mi contraseña" o con "¿Olvidaste la contraseña?" en el ingreso.');
      if (d.clave.length < 6) err('La contraseña debe tener al menos 6 letras o números');
      cuenta = await N().crearUsuarioNube(usuario, d.clave);      // contraseña nueva = cuenta nueva (la vieja deja de servir)
    }
    const uidViejo = fila && fila.uid, uid = cuenta ? cuenta.uid : (fila && fila.uid), email = cuenta ? cuenta.email : (fila && fila.email_auth);
    await N().ponerMiembro(uid, { usuario, rol, activo: !!activo });
    if (uidViejo && uidViejo !== uid) await N().ponerMiembro(uidViejo, null);
    if (!usuario.includes('@')) { await N().ponerLogin(usuario, activo ? email : null); if (fila && fila.usuario !== usuario) await N().ponerLogin(fila.usuario, null); }
    await N().hacer(() => {
      cargarG();
      if (fila) {
        run('UPDATE usuarios SET usuario = ?, nombre = ?, rol = ?, activo = ?, permisos = ?, profesor_id = ?, solo_sus_alumnos = ?, uid = ?, email_auth = ? WHERE id = ?',
          [usuario, d.nombre || '', rol, activo, permisos, profId, solo, uid, email, fila.id]);
      } else run('INSERT INTO usuarios(usuario, nombre, rol, permisos, profesor_id, solo_sus_alumnos, uid, email_auth) VALUES (?,?,?,?,?,?,?,?)', [usuario, d.nombre || '', rol, permisos, profId, solo, uid, email]);
      registrarActividad(G.usuario, ACCIONES.usuario_guardar, `usuario: ${usuario}`);
    });
    return { ok: true };
  }, { admin: true, sinTx: true });
  R('DELETE', '/api/usuarios/<int:uid>', 'usuario_borrar', async ({ params }) => {
    if (params.uid === G.id) err('No podés eliminar el usuario con el que estás trabajando');
    const u = q1('SELECT * FROM usuarios WHERE id = ?', [params.uid]); if (!u) err('El usuario no existe');
    if (u.rol === 'ADMIN' && !val("SELECT COUNT(*) FROM usuarios WHERE rol = 'ADMIN' AND activo = 1 AND id != ?", [params.uid])) err('No se puede eliminar el único administrador');
    if (u.uid) await N().ponerMiembro(u.uid, null);
    if (!u.usuario.includes('@')) await N().ponerLogin(u.usuario, null);
    await N().hacer(() => { cargarG(); run('DELETE FROM usuarios WHERE id = ?', [params.uid]); registrarActividad(G.usuario, 'ELIMINÓ el usuario', u.usuario); });
    return { ok: true };
  }, { admin: true, sinTx: true });

  /* ---------------------------------------------------------------- importar alumnos (CSV) */
  function leerCSV(texto, sep) {
    const filas = []; let fila = [], campo = '', comillas = false;
    for (let i = 0; i < texto.length; i++) {
      const c = texto[i];
      if (comillas) { if (c === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false; } else campo += c; }
      else if (c === '"') comillas = true;
      else if (c === sep) { fila.push(campo); campo = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && texto[i + 1] === '\n') i++; fila.push(campo); filas.push(fila); fila = []; campo = ''; }
      else campo += c;
    }
    if (campo !== '' || fila.length) { fila.push(campo); filas.push(fila); }
    return filas.filter(f => f.some(x => x.trim() !== ''));
  }
  R('POST', '/api/importar/alumnos', 'importar_alumnos', async ({ archivo }) => {
    if (!archivo) err('Elegí un archivo CSV');
    const texto = archivo.texto.replace(/^﻿/, '');
    const sep = (texto.split(';').length > texto.split(',').length) ? ';' : ',';
    const filas = leerCSV(texto, sep); if (!filas.length) err('El archivo está vacío');
    const titulos = filas.shift();
    const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
    const alias = { nombre: ['nombre', 'nombreyapellido', 'apellidoynombre', 'alumno', 'socio'], documento: ['documento', 'dni', 'doc'], telefono: ['telefono', 'celular', 'tel', 'whatsapp'],
      email: ['email', 'mail', 'correo'], fecha_nac: ['fechanac', 'nacimiento', 'fechadenacimiento'], vencimiento: ['vencimiento', 'vence'], numero: ['numero', 'nro', 'nsocio', 'nrosocio', 'numerodesocio'] };
    const mapa = {};
    titulos.forEach((c, i) => { for (const [k, al] of Object.entries(alias)) if (al.includes(norm(c)) && !(k in mapa)) mapa[k] = i; });
    if (!('nombre' in mapa)) err("El archivo necesita una columna 'nombre'");
    const fecha = s => { s = strip(s); let m;
      if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) return aFecha(s) !== null ? s : '';
      if ((m = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/.exec(s))) { let y = +m[3]; if (m[3].length === 2) y += y < 69 ? 2000 : 1900; const t = `${y}-${dos(m[2])}-${dos(m[1])}`; return aFecha(t) !== null ? t : ''; }
      return ''; };
    const v = (r, k) => k in mapa ? strip(r[mapa[k]]) : '';
    const trabajar = () => {
      let nuevos = 0, repetidos = 0;
      for (const r of filas) {
        const nombre = v(r, 'nombre'); if (!nombre) continue;
        const doc = v(r, 'documento').split('').filter(ch => /[\p{L}\p{N}]/u.test(ch)).join('');
        if (doc && q1('SELECT 1 AS x FROM alumnos WHERE documento = ?', [doc])) { repetidos++; continue; }
        let nro = v(r, 'numero'); nro = esDigitos(nro) && !q1('SELECT 1 AS x FROM alumnos WHERE id = ?', [int(nro)]) ? int(nro) : null;
        run('INSERT INTO alumnos(id, nombre, documento, telefono, email, fecha_nac, vencimiento, fecha_alta) VALUES (?,?,?,?,?,?,?,?)', [nro, nombre, doc, v(r, 'telefono'), v(r, 'email'), fecha(v(r, 'fecha_nac')), fecha(v(r, 'vencimiento')), hoy()]);
        nuevos++;
      }
      registrarActividad(G.usuario, ACCIONES.importar_alumnos, `nuevos: ${nuevos}`);
      return { nuevos, repetidos, columnas: Object.fromEntries(Object.entries(mapa).map(([k, i]) => [k, titulos[i]])) };
    };
    return filas.length > 300 ? N().subirTodo(() => { cargarG(); return trabajar(); }) : N().hacer(() => { cargarG(); return trabajar(); });
  }, { admin: true, sinTx: true });


  /* ---------------------------------------------------------------- términos */
  R('GET', '/api/legal', 'legal_ver', ({ cfg }) => ({ version: LEGAL_VERSION, aceptado: legalAceptado(cfg), fecha: cfg.legal_fecha || '', usuario: cfg.legal_usuario || '', admin: G.rol === 'ADMIN', textos: window.PLANTILLAS.textosLegales() }));
  R('POST', '/api/legal/aceptar', 'legal_aceptar', ({ d }) => {
    if (G.rol !== 'ADMIN') return { error: 'Los términos los tiene que aceptar un usuario ADMINISTRADOR', __status: 403 };
    if (!d.acepto) return { error: 'Tildá la casilla "Leí y acepto" para seguir', __status: 400 };
    const a = ahora();
    [['legal_version', LEGAL_VERSION], ['legal_fecha', a], ['legal_usuario', G.usuario]].forEach(([k, v]) => run('INSERT OR REPLACE INTO config(clave, valor) VALUES (?, ?)', [k, v]));
    registrarActividad(G.usuario, 'Aceptó los términos de uso y el aviso de privacidad', 'Versión ' + LEGAL_VERSION);
    return { ok: true, version: LEGAL_VERSION, fecha: a };
  });

  /* ---------------------------------------------------------------- informes (están en informes_srv.js) */
  window.SERVIDOR = {
    atender, inicializar, R, RUTAS, ErrorNegocio, err, q, q1, val, run, hoy, ahora, aFecha, iso, hoyN, r2, ar, int, strip, esDigitos, getConfig,
    estadoAlumno, cajaResumen, cajaPeriodo, MEDIO_TXT, SQL_ALU, filtroAlumnos, fp, fpc, puede, PROF: () => PROF(), G: () => G, cargarG, chequearAlumno,
    MODULO_VENTAS, colorActual, fotoAlumno, logo: () => val('SELECT data FROM fotos WHERE alumno_id = 0') || '', estadoLicencia, registrarActividad, LEGAL_VERSION, PERMISOS, DEFAULT_CONFIG, weekday,
  };
})();
