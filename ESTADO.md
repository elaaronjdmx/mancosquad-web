# ESTADO DEL PROYECTO — MANCOSQUAD (PUBG Xbox Ranked Stats)

Última actualización de este documento: **2026-12-23**

---

## 1. Identidad del clan

- **Nombre:** MANCOSQUAD
- **Lema:** *"Hasta el último círculo"*
- **Juego / Plataforma / Modo:** PUBG: BATTLEGROUNDS | Xbox | Ranked Squad TPP
- **Temporada actual:** `division.bro.official.console-44` (**Temporada 44**)
- **Integrantes fijos (7) — orden oficial izquierda → derecha en foto grupal:**
  1. **Monito** → `Carlosgtzmx` (`assets/avatars/carlosgtzmx.jpg`)
  2. **Nady** → `Nady3` (`assets/avatars/nady3.jpg`)
  3. **Aarón** → `aaronjdmx` (`assets/avatars/aaronjdmx.jpg`)
  4. **MickMars** → `MickMars01` (`assets/avatars/mickmars01.jpg`)
  5. **Bubu** → `BubuSavage24` (`assets/avatars/bubusavage24.jpg`)
  6. **Joso** → `JosoJaguar96` (`assets/avatars/josojaguar96.jpg`)
  7. **Jeketor** → `HECTORPE50` (`assets/avatars/hectorpe50.jpg`)

---

## 2. Arquitectura general

Aplicación web estática (HTML5 + CSS moderno + ES Modules JavaScript nativo, **sin frameworks ni dependencias de runtime**) conectada a un backend gratuito en Google Sheets + Apps Script:

```text
PUBG Official API (KRAFTON, shard: xbox)
   │  (PUBG_API_KEY guardada en Propiedades del Script, nunca expuesta)
   ▼
Google Apps Script — actualizarEstadisticasClan()
   │  Activador diario: 04:00–05:00 AM (GMT-07:00)
   ├──► Pestaña "Resumen Actual"     (siempre actualizada)
   └──► Pestaña "Historial Semanal"  (nuevo corte solo si cambió fecha + partidas/RP)
   │
   ▼
Google Apps Script — doGet(e)  [Web App pública de solo lectura, JSON]
   │  GET sin headers personalizados (evita preflight CORS en redirect 302)
   ▼
Web estática en Netlify (https://mancosquad-pubg.netlify.app)
   └─ Fetch en vivo al abrir y al tocar el botón circular de actualizar
```

### Estructura de archivos

```text
mancosquad-web/
├── index.html                           # Página principal y las secciones tácticas
├── netlify.toml                         # publish = "." + Cache-Control para /assets/*
├── .gitignore                           # Ignora .netlify, .DS_Store, Thumbs.db, *.log
├── README.md                            # Guía de instalación, despliegue y uso
├── ESTADO.md                            # Este resumen de estado del proyecto
├── css/
│   └── styles.css                       # Dark mode (azul marino, pizarra, dorado) + responsive + animaciones
├── js/
│   ├── config.js                        # Identidad, ROSTER, avatarPath y URL /exec activa
│   ├── fallback-data.js                 # Respaldo offline (2026-12-16 real + 2026-12-21 demo)
│   ├── data.js                          # Fetch en vivo, KDA fallback, deltas, anti-duplicado de premios
│   ├── avatars.js                       # Avatares recortados + calibrador admin y fallback SVG
│   ├── charts.js                        # Gráficas SVG nativas (líneas >= 3 cortes + barras divergentes)
│   ├── render.js                        # Podio, cartas flip, duelo 1v1, tabla y acordeones móviles
│   ├── atmosphere.js                    # Pausa offscreen, Zona Azul al scroll y scroll-reveal
│   ├── celebration.js                   # Banner Chicken Dinner + confeti y chispas en canvas
│   ├── share-card.js                    # Generador PNG 1080×1350 para compartir en WhatsApp
│   ├── sound.js                         # Sonidos tácticos Web Audio API (apagados por defecto)
│   └── app.js                           # Orquestador, modo admin oculto y eventos UI
├── apps-script/
│   └── pubg_clan_apps_script.gs         # Copia versionada del Código.gs (doGet + trigger diario 4 AM)
└── assets/
    ├── squad-photo.jpg                  # Foto grupal original (1053×509)
    └── avatars/*.jpg                    # 7 recortes individuales 256×256
```

### Reglas de datos y seguridad

