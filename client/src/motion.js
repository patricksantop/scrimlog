import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

// SPEC 9.2: scroll effects are CSS scroll-driven animations where supported. Without them,
// these hooks add classes from an IntersectionObserver instead. Under
// prefers-reduced-motion: reduce, motion.css animates nothing; the nav still switches to its
// condensed state, instantly.

const canUseDom = typeof window !== 'undefined';

const supports = (rule) => canUseDom && window.CSS?.supports?.(rule) === true;

export const scrollTimelineSupported = supports('animation-timeline: scroll()');
export const viewTimelineSupported = supports('animation-timeline: view()');

// Called once at startup: lets motion.css know reveals need the JS fallback.
export function initMotion() {
  if (canUseDom && !viewTimelineSupported) {
    document.documentElement.classList.add('motion-fallback');
  }
}

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';

function subscribeReducedMotion(onChange) {
  const media = window.matchMedia(REDUCED_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

export function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_QUERY).matches,
    () => false,
  );
}

// True once the page has scrolled past the first 140px. Only needed when CSS is not doing
// the job: no scroll-driven animations, or reduced motion (which turns that animation off).
export function useNavCondensed() {
  const reduced = usePrefersReducedMotion();
  const enabled = reduced || !scrollTimelineSupported;
  const sentinelRef = useRef(null);
  const [condensed, setCondensed] = useState(false);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!enabled || !sentinel) {
      setCondensed(false);
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => setCondensed(!entry.isIntersecting));
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [enabled]);

  return { sentinelRef, condensed: enabled && condensed };
}

// Adds .is-visible to the element when it enters the viewport (fallback for .reveal and
// .bar). With scroll-driven animations available the class is unused and nothing observes.
export function useRevealRef() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || viewTimelineSupported) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: '0px 0px -10% 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return ref;
}
