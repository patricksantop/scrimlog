import * as lookupRepository from '../repositories/lookupRepository.js';

export async function getLookups() {
  const [players, champions, items, spells, runePages, modes] = await Promise.all([
    lookupRepository.findPlayers(),
    lookupRepository.findChampions(),
    lookupRepository.findItems(),
    lookupRepository.findSpells(),
    lookupRepository.findRunePages(),
    lookupRepository.findModes(),
  ]);
  return { players, champions, items, spells, runePages, modes };
}
