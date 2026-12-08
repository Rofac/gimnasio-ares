/* Pasar los datos del Sistema Gimnasio de PC (archivo gimnasio.db) a la nube.
   Se copian las tablas tal cual (mismos números de socio, cobros, cajas). No se pasan: usuarios (las contraseñas de la PC no sirven
   en la nube), registro de actividad, licencia ni las fotos (en la PC están en archivos aparte). */
(function () {
  'use strict';
  const TABLAS = ['actividades', 'abonos', 'profesores', 'beneficios', 'alumnos', 'cobros', 'cobro_pagos', 'asistencias', 'profesor_asistencias', 'liquidaciones',
    'clases', 'reservas', 'productos', 'proveedores', 'ventas', 'venta_items', 'compras', 'compra_items', 'turnos_caja', 'caja_movimientos', 'avisos',
    'avisos_enviados', 'premios', 'puntos_mov', 'rutinas', 'rutina_ejercicios'];
  const NO_CONFIG = new Set(['licencia', 'prueba_inicio', 'prueba_ultima', 'legal_version', 'legal_fecha', 'legal_usuario', 'fe_habilitada', 'logo', 'logo_v']);

  async function importar(bytes, diasAsistencias) {
    const S = window.SERVIDOR, N = window.NUBE;
    S.cargarG(); if (S.G().rol !== 'ADMIN') throw new Error('Esto lo puede hacer sólo un ADMINISTRADOR');
    let src;
    try { src = new N.SQL.Database(bytes); src.exec('SELECT 1 FROM alumnos LIMIT 1'); }
    catch (e) { throw new Error('Ese archivo no es una base del Sistema Gimnasio (gimnasio.db)'); }
    const leer = (sql, p = []) => { const st = src.prepare(sql); st.bind(p); const out = []; while (st.step()) out.push(st.getAsObject()); st.free(); return out; };
    const tablasSrc = new Set(leer("SELECT name FROM sqlite_master WHERE type = 'table'").map(r => r.name));
    if (S.val('SELECT COUNT(*) FROM alumnos')) { src.close(); throw new Error('En la nube ya hay alumnos cargados. Pasar los datos de la PC se puede hacer sólo con el gimnasio vacío.'); }
    const desde = diasAsistencias ? S.iso(S.hoyN() - diasAsistencias) : '';
    try {
      return await N.subirTodo(() => {
        S.cargarG();
        const cuenta = {};
        if (S.val('SELECT COUNT(*) FROM cobros') === 0) { S.run('DELETE FROM actividades'); S.run('DELETE FROM abonos'); }   // los de ejemplo
        for (const t of TABLAS) {
          if (!tablasSrc.has(t)) continue;
          const cols = N.columnas(t), filas = t === 'asistencias' && desde ? leer('SELECT * FROM asistencias WHERE fecha >= ?', [desde]) : leer(`SELECT * FROM ${t}`);
          for (const f of filas) {
            if (t === 'alumnos') f.foto = '';
            const ks = Object.keys(f).filter(k => cols.includes(k));
            S.run(`INSERT OR REPLACE INTO ${t}(${ks.join(',')}) VALUES (${ks.map(() => '?').join(',')})`, ks.map(k => f[k]));
          }
          cuenta[t] = filas.length;
        }
        for (const r of leer('SELECT clave, valor FROM config')) if (!NO_CONFIG.has(r.clave)) S.run('INSERT OR REPLACE INTO config(clave, valor) VALUES (?, ?)', [r.clave, r.valor]);
        S.registrarActividad(S.G().usuario, 'Pasó los datos del programa de PC a la nube', `${cuenta.alumnos || 0} alumnos, ${cuenta.cobros || 0} cobros`);
        return { cuenta, resumen: `${cuenta.alumnos || 0} alumnos, ${cuenta.cobros || 0} cobros, ${cuenta.asistencias || 0} asistencias, ${cuenta.turnos_caja || 0} cajas, ${cuenta.rutinas || 0} rutinas y ${cuenta.profesores || 0} profesores.` };
      });
    } finally { src.close(); }
  }
  window.IMPORTAR_PC = { importar };
})();
