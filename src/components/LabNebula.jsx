import { useEffect, useRef, useState } from 'react';
import LabTrace from './LabTrace.jsx';
import { mountLandscape } from '../lib/graphLandscape.mjs';
import { layerName } from '../lib/graphLayers.mjs';
import { placeVisits } from '../lib/labProjection.mjs';

// The library's cloud preview uses the two direct extensions of Q4.
// During a walkthrough only the selected, assessed case edges are drawn.
function preview(layers, depth) {
  const points = layers.slice(0, depth + 1).map((l, i) => ({
    id: l.id,
    category: 'Cloud',
    layerId: l.layer,
    step: i + 1,
    source: { relationship: 'direct', references: [{ nodeId: l.id }] },
  }));
  const edges = points.slice(1).map((p) => ({ id: p.id, from: points[0], fromStep: 1, to: p }));
  return { points, edges, current: points.at(-1) };
}

function Overlay({ frame, model, path, selected, onSelect, depth }) {
  const { w, h, locations, layerY, top } = frame;
  const trace = path || preview(model.layers, depth);
  const pins = placeVisits(trace, model.domains, frame);
  const size = w < 400 ? 10.5 : 13;
  const showPath = path || depth > 0;
  const names = [];
  return (
    <>
      {showPath && <LabTrace {...{ trace, pins, w, h }} numbered={!!path} />}
      {[...layerY].map(([layer, y]) => (
        <span
          className="il-path-layer"
          data-layer={layer}
          key={layer}
          data-live={layer === trace.current.layerId}
          style={{ top: y }}
        >
          {layerName[layer]}
        </span>
      ))}
      {[...model.domains]
        .sort((a, b) => Number(b.name === path?.current.category) - Number(a.name === path?.current.category))
        .map((d) => {
          const p = locations.get(d.id);
          const half = d.name.length * 3.65 + 6;
          const x = Math.min(w - half, Math.max(half, p.x));
          const active = (path?.current.category ?? selected) === d.name;
          const Tag = onSelect ? 'button' : 'span';
          const y = [22, -22, 39, -39]
            .map((dy) => Math.max(top + 8, Math.min(h - 8, p.y + dy)))
            .find(
              (y) =>
                !names.some((n) => Math.abs(n.x - x) < half + n.half && Math.abs(n.y - y) < 19) &&
                (!showPath ||
                  ![...pins.values()].some(
                    (q) => Math.abs(q.x - x) < half + size && Math.abs(q.y - y) < size + 8,
                  )),
            );
          if (!y && !onSelect && !active) return null;
          const labelY = y ?? Math.min(h - 10, Math.max(top + 10, p.y + 22));
          names.push({ x, y: labelY, half });
          return (
            <Tag
              key={d.id}
              className="il-orbit-name"
              data-active={active}
              style={{ left: x, top: labelY }}
              {...(onSelect
                ? {
                    'aria-label': 'Explore ' + d.name + ' questions',
                    'aria-pressed': active,
                    onClick: () => onSelect(d),
                  }
                : {})}
            >
              {d.name}
            </Tag>
          );
        })}
    </>
  );
}

export default function LabNebula({ model, path, selected, onSelect, depth = 0, onFailure }) {
  const stage = useRef(null),
    scene = useRef(null);
  const [frame, project] = useState(null);
  const activeDomain = path?.current.category;
  const vendor = path ? path.points.some((p) => p.layerId === 'vendor') : depth >= 1;
  const business = path ? path.points.some((p) => p.layerId === 'company') : depth >= 2;
  useEffect(() => {
    try {
      const view = mountLandscape(stage.current, model, null, project);
      scene.current = view;
      return () => view.destroy();
    } catch {
      onFailure(true);
    }
  }, [model, onFailure]);
  useEffect(() => {
    const bands = [...(business ? ['company'] : []), ...(vendor ? ['vendor'] : [])];
    scene.current?.update({ bands, activeDomain, paused: true, zoom: 1 });
  }, [vendor, business, model, activeDomain]);
  return (
    <div className="il-nebula" ref={stage} data-orbit={!!frame}>
      <canvas aria-hidden="true" />
      {frame && <Overlay {...{ model, frame, path, selected, onSelect, depth }} />}
    </div>
  );
}
