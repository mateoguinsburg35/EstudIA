/* Tema claro u oscuro: usa lo elegido en este dispositivo o, si no hay elección, el del sistema. */
(() => {
  let guardado = null;
  try { guardado = localStorage.getItem("estudia-tema"); } catch { /* sin almacenamiento */ }
  const oscuroDelSistema = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = guardado || (oscuroDelSistema ? "dark" : "light");

  /* El color de la barra del navegador (o de la ventana de la app instalada) sigue al tema. */
  const COLORES_BARRA = { light: "#E4E1D6", dark: "#141816" };
  const pintarBarra = () => {
    const meta = document.getElementById("color-tema");
    if (meta) meta.content = COLORES_BARRA[document.documentElement.dataset.theme];
  };
  pintarBarra();

  document.addEventListener("click", (evento) => {
    if (!evento.target.closest("[data-tema]")) return;
    const nuevo = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nuevo;
    pintarBarra();
    try { localStorage.setItem("estudia-tema", nuevo); } catch { /* sin almacenamiento */ }
  });
})();