- **KDA oficial:** `(Kills + Assists) / Deaths` (respaldo `0` si `Deaths = 0`). Como la API de PUBG en consola suele devolver `kda: 0`, tanto `parseRankedStats_` / `computeKda_` en Apps Script como `computeKda` en el frontend lo calculan automáticamente.
- **Rangos oficiales:** se respeta exactamente la división devuelta por la API/hoja (ej. `Carlosgtzmx` en `Bronze 4`).
- **Sin falsos cambios de rango:** en `computeWeeklyEvolution`, si `Δ RP === 0` y `Δ Partidas === 0`, no se marca transición de rango y se alinea con `Resumen Actual` cuando coinciden RP y partidas.
- **Premios sin ceros y sin duplicados:** `computeAirdropAwards` omite cualquier premio con valor `<= 0` y reserva a cada ganador con un `Set` para que ningún jugador se repita en los 5 premios.
- **API Key protegida:** `doGet()` nunca lee `PropertiesService` ni expone `PUBG_API_KEY`.

---

## 3. Qué quedó hecho

- **Base e integración en vivo:** proyecto web táctico creado desde cero, `Código.gs` actualizado con `doGet()` JSON de solo lectura y conectado a `js/config.js` con cero errores CORS.
- **Avatares reales:** foto grupal guardada en `assets/squad-photo.jpg` y recortada en 7 avatares circulares `256×256` alineados y verificados (`HTTP 200`, cero `404`).
- **Fase 1 (Mobile-first + correcciones):**
  - Navegación fija inferior en `< 900 px` (`Inicio`, `Rankings`, `Rangos`, `Semana`, `Premios`) con estado activo por scroll (`IntersectionObserver`) y `safe-area-inset-bottom`.
  - Tablas convertidas a tarjetas expandibles `<details>` en `< 768 px`, con selector de ordenamiento (`RP`, `KDA`, `Wins`, `Daño`, `Win %`, `Partidas`, `Jugador`) y botón `↓ Mayor / ↑ Menor`.
  - Botones táctiles `>= 44 px` y cero scroll horizontal verificado en `360 px`, `390 px` y `1440 px`.
  - Controles de administración (`Conectar Sheet`, `Foto del clan`) ocultos a visitantes.
  - Con `< 3` cortes en el historial, se ocultan las líneas y se destacan las barras de cambio a ancho completo.
  - Falso `Bronze 4 → Bronze 2` de Monito corregido en frontend.
- **Fase 2 (Ambiente PUBG original en CSS/SVG):**
  - Portada con avión cruzando, 2 cajas de airdrop en paracaídas, humo rojo de bengala, siluetas de montañas en 2 capas con torre de radar y velo protector de contraste.
  - Fondo de cuadrícula táctica con coordenadas (`A1–D4`), curvas topográficas y anillo de Zona Azul cerrándose al hacer scroll (`animation-timeline: scroll()` + fallback JS).
  - Pausa automática fuera de pantalla (`IntersectionObserver`) y en pestaña oculta (`visibilitychange`), respetando `prefers-reduced-motion`.
- **Fase 3 (Diversión e interacción):**
  - Podio animado Top 3 con pestañas `KDA` / `Wins` / `Daño` / `RP` + lista `#4–#7`.
  - Cartas coleccionables con marco por rango que se voltean al tocarlas (`rotateY(180deg)`) con desglose completo.
  - Duelo 1 vs 1 con selectores, `⇄` intercambiar, `Aleatorio`, marcador y 7 barras enfrentadas.
  - Airdrop semanal interactivo con 5 premios únicos (corte actual): **Jeketor** (MVP `93 pts`), **Aarón** (Líder de daño `254.3`), **Nady** (Mejor Win % `19.4%`), **Bubu** (Mejor apoyo `60` assists) y **Monito** (Manco de la semana `0.29` KDA).
  - Banner *Winner Winner Chicken Dinner* cuando alguien suma `+Wins` (`Jeketor +1 Win`) + motor de confeti y chispas radiales.
  - Botón para compartir tarjeta de jugador como imagen PNG (`1080×1350`) vía `navigator.share` (WhatsApp en celular) o descarga directa en escritorio.
  - Sonidos opcionales sintetizados con Web Audio API (apagados por defecto).
- **Pulido UI/UX:**
  - Botón de actualización reemplazado por un ícono circular discreto (`44×44 px`) junto al timestamp; dorado (`btn--primary`) reservado para `Celebrar`.
  - Contraste reforzado en tarjetas KPI (`Integrantes`, `RP promedio`, `KDA global`, `Wins totales`, `Daño prom.`) y textos secundarios (`--text-muted: #bac9de`).
  - Ícono sutil de giro 3D (`.card-flip-badge`) en la esquina de cada carta coleccionable.
  - Scroll-reveal suave (`.has-scroll-reveal` / `.is-revealed`) y estados `:hover` más claros.
  - 5 tarjetas de premios alineadas en 1 sola fila en `>= 1180 px` (sin tarjeta huérfana).
