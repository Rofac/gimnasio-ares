/* RoFac · Gimnasio en la nube — MOTOR
   El programa es el mismo que el de la PC (mismas pantallas y reglas). Lo que cambia es dónde viven los datos:
   - Cada equipo (tablet, celular, notebook) tiene una copia de la base (SQLite dentro del navegador, sql.js) guardada en el equipo.
   - La copia "oficial" está en Firebase (Firestore) del gimnasio: gimnasios/{GIMNASIO}.
     · El documento del gimnasio lleva el número de revisión (rev) y los últimos números usados de cada tabla (seq).
     · Las filas van agrupadas de a 50 en documentos  gimnasios/{GIMNASIO}/filas/{tabla}~{grupo}  (así se lee poco y se gasta poco).
   - Cada cosa que se guarda (cobrar, cargar un alumno, un ingreso por DNI) es UNA transacción: si otro equipo guardó algo
     justo antes, primero se trae lo nuevo y se vuelve a hacer. Así nunca se pisan los datos ni se repiten los números.
   - Cuando otro equipo guarda algo, este equipo se entera solo (escucha el documento del gimnasio) y baja sólo lo que cambió.
   - Sin internet se puede MIRAR todo (con lo último que bajó), pero no se puede guardar.
   Pruebas sin Firebase: si nube/config.js no tiene la apiKey, usa una "nube de mentira" dentro del navegador (modo prueba). */
