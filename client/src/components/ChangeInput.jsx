import { useEffect, useRef } from 'react';

// Fires on the browser's native `change` event (on blur, Enter or spinner click),
// not on every keystroke, which is what React's onChange does.
export default function ChangeInput({ onCommit, ...props }) {
  const ref = useRef();
  const cb = useRef(onCommit);
  cb.current = onCommit;
  useEffect(() => {
    const el = ref.current;
    const h = (e) => cb.current(e.target.value);
    el.addEventListener('change', h);
    return () => el.removeEventListener('change', h);
  }, []);
  return <input ref={ref} {...props} />;
}
