# MANCOSQUAD 2.0 (Fase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar MANCOSQUAD en una SPA táctica estática de 5 vistas + expediente individual compartible con estética militar cinematográfica, cartas Ultimate Team holográficas, duelo 1v1 con radar y humor, 13 premios + Noticiero `MANCOSQUAD NEWS`, estadísticas avanzadas y experiencia móvil optimizada sobre el endpoint `/exec` existente.

**Architecture:** App estática sin frameworks ni compilador (HTML5 + CSS moderno + ES Modules nativos) estructurada con hash routing (`js/router.js`), analítica pura verificada con `node --test` (`js/data.js`, `js/news.js`), gráficas SVG nativas (`js/charts.js`), exportación Canvas PNG 1080×1350 (`js/share-card.js`) y vista previa local / GitHub Pages sin tocar `master` ni Netlify.

**Tech Stack:** HTML5, CSS3 (`color-mix(in oklab, ...)`, View Transitions, `<dialog closedby="any">`, container queries), Native ES Modules JS, SVG, Canvas 2D, Web Audio API, Node.js 22 (`node --test`) para pruebas unitarias, Python 3.12 + Pillow para optimización de imágenes.

**Spec:** `docs/superpowers/specs/2026-12-27-mancosquad-2-0-fase-1-design.md`

## Global Constraints

- Rama de trabajo local `feat/mancosquad-2.0`; cero cambios a `master` (`506a570`), `backup/v1-2026-12-27`, `/home/antigravity/backups/`, GitHub remoto ni Netlify.
- Cero dependencias de runtime y cero bundler; todas las rutas de recursos deben ser relativas (`assets/...`, `css/...`, `js/...`) compatibles con servidor local y subruta GitHub Pages `/mancosquad-web/`.
- Endpoint `/exec` intacto (GET simple sin headers personalizados para evitar preflight CORS en redirect 302); `PUBG_API_KEY` nunca aparece en el frontend.
- Orden fijo oficial de los 7 integrantes (izquierda → derecha): `Carlosgtzmx (Monito)`, `Nady3 (Nady)`, `aaronjdmx (Aarón)`, `MickMars01 (MickMars)`, `BubuSavage24 (Bubu)`, `JosoJaguar96 (Joso)`, `HECTORPE50 (Jeketor)`.
- Fórmula KDA oficial `(Kills + Assists) / Deaths` (0 si `Deaths = 0`); rangos oficiales PUBG respetados; regla general cronológica anti-falso cambio de rango cuando `Δ RP === 0 && Δ Partidas === 0` (si además coincide en RP y partidas con `resumenActual`, prevalece el rango de `resumenActual`).
- Cero flash de datos demo en carga inicial: leer caché real `mancosquad_cached_payload_v1` o mostrar skeletons tácticos (`aria-busy="true"`) hasta que termine o falle el fetch.
- Cero instrucciones técnicas de Apps Script (`doGet()`, `apps-script/...`) ni enlace `/edit` del Google Sheet visibles a visitantes no admin (`?admin=1` / `?admin=0` o 5 toques rápidos `< 2.5 s` en el emblema).
- Contraste `>= 7:1` en texto principal sobre azul marino, objetivos táctiles `>= 44px` (`min-block-size: 56px` en barra móvil inferior), cero scroll horizontal en `360px / 390px / 1440px`, respeto estricto a `prefers-reduced-motion: reduce`, pausa automática de animaciones fuera de pantalla (`IntersectionObserver`) y en pestaña oculta (`visibilitychange`).
- Modern Web Guidance: `fetchpriority="high"` (sin `loading="lazy"`) en imagen hero LCP; `<dialog closedby="any">` con fallback `closedBy` en JS; `document.startViewTransition` con fallback y foco accesible al encabezado de vista; skeletons con `aria-busy="true" inert aria-hidden="true"`, región `role="status"` persistente, `color-mix(in oklab, ...)` y `@media (forced-colors: active)`; `viewport-fit=cover` + `safe-area-inset-bottom` + `scroll-padding-bottom` + `text-wrap: balance/pretty`.
- En Node (`tests/*.test.mjs`), `js/config.js` y `js/data.js` deben importarse sin acceder a `window`/`document` en top-level (las llamadas a `localStorage` solo ocurren dentro de funciones con guardas).

## Review Focus

1. Caché corrupto, vacío, marcado como demo o `localStorage` bloqueado en navegación privada (`mancosquad_cached_payload_v1`) → `readCachedPayload()` devuelve `null` sin lanzar excepción y el arranque usa skeletons normalmente. *(Pinned in Task 1)*
2. Jugador con `rounds === 0` o `deaths === 0` (inicio de temporada nueva) → `computePlayerRating`, `computeCarryRanking`, `computeSquadAwards` y `computeDuelAnalysis` nunca producen `NaN`/`Infinity` y omiten candidatos inválidos limpiamente. *(Pinned in Task 2)*
3. Hash malformado, mayúsculas/minúsculas o jugador inexistente (`#jugador/AARONJDMX`, `#jugador/noexiste`, `#divisiones`, `#evolucion`) → `parseRoute` resuelve case-insensitive, redirige tags inexistentes a `#inicio` con `notFound: true` y traduce todos los hashes v1. *(Pinned in Task 3)*
4. Duelo empatado o con ambos valores en cero (o desacuerdo entre `scoreA/B` y `pctA/B`) → `computeDuelAnalysis` usa `pctA/pctB` como ganador oficial (desempate por `scoreA/B`, luego `'tie'`), evita `0/0 = NaN`, y `generateDuelCommentary` emite veredicto de empate válido. *(Pinned in Task 2 & Task 3)*
5. Historial con un solo corte o cero actividad en el periodo seleccionado → `resolvePeriodPreset`, `computeSquadAwards`, `computePlayerProfileAnalytics` y `generateClanNews` degradan sin `undefined` ni crashes (MVP cae a mayor `OVR`, `Revelación`/`Inversionista` se omiten, `bestCut` es `null` y el noticiero genera notas válidas). *(Pinned in Task 1, Task 2 & Task 3)*

---

## File Structure

