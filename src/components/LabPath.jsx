import { labPath } from '../lib/labPath.mjs';
import { GraphLocator, layerName } from './LabGraph.jsx';

// Steps sit over their domain, not on arbitrary public question IDs. Local
// additions in the cloud example have their own explicit extension anchors.
const offsets = [
  [0, 0],
  [-40, 0],
  [40, 0],
  [-20, -33],
  [20, -33],
];
function layout(graph, points) {
  const counts = new Map();
  const positions = new Map();
  for (const point of points) {
    const domain = graph.domains.find((d) => d.name === point.category);
    const extension = graph.layers.find(
      (l) =>
        l.layer !== 'public' &&
        point.source.relationship === 'direct' &&
        point.source.references.some((r) => r.nodeId === l.id),
    );
    const count = counts.get(domain.name) || 0;
    const [dx, dy] = offsets[count] ?? [0, 0];
    if (!extension) counts.set(domain.name, count + 1);
    positions.set(
      point.id,
      extension
        ? { x: extension.layer === 'vendor' ? 56 : 344, y: 151 }
        : { x: domain.x + dx, y: domain.y + dy + (domain.y < 60 ? 10 : 0) },
    );
  }
  return positions;
}

function curve(a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  // A curve keeps the direction visible when parallel branches cross a cluster.
  const bend = Math.hypot(dx, dy) > 220 ? 0.32 : 0.14;
  return (
    'M' +
    a.x +
    ' ' +
    a.y +
    ' Q' +
    ((a.x + b.x) / 2 + dy * bend) +
    ' ' +
    ((a.y + b.y) / 2 - dx * bend) +
    ' ' +
    b.x +
    ' ' +
    b.y
  );
}

export default function LabPath({ model, index, graph }) {
  const { points, edges, current } = labPath(model, index);
  const positions = layout(graph, points);
  const incoming = edges.find((e) => e.to === current);
  const detail = current.revisedFrom
    ? 'Revises step ' + current.revisedFrom
    : incoming
      ? 'From step ' + incoming.fromStep
      : 'Starting point';
  const node = model.frames[index].node;
  return (
    <figure className="il-path" aria-label="Recorded case path" data-current-layer={current.layerId}>
      <div className="il-network">
        <div className="il-stars" />
        <svg className="il-trace" viewBox="0 0 400 320" aria-hidden="true">
          {edges.map((edge) => {
            const live = edge.to === current && !current.revisedFrom;
            return (
              <path
                key={edge.id}
                d={curve(positions.get(edge.from.id), positions.get(edge.to.id))}
                pathLength="1"
                data-layer={edge.to.layerId}
                data-lit={live}
                data-from={edge.fromStep}
                data-to={edge.to.step}
              />
            );
          })}
          {points.map((p) => {
            const at = positions.get(p.id);
            return (
              <g
                key={p.id}
                transform={'translate(' + at.x + ' ' + at.y + ')'}
                data-layer={p.layerId}
                data-point={p.step}
                data-live={p === current}
              >
                {p === current && <circle key={p.step} className="il-ripple" r="21" />}
                <circle className="il-pin" r={p === current ? 16 : 14} />
                <text y="6" textAnchor="middle">
                  {p === current ? p.step : (p.revisedFrom ?? p.step)}
                </text>
              </g>
            );
          })}
        </svg>
        {graph.domains.map((d) => (
          <span
            key={d.id}
            className="il-path-name"
            data-active={d.name === current.category}
            style={{ left: d.x / 4 + '%', top: (d.y + 46) / 3.2 + '%' }}
          >
            {d.name}
          </span>
        ))}
        {['vendor', 'company'].map(
          (layer) =>
            points.some((p) => p.layerId === layer) && (
              <span
                className="il-path-layer"
                key={layer}
                data-layer={layer}
                data-live={current.layerId === layer}
              >
                {layerName[layer]}
              </span>
            ),
        )}
      </div>
      <figcaption>
        <div aria-live="polite">
          <strong data-layer={current.layerId}>
            {current.category} · {layerName[current.layerId]}
          </strong>
          <span>{detail}</span>
        </div>
        <GraphLocator graph={graph} node={node} />
      </figcaption>
    </figure>
  );
}
