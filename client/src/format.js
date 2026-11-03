// Display formatting (SPEC 9.3): dates dd/mm/aaaa, numbers in pt-BR.
// API dates are plain local timestamps ("2026-01-15T20:30:00"); they are sliced, never passed
// through Date, so the viewer's time zone cannot shift them.

const pad = (n) => String(n).padStart(2, '0');

export const ROLES = ['TOP', 'JUNGLE', 'MID', 'ADC', 'SUPORTE'];
export const TEAMS = ['AZUL', 'VERMELHO'];
export const TEAM_LABEL = { AZUL: 'Azul', VERMELHO: 'Vermelho' };
export const ROLE_SHORT = { TOP: 'TOP', JUNGLE: 'JG', MID: 'MID', ADC: 'ADC', SUPORTE: 'SUP' };

export function formatDate(iso) {
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export const formatDateTime = (iso) => `${formatDate(iso)} ${iso.slice(11, 16)}`;

export const formatDuration = (seconds) => `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;

export const formatNumber = (n) => n.toLocaleString('pt-BR');

export const formatDecimal = (n, digits) =>
  n.toLocaleString('pt-BR', { minimumFractionDigits: digits, maximumFractionDigits: digits });

// 67049 -> "67,0k"
export const formatThousands = (n) => `${formatDecimal(n / 1000, 1)}k`;

export const formatPercent = (n) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

export const formatKda = (kills, deaths, assists) => `${kills}/${deaths}/${assists}`;

export const kdaRatio = (kills, deaths, assists) => (kills + assists) / Math.max(deaths, 1);

const TIER_LABEL = {
  FERRO: 'Ferro',
  BRONZE: 'Bronze',
  PRATA: 'Prata',
  OURO: 'Ouro',
  PLATINA: 'Platina',
  ESMERALDA: 'Esmeralda',
  DIAMANTE: 'Diamante',
  MESTRE: 'Mestre',
  GRAO_MESTRE: 'Grão-Mestre',
  DESAFIANTE: 'Desafiante',
};

export const formatTier = (tier, division) =>
  `${TIER_LABEL[tier] ?? tier}${division ? ` ${division}` : ''}`;

// Today in the players' time zone, as YYYY-MM-DD, minus `days`.
export function isoDaysAgo(days, now = new Date()) {
  const d = new Date(now.getTime() - days * 86400000);
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
  return parts;
}