- `js/config.js` *(Modify)* — Rutas de nuevos assets (`logoPath`, `heroBackdropPath`) y storage keys v2 (`cachedPayload`, `duelHistory`).
- `js/fallback-data.js` *(Modify)* — Respaldo real copiado de `/home/antigravity/backups/mancosquad-live-data-2026-12-27.json`.
- `js/data.js` *(Modify)* — Caché `localStorage`, normalización cronológica de rango, presets de periodo inteligente, OVR/UT (6 atributos), escalera PUBG Console RP, Carry Index, Contribución %, analítica del expediente, 13 premios + Botín Destacado y veredicto de duelo 1v1.
- `js/router.js` *(Create)* — Enrutador `#hash` para 5 vistas + `#jugador/<tag>`, redirecciones v1, historial previo, View Transitions y foco accesible.
- `js/news.js` *(Create)* — Motor determinístico de `MANCOSQUAD NEWS` (con texto plano WhatsApp) y comentarios humorísticos del duelo 1v1.
- `js/charts.js` *(Modify)* — Gráfica de progreso (incl. personal vs promedio del equipo y modo ampliado), barras divergentes con rango inline, radar hexagonal SVG 1v1 y scatter plot SVG Daño vs Kills/p.
- `js/share-card.js` *(Modify)* — PNG 1080×1350 estilo UT (`sharePlayerCard`) + PNG 1080×1350 duelo 1v1 rojo vs azul con radar (`shareDuelCard`).
- `js/avatars.js` *(Modify)* — Soporte opcional para avatares clicables (`data-open-profile`).
- `js/atmosphere.js` *(Modify)* — Partículas sutiles (<= 14 nodos), pausa consciente de vista activa y `animateCountUp(container)`.
- `js/celebration.js` *(Modify)* — Aceptar texto/etiqueta de periodo y clic al expediente desde chips de Chicken Dinner.
- `js/render.js` *(Modify)* — Render declarativo de skeletons, Hero + 7 integrantes, KPIs, Noticiero, Podio, Cartas UT, Expediente individual, Duelo 1v1, Tabla + Proyección RP, Carry Index, Evolución consolidada y 13 Premios.
- `js/app.js` *(Modify)* — Orquestador conectado a `router.js`, arranque cache-first/skeleton/live, fallback `closedBy`, historial local de duelos, tilt holográfico, copiar WhatsApp y zoom de gráfica.
- `index.html` *(Modify)* — Shell SPA único con 5 vistas + expediente, `viewport-fit=cover`, hero LCP con `fetchpriority="high"`, 4 `<dialog closedby="any">`, live region persistente y nav móvil de 5 pestañas.
- `css/styles.css` *(Modify)* — Ajustes mínimos de compatibilidad base (`scroll-padding-bottom`, `text-wrap`, safeties sin duplicar v2).
- `css/v2.css` *(Create)* — Vistas SPA, portada cinematográfica, cartas UT holográficas + 7 categorías + MVP dorado, arena 1v1 rojo/azul, expediente, noticiero, 13 premios, skeletons `oklab` + `forced-colors` y responsive móvil.
- `assets/hero-battlefield.jpg`, `assets/mancosquad-logo.png` *(Create)* — Nuevos assets militares optimizados (`assets/squad-photo.jpg` y `assets/avatars/*.jpg` intactos).
- `tests/data-core.test.mjs`, `tests/analytics.test.mjs`, `tests/router-news.test.mjs`, `tests/charts.test.mjs` *(Create)* — Pruebas unitarias en Node 22.

---

### Task 1: Config v2, Fallback Real (`2026-12-27`), Caché y Normalización Cronológica

**Files:**
- Modify: `js/config.js:1-30`
- Modify: `js/fallback-data.js:1-308`
- Modify: `js/data.js:173-220`
- Test: `tests/data-core.test.mjs`

**Interfaces:**
- Consumes: `/home/antigravity/backups/mancosquad-live-data-2026-12-27.json` (solo lectura).
- Produces:
  - `CLAN_CONFIG` con `logoPath: 'assets/mancosquad-logo.png'`, `heroBackdropPath: 'assets/hero-battlefield.jpg'`, `storageKeys.cachedPayload: 'mancosquad_cached_payload_v1'`, `storageKeys.duelHistory: 'mancosquad_duel_history_v1'`.
  - `FALLBACK_DATA` (copia exacta del snapshot `2026-12-27 04:31`, 7 jugadores, 4 cortes `2026-12-16` a `2026-12-27`, `isDemoFallback: true`).
  - `readCachedPayload(storage?: Storage): object | null`
  - `writeCachedPayload(payload: object, storage?: Storage): boolean`
  - `normalizePayload(rawPayload, { isDemoFallback = false } = {})` con regla cronológica anti-falsos cambios de rango.
  - `resolvePeriodPreset(snapshots: string[], preset: 'last_cut' | '7d' | 'season'): { preset: string, fromDate: string, toDate: string }`

- [ ] **Step 1: Write the failing test `tests/data-core.test.mjs`**

