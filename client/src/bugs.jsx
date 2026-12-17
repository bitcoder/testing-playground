import { createContext, useContext, useState } from 'react';

const KEY = 'playground.bugs';

export function readBugs() {
  try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; }
}
function writeBugs(on) {
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage blocked */ }
}

// Old links like /shop#fixed and /shop#bugs still work: apply once, then clean the URL.
export function applyHashOverride() {
  const h = location.hash;
  if (h !== '#fixed' && h !== '#bugs') return;
  writeBugs(h === '#bugs');
  history.replaceState(null, '', location.pathname + location.search);
}

const Ctx = createContext({ bugs: true, setBugs() {} });
export const useBugs = () => useContext(Ctx);

export function BugProvider({ children }) {
  const [bugs, setBugsState] = useState(readBugs);
  // Site pages reload on toggle (like the original) so all their state starts clean.
  const setBugs = (on, { reload = false } = {}) => {
    writeBugs(on);
    if (reload) location.reload();
    else setBugsState(on);
  };
  return <Ctx.Provider value={{ bugs, setBugs }}>{children}</Ctx.Provider>;
}
