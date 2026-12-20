/* Modo pomodoro: temporizador Pomodoro, "No molestar" y sonido de fondo (ruido generado en el navegador). */
const pomodoro = {
  fase: "foco", minutosFoco: 25, minutosDescanso: 5, restanteMs: 25 * 60000, finPrevisto: 0,
  activo: false, noMolestar: true, ruido: "ninguno", avisos: [], intervalo: null
};

let contextoAudio = null;
let fuenteRuido = null;

function enModoNoMolestar() {
  return pomodoro.activo && pomodoro.fase === "foco" && pomodoro.noMolestar;
}

function restantePomodoroMs() {
  return pomodoro.activo ? Math.max(0, pomodoro.finPrevisto - Date.now()) : pomodoro.restanteMs;
}

function formatearReloj(milisegundos) {
  const segundos = Math.ceil(milisegundos / 1000);
  return `${String(Math.floor(segundos / 60)).padStart(2, "0")}:${String(segundos % 60).padStart(2, "0")}`;
}

function actualizarReloj() {
  const texto = formatearReloj(restantePomodoroMs());
  const reloj = document.getElementById("reloj");
  if (reloj) reloj.textContent = texto;
  const pastilla = document.getElementById("pastilla");
  pastilla.hidden = !(pomodoro.activo && vistaActual !== "pomodoro");
  pastilla.textContent = `${pomodoro.fase === "foco" ? "Estudio" : "Descanso"} ${texto}`;
}

/* Los avisos retenidos durante el estudio se muestran todos juntos al salir de ese modo. */
function liberarAvisos(mensajes = []) {
  const todos = [...mensajes, ...pomodoro.avisos.splice(0)];
  if (todos.length) mostrarAviso(todos.join(" "));
}

function iniciarPomodoro() {
  if (pomodoro.activo) return;
  pomodoro.finPrevisto = Date.now() + pomodoro.restanteMs;
  pomodoro.activo = true;
  pomodoro.intervalo = setInterval(avanzarPomodoro, 200);
  actualizarSonido();
  render();
}

function pausarPomodoro() {
  if (!pomodoro.activo) return;
  pomodoro.restanteMs = restantePomodoroMs();
  pomodoro.activo = false;
  clearInterval(pomodoro.intervalo);
  actualizarSonido();
  liberarAvisos();
  render();
}

function reiniciarPomodoro() {
  pausarPomodoro();
  pomodoro.fase = "foco";
  pomodoro.restanteMs = pomodoro.minutosFoco * 60000;
  render();
}

function avanzarPomodoro() {
  if (restantePomodoroMs() > 0) { actualizarReloj(); return; }
  sonarAlarma();
  if (pomodoro.fase === "foco") {
    pomodoro.fase = "descanso";
    pomodoro.finPrevisto = Date.now() + pomodoro.minutosDescanso * 60000;
    actualizarSonido();
    liberarAvisos(["¡Terminó el bloque de estudio! Arrancó el descanso."]);
  } else {
    pomodoro.fase = "foco";
    pomodoro.finPrevisto = Date.now() + pomodoro.minutosFoco * 60000;
    actualizarSonido();
    mostrarAviso("Terminó el descanso. Arrancó otro bloque de estudio.");
  }
  render();
}

function obtenerContextoAudio() {
  contextoAudio ??= new (window.AudioContext || window.webkitAudioContext)();
  return contextoAudio;
}

function sonarAlarma() {
  try {
    const contexto = obtenerContextoAudio();
    const oscilador = contexto.createOscillator();
    const volumen = contexto.createGain();
    volumen.gain.value = 0.15;
    oscilador.frequency.value = 880;
    oscilador.connect(volumen).connect(contexto.destination);
    oscilador.start();
    oscilador.stop(contexto.currentTime + 0.4);
  } catch (error) { /* sin audio disponible */ }
  navigator.vibrate?.(300);
}

function detenerRuido() {
  if (fuenteRuido) { fuenteRuido.stop(); fuenteRuido = null; }
}