Cubrir con `node:test` y `node:assert/strict`:
- `fallback_has_real_four_snapshots`: `FALLBACK_DATA.snapshots` es `['2026-12-16', '2026-12-21', '2026-12-24', '2026-12-27']`, `resumenActual.length === 7`, `historialSemanal.length === 28`, `lastUpdated === '2026-12-27 04:31'`.
- `config_has_v2_relative_paths_and_storage_keys`: `CLAN_CONFIG.logoPath === 'assets/mancosquad-logo.png'`, `heroBackdropPath === 'assets/hero-battlefield.jpg'`, `storageKeys.cachedPayload === 'mancosquad_cached_payload_v1'`, `storageKeys.duelHistory === 'mancosquad_duel_history_v1'`, y ninguna ruta inicia con `/`.
- `normalize_propagates_previous_rank_when_inactive`: con `FALLBACK_DATA`, la fila `2026-12-21` de `Carlosgtzmx` (`1034 RP`, `6 rounds`, crudo `'Bronze 2'`) queda normalizada como `'Bronze 4'`, y `computeWeeklyEvolution(..., '2026-12-21', '2026-12-27', ...)` devuelve `rankChanged === false` para `Carlosgtzmx`.
- `normalize_prefers_summary_rank_when_rp_and_rounds_match`: si una fila de historial coincide en `rp` y `rounds` con `resumenActual`, prevalece el rango de `resumenActual`.
- `normalize_preserves_real_rank_changes`: `aaronjdmx` (`2026-12-16` `Platinum 4` → `2026-12-27` `Platinum 2`) sí tiene `rankChanged === true`.
- `resolve_period_presets`: para `['2026-12-16','2026-12-21','2026-12-24','2026-12-27']`: `'7d'` → `{ fromDate: '2026-12-16', toDate: '2026-12-27' }`, `'last_cut'` → `{ fromDate: '2026-12-24', toDate: '2026-12-27' }`, `'season'` → `{ fromDate: '2026-12-16', toDate: '2026-12-27' }`. Para un solo corte `['2026-12-27']` los tres devuelven `{ fromDate: '2026-12-27', toDate: '2026-12-27' }`. Para `[]` devuelven `''`.
- `cache_handles_corrupt_demo_and_throwing_storage`: `readCachedPayload` devuelve `null` ante JSON inválido, payload con `isDemoFallback: true`, `resumenActual: []`, o un `storage` cuyo `getItem` lanza `SecurityError`. `writeCachedPayload` guarda JSON válido, ignora payloads demo (`isDemoFallback: true`) y devuelve `false` sin lanzar si `setItem` lanza `QuotaExceededError`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/data-core.test.mjs`
Expected: FAIL (missing exports `readCachedPayload`, `writeCachedPayload`, `resolvePeriodPreset`, old `FALLBACK_DATA`).

- [ ] **Step 3: Implement `js/config.js`, `js/fallback-data.js`, and `js/data.js` updates**

- En `js/config.js`, añadir `logoPath`, `heroBackdropPath`, `storageKeys.cachedPayload` y `storageKeys.duelHistory` manteniendo intacto `appsScriptUrl` y `ROSTER`.
- En `js/fallback-data.js`, copiar los datos exactos de `/home/antigravity/backups/mancosquad-live-data-2026-12-27.json` preservando `isDemoFallback: true` (el archivo debe ser un ES module exportando `FALLBACK_DATA`).
- En `js/data.js`:
  - En `normalizePayload`, ordenar `historialSemanal` por fecha ascendente y recorrer cronológicamente por jugador (`key = gamertag.toLowerCase()`): si existe `prevRow` con `prevRow.rp === row.rp && prevRow.rounds === row.rounds`, copiar `rank`, `rankTier`, `rankSubTier`, `rankOrder` de `prevRow`; después, si existe `currentRow` en `resumenActual` con `currentRow.rp === row.rp && currentRow.rounds === row.rounds`, aplicar el rango de `currentRow`.
  - Implementar `resolvePeriodPreset(snapshots, preset)` usando resta UTC segura (`YYYY-MM-DD` parseado a `Date.UTC`) para evitar bugs de zona horaria.
  - Implementar `readCachedPayload(storage = globalThis.localStorage)` y `writeCachedPayload(payload, storage = globalThis.localStorage)` con `try/catch` total y rechazo de `isDemoFallback: true`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/data-core.test.mjs`
Expected: PASS (7/7 tests).

- [ ] **Step 5: Commit**

```bash
git add js/config.js js/fallback-data.js js/data.js tests/data-core.test.mjs
git commit -m "feat(data): fallback real 2026-12-27, caché local, rango cronológico y presets"
```

---

### Task 2: Motor de Analítica v2 (OVR/UT, Escalera RP, Carry, Expediente, 13 Premios y Duelo)

**Files:**
- Modify: `js/data.js`
- Test: `tests/analytics.test.mjs`

**Interfaces:**
- Consumes: `normalizePayload`, `computeWeeklyEvolution`, `parseRankTier`, `TIER_META` de Task 1.
- Produces (exports en `js/data.js`):
  - `OVR_CATEGORIES`: arreglo ordenado descendente (`95 Inmortal`, `90 Legendaria`, `85 Mítica`, `80 Épica`, `70 Especial`, `60 Veterano`, `0 Manco certificado`) con `{ min, max, id, label, emoji }`.
  - `getOvrCategory(ovr: number)` → categoría correspondiente.
  - `computePlayerRating(player)` → `{ ovr, category, attrs: { COM, DMG, SUR, SUP, WIN, RNK } }` (`0` en todo si `rounds <= 0`).
  - `PUBG_RP_LADDER`: constantes exactas (`Bronze 1000..1399`, `Silver 1400..1799`, `Gold 1800..2199`, `Platinum 2200..2599`, `Diamond 2600..2999`, `Master 3000+`).
  - `computeRankProjection(rp, deltaRp = 0)` → `{ currentLabel, currentFloor, nextSubTier, rpToNextSubTier, nextMainTier, rpToNextMainTier, subTierProgressPct, isMaster, estimatedCuts }` (`estimatedCuts = deltaRp > 0 && !isMaster ? Math.ceil(rpToNextSubTier / deltaRp) : null`).
  - `computeTeamAverages(players)` → `{ rp, kda, avgDamage, winPct, kpr, apr }`.
  - `computeCarryRanking(players)` → `Array<{ player, carryIndex, contributionPct, kpr, apr, totalDamage }>`.
  - `computeSquadAwards(currentPlayers, evolutionRows)` → `{ all, competitive, roast, featured, mvpGamertag }`, donde cada premio tiene `{ id, group: 'competitive' | 'roast', emoji, title, player, metricValue, primaryValue, primaryLabel, detail, deltaBadge }`. IDs exactos: competitivos (`mvp`, `terminator`, `destructor`, `medico`, `rey_pollo`, `revelacion`, `inmortal`) y carrilla (`manco_oro`, `caja_loot`, `turista`, `mochila`, `inversionista`, `desaparecido`).
  - `computePlayerProfileAnalytics(gamertag, data, awards)` → `{ player, rating, projection, clanRanks, historySeries, teamAvgSeries, bestCut, records, rankTimeline, vsTeamAvg, medals } | null`.
  - `computeDuelAnalysis(playerA, playerB)` → `{ playerA, playerB, ratingA, ratingB, stats, scoreA, scoreB, pctA, pctB, winner: 'a' | 'b' | 'tie', marginPct }`.
  - Nota: mantener `computeAirdropAwards` / `computeWeeklyHighlights` como alias apuntando a `computeSquadAwards(...).featured` para no romper compatibilidad si algo aún los importa.

- [ ] **Step 1: Write the failing test `tests/analytics.test.mjs`**

Cubrir con `FALLBACK_DATA` normalizado y fixtures sintéticos:
- `ovr_calibration_matches_spec_table`: verificar los valores exactos de §8 en `2026-12-27`:
  - `aaronjdmx`: `{ COM: 92, DMG: 89, SUR: 79, SUP: 84, WIN: 83, RNK: 84 }`, `ovr === 86`, `category.label === 'Mítica'`.
  - `BubuSavage24`: `ovr === 75`, `SUP === 90`, `Especial`.
  - `Nady3`: `ovr === 74`, `WIN === 87`, `Especial`.
  - `JosoJaguar96`: `ovr === 72`, `Especial`.
  - `MickMars01`: `ovr === 65`, `Veterano`.
  - `HECTORPE50`: `ovr === 62`, `Veterano`.
  - `Carlosgtzmx`: `ovr === 41`, `Manco certificado`.
