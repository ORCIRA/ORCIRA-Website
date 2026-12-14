import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { layoutGraph } from '../src/lib/graphLandscape.mjs';

test('the 3D graph places every published question and preserves parallel answer routes', async () => {
  const data = await readFile(new URL('../public/graphs/working/tensor.core.graph.json', import.meta.url));
  const { nodes: questions, edges: routes, entryNodeIds } = JSON.parse(data);
  const domains = [...new Set(questions.map((q) => q.category))].map((name) => {
    const group = questions.filter((q) => q.category === name);
    return { name, count: group.length, id: group.find((q) => entryNodeIds.includes(q.id)).id };
  });
  const { points, paths, tour } = layoutGraph({ questions, domains, routes });
  assert.equal(new Set(tour.map((i) => paths[i].a.category)).size, domains.length);
  tour.forEach((i, leg) => assert.equal(paths[i].b, paths[tour[(leg + 1) % tour.length]].a));
  assert.equal(points.size, questions.length);
  const reordered = layoutGraph({ questions: [...questions].reverse(), domains, routes }).points;
  for (const domain of domains) {
    const hub = points.get(domain.id);
    const cluster = [...points.values()].filter((p) => p.category === domain.name);
    assert.ok(cluster.some((p) => p.z > hub.z) && cluster.some((p) => p.z < hub.z), domain.name);
    for (const p of cluster) assert.deepEqual(reordered.get(p.id), p);
  }
  assert.equal(new Set([...points.values()].map((p) => [p.x, p.y, p.z].join(','))).size, questions.length);
  assert.equal([...points.values()].filter((p) => p.hub).length, domains.length);
  for (const p of points.values()) assert.ok([p.x, p.y, p.z].every(Number.isFinite));
  assert.deepEqual(
    paths.map(({ a, b, decision }) => [a.id, b.id, decision]),
    routes.map(({ source, target, decision }) => [source, target, decision]),
  );
});