/* ===== Música lofi: pistas en orden y en bucle, con crossfade entre una y otra ===== */
const MUSICA = {
  lofi1: ["audio/primerpista1.mp3", "audio/segundapista1.mp3", "audio/tercerapista1.mp3"],
  lofi2: ["audio/primerpista2.mp3", "audio/segundapista2.mp3", "audio/tercerapista2.mp3"],
  lofi3: ["audio/primerpista3.mp3", "audio/segundapista3.mp3", "audio/tercerapista3.mp3"]
};
const SEGUNDOS_CROSSFADE = 5;
const VOLUMEN_POR_DEFECTO = 0.7;
let sesionMusica = null; // { clave, pistas, vivas, pausada, detenida }
let gananciaMaestra = null;
const urlsDePistas = new Map();

function volumenGuardado() {
  const volumen = leerMeta().volumen;
  return typeof volumen === "number" ? Math.min(1, Math.max(0, volumen)) : VOLUMEN_POR_DEFECTO;
}

/* El volumen se eleva al cuadrado porque el oído no percibe el sonido de forma lineal. */
function aplicarVolumen(volumen) {
  if (gananciaMaestra) gananciaMaestra.gain.setTargetAtTime(volumen * volumen, obtenerContextoAudio().currentTime, 0.02);
}

/* Todo el sonido pasa por esta ganancia, que es la que controla la barra de volumen. */
function obtenerGananciaMaestra() {
  if (!gananciaMaestra) {
    const contexto = obtenerContextoAudio();
    gananciaMaestra = contexto.createGain();
    gananciaMaestra.gain.value = volumenGuardado() ** 2;
    gananciaMaestra.connect(contexto.destination);
  }
  return gananciaMaestra;
}

/* Cada pista se descarga una sola vez y suena desde memoria (blob:). Así el navegador no la trata
   como un medio descargable y los gestores de descargas (IDM, etc.) no intervienen. */
function urlDePista(ruta) {
  if (!urlsDePistas.has(ruta)) {
    urlsDePistas.set(ruta, fetch(ruta)
      .then((respuesta) => {
        if (!respuesta.ok) throw new Error(`No se pudo cargar ${ruta}`);
        return respuesta.blob();
      })
      .then((blob) => URL.createObjectURL(blob))
      .catch((error) => { urlsDePistas.delete(ruta); throw error; }));
  }
  return urlsDePistas.get(ruta);
}

/* Curvas de potencia constante: el volumen total se mantiene parejo durante el cruce. */
function curvaDeVolumen(subiendo) {
  return Float32Array.from({ length: 64 }, (_, i) => {
    const t = i / 63;
    return subiendo ? Math.sin(t * Math.PI / 2) : Math.cos(t * Math.PI / 2);
  });
}

function descartarPista(sesion, pista) {
  pista.audio.pause();
  pista.audio.removeAttribute("src");
  pista.audio.load();
  pista.ganancia.disconnect();
  sesion.vivas = sesion.vivas.filter((p) => p !== pista);
}

/* Empieza la pista siguiente mientras la actual baja su volumen durante los últimos segundos. */
function pasarASiguiente(sesion, pista) {
  if (pista.siguienteLanzada || sesion.detenida || sesion.pausada) return;
  pista.siguienteLanzada = true;
  const restante = pista.audio.duration - pista.audio.currentTime;
  const segundos = restante > 0.3 ? Math.min(restante, SEGUNDOS_CROSSFADE) : 0; // sin margen, entra directo
  if (segundos) pista.ganancia.gain.setValueCurveAtTime(curvaDeVolumen(false), obtenerContextoAudio().currentTime, segundos);
  crearPista(sesion, (pista.indice + 1) % sesion.pistas.length, segundos);
}

function crearPista(sesion, indice, segundosDeEntrada) {
  urlDePista(sesion.pistas[indice]).then((url) => {
    if (sesion.detenida) return;
    const contexto = obtenerContextoAudio();
    const audio = new Audio(url);
    const ganancia = contexto.createGain();
    ganancia.gain.value = segundosDeEntrada ? 0 : 1;
    contexto.createMediaElementSource(audio).connect(ganancia).connect(obtenerGananciaMaestra());
    const pista = { audio, ganancia, indice, siguienteLanzada: false, sinFundido: false };
    sesion.vivas.push(pista);

    audio.addEventListener("timeupdate", () => {
      if (audio.duration - audio.currentTime <= SEGUNDOS_CROSSFADE) pasarASiguiente(sesion, pista);
    });
    audio.addEventListener("ended", () => {
      pasarASiguiente(sesion, pista);
      descartarPista(sesion, pista);
    });
    if (segundosDeEntrada) {
      audio.addEventListener("playing", () => {
        if (!pista.sinFundido) ganancia.gain.setValueCurveAtTime(curvaDeVolumen(true), contexto.currentTime, segundosDeEntrada);
      }, { once: true });
    }
    if (!sesion.pausada) {
      contexto.resume?.();
      audio.play().catch((error) => console.error("No se pudo reproducir la pista:", error));
    }
    urlDePista(sesion.pistas[(indice + 1) % sesion.pistas.length]).catch(() => {}); // deja lista la siguiente
  }).catch((error) => console.error("No se pudo iniciar la música:", error));
}

