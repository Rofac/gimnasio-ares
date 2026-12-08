/* Pantalla de ingreso (como login.html del programa de PC) + "Crear la cuenta del gimnasio" la primera vez.
   - Dueño: entra con su MAIL y contraseña (si se la olvida, le llega un link al mail).
   - Empleados: entran con el USUARIO y la contraseña que les creó el administrador en Datos > Usuarios. */
(function () {
  'use strict';
  const PAL = { azul: ['#10173a', '#2a3a86', '#2f6df0', '#7fb2ff', '#1f2a5c', '47,109,240'], rojo: ['#1c0a0c', '#7a1c22', '#d63a3a', '#ff9c9c', '#2a1215', '214,58,58'],
    naranja: ['#1f1006', '#87420f', '#ec7a1c', '#ffc28a', '#3a1f0c', '236,122,28'], verde: ['#07190f', '#155a3d', '#1f9d63', '#8ff0c2', '#0d2d22', '31,157,99'],
    violeta: ['#130b2a', '#4a2f8c', '#7b4fd0', '#c9b3ff', '#24164a', '123,79,208'], negro: ['#0a0b0d', '#2a2f36', '#5b6675', '#d5dbe3', '#121417', '91,102,117'] };
  const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pk = () => { const p = PAL[(window.NUBE && NUBE.PUB.color) || 'azul'] || PAL.azul; return { osc: p[0], med: p[1], vivo: p[2], claro: p[3], side: p[4], rgb: p[5] }; };

  function estilos() {
    const k = pk();
    return `<style id="entrarEst">
      #entrar { position:fixed; inset:0; z-index:99000; display:flex; align-items:center; justify-content:center; padding:16px; overflow:auto;
        font-family:"Segoe UI", system-ui, Arial, sans-serif; background:linear-gradient(150deg, ${k.side} 0%, ${k.med} 50%, ${k.vivo} 100%); }
      #entrar * { box-sizing:border-box; }
      #entrar .box { background:#fff; border-radius:18px; padding:30px 28px; width:400px; max-width:100%; box-shadow:0 20px 60px rgba(0,0,0,.35); margin:auto; }
      #entrar .logo { width:74px; height:74px; border-radius:50%; background:${k.side}; overflow:hidden; color:#fff; display:flex; align-items:center; justify-content:center;
        font-weight:900; font-style:italic; font-size:22px; margin:0 auto 12px; }
      #entrar .logo.img { width:96px; height:96px; background:#fff; border:1px solid #dde3ee; } #entrar .logo.img img { width:100%; height:100%; object-fit:contain; }
      #entrar h1 { text-align:center; margin:0 0 4px; font-size:22px; color:${k.side}; }
      #entrar p { text-align:center; color:#6b7591; margin:0 0 18px; font-size:14px; line-height:1.45; }
      #entrar label { display:block; font-size:12px; font-weight:700; color:#6b7591; margin:12px 0 4px; text-transform:uppercase; }
      #entrar input { width:100%; padding:12px 14px; border:1px solid #dde3ee; border-radius:10px; font-size:16px; }
      #entrar input:focus { outline:none; border-color:${k.vivo}; box-shadow:0 0 0 3px rgba(${k.rgb},.15); }
      #entrar button.pri { width:100%; margin-top:20px; padding:13px; border:0; border-radius:10px; background:${k.vivo}; color:#fff; font-weight:800; font-size:15px; cursor:pointer; letter-spacing:.5px; }
      #entrar button.pri:disabled { opacity:.6; cursor:wait; }
      #entrar .lnk { display:block; text-align:center; margin-top:14px; color:${k.vivo}; font-size:14px; cursor:pointer; background:none; border:0; width:100%; text-decoration:underline; }
      #entrar .err { color:#c62a38; text-align:center; margin-top:12px; min-height:20px; font-weight:600; font-size:14px; }
      #entrar .ok { color:#1a8a4a; text-align:center; margin-top:12px; font-weight:600; font-size:14px; }
      #entrar .pie { position:fixed; left:0; right:0; bottom:8px; text-align:center; font-size:11px; letter-spacing:.6px; color:#fff; opacity:.55; }
      #entrar .prueba { background:#fff3cd; color:#7a5b00; border-radius:8px; padding:8px 10px; font-size:12.5px; margin-bottom:14px; text-align:center; }
      #entrar .gira { width:38px; height:38px; border:4px solid rgba(255,255,255,.3); border-top-color:#fff; border-radius:50%; animation:gira 1s linear infinite; margin:0 auto 14px; }
      @keyframes gira { to { transform:rotate(360deg); } }
    </style>`;
  }
  function capa(html) {
    let d = document.getElementById('entrar');
    if (!d) { d = document.createElement('div'); d.id = 'entrar'; document.body.appendChild(d); }
    const ant = document.getElementById('entrarEst'); if (ant) ant.remove();
    document.head.insertAdjacentHTML('beforeend', estilos());
    d.innerHTML = html + `<div class="pie">${e((window.MARCA || 'RoFac') + ' v' + (window.VERSION || ''))} · <a href="#" id="enTer" style="color:inherit">Términos y privacidad</a></div>`;
    const t = d.querySelector('#enTer'); if (t) t.onclick = ev => { ev.preventDefault(); const w = NUBE.openOrig('', '_blank'); w.document.write(PLANTILLAS.paginaTerminos()); w.document.close(); };
    return d;
  }
  const cabeza = (sub) => {
    const P = NUBE.PUB;
    return `${NUBE.REAL ? '' : '<div class="prueba"><b>MODO PRUEBA</b> (sin Firebase): los datos quedan sólo en este navegador.</div>'}
      ${P.logo ? `<div class="logo img"><img src="${e(P.logo)}" alt=""></div>` : `<div class="logo">GYM</div>`}
      <h1>${e(P.nombre || 'Gimnasio')}</h1><p>${sub}</p>`;
  };
  const cargando = msg => capa(`<div style="text-align:center;color:#fff"><div class="gira"></div><div style="font-size:16px;opacity:.9">${e(msg)}</div></div>`);

  function pantallaEntrar(aviso) {
    const d = capa(`<form class="box" id="enF" autocomplete="on">${cabeza('Sistema de gestión')}
      <label>Usuario o mail</label><input id="enU" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false">
      <label>Contraseña</label><input id="enC" type="password" autocomplete="current-password">
      <button class="pri" id="enOk">INGRESAR</button>
      <div class="err" id="enE">${e(aviso || '')}</div>
      <button type="button" class="lnk" id="enOlv">¿Olvidaste la contraseña?</button></form>`);
    setTimeout(() => d.querySelector('#enU').focus(), 50);
    try { const u = localStorage.getItem('gymnube_ultimo_usuario'); if (u) { d.querySelector('#enU').value = u; setTimeout(() => d.querySelector('#enC').focus(), 60); } } catch (x) {}
    d.querySelector('#enF').onsubmit = async ev => {
      ev.preventDefault();
      const b = d.querySelector('#enOk'), er = d.querySelector('#enE'); b.disabled = true; er.textContent = '';
      try {
        const u = d.querySelector('#enU').value;
        await NUBE.entrar(u, d.querySelector('#enC').value);
        try { localStorage.setItem('gymnube_ultimo_usuario', u.trim().toLowerCase()); } catch (x) {}
        await abrir();
      } catch (x) { er.textContent = x.message; b.disabled = false; }
    };
    d.querySelector('#enOlv').onclick = () => pantallaOlvide(d.querySelector('#enU').value);
  }
  function pantallaOlvide(u) {
    const d = capa(`<form class="box" id="olF">${cabeza('Recuperar la contraseña')}
      <p style="text-align:left">• <b>Si entrás con tu mail</b> (dueño del gimnasio): escribilo y tocá Enviar. Te llega un mail con un link para poner una contraseña nueva (mirá también en Spam).<br>
      • <b>Si entrás con un usuario</b> (empleados): pedile al administrador que te ponga una contraseña nueva en Datos &gt; Usuarios.</p>
      <label>Tu mail</label><input id="olM" type="email" autocapitalize="none" value="${e((u || '').includes('@') ? u : '')}">
      <button class="pri" id="olOk">ENVIAR EL MAIL</button><div class="err" id="olE"></div>
      <button type="button" class="lnk" id="olV">Volver</button></form>`);
    d.querySelector('#olV').onclick = () => pantallaEntrar();
    d.querySelector('#olF').onsubmit = async ev => {
      ev.preventDefault(); const er = d.querySelector('#olE'), m = d.querySelector('#olM').value.trim();
      if (!m.includes('@')) { er.textContent = 'Escribí tu mail'; return; }
      try { await NUBE.olvide(m); er.className = 'ok'; er.textContent = 'Listo: te mandamos un mail a ' + m + '. Seguí el link y después entrá con la contraseña nueva.'; }
      catch (x) { er.className = 'err'; er.textContent = x.message; }
    };
  }
  function pantallaCrear() {
    const d = capa(`<form class="box" id="crF">${cabeza('Primera vez: creá la cuenta del gimnasio')}
      <p>Esta cuenta es la del <b>dueño o administrador</b>. Después, adentro del sistema, creás los usuarios de recepción y profesores.</p>
      <label>Nombre del gimnasio</label><input id="crG" placeholder="Ej: Volt Gym">
      <label>Tu nombre</label><input id="crN" placeholder="Ej: Juan Pérez">
      <label>Tu mail</label><input id="crM" type="email" autocapitalize="none" autocomplete="email">
      <label>Contraseña (6 o más letras o números)</label><input id="crC" type="password" autocomplete="new-password">
      <label>Repetí la contraseña</label><input id="crC2" type="password" autocomplete="new-password">
      <button class="pri" id="crOk">CREAR LA CUENTA</button><div class="err" id="crE"></div>
      <button type="button" class="lnk" id="crYa">Ya tengo cuenta: entrar</button></form>`);
    d.querySelector('#crYa').onclick = () => pantallaEntrar();
    d.querySelector('#crF').onsubmit = async ev => {
      ev.preventDefault(); const er = d.querySelector('#crE'), b = d.querySelector('#crOk');
      if (d.querySelector('#crC').value !== d.querySelector('#crC2').value) { er.textContent = 'Las dos contraseñas no coinciden'; return; }
      b.disabled = true; er.textContent = '';
      try {
        await NUBE.crearGimnasio({ gym: d.querySelector('#crG').value, nombre: d.querySelector('#crN').value, email: d.querySelector('#crM').value, clave: d.querySelector('#crC').value });
        try { localStorage.setItem('gymnube_ultimo_usuario', d.querySelector('#crM').value.trim().toLowerCase()); } catch (x) {}
        await arrancarApp();
      } catch (x) { er.textContent = x.message; b.disabled = false; }
    };
  }
  function pantallaError(msg, reintentar = true) {
    capa(`<div class="box">${cabeza('')}<div class="err" style="font-size:15px">${e(msg)}</div>
      ${reintentar ? '<button class="pri" onclick="location.reload()">PROBAR DE NUEVO</button>' : ''}
      <button type="button" class="lnk" id="erS">Entrar con otro usuario</button></div>`);
    document.getElementById('erS').onclick = () => NUBE.salir();
  }

  async function abrir() {
    cargando('Bajando los datos del gimnasio…');
    try { await NUBE.abrirSesion(); }
    catch (x) { return pantallaEntrar(x.message); }
    await arrancarApp();
  }
  async function arrancarApp() {
    if (window.NUBE_ALENTRAR) return window.NUBE_ALENTRAR();
    const d = document.getElementById('entrar'); if (d) d.remove();
    document.getElementById('app').style.visibility = '';
    if (!NUBE.REAL) document.body.insertAdjacentHTML('afterbegin', '<div style="background:#fff3cd;color:#7a5b00;text-align:center;font-size:12px;padding:3px">MODO PRUEBA (sin Firebase): los datos quedan sólo en este navegador.</div>');
    if (NUBE.sinRed) setTimeout(() => toast('Sin conexión con la nube: estás viendo lo último que bajó este equipo. No se puede guardar hasta que vuelva internet.', 'err'), 900);
    NUBE.alCambiar(() => { if (window.cargarCatalogos) cargarCatalogos().catch(() => {}); if (window.actualizarBarra) actualizarBarra(); });
    await window.NUBE_INICIAR();
  }

  window.ENTRAR = {
    async iniciar() {
      cargando('Conectando…');
      let r;
      try { r = await NUBE.arrancar(); }
      catch (x) { return pantallaError(x.message); }
      let motivo = ''; try { motivo = sessionStorage.getItem('gymnube_motivo') || ''; sessionStorage.removeItem('gymnube_motivo'); } catch (x) {}
      if (r.publico === null) return pantallaCrear();
      if (!r.yo) return pantallaEntrar(motivo === 'inactivo' ? 'La sesión se cerró por inactividad. Volvé a ingresar.' : '');
      if (motivo === 'inactivo') { await NUBE.B.salir(); return pantallaEntrar('La sesión se cerró por inactividad. Volvé a ingresar.'); }
      await abrir();
    },
    pantallaError, cargando, paleta: c => { const p = PAL[c] || PAL.azul; return { osc: p[0], med: p[1], vivo: p[2], claro: p[3], side: p[4], rgb: p[5] }; },
  };
})();
