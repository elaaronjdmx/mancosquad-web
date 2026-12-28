# MANCOSQUAD — PUBG: BATTLEGROUNDS (Xbox · Ranked Squad TPP)

Página web táctica para el clan **MANCOSQUAD** (*"Hasta el último círculo"*), conectada en vivo a tu Google Sheet maestro mediante Google Apps Script (`doGet()`) **sin exponer tu API Key de PUBG**.

## Estructura del proyecto

```text
mancosquad-web/
├── index.html                           # Página principal con las 6 secciones tácticas
├── css/styles.css                       # Estética azul marino, gris pizarra y dorado metálico
├── js/
│   ├── config.js                        # Identidad del clan, ROSTER (orden foto grupal) y URL /exec
│   ├── fallback-data.js                 # Respaldo offline (2026-12-16 real + 2026-12-21 demo)
│   ├── data.js                          # Fetch en vivo, respaldo KDA, tiers, deltas y destacados
│   ├── avatars.js                       # Avatares circulares (foto grupal o emblema SVG) + calibrador
│   ├── charts.js                        # Gráficas SVG nativas (progreso y barras divergentes)
│   ├── render.js                        # Renderizado de las 6 secciones
│   └── app.js                           # Orquestador, modales y tabla ordenable accesible
├── apps-script/
│   └── pubg_clan_apps_script.gs         # Script actualizado con doGet() JSON de solo lectura
└── assets/                              # Coloca aquí tu foto grupal como squad-photo.jpg
```

---

## 1. Publicar el endpoint JSON en Google Apps Script (`doGet()`)

1. Abre tu Google Sheet maestro: **MANCOSQUAD PUBG - Ranked Stats**.
2. Ve a **Extensiones → Apps Script**.
3. Reemplaza el contenido por el archivo [`apps-script/pubg_clan_apps_script.gs`](apps-script/pubg_clan_apps_script.gs) y guarda (`Ctrl+S`).
   - Todas tus funciones existentes (`onOpen`, `configurarApiKey`, `instalarTriggerLunes`, `actualizarEstadisticasClan`, etc.) se mantienen intactas.
   - Se corrigió el cálculo de `kda` en `parseRankedStats_` porque la API de PUBG en consola suele devolver `0`; ahora siempre aplica `(Kills + Assists) / Deaths` (respaldo `0` si `Deaths = 0`).
   - La nueva función `doGet(e)` **nunca** lee `PropertiesService` ni expone tu `PUBG_API_KEY`.
4. Haz clic en **Implementar → Nueva implementación**:
   - Tipo: **Aplicación web**
   - Descripción: `MANCOSQUAD JSON API`
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier persona**
5. Copia la **URL de la aplicación web** (termina en `/exec`).

> **Importante:** Cuando hagas cambios futuros al script, publica una **nueva versión** en *Implementar → Gestionar implementaciones → Editar* para conservar la misma URL `/exec`.

---

## 2. Conectar la web al endpoint en vivo

Tienes dos opciones:

- **Desde el navegador (rápido):** abre la web, haz clic en **Conectar Google Sheet**, pega la URL `/exec` y pulsa **Guardar y conectar**.
- **Fijo para todo el clan:** pega la URL en `CLAN_CONFIG.appsScriptUrl` dentro de [`js/config.js`](js/config.js).

> La petición `fetch()` no añade encabezados personalizados para evitar errores de *preflight CORS* con las redirecciones `302` de Google Apps Script.

---

## 3. Agregar y calibrar la foto grupal

El orden oficial de izquierda a derecha ya está configurado en `js/config.js`:

`Monito` (`Carlosgtzmx`) → `Nady` (`Nady3`) → `Aarón` (`aaronjdmx`) → `MickMars` (`MickMars01`) → `Bubu` (`BubuSavage24`) → `Joso` (`JosoJaguar96`) → `Jeketor` (`HECTORPE50`)

