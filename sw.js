/* Guarda el programa en el equipo: abre rápido y, sin internet, se puede mirar lo último que bajó.
   Al actualizar el programa, cambiar VERSION (así todos los equipos toman los archivos nuevos). */
const PREFIJO = 'gym-nube-ares-';   /* distinto en cada app: en rofac.github.io conviven varias */
const VERSION = PREFIJO + '1.0.1b-copia';
const VIEJAS = ['gym-nube-1.0.1'];   /* nombres de antes de usar PREFIJO */
const ARCHIVOS = [
    'acceso.html',
    'iconos/icono-180.png',
    'iconos/icono-192.png',
    'iconos/icono-512.png',
    'index.html',
    'lib/sql-wasm.js',
    'lib/sql-wasm.wasm',
    'manifest.json',
    'nube/recordatorio.js',
    'nube/config.js',
    'nube/ed25519.js',
    'nube/entrar.js',
    'nube/importar_pc.js',
    'nube/informes_srv.js',
    'nube/kiosco.js',
    'nube/marca.js',
    'nube/motor.js',
    'nube/plantillas.js',
    'nube/servidor.js',
    'rutinas.html',
    'static/alumnos.js',
    'static/apariencia.css',
    'static/apariencia.js',
    'static/app.js',
    'static/estilo.css',
    'static/fonts/Lora-Variable.woff',
    'static/fonts/Poppins-Bold.woff',
    'static/fonts/Poppins-Medium.woff',
    'static/fonts/Poppins-Regular.woff',
    'static/gimnasio.ico',
    'static/informes.js',
    'static/legal.js',
    'static/modulos.js',
];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && (k.startsWith(PREFIJO) || VIEJAS.includes(k)))  /* sólo borra lo suyo: no toca las otras apps */.map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    // programa: primero lo guardado (rápido); config.js siempre se busca nuevo si hay internet
    if (u.pathname.endsWith('/config.js')) { e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(VERSION).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); return; }
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
  } else if (u.hostname === 'www.gstatic.com' && u.pathname.includes('/firebasejs/')) {
    // librería de Firebase: se guarda para poder abrir el programa sin internet
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(x => { const c = x.clone(); caches.open(VERSION).then(k => k.put(e.request, c)); return x; })));
  }
});