- `zero_rounds_and_zero_deaths_never_nan`: jugador con `{ rp: 1000, rounds: 0, kills: 0, deaths: 0, assists: 0, wins: 0, avgDamage: 0, kda: 0 }` devuelve `ovr === 0`, todos los atributos `0`, sin `NaN` en `computeCarryRanking`, `computeSquadAwards` ni `computeDuelAnalysis`. Jugador con `deaths: 0, rounds: 5` no produce `Infinity` ni `NaN`.
- `rp_ladder_matches_real_data_and_aarons_projection`: las 35 filas reales (tras `normalizePayload`) coinciden con `computeRankProjection(row.rp).currentLabel`; `aaronjdmx` (`2415`, `deltaRp: 180`) → `nextSubTier: 'Platinum 1'`, `rpToNextSubTier: 85`, `nextMainTier: 'Diamond 4'`, `rpToNextMainTier: 185`, `estimatedCuts: 1`; `3050 RP` → `isMaster: true`, `rpToNextSubTier: 0`, `estimatedCuts: null`.
- `carry_ranking_sorts_and_sums_contribution_to_approx_100`: `aaronjdmx` lidera `carryIndex` y la suma de `contributionPct` está entre `99.5` y `100.5`.
- `squad_awards_13_real_and_mvp_without_sniper_exclusion`: en `2026-12-16 → 2026-12-27`, `mvpGamertag === 'aaronjdmx'`, MVP `primaryValue === '71 pts'`, `competitive.length === 7`, `roast` NO incluye `inversionista` (nadie perdió RP), `featured.map(a => a.id)` es `['mvp', 'destructor', 'rey_pollo', 'medico', 'manco_oro']`, y cuando un jugador pierde RP (`deltaRp < 0`), `inversionista` sí aparece en `roast`.
- `squad_awards_single_cut_falls_back_to_ovr_mvp`: con `evolutionRows = []`, `mvp` cae al jugador de mayor `OVR` (`aaronjdmx`), `revelacion` e `inversionista` se omiten.
- `profile_analytics_handles_best_cut_and_single_cut`: `computePlayerProfileAnalytics('AARONJDMX', data, awards)` resuelve case-insensitive, devuelve `bestCut` no nulo con mayor `deltaRp`, `rankTimeline` de 4 entradas sin falsos cambios para `Carlosgtzmx`, y con historial de 1 corte devuelve `bestCut: null`. Tag inexistente devuelve `null`.
- `duel_analysis_honors_pct_over_score_and_handles_ties`: fixture sintético donde A gana 4 barras por margen mínimo (`101 vs 100`) y B domina `kda` y `avgDamage` por mucho (`pctB > pctA`) → `winner === 'b'`. Jugadores idénticos → `pctA === 50`, `pctB === 50`, `winner === 'tie'`. Ambos con todo en `0` → `50/50`, `tie`, sin `NaN`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/analytics.test.mjs`
Expected: FAIL (missing exported functions).

- [ ] **Step 3: Implement the pure analytics functions in `js/data.js`**

Seguir exactamente las fórmulas del spec §8 (OVR/UT), §9 (Expediente), §10 (Duelo `RP 0.18, KDA 0.20, DMG 0.20, Wins 0.12, Win% 0.10, Kills 0.10, Assists 0.10` con `pctA` como veredicto y `scoreA` como desempate), §11 (7 competitivos + 6 carrilla, fórmula `MVP` sin exclusión `sniper`-primero y `Δ Partidas >= 1`, `Mochila del equipo` con `winPct / max(1, (avgDamage/100) + kpr)` para `wins > 0 && rounds >= 5`, `Inmortal` para `rounds >= 5`), y §12 (`Carry Index`, `Contribución %`, escalera PUBG Console exacta).

- [ ] **Step 4: Run tests to verify all pass**

Run: `node --test tests/data-core.test.mjs tests/analytics.test.mjs`
Expected: PASS (100% green).

- [ ] **Step 5: Commit**

```bash
git add js/data.js tests/analytics.test.mjs
git commit -m "feat(analytics): OVR UT, escalera RP, Carry Index, 13 premios, expediente y duelo"
```

---

### Task 3: Enrutador `#hash` (`js/router.js`) y Motor `MANCOSQUAD NEWS` / Duelo (`js/news.js`)

**Files:**
- Create: `js/router.js`
- Create: `js/news.js`
- Test: `tests/router-news.test.mjs`

**Interfaces:**
- Consumes: `formatShortDate`, `formatSignedInt`, `formatSignedFixed` de `js/data.js`.
- Produces (`js/router.js`):
  - `VIEWS = ['inicio', 'cartas', 'duelo', 'stats', 'premios', 'jugador']`
  - `parseRoute(hash: string, roster: Array<{ gamertag: string }>): { view: string, subTab?: string, gamertag?: string, notFound?: boolean, redirectedFrom?: string }`
  - `buildRouteHash({ view, subTab?, gamertag? }): string`
  - `initRouter({ onRoute, getRoster }): { navigate(route, opts?), goBack(), getCurrent(), getPrevious() }` — usa `document.startViewTransition` si existe y no hay `prefers-reduced-motion: reduce`, hace scroll instantáneo arriba al cambiar vista (salvo carga inicial sin hash), y enfoca `[data-view-heading]` (`tabindex="-1"`) de la vista activa.
- Produces (`js/news.js`):
  - `generateClanNews({ data, evolutionRows, awards, fromDate, toDate }): { headline: string, items: Array<{ category: string, emoji: string, text: string }>, periodLabel: string, whatsappText: string }`
  - `generateDuelCommentary(duelAnalysis, dateKey?: string): { tone: string, headline: string, body: string }`

- [ ] **Step 1: Write the failing test `tests/router-news.test.mjs`**

