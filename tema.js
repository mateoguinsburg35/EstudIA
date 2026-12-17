/* Tema claro u oscuro: usa lo elegido en este dispositivo o, si no hay elección, el del sistema. */
(() => {
  let guardado = null;
  try { guardado = localStorage.getItem("estudia-tema"); } catch { /* sin almacenamiento */ }
  const oscuroDelSistema = window.matchMedia("(prefers-color-scheme: dark)").matches;
  document.documentElement.dataset.theme = guardado || (oscuroDelSistema ? "dark" : "light");

  document.addEventListener("click", (evento) => {
    if (!evento.target.closest("[data-tema]")) return;
    const nuevo = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nuevo;
    try { localStorage.setItem("estudia-tema", nuevo); } catch { /* sin almacenamiento */ }
  });
})();