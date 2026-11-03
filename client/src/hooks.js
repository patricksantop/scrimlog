import { useEffect, useState } from 'react';

const SLOW_AFTER_MS = 3000;

// True when `active` has stayed true for 3 s: the server is probably waking up (SPEC 8.3).
export function useSlow(active, delay = SLOW_AFTER_MS) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!active) return undefined;
    const timer = setTimeout(() => setSlow(true), delay);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [active, delay]);
  return active && slow;
}

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Scrimlog` : 'Scrimlog';
  }, [title]);
}