function reproducirMusica(clave) {
  if (sesionMusica && sesionMusica.clave !== clave) detenerMusica();
  if (!sesionMusica) sesionMusica = { clave, pistas: MUSICA[clave], vivas: [], pausada: false, detenida: false };
  const sesion = sesionMusica;
  sesion.pausada = false;
  obtenerGananciaMaestra();
  const ultima = sesion.vivas[sesion.vivas.length - 1];
  if (!ultima) { crearPista(sesion, 0, 0); return; }
  sesion.vivas.filter((pista) => pista !== ultima).forEach((pista) => descartarPista(sesion, pista));
  ultima.sinFundido = true;
  ultima.ganancia.gain.cancelScheduledValues(0);
  ultima.ganancia.gain.value = 1;
  obtenerContextoAudio().resume?.();
  ultima.audio.play().catch(() => {});
}

/* Al pausar se conserva el punto donde iba la pista; si había un cruce a medias, queda la que entraba. */
function pausarMusica() {
  if (!sesionMusica) return;
  const sesion = sesionMusica;
  sesion.pausada = true;
  const ultima = sesion.vivas[sesion.vivas.length - 1];
  sesion.vivas.filter((pista) => pista !== ultima).forEach((pista) => descartarPista(sesion, pista));
  ultima?.audio.pause();
}

function detenerMusica() {
  if (!sesionMusica) return;
  const sesion = sesionMusica;
  sesion.detenida = true;
  [...sesion.vivas].forEach((pista) => descartarPista(sesion, pista));
  sesionMusica = null;
}

/* El ruido suena solo mientras el temporizador de estudio está en marcha. */
function actualizarSonido() {
  detenerRuido();
  const debeSonar = pomodoro.activo && pomodoro.fase === "foco";
  if (MUSICA[pomodoro.ruido]) {
    if (debeSonar) reproducirMusica(pomodoro.ruido); else pausarMusica();
    return;
  }
  detenerMusica();
  if (!(debeSonar && pomodoro.ruido !== "ninguno")) return;
  try {
    const contexto = obtenerContextoAudio();
    const largo = contexto.sampleRate * 2;
    const buffer = contexto.createBuffer(1, largo, contexto.sampleRate);
    const muestras = buffer.getChannelData(0);
    let anterior = 0;
    for (let i = 0; i < largo; i++) {
      const blanco = Math.random() * 2 - 1;
      if (pomodoro.ruido === "marron") { anterior = (anterior + 0.02 * blanco) / 1.02; muestras[i] = anterior * 3.5; }
      else muestras[i] = blanco * 0.5;
    }
    fuenteRuido = contexto.createBufferSource();
    fuenteRuido.buffer = buffer;
    fuenteRuido.loop = true;
    const volumen = contexto.createGain();
    volumen.gain.value = 0.25;
    fuenteRuido.connect(volumen).connect(contexto.destination);
    fuenteRuido.start();
  } catch (error) { console.error("No se pudo reproducir el sonido:", error); }
}