- `router_parses_all_v2_routes_and_subtabs`: `#inicio`, `#cartas`, `#duelo`, `#stats`, `#stats/carga`, `#stats/evolucion`, `#premios`, `#jugador/AARONJDMX` → resuelve a `'aaronjdmx'`.
- `router_redirects_v1_hashes_and_handles_missing_player`: `#top` / `#rankings` → `#inicio`; `#divisiones` → `#cartas`; `#tabla-completa` → `#stats` (`subTab: 'tabla'`); `#evolucion` → `#stats` (`subTab: 'evolucion'`); `#destacados` → `#premios`; `#jugador/noexiste` → `{ view: 'inicio', notFound: true }`; `''` / `'#???'` → `{ view: 'inicio' }`.
- `router_build_hash_roundtrips`: `parseRoute(buildRouteHash({ view: 'stats', subTab: 'carga' }), ROSTER)` devuelve exactamente `{ view: 'stats', subTab: 'carga' }`.
- `news_generates_deterministic_notes_without_fake_demotion`: con `FALLBACK_DATA` normalizado y `2026-12-16 → 2026-12-27`, `generateClanNews` produce `headline` no vacío, 3–4 `items`, `whatsappText` con `MANCOSQUAD NEWS`, y NO contiene `'Bronze 2'` ni menciona bajada de rango de Monito.
- `news_handles_single_snapshot_and_empty_evolution`: con `evolutionRows = []` y `fromDate === toDate`, no lanza error ni incluye `undefined`/`NaN`.
- `duel_commentary_covers_all_patterns`: blowout (`marginPct >= 20`), close (`<= 4`), tie (`winner === 'tie'`), combat-vs-support (`a` domina `COM`, `b` domina `SUP`), y duelo con `Carlosgtzmx`; todos devuelven `{ tone, headline, body }` no vacíos y determinísticos para el mismo `dateKey`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/router-news.test.mjs`
Expected: FAIL (modules do not exist).

- [ ] **Step 3: Implement `js/router.js` and `js/news.js`**

- En `js/router.js`, mantener `parseRoute` y `buildRouteHash` 100 % puros (sin `window` al importar). Manejar `hashchange`, rastrear última vista distinta de `jugador` para `goBack()`, y en `navigate` soportar `replaceState` para redirecciones limpias.
- En `js/news.js`, usar hash determinístico simple sobre `${gamertagA}|${gamertagB}|${dateKey}` para variar plantillas en tono amistoso de escuadrón mexicano (respetando 100 % los datos reales y sin insultos graves).

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/router-news.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/router.js js/news.js tests/router-news.test.mjs
git commit -m "feat(router,news): enrutador SPA hash y motor MANCOSQUAD NEWS + comentarios de duelo"
```

---

### Task 4: Generación y Optimización de Assets Visuales Militares

**Files:**
- Create: `assets/hero-battlefield.jpg`
- Create: `assets/mancosquad-logo.png`

**Interfaces:**
- Consumes: `CLAN_CONFIG.heroBackdropPath` y `CLAN_CONFIG.logoPath` (Task 1).
- Produces: Imágenes web optimizadas en `assets/` (`squad-photo.jpg` y `assets/avatars/*.jpg` intactos).

- [ ] **Step 1: Generate panoramic battlefield hero image with `generate_image`**

Usar `AspectRatio: '16:9'`, `ImageName: 'hero_battlefield'`. Prompt enfocado en panorama táctico militar al anochecer (cordillera inspirada en isla rural/militar europea, humo atmosférico sutil, luces tácticas doradas lejanas, silueta lejana de avión de transporte, paleta azul marino profundo `#060c17`–`#101c33` con destellos dorados `#d4af37`, composición limpia sin texto, sin logotipos de terceros ni rostros).

- [ ] **Step 2: Generate custom MANCOSQUAD crest logo with `generate_image`**

Usar `AspectRatio: '1:1'`, `ImageName: 'mancosquad_logo'`. Prompt enfocado en emblema/escudo militar esports premium: casco táctico Nivel 3 estilizado dentro de un anillo de zona azul sutil y escudo geométrico en oro metálico (`#d4af37` / `#f2cf66`) sobre fondo azul marino oscuro sólido (`#0b1426`) sin texto ilegible ni marcas registradas.

- [ ] **Step 3: Optimize & save both assets into `assets/` using Python Pillow**

- Redimensionar `hero_battlefield` a `1600×900` JPEG progresivo calidad `78` en `/home/antigravity/mancosquad-web/assets/hero-battlefield.jpg` (objetivo `<= 280 KB`).
- Redimensionar `mancosquad_logo` a `512×512` PNG optimizado (recortando esquinas o generando versión circular limpia si aplica) en `/home/antigravity/mancosquad-web/assets/mancosquad-logo.png` (objetivo `<= 220 KB`).
- Verificar tamaños con `ls -lh /home/antigravity/mancosquad-web/assets/`.

- [ ] **Step 4: Visually inspect both assets with `view_file`**

Confirmar paleta azul marino + dorado, ausencia de texto roto o artefactos, nitidez y que encajen en portada oscura (`#0b1426`) y topbar/share-cards. Regenerar una vez si alguno no luce profesional.

- [ ] **Step 5: Verify original photo & avatars untouched and commit**

Run: `git status --short && git diff --stat -- assets/squad-photo.jpg assets/avatars/`
Expected: solo aparecen como nuevos `assets/hero-battlefield.jpg` y `assets/mancosquad-logo.png`.
```bash
git add assets/hero-battlefield.jpg assets/mancosquad-logo.png
git commit -m "feat(assets): fondo panorámico militar y emblema MANCOSQUAD"
```

---

### Task 5: Gráficas SVG Ampliadas (`js/charts.js`)

**Files:**
- Modify: `js/charts.js`
- Test: `tests/charts.test.mjs`

**Interfaces:**
- Consumes: `formatShortDate`, `formatSignedFixed`, `formatSignedInt`, `CHART_METRICS`.
- Produces (exports en `js/charts.js`):
  - `renderProgressChart(container, { history, snapshots, metricKey, hiddenSet, fullscreen? })` — mayor legibilidad de fuente en móvil y `min-inline-size` expandible en modo `fullscreen`.
  - `renderDeltaChart(container, { evolutionRows, metricKey })` — incluye transición de rango inline (`rankChanged ? 'prev → curr' : curr`).
  - `buildPersonalHistorySvg({ player, historySeries, teamAvgSeries, metricKey }): string` y `renderPersonalHistoryChart(container, opts)`.
  - `buildDuelRadarSvg({ playerA, playerB, ratingA, ratingB }): string` y `renderDuelRadarChart(container, opts)`.
  - `buildDamageKillsScatterSvg({ players, avgDamage, avgKpr }): string` y `renderDamageKillsScatter(container, opts)`.