- **Opción A (permanente):** guarda la imagen en `assets/squad-photo.jpg`.
- **Opción B (desde la UI):** pulsa **Foto del clan** en la barra superior, sube la foto, ajusta `X`, `Y` y `Zoom` por jugador hasta que cada rostro quede centrado en su círculo, y opcionalmente pulsa **Copiar JSON** para pegar los valores definitivos en `js/config.js`.

Mientras no haya foto grupal cargada, cada jugador muestra automáticamente un avatar circular SVG táctico con sus iniciales y el anillo del color de su división Ranked actual.

---

## 4. Ejecutar localmente

Como usa ES Modules (`type="module"`), ábrela con un servidor local (no con `file://`):

```powershell
cd C:\Users\AaronJD\.gemini\antigravity\scratch\mancosquad-web
python -m http.server 4173
```

Luego visita `http://localhost:4173`.

## 5. Desplegar gratis

- **Netlify:** arrastra la carpeta `mancosquad-web` a [app.netlify.com/drop](https://app.netlify.com/drop) o conéctala vía Git.
- **GitHub Pages:** sube el contenido a un repositorio público y activa *Settings → Pages → Branch: main / root*.

---

## Notas técnicas

- **Opción 2 de sincronización (`instalarTriggersOpcion2`):** desde el menú *PUBG Clan → 3. Activar Opción 2 (Resumen c/2h + Historial 4 AM)* puedes instalar dos activadores automáticos: `actualizarSoloResumen` cada 2 horas (sin tocar el historial) y `actualizarEstadisticasClan` diario entre las 4:00 y 5:00 AM (hora de la hoja). `Historial Semanal` solo agrega un nuevo corte si la fecha aún no existe y al menos un jugador cambió sus partidas o RP.
- **Respaldo KDA:** si una celda de la hoja llega como `0` o `0,00`, tanto el Apps Script (`computeKda_`) como el frontend (`computeKda`) calculan automáticamente `(Kills + Assists) / Deaths`.
- **Rangos oficiales:** la web muestra siempre la división exacta devuelta por la API oficial de PUBG / Google Sheets (por ejemplo, `Bronze 4` para `Carlosgtzmx` con `1,034 RP`).
- **Sin dependencias de runtime:** HTML5, CSS moderno y JavaScript nativo con gráficas SVG propias.

## MANCOSQUAD 3.1

- Abre `#fama` para ver récords, medallas, XP y apodos. El expediente individual incluye el desglose del OVR.
- Un duelo compartido usa `#duelo/etiquetaA/etiquetaB` y siempre muestra los datos actuales. La lista de duelos recientes pertenece a cada dispositivo.
- `js/ledger.js` calcula la progresión desde el resumen de temporada y los cortes de la hoja. Conservar esos cortes permite reconstruir el archivo. Si la hoja se reinicia o pierde registros, también cambian los récords y medallas. No se almacenan premios en el navegador.
- La vista móvil de 7 días usa el corte más antiguo dentro de la ventana y muestra la duración efectiva. Las rondas de medallas son independientes del filtro y cierran al primer corte separado por al menos 7 días del inicio.
- Pruebas locales con `node --test tests/*.test.mjs`.

## Liga · versiones 3.2 y 3.3

- Mercado ficticio en `#liga/mercado`. El precio en millones se calcula con OVR, RP, daño y KDA. La referencia inicial es el corte más antiguo dentro de siete días, o el anterior disponible si faltan datos. La curva cubre todo el historial.
- Entrenador en `#liga/coach`. Usa reglas locales, los atributos de la carta y comparativas con el resto del equipo.
- Los enlaces `#liga/retos/jugadorA/jugadorB/kills/7/AAAA-MM-DD` fijan las reglas del desafío. El marcador se calcula al cargar los cortes. Cierra en el primer corte disponible al cumplirse el plazo de 7 o 14 días. Se guardan los últimos diez retos elegidos en el navegador. Sin apuestas ni XP por retar.
- Las misiones de `#liga/misiones` aprovechan las rondas del salón de la fama. La XP incluye las rondas históricas cerradas y solo se acredita a quienes hayan participado. La ronda abierta muestra un cálculo provisional. Conservar el historial de la hoja es necesario para reconstruir las recompensas.
