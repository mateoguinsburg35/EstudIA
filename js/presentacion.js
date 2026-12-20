/* Página de presentación de EstudIA: es lo primero que se ve al entrar y se vuelve a abrir desde el logo. */
const LOGO_ESTUDIA = `<svg class="logo" viewBox="0 0 48 48" role="img" aria-label="Logo de EstudIA">
  <rect class="logo-fondo" width="48" height="48" rx="6"/>
  <g class="logo-trazo" transform="translate(9 9) scale(1.25)">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
  </g>
</svg>`;

const ICONOS_PRESENTACION = {
  materias: `<path d="M4 19V5a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h13"/>`,
  tareas: `<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>`,
  examenes: `<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/>`,
  calendario: `<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>`,
  horario: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>`,
  pomodoro: `<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5"/>`
};

const FUNCIONES_PRESENTACION = [
  { vista: "materias", icono: "materias", color: "#3347E0", titulo: "Materias", texto: "Creá cada materia con su propio color y mirá todo lo que tenés pendiente en ella." },
  { vista: "tareas", icono: "tareas", color: "#D6336C", titulo: "Tareas", texto: "Cargá todas tus tareas y trabajos prácticos con fecha de entrega y prioridad." },
  { vista: "examenes", icono: "examenes", color: "#B36B00", titulo: "Exámenes", texto: "Anotá cada evaluación y llegá a la fecha sabiendo qué temas te faltan." },
  { vista: "calendario", icono: "calendario", color: "#1F8A5B", titulo: "Calendario", texto: "Tu mes completo con entregas y exámenes a un vistazo, día por día." },
  { vista: "horario", icono: "horario", color: "#7B3FE4", titulo: "Horarios", texto: "Armá tu semana de cursada a tu gusto, pudiendo repetir clases y evitar superposiciones." },
  { vista: "pomodoro", icono: "pomodoro", color: "#0E7C93", titulo: "Pomodoro", texto: "Estudiá en ciclos de concentración y descanso con música de fondo." }
];

function vistaPresentacion() {
  const tarjetas = FUNCIONES_PRESENTACION.map((f) => `<li><button class="funcion" style="--c:${f.color}" data-accion="ir" data-vista="${f.vista}">
      <span class="funcion-icono"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS_PRESENTACION[f.icono]}</svg></span>
      <strong>${f.titulo}</strong><span>${f.texto}</span></button></li>`).join("");

  return `<div class="presentacion">
    <section class="portada" aria-labelledby="titulo-presentacion">
      <div class="marca-grande">${LOGO_ESTUDIA}<span class="nombre">Estud<span>IA</span></span></div>
      <p class="etiqueta">Tu organizador académico</p>
      <h1 id="titulo-presentacion">Todo tu estudio,<br>en un solo lugar.</h1>
      <p class="bajada">EstudIA es una app para estudiantes que reúne tus materias, tareas, exámenes y horarios en un panel simple. Te ayuda a saber qué hacer hoy, a no olvidarte ninguna entrega y a estudiar con foco.</p>
      <div class="barra-acciones"><button class="boton primario grande" data-accion="ir" data-vista="inicio">Ingresar a la aplicación</button></div>
    </section>
    <h2 class="titulo-funciones">Lo que podés hacer</h2>
    <ul class="funciones">${tarjetas}</ul>
    <p class="pie-presentacion">Funciona en el celular y en la computadora. Tus datos se guardan en tu dispositivo y, si querés, se sincronizan entre ambos.</p>
  </div>`;
}