function arc(a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const bend = Math.min(0.22, 48 / Math.max(1, Math.hypot(dx, dy)));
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

// Both views draw the same occurrence edges. Revisions update the existing
// pin without creating a new path or replaying the original decision.
export default function LabTrace({ trace, pins, w = 400, h = 320, basic = false, numbered = true }) {
  const incoming = !trace.current.revisedFrom && trace.edges.find((e) => e.to === trace.current);
  const size = basic ? 15 : w < 400 ? 10.5 : 13;
  return (
    <svg className="il-trace" viewBox={'0 0 ' + w + ' ' + h} aria-hidden="true">
      {trace.edges.map((e) => {
        const live = e === incoming;
        return (
          <path
            key={e.id}
            data-layer={e.to.layerId}
            data-lit={live}
            data-from={e.fromStep}
            data-to={e.to.step}
            d={arc(pins.get(e.from.id), pins.get(e.to.id))}
            pathLength="1"
          />
        );
      })}
      {!basic && incoming && (
        <circle
          r="3.5"
          className="il-spark"
          key={trace.current.step}
          style={{
            offsetPath: 'path("' + arc(pins.get(incoming.from.id), pins.get(incoming.to.id)) + '")',
          }}
        />
      )}
      {trace.points.map((p) => {
        const pos = pins.get(p.id),
          live = p === trace.current;
        return (
          <g
            key={p.id}
            transform={'translate(' + pos.x + ' ' + pos.y + ')'}
            data-point={p.step}
            data-live={live}
            data-layer={p.layerId}
            data-relation={p.source.relationship}
          >
            {live && <circle className="il-ripple" key={p.step} r={size + 4} />}
            <circle r={numbered ? size : 5} className="il-pin" />
            {numbered && (
              <text y=".34em" textAnchor="middle">
                {live ? p.step : (p.revisedFrom ?? p.step)}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
