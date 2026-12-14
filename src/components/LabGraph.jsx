import { useRef, useState } from 'react';
import { LabScene, DisplayChoice } from './LabDisplay.jsx';
import { labels } from '../lib/labCatalog.mjs';
import LabIcon from './LabIcon.jsx';
import { layerName, layerCopy } from '../lib/graphLayers.mjs';

export { layerName };
function Network({ graph, selected, onSelect, depth = 0, path }) {
  const group = graph.domains.find((d) => d.name === selected);
  const coordinates = (d) => ({ '--x': d.x / 4 + '%', '--y': d.y / 3.2 + '%' });
  return (
    <LabScene {...{ graph, selected, onSelect, depth, path }}>
      <div
        className="il-network"
        style={group ? coordinates(group) : {}}
        data-highlight={Boolean(group)}
        aria-hidden={!onSelect || undefined}
      >
        <div className="il-stars" />
        {depth > 0 && (
          <div className="il-extensions" aria-hidden="true">
            {graph.layers.slice(1, depth + 1).map((item) => (
              <span key={item.id}>
                {layerName[item.layer]}
                <small>{item.id}</small>
              </span>
            ))}
          </div>
        )}
        {onSelect &&
          graph.domains.map((d) => (
            <button
              key={d.id}
              style={coordinates(d)}
              aria-label={'Explore ' + d.name + ' questions'}
              aria-pressed={d === group}
              onClick={() => onSelect(d)}
            >
              <span>
                {d.name}
                {depth > 0 && d === group ? ' · ' + d.id : ''}
              </span>
            </button>
          ))}
      </div>
    </LabScene>
  );
}

function Stats({ graph }) {
  return (
    <p className="il-stats">
      {graph.count} questions · {graph.routes.toLocaleString('en-US')} routes · {graph.domains.length} domains
    </p>
  );
}

function useGraphDialog() {
  const dialog = useRef(null);
  const [open, setOpen] = useState(false);
  return {
    dialog,
    open,
    show: () => {
      setOpen(true);
      dialog.current.showModal();
    },
    close: () => setOpen(false),
  };
}

function GraphSheet({ graph, sheet, initial, children, depth = 0, path }) {
  const { dialog, open, close } = sheet;
  const [focus, setFocus] = useState(null);
  const group = focus || initial;
  function select(d) {
    setFocus(d);
    dialog.current.scrollTop = 0;
  }
  return (
    <dialog
      ref={dialog}
      className="il-dialog il-graph-sheet"
      aria-label="Shared investigation graph"
      onClose={() => {
        setFocus(null);
        close();
      }}
    >
      <div className="il-row">
        <h2>One shared graph</h2>
        <button className="il-icon" aria-label="Close graph" onClick={() => dialog.current.close()}>
          <LabIcon name="close" />
        </button>
      </div>
      <Stats graph={graph} />
      {open && (
        <Network
          graph={graph}
          selected={group?.name}
          onSelect={select}
          depth={focus ? 0 : depth}
          path={focus ? null : path}
        />
      )}
      <div className="il-row il-version">
        <span>Graph v{graph.version}</span>
        <a href="/graphs/full/">Explore graph ↗</a>
      </div>
      <div aria-live="polite" className="il-context">
        {!focus && children}
        {group && (
          <>
            <h3>
              {group.name} · {group.count} questions
            </h3>
            <p>
              <a href={'/questions/' + graph.version + '/' + group.id + '/'}>{group.id}</a> {group.text}
            </p>
            <p>
              {group.routes} possible routes from {group.id}. A “yes” can open a separate question in another
              domain.
            </p>
            <div className="il-leads">
              {group.leads.map((lead) => (
                <button key={lead.id} onClick={() => select(graph.domains.find((d) => d.id === lead.id))}>
                  {lead.name} · {lead.id} <LabIcon name="right" size={17} />
                </button>
              ))}
            </div>
            <h3>Cases that reference {group.id}</h3>
            {group.uses.map((use) => (
              <a className="il-row il-use" key={use.id} href={'?case=' + use.id + '&step=' + use.step}>
                <span>
                  {labels[use.id][0]} <small>· Step {use.step + 1}</small>
                </span>
                <span>
                  {use.relation === 'direct' ? 'Direct' : 'Related'} <LabIcon name="more" size={16} />
                </span>
              </a>
            ))}
            <a className="il-use" href={'/graphs/?view=focus&node=' + group.id}>
              See all routes from {group.id} ↗
            </a>
          </>
        )}
      </div>
    </dialog>
  );
}