- [ ] **Step 1: Write the failing test `tests/charts.test.mjs`**

Importar las funciones puras `build*Svg` directamente en Node:
- `personal_history_svg_renders_player_and_team_lines`: contiene `<svg`, dos `<path` (jugador y promedio del equipo punteado `stroke-dasharray`), `<title>`, cero `NaN`, y escapa HTML si el nickname trae `<script>`.
- `duel_radar_svg_has_six_axes_and_two_polygons`: contiene las 6 etiquetas `COM`, `DMG`, `SUR`, `SUP`, `WIN`, `RNK`, 4 anillos de malla (25/50/75/100 %), 2 polígonos de jugador (`#f43f5e` rojo y `#38bdf8` azul) y cero `NaN`.
- `scatter_svg_renders_four_quadrants_and_profile_links`: contiene las 4 etiquetas (`Carreador letal`, `Soporte eficiente`, `Agresivo`, `En calentamiento`), 7 nodos con `data-open-profile` y cero `NaN`.
- `charts_handle_empty_and_zero_inputs`: con series vacías o jugadores en `0`, devuelven SVG/placeholder válido sin `NaN` ni `Infinity`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/charts.test.mjs`
Expected: FAIL (missing `buildPersonalHistorySvg`, `buildDuelRadarSvg`, `buildDamageKillsScatterSvg`).

- [ ] **Step 3: Implement the SVG chart builders and DOM renderers in `js/charts.js`**

- Extraer lógica pura de escape y geometría hexagonal/cartesiana sin tocar `document` en top-level.
- Añadir tooltips táctiles/foco reutilizando `bindChartTooltips(container)`.
- En `renderDeltaChart`, mostrar badge discreto de cambio de rango real junto al nombre cuando `evo.rankChanged === true`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/charts.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add js/charts.js tests/charts.test.mjs
git commit -m "feat(charts): radar hexagonal 1v1, scatter daño vs kills, historia personal y zoom"
```

---

### Task 6: Exportación PNG 1080×1350 Ultimate Team y Duelo 1v1 (`js/share-card.js`)

**Files:**
- Modify: `js/share-card.js`

**Interfaces:**
- Consumes: `CLAN_CONFIG`, `getMemberByGamertag`, `computePlayerRating`, `TIER_META`, `formatSignedFixed`, `formatSignedInt`.
- Produces:
  - `sharePlayerCard(player, evo = null, meta = {})` — ahora recibe `meta: { seasonLabel, lastUpdated, isMvp, rating }` y dibuja PNG 1080×1350 estilo UT con `assets/mancosquad-logo.png`, badge `OVR` + categoría (y corona `MVP SEMANAL` si `isMvp`), avatar circular, rango, los 6 atributos (`COM, DMG, SUR, SUP, WIN, RNK`), 6 stats reales y banda semanal.
  - `shareDuelCard(duelAnalysis, commentary, meta = {})` — genera PNG 1080×1350 dividido rojo (`#f43f5e`) vs azul (`#38bdf8`) con ambos avatares, logo `MANCOSQUAD`, marcador + % superioridad, radar hexagonal de 6 atributos dibujado en Canvas 2D, comentario humorístico con word-wrap y `navigator.share` / descarga fallback.

- [ ] **Step 1: Verify existing syntax and plan clean canvas helpers**

Reutilizar `loadImage`, `drawRoundedRect`, helper `wrapCanvasText(ctx, text, maxWidth)` y helper `shareOrDownloadCanvas(canvas, filename, title, text)` para evitar duplicación.

- [ ] **Step 2: Upgrade `sharePlayerCard` and add `shareDuelCard` in `js/share-card.js`**

- Cargar `CLAN_CONFIG.logoPath` con fallback silencioso si falla.
- Usar paleta de categoría UT (con borde dorado brillante cuando `meta.isMvp === true`).
- En `shareDuelCard`, dibujar ambos lados rojo/azul, corona en el lado `duelAnalysis.winner`, radar hexagonal exacto con los 6 atributos de `ratingA` / `ratingB` y pie con `CLAN_CONFIG.motto` + fecha.

- [ ] **Step 3: Smoke-check module syntax**

Run: `node --check js/share-card.js`
Expected: Exit code 0, no output.

- [ ] **Step 4: Commit**

```bash
git add js/share-card.js
git commit -m "feat(share): tarjetas PNG 1080x1350 estilo Ultimate Team y Duelo 1v1"
```

---

### Task 7: App Shell HTML, CSS Cinematográfico Militar v2, Avatares Clicables y Atmósfera

**Files:**
- Modify: `index.html`
- Modify: `css/styles.css`
- Create: `css/v2.css`
- Modify: `js/avatars.js`
- Modify: `js/atmosphere.js`

**Interfaces:**
- Consumes: `assets/hero-battlefield.jpg`, `assets/mancosquad-logo.png`, `assets/squad-photo.jpg`, `assets/avatars/*.jpg`, Modern Web Guidance (`optimize-image-priority`, `light-dismiss-a-dialog`, `skeleton`, `form-factor-adaptation`, `same-document-transitions`).
- Produces:
  - `index.html` con:
    - `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />`.
    - Link a `css/styles.css` seguido de `css/v2.css`.
    - Imagen LCP `<img src="assets/hero-battlefield.jpg" fetchpriority="high" decoding="async" ...>` (sin `loading="lazy"`).
    - Topbar sticky con `assets/mancosquad-logo.png`, 5 enlaces (`#inicio`, `#cartas`, `#duelo`, `#stats`, `#premios`), botón sonido y botones admin ocultos.
    - Región persistente `<p id="app-status" class="sr-only" role="status" aria-live="polite"></p>` vacía en el HTML inicial.
    - 6 `<section class="app-view" id="view-<name>" ...>` (`inicio`, `cartas`, `duelo`, `stats`, `premios`, `jugador`), cada una con un encabezado `[data-view-heading] tabindex="-1"`.
    - En `#view-stats`: 3 sub-pestañas (`tabla`, `carga`, `evolucion`).
    - Aviso offline neutral (`#offline-banner`, sin texto de `doGet()` ni `apps-script/...`).
    - Footer con `Google Sheet maestro`, `Configurar endpoint` y `Foto grupal` todos marcados `data-admin-only hidden`.
    - Barra inferior móvil fija de 5 pestañas (`Inicio`, `Cartas`, `Duelo`, `Stats`, `Premios`).
    - 4 modales `<dialog closedby="any">`: `endpoint-dialog`, `avatar-dialog`, `squad-photo-dialog` (foto grupal original + pie en orden oficial) y `chart-zoom-dialog` (gráfica ampliada móvil).
  - `renderAvatarHtml(gamertag, { size, tier, showRing, clickable? })` en `js/avatars.js` (cuando `clickable: true`, usa clase `.avatar--clickable`).
  - `initAtmosphere()` y `animateCountUp(container)` en `js/atmosphere.js` (pausa offscreen + `visibilitychange`, máx. 14 partículas ambientales, respeta `prefers-reduced-motion`).

