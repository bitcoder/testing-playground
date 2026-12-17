import { useEffect } from 'react';

// Renders a site's own stylesheet only while the site is mounted, so the five
// different designs (which reuse class names like .card and .err) never clash.
export default function Site({ css, title, children }) {
  useEffect(() => { document.title = title; }, [title]);
  return (
    <>
      <style>{css}</style>
      {children}
    </>
  );
}
