# Scrimlog — Spec for the Code Agent

Nov 3, 2026 · @Patty

> **Branch `mongodb` (Part 2):** the database is now MongoDB. Sections 3, 5, 7.2 and 10 describe
> the PostgreSQL version of Part 1, which lives on `main`. The document model, how each table was
> mapped and what replaced each constraint are in [mongodb/MODELO.md](mongodb/MODELO.md). The API
> contract (section 6), business rules (7.1, 7.3) and frontend (8, 9) are unchanged.

## 1. Overview

Scrimlog is a web app for registering League of Legends matches and searching them with simple filters, built on the group's existing Database I schema (`lol_database`). It is the deliverable for *Trabalho de Banco de Dados II — Parte 1*, theme "search and insert".

Users are players and teams who log scrims and want to look up past games: who played what, with which build, and how it went. The professor must be able to open the deployed URL, search, and register a match without an account.

The assignment's hard requirements, and how this spec meets each:

| Requirement | How Scrimlog meets it |
| --- | --- |
| Web app connected to a cloud database | React + Express on Render, PostgreSQL on Neon |
| Data shown from joins with specific conditions, not `SELECT *` | Search, match detail and player profile are each built from 3–6 table joins with filters (section 6) |
| A real reason to exist | A match log and scouting tool for players and teams |
| One theme: complex search + data insertion | Filtered search plus a 4-step wizard that inserts a full match in one transaction |
| Hosted for easy access | Single Render web service, public URL, no login |
| Deliverables | GitHub repo link + live app link |

UI copy is Brazilian Portuguese. Code, identifiers, comments and commit messages are English, except database names, which keep the original Portuguese schema names.

## 2. Scope

Version 1 ships five screens, a read API, one write endpoint, and the migrated database with seed data.

**In scope**

- Home: hero search, recent matches, three highlights computed from the database, call to action to register.
- Search: filter by player, champion, role (rota), game mode, result and start date; results table of participations.
- Match detail: header summary, both teams with expandable build/spells/runes per player, damage by lane.
- Player profile: identity, competitive profiles per mode, summary stats, champion mastery, match history.
- Register match: 4-step wizard (Partida → Equipes → Builds → Revisão) saving one full match atomically.
- PostgreSQL migration of the MySQL dump, extra integrity constraints, and a seed script for realistic 5v5 matches.
- Deployment to Render (app) and Neon (database), with a README.

**Out of scope for v1**

- Login, accounts, roles or any authorization.
- Editing or deleting matches after they are saved.
- CRUD screens for reference data (champions, items, spells, runes, rune pages, game modes). These are read-only lookups.
- Editing mastery (`MAESTRIA`) or competitive profiles (`PERFIL_COMPETITIVO`); they are shown, not written.
- Champion images or any Riot Games artwork. Champions are shown by name and an initial.

## 3. Architecture and tech stack

Scrimlog is a modular monolith: one Express process on Render serves the built React app and the JSON API, and only its repository layer talks to Neon. There are no microservices and no separate frontend host.

&#91;embedded content: system architecture · 1 service, 1 database\]

Requests flow down the layers: routes validate, services apply rules and open transactions, and repositories run the SQL.

| Layer | Choice | Notes |
| --- | --- | --- |
| Frontend | React 18, Vite, React Router, TanStack Query | Plain CSS with custom properties; no UI kit |
| Backend | Node.js 20 LTS, Express | `helmet`, `express-rate-limit`, Zod |
| Database driver | `pg` (node-postgres) | One shared `Pool`, SSL required |
| Database | PostgreSQL on Neon | Branches `main` (deployed) and `dev` (local, tests) |
| Hosting | Render Web Service | Free tier; builds client, runs server |
| Tests | Vitest, Supertest | API tests run against the Neon `dev` branch |
| Repo | GitHub, npm workspaces | One repo, one deploy |

Pin dependency versions in `package-lock.json` and pick releases that are at least two weeks old.

## 4. Repository layout

One Git repository with npm workspaces: `client/` and `server/`, plus `db/` for SQL. The root `package.json` builds the client and starts the server, so Render runs a single service.

