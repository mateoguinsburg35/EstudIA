/* Service Worker de EstudIA: permite usar la app sin conexión.
   - La app (HTML, CSS, JS, íconos) se pide primero a internet y, si no hay, se usa la copia guardada.
   - La música se guarda la primera vez que suena y después se usa desde el dispositivo.
   - Fuentes y la librería de Supabase se guardan en segundo plano.
   - Las llamadas a Supabase (sincronización) nunca se guardan: van siempre a internet. */

const CACHE_APP = "estudia-app-v1";
const CACHE_AUDIO = "estudia-audio-v1"; // subí el número si reemplazás una pista por otra con el mismo nombre
const CACHE_EXTERNOS = "estudia-externos-v1";

/* Si agregás un archivo nuevo al proyecto, sumalo acá para que funcione sin conexión desde la primera visita. */
const ARCHIVOS = [
  "./",
  "index.html",
  "manifest.json",
  "css/estilos.css",
  "js/tema.js",
  "js/configuracion.js",
  "js/sincronizacion.js",
  "js/copias.js",
  "js/horario.js",
  "js/filtros.js",
  "js/presentacion.js",
  "js/pomodoro.js",
  "js/recordatorios.js",
  "js/pwa.js",
  "js/app.js",
  "img/logo.svg",
  "img/icon-192.png",
  "img/icon-512.png",
  "img/apple-touch-icon.png"
];

const EXTERNOS_PRECARGADOS = [
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js",
  "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Figtree:wght@400;600;700&family=Young+Serif&display=swap"
];
const HOSTS_EXTERNOS = ["fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net"];

self.addEventListener("install", (evento) => {
  evento.waitUntil((async () => {
    const cache = await caches.open(CACHE_APP);
    await cache.addAll(ARCHIVOS.map((ruta) => new Request(ruta, { cache: "reload" })));
    const externos = await caches.open(CACHE_EXTERNOS);
    await Promise.allSettled(EXTERNOS_PRECARGADOS.map(async (url) => {
      await externos.put(url, await fetch(url, { mode: "no-cors" }));
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (evento) => {
  const vigentes = [CACHE_APP, CACHE_AUDIO, CACHE_EXTERNOS];
  evento.waitUntil((async () => {
    for (const nombre of await caches.keys()) {
      if (nombre.startsWith("estudia-") && !vigentes.includes(nombre)) await caches.delete(nombre);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (evento) => {
  const peticion = evento.request;
  if (peticion.method !== "GET") return;
  const url = new URL(peticion.url);
  if (url.origin === location.origin) {
    evento.respondWith(url.pathname.includes("/audio/") ? primeroLaCopia(peticion, CACHE_AUDIO) : primeroInternet(peticion));
  } else if (HOSTS_EXTERNOS.includes(url.hostname)) {
    evento.respondWith(copiaYActualizar(peticion));
  }
  // cualquier otra cosa (por ejemplo la API de Supabase) sigue su camino normal
});

function sePuedeGuardar(respuesta) {
  return respuesta.status === 200 || respuesta.type === "opaque";
}

async function primeroInternet(peticion) {
  const cache = await caches.open(CACHE_APP);
  try {
    const respuesta = await fetch(peticion, { cache: "no-cache" });
    if (sePuedeGuardar(respuesta)) cache.put(peticion, respuesta.clone());
    return respuesta;
  } catch (error) {
    const guardada = await cache.match(peticion, { ignoreSearch: true });
    if (guardada) return guardada;
    if (peticion.mode === "navigate") {
      const inicio = await cache.match("index.html");
      if (inicio) return inicio;
    }
    throw error;
  }
}

async function primeroLaCopia(peticion, nombreCache) {
  const cache = await caches.open(nombreCache);
  const guardada = await cache.match(peticion);
  if (guardada) return guardada;
  const respuesta = await fetch(peticion);
  if (respuesta.status === 200) cache.put(peticion, respuesta.clone());
  return respuesta;
}

async function copiaYActualizar(peticion) {
  const cache = await caches.open(CACHE_EXTERNOS);
  const guardada = await cache.match(peticion);
  const descarga = fetch(peticion).then((respuesta) => {
    if (sePuedeGuardar(respuesta)) cache.put(peticion, respuesta.clone());
    return respuesta;
  }).catch(() => guardada);
  return guardada || descarga;
}
