import { describe, expect, it } from 'vitest';
import { api } from './helpers.js';

describe('GET /api/lookups', () => {
  it('returns every dropdown list in one call', async () => {
    const res = await api().get('/api/lookups').expect(200);
    const { players, champions, items, spells, runePages, modes } = res.body;

    expect(players).toHaveLength(50);
    expect(champions).toHaveLength(40);
    expect(items).toHaveLength(10);
    expect(spells).toHaveLength(10);
    expect(runePages).toHaveLength(10);
    expect(modes).toHaveLength(10);

    expect(players).toContainEqual({ id: 1, nickname: 'Faker' });
    expect(champions).toContainEqual({ id: 1, name: 'Ahri', class: 'Mago' });
    expect(items).toContainEqual({
      id: 1,
      name: 'Lamina Infinita',
      category: 'Ataque Fisico',
      cost: 3400,
    });
    expect(spells).toContainEqual({ id: 9, name: 'Smite' });
    expect(modes).toContainEqual({ id: 6, name: 'Clash', map: 'Fenda do Invocador' });
  });

  it('joins each rune page with its primary and secondary path', async () => {
    const res = await api().get('/api/lookups').expect(200);
    expect(res.body.runePages).toContainEqual({
      id: 9,
      name: 'Build Mid Poke',
      primaryPath: 'Feiticaria',
      secondaryPath: 'Inspiracao',
    });
    for (const page of res.body.runePages) {
      expect(page.primaryPath).toBeTruthy();
      expect(page.secondaryPath).toBeTruthy();
    }
  });

  it('is cacheable for 5 minutes', async () => {
    const res = await api().get('/api/lookups').expect(200);
    expect(res.headers['cache-control']).toBe('public, max-age=300');
  });
});
