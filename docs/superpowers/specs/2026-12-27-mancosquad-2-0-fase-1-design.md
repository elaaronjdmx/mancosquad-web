# Diseño — MANCOSQUAD 2.0 (Fase 1)

**Fecha:** 2026-12-27  
**Rama de trabajo local:** `feat/mancosquad-2.0` (sobre `master` en `506a570`; respaldo local en `backup/v1-2026-12-27` / tag `backup-v1-2026-12-27`)  
**Estado:** Pendiente de aprobación del dueño del proyecto  
**Despliegue:** Sin cambios en `master`, GitHub remoto ni Netlify durante Fase 1 (pruebas offline locales y preview opcional en GitHub Pages).

---

## 1. Resumen ejecutivo e intención (El porqué)

**MANCOSQUAD** ("Hasta el último círculo") es la web de estadísticas Ranked Squad TPP en Xbox para los 7 integrantes fijos del clan. La v1 ya funciona con datos reales diarios desde Google Sheets + Apps Script (`/exec`), pero presenta oportunidades claras de mejora visual, profundidad estadística y usabilidad móvil (más de 9,200 px de scroll vertical en celular, parpadeo de datos demo al cargar, instrucciones técnicas visibles para visitantes, falta de expedientes individuales y potencial sin explotar en cartas, duelos y humor del clan).

**MANCOSQUAD 2.0 — Fase 1** transforma el sitio en una experiencia táctica cinematográfica azul marino + dorado organizada como app ligera de **5 vistas enfocadas + expediente individual compartible**, explotando al 100 % las 10 columnas que ya entrega hoy el endpoint `/exec`, sin tocar el Google Sheet ni Apps Script y sin agregar frameworks ni pasos de compilación.

---

## 2. Objetivos, No-Objetivos y Anti-Objetivos

