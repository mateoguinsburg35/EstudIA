# EstudIA

**Todo tu estudio, en un solo lugar.**

EstudIA es una app para estudiantes que reúne materias, tareas, exámenes, eventos y horarios en un panel simple. Te ayuda a saber qué hacer hoy, a no olvidarte ninguna entrega y a estudiar con foco. Se puede **instalar como una app** en el celular o la computadora y funciona sin conexión.

**Probala acá:** https://mateoguinsburg35.github.io/EstudIA/

![Presentación de EstudIA](img/captura-presentacion.png)
![Panel diario de EstudIA](img/captura-panel.png)

## Instalala

EstudIA es una PWA (aplicación web progresiva): no pasa por ninguna tienda, la instalás desde el navegador.

| Dispositivo | Cómo instalarla |
|---|---|
| **Android** (Chrome) | Menú ⋮ → *Instalar app* (o *Agregar a la pantalla principal*). |
| **iPhone y iPad** (Safari) | Botón *Compartir* → *Agregar a inicio*. |
| **Windows, Mac y Linux** (Chrome o Edge) | Ícono de instalación en la barra de direcciones → *Instalar*. |

Una vez instalada se abre en su propia ventana, con su ícono, y sigue funcionando aunque no tengas internet.

## Qué podés hacer

- **Panel diario:** lo que tenés hoy (clases, eventos, exámenes y tareas) en una sola pantalla.
- **Materias:** cada una con su color, con sus tareas pendientes y próximos exámenes a la vista.
- **Tareas:** con fecha de entrega, tipo (tarea o trabajo práctico) y prioridad. Podés buscar, filtrar por materia y ordenar por prioridad.
- **Exámenes:** con fecha, prioridad y descripción para anotar temas y material.
- **Calendario:** vista de mes o de semana con entregas, exámenes y eventos día por día.
- **Nueva actividad:** un solo formulario para crear una tarea, un examen o un evento. Los eventos pueden ser de todo el día o con hora, y repetirse a diario, por semana (eligiendo los días), por mes o por año.
- **Horario semanal:** tu cursada en una grilla, con clases que se repiten varios días y aviso si hay superposiciones.
- **Pomodoro:** bloques de estudio y descanso configurables, modo *No molestar* y música lofi de fondo con crossfade entre pistas y control de volumen.
- **Recordatorios:** al abrir la app, un aviso te resume las entregas vencidas, las de hoy y las de mañana, y los exámenes de los próximos días. Aparece una vez por día y se puede desactivar.
- **Funciona sin conexión:** la app y la música que ya escuchaste quedan guardadas en el dispositivo.
- **Tema claro y oscuro:** usa el del sistema o el que elijas.
- **Deshacer:** al eliminar algo podés recuperarlo al instante.
- **Copia de seguridad:** exportá e importá todos tus datos en un archivo.

## Tus datos

Los datos se guardan en tu dispositivo (`localStorage`). Si querés, podés iniciar sesión para sincronizarlos entre dispositivos; esa parte usa [Supabase](https://supabase.com). Sin sesión, nada sale de tu navegador.

## Tecnologías

- HTML, CSS y JavaScript puro, sin frameworks ni pasos de compilación.
- PWA: Web App Manifest y Service Worker para instalarla y usarla sin conexión.
- Web Audio API para la música y el crossfade.
- Supabase para el inicio de sesión y la sincronización (opcional).
- Alojada en GitHub Pages.

## Estructura del proyecto

```
EstudIA/
├── index.html
├── manifest.json            Datos de la app instalable (nombre, colores, íconos)
├── sw.js                    Service Worker: modo sin conexión
├── css/
│   └── estilos.css          Estilos y temas claro/oscuro
├── js/
│   ├── tema.js              Tema claro u oscuro
│   ├── configuracion.js     Conexión con Supabase
│   ├── sincronizacion.js    Inicio de sesión y sincronización
│   ├── copias.js            Exportar e importar copias de seguridad
│   ├── horario.js           Horario semanal
│   ├── filtros.js           Búsqueda y filtros de tareas y exámenes
│   ├── presentacion.js      Página de presentación
│   ├── pomodoro.js          Temporizador, No molestar y música
│   ├── recordatorios.js     Aviso diario de entregas y exámenes
│   ├── pwa.js               Registro del Service Worker e instalación
│   └── app.js               Lógica principal y pantallas
├── audio/                   Pistas lofi del Pomodoro
└── img/                     Logo e íconos de la app (192, 512, maskable y Apple)
```

Los scripts se cargan en el orden en que aparecen en `index.html`; `app.js` va último.

## Probarla en tu computadora

Necesitás servirla desde un servidor local: abriendo `index.html` directo desde la carpeta el navegador bloquea la música y el Service Worker. Por ejemplo:

```bash
python -m http.server 8000
```

y abrí http://localhost:8000. También sirve la extensión *Live Server* de VS Code. Si cambiás archivos y no ves los cambios, recargá sin caché (Ctrl+F5), porque el Service Worker guarda una copia de la app.

## Notas para desarrollo

- **Modo sin conexión:** `sw.js` pide primero los archivos a internet y, si no hay conexión, usa la copia guardada. Si agregás un archivo nuevo al proyecto, sumalo a la lista `ARCHIVOS` de `sw.js`.
- **Música:** se guarda la primera vez que suena. Si reemplazás una pista por otra con el mismo nombre, subí el número de `CACHE_AUDIO` en `sw.js` para que los dispositivos descarguen la nueva.
- **Actualizaciones:** al publicar cambios, la app instalada los toma la próxima vez que se abre.
- **Íconos:** los PNG de `img/` salen del logo (`img/logo.svg`); si cambiás el logo, hay que regenerarlos.

## Sincronización con Supabase

La conexión se configura en `js/configuracion.js`. Esa clave es la *publishable* de Supabase, pensada para ser pública, pero solo es segura si tenés activada la seguridad por fila (RLS) en las tablas, de modo que cada usuario acceda únicamente a sus datos.

## Créditos de la música

Las pistas del Pomodoro están en `audio/`, agrupadas en tres listas. Para cambiarlas, reemplazá los archivos manteniendo el nombre, o editá las rutas en `MUSICA` dentro de `js/pomodoro.js`.

**Lofi 1 y Lofi 2** — descargadas de la [colección de música lofi gratuita de ElevenLabs](https://elevenlabs.io/es/music/lofi). Son pistas generadas con IA que, según indica esa página, se pueden usar sin atribución.

**Lofi 3** — descargadas de [Chosic](https://www.chosic.com), que publica cada pista con su licencia (Creative Commons). Se usan respetando esas licencias:

| Pista | Autor | Descarga |
|---|---|---|
| Colorful Flowers | Tokyo Music Walker | [Chosic](https://www.chosic.com/download-audio/29440/) |
| On My Way [Lofi Study Music] | Ghostrifter Official | [Chosic](https://www.chosic.com/download-audio/45508/) |
| City Life | Artificial.Music | [Chosic](https://www.chosic.com/download-audio/45347/) |

Los derechos de cada pista pertenecen a sus autores. Los enlaces de descarga indican la licencia exacta de cada una.

## Autor

Mateo Guinsburg — [@mateoguinsburg35](https://github.com/mateoguinsburg35)