function vistaPomodoro() {
  // Acá se pueden sumar las canciones como opciones [valor, texto].
  const sonidos = [["ninguno", "Sin sonido"], ["lofi1", "Lofi 1"], ["lofi2", "Lofi 2"], ["lofi3", "Lofi 3"]];
  const boton = pomodoro.activo
    ? `<button class="boton primario" data-accion="pomodoro-pausar">Pausar</button>`
    : `<button class="boton primario" data-accion="pomodoro-iniciar">Iniciar</button>`;
  return `${encabezado("Pomodoro", "Temporizador cíclico, modo No molestar y música de fondo")}
    <div class="panel"><p class="fase">${pomodoro.fase === "foco" ? "Estudio" : "Descanso"}</p>
      <p class="reloj" id="reloj" role="timer">${formatearReloj(restantePomodoroMs())}</p>
      <div class="barra-acciones">${boton}<button class="boton" data-accion="pomodoro-reiniciar">Reiniciar</button></div></div>
    <h2>Ajustes</h2>
    <div class="panel ajustes">
      <label>Duración del bloque de estudio (minutos)
        <input type="number" min="1" max="240" step="1" data-ajuste="minutosFoco" value="${pomodoro.minutosFoco}"></label>
      <label>Duración del bloque de descanso (minutos)
        <input type="number" min="1" max="240" step="1" data-ajuste="minutosDescanso" value="${pomodoro.minutosDescanso}"></label>
      <label>Sonido de fondo<select data-ajuste="ruido">${opcionesHtml(sonidos, pomodoro.ruido)}</select></label>
      <label class="control-volumen" for="control-volumen">Volumen
        <span class="volumen-fila${volumenGuardado() === 0 ? " silenciado" : ""}">
          <button type="button" class="silenciar" data-silenciar aria-label="Silenciar o volver a activar el sonido">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path class="ondas" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/><path class="equis" d="m16 9.5 5 5M21 9.5l-5 5"/></svg></button>
          <input type="range" id="control-volumen" min="0" max="100" step="1" data-ajuste="volumen" value="${Math.round(volumenGuardado() * 100)}" style="--p:${Math.round(volumenGuardado() * 100)}%" aria-label="Volumen">
          <output id="valor-volumen">${Math.round(volumenGuardado() * 100)} %</output></span></label>
      <label class="fila-casilla"><input type="checkbox" data-ajuste="noMolestar"${pomodoro.noMolestar ? " checked" : ""}>
        No molestar: ocultar los avisos mientras estudiás</label></div>`;
}

function normalizarMinutos(valor, respaldo) {
  const numero = Math.round(Number(valor));
  if (!Number.isFinite(numero) || numero < 1) return respaldo;
  return Math.min(240, numero);
}

/* Refleja el volumen en la barra, el porcentaje y el ícono del parlante. */
function mostrarVolumen(volumen) {
  const control = document.getElementById("control-volumen");
  if (!control) return;
  const porcentaje = Math.round(volumen * 100);
  control.value = porcentaje;
  control.style.setProperty("--p", `${porcentaje}%`);
  document.getElementById("valor-volumen").textContent = `${porcentaje} %`;
  control.closest(".volumen-fila").classList.toggle("silenciado", porcentaje === 0);
}

/* Se recuerda el último volumen con sonido para poder volver a él al quitar el silencio. */
function cambiarVolumen(volumen) {
  aplicarVolumen(volumen);
  guardarMeta(volumen > 0 ? { volumen, volumenPrevio: volumen } : { volumen });
  mostrarVolumen(volumen);
}

document.addEventListener("input", (evento) => {
  if (evento.target.dataset?.ajuste === "volumen") cambiarVolumen(Number(evento.target.value) / 100);
});

document.addEventListener("click", (evento) => {
  if (!evento.target.closest("[data-silenciar]")) return;
  const previo = leerMeta().volumenPrevio;
  cambiarVolumen(volumenGuardado() > 0 ? 0 : (typeof previo === "number" && previo > 0 ? previo : VOLUMEN_POR_DEFECTO));
});

document.addEventListener("change", (evento) => {
  const control = evento.target;
  const ajuste = control.dataset?.ajuste;
  if (!ajuste || ajuste === "volumen") return;
  if (ajuste === "noMolestar") pomodoro.noMolestar = control.checked;
  if (ajuste === "ruido") { pomodoro.ruido = control.value; actualizarSonido(); }
  if (ajuste === "minutosFoco") {
    pomodoro.minutosFoco = normalizarMinutos(control.value, pomodoro.minutosFoco);
    if (!pomodoro.activo && pomodoro.fase === "foco") pomodoro.restanteMs = pomodoro.minutosFoco * 60000;
  }
  if (ajuste === "minutosDescanso") {
    pomodoro.minutosDescanso = normalizarMinutos(control.value, pomodoro.minutosDescanso);
    if (!pomodoro.activo && pomodoro.fase === "descanso") pomodoro.restanteMs = pomodoro.minutosDescanso * 60000;
  }
  if (!enModoNoMolestar()) liberarAvisos();
  render();
});