- [ ] **Step 1: Update `js/avatars.js` and `js/atmosphere.js`**

- `js/avatars.js`: soportar opción `clickable = false` en `renderAvatarHtml` manteniendo intacta la firma existente y `assets/avatars/*.jpg`.
- `js/atmosphere.js`: soportar pausa/reanudación de escena hero solo cuando `#view-inicio` está visible y la pestaña activa, y exportar `animateCountUp(root)` (~450 ms `requestAnimationFrame`, salto instantáneo si `prefers-reduced-motion: reduce`).

- [ ] **Step 2: Rewrite `index.html` with the clean 5-view + Dossier SPA shell**

Garantizar rutas relativas, IDs claros y consistentes con Task 8, `fetchpriority="high"` en el fondo de portada, `closedby="any"` en los 4 `<dialog>`, ningún texto de Apps Script fuera de `#endpoint-dialog`, y `Google Sheet maestro` con `data-admin-only hidden`.

- [ ] **Step 3: Add minimal compatibility rules in `css/styles.css` and write `css/v2.css`**

Incluir en `css/v2.css`:
- `scroll-padding-bottom` y `safe-area-inset-bottom` / `left` / `right` + `padding-bottom` extra en `<main>` y `<footer>`.
- `text-wrap: balance` en `h1, h2, h3` y `text-wrap: pretty` en `p, li`.
- Portada cinematográfica militar (`hero-battlefield` + `hero-scrim` con alto contraste `>= 7:1` + avión + partículas `<= 14` nodos + formación horizontal/grid de los 7 integrantes).
- Estilos metálicos/tácticos en paneles (esquinas sutiles por `linear-gradient`).
- **Cartas Ultimate Team** con silueta `clip-path`, 7 estilos de categoría (`inmortal`, `legendaria`, `mitica`, `epica`, `especial`, `veterano`, `manco`), borde dorado animado para `.is-mvp`, brillo holográfico interactivo por `--px`/`--py` (solo en `@media (prefers-reduced-motion: no-preference) and (hover: hover)`), giro 3D `rotateY(180deg)`.
- **Duelo 1v1** pantalla dividida rojo/azul con entrada lateral, corona de victoria, radar responsivo e historial local.
- **Expediente `#jugador`** compacto y legible en celular/escritorio.
- **`MANCOSQUAD NEWS`**, **13 premios** (`Botín Destacado` + filtros), **Carry Index / Proyección RP**, **chart-zoom-dialog** con scroll horizontal suave (`overflow-x: auto`).
- **Skeletons** con `.skeleton[aria-busy="true"]`, `color-mix(in oklab, ...)`, shimmer `@media (prefers-reduced-motion: no-preference)` y `@media (forced-colors: active)` con `forced-color-adjust: none` en placeholders (no en el contenedor).
- Media queries limpias para `360px`, `390px`, `< 900px`, `>= 900px` y `>= 1180px`, garantizando cero scroll horizontal y objetivos táctiles `>= 44px` (`56px` en barra móvil inferior).

- [ ] **Step 4: Syntax-check JS modules and verify HTML has no leaked visitor-facing Apps Script text**

Run: `node --check js/avatars.js && node --check js/atmosphere.js && node -e 'const fs=require("fs"); const html=fs.readFileSync("index.html","utf8"); const stripped=html.replace(/<dialog[^>]*id="endpoint-dialog"[\s\S]*?<\/dialog>/,""); const bad=/doGet\(\)|apps-script\//i.test(stripped); if(bad){console.error("LEAK FOUND"); process.exit(1);} console.log("OK: no visitor-facing Apps Script text");'`
Expected: `OK: no visitor-facing Apps Script text` and exit code 0.

- [ ] **Step 5: Commit**

```bash
git add index.html css/styles.css css/v2.css js/avatars.js js/atmosphere.js
git commit -m "feat(ui): shell SPA de 5 vistas, CSS cinematográfico militar v2, skeletons y modales"
```

---

### Task 8: Renderizadores Declarativos v2 (`js/render.js`) y Orquestador Principal (`js/app.js`)

**Files:**
- Modify: `js/celebration.js`
- Modify: `js/render.js`
- Modify: `js/app.js`

**Interfaces:**
- Consumes: todas las funciones producidas por Tasks 1, 2, 3, 5, 6 y 7.
- Produces: aplicación MANCOSQUAD 2.0 completamente interactiva y enlazada.
  - `renderSkeletons(active)` en `js/render.js` (controla `aria-busy="true"`, `inert`, `aria-hidden="true"` y limpia al terminar).
  - `renderHeroMeta(data, { mvpGamertag })` (incluye los 7 integrantes clicables con OVR y borde de rango, KPIs con etiqueta `"Wins individuales"` + aclaración `"suma acumulada entre jugadores"`, estado dinámico).
  - `renderClanNews(news)` (en `#inicio` y resumen compacto en `#premios`).
  - `renderRankings(players, metricKey)` (podio clicable al expediente).
  - `renderUltimateCards(players, evoRows, { sortKey, tierFilter, mvpGamertag })`.
  - `renderPlayerDossier(profile, allPlayers, { metricKey })`.
  - `renderDuelControls`, `renderDuelComparison(analysis, commentary)`, `renderDuelHistory(entries, players)`.
  - `renderStatsTableAndProjection(players, evoRows, { mobileSortKey, mobileSortDir })`.
  - `renderCarrySection(carryRows, players, avgDamage, avgKpr)`.
  - `renderEvolutionConsolidated(data, evoRows, { preset, fromDate, toDate, metricKey, hiddenPlayers })`.
  - `renderAwardsView(awards, { filter })` (Botín Destacado + 13 premios + nota Fase 2 para *Paracaidista profesional*).

- [ ] **Step 1: Update `js/celebration.js`**

