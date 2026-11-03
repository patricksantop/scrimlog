import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { apiGet } from './client.js';

// One query hook per API resource (SPEC 6).

const PAGE_SIZE = 20;

export const useLookups = () =>
  useQuery({
    queryKey: ['lookups'],
    queryFn: () => apiGet('/lookups'),
    staleTime: 5 * 60_000, // the server sends max-age=300 too
  });

// Filtered search, "Carregar mais" loads the next page (SPEC 6.1).
export const useMatchSearch = (filters, { enabled = true } = {}) =>
  useInfiniteQuery({
    queryKey: ['matches', filters],
    queryFn: ({ pageParam }) =>
      apiGet('/matches', { ...filters, page: pageParam, pageSize: PAGE_SIZE }),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.rows.length, 0);
      return loaded < last.total ? last.page + 1 : undefined;
    },
    placeholderData: keepPreviousData,
    enabled,
  });

export const useRecentMatches = (limit = 4) =>
  useQuery({
    queryKey: ['matches', 'recent', limit],
    queryFn: () => apiGet('/matches/recent', { limit }),
  });

export const useMatch = (id) =>
  useQuery({
    queryKey: ['match', id],
    queryFn: () => apiGet(`/matches/${encodeURIComponent(id)}`),
  });

export const usePlayers = (q) =>
  useQuery({
    queryKey: ['players', q],
    queryFn: () => apiGet('/players', { q }),
    placeholderData: keepPreviousData,
  });

export const usePlayer = (id) =>
  useQuery({
    queryKey: ['player', id],
    queryFn: () => apiGet(`/players/${encodeURIComponent(id)}`),
  });

export const useHighlights = () =>
  useQuery({ queryKey: ['highlights'], queryFn: () => apiGet('/stats/highlights') });
