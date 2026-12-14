// Preserve the first position of each occurrence. Distinct visits to the
// same domain fan out, while a revised answer stays on the original pin.
export function placeVisits(path, domains, frame) {
  const { locations, layerY, top, w, h } = frame;
  const centers = new Map(domains.map((d) => [d.name, locations.get(d.id)]));
  const placed = new Map();
  const spacing = w < 400 ? 25 : 32;
  for (const visit of path.points) {
    const { source, category, layerId } = visit;
    const direct =
      source.relationship === 'direct' && layerId === 'public' && locations.get(source.references[0].nodeId);
    const anchor = direct || centers.get(category);
    const layer = layerY.get(layerId);
    const extension = source.relationship === 'direct' && layer !== undefined;
    const x = extension ? w * (layerId === 'vendor' ? 0.42 : 0.68) : anchor.x;
    const y = layer ?? anchor.y;
    const left = layer === undefined ? spacing / 2 : Math.min(93, w * 0.32);
    const low = layer === undefined ? top + spacing / 2 : layer;
    const high = layer === undefined ? h - spacing / 2 : layer;
    let point;
    for (let j = 0; j <= 48; j++) {
      const angle = (j * Math.PI) / 4;
      const radius = Math.ceil(j / 8) * spacing;
      point = {
        x: Math.max(left, Math.min(w - spacing / 2, x + radius * Math.cos(angle))),
        y: Math.max(low, Math.min(high, y + radius * Math.sin(angle))),
      };
      if ([...placed.values()].every((q) => Math.hypot(point.x - q.x, point.y - q.y) >= spacing - 1)) break;
    }
    placed.set(visit.id, point);
  }
  return placed;
}
