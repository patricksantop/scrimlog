// Shared number rules for API responses.

export function round(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

// KDA = (kills + assists) / max(deaths, 1), 2 decimals (SPEC 6.3).
export const kda = (kills, deaths, assists) => round((kills + assists) / Math.max(deaths, 1), 2);

// Win rate as a percentage, 1 decimal (e.g. 57.1). 0 when there are no matches.
export const winRate = (wins, matches) => (matches > 0 ? round((wins / matches) * 100, 1) : 0);

export const resultOf = (won) => (won ? 'win' : 'loss');
