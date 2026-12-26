"use strict";

/* ===== 1. Constantes ===== */
const CLAVE_ALMACENAMIENTO = "estudia:v1";
const PRIORIDADES = [
  { valor: "alta", texto: "Alta" },
  { valor: "media", texto: "Media" },
  { valor: "baja", texto: "Baja" }
];
const PESO_PRIORIDAD = { alta: 0, media: 1, baja: 2 };
const TIPOS_TAREA = ["Tarea", "Trabajo práctico"];
const PALETA_COLORES = [
  { valor: "#3347E0", nombre: "Azul" }, { valor: "#D6336C", nombre: "Rosa" },
  { valor: "#D32F2F", nombre: "Rojo" }, { valor: "#E8590C", nombre: "Naranja" },
  { valor: "#E0A800", nombre: "Amarillo" }, { valor: "#1F8A5B", nombre: "Verde" },
  { valor: "#0E7C93", nombre: "Turquesa" }, { valor: "#7B3FE4", nombre: "Violeta" },
  { valor: "#8A5A44", nombre: "Marrón" }, { valor: "#5B6480", nombre: "Gris" }
];
const COLORES_MATERIA = PALETA_COLORES.map((color) => color.valor);
const DIAS_SEMANA = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"];
const REPETICIONES = [
  { valor: "no", texto: "No se repite" },
  { valor: "dia", texto: "Diariamente" },
  { valor: "semana", texto: "Semanalmente" },
  { valor: "mes", texto: "Mensualmente" },
  { valor: "anio", texto: "Anualmente" }
];

/* ===== 2. Estado y almacenamiento ===== */
const COLECCIONES = ["materias", "tareas", "examenes", "horarios", "eventos"];
const CLAVE_META = "estudia:meta:v1"; // datos propios de este dispositivo (no se sincronizan)
let datos = { materias: [], tareas: [], examenes: [], horarios: [], eventos: [], eliminados: {} };
let vistaActual = "presentacion"; // lo primero que se ve es la presentación
let mesVisible = primerDiaDelMes(new Date());
let diaSeleccionado = hoyIso();
let modoCalendario = "mes"; // "mes" o "semana"
let temporizadorAviso = null;
let accionDeshacer = null;
let materiaAbierta = null; // id de la materia cuyo detalle se está mostrando

function cargarDatos() {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_ALMACENAMIENTO));
    if (guardado) {
      datos.materias = guardado.materias || [];
      datos.tareas = guardado.tareas || [];
      datos.examenes = guardado.examenes || [];
      datos.horarios = guardado.horarios || [];
      datos.eventos = guardado.eventos || [];
      datos.eliminados = guardado.eliminados || {};
      asegurarMarcasDeModificacion();
    }
  } catch (error) {
    console.error("No se pudieron leer los datos guardados:", error);
  }
}

/* Cada elemento lleva la hora de su última modificación; la sincronización la usa para fusionar. */
function asegurarMarcasDeModificacion() {
  let hubo = false;
  COLECCIONES.forEach((nombre) => datos[nombre].forEach((item) => {
    if (!item.modificado) { item.modificado = Date.now(); hubo = true; }
  }));
  if (hubo) guardarLocal();
}

function estampar(valores) {
  return { ...valores, modificado: Date.now() };
}

function registrarEliminaciones(elementos) {
  elementos.forEach((elemento) => { datos.eliminados[elemento.id] = Date.now(); });
}

function leerMeta() {
  try { return JSON.parse(localStorage.getItem(CLAVE_META)) || {}; } catch (error) { return {}; }
}

function guardarMeta(cambios) {
  try { localStorage.setItem(CLAVE_META, JSON.stringify({ ...leerMeta(), ...cambios })); } catch (error) { /* sin almacenamiento */ }
}

function guardarLocal() {
  try {
    localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(datos));
  } catch (error) {
    mostrarAviso("No se pudo guardar en este navegador. Los cambios se perderán al cerrar.");
  }
}

function guardarDatos() {
  guardarLocal();
  programarSincronizacion();
}

function guardarYRenderizar() {
  guardarDatos();
  render();
}