- **Activación Opción 2 (preparada en `apps-script/pubg_clan_apps_script.gs`, pendiente de pegar en Apps Script en vivo):**
  - Menú **PUBG Clan → 3. Activar Opción 2 (Resumen c/2h + Historial 4 AM)** (`instalarTriggersOpcion2`):
    - `actualizarSoloResumen` cada **2 horas** (actualiza solo `Resumen Actual` sin agregar filas al historial).
    - `actualizarEstadisticasClan` **diario de 04:00 a 05:00 AM (GMT-07:00)** (actualiza `Resumen Actual` y agrega corte en `Historial Semanal` solo si cambió la fecha y hubo partidas o RP nuevos).
  - *Nota:* incluye `safeUiAlert_` (funciona incluso si se ejecuta desde el editor de Apps Script sin UI) y `eliminarTriggersAutomaticos` (mantiene alias `eliminarTriggersSemanales` por compatibilidad).
- **Verificación de corte en vivo (`2026-12-23 20:25 GMT-07:00`):**
  - Endpoint `/exec` responde `HTTP 200`, `ok: true`.
  - `lastUpdated`: **`2026-12-21 08:11`** · `snapshots`: `["2026-12-16", "2026-12-21"]`.
  - Monito (`Carlosgtzmx`) sigue con `"Bronze 4"` en `Resumen Actual` y `"Bronze 2"` en la fila `2026-12-21` de `Historial Semanal`.
  - El primer corte diario automático de las **4:00 AM** está programado para **`2026-12-24 04:00–05:00 AM (GMT-07:00)`**.
- **Ajustes visuales y UX (verificados en escritorio `1440×900` y móvil `390×844`):**
  - **Podio `#3`:** altura de pedestales aumentada (`64 / 46 / 36 px`), `line-height: 1` y tipografía fluida para que el `"3"` no se corte en escritorio ni móvil; K/A/D más compacto en celular.
  - **Grid de divisiones (`#divisiones`):** removido `subgrid` de filas para que Platinum, Silver y Bronze abracen sus propias cartas sin dejar huecos verticales vacíos.
  - **KPIs en móvil (`390×844`):** cuadrícula `2×2` + tarjeta impar final (`Daño prom.`) a ancho completo en fila propia (sin tarjeta huérfana).
  - **Navegación inferior móvil (6 pestañas):** `Podio`, `Rangos`, `Duelo`, `Tabla`, `Semana`, `Premios` en una sola fila sin recortes ni scroll horizontal.
  - **Scrollspy y scroll-reveal en las 7 secciones:** seguimiento determinístico por posición de scroll (`[aria-current="location"]` único, sin doble resaltado), `tabindex="-1"` en las secciones y revelado anticipado + inmediato al navegar con `#hash`.
  - **Footer escritorio:** margen derecho (`padding-inline-end: 12rem`) para que el enlace *Google Sheet maestro* quede libre del badge flotante *Powered by Netlify*.
- **Actualización diaria automática (4:00 AM):**
  - Activador semanal reemplazado por activador diario `04:00–05:00 AM (GMT-07:00)`.
  - Filtro `shouldAppendHistory_` para evitar duplicar el mismo día o guardar cortes idénticos sin partidas nuevas.

---

## 4. Conexión de Apps Script + Netlify