(function () {
  'use strict';
  const CFG = window.CONFIG_NUBE || {};
  const GID = String(CFG.gimnasio || 'mi-gimnasio').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const REAL = !!(CFG.apiKey && CFG.apiKey !== 'PEGAR_AQUI');
  const VER_FB = '10.12.2';
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

  /* ============================================================ esquema (igual al de la PC: db.py + migraciones) */
  const SCHEMA = `
CREATE TABLE IF NOT EXISTS config (clave TEXT PRIMARY KEY, valor TEXT);
CREATE TABLE IF NOT EXISTS usuarios (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario TEXT UNIQUE NOT NULL, nombre TEXT DEFAULT '', clave TEXT DEFAULT '',
  rol TEXT DEFAULT 'USUARIO', activo INTEGER DEFAULT 1, permisos TEXT DEFAULT '', profesor_id INTEGER, solo_sus_alumnos INTEGER DEFAULT 0,
  uid TEXT DEFAULT '', email_auth TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS actividades (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, color TEXT DEFAULT '#3b82f6', activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS abonos (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, precio REAL DEFAULT 0, duracion INTEGER DEFAULT 1,
  duracion_tipo TEXT DEFAULT 'MESES', clases INTEGER DEFAULT 0, actividad_id INTEGER, activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS profesores (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, documento TEXT DEFAULT '', telefono TEXT DEFAULT '',
  email TEXT DEFAULT '', especialidad TEXT DEFAULT '', valor_hora REAL DEFAULT 0, porcentaje REAL DEFAULT 0, activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS beneficios (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, tipo TEXT DEFAULT 'PORCENTAJE', valor REAL DEFAULT 0,
  descripcion TEXT DEFAULT '', activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS alumnos (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, documento TEXT DEFAULT '', fecha_nac TEXT DEFAULT '',
  sexo TEXT DEFAULT '', telefono TEXT DEFAULT '', email TEXT DEFAULT '', domicilio TEXT DEFAULT '', contacto_emergencia TEXT DEFAULT '',
  apto_medico_vto TEXT DEFAULT '', observaciones TEXT DEFAULT '', abono_id INTEGER, profesor_id INTEGER, beneficio_id INTEGER, rutina_id INTEGER,
  vencimiento TEXT DEFAULT '', clases_restantes INTEGER DEFAULT 0, saldo REAL DEFAULT 0, puntos INTEGER DEFAULT 0, fecha_alta TEXT DEFAULT '',
  activo INTEGER DEFAULT 1, foto TEXT DEFAULT '', borrado INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_alu_doc ON alumnos(documento);
CREATE INDEX IF NOT EXISTS idx_alu_nom ON alumnos(nombre);
CREATE TABLE IF NOT EXISTS cobros (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, tipo TEXT DEFAULT 'CUOTA', alumno_id INTEGER NOT NULL,
  abono_id INTEGER, profesor_id INTEGER, concepto TEXT DEFAULT '', periodo_desde TEXT DEFAULT '', periodo_hasta TEXT DEFAULT '', importe REAL DEFAULT 0,
  descuento REAL DEFAULT 0, recargo REAL DEFAULT 0, total REAL DEFAULT 0, medio TEXT DEFAULT 'EFECTIVO', operador TEXT DEFAULT '', turno_id INTEGER,
  observacion TEXT DEFAULT '', venc_anterior TEXT DEFAULT '', clases_anterior INTEGER DEFAULT 0, abono_anterior INTEGER, estado TEXT DEFAULT 'ACTIVO',
  eliminado_fecha TEXT DEFAULT '', eliminado_por TEXT DEFAULT '', eliminado_motivo TEXT DEFAULT '', eliminado_turno_id INTEGER,
  cobrado REAL DEFAULT 0, medios TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_cobros_alu ON cobros(alumno_id);
CREATE INDEX IF NOT EXISTS idx_cobros_fecha ON cobros(fecha);
CREATE TABLE IF NOT EXISTS cobro_pagos (id INTEGER PRIMARY KEY AUTOINCREMENT, cobro_id INTEGER NOT NULL, medio TEXT NOT NULL, monto REAL NOT NULL);
CREATE INDEX IF NOT EXISTS idx_cobro_pagos ON cobro_pagos(cobro_id);
CREATE TABLE IF NOT EXISTS asistencias (id INTEGER PRIMARY KEY AUTOINCREMENT, alumno_id INTEGER NOT NULL, fecha TEXT NOT NULL, origen TEXT DEFAULT 'ACCESO',
  resultado TEXT DEFAULT 'OK', motivo TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_asis ON asistencias(alumno_id, fecha);
CREATE INDEX IF NOT EXISTS idx_asis_fecha ON asistencias(fecha);
CREATE TABLE IF NOT EXISTS profesor_asistencias (id INTEGER PRIMARY KEY AUTOINCREMENT, profesor_id INTEGER NOT NULL, entrada TEXT NOT NULL,
  salida TEXT DEFAULT '', horas REAL DEFAULT 0, observacion TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS liquidaciones (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, profesor_id INTEGER NOT NULL, desde TEXT, hasta TEXT,
  horas REAL DEFAULT 0, valor_hora REAL DEFAULT 0, monto_horas REAL DEFAULT 0, base_porcentaje REAL DEFAULT 0, porcentaje REAL DEFAULT 0,
  monto_porcentaje REAL DEFAULT 0, extras REAL DEFAULT 0, descuentos REAL DEFAULT 0, total REAL DEFAULT 0, observacion TEXT DEFAULT '',
  pagada INTEGER DEFAULT 0, operador TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS clases (id INTEGER PRIMARY KEY AUTOINCREMENT, actividad_id INTEGER, profesor_id INTEGER, dia_semana INTEGER NOT NULL,
  hora_inicio TEXT NOT NULL, hora_fin TEXT DEFAULT '', cupo INTEGER DEFAULT 20, activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS reservas (id INTEGER PRIMARY KEY AUTOINCREMENT, clase_id INTEGER NOT NULL, alumno_id INTEGER NOT NULL, fecha TEXT NOT NULL,
  creada TEXT DEFAULT '', estado TEXT DEFAULT 'RESERVADA');
CREATE TABLE IF NOT EXISTS productos (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT DEFAULT '', descripcion TEXT NOT NULL, rubro TEXT DEFAULT '',
  costo REAL DEFAULT 0, precio REAL DEFAULT 0, stock REAL DEFAULT 0, stock_minimo REAL DEFAULT 0, activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS proveedores (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, cuit TEXT DEFAULT '', telefono TEXT DEFAULT '', activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS ventas (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, alumno_id INTEGER, total REAL DEFAULT 0, medio TEXT DEFAULT 'EFECTIVO',
  operador TEXT DEFAULT '', turno_id INTEGER, estado TEXT DEFAULT 'EMITIDA', anulada_turno_id INTEGER);
CREATE TABLE IF NOT EXISTS venta_items (id INTEGER PRIMARY KEY AUTOINCREMENT, venta_id INTEGER NOT NULL, producto_id INTEGER, descripcion TEXT, cantidad REAL, precio REAL, total REAL);
CREATE TABLE IF NOT EXISTS compras (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, proveedor_id INTEGER, comprobante TEXT DEFAULT '', total REAL DEFAULT 0,
  pagada_caja INTEGER DEFAULT 0, operador TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS compra_items (id INTEGER PRIMARY KEY AUTOINCREMENT, compra_id INTEGER NOT NULL, producto_id INTEGER NOT NULL, cantidad REAL, costo REAL);
CREATE TABLE IF NOT EXISTS turnos_caja (id INTEGER PRIMARY KEY AUTOINCREMENT, apertura TEXT NOT NULL, cierre TEXT, operador_apertura TEXT DEFAULT '',
  operador_cierre TEXT DEFAULT '', fondo_inicial REAL DEFAULT 0, estado TEXT DEFAULT 'ABIERTA', efectivo_esperado REAL, efectivo_contado REAL,
  diferencia REAL, observacion TEXT DEFAULT '', resumen TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS caja_movimientos (id INTEGER PRIMARY KEY AUTOINCREMENT, turno_id INTEGER NOT NULL, fecha TEXT NOT NULL, tipo TEXT NOT NULL,
  concepto TEXT NOT NULL, importe REAL NOT NULL, operador TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS avisos (id INTEGER PRIMARY KEY AUTOINCREMENT, titulo TEXT NOT NULL, mensaje TEXT DEFAULT '', desde TEXT DEFAULT '', hasta TEXT DEFAULT '',
  en_acceso INTEGER DEFAULT 1, activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS avisos_enviados (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, alumno_id INTEGER, tipo TEXT, mensaje TEXT, operador TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS premios (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, puntos INTEGER NOT NULL, activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS puntos_mov (id INTEGER PRIMARY KEY AUTOINCREMENT, alumno_id INTEGER NOT NULL, fecha TEXT NOT NULL, puntos INTEGER NOT NULL,
  motivo TEXT DEFAULT '', operador TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS actividad (id INTEGER PRIMARY KEY AUTOINCREMENT, fecha TEXT NOT NULL, usuario TEXT NOT NULL, accion TEXT NOT NULL, detalle TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_act ON actividad(usuario, fecha);
CREATE TABLE IF NOT EXISTS rutinas (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, objetivo TEXT DEFAULT '', nivel TEXT DEFAULT '',
  observaciones TEXT DEFAULT '', activo INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS rutina_ejercicios (id INTEGER PRIMARY KEY AUTOINCREMENT, rutina_id INTEGER NOT NULL, dia TEXT DEFAULT 'Día 1', orden INTEGER DEFAULT 0,
  ejercicio TEXT NOT NULL, series TEXT DEFAULT '', repeticiones TEXT DEFAULT '', carga TEXT DEFAULT '', descanso TEXT DEFAULT '', notas TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS fotos (alumno_id INTEGER PRIMARY KEY, data TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS _local (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS _cambios (tabla TEXT, rid TEXT);
CREATE TABLE IF NOT EXISTS _flags (k TEXT PRIMARY KEY, v INTEGER);
INSERT OR IGNORE INTO _flags(k, v) VALUES ('aplicando', 0);`;

  /* tablas que viajan a la nube, con su clave y cuántas filas van en cada documento */
  const TABLAS = ['config', 'usuarios', 'actividades', 'abonos', 'profesores', 'beneficios', 'alumnos', 'cobros', 'cobro_pagos', 'asistencias',
    'profesor_asistencias', 'liquidaciones', 'clases', 'reservas', 'productos', 'proveedores', 'ventas', 'venta_items', 'compras', 'compra_items',
    'turnos_caja', 'caja_movimientos', 'avisos', 'avisos_enviados', 'premios', 'puntos_mov', 'actividad', 'rutinas', 'rutina_ejercicios', 'fotos'];
  const PK = t => t === 'config' ? 'clave' : t === 'fotos' ? 'alumno_id' : 'id';
  const GRUPO = t => t === 'fotos' ? 1 : t === 'turnos_caja' ? 10 : 50;
  const grupoDe = (t, rid) => t === 'config' ? 0 : Math.floor(Number(rid) / GRUPO(t));
  const docId = (t, g) => t + '~' + g;

  /* ============================================================ base local (sql.js) */
  let SQL = null, db = null, COLS = {};
  const norm = v => v === undefined ? null : v === true ? 1 : v === false ? 0 : v;
  function q(sql, p = []) {
    const st = db.prepare(sql);
    try { st.bind(p.map(norm)); const out = []; while (st.step()) out.push(st.getAsObject()); return out; } finally { st.free(); }
  }
  const q1 = (sql, p) => q(sql, p)[0] || null;
  const val = (sql, p) => { const r = q1(sql, p); return r ? r[Object.keys(r)[0]] : null; };
  function run(sql, p = []) {
    db.run(sql, p.map(norm));
    const ch = db.getRowsModified();
    return { lastrowid: val('SELECT last_insert_rowid() AS i'), changes: ch };
  }
  function columnas(t) { if (!COLS[t]) COLS[t] = q(`PRAGMA table_info(${t})`).map(r => r.name); return COLS[t]; }

  function prepararBase() {
    db.exec(SCHEMA);
    // migraciones automáticas (si una versión vieja de la base no tiene alguna columna, se agrega sin tocar los datos)
    const SQLT = SCHEMA.split(';').filter(s => /CREATE TABLE/.test(s));
    for (const s of SQLT) {
      const m = s.match(/CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*)\)\s*$/); if (!m) continue;
      const t = m[1]; COLS[t] = null; const hay = columnas(t);
      const defs = m[2].split(/,(?![^(]*\))/).map(x => x.trim()).filter(x => /^\w+\s/.test(x) && !/^(PRIMARY|UNIQUE)/i.test(x));
      for (const d of defs) {
        const nom = d.split(/\s+/)[0];
        if (!hay.includes(nom) && !/PRIMARY KEY/i.test(d)) { db.exec(`ALTER TABLE ${t} ADD COLUMN ${d.replace(/NOT NULL/i, '')}`); COLS[t] = null; }
      }
    }
    for (const t of TABLAS) {
      const pk = PK(t);
      for (const [ev, ref] of [['INSERT', 'NEW'], ['UPDATE', 'NEW'], ['DELETE', 'OLD']]) {
        db.exec(`CREATE TRIGGER IF NOT EXISTS _tr_${t}_${ev} AFTER ${ev} ON ${t} WHEN (SELECT v FROM _flags WHERE k='aplicando') = 0
          BEGIN INSERT INTO _cambios(tabla, rid) VALUES ('${t}', ${ref}.${pk}); END;`);
        if (ev === 'UPDATE' && pk !== 'clave')   // si cambia la clave de la fila, también se anota la vieja
          db.exec(`CREATE TRIGGER IF NOT EXISTS _tr_${t}_UPDK AFTER UPDATE OF ${pk} ON ${t} WHEN (SELECT v FROM _flags WHERE k='aplicando') = 0
            BEGIN INSERT INTO _cambios(tabla, rid) VALUES ('${t}', OLD.${pk}); END;`);
      }
    }
    COLS = {};
  }
  const local = (k, v) => { if (v === undefined) return val('SELECT v FROM _local WHERE k = ?', [k]); run('INSERT OR REPLACE INTO _local(k, v) VALUES (?, ?)', [k, String(v)]); };

  /* ---------------- guardar la base en el equipo (IndexedDB) */
  const IDB = {
    abrir() { return new Promise((ok, no) => { const r = indexedDB.open('rofac_gimnasio_nube', 1); r.onupgradeneeded = () => r.result.createObjectStore('bases'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); },
    async leer(k) { const d = await this.abrir(); return new Promise(ok => { const t = d.transaction('bases').objectStore('bases').get(k); t.onsuccess = () => ok(t.result || null); t.onerror = () => ok(null); }); },
    async escribir(k, v) { const d = await this.abrir(); return new Promise(ok => { const t = d.transaction('bases', 'readwrite'); t.objectStore('bases').put(v, k); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }); },
    async borrar(k) { const d = await this.abrir(); return new Promise(ok => { const t = d.transaction('bases', 'readwrite'); t.objectStore('bases').delete(k); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }); },
  };
  const CLAVE_IDB = 'gym:' + GID + (REAL ? '' : ':prueba');
  let tGuardar = null;
  function guardarPronto(ms = 1500) { clearTimeout(tGuardar); tGuardar = setTimeout(guardarYa, ms); }
  async function guardarYa() { clearTimeout(tGuardar); tGuardar = null; if (db && !EN_TX) { try { await IDB.escribir(CLAVE_IDB, db.export()); } catch (e) {} } }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && tGuardar) guardarYa(); });

  /* ============================================================ la nube: Firebase de verdad */
  let fb = null;
  async function cargarFirebase() {
    if (fb) return fb;
    const [appM, authM, fsM] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${VER_FB}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${VER_FB}/firebase-auth.js`),
      import(`https://www.gstatic.com/firebasejs/${VER_FB}/firebase-firestore.js`)]);
    const conf = { apiKey: CFG.apiKey, authDomain: CFG.authDomain, projectId: CFG.projectId, storageBucket: CFG.storageBucket,
      messagingSenderId: CFG.messagingSenderId, appId: CFG.appId };
    const app = appM.initializeApp(conf);
    const auth = authM.getAuth(app); auth.languageCode = 'es';
    try { await authM.setPersistence(auth, authM.indexedDBLocalPersistence); } catch (e) { try { await authM.setPersistence(auth, authM.browserLocalPersistence); } catch (e2) {} }
    fb = { appM, authM, fsM, app, auth, conf, db: fsM.getFirestore(app) };
    return fb;
  }
  const conTiempo = (p, ms, msg) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error(msg || 'No hay conexión con la nube'), { code: 'tiempo' })), ms))]);
  const MSG_AUTH = {
    'auth/invalid-email': 'Ese mail no está bien escrito.', 'auth/missing-password': 'Escribí la contraseña.',
    'auth/weak-password': 'La contraseña tiene que tener por lo menos 6 letras o números.',
    'auth/email-already-in-use': 'Ya hay una cuenta con ese mail.', 'auth/invalid-credential': 'Usuario o contraseña incorrectos.',
    'auth/wrong-password': 'Usuario o contraseña incorrectos.', 'auth/user-not-found': 'Usuario o contraseña incorrectos.',
    'auth/too-many-requests': 'Muchos intentos seguidos. Esperá unos minutos y probá de nuevo.',
    'auth/network-request-failed': 'No hay internet. Conectate y probá de nuevo.', 'auth/user-disabled': 'Ese usuario está desactivado.',
    'auth/requires-recent-login': 'Por seguridad, salí y volvé a entrar antes de cambiar la contraseña.',
    'permission-denied': 'No tenés permiso para entrar a este gimnasio.', 'unavailable': 'No hay conexión con la nube. Revisá internet.',
  };
  const errorLindo = e => { const x = new Error(MSG_AUTH[e && e.code] || (e && e.message) || 'No se pudo. Probá de nuevo.'); x.code = e && e.code; return x; };

  const B_REAL = {
    async iniciar() {
      const f = await conTiempo(cargarFirebase(), 12000, 'No se pudo conectar con la nube. Revisá internet.');
      return new Promise(ok => { const fin = f.authM.onAuthStateChanged(f.auth, u => { fin(); ok(u ? { uid: u.uid, email: u.email } : null); }); });
    },
    async entrar(email, clave) { const f = await cargarFirebase(); try { const r = await f.authM.signInWithEmailAndPassword(f.auth, email, clave); return { uid: r.user.uid, email: r.user.email }; } catch (e) { throw errorLindo(e); } },
    async crearCuenta(email, clave) { const f = await cargarFirebase(); try { const r = await f.authM.createUserWithEmailAndPassword(f.auth, email, clave); return { uid: r.user.uid, email: r.user.email }; } catch (e) { throw errorLindo(e); } },
    async crearOtro(email, clave) {       // usuario de un empleado: se crea con una "segunda" conexión para no cerrar la sesión del administrador
      const f = await cargarFirebase();
      const nom = 'alta' + Date.now();
      const app2 = f.appM.initializeApp(f.conf, nom), a2 = f.authM.getAuth(app2);
      try { const r = await f.authM.createUserWithEmailAndPassword(a2, email, clave); const uid = r.user.uid; await f.authM.signOut(a2); return uid; }
      catch (e) { throw errorLindo(e); } finally { try { await f.appM.deleteApp(app2); } catch (e) {} }
    },
    async olvide(email) { const f = await cargarFirebase(); try { await f.authM.sendPasswordResetEmail(f.auth, email); } catch (e) { throw errorLindo(e); } },
    async cambiarMiClave(actual, nueva) {
      const f = await cargarFirebase(); const u = f.auth.currentUser;
      try { await f.authM.reauthenticateWithCredential(u, f.authM.EmailAuthProvider.credential(u.email, actual)); }
      catch (e) { throw new Error('La contraseña actual no es correcta'); }
      try { await f.authM.updatePassword(u, nueva); } catch (e) { throw errorLindo(e); }
    },
    async salir() { const f = await cargarFirebase(); await f.authM.signOut(f.auth); },
    ref(...p) { return fb.fsM.doc(fb.db, ...p); },
    async leerDoc(...p) { try { const s = await conTiempo(fb.fsM.getDoc(this.ref(...p)), 15000); return s.exists() ? s.data() : null; } catch (e) { throw errorLindo(e); } },
    async ponerDoc(datos, ...p) { try { await fb.fsM.setDoc(this.ref(...p), datos); } catch (e) { throw errorLindo(e); } },
    async borrarDoc(...p) { try { await fb.fsM.deleteDoc(this.ref(...p)); } catch (e) { throw errorLindo(e); } },
    async crearGimnasio(datos) { await this.ponerDoc(Object.assign({}, datos, { creado: fb.fsM.serverTimestamp() }), 'gimnasios', GID); },
    async traerDesde(rev) {
      const F = fb.fsM;
      const s = await conTiempo(F.getDocs(F.query(F.collection(fb.db, 'gimnasios', GID, 'filas'), F.where('_r', '>', rev))), 60000, 'La nube tardó demasiado en responder');
      return s.docs.map(d => d.data());
    },
    escucharGym(cb) { const F = fb.fsM; return F.onSnapshot(this.ref('gimnasios', GID), s => { if (s.exists()) cb(s.data()); }, () => {}); },
    async transaccion(fn) {       // fn(gym) -> { docs: [{id, data}], gym: {...cambios} }
      const F = fb.fsM, gref = this.ref('gimnasios', GID);
      return F.runTransaction(fb.db, async tx => {
        const s = await tx.get(gref);
        if (!s.exists()) throw new Error('El gimnasio no existe en la nube');
        const plan = fn(s.data());
        for (const d of plan.docs) tx.set(this.ref('gimnasios', GID, 'filas', d.id), d.data);
        tx.update(gref, plan.gym);
        return plan;
      }, { maxAttempts: 5 });
    },
    async lote(docs) {            // muchos documentos (importaciones): de a 400
      const F = fb.fsM;
      for (let i = 0; i < docs.length; i += 400) {
        const b = F.writeBatch(fb.db);
        docs.slice(i, i + 400).forEach(d => b.set(this.ref('gimnasios', GID, 'filas', d.id), d.data));
        await b.commit();
      }
    },
    horaServidor(gym) { return gym && gym.creado && gym.creado.toDate ? gym.creado.toDate().toISOString() : ''; },
  };

  /* ============================================================ modo prueba: nube de mentira (localStorage, compartida entre pestañas) */
  const B_SIM = (() => {
    const K = 'simnube:' + GID;
    const leerTodo = () => { try { return JSON.parse(lsGet(K) || '{}'); } catch (e) { return {}; } };
    const guardarTodo = x => lsSet(K, JSON.stringify(x));
    const S = () => { const x = leerTodo(); x.docs = x.docs || {}; x.users = x.users || {}; return x; };
    const claveRuta = p => p.join('/');
    let yo = null;
    try { yo = JSON.parse(lsGet('simnube_yo:' + GID) || 'null'); } catch (e) {}
    const lento = () => new Promise(r => setTimeout(r, 5));
    const fallaRed = () => { if (window.SIM_SIN_RED) throw Object.assign(new Error('No hay conexión con la nube. Revisá internet.'), { code: 'unavailable' }); };
    return {
      async iniciar() { await lento(); return yo; },
      async entrar(email, clave) { await lento(); fallaRed(); const x = S(); const u = x.users[email.toLowerCase()]; if (!u || u.clave !== clave) throw errorLindo({ code: 'auth/invalid-credential' }); yo = { uid: u.uid, email: email.toLowerCase() }; lsSet('simnube_yo:' + GID, JSON.stringify(yo)); return yo; },
      async crearCuenta(email, clave) { const uid = await this.crearOtro(email, clave); yo = { uid, email: email.toLowerCase() }; lsSet('simnube_yo:' + GID, JSON.stringify(yo)); return yo; },
      async crearOtro(email, clave) {
        await lento(); fallaRed(); const x = S(); email = email.toLowerCase();
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw errorLindo({ code: 'auth/invalid-email' });
        if ((clave || '').length < 6) throw errorLindo({ code: 'auth/weak-password' });
        if (x.users[email]) throw errorLindo({ code: 'auth/email-already-in-use' });
        const uid = 'u' + Math.random().toString(16).slice(2, 12); x.users[email] = { clave, uid }; guardarTodo(x); return uid;
      },
      async olvide(email) { await lento(); fallaRed(); if (!S().users[email.toLowerCase()]) throw errorLindo({ code: 'auth/user-not-found' }); window.SIM_MAIL = email; },
      async cambiarMiClave(actual, nueva) { const x = S(); const u = x.users[yo.email]; if (!u || u.clave !== actual) throw new Error('La contraseña actual no es correcta'); if ((nueva || '').length < 6) throw errorLindo({ code: 'auth/weak-password' }); u.clave = nueva; guardarTodo(x); },
      async salir() { yo = null; lsSet('simnube_yo:' + GID, 'null'); },
      async leerDoc(...p) { await lento(); fallaRed(); const d = S().docs[claveRuta(p)]; return d ? JSON.parse(JSON.stringify(d)) : null; },
      async ponerDoc(datos, ...p) { await lento(); fallaRed(); const x = S(); x.docs[claveRuta(p)] = datos; guardarTodo(x); },
      async borrarDoc(...p) { await lento(); fallaRed(); const x = S(); delete x.docs[claveRuta(p)]; guardarTodo(x); },
      async crearGimnasio(datos) { await this.ponerDoc(Object.assign({}, datos, { creado: new Date().toISOString() }), 'gimnasios', GID); },
      async traerDesde(rev) {
        await lento(); fallaRed(); const x = S(), pre = 'gimnasios/' + GID + '/filas/';
        window.SIM_LECTURAS = (window.SIM_LECTURAS || 0);
        const out = Object.entries(x.docs).filter(([k, d]) => k.startsWith(pre) && d._r > rev).map(([, d]) => d);
        window.SIM_LECTURAS += out.length || 1;
        return JSON.parse(JSON.stringify(out));
      },
      escucharGym(cb) {
        let ult = -1;
        const mirar = () => { const g = S().docs['gimnasios/' + GID]; if (g && g.rev !== ult) { ult = g.rev; cb(JSON.parse(JSON.stringify(g))); } };
        window.addEventListener('storage', e => { if (e.key === K) mirar(); });
        const t = setInterval(mirar, 1500); mirar();
        return () => clearInterval(t);
      },
      async transaccion(fn) {
        for (let i = 0; i < 5; i++) {
          await lento(); fallaRed();
          const x = S(), g = x.docs['gimnasios/' + GID];
          if (!g) throw new Error('El gimnasio no existe en la nube');
          const plan = fn(JSON.parse(JSON.stringify(g)));
          const y = S();       // ¿alguien escribió mientras tanto? (simula el reintento de Firestore)
          if ((y.docs['gimnasios/' + GID] || {}).rev !== g.rev) continue;
          for (const d of plan.docs) y.docs['gimnasios/' + GID + '/filas/' + d.id] = d.data;
          const gd = y.docs['gimnasios/' + GID];
          for (const [k, v] of Object.entries(plan.gym)) { if (k.includes('.')) { const [a, b] = k.split('.'); gd[a] = gd[a] || {}; gd[a][b] = v; } else gd[k] = v; }
          window.SIM_ESCRITURAS = (window.SIM_ESCRITURAS || 0) + plan.docs.length + 1;
          guardarTodo(y);
          return plan;
        }
        throw new Error('Demasiados equipos guardando a la vez. Probá de nuevo.');
      },
      async lote(docs) { await lento(); fallaRed(); const x = S(); docs.forEach(d => { x.docs['gimnasios/' + GID + '/filas/' + d.id] = d.data; }); guardarTodo(x); },
      horaServidor(gym) { return gym && gym.creado || ''; },
    };
  })();
  const B = REAL ? B_REAL : B_SIM;

  /* ============================================================ sincronización */
  let colaTx = Promise.resolve();
  let REV = 0, GYM = null, EN_TX = false, sincronizando = null, quitarEscucha = null, ultSync = 0;
  const avisosCambio = [];

  function aplicarDocs(docs) {
    if (!docs.length) return 0;
    run("UPDATE _flags SET v = 1 WHERE k = 'aplicando'");
    let maxR = 0;
    try {
      db.exec('BEGIN');
      for (const d of docs) {
        maxR = Math.max(maxR, d._r || 0);
        const t = d.t; if (!TABLAS.includes(t)) continue;
        const cols = columnas(t), pk = PK(t);
        if (t === 'config') run('DELETE FROM config');
        else { const g = d.g, n = GRUPO(t); run(`DELETE FROM ${t} WHERE ${pk} >= ? AND ${pk} < ?`, [g * n, (g + 1) * n]); }
        for (const fila of Object.values(d.filas || {})) {
          const ks = Object.keys(fila).filter(k => cols.includes(k));
          if (!ks.length) continue;
          run(`INSERT OR REPLACE INTO ${t}(${ks.join(',')}) VALUES (${ks.map(() => '?').join(',')})`, ks.map(k => fila[k]));
        }
      }
      db.exec('COMMIT');
    } catch (e) { try { db.exec('ROLLBACK'); } catch (x) {} throw e; }
    finally { run("UPDATE _flags SET v = 0 WHERE k = 'aplicando'"); }
    return maxR;
  }

  /* la sincronización y los guardados van en fila (nunca dos a la vez sobre la base del equipo) */
  function sincronizar() { const p = colaTx.then(() => sincronizarYa()); colaTx = p.catch(() => {}); return p; }
  async function sincronizarYa() {
    if (sincronizando) return sincronizando;
    sincronizando = (async () => {
      try {
        const docs = await B.traerDesde(REV);
        if (docs.length) {
          const m = aplicarDocs(docs);
          if (m > REV) { REV = m; local('rev', REV); }
          guardarPronto();
          avisosCambio.forEach(f => { try { f(); } catch (e) {} });
        }
        ultSync = Date.now();
      } finally { sincronizando = null; }
    })();
    return sincronizando;
  }

  /* ---------------- guardar en la nube: una transacción por operación */
  function filasDelGrupo(t, g) {
    const pk = PK(t), out = {};
    const rs = t === 'config' ? q('SELECT * FROM config') : q(`SELECT * FROM ${t} WHERE ${pk} >= ? AND ${pk} < ?`, [g * GRUPO(t), (g + 1) * GRUPO(t)]);
    rs.forEach(r => { out[String(r[pk])] = r; });
    return out;
  }
  function planDeCambios(nuevoRev) {
    const grupos = new Map();
    for (const c of q('SELECT DISTINCT tabla, rid FROM _cambios')) {
      if (c.rid === null || c.rid === undefined) continue;
      const g = grupoDe(c.tabla, c.rid); grupos.set(docId(c.tabla, g), [c.tabla, g]);
    }
    const docs = [];
    for (const [id, [t, g]] of grupos) docs.push({ id, data: { t, g, filas: filasDelGrupo(t, g), _r: nuevoRev } });
    return docs;
  }
  const seqLocal = () => { const o = {}; q('SELECT name, seq FROM sqlite_sequence').forEach(r => { o[r.name] = r.seq; }); return o; };
  function ponerSeq(seq) {
    for (const [t, n] of Object.entries(seq || {})) {
      if (!TABLAS.includes(t)) continue;
      const hay = val('SELECT seq FROM sqlite_sequence WHERE name = ?', [t]);
      if (hay === null) run('INSERT INTO sqlite_sequence(name, seq) VALUES (?, ?)', [t, n]);
      else if (hay < n) run('UPDATE sqlite_sequence SET seq = ? WHERE name = ?', [n, t]);
    }
  }

  class Desactualizado extends Error {}
  /* hacer(fnLocal): corre fnLocal sobre la base del equipo y sube lo que cambió, todo junto. Devuelve lo que devuelve fnLocal. */
  function hacer(fnLocal) {
    const p = colaTx.then(() => hacerYa(fnLocal));
    colaTx = p.catch(() => {});
    return p;
  }
  async function hacerYa(fnLocal) {
    if (!navigator.onLine && REAL) throw new Error('No hay internet: no se guardó. Revisá la conexión y probá de nuevo.');
    for (let intento = 0; intento < 6; intento++) {
      let resultado, abierto = false, sinCambios = false;
      const deshacer = () => { if (abierto) { try { db.exec('ROLLBACK TO tx; RELEASE tx'); } catch (e) {} abierto = false; } run('DELETE FROM _cambios'); };
      try {
        EN_TX = true;
        await B.transaccion(gym => {
          deshacer();
          if ((gym.rev || 0) !== REV) throw new Desactualizado('desactualizado');
          db.exec('SAVEPOINT tx'); abierto = true;
          run('DELETE FROM _cambios');
          ponerSeq(gym.seq);
          resultado = fnLocal();
          const nuevo = REV + 1;
          const docs = planDeCambios(nuevo);
          sinCambios = !docs.length;
          if (sinCambios) return { docs: [], gym: { visto: (gym.visto || 0) } };
          if (docs.length > 480) throw new Error('Es demasiado para guardar de una vez. Hacelo en partes más chicas.');
          const sq = seqLocal(), cambiosSeq = {};
          for (const [k, v] of Object.entries(sq)) if (TABLAS.includes(k) && v > ((gym.seq || {})[k] || 0)) cambiosSeq['seq.' + k] = v;
          return { docs, gym: Object.assign({ rev: nuevo }, cambiosSeq) };
        });
        if (abierto) { db.exec('RELEASE tx'); abierto = false; }
        run('DELETE FROM _cambios');
        if (!sinCambios) { REV += 1; local('rev', REV); }
        EN_TX = false;
        guardarPronto(800);
        return resultado;
      } catch (e) {
        deshacer(); EN_TX = false;
        if (e instanceof Desactualizado || (e && e.message === 'desactualizado')) { await sincronizarYa(); continue; }
        if (e && (e.code === 'unavailable' || e.code === 'tiempo' || /offline|network/i.test(e.message || '')))
          throw new Error('No hay conexión con la nube: no se guardó. Revisá internet y probá de nuevo.');
        throw e;
      }
    }
    throw new Error('Varios equipos están guardando a la vez. Probá de nuevo en unos segundos.');
  }

  /* importación grande (pasar los datos de la PC): se suben todas las filas tocadas en lotes y después se avanza la revisión */
  function subirTodo(fnLocal) { const p = colaTx.then(() => subirTodoYa(fnLocal)); colaTx = p.catch(() => {}); return p; }
  async function subirTodoYa(fnLocal) {
    await sincronizarYa();
    run('DELETE FROM _cambios');
    db.exec('SAVEPOINT imp');
    let res;
    try {
      res = fnLocal();
      const gym = await B.leerDoc('gimnasios', GID);
      if ((gym.rev || 0) !== REV) throw new Error('Otro equipo guardó algo mientras se preparaba la importación. Probá de nuevo.');
      ponerSeq(gym.seq);
      const nuevo = REV + 1, docs = planDeCambios(nuevo);
      await B.lote(docs);
      const sq = seqLocal(), cambiosSeq = {};
      for (const [k, v] of Object.entries(sq)) if (TABLAS.includes(k)) cambiosSeq['seq.' + k] = Math.max(v, (gym.seq || {})[k] || 0);
      await B.transaccion(g => { if ((g.rev || 0) !== REV) throw new Error('Otro equipo guardó algo durante la importación. Revisá los datos.'); return { docs: [], gym: Object.assign({ rev: nuevo }, cambiosSeq) }; });
      db.exec('RELEASE imp'); run('DELETE FROM _cambios');
      REV = nuevo; local('rev', REV); guardarPronto(300);
      return Object.assign({ documentos: docs.length }, res);
    } catch (e) { try { db.exec('ROLLBACK TO imp; RELEASE imp'); } catch (x) {} run('DELETE FROM _cambios'); throw e; }
  }

  /* ============================================================ sesión */
  let YO = null;       // { uid, email }
  async function cargarBaseLocal() {
    if (!SQL) SQL = await initSqlJs({ locateFile: f => (window.NUBE_BASE || '') + 'lib/' + f });
    const guardada = await IDB.leer(CLAVE_IDB);
    db = guardada ? new SQL.Database(new Uint8Array(guardada)) : new SQL.Database();
    prepararBase();
    REV = Number(local('rev') || 0);
    if (local('gid') && local('gid') !== GID) { db = new SQL.Database(); prepararBase(); REV = 0; }
    local('gid', GID);
  }
  async function empezarEscucha() {
    if (quitarEscucha) return;
    let t = null;
    quitarEscucha = B.escucharGym(g => {
      GYM = g;
      if ((g.rev || 0) > REV && !EN_TX) { clearTimeout(t); t = setTimeout(() => sincronizar().catch(() => {}), 400); }
    });
  }

  const usuarioDe = (texto) => {    // lo que escribe en "Usuario": un mail (dueño) o un nombre de usuario (empleado)
    texto = (texto || '').trim().toLowerCase();
    return texto;
  };
  const slug = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9._-]/g, '');
  const mailEmpleado = (usuario) => `${slug(usuario) || 'usuario'}.${Math.random().toString(36).slice(2, 7)}@${GID}.usuarios-rofac.com`;

  async function entrar(usuario, clave) {
    usuario = usuarioDe(usuario);
    if (!usuario) throw new Error('Escribí tu usuario o tu mail');
    if (!clave) throw new Error('Escribí la contraseña');
    let email = usuario;
    if (!usuario.includes('@')) {
      const l = await B.leerDoc('gimnasios', GID, 'login', slug(usuario));
      if (!l || !l.email) throw new Error('Usuario o contraseña incorrectos.');
      email = l.email;
    }
    YO = await B.entrar(email, clave);
    return YO;
  }

  /* ============================================================ arranque */
  const PUB = { nombre: '', color: '', logo: '' };
  async function publico() {
    try { const p = await B.leerDoc('publico', GID); if (p) { Object.assign(PUB, p); lsSet('gymnube_pub:' + GID, JSON.stringify(p)); return p; } return null; }
    catch (e) { try { const p = JSON.parse(lsGet('gymnube_pub:' + GID) || 'null'); if (p) Object.assign(PUB, p); return p ? Object.assign({ sinRed: true }, p) : undefined; } catch (x) { return undefined; } }
  }

  async function abrirSesion() {
    // ya autenticado: ¿es miembro del gimnasio? → base local → bajar lo nuevo → escuchar
    let m;
    try { m = await B.leerDoc('gimnasios', GID, 'miembros', YO.uid); }
    catch (e) { if (e.code === 'permission-denied') m = null; else m = JSON.parse(lsGet('gymnube_miembro:' + YO.uid) || 'null'); }
    if (!m || m.activo === false) { await B.salir(); YO = null; throw new Error('Tu usuario no tiene acceso a este gimnasio (o fue desactivado). Pedíselo al administrador.'); }
    lsSet('gymnube_miembro:' + YO.uid, JSON.stringify(m));
    await cargarBaseLocal();
    try {
      GYM = await B.leerDoc('gimnasios', GID);
      await sincronizar();
      empezarEscucha();
    } catch (e) {
      if (!val('SELECT COUNT(*) FROM usuarios')) throw new Error('No hay conexión con la nube y este equipo todavía no tiene los datos. Conectate a internet.');
      NUBE.sinRed = true;
    }
    const u = q1('SELECT * FROM usuarios WHERE uid = ? AND activo = 1', [YO.uid]);
    if (!u) { await B.salir(); YO = null; throw new Error('Tu usuario no está habilitado en este gimnasio. Pedíselo al administrador.'); }
    YO.fila = u;
    return u;
  }

  /* cuenta nueva del gimnasio: la crea el dueño la primera vez */
  async function crearGimnasio({ gym, nombre, email, clave }) {
    gym = (gym || '').trim(); nombre = (nombre || '').trim(); email = (email || '').trim().toLowerCase();
    if (!gym) throw new Error('Escribí el nombre del gimnasio');
    if (!email.includes('@')) throw new Error('Escribí tu mail');
    if ((clave || '').length < 6) throw new Error('La contraseña tiene que tener por lo menos 6 letras o números');
    const ya = await publico();
    if (ya) throw new Error('Este gimnasio ya tiene su cuenta creada. Entrá con tu mail o usuario.');
    YO = await B.crearCuenta(email, clave);
    await B.crearGimnasio({ owner: YO.uid, nombre: gym, rev: 0, seq: {} });
    await B.ponerDoc({ usuario: email, rol: 'ADMIN', activo: true }, 'gimnasios', GID, 'miembros', YO.uid);
    await B.ponerDoc({ nombre: gym, color: 'azul', logo: '' }, 'publico', GID);
    await cargarBaseLocal();
    GYM = await B.leerDoc('gimnasios', GID);
    await hacer(() => window.SERVIDOR.inicializar({ gym, nombre: nombre || 'ADMINISTRADOR', email, uid: YO.uid }));
    empezarEscucha();
    YO.fila = q1('SELECT * FROM usuarios WHERE uid = ?', [YO.uid]);
    return YO.fila;
  }

  /* ============================================================ licencia: el "código de equipo" en la nube es el del gimnasio */
  let CODIGO = null;
  async function codigoEquipo() {
    if (CODIGO) return CODIGO;
    const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('gym-equipo:nube:' + GID));
    const x = [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 12).toUpperCase();
    CODIGO = `${x.slice(0, 4)}-${x.slice(4, 8)}-${x.slice(8)}`;
    return CODIGO;
  }
  const FIRMAS = {};     // texto|datos -> true/false (se calcula una vez)
  async function verificarFirma(texto, datos) {
    const k = texto + '|' + datos;
    if (k in FIRMAS) return FIRMAS[k];
    FIRMAS[k] = await window.ED25519.verificarLicencia(texto, datos);
    return FIRMAS[k];
  }

  /* ============================================================ interceptar fetch('/api/…') y window.open('/comprobante/…') */
  const fetchOrig = window.fetch.bind(window);
  const responder = (cuerpo, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: { 'Content-Type': 'application/json' } });
  window.fetch = async function (url, opt = {}) {
    if (typeof url !== 'string' || !url.startsWith('/api/')) return fetchOrig(url, opt);
    const metodo = (opt.method || 'GET').toUpperCase();
    let cuerpo = null, archivo = null;
    if (opt.body instanceof FormData) { const f = opt.body.get('archivo'); if (f) archivo = { nombre: f.name, texto: await f.text() }; }
    else if (opt.body) { try { cuerpo = JSON.parse(opt.body); } catch (e) { cuerpo = {}; } }
    try {
      const r = await window.SERVIDOR.atender(metodo, url, cuerpo, archivo);
      return responder(r.cuerpo, r.status || 200);
    } catch (e) {
      return responder({ error: e.message || String(e) }, e.status || 400);
    }
  };
  const openOrig = window.open.bind(window);
  window.open = function (url, nombre, rasgos) {
    if (typeof url === 'string' && url.startsWith('/')) {
      if (url.startsWith('/acceso')) return openOrig((window.NUBE_BASE || '') + 'acceso.html', '_blank');
      if (url.startsWith('/pantalla-rutinas')) return openOrig((window.NUBE_BASE || '') + 'rutinas.html', '_blank');
      const w = openOrig('', '_blank', rasgos || '');
      NUBE.pintarDocumento(url, w);
      return w;
    }
    return openOrig(url, nombre, rasgos);
  };
  function pintarDocumento(url, w) {
    let html;
    try { html = window.PLANTILLAS.render(url); }
    catch (e) { html = `<!doctype html><meta charset="utf-8"><body style="font-family:Arial;padding:30px"><h3>No se pudo armar</h3><p>${String(e.message || e).replace(/</g, '&lt;')}</p></body>`; }
    if (!w) { alert('El navegador bloqueó la ventana nueva. Permití las ventanas emergentes para este sitio.'); return; }
    w.document.open(); w.document.write(html); w.document.close();
    try { w.NUBE_PADRE = window; } catch (e) {}
  }

  /* ============================================================ copia de seguridad: bajar la base completa (se abre con el programa de PC) */
  function descargarCopia() {
    const copia = new SQL.Database(db.export());
    try {
      copia.exec("DROP TABLE IF EXISTS _local; DROP TABLE IF EXISTS _cambios; DROP TABLE IF EXISTS _flags;");
      copia.exec((TABLAS.map(t => ['INSERT', 'UPDATE', 'DELETE', 'UPDK'].map(ev => `DROP TRIGGER IF EXISTS _tr_${t}_${ev};`).join('')).join('')));
      const datos = copia.export();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([datos], { type: 'application/octet-stream' }));
      a.download = `gimnasio_${window.SERVIDOR.hoy()}.db`;
      document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
    } finally { copia.close(); }
  }

  /* ============================================================ API pública */
  window.NUBE = {
    GID, REAL, B, PUB,
    get db() { return db; }, get SQL() { return SQL; }, get rev() { return REV; }, get gym() { return GYM; }, get yo() { return YO; },
    q, q1, val, run, columnas, hacer, subirTodo, sincronizar, guardarYa, entrar, crearGimnasio, publico, abrirSesion, codigoEquipo, verificarFirma,
    pintarDocumento, descargarCopia, slug, mailEmpleado, TABLAS, local,
    alCambiar(f) { avisosCambio.push(f); },
    fetchOrig, openOrig, sinRed: false,
    async arrancar() {
      if (typeof initSqlJs === 'undefined') throw new Error('Falta la librería de la base de datos (lib/sql-wasm.js)');
      if (!SQL) SQL = await initSqlJs({ locateFile: f => (window.NUBE_BASE || '') + 'lib/' + f });
      YO = await B.iniciar();
      const pub = await publico();
      return { yo: YO, publico: pub };
    },
    async salir(motivo) {
      try { await guardarYa(); } catch (e) {}
      try { await B.salir(); } catch (e) {}
      YO = null;
      try { sessionStorage.setItem('gymnube_motivo', motivo || ''); } catch (e) {}
      location.replace((window.NUBE_BASE || '') + 'index.html');
    },
    async borrarDatosDeEsteEquipo() { await IDB.borrar(CLAVE_IDB); },
    async olvide(email) { return B.olvide((email || '').trim().toLowerCase()); },
    async cambiarMiClave(a, n) { return B.cambiarMiClave(a, n); },
    async crearUsuarioNube(usuario, clave) { const email = mailEmpleado(usuario); const uid = await B.crearOtro(email, clave); return { uid, email }; },
    async ponerMiembro(uid, datos) { if (datos) await B.ponerDoc(datos, 'gimnasios', GID, 'miembros', uid); else await B.borrarDoc('gimnasios', GID, 'miembros', uid); },
    async ponerLogin(usuario, email) { if (email) await B.ponerDoc({ email }, 'gimnasios', GID, 'login', slug(usuario)); else await B.borrarDoc('gimnasios', GID, 'login', slug(usuario)); },
    async ponerPublico(datos) { Object.assign(PUB, datos); lsSet('gymnube_pub:' + GID, JSON.stringify(PUB)); await B.ponerDoc(Object.assign({}, PUB), 'publico', GID); },
    horaServidor() { return B.horaServidor(GYM); },
  };
})();
