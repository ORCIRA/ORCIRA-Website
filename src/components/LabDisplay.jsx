import { createContext, useContext, useEffect, useState } from 'react';

const Display = createContext(null);
const key = 'orcira.lab.display';

export function LabDisplay({ children }) {
  const [mode, setMode] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let saved;
    try {
      saved = localStorage.getItem(key);
    } catch {
      /* Private browsing may disable storage. */
    }
    const lite = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
    setMode(saved === '3D' || saved === 'Basic' ? saved : lite ? 'Basic' : '3D');
  }, []);
  function select(value) {
    setMode(value);
    setFailed(false);
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Retain the choice for this session. */
    }
  }
  return (
    <Display.Provider value={{ mode: failed ? 'Basic' : mode, select, failed, setFailed }}>
      {children}
    </Display.Provider>
  );
}

export function DisplayChoice() {
  const { mode, select, failed } = useContext(Display);
  return (
    <div className="il-display" role="group" aria-label="Graph view">
      {['3D', 'Basic'].map((value) => (
        <button key={value} aria-pressed={mode === value} onClick={() => select(value)}>
          {value}
        </button>
      ))}
      {failed && (
        <span role="status" className="il-sr">
          3D unavailable. Showing the basic graph.
        </span>
      )}
    </div>
  );
}

let loaded;
export function LabScene({ graph, children, ...props }) {
  const { mode, setFailed } = useContext(Display);
  const [scene, setScene] = useState(null);
  useEffect(() => {
    if (mode !== '3D') return;
    let active = true;
    loaded ??= Promise.all([
      import('./LabNebula.jsx'),
      fetch('/investigation-lab/network.json', { credentials: 'omit' }).then((r) => r.json()),
    ]);
    loaded
      .then(([module, mesh]) => {
        if (!active) return;
        if (
          mesh.version !== graph.version ||
          mesh.questions.length !== graph.count ||
          mesh.routes.length !== graph.routes
        )
          throw Error('Graph version mismatch');
        setScene({
          Component: module.default,
          model: { ...mesh, domains: graph.domains, layers: graph.layers },
        });
      })
      .catch(() => {
        loaded = null;
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [mode, graph, setFailed]);
  if (mode !== '3D' || !scene) return children;
  return <scene.Component model={scene.model} {...props} onFailure={setFailed} />;
}