### Google Sheets + Apps Script
- **Google Sheet maestro:** [MANCOSQUAD PUBG - Ranked Stats](https://docs.google.com/spreadsheets/d/1AJQRzYs8SmO7CNsCCc8DQOHzAws4eGIbIl8g8s7LTxU/edit) (`ID: 1AJQRzYs8SmO7CNsCCc8DQOHzAws4eGIbIl8g8s7LTxU`)
- **ID de implementación (Web App):** `AKfycbwEipumIOidUbLmjXFQYReZaJQapRf3NtBknBn8E4TQBK9Wrja5XpRcNp-LSdyz-DDRtw`
- **Versión desplegada:** **Versión 2** (`Actualización diaria 4:00 AM`) — Ejecutar como: *Yo*, Acceso: *Cualquier usuario*
- **Endpoint JSON `/exec` (configurado en `js/config.js`):**
  `https://script.google.com/macros/s/AKfycbwEipumIOidUbLmjXFQYReZaJQapRf3NtBknBn8E4TQBK9Wrja5XpRcNp-LSdyz-DDRtw/exec`
- **Activador activo (1 único trigger):**
  - Función: `actualizarEstadisticasClan`
  - Implementación: `Principal (Head)`
  - Tipo: `Temporizador por días` · `De 04:00 a 05:00 (GMT-07:00)`
  - Notificación de errores: diaria

> **Importante:** para futuros cambios en `Código.gs`, usar siempre **Implementar → Gestionar implementaciones → Editar → Nueva versión** para conservar la misma URL `/exec`.

### Netlify
- **URL pública:** https://mancosquad-pubg.netlify.app
- **Panel de administración:** https://app.netlify.com/projects/mancosquad-pubg
- **Site ID:** `6fd27a8e-7b3a-4546-a902-3e073190fc6f`
- **Último deploy en producción:** `6b2c93e697f6d71650273885` (`ready`, acceso 100% público sin login SSO)
- **Nota de nombre:** las reglas DNS/Netlify (`^[a-z0-9-]+$`) no permiten mayúsculas ni `_`, por eso quedó `mancosquad-pubg.netlify.app`.
- **Modo administrador oculto en la web:** abrir con `?admin=1` (o dar **5 clics/toques rápidos** sobre el emblema de MANCOSQUAD en la portada). Para desactivar: `?admin=0` o repetir los 5 toques.

---

## 5. Historial de commits en Git

Repositorio local: `C:\Users\AaronJD\.gemini\antigravity\scratch\mancosquad-web` (rama `master`).

- **`85a2a73`** — `feat(sync): actualización diaria automática a las 4:00 AM` *(último commit funcional/de código antes de este archivo)*
- **`cfbb275`** — `feat(ux): jerarquía de header, contraste KPI, icono flip 3D, scroll reveal y chispas`
- **`d4852fe`** — `chore(deploy): configurar netlify.toml y .gitignore`
- **`dbc079a`** — `fix(premios): evitar jugadores repetidos y añadir Mejor Win % + Mejor Apoyo`
- **`afc7117`** — `feat(fase-3): podio animado, cartas flip, airdrop interactivo, duelo 1v1, confeti, WhatsApp share y sonido opcional`
- **`2fe5f29`** — `feat(fase-2): ambiente PUBG con portada animada, mapa y zona azul al scroll`
- **`96b91c2`** — `feat(fase-1): mobile-first, barra inferior, tarjetas expandibles y correcciones`
- **`d01d853`** — `backup: versión estable inicial antes de rediseño mobile-first`

*(Este documento `ESTADO.md` se registra en el commit inmediato posterior a `85a2a73`.)*

---

## 6. Qué queda pendiente (y mejoras opcionales)

- [ ] **Pegar script Opción 2 en Apps Script en vivo:** abrir *Extensiones → Apps Script*, reemplazar con [`apps-script/pubg_clan_apps_script.gs`](apps-script/pubg_clan_apps_script.gs), guardar, publicar *Nueva versión* en *Implementar → Gestionar implementaciones → Editar* (conserva la URL `/exec`), y ejecutar **PUBG Clan → 3. Activar Opción 2 (Resumen c/2h + Historial 4 AM)**.
- [ ] **Limpiar dato histórico de Monito en el Sheet:** en la pestaña `Historial Semanal`, la fila de `Carlosgtzmx` del `2026-12-21` dice `"Bronze 2"` aunque sus RP/partidas no cambiaron y `Resumen Actual` reporta `"Bronze 4"`. El frontend ya corrige el falso cambio automáticamente, pero conviene dejar la celda en `"Bronze 4"` para consistencia total.
- [ ] **Confirmar primer corte automático diario:** verificado el `2026-12-23 20:25 GMT-07:00` (`lastUpdated: 2026-12-21 08:11`, 2 cortes: `2026-12-16` y `2026-12-21`); falta confirmar después del **`2026-12-24 05:00 AM`** que corrió sin errores en Apps Script → *Ejecuciones*.
- [ ] **Gráfica de líneas automática:** cuando exista el **3er corte** con partidas nuevas en `Historial Semanal`, la gráfica de líneas se activará sola en `#evolucion`.
- [x] **Repositorio remoto (GitHub) creado y conectado:** `https://github.com/elaaronjdmx/mancosquad-web` (rama `master`). *(Opcional: vincularlo en Netlify para CD automático en cada `git push`.)*
- [x] **Opción 2 de sincronización en código:** `instalarTriggersOpcion2` (`actualizarSoloResumen` cada 2 h + `actualizarEstadisticasClan` diario 4:00 AM) agregada a `apps-script/pubg_clan_apps_script.gs`.
- [ ] **Opcional futuro — Recambio de foto grupal / dominio propio:** se pueden actualizar los avatares desde `?admin=1 → Foto del clan` o reemplazando `assets/avatars/*.jpg`; también es posible vincular un dominio personalizado en Netlify.
