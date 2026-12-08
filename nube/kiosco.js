/* Pantallas de la puerta (Acceso por DNI y Rutinas): usan la misma sesión que el sistema en este equipo.
   Si nadie entró todavía en este equipo, piden usuario y contraseña (de alguien con permiso de Asistencias). */
(function () {
  'use strict';
  window.NUBE_ALENTRAR = () => {
    const d = document.getElementById('entrar'); if (d) d.remove();
    const cfg = SERVIDOR.getConfig(), k = ENTRAR.paleta(SERVIDOR.colorActual());
    document.documentElement.style.setProperty('--osc', k.osc); document.documentElement.style.setProperty('--med', k.med); document.documentElement.style.setProperty('--claro', k.claro);
    document.getElementById('nomGym').textContent = cfg.nombre_gym || '';
    document.title = (document.title.split(' - ')[0]) + ' - ' + (cfg.nombre_gym || '');
    const logo = SERVIDOR.logo(), img = document.getElementById('logoGym');
    if (logo) { img.src = logo; img.style.display = ''; }
    const f = document.getElementById('doc'); if (f) f.focus();
    if (!NUBE.REAL) document.body.insertAdjacentHTML('afterbegin', '<div style="background:#fff3cd;color:#7a5b00;text-align:center;font-size:12px;padding:3px">MODO PRUEBA (sin Firebase)</div>');
  };
  document.addEventListener('DOMContentLoaded', () => ENTRAR.iniciar());
})();