Permitir que los chips de ganadores en el banner *Winner Winner Chicken Dinner* lleven `data-open-profile` y añadir etiqueta opcional `periodLabel` para reflejar el periodo seleccionado (`Últimos 7 días` / `Último corte` / `Toda la temporada`).

- [ ] **Step 2: Implement v2 declarative renderers in `js/render.js`**

- Escapar siempre todo texto interpolado (`escapeHtml`).
- Usar `data-open-profile="<gamertag>"` en fotos/nombres de Hero, Podio, Cartas UT, Tabla/Acordeones, Carry Index, Premios y chips de Chicken Dinner.
- En el notice offline, interpolar dinámicamente `data.lastUpdated` (`"Sin conexión — mostrando respaldo guardado el <lastUpdated>"`).
- Respetar las reglas del spec §5–§12 en cada vista.

- [ ] **Step 3: Wire `js/app.js` with cache-first startup, router, interactions, and fallbacks**

- Arranque exacto sin flash demo:
  1. `const cached = readCachedPayload();`
  2. Si `cached` existe: renderizar de inmediato con estado `'Actualizando…'` (`status-pill--sync`).
  3. Si NO existe: llamar `renderSkeletons(true)` y anunciar en `#app-status` tras `100ms` (con `\u00A0` para anuncios repetidos).
  4. Lanzar `fetchClanData(endpoint)`.
  5. Éxito → `writeCachedPayload(liveData)`, quitar skeletons, renderizar vista actual, estado `'Conectado en vivo'`.
  6. Fallo → si había caché, conservarlo + toast; si no había caché, usar `FALLBACK_DATA` + aviso neutral dinámico (`#offline-banner`).
- Delegación de eventos para: `data-open-profile`, `data-challenge-duel` (navega a `#duelo` cargando ese jugador en lado A), `data-flip-card`, `data-share-player`, `data-copy-news`, `data-duel-history-load`, `data-zoom-chart`, `data-stats-subtab`, `data-period-preset`, `data-award-filter`, `data-card-sort`, `data-card-tier`, `data-open-squad-photo`.
- Tilt holográfico ligero con `pointermove` + `requestAnimationFrame` en `.ut-card` (omitido con `prefers-reduced-motion: reduce` o `pointer: coarse`).
- Fallback JS para `<dialog closedby="any">` cuando `!('closedBy' in HTMLDialogElement.prototype)` exactamente según Modern Web Guidance.
- Historial local de duelos (`mancosquad_duel_history_v1`, máx. 15 entradas, evita duplicar par consecutivo idéntico, `try/catch` seguro).
- Mantener modo admin oculto (`?admin=1`, `?admin=0`, 5 clics en emblema `< 2.5s`) y calibrador de foto grupal.

- [ ] **Step 4: Syntax-check all JS modules and run entire Node test suite**

Run: `node --check js/celebration.js js/render.js js/app.js && node --test tests/*.test.mjs`
Expected: All syntax checks pass, all unit tests pass.

- [ ] **Step 5: Commit**

```bash
git add js/celebration.js js/render.js js/app.js
git commit -m "feat(app): renderizadores v2, orquestador cache-first sin flash demo e interacciones"
```

---

### Task 9: Verificación Integral (Unit Tests + Navegador Escritorio y Móvil + Respaldos)

**Files:**
- Verify only (sin modificar `master`, `backup/v1-2026-12-27`, `/home/antigravity/backups/`, GitHub remoto ni Netlify).

- [ ] **Step 1: Run full Node unit test suite**

Run: `node --test tests/*.test.mjs`
Expected: PASS (0 failures).

- [ ] **Step 2: Start local static server (`IsDaemon: true`)**

Run (from `/home/antigravity/mancosquad-web`): `python3 -m http.server 8123 --bind 127.0.0.1` with `IsDaemon: true`.

- [ ] **Step 3: Run full visual & functional audit via `browser` subagent**

Delegar al subagente `browser` (`Model: "flash"`) abriendo `http://127.0.0.1:8123` y verificando:
1. **Escritorio (`1440×900`):** `#inicio` (fondo militar, logo, 7 integrantes reunidos, KPIs `"Wins individuales"`, `MANCOSQUAD NEWS`, podio), `#cartas` (7 cartas UT, Aarón OVR 86 con borde dorado MVP, flip 3D, botón `Ver foto grupal original`), `#duelo` (rojo vs azul, radar hexagonal, % superioridad, comentario humorístico, historial), `#stats` (3 sub-pestañas: tabla + proyección RP, Carry Index + scatter, evolución consolidada), `#premios` (abrir caja Airdrop, Botín Destacado + 13 premios + filtros), `#jugador/aaronjdmx` (expediente completo, gráfica personal vs promedio, medallas, timeline, `← Volver`).
2. **Móvil (`390×844` y `360×800`):** confirmar **cero scroll horizontal**, altura por vista drásticamente menor que 9,200 px (idealmente `< 2,600 px` en cada pestaña), barra inferior de 5 pestañas sin recortes ni solapamientos, botón `Ampliar gráfica` abre `<dialog>` legible.
3. **Privacidad visitante vs Admin:** confirmar cero texto de `doGet()`, `apps-script/` ni enlace `Google Sheet maestro` en modo visitante; abrir `?admin=1` y confirmar que los controles admin sí aparecen.
4. **Red y consola:** confirmar cero errores en consola y cero 404 de assets (`assets/hero-battlefield.jpg`, `assets/mancosquad-logo.png`, `assets/squad-photo.jpg`, 7 avatares).
5. **Rutas v1 legacy:** abrir `#divisiones` → redirige a `#cartas`, `#evolucion` → `#stats/evolucion`.

- [ ] **Step 4: Fix any real visual/functional issues found (if any) and re-verify**

Si el subagente `browser` detecta bugs visuales o de consola, corregir en `css/v2.css` / `js/`, volver a correr `node --test tests/*.test.mjs`, re-auditar en el navegador y hacer commit puntual (`fix(...)`).

- [ ] **Step 5: Stop preview server and verify repository & backup integrity**

- Detener el servidor `python3 -m http.server 8123` con `manage_task` (`kill`).
- Ejecutar:
  `git status --short --branch && git log --oneline -n 12 && git rev-parse --short master backup/v1-2026-12-27 && ls -lh /home/antigravity/backups/`
- Confirmar:
  - `master` sigue exactamente en `506a570`.
  - `backup/v1-2026-12-27` sigue en `506a570`.
  - `/home/antigravity/backups/` intacto.
  - Cero pushes a GitHub remoto, cero cambios en Netlify.