```
scrimlog/
  package.json            # workspaces; scripts: dev, build, start, db:migrate, db:seed
  README.md               # what it is, live URL, local setup, cold-start note
  .env.example            # DATABASE_URL=, PORT=
  .gitignore              # node_modules, dist, .env
  db/
    schema.sql            # PostgreSQL DDL (migrated from MySQL) + extra constraints + indexes
    reference-data.sql    # original rows for reference tables, from lol_database.sql
    seed.js               # generates realistic 5v5 matches (section 5)
  server/
    src/
      index.js            # express app, static client, /api router, error handler
      db/pool.js          # single pg Pool, ssl, DATABASE_URL
      routes/             # lookups, matches, players, stats, health — HTTP only
      services/           # business rules, transaction orchestration
      repositories/       # ALL SQL lives here, parameterized, one file per domain
      validation/         # zod schemas for query params and request bodies
      middleware/         # errorHandler, notFound, requestLogger
    test/                 # vitest + supertest against a Neon dev branch
  client/
    index.html
    vite.config.js        # dev proxy /api -> http://localhost:3000
    src/
      main.jsx, App.jsx   # router + layout
      api/                # fetch wrappers, one per resource
      pages/              # Home, Search, Match, Player, Register
      components/         # NavBar, MatchCard, FilterBar, ResultsTable, TeamPanel, ...
      register/           # wizard steps + reducer + client-side validation
      styles/             # tokens.css, base.css, motion.css
```

Layer rule for the server: routes call services, services call repositories, and only repositories import `pool`. Routes never contain SQL.

## 5. Database

The source is `lol_database.sql`, a MySQL 8.4 phpMyAdmin dump with 18 tables and 10–40 rows each. It must be converted to PostgreSQL for Neon, tightened with constraints the original lacks, and extended by a seed script. All original rows are kept.

### 5.1 Conversion rules (MySQL → PostgreSQL)

