/* Modo pomodoro: temporizador Pomodoro, "No molestar" y sonido de fondo (ruido generado en el navegador). */
const pomodoro = {
  fase: "foco", minutosFoco: 25, minutosDescanso: 5, restanteMs: 25 * 60000, finPrevisto: 0,
  activo: false, noMolestar: true, ruido: "ninguno", avisos: [], intervalo: null
};

function cargarAjustesPomodoro() {
  const guardado = leerMeta().pomodoro;
  if (!guardado) return;
  if (typeof guardado.minutosFoco === "number") {
    pomodoro.minutosFoco = normalizarMinutos(guardado.minutosFoco, 25);
  }
  if (typeof guardado.minutosDescanso === "number") {
    pomodoro.minutosDescanso = normalizarMinutos(guardado.minutosDescanso, 5);
  }
  if (["ninguno", "blanco", "marron"].includes(guardado.ruido)) {
    pomodoro.ruido = guardado.ruido;
  }
  if (typeof guardado.noMolestar === "boolean") {
    pomodoro.noMolestar = guardado.noMolestar;
  }
  pomodoro.restanteMs = (pomodoro.fase === "foco" ? pomodoro.minutosFoco : pomodoro.minutosDescanso) * 60000;
}

function guardarAjustesPomodoro() {
  guardarMeta({
    pomodoro: {
      minutosFoco: pomodoro.minutosFoco,
      minutosDescanso: pomodoro.minutosDescanso,
      ruido: pomodoro.ruido,
      noMolestar: pomodoro.noMolestar
    }
  });
}

cargarAjustesPomodoro();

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
  pomodoro.intervalo = setInterval(avanzarPomodoro, 1000);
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

/* El ruido suena solo mientras el temporizador de estudio está en marcha. */
function actualizarSonido() {
  detenerRuido();
  if (!(pomodoro.activo && pomodoro.fase === "foco" && pomodoro.ruido !== "ninguno")) return;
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
  const sonidos = [["ninguno", "Sin sonido"], ["blanco", "Ruido blanco"], ["marron", "Ruido marrón (más grave)"]];
  const boton = pomodoro.activo
    ? `<button class="boton primario" data-accion="pomodoro-pausar">Pausar</button>`
    : `<button class="boton primario" data-accion="pomodoro-iniciar">Iniciar</button>`;
  return `${encabezado("Pomodoro", "Temporizador Pomodoro cíclico, modo No molestar y sonido")}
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
      <label class="fila-casilla"><input type="checkbox" data-ajuste="noMolestar"${pomodoro.noMolestar ? " checked" : ""}>
        No molestar: ocultar los avisos mientras estudiás</label></div>`;
}

function normalizarMinutos(valor, respaldo) {
  const numero = Math.round(Number(valor));
  if (!Number.isFinite(numero) || numero < 1) return respaldo;
  return Math.min(240, numero);
}

document.addEventListener("change", (evento) => {
  const control = evento.target;
  const ajuste = control.dataset?.ajuste;
  if (!ajuste) return;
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
  guardarAjustesPomodoro();
  if (!enModoNoMolestar()) liberarAvisos();
  render();
});

document.addEventListener("change", (evento) => {
  const control = evento.target;
  const ajuste = control.dataset?.ajuste;
  if (!ajuste) return;
  if (ajuste === "noMolestar") pomodoro.noMolestar = control.checked;
  if (ajuste === "ruido") { pomodoro.ruido = control.value; actualizarSonido(); }
  if (ajuste === "minutosFoco") {
    pomodoro.minutosFoco = Number(control.value);
    if (!pomodoro.activo && pomodoro.fase === "foco") pomodoro.restanteMs = pomodoro.minutosFoco * 60000;
  }
  if (ajuste === "minutosDescanso") {
    pomodoro.minutosDescanso = Number(control.value);
    if (!pomodoro.activo && pomodoro.fase === "descanso") pomodoro.restanteMs = pomodoro.minutosDescanso * 60000;
  }
  if (!enModoNoMolestar()) liberarAvisos();
  render();
});

document.addEventListener("change", (evento) => {
  const control = evento.target;
  const ajuste = control.dataset?.ajuste;
  if (!ajuste) return;
  if (ajuste === "noMolestar") pomodoro.noMolestar = control.checked;
  if (ajuste === "ruido") { pomodoro.ruido = control.value; actualizarSonido(); }
  if (ajuste === "minutosFoco") {
    pomodoro.minutosFoco = Number(control.value);
    if (!pomodoro.activo && pomodoro.fase === "foco") pomodoro.restanteMs = pomodoro.minutosFoco * 60000;
  }
  if (!enModoNoMolestar()) liberarAvisos();
  render();
});