export function GraphIntro({ graph }) {
  const [step, setStep] = useState(0);
  const [domain, setDomain] = useState(null);
  const sheet = useGraphDialog();
  const current = graph.layers[step];
  const overview = useRef(null);
  function changeLayer(i) {
    setStep(i);
    const bounds = overview.current.getBoundingClientRect();
    // On a short phone the user may have scrolled past the part that changes.
    const center = bounds.top + bounds.height * 0.47;
    if (center < 112 && window.innerHeight >= 540) window.scrollBy(0, center - 125);
  }
  const [title, description] = layerCopy[current.layer];
  return (
    <section className="il-intro" aria-label="Shared graph and layers">
      <div>
        <p className="il-claim">Build playbooks on one versioned graph.</p>
        <Stats graph={graph} />
        <div className="il-row il-graph-tools">
          <p className="il-hint">Choose a domain to explore.</p>
          <DisplayChoice />
        </div>
        <div ref={overview}>
          <Network
            graph={graph}
            depth={step}
            selected="Cloud"
            onSelect={(d) => {
              setDomain(d);
              sheet.show();
            }}
          />
        </div>
        <div className="il-row il-version">
          <span>Graph v{graph.version}</span>
          <a href="/graphs/full/">Explore graph ↗</a>
        </div>
      </div>
      <div className="il-layers">
        <h2>One cloud change, three layers</h2>
        <p>Reuse the investigation across teams. Add checks for your tools and policies.</p>
        <div className="il-modes" role="group" aria-label="Cloud change layers">
          {graph.layers.map(({ layer }, i) => (
            <button key={layer} aria-pressed={i === step} onClick={() => changeLayer(i)}>
              {layerName[layer]}
            </button>
          ))}
        </div>
        <div className="il-layer-detail" aria-live="polite">
          <div className="il-stack">
            <span>{current.id}</span> · {layerName[current.layer]} v{current.version}
          </div>
          <h3>{title}</h3>
          <p>{description}</p>
          <a href={'?case=cloud-review&step=' + step}>
            See this step in the case <LabIcon name="right" size={18} />
          </a>
        </div>
      </div>
      <GraphSheet {...{ graph, sheet }} initial={domain} depth={domain?.name === 'Cloud' ? step : 0} />
    </section>
  );
}

export function GraphLocator({ graph, node, path }) {
  const sheet = useGraphDialog();
  const { source, layerVersion } = node.question.metadata;
  const ids = source.references.map((r) => r.nodeId);
  const depth = graph.layers.findIndex(
    (l) => ids.includes(l.id) && source.relationship === 'direct' && l.layer === node.layerId,
  );
  const initial = graph.domains.find((d) => ids.includes(d.id) || (depth > 0 && d.id === graph.layers[0].id));
  const relation =
    source.relationship === 'local'
      ? 'Case only'
      : (source.relationship === 'direct' ? 'Uses ' : 'Related to ') + ids.join(', ');
  return (
    <>
      <button className="il-locator" aria-haspopup="dialog" onClick={sheet.show}>
        <span>{relation}</span>
        <b>
          View graph <LabIcon name="more" size={14} />
        </b>
      </button>
      <GraphSheet {...{ graph, sheet, initial, depth, path }}>
        <h3>
          {layerName[node.layerId]} layer · v{layerVersion}
        </h3>
        <p>
          {relation}.{' '}
          {depth > 0
            ? layerCopy[node.layerId][1] + ' This check builds on ' + initial.id + '.'
            : source.scope}
        </p>
        {!initial && (
          <p>
            This step adds context to the case. Choose a domain above to explore the shared questions
            underneath.
          </p>
        )}
      </GraphSheet>
    </>
  );
}
