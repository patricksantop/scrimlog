import * as statsRepository from '../repositories/statsRepository.js';
import { winRate } from './format.js';

// SPEC 6.3 minimums.
const TOP_KDA_MIN_MATCHES = 5;
const BEST_CHAMPION_MIN_MATCHES = 10;

export async function getHighlights() {
  const [top, best, most] = await Promise.all([
    statsRepository.findTopKda(TOP_KDA_MIN_MATCHES),
    statsRepository.findBestChampion(BEST_CHAMPION_MIN_MATCHES),
    statsRepository.findMostMatches(),
  ]);
  return {
    topKda: top && {
      player: { id: top.id, nickname: top.nickname },
      kda: top.kda,
      matches: top.matches,
    },
    bestChampion: best && {
      champion: { id: best.id, name: best.name },
      winRate: winRate(best.wins, best.matches),
      matches: best.matches,
    },
    mostMatches: most && {
      player: { id: most.id, nickname: most.nickname },
      matches: most.matches,
    },
  };
}