/* ===== 3. Utilidades ===== */
function nuevoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function escaparHtml(texto) {
  const reemplazos = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(texto).replace(/[&<>"']/g, (caracter) => reemplazos[caracter]);
}

function fechaAIso(fecha) {
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

function isoAFecha(iso) {
  const [anio, mes, dia] = iso.split("-").map(Number);
  return new Date(anio, mes - 1, dia);
}

function hoyIso() {
  return fechaAIso(new Date());
}

function primerDiaDelMes(fecha) {
  return new Date(fecha.getFullYear(), fecha.getMonth(), 1);
}

function diasHasta(iso) {
  return Math.round((isoAFecha(iso) - isoAFecha(hoyIso())) / 86400000);
}

function textoDias(dias) {
  if (dias === 0) return "hoy";
  if (dias === 1) return "mañana";
  if (dias === -1) return "ayer";
  return dias > 1 ? `en ${dias} días` : `hace ${-dias} días`;
}

function formatearFecha(iso, opciones = { weekday: "short", day: "numeric", month: "short" }) {
  return isoAFecha(iso).toLocaleDateString("es-AR", opciones);
}

function capitalizar(texto) {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/* Con "No molestar" activo se retienen los avisos, salvo los que traen un "Deshacer". */
function mostrarAviso(texto, deshacer, duracion) {
  if (enModoNoMolestar() && !deshacer) { pomodoro.avisos.push(texto); return; }
  const aviso = document.getElementById("aviso");
  accionDeshacer = deshacer || null;
  aviso.innerHTML = `<span>${escaparHtml(texto)}</span>${deshacer ? `<button class="boton chico" data-accion="deshacer">Deshacer</button>` : ""}`;
  aviso.hidden = false;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => { aviso.hidden = true; accionDeshacer = null; }, deshacer ? 7000 : (duracion || 3500));
}

/* ===== 4. Consultas sobre los datos ===== */
function materiaPorId(id) {
  return datos.materias.find((materia) => materia.id === id);
}

function ordenarPorFechaYPrioridad(a, b) {
  return a.fecha.localeCompare(b.fecha) || PESO_PRIORIDAD[a.prioridad] - PESO_PRIORIDAD[b.prioridad];
}

function tareasPendientes() {
  return datos.tareas.filter((tarea) => !tarea.completada).sort(ordenarPorFechaYPrioridad);
}

function tareasCompletadas() {
  return datos.tareas.filter((tarea) => tarea.completada).sort(ordenarPorFechaYPrioridad);
}

function examenesProximos() {
  return datos.examenes.filter((examen) => examen.fecha >= hoyIso()).sort(ordenarPorFechaYPrioridad);
}

function examenesPasados() {
  return datos.examenes.filter((examen) => examen.fecha < hoyIso()).sort(ordenarPorFechaYPrioridad).reverse();
}

function actividadesDelDia(iso) {
  return {
    tareas: datos.tareas.filter((tarea) => tarea.fecha === iso),
    examenes: datos.examenes.filter((examen) => examen.fecha === iso),
    eventos: datos.eventos.filter((evento) => eventoOcurreEn(evento, iso))
      .sort((a, b) => (a.inicio || "").localeCompare(b.inicio || ""))
  };
}

/* ===== Eventos del calendario (con o sin repetición) ===== */
function diasEntre(isoA, isoB) {
  return Math.round((isoAFecha(isoB) - isoAFecha(isoA)) / 86400000);
}

function diasDeEvento(evento) {
  return String(evento.dias || "").split(",").filter(Boolean).map(Number);
}

function eventoOcurreEn(evento, iso) {
  if (iso < evento.fecha || (evento.hasta && iso > evento.hasta)) return false;
  if (iso === evento.fecha) return true;
  const cada = Math.max(1, Number(evento.cada) || 1);
  const inicio = isoAFecha(evento.fecha);
  const fecha = isoAFecha(iso);
  switch (evento.repite) {
    case "dia":
      return diasEntre(evento.fecha, iso) % cada === 0;
    case "semana": {
      const dias = diasDeEvento(evento);
      const permitidos = dias.length ? dias : [desdeElLunes(inicio)];
      const lunesInicio = fechaAIso(sumarDias(inicio, -desdeElLunes(inicio)));
      const lunesFecha = fechaAIso(sumarDias(fecha, -desdeElLunes(fecha)));
      return permitidos.includes(desdeElLunes(fecha)) && (diasEntre(lunesInicio, lunesFecha) / 7) % cada === 0;
    }
    case "mes": {
      const meses = (fecha.getFullYear() - inicio.getFullYear()) * 12 + fecha.getMonth() - inicio.getMonth();
      return fecha.getDate() === inicio.getDate() && meses % cada === 0;
    }
    case "anio":
      return fecha.getMonth() === inicio.getMonth() && fecha.getDate() === inicio.getDate()
        && (fecha.getFullYear() - inicio.getFullYear()) % cada === 0;
    default:
      return false;
  }
}

function unirLista(items) {
  return items.length > 1 ? `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}` : (items[0] || "");
}

function textoRepeticion(evento) {
  const cada = Math.max(1, Number(evento.cada) || 1);
  let texto;
  if (evento.repite === "dia") texto = cada === 1 ? "Todos los días" : `Cada ${cada} días`;
  else if (evento.repite === "semana") {
    const dias = diasDeEvento(evento);
    const nombres = unirLista((dias.length ? dias : [desdeElLunes(isoAFecha(evento.fecha))])
      .sort((a, b) => a - b).map((dia) => NOMBRES_DIAS[dia].toLowerCase()));
    texto = `${cada === 1 ? "Todas las semanas" : `Cada ${cada} semanas`}: ${nombres}`;
  } else if (evento.repite === "mes") {
    const dia = isoAFecha(evento.fecha).getDate();
    texto = `${cada === 1 ? "Todos los meses" : `Cada ${cada} meses`} (día ${dia})`;
  } else if (evento.repite === "anio") texto = cada === 1 ? "Todos los años" : `Cada ${cada} años`;
  else return "No se repite";
  return evento.hasta ? `${texto}, hasta ${formatearFecha(evento.hasta, { day: "numeric", month: "short", year: "numeric" })}` : texto;
}

function textoHoraEvento(evento) {
  return evento.horario === "con" && evento.inicio ? `${evento.inicio} a ${evento.fin}` : "Todo el día";
}

/* ===== 5. Piezas de interfaz reutilizables ===== */
function etiquetaMateria(materiaId) {
  const materia = materiaPorId(materiaId);
  if (!materia) return `<span class="materia">Sin materia</span>`;
  return `<span class="materia" style="--c:${escaparHtml(materia.color)}">${escaparHtml(materia.nombre)}</span>`;
}

function etiquetaPrioridad(prioridad) {
  const texto = PRIORIDADES.find((p) => p.valor === prioridad)?.texto || prioridad;
  return `<span class="prio prio-${escaparHtml(prioridad)}">${texto}</span>`;
}

function selectorPrioridad(tipo, id, valorActual) {
  const opciones = PRIORIDADES
    .map((p) => `<option value="${p.valor}"${p.valor === valorActual ? " selected" : ""}>${p.texto}</option>`)
    .join("");
  return `<select class="boton chico prio-sel prio-${escaparHtml(valorActual)}" aria-label="Prioridad" data-accion="cambiar-prioridad" data-tipo="${tipo}" data-id="${id}">${opciones}</select>`;
}

function botonesEdicion(tipo, id) {
  return `<button class="boton chico" data-accion="editar-${tipo}" data-id="${id}">Editar</button>
          <button class="boton chico peligro" data-accion="eliminar-${tipo}" data-id="${id}">Eliminar</button>`;
}

function textoFecha(iso, resaltarVencida) {
  const vencida = resaltarVencida && diasHasta(iso) < 0;
  return `<span class="${vencida ? "vencida" : ""}">${formatearFecha(iso)} (${textoDias(diasHasta(iso))})</span>`;
}

/* Convierte los enlaces http(s) de una descripción en vínculos, escapando antes el resto del texto. */
function enlazar(texto) {
  return escaparHtml(texto).replace(/https?:\/\/[^\s<]+/g, (url) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer">${url.length > 45 ? url.slice(0, 42) + "…" : url}</a>`);
}

function descripcionHtml(item) {
  return item.descripcion ? `<div class="descripcion">${enlazar(item.descripcion)}</div>` : "";
}

function filaTarea(tarea, conControles) {
  return `<li class="fila fila-prio-${escaparHtml(tarea.prioridad)}${tarea.completada ? " hecha" : ""}">
    <input type="checkbox" class="casilla" aria-label="Completada" data-accion="alternar-tarea" data-id="${tarea.id}"${tarea.completada ? " checked" : ""}>
    <div class="fila-texto"><strong>${escaparHtml(tarea.titulo)}</strong>
      <div class="meta">${etiquetaMateria(tarea.materiaId)}<span>${escaparHtml(tarea.tipo)}</span>${textoFecha(tarea.fecha, !tarea.completada)}</div>${descripcionHtml(tarea)}</div>
    <div class="acciones">${conControles ? selectorPrioridad("tarea", tarea.id, tarea.prioridad) + botonesEdicion("tarea", tarea.id) : etiquetaPrioridad(tarea.prioridad)}</div>
  </li>`;
}

function filaExamen(examen, conControles) {
  const materia = materiaPorId(examen.materiaId);
  return `<li class="fila fila-prio-${escaparHtml(examen.prioridad)}">
    <span class="marca-color" style="--c:${escaparHtml(materia ? materia.color : "#5B6480")}" title="Examen"></span>
    <div class="fila-texto"><strong>Examen: ${escaparHtml(examen.titulo)}</strong>
      <div class="meta">${etiquetaMateria(examen.materiaId)}${textoFecha(examen.fecha, false)}</div>${descripcionHtml(examen)}</div>
    <div class="acciones">${conControles ? selectorPrioridad("examen", examen.id, examen.prioridad) + botonesEdicion("examen", examen.id) : etiquetaPrioridad(examen.prioridad)}</div>
  </li>`;
}

function filaEvento(evento, conControles) {
  return `<li class="fila">
    <span class="marca-color" style="--c:${escaparHtml(evento.color)}" title="Evento"></span>
    <div class="fila-texto"><strong>${escaparHtml(evento.titulo)}</strong>
      <div class="meta"><span>${textoHoraEvento(evento)}</span><span>${escaparHtml(textoRepeticion(evento))}</span></div>${descripcionHtml(evento)}</div>
    <div class="acciones">${conControles ? botonesEdicion("evento", evento.id) : `<span class="meta">Evento</span>`}</div></li>`;
}

function listaDeFilas(filas, mensajeVacio) {
  const contenido = filas.length ? filas.join("") : `<li class="vacio-lista">${mensajeVacio}</li>`;
  return `<ul class="lista">${contenido}</ul>`;
}

function encabezado(titulo, subtitulo, botones = "") {
  return `<header class="encabezado"><div><h1>${titulo}</h1><div class="subtitulo">${subtitulo}</div></div><div class="barra-acciones">${botones}</div></header>`;
}

const BOTON_NUEVA_ACTIVIDAD = `<button class="boton primario" data-accion="nueva-actividad">Nueva actividad</button>`;
const BOTON_NUEVA_TAREA = `<button class="boton primario" data-accion="nueva-tarea">Nueva tarea</button>`;
const BOTON_NUEVO_EXAMEN = `<button class="boton primario" data-accion="nuevo-examen">Nuevo examen</button>`;

/* Aviso para cuando no hay materias; devuelve "" si ya existe alguna. */
function avisoSinMaterias() {
  if (datos.materias.length) return "";
  return `<section aria-label="Aviso: faltan materias" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:1rem;margin:0 0 1.5rem;padding:1rem 1.25rem;border:2px solid #B36B00;border-radius:12px;background:rgba(179,107,0,.14)">
    <div style="flex:1 1 16rem"><strong>Primero creá una materia</strong>
      <div>Sin materias no podés cargar tareas, exámenes ni clases.</div></div>
    <button class="boton primario" data-accion="nueva-materia">Crear materia</button>
  </section>`;
}

/* ===== 6. Vistas ===== */
function vistaInicio() {
  const lunes = sumarDias(new Date(), -desdeElLunes(new Date()));
  const desde = fechaAIso(lunes);
  const hasta = fechaAIso(sumarDias(lunes, 6));
  const deLaSemana = (item) => item.fecha >= desde && item.fecha <= hasta;
  const total = datos.tareas.filter(deLaSemana).length;
  const hechas = tareasCompletadas().filter(deLaSemana).length;
  const porcentaje = total ? Math.round((hechas / total) * 100) : 0;
  const hoy = actividadesDelDia(hoyIso());
  const pendientes = tareasPendientes().filter(deLaSemana);
  const examenes = examenesProximos().filter(deLaSemana);
  const titular = total ? `Completaste el ${porcentaje} % de tus tareas` : "No tenés tareas para esta semana";

  const filasHoy = [...clasesDeHoy().map((c) => filaClase(c, false)), ...hoy.eventos.map((e) => filaEvento(e, false)), ...hoy.examenes.map((e) => filaExamen(e, false)), ...hoy.tareas.map((t) => filaTarea(t, false))];
  const fechaHoy = capitalizar(formatearFecha(hoyIso(), { weekday: "long", day: "numeric", month: "long" }));

  return `${encabezado("Panel diario", fechaHoy)}${avisoSinMaterias()}${avisoDeCopia()}
    <section aria-label="Progreso académico">
      <p class="titular">${titular}</p>
      <div class="barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${porcentaje}"><span style="width:${porcentaje}%"></span></div>
      <p class="meta">${hechas} de ${total} completadas</p>
    </section>
    <h2>Actividades de hoy</h2>
    ${listaDeFilas(filasHoy, "No tenés actividades para hoy.")}
    <h2>Tareas pendientes (esta semana)</h2>
    <div class="tareas-panel">${listaDeFilas(pendientes.map((t) => filaTarea(t, false)), "No tenés tareas pendientes esta semana.")}</div>
    <h2>Próximos exámenes (esta semana)</h2>
    ${listaDeFilas(examenes.map((e) => filaExamen(e, false)), "No hay exámenes próximos esta semana.")}`;
}

function sumarDias(fecha, cantidad) {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + cantidad);
}

function desdeElLunes(fecha) {
  return (fecha.getDay() + 6) % 7; // la semana empieza el lunes
}

function celdaCalendario(fecha, otroMes) {
  const iso = fechaAIso(fecha);
  const { tareas, examenes, eventos } = actividadesDelDia(iso);
  const items = [
    ...examenes.map((e) => ({ clase: "examen", titulo: `Examen: ${e.titulo}`, materiaId: e.materiaId })),
    ...eventos.map((e) => ({ clase: "evento", titulo: e.horario === "con" && e.inicio ? `${e.inicio} ${e.titulo}` : e.titulo, color: e.color })),
    ...tareas.map((t) => ({ clase: t.completada ? "hecha" : "", titulo: t.titulo, materiaId: t.materiaId }))
  ];
  const maximo = modoCalendario === "semana" ? items.length : 3;
  const chips = items.slice(0, maximo).map((item) => {
    const materia = materiaPorId(item.materiaId);
    const color = item.color ?? (materia ? materia.color : "#5B6480");
    return `<span class="chip ${item.clase}" style="--c:${escaparHtml(color)}">${escaparHtml(item.titulo)}</span>`;
  }).join("");
  const resto = items.length > maximo ? `<span class="mas">+${items.length - maximo}</span>` : "";
  const clases = ["cal-dia", otroMes ? "otro-mes" : "", iso === hoyIso() ? "hoy" : "", iso === diaSeleccionado ? "seleccionado" : ""].join(" ");
  const nombre = fecha.toLocaleDateString("es-AR", { day: "numeric", month: "long" });
  return `<button class="${clases}" data-accion="elegir-dia" data-fecha="${iso}" aria-label="${nombre}, ${items.length} actividades">
    <span class="numero">${fecha.getDate()}</span><span class="chips">${chips}${resto}</span></button>`;
}

function vistaCalendario() {
  const semanal = modoCalendario === "semana";
  const referencia = semanal ? isoAFecha(diaSeleccionado) : mesVisible;
  const desfase = desdeElLunes(referencia);
  const inicio = sumarDias(referencia, -desfase);
  const diasDelMes = new Date(referencia.getFullYear(), referencia.getMonth() + 1, 0).getDate();
  const total = semanal ? 7 : Math.ceil((desfase + diasDelMes) / 7) * 7;

  let celdas = DIAS_SEMANA.map((dia) => `<div class="dia-semana">${dia}</div>`).join("");
  for (let i = 0; i < total; i++) {
    const fecha = sumarDias(inicio, i);
    celdas += celdaCalendario(fecha, !semanal && fecha.getMonth() !== referencia.getMonth());
  }

  const delDia = actividadesDelDia(diaSeleccionado);
  const filasDia = [...delDia.eventos.map((e) => filaEvento(e, true)), ...delDia.examenes.map((e) => filaExamen(e, true)), ...delDia.tareas.map((t) => filaTarea(t, true))];
  const corta = (fecha) => fecha.toLocaleDateString("es-AR", { day: "numeric", month: "short", year: "numeric" });
  const periodo = semanal
    ? `${corta(inicio)} – ${corta(sumarDias(inicio, 6))}`
    : capitalizar(mesVisible.toLocaleDateString("es-AR", { month: "long", year: "numeric" }));
  const modos = [["mes", "Mes"], ["semana", "Semana"]].map(([modo, texto]) =>
    `<button class="boton${modo === modoCalendario ? " primario" : ""}" data-accion="modo-calendario" data-modo="${modo}" aria-pressed="${modo === modoCalendario}">${texto}</button>`).join("");
  const selector = (clase) => `<div class="barra-acciones selector-modo ${clase}">${modos}</div>`;
  const navegacion = `<div class="nav-calendario">${selector("en-encabezado")}<div class="barra-acciones flechas">
    <button class="boton" data-accion="periodo-anterior" aria-label="${semanal ? "Semana anterior" : "Mes anterior"}">‹</button>
    <button class="boton" data-accion="mes-hoy">Hoy</button>
    <button class="boton" data-accion="periodo-siguiente" aria-label="${semanal ? "Semana siguiente" : "Mes siguiente"}">›</button></div></div>`;

  return `${encabezado("Calendario", periodo, navegacion)}
    <div class="cal${semanal ? " semanal" : ""}">${celdas}</div>
    ${selector("bajo-agenda")}
    <h2>${capitalizar(formatearFecha(diaSeleccionado, { weekday: "long", day: "numeric", month: "long" }))}</h2>
    ${listaDeFilas(filasDia, "No hay actividades este día.")}
    <div class="barra-acciones" style="margin-top:1rem">${BOTON_NUEVA_ACTIVIDAD}</div>`;
}

function vistaTareas() {
  return `${encabezado("Tareas", "Tareas y trabajos prácticos", BOTON_NUEVA_TAREA)}${avisoSinMaterias()}${barraFiltros("tareas")}<div id="resultados">${resultadosTareas()}</div>`;
}

function vistaExamenes() {
  return `${encabezado("Exámenes", "Fechas de evaluación por materia", BOTON_NUEVO_EXAMEN)}${avisoSinMaterias()}${barraFiltros("examenes")}<div id="resultados">${resultadosExamenes()}</div>`;
}

function vistaMaterias() {
  const filas = datos.materias.map((materia) => {
    const cantidadTareas = tareasPendientes().filter((t) => t.materiaId === materia.id).length;
    const cantidadExamenes = examenesProximos().filter((e) => e.materiaId === materia.id).length;
    const abierta = materia.id === materiaAbierta;
    return `<li class="fila tarjeta-materia${abierta ? " abierta" : ""}" style="--c:${escaparHtml(materia.color)}" data-accion="alternar-materia" data-id="${materia.id}">
      <span class="marca-color" style="--c:${escaparHtml(materia.color)}"></span>
      <div class="fila-texto"><button class="nombre-materia" data-accion="alternar-materia" data-id="${materia.id}" aria-expanded="${abierta}"><strong>${escaparHtml(materia.nombre)}</strong></button>
        <div class="meta"><span>${cantidadTareas} ${cantidadTareas === 1 ? "tarea pendiente" : "tareas pendientes"}</span><span>${cantidadExamenes} ${cantidadExamenes === 1 ? "examen próximo" : "exámenes próximos"}</span></div></div>
      <div class="acciones">${botonesEdicion("materia", materia.id)}</div></li>${abierta ? detalleMateria(materia) : ""}`;
  });
  const boton = `<button class="boton primario" data-accion="nueva-materia">Nueva materia</button>`;
  return `${encabezado("Materias", "Las materias que cursás", boton)}
    ${listaDeFilas(filas, "Todavía no creaste materias. Empezá agregando la primera.")}`;
}

/* Detalle de una materia: sus tareas pendientes y sus próximos exámenes. */
function detalleMateria(materia) {
  const tareas = tareasPendientes().filter((tarea) => tarea.materiaId === materia.id);
  const examenes = examenesProximos().filter((examen) => examen.materiaId === materia.id);
  return `<li class="detalle-materia" style="--c:${escaparHtml(materia.color)}">
    <button class="boton chico cerrar-detalle" data-accion="cerrar-materia" aria-label="Cerrar detalle">✕</button>
    <div class="detalle-titulo">${escaparHtml(materia.nombre)}</div>
    <h3>Tareas pendientes (${tareas.length})</h3>
    ${listaDeFilas(tareas.map((t) => filaTarea(t, true)), "No hay tareas pendientes en esta materia.")}
    <h3>Próximos exámenes (${examenes.length})</h3>
    ${listaDeFilas(examenes.map((e) => filaExamen(e, true)), "No hay exámenes próximos en esta materia.")}</li>`;
}

const VISTAS = {
  presentacion: vistaPresentacion,
  inicio: vistaInicio,
  calendario: vistaCalendario,
  tareas: vistaTareas,
  examenes: vistaExamenes,
  materias: vistaMaterias,
  horario: vistaHorario,
  pomodoro: vistaPomodoro,
  datos: vistaDatos
};

function vistaDatos() {
  return `${encabezado("Configuración", "Sincronización, recordatorios y copias de seguridad")}${seccionSincronizacion()}${seccionRecordatorios()}${seccionInstalacion()}${seccionCopias()}`;
}

function render() {
  datos.eventos ??= []; // por si los datos llegan de una versión sin eventos
  document.querySelectorAll(".menu nav [data-vista]").forEach((boton) => {
    const activa = boton.dataset.vista === vistaActual;
    boton.classList.toggle("activa", activa);
    if (activa) boton.setAttribute("aria-current", "page"); else boton.removeAttribute("aria-current");
  });
  document.getElementById("contenido").innerHTML = VISTAS[vistaActual]();
  actualizarReloj();
}

/* ===== 7. Formularios (ventana de diálogo) ===== */
/* Devuelve "#rrggbb" en minúsculas si el texto es un color hexadecimal válido; si no, null. */
function normalizarColor(texto) {
  const coincidencia = String(texto || "").trim().match(/^#?([0-9a-f]{6})$/i);
  return coincidencia ? `#${coincidencia[1].toLowerCase()}` : null;
}

/* Cambia el texto de un botón un instante para confirmar la acción (los avisos quedan detrás del diálogo). */
function textoTemporal(boton, texto) {
  boton.dataset.original ??= boton.textContent;
  boton.textContent = texto;
  clearTimeout(boton.temporizador);
  boton.temporizador = setTimeout(() => { boton.textContent = boton.dataset.original; }, 1200);
}

/* Selector de color: colores sugeridos, selector libre, código hexadecimal y copiar/pegar entre materias y eventos. */
function configurarCampoColor(caja) {
  const selector = caja.querySelector('input[type="color"]');
  const hex = caja.querySelector(".color-hex");
  const muestras = [...caja.querySelectorAll("[data-color]")];
  const fijar = (color) => {
    selector.value = color;
    hex.value = color.toUpperCase();
    muestras.forEach((muestra) => muestra.setAttribute("aria-pressed", String(muestra.dataset.color.toLowerCase() === color)));
  };
  muestras.forEach((muestra) => muestra.addEventListener("click", () => fijar(muestra.dataset.color.toLowerCase())));
  selector.addEventListener("input", () => fijar(selector.value));
  hex.addEventListener("input", () => { const color = normalizarColor(hex.value); if (color) fijar(color); });
  hex.addEventListener("change", () => { hex.value = selector.value.toUpperCase(); });

  caja.querySelector("[data-color-copiar]").addEventListener("click", async (evento) => {
    const color = selector.value.toUpperCase();
    guardarMeta({ colorCopiado: color }); // queda también dentro de la app por si el portapapeles no está disponible
    try { await navigator.clipboard.writeText(color); } catch { /* sin permiso: queda guardado en la app */ }
    textoTemporal(evento.currentTarget, "¡Copiado!");
  });

  caja.querySelector("[data-color-pegar]").addEventListener("click", async (evento) => {
    let color = null;
    try { color = normalizarColor(await navigator.clipboard.readText()); } catch { /* sin permiso o no disponible */ }
    color ||= normalizarColor(leerMeta().colorCopiado);
    if (color) fijar(color);
    textoTemporal(evento.currentTarget, color ? "¡Pegado!" : "Sin color");
  });
}

function abrirFormulario({ titulo, mensaje = "", campos = [], valores = {}, textoBoton = "Guardar", peligro = false, alGuardar }) {
  const dialogo = document.getElementById("dialogo");
  /* Un campo con "mostrarSi" ({ campo, valores } o una lista de ellos) solo se ve y se envía cuando se cumplen todas las condiciones. */
  const envolver = (campo, html) => campo.mostrarSi
    ? `<div class="condicional" data-condiciones="${escaparHtml(JSON.stringify([].concat(campo.mostrarSi)))}">${html}</div>`
    : html;
  const camposHtml = campos.map((campo) => {
    const valor = valores[campo.nombre] ?? "";
    if (campo.tipo === "dias") {
      const marcados = Array.isArray(valor) ? valor : [];
      return envolver(campo, `<fieldset class="dias"><legend>${campo.etiqueta}</legend><div class="dias-opciones">${campo.opciones.map((o) =>
        `<label class="dia-opcion"><input type="checkbox" name="${campo.nombre}" value="${escaparHtml(o.valor)}" aria-label="${escaparHtml(o.texto)}"${marcados.includes(o.valor) ? " checked" : ""}><span>${escaparHtml(o.texto.slice(0, 3))}</span></label>`).join("")}</div></fieldset>`);
    }
    if (campo.tipo === "color") {
      const actual = normalizarColor(valor) || PALETA_COLORES[0].valor.toLowerCase();
      return envolver(campo, `<fieldset class="campo-color" data-campo-color><legend>${campo.etiqueta}</legend>
        <div class="paleta">${PALETA_COLORES.map((c) =>
          `<button type="button" class="muestra" data-color="${c.valor}" style="--c:${c.valor}" aria-label="${c.nombre}" aria-pressed="${c.valor.toLowerCase() === actual}"></button>`).join("")}</div>
        <div class="color-personalizado">
          <input type="color" name="${campo.nombre}" value="${actual}" aria-label="Elegir otro color">
          <input type="text" class="color-hex" value="${actual.toUpperCase()}" maxlength="7" autocomplete="off" spellcheck="false" aria-label="Código del color">
          <button type="button" class="boton chico" data-color-copiar>Copiar</button>
          <button type="button" class="boton chico" data-color-pegar>Pegar</button></div></fieldset>`);
    }
    const requerido = campo.opcional ? "" : " required";
    let control;
    if (campo.tipo === "select") {
      control = `<select name="${campo.nombre}">${campo.opciones.map((o) =>
        `<option value="${escaparHtml(o.valor)}"${o.valor === valor ? " selected" : ""}>${escaparHtml(o.texto)}</option>`).join("")}</select>`;
    } else if (campo.tipo === "textarea") {
      control = `<textarea name="${campo.nombre}" rows="3" maxlength="1500">${escaparHtml(valor)}</textarea>`;
    } else {
      control = `<input name="${campo.nombre}" type="${campo.tipo}" value="${escaparHtml(valor)}"${requerido}${campo.tipo === "text" ? ' maxlength="80" autocomplete="off"' : ""}${campo.min !== undefined ? ` min="${campo.min}"` : ""}${campo.max !== undefined ? ` max="${campo.max}"` : ""}${campo.modo ? ` inputmode="${campo.modo}"` : ""}>`;
    }
    return envolver(campo, `<label>${campo.etiqueta}${control}</label>`);
  }).join("");

  dialogo.innerHTML = `<form><h2>${titulo}</h2>${mensaje ? `<p>${mensaje}</p>` : ""}${camposHtml}
    <div class="acciones-dialogo"><button type="button" class="boton" data-accion="cerrar-dialogo">Cancelar</button>
    <button class="boton ${peligro ? "eliminar" : "primario"}">${textoBoton}</button></div></form>`;

  const formularioActual = dialogo.querySelector("form");
  formularioActual.querySelectorAll("[data-campo-color]").forEach(configurarCampoColor);
  const actualizarCondicionales = () => {
    formularioActual.querySelectorAll(".condicional").forEach((caja) => {
      const visible = JSON.parse(caja.dataset.condiciones).every((c) => c.valores.includes(formularioActual.elements[c.campo].value));
      caja.hidden = !visible;
      caja.querySelectorAll("input, select, textarea").forEach((control) => { control.disabled = !visible; });
    });
  };
  formularioActual.addEventListener("change", actualizarCondicionales);
  actualizarCondicionales();

  formularioActual.addEventListener("submit", (evento) => {
    evento.preventDefault();
    const formulario = new FormData(evento.target);
    const valoresIngresados = Object.fromEntries(formulario);
    Object.keys(valoresIngresados).forEach((clave) => { valoresIngresados[clave] = valoresIngresados[clave].trim(); });
    campos.filter((c) => c.tipo === "dias").forEach((c) => { valoresIngresados[c.nombre] = formulario.getAll(c.nombre); }); // casillas múltiples
    if (campos.some((c) => c.tipo === "text" && !valoresIngresados[c.nombre])) return;
    dialogo.close();
    alGuardar(valoresIngresados);
  });
  dialogo.showModal();
}

function opcionesDeMaterias() {
  return datos.materias.map((materia) => ({ valor: materia.id, texto: materia.nombre }));
}

function hayMaterias() {
  if (datos.materias.length) return true;
  vistaActual = "materias";
  render();
  mostrarAviso("Primero creá una materia para poder asociarle actividades.");
  return false;
}

function formularioMateria(materia) {
  const colorInicial = COLORES_MATERIA[datos.materias.length % COLORES_MATERIA.length];
  abrirFormulario({
    titulo: materia ? "Editar materia" : "Nueva materia",
    campos: [
      { nombre: "nombre", etiqueta: "Nombre", tipo: "text" },
      { nombre: "color", etiqueta: "Color", tipo: "color" }
    ],
    valores: materia || { color: colorInicial },
    alGuardar(valores) {
      if (materia) Object.assign(materia, estampar(valores));
      else datos.materias.push({ id: nuevoId(), ...estampar(valores) });
      guardarYRenderizar();
    }
  });
}

function formularioTarea(tarea) {
  if (!hayMaterias()) return;
  const fechaInicial = vistaActual === "calendario" ? diaSeleccionado : hoyIso();
  const campos = [
    { nombre: "titulo", etiqueta: "Título", tipo: "text" },
    { nombre: "tipo", etiqueta: "Tipo", tipo: "select", opciones: TIPOS_TAREA.map((t) => ({ valor: t, texto: t })) },
    { nombre: "materiaId", etiqueta: "Materia", tipo: "select", opciones: opcionesDeMaterias() },
    { nombre: "fecha", etiqueta: "Fecha de entrega", tipo: "date" },
    { nombre: "prioridad", etiqueta: "Prioridad", tipo: "select", opciones: PRIORIDADES.map((p) => ({ valor: p.valor, texto: p.texto })) },
    { nombre: "descripcion", etiqueta: "Descripción o enlaces (consigna, material)", tipo: "textarea", opcional: true }
  ];
  abrirFormulario({
    titulo: tarea ? "Editar tarea" : "Nueva tarea",
    campos,
    valores: tarea || { tipo: TIPOS_TAREA[0], materiaId: datos.materias[0].id, fecha: fechaInicial, prioridad: "media" },
    alGuardar(valores) {
      if (tarea) Object.assign(tarea, estampar(valores));
      else datos.tareas.push({ id: nuevoId(), completada: false, ...estampar(valores) });
      guardarYRenderizar();
    }
  });
}

/* Campos propios de un evento. "base" son condiciones extra para mostrarlos (en "Nueva actividad" solo van con el tipo Evento). */
function camposDeEvento(base = []) {
  const cuando = (...extra) => { const condiciones = [...base, ...extra]; return condiciones.length ? { mostrarSi: condiciones } : {}; };
  const seRepite = { campo: "repite", valores: ["dia", "semana", "mes", "anio"] };
  return [
    { nombre: "horario", etiqueta: "Horario", tipo: "select", opciones: [{ valor: "con", texto: "A una hora determinada" }, { valor: "todo", texto: "Todo el día" }], ...cuando() },
    { nombre: "inicio", etiqueta: "Desde", tipo: "time", ...cuando({ campo: "horario", valores: ["con"] }) },
    { nombre: "fin", etiqueta: "Hasta", tipo: "time", ...cuando({ campo: "horario", valores: ["con"] }) },
    { nombre: "repite", etiqueta: "Repetición", tipo: "select", opciones: REPETICIONES.map((r) => ({ valor: r.valor, texto: r.texto })), ...cuando() },
    { nombre: "cada", etiqueta: "Cada cuántos períodos (1 = siempre, 2 = uno por medio…)", tipo: "number", min: 1, max: 99, ...cuando(seRepite) },
    { nombre: "dias", etiqueta: "Días de la semana", tipo: "dias", opciones: NOMBRES_DIAS.map((nombre, i) => ({ valor: String(i), texto: nombre })), ...cuando({ campo: "repite", valores: ["semana"] }) },
    { nombre: "hasta", etiqueta: "Repetir hasta (opcional)", tipo: "date", opcional: true, ...cuando(seRepite) },
    { nombre: "color", etiqueta: "Color", tipo: "color", ...cuando() }
  ];
}

function eventoPorDefecto(fecha) {
  return {
    titulo: "", fecha, horario: "con", inicio: "09:00", fin: "10:00", repite: "no", cada: "1",
    dias: [String(desdeElLunes(isoAFecha(fecha)))], hasta: "",
    color: COLORES_MATERIA[datos.eventos.length % COLORES_MATERIA.length], descripcion: ""
  };
}

function formularioEvento(evento, previos, mensaje) {
  const fechaInicial = vistaActual === "calendario" ? diaSeleccionado : hoyIso();
  const porDefecto = eventoPorDefecto(fechaInicial);
  const actual = evento ? {
    ...evento, cada: String(evento.cada || 1), inicio: evento.inicio || porDefecto.inicio, fin: evento.fin || porDefecto.fin,
    dias: diasDeEvento(evento).length ? diasDeEvento(evento).map(String) : [String(desdeElLunes(isoAFecha(evento.fecha)))]
  } : porDefecto;
  abrirFormulario({
    titulo: evento ? "Editar evento" : "Nuevo evento",
    mensaje: mensaje || (evento && evento.repite !== "no" ? "Los cambios se aplican a todas las repeticiones." : ""),
    campos: [
      { nombre: "titulo", etiqueta: "Título", tipo: "text" },
      { nombre: "fecha", etiqueta: "Fecha (o primera fecha si se repite)", tipo: "date" },
      ...camposDeEvento(),
      { nombre: "descripcion", etiqueta: "Descripción o enlaces", tipo: "textarea", opcional: true }
    ],
    valores: { ...actual, ...(previos || {}) },
    alGuardar: (valores) => guardarEvento(evento, valores)
  });
}

/* Un solo formulario para crear tareas, exámenes o eventos: el tipo se elige (y se puede cambiar) mientras se completa. */
function formularioActividad(previos, mensaje) {
  const fechaInicial = vistaActual === "calendario" ? diaSeleccionado : hoyIso();
  const porDefecto = {
    ...eventoPorDefecto(fechaInicial),
    actividad: datos.materias.length ? "tarea" : "evento",
    tipo: TIPOS_TAREA[0], materiaId: datos.materias[0]?.id ?? "", prioridad: "media"
  };
  const esTarea = { campo: "actividad", valores: ["tarea"] };
  const esEvento = { campo: "actividad", valores: ["evento"] };
  const conMateria = { campo: "actividad", valores: ["tarea", "examen"] };
  abrirFormulario({
    titulo: "Nueva actividad",
    mensaje: mensaje || "",
    campos: [
      { nombre: "actividad", etiqueta: "Tipo de actividad", tipo: "select", opciones: [{ valor: "tarea", texto: "Tarea" }, { valor: "examen", texto: "Examen" }, { valor: "evento", texto: "Evento" }] },
      { nombre: "titulo", etiqueta: "Título", tipo: "text" },
      { nombre: "tipo", etiqueta: "Tipo de tarea", tipo: "select", opciones: TIPOS_TAREA.map((t) => ({ valor: t, texto: t })), mostrarSi: esTarea },
      { nombre: "materiaId", etiqueta: "Materia", tipo: "select", opciones: opcionesDeMaterias(), mostrarSi: conMateria },
      { nombre: "fecha", etiqueta: "Fecha", tipo: "date" },
      { nombre: "prioridad", etiqueta: "Prioridad", tipo: "select", opciones: PRIORIDADES.map((p) => ({ valor: p.valor, texto: p.texto })), mostrarSi: conMateria },
      ...camposDeEvento([esEvento]),
      { nombre: "descripcion", etiqueta: "Descripción o enlaces", tipo: "textarea", opcional: true }
    ],
    valores: { ...porDefecto, ...(previos || {}) },
    alGuardar: guardarActividad
  });
}

function guardarActividad(valores) {
  if (valores.actividad === "evento") {
    guardarEvento(null, valores, (previos, mensaje) => formularioActividad(previos, mensaje));
    return;
  }
  if (!hayMaterias()) return;
  const comunes = { titulo: valores.titulo, materiaId: valores.materiaId, fecha: valores.fecha, prioridad: valores.prioridad, descripcion: valores.descripcion || "" };
  if (valores.actividad === "tarea") datos.tareas.push({ id: nuevoId(), completada: false, ...estampar({ ...comunes, tipo: valores.tipo }) });
  else datos.examenes.push({ id: nuevoId(), ...estampar(comunes) });
  guardarYRenderizar();
}

function guardarEvento(evento, valores, reabrir = (previos, mensaje) => formularioEvento(evento, previos, mensaje)) {
  const conHora = valores.horario === "con";
  const repite = valores.repite;
  const error = (texto) => reabrir(valores, `<span class="vencida" role="alert">${texto}</span>`);
  if (conHora && valores.fin <= valores.inicio) return error("La hora de fin tiene que ser posterior a la de inicio.");
  if (repite === "semana" && !valores.dias.length) return error("Elegí al menos un día de la semana.");
  if (repite !== "no" && valores.hasta && valores.hasta < valores.fecha) return error("La repetición no puede terminar antes de la primera fecha.");
  const cambios = estampar({
    titulo: valores.titulo, fecha: valores.fecha, horario: valores.horario,
    inicio: conHora ? valores.inicio : "", fin: conHora ? valores.fin : "",
    repite, cada: repite === "no" ? 1 : Math.min(99, Math.max(1, Math.round(Number(valores.cada)) || 1)),
    dias: repite === "semana" ? [...valores.dias].sort().join(",") : "",
    hasta: repite === "no" ? "" : (valores.hasta || ""),
    color: valores.color, descripcion: valores.descripcion || ""
  });
  if (evento) Object.assign(evento, cambios);
  else datos.eventos.push({ id: nuevoId(), ...cambios });
  guardarYRenderizar();
}

/* Crea una tarea independiente por semana, desde la fecha elegida. */
function formularioExamen(examen) {
  if (!hayMaterias()) return;
  const fechaInicial = vistaActual === "calendario" ? diaSeleccionado : hoyIso();
  abrirFormulario({
    titulo: examen ? "Editar examen" : "Nuevo examen",
    campos: [
      { nombre: "titulo", etiqueta: "Título", tipo: "text" },
      { nombre: "materiaId", etiqueta: "Materia", tipo: "select", opciones: opcionesDeMaterias() },
      { nombre: "fecha", etiqueta: "Fecha del examen", tipo: "date" },
      { nombre: "prioridad", etiqueta: "Prioridad", tipo: "select", opciones: PRIORIDADES.map((p) => ({ valor: p.valor, texto: p.texto })) },
      { nombre: "descripcion", etiqueta: "Descripción o enlaces (temas, material)", tipo: "textarea", opcional: true }
    ],
    valores: examen || { materiaId: datos.materias[0].id, fecha: fechaInicial, prioridad: "alta" },
    alGuardar(valores) {
      if (examen) Object.assign(examen, estampar(valores));
      else datos.examenes.push({ id: nuevoId(), ...estampar(valores) });
      guardarYRenderizar();
    }
  });
}

/* Elimina al instante y ofrece deshacer: al restaurar se reponen los elementos y se anula su marca de eliminación. */
function eliminarConDeshacer(elementos, mensaje) {
  registrarEliminaciones(elementos.map((e) => e.item));
  elementos.forEach(({ coleccion, item }) => { datos[coleccion] = datos[coleccion].filter((x) => x.id !== item.id); });
  guardarYRenderizar();
  mostrarAviso(mensaje, () => {
    elementos.forEach(({ coleccion, item }) => {
      delete datos.eliminados[item.id];
      datos[coleccion].push({ ...item, modificado: Date.now() });
    });
    guardarYRenderizar();
  });
}

function eliminarMateria(materia) {
  const asociados = ["tareas", "examenes", "horarios"].flatMap((coleccion) =>
    datos[coleccion].filter((item) => item.materiaId === materia.id).map((item) => ({ coleccion, item })));
  const detalle = asociados.length ? ` y ${asociados.length} actividades asociadas` : "";
  eliminarConDeshacer([{ coleccion: "materias", item: materia }, ...asociados], `Se eliminó la materia “${materia.nombre}”${detalle}.`);
}

function eliminarElemento(coleccion, id, descripcion) {
  const item = datos[coleccion].find((e) => e.id === id);
  const nombre = item.titulo ?? materiaPorId(item.materiaId)?.nombre ?? "";
  eliminarConDeshacer([{ coleccion, item }], `Se eliminó ${descripcion} “${nombre}”.`);
}

/* ===== 8. Acciones y eventos ===== */
function cambiarPeriodo(cantidad) {
  if (modoCalendario === "semana") {
    const fecha = sumarDias(isoAFecha(diaSeleccionado), cantidad * 7);
    diaSeleccionado = fechaAIso(fecha);
    mesVisible = primerDiaDelMes(fecha);
  } else {
    mesVisible = new Date(mesVisible.getFullYear(), mesVisible.getMonth() + cantidad, 1);
  }
  render();
}

function cambiarModoCalendario(modo) {
  const elegido = isoAFecha(diaSeleccionado);
  const enElMesVisible = elegido.getFullYear() === mesVisible.getFullYear() && elegido.getMonth() === mesVisible.getMonth();
  if (modo === "semana" && modoCalendario === "mes" && !enElMesVisible) diaSeleccionado = fechaAIso(mesVisible);
  if (modo === "mes" && modoCalendario === "semana") mesVisible = primerDiaDelMes(elegido);
  modoCalendario = modo;
  render();
}

const ACCIONES = {
  "ir": ({ vista }) => { vistaActual = vista; render(); window.scrollTo(0, 0); },
  "cerrar-dialogo": () => document.getElementById("dialogo").close(),
  "nueva-materia": () => formularioMateria(null),
  "editar-materia": ({ id }) => formularioMateria(materiaPorId(id)),
  "eliminar-materia": ({ id }) => eliminarMateria(materiaPorId(id)),
  "alternar-materia": ({ id }) => { materiaAbierta = materiaAbierta === id ? null : id; render(); },
  "cerrar-materia": () => { materiaAbierta = null; render(); },
  "nueva-tarea": () => formularioTarea(null),
  "editar-tarea": ({ id }) => formularioTarea(datos.tareas.find((t) => t.id === id)),
  "eliminar-tarea": ({ id }) => eliminarElemento("tareas", id, "la tarea"),
  "nueva-actividad": () => formularioActividad(),
  "editar-evento": ({ id }) => formularioEvento(datos.eventos.find((e) => e.id === id)),
  "eliminar-evento": ({ id }) => eliminarElemento("eventos", id, "el evento"),
  "nuevo-examen": () => formularioExamen(null),
  "editar-examen": ({ id }) => formularioExamen(datos.examenes.find((e) => e.id === id)),
  "eliminar-examen": ({ id }) => eliminarElemento("examenes", id, "el examen"),
  "deshacer": () => { accionDeshacer?.(); accionDeshacer = null; document.getElementById("aviso").hidden = true; },
  "nueva-clase": () => formularioClase(null),
  "editar-horario": ({ id }) => formularioClase(datos.horarios.find((c) => c.id === id)),
  "editar-horarios-materia": ({ id }) => elegirHorario(id, "¿Qué horario querés editar?", "Editar", formularioClase),
  "eliminar-horarios-materia": ({ id }) => elegirHorario(id, "¿Qué horario querés eliminar?", "Eliminar", (c) => eliminarClase(c.id), true),
  "pomodoro-iniciar": () => iniciarPomodoro(),
  "pomodoro-pausar": () => pausarPomodoro(),
  "pomodoro-reiniciar": () => reiniciarPomodoro(),
  "iniciar-sesion": () => formularioInicioSesion(),
  "cerrar-sesion": () => cerrarSesion(),
  "sincronizar": () => sincronizarAhora(),
  "exportar": () => exportarCopia(),
  "importar": () => document.getElementById("archivo-importacion").click(),
  "periodo-anterior": () => cambiarPeriodo(-1),
  "periodo-siguiente": () => cambiarPeriodo(1),
  "modo-calendario": ({ modo }) => cambiarModoCalendario(modo),
  "mes-hoy": () => { mesVisible = primerDiaDelMes(new Date()); diaSeleccionado = hoyIso(); render(); },
  "elegir-dia": ({ fecha }) => { diaSeleccionado = fecha; render(); }
};

document.addEventListener("click", (evento) => {
  const elemento = evento.target.closest("[data-accion]");
  if (!elemento || elemento.matches("select, input")) return; // esos se resuelven en "change"
  ACCIONES[elemento.dataset.accion]?.(elemento.dataset);
});

document.addEventListener("change", (evento) => {
  const elemento = evento.target.closest("[data-accion]");
  if (!elemento) return;
  const { accion, id, tipo } = elemento.dataset;

  if (accion === "alternar-tarea") {
    const tarea = datos.tareas.find((t) => t.id === id);
    tarea.completada = elemento.checked;
    tarea.modificado = Date.now();
  } else if (accion === "cambiar-prioridad") {
    const coleccion = tipo === "tarea" ? datos.tareas : datos.examenes;
    const item = coleccion.find((e) => e.id === id);
    item.prioridad = elemento.value;
    item.modificado = Date.now();
  } else if (accion === "elegir-archivo") {
    importarCopia(elemento.files[0]);
    elemento.value = "";
    return;
  } else {
    return;
  }
  guardarYRenderizar();
  document.querySelector(`[data-accion="${accion}"][data-id="${id}"]`)?.focus();
});

/* ===== 9. Inicio de la aplicación ===== */
cargarDatos();
render();
navigator.storage?.persist?.(); // pide al navegador que no borre los datos por falta de espacio
iniciarSincronizacion();