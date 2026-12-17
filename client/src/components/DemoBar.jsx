import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useBugs } from '../bugs.jsx';

// The strip shown at the top of every practice site, with the planted-bugs switch.
export default function DemoBar({ note }) {
  const { bugs, setBugs } = useBugs();
  const [err, setErr] = useState('');
  useEffect(() => {
    const on = (e) => setErr(e.detail);
    window.addEventListener('api-error', on);
    return () => window.removeEventListener('api-error', on);
  }, []);
  return (
    <>
      <div className="demo">
        <Link to="/">← All practice sites</Link>
        <span>{note}</span>
        <button className="bug" id="bugbtn" type="button" aria-pressed={bugs} onClick={() => setBugs(!bugs, { reload: true })}>
          Planted bugs: {bugs ? 'on' : 'off'}
        </button>
      </div>
      {err && (
        <div role="alert" style={{ background: '#b42318', color: '#fff', padding: '8px max(5vw,16px)', fontSize: 14 }}>
          API problem: {err}. Is the server running and MongoDB reachable?
        </div>
      )}
    </>
  );
}
