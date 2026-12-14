import LabTrace from './LabTrace.jsx';
import { LabScene } from './LabDisplay.jsx';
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

export default function LabPath({ model, index, graph }) {
  const path = labPath(model, index);
  const { points, edges, current } = path;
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
      <LabScene graph={graph} path={path}>
        <div className="il-network">
          <div className="il-stars" />
          <LabTrace trace={path} pins={positions} basic />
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
      </LabScene>
      <figcaption>
        <div aria-live="polite">
          <strong data-layer={current.layerId}>
            {current.category} · {layerName[current.layerId]}
          </strong>
          <span>{detail}</span>
        </div>
        <GraphLocator graph={graph} node={node} path={path} />
      </figcaption>
    </figure>
  );
}