- `INT AUTO_INCREMENT PRIMARY KEY` → `INT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY` (BY DEFAULT so original ids can be inserted explicitly).
- After loading reference data, reset every identity with `SELECT setval(pg_get_serial_sequence('<table>','<id>'), (SELECT MAX(<id>) FROM <table>));` Without this, the first app insert collides with existing ids.
- `DATETIME` → `TIMESTAMP`. `TEXT` and `VARCHAR(n)` stay.
- Drop backticks, `ENGINE=…`, `COLLATE …`, `/*!40101 … */` lines and the separate `ALTER TABLE … ADD CONSTRAINT` blocks; declare keys and foreign keys inline.
- Keep every `CHECK` from `sql_criar_banco.txt` (it has the checks; the dump's DDL lost some).
- Keep table and column names unquoted. PostgreSQL folds them to lowercase (`idJogador` → `idjogador`). Never quote identifiers in SQL. Repositories alias output columns to camelCase JSON keys, e.g. `j.nickname AS "nickname"`, `p.idpartida AS "matchId"`.

### 5.2 Constraints to add

| Table | Constraint | Why |
| --- | --- | --- |
| `PARTICIPACAO` | `UNIQUE (idPartida, idJogador)` | A player appears once per match |
| `PARTICIPACAO` | `UNIQUE (idPartida, equipe, rota)` | One player per role per team |
| `PARTICIPACAO_FEITICO` | `UNIQUE (idParticipacao, idFeitico)` | The two spells differ |
| `PARTICIPACAO_PAGINA_RUNAS` | Primary key becomes `(idParticipacao)` only | One rune page per participation |
| `PAGINA_RUNAS_CAMINHO` | `UNIQUE (idPaginaRunas, tipo)` | One primary and one secondary path |
| Junctions referencing `PARTICIPACAO`, and `PARTICIPACAO` → `PARTIDA` | `ON DELETE CASCADE` | Lets the seed script remove generated matches cleanly |

At most 6 items per participation and "exactly 5 per team" are enforced in the service layer (section 7), not in SQL. The 10 original matches have only 2 participants each and stay valid: the UI shows empty role slots as "—".

### 5.3 Indexes

`PARTICIPACAO (idPartida)`, `PARTICIPACAO (idJogador)`, `PARTICIPACAO (idCampeao)`, `PARTIDA (dataHora DESC)`, `PARTIDA (idModoJogo)`, `PARTICIPACAO_ITEM (idItem)`.

### 5.4 Seed script (`db/seed.js`)

The current data has 10 matches with 2 players each, too thin for search and highlights. The seed adds realistic 5v5 matches on top.

- Deterministic: a fixed-seed PRNG (e.g. mulberry32, seed `2026`) so every groupmate and the deployed database get identical data.
- Re-runnable: deletes matches with `idPartida > 10` (cascade removes their participations), then inserts. Original rows are never touched.
- Adds players up to 50 total (keeping the original 10) and champions up to 40 total, each with valid `classe`, `funcao`, `dificuldade` and `tipoRecurso`. Champion names are plain text.
- Inserts 300 matches between 2026-01-01 and 2026-10-31, weighted toward Ranqueada Solo/Duo, Flex and Clash. Duration 1200–2700 s (ARAM 900–1500 s).
- Each match: 10 distinct players and 10 distinct champions, one per role per team. The winning team gets higher gold and kills on average. A team's total kills equals the other team's total deaths.
- Per participation: 3–6 items suited to the champion's class, 2 distinct spells (JUNGLE always has Smite), and one rune page suited to the role.
- Adds `PERFIL_COMPETITIVO` (Solo/Duo) and 1–4 `MAESTRIA` rows for each new player.
- All inserts in one transaction; prints row counts at the end.

Scripts: `npm run db:migrate` runs `schema.sql` then `reference-data.sql`; `npm run db:seed` runs the seed. Both read `DATABASE_URL`.

## 6. API contract

The API is JSON over REST under `/api`, with nine endpoints: eight reads and one write. Every query is parameterized (`$1, $2…`); never concatenate user input into SQL.

| Method & path | Purpose | Main tables joined |
| --- | --- | --- |
| `GET /api/health` | Liveness + `SELECT 1` on the DB | — |
| `GET /api/lookups` | All dropdown data for search and the wizard, in one call | JOGADOR, CAMPEAO, ITEM, FEITICO, PAGINA\_RUNAS + CAMINHO\_RUNA, MODO\_JOGO |
| `GET /api/matches` | Filtered search, one row per participation | PARTICIPACAO, PARTIDA, JOGADOR, CAMPEAO, MODO\_JOGO |
| `GET /api/matches/recent` | Latest matches for Home cards | PARTIDA, MODO\_JOGO, PARTICIPACAO, JOGADOR, CAMPEAO |
| `GET /api/matches/:id` | Full match detail | PARTIDA, MODO\_JOGO, PARTICIPACAO, JOGADOR, CAMPEAO, PARTICIPACAO\_ITEM, ITEM, PARTICIPACAO\_FEITICO, FEITICO, PARTICIPACAO\_PAGINA\_RUNAS, PAGINA\_RUNAS, PAGINA\_RUNAS\_CAMINHO, CAMINHO\_RUNA, PAGINA\_RUNAS\_RUNA, RUNA |
| `POST /api/matches` | Register a full match (transaction) | Writes PARTIDA, PARTICIPACAO and the 3 participation junctions |
| `GET /api/players` | Player list, optional `?q=` nickname search | JOGADOR, PARTICIPACAO, PARTIDA |
| `GET /api/players/:id` | Profile: ranks, summary, mastery, history | JOGADOR, PERFIL\_COMPETITIVO, MODO\_JOGO, MAESTRIA, CAMPEAO, PARTICIPACAO, PARTIDA |
| `GET /api/stats/highlights` | Three Home highlights | PARTICIPACAO, PARTIDA, JOGADOR, CAMPEAO |

### 6.1 Search — `GET /api/matches`

Query params, all optional: `playerId`, `championId`, `role` (`TOP|JUNGLE|MID|ADC|SUPORTE`), `modeId`, `result` (`win|loss`), `from` and `to` (`YYYY-MM-DD`, inclusive), `page` (default 1), `pageSize` (default 20, max 50). Sorted by `dataHora DESC`, then `idParticipacao`.

```sql
SELECT pa.idparticipacao AS "participationId", pt.idpartida AS "matchId",
       pt.datahora AS "date", m.nomemodojogo AS "mode",
       j.idjogador AS "playerId", j.nickname, c.idcampeao AS "championId", c.nomecampeao AS "champion",
       pa.rota AS "role", pa.equipe AS "team", pa.kills, pa.deaths, pa.assists,
       pa.ouro AS "gold", pa.danocausado AS "damage",
       (pa.equipe = pt.equipevencedora) AS "won",
       COUNT(*) OVER () AS "total"
FROM participacao pa
JOIN partida pt  ON pt.idpartida = pa.idpartida
JOIN modo_jogo m ON m.idmodojogo = pt.idmodojogo
JOIN jogador j   ON j.idjogador = pa.idjogador
JOIN campeao c   ON c.idcampeao = pa.idcampeao
WHERE ($1::int  IS NULL OR j.idjogador = $1)
  AND ($2::int  IS NULL OR c.idcampeao = $2)
  AND ($3::text IS NULL OR pa.rota = $3)
  AND ($4::int  IS NULL OR m.idmodojogo = $4)
  AND ($5::bool IS NULL OR (pa.equipe = pt.equipevencedora) = $5)
  AND ($6::date IS NULL OR pt.datahora >= $6)
  AND ($7::date IS NULL OR pt.datahora < $7 + 1)
ORDER BY pt.datahora DESC, pa.idparticipacao
LIMIT $8 OFFSET $9;
```

Response: `{ "total": 42, "page": 1, "pageSize": 20, "rows": [ { participationId, matchId, date, mode, player: {id, nickname}, champion: {id, name}, role, team, kills, deaths, assists, gold, damage, result: "win"|"loss" } ] }`.

### 6.2 Match detail — `GET /api/matches/:id`

`{ matchId, date, durationSec, mode: {name, map}, winner: "AZUL"|"VERMELHO", totals: { AZUL: {kills, gold}, VERMELHO: {kills, gold} }, teams: { AZUL: [Participant], VERMELHO: [Participant] } }`. Each team array is ordered TOP, JUNGLE, MID, ADC, SUPORTE and may have fewer than 5 entries (original data).

`Participant = { participationId, role, player: {id, nickname}, champion: {id, name}, finalLevel, kills, deaths, assists, gold, damage, items: [name], spells: [slot1, slot2], runePage: { name, primaryPath, secondaryPath, runes: [name] } | null }`. Aggregate items, spells and runes with `json_agg` subqueries or separate queries keyed by `participationId`; avoid a cartesian join across the three junctions.

### 6.3 Other reads

- `GET /api/matches/recent?limit=4` → `[ { matchId, date, durationSec, mode, winner, sides: { AZUL: {kills, gold, star}, VERMELHO: {kills, gold, star} } } ]`, where `star = {nickname, champion, kills, deaths, assists}` is that team's highest-KDA player.
- `GET /api/players/:id` → `{ player: {id, nickname, level}, ranks: [ {mode, highestTier, division, mmr, lp} ], summary: { matches, wins, winRate, avgKills, avgDeaths, avgAssists, kda, mainRole: {role, count} }, mastery: [ {champion, level, points, lastPlayed} ] (points DESC), history: [ {matchId, date, mode, champion, role, team, kills, deaths, assists, result} ] (latest 20) }`. KDA = (kills + assists) / max(deaths, 1), 2 decimals.
- `GET /api/stats/highlights` → `{ topKda: {player, kda, matches}, bestChampion: {champion, winRate, matches}, mostMatches: {player, matches} }`. Minimums: 5 matches for `topKda`, 10 for `bestChampion`.

### 6.4 Write — `POST /api/matches`

```json
{
  "modeId": 6,
  "playedAt": "2026-11-02T20:30:00",
  "durationSec": 1935,
  "winner": "AZUL",
  "participants": [
    { "team": "AZUL", "role": "MID", "playerId": 4, "championId": 1,
      "kills": 9, "deaths": 1, "assists": 6, "gold": 14800, "damage": 23500, "finalLevel": 18,
      "itemIds": [9, 2, 6], "spellIds": [1, 2], "runePageId": 4 }
  ]
}
```

Success: `201 { "matchId": 311 }` plus a `Location: /api/matches/311` header. The UI navigates to the new match.

### 6.5 Errors

All errors use `{ "error": { "code", "message", "details"? } }` with a Portuguese `message` the UI can show.

| Status | `code` | When |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR` | Zod or business-rule failure; `details` = `[ { path, message } ]`, e.g. `path: "participants.7.playerId"` |
| 404 | `NOT_FOUND` | Unknown match or player id |
| 409 | `CONFLICT` | PostgreSQL unique violation (`23505`) that slipped past validation |
| 500 | `INTERNAL` | Anything else; log the stack server-side, never send it |

## 7. Business rules and validation

The server is the authority. Every rule below lives in `server/src/validation` (shape) or `services/matchService.js` (cross-field rules), and each one is mirrored in the wizard so users see errors before submitting. Shared rule logic may sit in a small `shared/` module imported by both sides.

### 7.1 Match registration rules

| # | Rule | Error message (pt-BR) |
| --- | --- | --- |
| R1 | `modeId`, every `playerId`, `championId`, `itemId`, `spellId`, `runePageId` exists | "\<campo> não encontrado." |
| R2 | `playedAt` is not in the future | "A data da partida não pode estar no futuro." |
| R3 | `durationSec` between 300 and 5400 | "Duração deve estar entre 5:00 e 90:00." |
| R4 | `winner` is `AZUL` or `VERMELHO` | "Escolha a equipe vencedora." |
| R5 | Exactly 10 participants, 5 per team | "Cada equipe precisa de 5 jogadores." |
| R6 | Each team has each role exactly once | "\<rota> já está preenchida no Time \<equipe>." |
| R7 | A player appears once in the match | "\<nickname> já está no Time \<equipe>. Cada jogador só pode aparecer uma vez por partida." |
| R8 | A champion appears once in the match, except in mode "One For All" (once per team there) | "\<campeão> já foi escolhido nesta partida." |
| R9 | kills, deaths, assists, gold, damage are integers ≥ 0; `finalLevel` 1–18 | "Valor inválido." |
| R10 | A team's total kills ≤ the other team's total deaths | "Abates do Time \<equipe> excedem as mortes do adversário." |
| R11 | 0–6 distinct items per participant | "Máximo de 6 itens, sem repetição." |
| R12 | Exactly 2 distinct spells; array order = slot 1, 2 | "Escolha 2 feitiços diferentes." |
| R13 | `runePageId` required | "Escolha uma página de runas." |

The wizard blocks "Próximo" while its current step has errors and shows each message under the offending field, with a red border on the field. The Revisão step is reachable only when all rules pass.

### 7.2 Insert transaction

1. Validate shape with Zod, then run R1 with one `WHERE id = ANY($1)` query per reference table, then R2–R13. Any failure → 400, nothing touches the database.
2. Take one client from the pool and `BEGIN`.
3. `INSERT INTO partida … RETURNING idpartida`.
4. For each participant: `INSERT INTO participacao … RETURNING idparticipacao`, then its items, its two spells (`slot` 1 and 2) and its rune page.
5. `COMMIT` and return 201. On any error: `ROLLBACK`, map PostgreSQL `23505` → 409 and `23503`/`23514` → 400, always `release()` the client in `finally`.

### 7.3 Search rules

- Unknown filter values, `from > to`, or `pageSize > 50` → 400 with details.
- No filters → all participations, newest first, paginated.
- Result is computed, never stored: a participation won when `equipe = equipeVencedora`.

## 8. Frontend

The approved mockups are the visual source of truth: [LoL Match Tracker — UI Flow](https://claude.ai/artifact/TdeaM7uV2gpkduDteXu97G). Match their layout, copy and hierarchy; numbers in them are sample data. The client is React 18 + Vite with React Router and TanStack Query, plain CSS with custom properties, and no UI kit.

### 8.1 Routes

| Route | Screen (mockup) | Data |
| --- | --- | --- |
| `/` | Início (1) | `/api/matches/recent`, `/api/stats/highlights` |
| `/busca` | Busca (2) | `/api/lookups`, `/api/matches?…` |
| `/partidas/:id` | Detalhe da partida (3) | `/api/matches/:id` |
| `/jogadores` | Player list (no mockup; reuse Home card style) | `/api/players?q=` |
| `/jogadores/:id` | Perfil do jogador (4) | `/api/players/:id` |
| `/registrar` | Registrar partida (5) | `/api/lookups`, `POST /api/matches` |
| `*` | Not found page with a link home | — |

Search filters live in the URL query string (`/busca?rota=MID&modo=6`), so results are shareable and the back button restores them. The Home search box navigates to `/busca?q=…`, which matches a player nickname, champion or mode name and pre-selects that filter.

### 8.2 Components

- Layout: `NavBar` (sticky, condensing), `PageContainer` (max-width 1200 px), `Footer`.
- Shared: `MatchCard`, `TeamTag` (AZUL / VERMELHO label + color), `ResultBadge`, `StatTile`, `Kda` (monospace `k/d/a`), `Bar` (animated horizontal bar), `Chip`, `Select`, `EmptyState`, `ErrorState`, `Skeleton`.
- Search: `FilterBar` (sticky), `ActiveFilters`, `ResultsTable` (horizontal scroll under 860 px), `Pagination` ("Carregar mais").
- Match: `MatchHeader`, `TeamPanel` with `ParticipantRow` using native `<details>`/`<summary>` for the build drawer, `LaneDamageChart`.
- Player: `PlayerHeader`, `RankCard`, `SectionTabs` (sticky anchor links), `MasteryList`, `HistoryList`.
- Register: `Stepper` (sticky), `StepMatch`, `StepTeams`, `StepBuilds`, `StepReview`, `ActionBar` (sticky bottom). State in one `useReducer`; the draft is mirrored to `sessionStorage` so a reload doesn't lose it.

### 8.3 States every screen handles

- Loading: skeletons shaped like the final content, not spinners.
- Slow first load: if a request takes over 3 s, show "O servidor está acordando, isso pode levar alguns segundos…" (Render cold start).
- Empty: a sentence plus a next action, e.g. "Nenhuma partida encontrada. Limpar filtros".
- Error: the API's `message` plus "Tentar novamente".
- After a successful registration: navigate to `/partidas/:id` and show a toast "Partida registrada."

### 8.4 Differences from the mockups

- Home match cards show each team's highest-KDA player (`star`), because real matches are 5v5.
- The highlight "Campeões invictos" becomes "Maior taxa de vitória" (minimum 10 matches); undefeated champions won't exist with seeded data.
- Match rows with no participant for a role show "—" (original 2-player matches).

## 9. Design system and motion

The look is a clean light console (palette from mockup Layout C): white panels on a light gray page, one indigo accent for actions and wins, blue and orange for the two teams. Define every value below once in `client/src/styles/tokens.css` and reference only the variables.

### 9.1 Tokens

The light palette is the one in use. The dark column keeps the original palette for a planned dark theme option; it is not wired up yet.

| Token | Value (light, in use) | Dark (planned) | Use |
| --- | --- | --- | --- |
| `--bg` | `#F6F7F9` | `#0E1117` | Page background |
| `--surface` | `#FFFFFF` | `#161B24` | Cards, panels, inputs on page |
| `--surface-hover` | `#EEF1F6` | `#1B2230` | Hovered card or row |
| `--line` | `#E3E6EB` | `#232A36` | Card borders, row dividers |
| `--line-strong` | `#CDD3DC` | `#2A3240` | Input borders |
| `--text` | `#111827` | `#E8ECF2` | Primary text |
| `--text-2` | `#374151` | `#B4BDCA` | Secondary text, nav links |
| `--text-3` | `#5B6472` | `#9AA4B2` | Labels, captions |
| `--accent` | `#4F46E5` | `#F5C451` | Primary buttons, active states, wins, key numbers |
| `--on-accent` | `#FFFFFF` | `#1A1405` | Text on accent |
| `--team-blue` | `#2563EB` | `#5C9BFF` | Time Azul |
| `--team-red` | `#C2410C` | `#FF9F5A` | Time Vermelho (orange on purpose, for colorblind contrast with blue) |
| `--error` | `#DC2626` | `#FF8A80` | Validation messages and borders |
| `--radius-sm / md / lg` | `10px / 16px / 20px` | same | Inputs / cards / bands |

Translucent tokens derive from these: `--nav-solid` (condensed nav, `--bg` at 94%), `--bar-solid` (sticky filter bar, stepper and action bar, 96% opaque), `--accent-soft` (`--accent` at 12%), `--accent-glow` (`--accent` at 25%) and `--shadow` (toast shadow). With the light palette, `color-scheme` is `light`.

Fonts from Google Fonts: Space Grotesk 500/700 (headings, logo), Inter 400/500/600 (body, UI), JetBrains Mono 500 (all numbers: KDA, gold, dates, durations). Each has a system fallback stack.

### 9.2 Motion

- Sticky layers: the nav (top 0) condenses from 22 px to 10 px vertical padding and gains a solid background over the first 140 px of scroll. Below it, sticky at 64 px: the Search filter bar, the Player section tabs, the Register stepper. The Register action bar is sticky at the bottom.
- Reveal on scroll: each section fades in and rises 28 px as it enters the viewport. Bars (lane damage, mastery) grow from 0 when they enter.
- Implement both with CSS scroll-driven animations (`animation-timeline: scroll()` / `view()`) inside `@supports`. Where unsupported, fall back to an `IntersectionObserver` hook that adds `.is-visible`; never block content behind JS.
- Hover: cards lift 3 px with a blue border; primary buttons lift 1 px with an amber glow. Transitions 150–200 ms ease.
- Wizard steps slide in 16 px from the right, 300 ms.
- Everything above is disabled under `prefers-reduced-motion: reduce`; content simply appears.

### 9.3 Accessibility

- Team identity is never color-only: always show the text label AZUL / VERMELHO.
- Text contrast ≥ 4.5:1 against its background (the tokens above pass on `--bg` and `--surface`).
- Real `<button>`, `<a>`, `<label for>`, `<fieldset>`/`<legend>`; icon-only controls get `aria-label`; visible `:focus-visible` ring in `--accent`.
- Touch targets ≥ 44 px. Layouts work down to 390 px wide: filters and team panels stack, tables scroll inside their own box.
- `lang="pt-BR"` on `<html>`; dates formatted `dd/mm/aaaa`, numbers with `toLocaleString('pt-BR')`.

## 10. Non-functional requirements

The app is public with no login, so safety comes from validation, parameterized SQL and limits, not from auth.

### 10.1 Configuration

| Variable | Where | Value |
| --- | --- | --- |
| `DATABASE_URL` | Render env, local `.env` | Neon pooled connection string, `sslmode=require` |
| `PORT` | Render sets it | Server listens on `process.env.PORT \|\| 3000` |
| `NODE_ENV` | Render env | `production` |

`.env` is in `.gitignore` before the first commit. `.env.example` lists the variables with empty values. Use two Neon branches: `main` for the deployed app and `dev` for local work and tests.

### 10.2 Security

- Parameterized queries only; a lint rule or code review check that no repository builds SQL with template strings containing input.
- `helmet` for HTTP headers; JSON body limit 100 kB; `express-rate-limit` on `POST /api/matches` (20 requests per 10 minutes per IP).
- Errors never expose stack traces, SQL or connection details to the client.
- No CORS configuration needed: the client is served from the same origin.

### 10.3 Performance and reliability

- `pg.Pool` with `max: 5` (Neon free tier), `idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 10000`.
- Search, match detail and profile respond in under 500 ms on warm instances with the seeded data.
- Cold starts: Render's free web service sleeps when idle and Neon suspends compute, so the first request can take tens of seconds. The UI's slow-load message (8.3) covers this; the README tells the professor to expect it and to open `/api/health` first.
- `GET /api/lookups` is sent with `Cache-Control: public, max-age=300`.

### 10.4 Deployment (Render)

- One Web Service from the GitHub repo, Node runtime.
- Build command: `npm ci && npm run build` (builds `client/dist`).
- Start command: `npm start` (Express serves `/api` and the static `client/dist`, with an SPA fallback to `index.html` for non-API routes).
- Health check path: `/api/health`.
- Database setup is manual and one-time: run `npm run db:migrate` and `npm run db:seed` locally against the `main` branch's `DATABASE_URL`.

## 11. Implementation plan

Build in eight phases, in order. Finish each phase's acceptance checks and commit before starting the next; the agent stops and reports at the end of each phase.

### Phase 0 — Scaffold

- [ ] Monorepo with npm workspaces, `client/` (Vite + React) and `server/` (Express), layout from section 4
- [ ] `npm run dev` runs both; Vite proxies `/api` to the server
- [ ] `.gitignore`, `.env.example`, ESLint + Prettier

Done when: `GET /api/health` returns `{ "status": "ok" }` through the Vite dev server.

### Phase 1 — Database

- [ ] `db/schema.sql` per 5.1–5.3; `db/reference-data.sql` with every original row
- [ ] Identity sequences reset after the load
- [ ] `db/seed.js` per 5.4
- [ ] `db:migrate` and `db:seed` scripts

Done when: on a fresh Neon `dev` branch, migrate + seed succeed twice in a row; there are 310 matches; every seeded match has 10 participants; inserting a duplicate player into a match fails with `23505`; `/api/health` reports the DB as ok.

### Phase 2 — Read API

- [ ] `pool.js`, error middleware, Zod query validation
- [ ] Repositories + routes for lookups, search, recent, match detail, players, player profile, highlights (section 6)
- [ ] Tests (Vitest + Supertest) for every endpoint, including 400 and 404 paths

Done when: tests pass; each filter in 6.1 narrows results correctly alone and combined; match 1 returns 1 participant per team without errors.

### Phase 3 — Write API

- [ ] Zod body schema + rules R1–R13 in `matchService`
- [ ] Transaction per 7.2, rate limit per 10.2

Done when: a valid payload returns 201 and the match reads back identically; one test per rule R1–R13 returns 400 with the right `path`; a payload that fails at the last insert leaves no rows behind.

### Phase 4 — Frontend shell

- [ ] Tokens, base styles, fonts, motion CSS + IntersectionObserver fallback (section 9)
- [ ] Router with all routes, `NavBar`, `Footer`, loading/empty/error/slow states (8.3)

Done when: every route renders its empty shell; nav condenses on scroll; motion is off with reduced motion enabled.

### Phase 5 — Read screens

- [ ] Home, Search, Match detail, Player list, Player profile, matching the mockups
- [ ] Search filters synced to the URL

Done when: every link in the mockup flow works (card → match, name → profile, history → match); back button restores search filters; layouts hold at 390 px and 1440 px.

### Phase 6 — Register wizard

- [ ] Four steps, stepper, sticky action bar, `sessionStorage` draft
- [ ] Client-side rules R2–R13 with inline messages; submit; redirect + toast

Done when: a full match can be registered with the keyboard only; each rule's message appears on the right field; a server 400 maps its `details` onto the fields.

### Phase 7 — Deploy and document

- [ ] Render service per 10.4, Neon `main` migrated and seeded
- [ ] README: purpose, live URL, screenshots, local setup, scripts, cold-start note, list of the main SQL queries and where they live

Done when: the live URL works from a phone on mobile data, including registering a match.

## 12. Definition of done and open questions

The project is done when all phase checks pass on the live URL and the deliverables are ready to submit.

- [ ] Live app on Render: search, match detail, player profile and registration all work without login
- [ ] GitHub repo public (or shared with the professor), README complete, no secrets in history
- [ ] Every screen reads data through joins with conditions; the README lists the main queries
- [ ] Original BD I rows present in Neon alongside the seeded data

Open questions for the group:

- [ ] Confirm with the professor that React and a Postgres migration of the MySQL schema are acceptable.
- [ ] Final app name ("Scrimlog" is a placeholder).
- [ ] Should the One For All exception in R8 stay, or treat every mode the same?
