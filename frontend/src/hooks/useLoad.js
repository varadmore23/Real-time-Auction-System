import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Data for a page: { data, error, reload }. Refreshes itself while the tab is visible.
 * A failed refresh keeps the last good data on screen.
 */
export function useLoad(load, every = 15000) {
  const [state, setState] = useState({ data: null, error: null });
  const latest = useRef(load);
  latest.current = load;
  const alive = useRef(true);

  const reload = useCallback(async () => {
    try {
      const data = await latest.current();
      if (alive.current) setState({ data, error: null });
    } catch (error) {
      if (alive.current) setState((now) => ({ ...now, error }));
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    reload();
    const timer = every && setInterval(() => document.visibilityState === 'visible' && reload(), every);
    return () => {
      alive.current = false;
      clearInterval(timer);
    };
  }, [reload, every]);

  return { ...state, reload };
}
