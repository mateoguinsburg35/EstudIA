/* Recordatorios al abrir la app: un aviso con las entregas vencidas, las de hoy y mañana,
   y los exámenes de los próximos días. Se muestra una vez por día y se puede desactivar. */
const DIAS_AVISO_EXAMENES = 3;
const MAXIMO_NOMBRES = 3;

function recordatoriosActivados() {
  return leerMeta().recordatorios !== false;
}

function nombresResumidos(items) {
  const nombres = items.slice(0, MAXIMO_NOMBRES).map((item) => `“${item.titulo}”`);
  const resto = items.length - MAXIMO_NOMBRES;
  return resto > 0 ? `${nombres.join(", ")} y ${resto} más` : unirLista(nombres);
}

function textoRecordatorios() {
  const hoy = hoyIso();
  const manana = fechaAIso(sumarDias(new Date(), 1));
  const pendientes = tareasPendientes();
  const vencidas = pendientes.filter((tarea) => tarea.fecha < hoy);
  const deHoy = pendientes.filter((tarea) => tarea.fecha === hoy);
  const deManana = pendientes.filter((tarea) => tarea.fecha === manana);
  const examenes = examenesProximos().filter((examen) => diasEntre(hoy, examen.fecha) <= DIAS_AVISO_EXAMENES);

  const partes = [];
  if (vencidas.length) partes.push(`${vencidas.length === 1 ? "Tenés 1 tarea vencida" : `Tenés ${vencidas.length} tareas vencidas`}: ${nombresResumidos(vencidas)}.`);
  if (deHoy.length) partes.push(`Hoy entregás ${nombresResumidos(deHoy)}.`);
  if (deManana.length) partes.push(`Mañana entregás ${nombresResumidos(deManana)}.`);
  examenes.slice(0, MAXIMO_NOMBRES).forEach((examen) => {
    const dias = diasEntre(hoy, examen.fecha);
    const cuando = dias === 0 ? "hoy" : dias === 1 ? "mañana" : `en ${dias} días`;
    const materia = materiaPorId(examen.materiaId);
    partes.push(`Examen “${examen.titulo}”${materia ? ` (${materia.nombre})` : ""} ${cuando}.`);
  });
  if (examenes.length > MAXIMO_NOMBRES) partes.push(`Y ${examenes.length - MAXIMO_NOMBRES} exámenes más.`);
  return partes.join(" ");
}

function mostrarRecordatorios() {
  if (!recordatoriosActivados() || document.hidden) return;
  const hoy = hoyIso();
  if (leerMeta().ultimoRecordatorio === hoy) return;
  const texto = textoRecordatorios();
  if (!texto) return;
  guardarMeta({ ultimoRecordatorio: hoy });
  mostrarAviso(texto, null, 9000);
}

function seccionRecordatorios() {
  return `<h2>Recordatorios</h2><div class="panel">
    <p>Al abrir la app, un aviso te resume las entregas vencidas, las de hoy y las de mañana, y los exámenes de los próximos ${DIAS_AVISO_EXAMENES} días. Aparece una vez por día.</p>
    <label class="fila-casilla"><input type="checkbox" data-recordatorios${recordatoriosActivados() ? " checked" : ""}>Mostrar recordatorios al abrir la app</label>
    <div class="barra-acciones"><button class="boton" data-recordatorios-ver>Ver ahora</button></div></div>`;
}

document.addEventListener("change", (evento) => {
  if (evento.target.matches?.("[data-recordatorios]")) guardarMeta({ recordatorios: evento.target.checked });
});

document.addEventListener("click", (evento) => {
  if (!evento.target.closest("[data-recordatorios-ver]")) return;
  mostrarAviso(textoRecordatorios() || "No tenés entregas ni exámenes cerca. ¡Todo al día!", null, 9000);
});

window.addEventListener("load", () => setTimeout(mostrarRecordatorios, 1200));
document.addEventListener("visibilitychange", () => { if (!document.hidden) mostrarRecordatorios(); });
