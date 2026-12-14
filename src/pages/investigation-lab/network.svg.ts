import { graph } from '../../data/current-dataset';
import { labGraph } from '../../data/lab-graph';

// A static alpha mask keeps both the overview and the step locator inexpensive.
// Every dot is a question. Edges with common endpoints can overlap at this scale.
export function GET() {
  const points = new Map<string, { x: number; y: number; domain: string }>();
  const dots = ['', '', ''];
  let hubs = '';
  for (const group of labGraph.domains) {
    const nodes = graph.nodes.filter((n) => n.category === group.name);
    nodes.forEach(({ id }, i) => {
      const angle = i * 2.39996;
      const radius = 47 * Math.sqrt(i / nodes.length) * (0.92 + 0.11 * Math.sin(i * 42));
      const x = Math.round(group.x + Math.cos(angle) * radius);
      const y = Math.round(group.y + Math.sin(angle) * radius * 0.88);
      points.set(id, { x, y, domain: group.name });
      if (i) dots[i % 3] += 'M' + x + ' ' + y + 'h.01';
      else
        hubs +=
          '<circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="27" fill="url(#light)"/><circle cx="' +
          x +
          '" cy="' +
          y +
          '" r="3" fill="white"/>';
    });
  }
  let local = '',
    cross = '';
  for (const [i, route] of graph.edges.entries()) {
    const a = points.get(route.source)!,
      b = points.get(route.target)!;
    const start = 'M' + a.x + ' ' + a.y,
      end = b.x + ' ' + b.y;
    if (a.domain === b.domain) local += start + 'L' + end;
    else {
      const bend = 0.28 * Math.sin(i * 73);
      const x = Math.round((a.x + b.x) / 2 + (b.y - a.y) * bend);
      const y = Math.round((a.y + b.y) / 2 + (a.x - b.x) * bend);
      cross += start + 'Q' + x + ' ' + y + ' ' + end;
    }
  }
  return new Response(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320">
    <defs><radialGradient id="light"><stop stop-color="white"/><stop offset=".28" stop-color="white" stop-opacity=".33"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient></defs>
    <g fill="none" stroke="white" stroke-linecap="round">
      <path stroke-width=".65" opacity=".2" d="${cross}"/>
      <path stroke-width=".55" opacity=".24" d="${local}"/>
      ${dots.map((d, i) => `<path stroke-width="${1.55 + i * 0.65}" opacity="${0.68 + i * 0.16}" d="${d}"/>`).join('')}
    </g>${hubs}</svg>`,
    { headers: { 'Content-Type': 'image/svg+xml' } },
  );
}
