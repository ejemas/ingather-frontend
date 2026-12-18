// Guest pages (RSVP, QR pass, live check-in) are often opened on slow mobile data. These helpers
// tell a connection problem apart from a real answer like "not found", try page loads again by
// themselves, and reload when the phone comes back online.
import { useEffect, useRef, useState } from 'react';

// True when nothing usable came back: no answer at all, a timeout, or the hosting gateway saying
// the server is busy or still starting up. A real answer from Ingather (404, 400, 429…) is not one.
export const isConnectionProblem = (error) => {
  if (!error) return false;
  if (error.isConnectionError) return true;
  const status = error.response?.status;
  return status === 502 || status === 503 || status === 504;
};

export const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// Runs load() and, only on a connection problem, tries again after each delay (2.5 s, then 6 s:
// about 40 s in all with the 15 s request timeout). Use it for reads only, never to send a form.
export const loadWithRetry = async (load, { delays = [2500, 6000], shouldStop, onRetry } = {}) => {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await load();
    } catch (error) {
      if (!isConnectionProblem(error) || attempt >= delays.length || (shouldStop && shouldStop())) throw error;
      if (onRetry) onRetry(attempt + 1);
      await wait(delays[attempt]);
      if (shouldStop && shouldStop()) throw error;
    }
  }
};

// Calls onBack once when the phone reconnects, while `active` is true.
export const useBackOnline = (active, onBack) => {
  const latest = useRef(onBack);
  latest.current = onBack;
  useEffect(() => {
    if (!active || typeof window === 'undefined') return undefined;
    const handle = () => latest.current();
    window.addEventListener('online', handle);
    return () => window.removeEventListener('online', handle);
  }, [active]);
};

// Whether the phone says it is offline right now, kept up to date.
export const useOnlineStatus = () => {
  const [online, setOnline] = useState(() => !isOffline());
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => {
      window.removeEventListener('online', up);
      window.removeEventListener('offline', down);
    };
  }, []);
  return online;
};
