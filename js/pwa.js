/* App instalable (PWA): registra el Service Worker y ofrece instalar la app desde Configuración. */
let eventoInstalacion = null;

if ("serviceWorker" in navigator) {
  const habiaControlador = Boolean(navigator.serviceWorker.controller);
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch((error) => console.error("No se pudo registrar el Service Worker:", error));
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (habiaControlador) mostrarAviso("Hay una versión nueva de EstudIA. Se usará la próxima vez que abras la app.");
  });
}

function estaInstalada() {
  return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
}

function esDispositivoApple() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/* El navegador avisa cuando la app se puede instalar; se guarda el aviso para usarlo con el botón. */
window.addEventListener("beforeinstallprompt", (evento) => {
  evento.preventDefault();
  eventoInstalacion = evento;
  if (vistaActual === "datos") render();
});

window.addEventListener("appinstalled", () => {
  eventoInstalacion = null;
  mostrarAviso("EstudIA quedó instalada.");
  if (vistaActual === "datos") render();
});

function seccionInstalacion() {
  let cuerpo;
  if (estaInstalada()) {
    cuerpo = `<p>EstudIA ya está instalada en este dispositivo.</p>`;
  } else if (eventoInstalacion) {
    cuerpo = `<p>Instalala para abrirla como una app, con su propio ícono y sin conexión.</p>
      <button class="boton primario" data-instalar>Instalar EstudIA</button>`;
  } else if (esDispositivoApple()) {
    cuerpo = `<p>En iPhone y iPad: abrí esta página en Safari, tocá el botón <strong>Compartir</strong> y elegí <strong>Agregar a inicio</strong>.</p>`;
  } else {
    cuerpo = `<p>Desde el menú del navegador elegí <strong>Instalar app</strong> o <strong>Agregar a la pantalla principal</strong>. Si no aparece esa opción, puede que ya esté instalada o que este navegador no la ofrezca.</p>`;
  }
  return `<h2>Instalar la app</h2><div class="panel">${cuerpo}</div>`;
}

document.addEventListener("click", async (evento) => {
  if (!evento.target.closest("[data-instalar]") || !eventoInstalacion) return;
  eventoInstalacion.prompt();
  await eventoInstalacion.userChoice;
  eventoInstalacion = null;
  if (vistaActual === "datos") render();
});