### Objetivos (Fase 1)
1. **Rediseño cinematográfico militar:** portada con fondo panorámico táctico, emblema personalizado de MANCOSQUAD, textura metálica en paneles, humo/partículas sutiles, avión ocasional, animaciones de entrada en métricas y los 7 integrantes reunidos en el encabezado (clicables hacia su expediente).
2. **Expedientes individuales completos (`#jugador/<gamertag>`):** ficha completa, gráfica histórica personal comparada con el promedio del equipo, mejor corte/semana, récords personales, medallas conseguidas, evolución de rango, comparativa contra el promedio del equipo y descarga PNG.
3. **Cartas estilo Ultimate Team:** valoración general `OVR` (0–99), 7 categorías con colores/efectos holográficos al cursor, 6 atributos (`COM, DMG, SUR, SUP, WIN, RNK`), borde dorado especial al MVP semanal, giro 3D para desglose y PNG 1080×1350 estilo UT.
4. **Duelo 1 vs 1 avanzado:** pantalla dividida rojo vs azul con entrada animada, gráfica de radar hexagonal SVG superpuesta, 7 barras enfrentadas, porcentaje de superioridad, animación de victoria, comentarios humorísticos automáticos, historial local de duelos y descarga PNG para WhatsApp.
5. **Premios ampliados (13) + Noticiero `MANCOSQUAD NEWS`:** Airdrop semanal interactivo, tablero filtrable de 7 premios competitivos + 6 de carrilla (sin inventar datos) y noticiero deportivo/humorístico automático por reglas con botón para copiar a WhatsApp.
6. **Estadísticas avanzadas calculables hoy:** ranking *¿Quién está cargando al equipo?* (Carry Index + Contribución %), scatter plot Daño vs Kills/partida, proyección exacta al siguiente rango/sub-tier y evolución consolidada sin bloques duplicados con gráfica ampliable en celular.
7. **Corrección de problemas reales de v1 (#8):**
   - Eliminar el scroll móvil de >9,200 px separando vistas por pestañas `#hash` (~1–2 pantallas por vista).
   - Evitar que cualquier badge flotante (ej. Netlify) tape controles en celular.
   - Eliminar el parpadeo de datos demo durante la carga inicial mediante skeletons + caché real en `localStorage`.
   - Ocultar por completo instrucciones técnicas de Apps Script (`doGet()`, `apps-script/...`) a visitantes no admin.
   - Aprovechar el espacio vacío del encabezado de escritorio con la formación de los 7 integrantes.
   - Consolidar la evolución semanal en una sola vista (sin repetir información en dos bloques).
   - Crear versión ampliable legible en celular para la gráfica histórica.
   - Aclarar que los "Wins" globales actuales son **Wins individuales acumuladas** (suma por jugador; las victorias únicas del escuadrón llegan en Fase 2).

### No-Objetivos (quedan para Fase 2 y Fase 3)
- **Fase 2 — Datos por partida y Mapas:**
  - Editar Apps Script o la estructura del Google Sheet.
  - Consultar endpoints por partida de PUBG (retención de 14 días y límites de rate limit más estrictos).
  - Mapas más jugados, lugares favoritos de aterrizaje, mapa de calor de eliminaciones, posiciones finales, armas favoritas, eliminación más larga, mejor partida individual, mejor alineación de 4 integrantes, victorias únicas del escuadrón, comparación entre temporadas, rachas exactas, calendario tipo GitHub de partidas diarias, últimas 10/25/50 partidas, atributo `AIM` (precisión/headshots) y premio `🪂 Paracaidista profesional`.
- **Fase 3 — Integración con `Leonidas-Survivors`:** botón/enlace jugable, personajes, skins del MVP semanal, poderes basados en stats y ranking del minijuego.
- **No incluido en Fase 1:** migración a frameworks (React/Vue/Svelte), bundlers (Vite/Webpack), backend propio, API externa de IA para el noticiero, cambios en Netlify o push a `master`.

### Anti-Objetivos (fallos inaceptables aunque el código funcione)
- Mostrar datos demo durante la carga inicial cuando el endpoint responde correctamente.
- Exponer rutas internas, `doGet()` o pasos de instalación de Apps Script a visitantes sin modo admin.
- Conservar vistas móviles interminables o botones/enlaces solapados por barras fijas o badges.
- Inventar, simular o estimar estadísticas que el `/exec` actual no entrega (ej. headshots o victorias únicas del escuadrón).
- Romper invariantes de v1:
  - Fórmula KDA oficial: `(Kills + Assists) / Deaths` (0 si `Deaths = 0`), con respaldo automático si la API envía `kda: 0`.
  - Respeto exacto al rango oficial devuelto por la API/hoja.
  - Regla anti-falsos cambios de rango: si `Δ RP === 0 && Δ Partidas === 0` respecto al corte anterior del jugador, se conserva su rango previo (y si coincide en RP/partidas con `Resumen Actual`, prevalece este), evitando transiciones falsas como la fila `2026-12-21` de `Carlosgtzmx` (`Bronze 2` con `1,034 RP` / `6 partidas`).
  - Protección de `PUBG_API_KEY` (permanece privada en Apps Script).

---

## 3. Restricciones técnicas y de datos

- **Stack estático puro:** HTML5 + CSS moderno + JavaScript ES Modules nativos. Cero dependencias de runtime, cero paso de compilación. Debe funcionar idéntico desde servidor estático local, GitHub Pages (subruta `/mancosquad-web/`) y Netlify. Todas las rutas de recursos deben ser **relativas** (`assets/...`, `css/...`, `js/...`).
- **Fuente de datos intacta:** GET simple (sin headers personalizados para evitar preflight CORS en redirect 302) contra el endpoint `/exec` existente configurado en `js/config.js`.
- **Esquema real actual (10 columnas + metadatos):**
  - `ok`, `clan`, `platform`, `mode`, `seasonId`, `seasonLabel`, `lastUpdated`, `generatedAt`, `snapshots` (`string[]`).
  - `resumenActual`: `{ gamertag, rank, rp, rounds, kills, deaths, assists, wins, avgDamage, kda }[]`.
  - `historialSemanal`: `{ date, season, gamertag, rank, rp, rounds, kills, deaths, assists, wins, avgDamage, kda }[]`.
- **Integrantes fijos (7) — orden oficial izquierda → derecha:**
  1. `Carlosgtzmx` → **Monito** (`assets/avatars/carlosgtzmx.jpg`)
  2. `Nady3` → **Nady** (`assets/avatars/nady3.jpg`)
  3. `aaronjdmx` → **Aarón** (`assets/avatars/aaronjdmx.jpg`)
  4. `MickMars01` → **MickMars** (`assets/avatars/mickmars01.jpg`)
  5. `BubuSavage24` → **Bubu** (`assets/avatars/bubusavage24.jpg`)
  6. `JosoJaguar96` → **Joso** (`assets/avatars/josojaguar96.jpg`)
  7. `HECTORPE50` → **Jeketor** (`assets/avatars/hectorpe50.jpg`)
- **Accesibilidad y rendimiento:**
  - Contraste `>= 7:1` para texto principal sobre superficies azul marino.
  - Objetivos táctiles `>= 44 px` (`>= 48 px` en barra inferior móvil).
  - Cero scroll horizontal verificado en `360 px`, `390 px` y `1440 px`.
  - Respeto estricto a `prefers-reduced-motion: reduce` (desactiva count-up, brillo holográfico móvil continuo, avión, partículas y confeti).
  - Pausa automática de animaciones ambientales fuera de pantalla (`IntersectionObserver`) y en pestaña oculta (`visibilitychange`).
  - Modo administrador oculto preservado: `?admin=1`, `?admin=0`, o 5 clics/toques rápidos (`< 2.5 s`) en el emblema MANCOSQUAD.
- **Sonidos opcionales:** Web Audio API en `js/sound.js`, apagados por defecto.

---

## 4. Enfoques evaluados y decisión

| Enfoque | Resumen | Trade-offs | Decisión |
|---|---|---|---|
| **1. SPA ligera por `#hash` (1 `index.html`)** | 5 vistas enfocadas + `#jugador/<tag>` en un solo documento HTML con ES Modules nativos. | Resuelve los >9,200 px móviles de raíz, mantiene atmósfera/sonido continuos, URLs directas compartibles y despliegue sin build en GitHub Pages o Netlify. A cambio, escritorio también navega por pestañas en vez de un solo scroll vertical. | **Elegido** |
| **2. Híbrido (scroll largo escritorio + pestañas móvil)** | Todas las secciones apiladas en `>= 900 px`; pestañas solo en `< 900 px`. | Conserva estilo landing en escritorio, pero al sumar Noticiero, Cartas UT, Radar 1v1, Carry Index y 13 premios hace escritorio excesivamente largo y duplica reglas de navegación/scrollspy. | Descartado |
| **3. Múltiples HTML independientes** | `index.html`, `cartas.html`, `duelo.html`, `stats.html`, `premios.html`, `jugador.html`. | URLs clásicas por archivo, pero recarga completa al cambiar pestaña (corta sonido y reinicia avión/atmósfera) y duplica header, nav móvil y modales admin en 6 archivos sin bundler. | Descartado |

---

## 5. Arquitectura de navegación y vistas (`js/router.js`)

### Mapa de rutas `#hash`
1. **`#inicio` (vista por defecto):**
   - Portada cinematográfica militar (`assets/hero-battlefield.jpg` + `hero-scrim` + avión + humo/partículas + emblema `MANCOSQUAD`).
   - Formación de los **7 integrantes reunidos** (orden oficial, borde de color por rango, badge `OVR` y clic hacia `#jugador/<gamertag>`).
   - KPIs globales (`Integrantes`, `RP promedio`, `KDA global`, `Wins individuales` con nota clara *"suma acumulada entre jugadores"*, `Daño prom.`), botón circular de actualización junto al timestamp.
   - Banner *Winner Winner Chicken Dinner* (solo cuando hay `deltaWins > 0` en el periodo activo).
   - Tarjeta destacada **`MANCOSQUAD NEWS`** (titular + notas automáticas + botón `Copiar para WhatsApp`).
   - **Podio Top 3** interactivo con pestañas `KDA / Wins / Daño / RP` + lista `#4–#7` (clicables al expediente).
2. **`#cartas`:**
   - Controles de orden (`OVR`, `RP`, `KDA`, `Orden de foto`) y filtro por división (`Todos`, `Platinum`, `Gold`, `Silver`, `Bronze`).
   - Grid responsivo de las **7 cartas holográficas estilo Ultimate Team** con giro 3D, botón `Ver expediente` y botón `Compartir PNG`.
   - Botón discreto **`Ver foto grupal original`** que abre un `<dialog>` mostrando `assets/squad-photo.jpg` con el pie de integrantes en orden oficial (respetando la foto existente sin recargar el hero).
3. **`#duelo`:**
   - Arena 1 vs 1 dividida **Rojo (Jugador A)** vs **Azul (Jugador B)** con entrada animada.
   - Selectores, `⇄ Intercambiar`, `🎲 Aleatorio`, marcador, barra de **% de superioridad**, animación de victoria.
   - Gráfica de **radar hexagonal SVG** superpuesta (`COM, DMG, SUR, SUP, WIN, RNK`).
   - **7 barras enfrentadas** (`RP, KDA, Daño prom., Wins, Win %, Kills, Assists`).
   - Caja de **comentario humorístico automático** estilo carrilla deportiva.
   - Botón **`📲 Compartir resultado (PNG)`** para WhatsApp.
   - **Historial local de enfrentamientos** (hasta 15 duelos recientes, clicables para recargar, botón limpiar).
4. **`#stats`:**
   - Barra de **3 sub-pestañas internas** (mantiene cada pantalla corta en celular):
     - **`Tabla y Rangos`:** tabla completa ordenable (escritorio) / acordeones expandibles con selector de orden (móvil) + **Proyección al siguiente rango/sub-tier** con la escalera oficial exacta de PUBG Console.
     - **`¿Quién carga?`:** ranking ponderado **Carry Index (0–100)** + **Contribución % al escuadrón** (con `<details>` explicando la fórmula) + **Scatter Plot SVG Daño vs Kills/partida**.
     - **`Evolución`:** **una sola vista consolidada** (sin bloques duplicados) con presets de periodo (`Último corte` / `Últimos 7 días` / `Toda la temporada`), selectores manuales de corte, selector de métrica (`RP / KDA / Daño / Wins`), gráfica de líneas SVG + botón **`🔍 Ampliar gráfica`** (abre `<dialog>` ancho/horizontal-friendly en celular) y tabla/barras divergentes de deltas con transiciones de rango reales.
5. **`#premios`:**
   - **Caja Airdrop semanal interactiva** (conservando animación, sonido opcional y estallido de confeti/chispas).
   - Al abrirla, muestra primero **Botín Destacado** (Top 5 premios encabezados por `👑 MVP semanal`, que además recibe borde dorado especial en `#cartas`).
   - **Tablero completo de 13 premios** con filtros `Todos (13) / Competitivos (7) / Carrilla (6)` y una nota informativa discreta para `Paracaidista profesional (Próximamente en Fase 2)`.
   - Acceso rápido al resumen de `MANCOSQUAD NEWS` del periodo.
6. **`#jugador/<gamertag>` (Expediente Individual):**
   - Resolución **insensible a mayúsculas/minúsculas** (si el tag no existe, redirige a `#inicio` con aviso discreto).
   - Botón `← Volver` (regresa a la última vista activa o `#inicio`) + selector rápido de otro integrante.

### Redirecciones retrocompatibles de hashes v1
- `#top` o `#rankings` → `#inicio`
- `#divisiones` → `#cartas`
- `#tabla-completa` o `#evolucion` → `#stats` (abriendo la sub-pestaña correspondiente)
- `#destacados` → `#premios`

### Navegación superior y barra inferior móvil
- **Escritorio (`>= 900 px`):** barra superior sticky con logo `MANCOSQUAD`, 5 enlaces (`Inicio`, `Cartas`, `Duelo`, `Stats`, `Premios`), botón `Sonido` y botones admin ocultos (`Foto del clan`, `Conectar Sheet`).
- **Celular (`< 900 px`):** barra inferior fija de **5 pestañas** (`Inicio`, `Cartas`, `Duelo`, `Stats`, `Premios`), iconos claros, `min-block-size: 56px`, `padding-bottom: max(0.5rem, env(safe-area-inset-bottom))`, `z-index` adecuado y `padding-bottom` extra en `<main>` y `<footer>` para que ningún contenido ni badge flotante (como *Powered by Netlify* si algún día se despliega ahí) tape controles interactivos.
- **Footer limpio para visitantes *(decisión propuesta)*:** el enlace `Google Sheet maestro` (`/edit`) pasa a `data-admin-only` junto con `Configurar endpoint` y `Foto grupal`, para que los visitantes no vean enlaces internos de edición ni configuración.
- Al cambiar de ruta: solo la vista activa está visible (`hidden` en las demás), scroll instantáneo a la parte superior y foco accesible en el encabezado de la nueva vista (sin robar scroll si es carga inicial).

---

## 6. Carga de datos, caché y periodo inteligente

### Eliminación total del flash de datos demo (`js/data.js`, `js/app.js`)
Al iniciar `init()`:
1. **Intentar leer caché real** en `localStorage` bajo `mancosquad_cached_payload_v1`. Si existe, tiene `resumenActual.length > 0` y no está marcado como demo:
   - Renderizar de inmediato los datos reales cacheados.
   - Mostrar pill de estado `Actualizando…` mientras corre el `fetch` en segundo plano.
2. **Si NO hay caché real previo:**
   - Mostrar **skeletons tácticos de carga** en las tarjetas/contenedores de la vista activa con estado `Cargando datos en vivo…`.
   - **Nunca** cargar ni renderizar `FALLBACK_DATA` antes de que el `fetch` termine o falle.
3. **Al recibir respuesta válida de `/exec`:**
   - Guardar JSON normalizado en `localStorage` (`mancosquad_cached_payload_v1`).
   - Actualizar estado a `Conectado en vivo` y renderizar la vista activa.
4. **Si el `fetch` falla:**
   - Si ya había caché real en memoria, conservarlo y mostrar toast discreto (`"Sin conexión con el servidor — mostrando último corte real"` + fecha).
   - Solo si NO había caché real previo, cargar `FALLBACK_DATA` (copiado desde el snapshot real guardado en `/home/antigravity/backups/mancosquad-live-data-2026-12-27.json` — corte `2026-12-27 04:31` y los 4 cortes reales `2026-12-16` a `2026-12-27`). Para visitantes mostrar únicamente un aviso neutral dinámico (`"Sin conexión — mostrando respaldo guardado el <FALLBACK_DATA.lastUpdated>"`), **sin** instrucciones técnicas de `doGet()` ni Apps Script (esas permanecen exclusivamente dentro del modal admin `?admin=1`).

### Regla general de normalización de rango cronológico (`js/data.js`)
Para evitar falsas transiciones de rango como la fila `2026-12-21` de `Carlosgtzmx` (`Bronze 2` con `1,034 RP` y `6 partidas` cuando el `2026-12-16` tenía `Bronze 4` con exactamente los mismos `1,034 RP` y `6 partidas`, mientras hoy `Resumen Actual` está en `1,076 RP`):
- En `normalizePayload`, al recorrer `historialSemanal` **en orden cronológico por jugador**, si una fila tiene `Δ RP === 0 && Δ Partidas === 0` respecto al corte anterior del mismo jugador, conserva el `rank` del corte anterior (si además coincide en RP y partidas con `resumenActual`, prevalece el rango de `resumenActual`).
- Esta regla es general (cero excepciones escritas por nombre de jugador) y protege tanto `#stats → Evolución`, como la línea de tiempo de `#jugador/<tag>` y los anuncios de ascenso en `MANCOSQUAD NEWS`.

### Ventana inteligente de periodo (compartida por Evolución, Premios y Noticiero)
Presets rápidos sobre `data.snapshots`:
- **`Último corte`:** `snapshots[n-2] → snapshots[n-1]`.
- **`Últimos 7 días` (por defecto):** busca el corte más reciente cuya fecha sea `<= snapshots[n-1] - 7 días` (si no existe ninguno, usa `snapshots[0]`). Con los 4 cortes actuales (`16, 21, 24, 27 dic`), `2026-12-27 - 7 días = 2026-12-20`, por lo que elige `2026-12-16 → 2026-12-27` (actividad real de 6 de los 7 jugadores en lugar de solo 1 jugador en `24 → 27 dic`).
- **`Toda la temporada`:** `snapshots[0] → snapshots[n-1]`.
- **Selectores manuales:** `Corte base` y `Corte actual` siguen disponibles y cambian el periodo a modo personalizado.

---

## 7. Rediseño visual cinematográfico militar

- **Identidad preservada:**
  - Fondos azul marino profundo (`#060c17`, `#0b1426`, `#101c33`, `#152440`).
  - Acentos dorados metálicos (`#d4af37`, `#f2cf66`, `#a6821c`).
  - Acentos de Zona Azul (`#38bdf8`) y estados semánticos (`#34d399` positivo, `#fb7185` negativo, siempre acompañados de signo/flecha).
  - Colores Ranked por división (`Master #f43f5e`, `Diamond #60a5fa`, `Platinum #38bdf8`, `Gold #eab308`, `Silver #cbd5e1`, `Bronze #d97706`, `Unranked #64748b`).
- **Nuevos assets gráficos a generar en implementación:**
  - `assets/hero-battlefield.jpg` (16:9, comprimido para web): panorama cinematográfico militar al anochecer (silueta de terreno/montañas, humo atmosférico, luces tácticas doradas lejanas, estética azul marino oscuro) bajo un degradado `hero-scrim` que garantiza contraste `>= 7:1` para títulos y controles.
  - `assets/mancosquad-logo.png`: emblema/escudo militar personalizado `MANCOSQUAD` (casco táctico Nivel 3, líneas doradas metálicas, fondo oscuro limpio/transparente si aplica). Se usa en topbar, portada y tarjetas PNG exportadas.
- **Atmósfera y micro-animaciones:**
  - Paneles con borde metálico fino, sutiles marcas de esquina tácticas (CSS gradients, sin ruido excesivo) y degradado cepillado muy ligero.
  - Avión táctico cruzando ocasionalmente la portada y humo/partículas ambientales muy sutiles (máx. 14 nodos CSS animados por `transform`/`opacity`), pausados con `IntersectionObserver` y `visibilitychange`.
  - Animación *count-up* breve (~450 ms) en KPIs principales y OVR al entrar a una vista (respetando `prefers-reduced-motion: reduce`).
- **Portada de temporada con los 7 integrantes:**
  - Aprovecha el ancho completo en escritorio (`hero-squad-showcase`) con los 7 retratos (`assets/avatars/*.jpg`) en el orden oficial, marco luminoso del color de su rango, apodo, insignia `OVR` y rol/estado visual hover/focus; al tocar cualquiera abre `#jugador/<gamertag>`.

---

## 8. Cartas estilo Ultimate Team y fórmula OVR (0–99)

### Escala de categorías
| Rango OVR | Categoría | Estética base |
|---|---|---|
| `95–99` | 🪐 Inmortal | Negro obsidiana + dorado cósmico + prisma holográfico intenso |
| `90–94` | 💎 Legendaria | Zafiro brillante + platino/diamante |
| `85–89` | 🔴 Mítica | Carmesí oscuro + oro metálico |
| `80–84` | 🟣 Épica | Púrpura táctico + neón suave |
| `70–79` | 🔵 Especial | Azul cobalto / cian eléctrico |
| `60–69` | 🟢 Veterano | Verde esmeralda militar |
| `0–59` | 🥔 Manco certificado | Bronce pizarra mate (con humor amistoso) |

> **Carta especial MVP semanal:** quien gane el premio `👑 MVP` del periodo activo recibe además una insignia `MVP SEMANAL` y marco dorado animado adicional sin perder su número `OVR` real.

### Fórmulas determinísticas de los 6 atributos (0–99)
Con datos actuales del `/exec` se usa **`RNK` (Rango/RP)** como 6.º atributo temporal en lugar de `AIM` (que requiere datos por partida en Fase 2). Si `rounds === 0`, los 6 atributos y `OVR` valen `0`.

Sea:
- `kpr = kills / rounds`
- `apr = assists / rounds`
- `dpr = deaths / rounds`
- `winPct = (wins / rounds) * 100`
- `adjWr = ((wins + 1.5) / (rounds + 10)) * 100` *(suavizado bayesiano leve para evitar inflar muestras muy pequeñas)*
- `clamp(v, lo, hi) = Math.min(hi, Math.max(lo, v))`

Atributos:
- **`COM` (Combate):** `clamp(round(30 + 69 * min(1, 0.65 * (kda / 2.8) + 0.35 * (kpr / 1.9))), 25, 99)`
- **`DMG` (Daño):** `clamp(round(28 + 71 * min(1, avgDamage / 300)), 25, 99)`
- **`SUR` (Supervivencia):** `clamp(round(36 + 63 * (0.65 * clamp((1.25 - dpr) / 0.45, 0, 1) + 0.35 * min(1, winPct / 25))), 30, 99)`
- **`SUP` (Apoyo):** `clamp(round(32 + 67 * min(1, apr / 0.95)), 30, 99)`
- **`WIN` (Victorias):** `wins === 0 ? 35 : clamp(round(35 + 64 * min(1, adjWr / 24)), 35, 99)`
- **`RNK` (Rango/RP):** `clamp(round(32 + 67 * clamp((rp - 900) / 1950, 0, 1)), 30, 99)`

Valoración general:
- **`OVR = round(0.24*COM + 0.22*DMG + 0.14*SUR + 0.12*SUP + 0.14*WIN + 0.14*RNK)`**

### Calibración verificada con datos reales (`2026-12-27`)
| Jugador | Rango | RP | COM | DMG | SUR | SUP | WIN | RNK | **OVR** | Categoría |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Aarón (`aaronjdmx`) | Platinum 2 | 2,415 | 92 | 89 | 79 | 84 | 83 | 84 | **86** | 🔴 Mítica |
| Bubu (`BubuSavage24`) | Platinum 4 | 2,251 | 70 | 70 | 71 | 90 | 77 | 78 | **75** | 🔵 Especial |
| Nady (`Nady3`) | Gold 3 | 1,907 | 67 | 73 | 72 | 82 | 87 | 67 | **74** | 🔵 Especial |
| Joso (`JosoJaguar96`) | Gold 3 | 1,928 | 72 | 71 | 77 | 68 | 76 | 67 | **72** | 🔵 Especial |
| MickMars (`MickMars01`) | Silver 2 | 1,660 | 63 | 62 | 58 | 77 | 79 | 58 | **65** | 🟢 Veterano |
| Jeketor (`HECTORPE50`) | Silver 1 | 1,718 | 55 | 58 | 73 | 58 | 78 | 60 | **62** | 🟢 Veterano |
| Monito (`Carlosgtzmx`) | Bronze 4 | 1,076 | 38 | 41 | 46 | 52 | 35 | 38 | **41** | 🥔 Manco certificado |

*La escala deja techo real en `90–99` (💎 Legendaria / 🪐 Inmortal) para rachas nivel Diamond/Master con daño > 280 y KDA > 2.8.*

### Interacción holográfica y PNG
- Silueta estilo escudo UT con `clip-path`, borde animado sutil y capa de reflejo diagonal controlada por variables CSS `--px` y `--py` al mover el puntero (`pointermove`, desactivada en `prefers-reduced-motion` y en dispositivos puramente táctiles con brillo suave estático).
- **Frente:** `OVR`, categoría, rango, avatar circular, apodo/gamertag, 6 atributos (`COM, DMG, SUR, SUP, WIN, RNK`) y badge flip.
- **Reverso (flip 3D):** desglose completo (`Partidas, Win %, Kills, Deaths, Assists, Daño prom., RP, Δ periodo`), botón **`Ver expediente`** y botón **`📲 Compartir PNG`** (diseño UT 1080×1350 en `js/share-card.js`).

---

## 9. Expediente Individual (`#jugador/<gamertag>`)

Bloques en orden vertical compacto:
1. **Cabecera de expediente:** retrato grande, apodo, gamertag, rango oficial, RP, OVR + categoría, 6 barras/badges de atributos UT, botón **`📲 Descargar ficha PNG`** y botón **`⚔️ Retar en Duelo 1v1`** (navega a `#duelo` precargando a ese jugador en el lado A).
2. **Selector rápido:** strip/chips con los otros 6 integrantes para saltar de expediente sin volver atrás + botón `← Volver`.
3. **Ficha completa de estadísticas:** `Rango`, `RP`, `KDA`, `Victorias`, `Daño promedio`, `Kills`, `Asistencias`, `Deaths`, `Win Rate %`, `Partidas`, `Kills/p`, `Assists/p`.
4. **Gráfica histórica personal (SVG):** selector `RP / KDA / Daño / Wins` mostrando la curva real del jugador superpuesta con la línea punteada del **promedio del equipo** en cada fecha de `snapshots`.
5. **Mejor semana/corte de la temporada:** par consecutivo `snapshots[i-1] → snapshots[i]` con mayor `Δ RP` (desempate por `Δ Wins` y luego `Δ KDA`), mostrando fechas y sus deltas. Si solo hay 1 corte o 0 actividad positiva, muestra un mensaje claro sin inventar valores.
6. **Récords personales:** RP pico histórico, mejor KDA histórico, mayor daño promedio histórico, mayor salto de RP en un corte y posición actual en el clan (`#1–#7`) en `RP`, `KDA`, `Daño` y `Wins`.
7. **Medallas conseguidas:** insignias de todos los premios (competitivos y de carrilla) que posee el jugador en el periodo activo.
8. **Evolución de rango:** línea de tiempo por cada fecha del historial aplicando la regla anti-falsos cambios de rango (si `Δ RP === 0 && Δ Partidas === 0`, muestra su rango oficial alineado).
9. **Comparación vs promedio del equipo:** barras horizontales y `%` de diferencia en `RP`, `KDA`, `Daño prom.`, `Win %`, `Kills/p` y `Assists/p`.

---

## 10. Duelo 1 vs 1 Avanzado (`#duelo`)

- **Presentación dividida:** panel izquierdo **Rojo** (`--duel-a: #f43f5e`) vs panel derecho **Azul** (`--duel-b: #38bdf8`) con animación breve de entrada lateral al cambiar jugadores o pulsar `Aleatorio`.
- **Radar hexagonal SVG superpuesto:** 6 ejes (`COM, DMG, SUR, SUP, WIN, RNK`), malla de referencia (25/50/75/100 %), polígono rojo translúcido vs azul translúcido y valores en tooltips/tabla accesible.
- **7 barras enfrentadas:** `RP`, `KDA`, `Daño prom.`, `Wins`, `Win %`, `Kills`, `Assists` + marcador de categorías ganadas.
- **Porcentaje de superioridad:** pesos equilibrados sobre las 7 métricas:
  - `RP (0.18), KDA (0.20), Daño prom. (0.20), Wins (0.12), Win % (0.10), Kills (0.10), Assists (0.10)`
  - `pctA = round(sum(w_i * (va_i + vb_i === 0 ? 0.5 : va_i / (va_i + vb_i))) * 100)`
  - `pctB = 100 - pctA` (si ambos jugadores empatan exactamente en todas las métricas, `50% / 50%`).
- **Veredicto oficial del duelo *(decisión propuesta)*:** el ganador oficial (para corona/halo, animación de victoria/chispas con `pctGanador >= 55%`, comentario de `js/news.js` y tarjeta `shareDuelCard`) lo decide el **porcentaje de superioridad (`pctA` vs `pctB`)**; si hay empate exacto `50 / 50`, desempata el marcador de barras (`scoreA` vs `scoreB`). Si ambos empatan, se declara empate oficial.
- **Animación de victoria:** corona/halo + pulso dorado en el ganador (y micro-chispas opcionales con `launchCelebrationBurst` si `pctGanador >= 55%` y no hay `prefers-reduced-motion`).
- **Comentario humorístico automático (`js/news.js`):** selector determinístico basado en el patrón del duelo (diferencia `>= 20 pts` = paliza; `<= 4 pts` = foto-finish; A gana combate pero B gana apoyo; uno gana más Wins con menor daño; presencia de `Carlosgtzmx` / Monito; empate exacto), eligiendo una plantilla variada por hash de los gamertags + fecha para que no se sienta repetitivo.
- **Historial de enfrentamientos:** guardado en `localStorage` (`mancosquad_duel_history_v1`, máximo 15 registros `{ a, b, scoreA, scoreB, pctA, pctB, ts }`, sin duplicar inmediatamente el mismo par consecutivo, clicables para recargar el duelo y con botón `Limpiar historial`).
- **Imagen compartible (`shareDuelCard` en `js/share-card.js`):** genera PNG **1080×1350** dividido rojo vs azul con ambos avatares, radar hexagonal dibujado en canvas, marcador, % superioridad y comentario humorístico, compartido vía `navigator.share` (WhatsApp) o descarga directa.

---

## 11. Premios Semanales (13) y `MANCOSQUAD NEWS`

### Regla de asignación
En el **tablero completo de 13 premios**, cada categoría corona al ganador **real** de su métrica (permitiendo que un jugador gane más de una medalla). Cualquier premio sin candidatos válidos o con valor `<= 0` (por ejemplo `Inversionista` si nadie perdió RP en el periodo) se omite automáticamente o se muestra con estado `"Sin candidato en este periodo"` en el filtro completo.

### 7 Premios Competitivos
| Premio | Condición (datos reales actuales) |
|---|---|
| 👑 **MVP** | *(decisión propuesta)* Conserva la fórmula ponderada de v1 sobre el periodo activo: `round(100 * (0.38*(ΔRP+/maxΔRP) + 0.25*(ΔKDA+/maxΔKDA) + 0.20*(ΔDmg+/maxΔDmg) + 0.17*(ΔWins+/maxΔWins)))` entre jugadores con `Δ Partidas >= 1` (respaldo si no hay deltas: mayor `OVR`). **Se elimina la exclusión `sniper`-primero de v1** para que el verdadero #1 gane el MVP, el borde dorado en `#cartas` y el titular del noticiero. |
| 🎯 **Terminator** | Más eliminaciones (`Δ Kills` en periodo si > 0; respaldo: `kills` de temporada). |
| 💥 **Destructor** | Mayor daño promedio (`avgDamage`). |
| 🩹 **Médico de guerra** | Más asistencias (`Δ Assists` en periodo si > 0; respaldo: `assists` de temporada). |
| 🐔 **Rey del pollo** | Más victorias (`Δ Wins` en periodo si > 0; respaldo: `wins` de temporada). |
| 🚀 **Revelación** | Mayor crecimiento de RP (`Δ RP > 0` en el periodo activo). |
| 🛡️ **Inmortal** | Mejor supervivencia (menor `Deaths / Partida` entre jugadores con `rounds >= 5`; desempate por mayor `Win %`). |

### 6 Premios de Carrilla (humor amistoso)
| Premio | Condición (datos reales actuales) |
|---|---|
| 🥔 **Manco de oro** | Menor `KDA` (entre jugadores con `rounds > 0 && deaths > 0`). |
| 📦 **Caja de loot** | Más muertes por partida (`Deaths / Partida`, entre jugadores con `rounds > 0`). |
| 🧳 **Turista de Erangel** | Menor daño promedio (`avgDamage`, entre jugadores con `rounds > 0`). |
| 🎒 **Mochila del equipo** | Entre jugadores con `wins > 0 && rounds >= 5`, mayor índice `winPct / max(1, (avgDamage / 100) + (kills / rounds))`. |
| 📉 **Inversionista** | Mayor pérdida de RP (`Δ RP < 0` en el periodo activo; se oculta si nadie perdió RP). |
| 👻 **Desaparecido** | Menos partidas nuevas jugadas (`Δ Partidas`) en el periodo activo (desempate: menos partidas de temporada). |

> *Nota Fase 2:* `🪂 Paracaidista profesional` (eliminaciones tempranas) aparecerá únicamente como indicador informativo `"Próximamente en Fase 2"` en la nota al pie del tablero, sin mostrar ganadores inventados.

### Airdrop interactivo
La caja Airdrop en `#premios` conserva su animación, sonido opcional y confeti al abrirse (`mancosquad_airdrop_opened` solo en sesión actual para disfrutarla cada visita). Al abrirse revela **Botín Destacado** *(decisión propuesta)*: las 5 tarjetas `👑 MVP`, `💥 Destructor`, `🐔 Rey del pollo`, `🩹 Médico de guerra` y `🥔 Manco de oro` tomadas directamente de la misma función unificada de 13 premios (una sola fuente de verdad, mostrando a los ganadores reales aunque alguien repita). Debajo se muestra el tablero completo filtrable (`Todos / Competitivos / Carrilla`).

### Noticiero automático `MANCOSQUAD NEWS` (`js/news.js`)
Genera determinísticamente a partir de los datos reales del periodo activo:
- **1 titular principal** (ej. liderato actual o mayor subida de RP/victorias del periodo).
- **3–4 notas breves** con estilo de comentarista deportivo y carrilla sana:
  1. Dominio/liderato de temporada o MVP del periodo.
  2. Ascenso de rango real (solo si `rankChanged === true`) o mejor racha de `Δ Wins` / `Δ RP`.
  3. Apoyo del equipo (`Médico de guerra`) o dato destacado de daño (`Destructor`).
  4. Nota humorística del periodo (`Manco de oro`, `Desaparecido` o `Inversionista` si existe).
- Botón **`📋 Copiar resumen para WhatsApp`** que copia texto plano formateado con saltos de línea y emojis listos para pegar en el grupo del clan.

---

## 12. Estadísticas Avanzadas y Escalera Ranked (`#stats`)

### "¿Quién está cargando al equipo?"
- **Carry Index (0–100):**
  `round(100 * (0.30*(avgDamage/maxDmg) + 0.30*(kda/maxKda) + 0.20*(kpr/maxKpr) + 0.10*(apr/maxApr) + 0.10*(winPct/maxWinPct)))`
  *(donde cada `max*` se protege con `Math.max(0.01, ...)` para evitar división por cero).*
- **Contribución % al escuadrón:**
  `round(1000 * (0.35*(kills/sumKills) + 0.35*(totalDmg/sumDmg) + 0.15*(assists/sumAssists) + 0.15*(wins/sumWins))) / 10`
  *(con `totalDmg = avgDamage * rounds`, y aclarando en un `<details>` cómo se calcula cada peso).*
- **Scatter Plot SVG — Daño promedio vs Kills/partida:** ejes etiquetados, líneas de promedio del clan dividiendo 4 cuadrantes (*Carreador letal*, *Soporte eficiente*, *Agresivo*, *En calentamiento*), nodos con avatar/iniciales y tooltips interactivos al hover/focus/tap.

### Proyección exacta al siguiente rango (escalera PUBG Console verificada)
Verificada en 34/35 filas reales del snapshot `2026-12-27` (la única excepción es la celda histórica conocida `2026-12-21` de `Carlosgtzmx` con `1034 RP` marcada `Bronze 2` en lugar de `Bronze 4`):
- **Bronze 4 → 1:** `1000 / 1100 / 1200 / 1300`
- **Silver 4 → 1:** `1400 / 1500 / 1600 / 1700`
- **Gold 4 → 1:** `1800 / 1900 / 2000 / 2100`
- **Platinum 4 → 1:** `2200 / 2300 / 2400 / 2500`
- **Diamond 4 → 1:** `2600 / 2700 / 2800 / 2900`
- **Master:** `3000+`

Para cada jugador se calcula y muestra:
- Barra de progreso dentro de su sub-tier actual (`100 RP` por división).
- **RP restantes** al siguiente sub-tier y al siguiente tier mayor (ej. Aarón `2,415 RP`, `Platinum 2` → **85 RP** para `Platinum 1` y **185 RP** para `Diamond 4`).
- Si el jugador alcanzó `>= 3000 RP`, muestra badge `Master alcanzado`.
- Si tiene `Δ RP > 0` en el periodo activo, muestra una estimación opcional de cortes/semanas al ritmo actual (si `Δ RP <= 0`, no inventa proyección temporal).

### Evolución consolidada y gráfica móvil ampliable
- Se eliminan los dos bloques repetidos de v1: en una sola vista (`#stats` → `Evolución`) conviven:
  - Presets de periodo (`Último corte / Últimos 7 días / Toda la temporada`) + selectores manuales.
  - Selector de métrica (`RP / KDA / Daño / Wins`).
  - Gráfica de líneas SVG con fuentes más legibles en móvil (`viewBox` optimizado, etiquetas cortas) y botón **`🔍 Ampliar gráfica`** que abre un `<dialog>` casi a pantalla completa con scroll horizontal suave para inspeccionar fechas cómodamente en celular.
  - Barras divergentes de variación con la transición de rango integrada en la misma fila (tabla desktop y acordeón móvil compactos como detalle desplegable `<details>` opcional debajo, no como bloque duplicado gigante).

---

## 13. Organización de archivos y decisiones abiertas al implementador

### Estructura propuesta (evolución incremental sobre v1)
- `index.html` — Shell único con topbar, 5 vistas (`#inicio`, `#cartas`, `#duelo`, `#stats`, `#premios`), vista `#jugador`, barra inferior móvil de 5 pestañas, skeletons y modales (`endpoint-dialog`, `avatar-dialog`, `squad-photo-dialog`, `chart-zoom-dialog`).
- `css/styles.css` — Tokens, layout base, utilidades y estilos de v1 conservados/refinados.
- `css/v2.css` *(nuevo, enlazado después de `styles.css`)* — Vistas SPA, portada cinematográfica, cartas Ultimate Team holográficas, arena 1v1 rojo/azul, expediente individual, noticiero, tablero de 13 premios, skeletons y ajustes móviles.
- `js/config.js` — Identidad, `ROSTER`, logo y endpoint `/exec` intactos (se añaden constantes de storage keys v2).
- `js/fallback-data.js` — Actualizado desde `/home/antigravity/backups/mancosquad-live-data-2026-12-27.json` (corte real `2026-12-27` y los 4 cortes reales `2026-12-16` a `2026-12-27`).
- `js/data.js` — Caché real en `localStorage`, cálculo `OVR` + 6 atributos UT, escalera Ranked exacta, Carry Index, Contribución %, mejor semana/récords por jugador, 13 premios, presets de periodo inteligente y todas las reglas de integridad v1.
- `js/router.js` *(nuevo)* — Enrutador `#hash`, redirecciones v1, manejo de vista previa/atrás, foco accesible y scroll arriba.
- `js/news.js` *(nuevo)* — Motor determinístico de `MANCOSQUAD NEWS` (con texto plano para WhatsApp) y comentarios humorísticos del Duelo 1v1.
- `js/charts.js` — Gráfica de progreso (con soporte para línea personal + promedio del equipo y vista ampliada), barras divergentes, **radar hexagonal 1v1 SVG** y **scatter plot Daño vs Kills/p SVG**.
- `js/render.js` — Render declarativo de skeletons, Hero + 7 integrantes, KPIs, Podio, Noticiero, Cartas UT, Expediente individual, Duelo 1v1, Carry Index, Proyección de rango y Premios (13).
- `js/share-card.js` — PNG 1080×1350 estilo **Carta UT** (`sharePlayerCard`) + nuevo PNG 1080×1350 **Resultado Duelo 1v1** (`shareDuelCard`).
- `js/atmosphere.js`, `js/avatars.js`, `js/celebration.js`, `js/sound.js` — Ajustados mínimamente para integrarse con el router SPA (pausa fuera de vista, `count-up`, perfiles clicables y confeti en duelos decisivos).
- `js/app.js` — Orquestador conectado a `router.js`, flujo de caché/skeletons, historial local de duelos y eventos delegados.
- `assets/hero-battlefield.jpg` y `assets/mancosquad-logo.png` *(nuevos)*.
- `assets/squad-photo.jpg` y `assets/avatars/*.jpg` *(intactos)*.

### Qué queda a criterio del implementador
- Curvas de animación CSS, `keyframes` exactos del brillo holográfico, avión y partículas sutiles.
- Geometría exacta de los esqueletos de carga (`skeleton`) y espaciado interno fino dentro de SVG (`viewBox`, márgenes de etiquetas).
- Redacción exacta y variedad de plantillas humorísticas en `js/news.js` (siempre manteniendo tono amistoso de grupo y 100 % fiel a los datos reales).
- Prompt visual y compresión final de `assets/hero-battlefield.jpg` y `assets/mancosquad-logo.png` manteniendo peso ligero para carga rápida.
- Pruebas unitarias en Node para las fórmulas puras de `js/data.js` y `js/news.js` + verificación visual en navegador (escritorio `1440×900` y celular `390×844` / `360×800`).
