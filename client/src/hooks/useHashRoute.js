import { useEffect, useState } from 'react';

// Addresses like /#/chat work on any static host without extra settings
const read = () => window.location.hash.replace(/^#\/?/, '') || 'live';

export function useHashRoute() {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const update = () => { setRoute(read()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return route;
}
