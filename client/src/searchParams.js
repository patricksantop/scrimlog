// Search filters live in the URL (SPEC 8.1), with Portuguese keys:
// /busca?jogador=1&campeao=1&rota=MID&modo=6&resultado=vitoria&de=2026-01-01&ate=2026-06-30

export const FILTER_KEYS = ['jogador', 'campeao', 'rota', 'modo', 'resultado', 'de', 'ate'];

const RESULT_TO_API = { vitoria: 'win', derrota: 'loss' };

export function readFilters(params) {
  const filters = {};
  for (const key of FILTER_KEYS) {
    const value = params.get(key);
    if (value) filters[key] = value;
  }
  return filters;
}

// URL filters -> GET /api/matches query. Unknown values pass through so the API can
// answer with its own 400 message.
export function toApiFilters(filters) {
  return {
    playerId: filters.jogador,
    championId: filters.campeao,
    role: filters.rota,
    modeId: filters.modo,
    result: filters.resultado ? (RESULT_TO_API[filters.resultado] ?? filters.resultado) : undefined,
    from: filters.de,
    to: filters.ate,
  };
}

export function searchHref(filters) {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) if (filters[key]) params.set(key, filters[key]);
  const text = params.toString();
  return text ? `/busca?${text}` : '/busca';
}

// Lowercase and drop accents, so "Grao" finds "Grão".
const normalize = (text) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

// The Home search box sends ?q=: match it to a player nickname, champion or mode name and
// return the filter to pre-select, or null. Exact beats prefix beats substring; on a tie,
// players come before champions before modes.
export function resolveQuery(q, lookups) {
  const needle = normalize(q);
  if (!needle) return null;
  const candidates = [
    ...lookups.players.map((p) => ({ key: 'jogador', id: p.id, text: p.nickname })),
    ...lookups.champions.map((c) => ({ key: 'campeao', id: c.id, text: c.name })),
    ...lookups.modes.map((m) => ({ key: 'modo', id: m.id, text: m.name })),
  ];
  const score = (text) => {
    const hay = normalize(text);
    if (hay === needle) return 3;
    if (hay.startsWith(needle)) return 2;
    if (hay.includes(needle)) return 1;
    return 0;
  };
  let best = null;
  for (const c of candidates) {
    const s = score(c.text);
    if (s > 0 && (!best || s > best.score)) best = { ...c, score: s };
  }
  return best && { key: best.key, value: String(best.id), label: best.text };
}
