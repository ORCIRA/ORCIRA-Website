import { layerName, layerCopy } from '../lib/graphLayers.mjs';
import { useEffect, useRef, useState } from 'react';
import { mountLandscape } from '../lib/graphLandscape.mjs';

const icons = {
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6',
  close: 'M6 6l12 12M6 18 18 6',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4v16l13-8z',
  in: 'M5 12h14M12 5v14',
  out: 'M5 12h14',
  expand: 'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  shrink: 'M10 4v6H4m16 0h-6V4m0 16v-6h6M4 14h6v6',
  reset: 'M5 9a8 8 0 1 1 0 6M4 4v6h6',
};
function Control({ icon, label, onClick, children, disabled }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <svg
        width="19"
        height="19"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={icons[icon]} />
      </svg>
      {children}
    </button>
  );
}

function Finder({ questions, dialog, select, close }) {
  const [query, setQuery] = useState('');
  const term = query.trim().toLowerCase();
  const results = questions.filter((q) =>
    [q.id, q.category, q.text].some((s) => s.toLowerCase().includes(term)),
  );
  return (
    <dialog ref={dialog} aria-label="Find a question" onClose={close}>
      <div className="land-search">
        <input
          autoFocus
          type="search"
          aria-label="Question ID, domain or text"
          placeholder="Question ID, domain or text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results.length) select(results[0].id);
          }}
        />
        <Control icon="close" label="Close search" onClick={() => dialog.current.close()} />
      </div>
      <p role="status">
        {results.length} {results.length === 1 ? 'question' : 'questions'}
      </p>
      <div className="land-results" key={term}>
        {results.map((q) => (
          <button key={q.id} onClick={() => select(q.id)}>
            <span>
              {q.id} · {q.category}
            </span>
            {q.text}
          </button>
        ))}
      </div>
    </dialog>
  );
}

export default function GraphLandscape({ model }) {
  const { questions, domains, routes, layers, version } = model;
  const stage = useRef(null),
    scene = useRef(null),
    dialog = useRef(null);
  const [expanded, expand] = useState(false);
  const [paused, pause] = useState(true);
  const [selected, choose] = useState(null);
  const [example, showExample] = useState(false);
  const [step, setStep] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [searching, search] = useState(false);
  useEffect(() => {
    if (searching) dialog.current.showModal();
  }, [searching]);
  const question = questions.find((q) => q.id === selected);
  const outgoing = routes.filter((r) => r.source === selected);

  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => pause(reduced.matches || !!navigator.connection?.saveData);
    sync();
    reduced.addEventListener('change', sync);
    const view = mountLandscape(stage.current, model, choose);
    scene.current = view;
    return () => {
      reduced.removeEventListener('change', sync);
      view.destroy();
    };
  }, [model]);
  useEffect(() => {
    scene.current.update({ selected, example, step, paused: paused || searching, zoom });
  }, [selected, example, step, paused, zoom, searching]);
  useEffect(() => {
    const escape = (e) => {
      if (e.key !== 'Escape' || dialog.current?.open) return;
      if (selected) choose(null);
      else expand(false);
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [selected]);
  useEffect(() => {
    if (!expanded) return;
    const outer = [...document.querySelectorAll('.site-header,footer,.skip-link')].filter((el) => !el.inert);
    outer.forEach((el) => (el.inert = true));
    return () => outer.forEach((el) => (el.inert = false));
  }, [expanded]);

  function reset(layersMode) {
    scene.current.reset();
    setZoom(1);
    choose(null);
    showExample(layersMode);
    setStep(0);
  }
  return (
    <section className="land" data-expanded={expanded} aria-label="Full graph">
      <div className="land-heading">
        <div>
          <h1>Investigation graph</h1>
          <p>
            {questions.length} questions <i>·</i> {routes.length.toLocaleString('en-US')} routes <i>·</i> v
            {version}
          </p>
        </div>
        <div className="land-tools">
          <Control icon="search" label="Find a question" onClick={() => search(true)}>
            <span>Find a question</span>
          </Control>
          <Control
            icon={paused ? 'play' : 'pause'}
            label={paused ? 'Play motion' : 'Pause motion'}
            onClick={() => pause(!paused)}
          />
          <Control
            icon={expanded ? 'shrink' : 'expand'}
            label={expanded ? 'Exit full view' : 'Expand graph'}
            onClick={() => expand(!expanded)}
          />
        </div>
      </div>
      <div className="land-stage" ref={stage} role="group" aria-label="Graph controls">
        <canvas aria-hidden="true" />
        <canvas aria-hidden="true" />
        {domains.map((d) => (
          <button
            key={d.id}
            className="land-label"
            data-node={d.id}
            hidden={example}
            aria-label={d.name + ', ' + d.count + ' questions, open ' + d.id}
            aria-pressed={selected === d.id}
            onClick={() => choose(d.id)}
          >
            {d.name} <span>{d.count}</span>
          </button>
        ))}
        {layers.map((l, i) => (
          <button
            key={l.layer}
            className="land-label"
            data-layer={i}
            hidden={!example}
            aria-pressed={step === i}
            onClick={() => setStep(i)}
          >
            {layerName[l.layer]} <span>{l.id}</span>
          </button>
        ))}
      </div>
      <div className="land-dock">
        {example ? (
          <div className="land-inspect" aria-live="polite">
            <span>
              Cloud example · {layerName[layers[step].layer]} · {layers[step].id} · v{layers[step].version}
            </span>
            <p>{layerCopy[layers[step].layer][0]}</p>
            <a href={'/investigation-lab/?case=cloud-review&step=' + step}>See this check in the Lab ↗</a>
            <Control icon="close" label="Close example" onClick={() => reset(false)} />
          </div>
        ) : question ? (
          <div className="land-inspect" aria-live="polite" key={question.id}>
            <div className="land-question">
              <span>{question.category} · {question.id}</span>
              <a href={'/graphs/?view=focus&node=' + question.id}>Evidence ↗</a>
            </div>
            <p>{question.text}</p>
            <div className="land-routes" role="group" aria-label="Follow an answer route">
              {outgoing.map((r, i) => (
                <button key={i} onClick={() => choose(r.target)}>
                  {r.decision} → {r.target}
                </button>
              ))}
            </div>
            <Control icon="close" label="Clear selection" onClick={() => choose(null)} />
          </div>
        ) : (
          <p className="land-hint">
            <span>
              Lights trace possible routes <i>·</i>{' '}
            </span>
            {zoom > 1 ? 'Drag to pan' : 'Drag to rotate'} <i>·</i> Select a domain or a point
          </p>
        )}
        <div className="land-bar">
          <div className="land-modes">
            <button onClick={() => reset(false)} aria-pressed={!example}>
              Full graph
            </button>
            <button onClick={() => reset(true)} aria-pressed={example}>
              Cloud layers
            </button>
          </div>
          <div className="land-camera">
            <Control icon="out" label="Zoom out" onClick={() => setZoom(zoom / 1.5)} disabled={zoom <= 1} />
            <Control icon="reset" label="Reset view" onClick={() => reset(example)} />
            <Control icon="in" label="Zoom in" onClick={() => setZoom(zoom * 1.5)} disabled={zoom >= 5} />
          </div>
          <a href="/graphs/">Atlas ↗</a>
        </div>
      </div>
      {searching && (
        <Finder
          questions={questions}
          dialog={dialog}
          close={() => search(false)}
          select={(id) => {
            dialog.current.close();
            reset(false);
            choose(id);
          }}
        />
      )}
    </section>
  );
}
