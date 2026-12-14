import { readFileSync } from 'node:fs';
import { graph } from './current-dataset';
import { caseModel } from '../lib/caseInvestigations.mjs';
import catalog from '../../public/investigations/v1/catalog.json';

// Coordinates refer to the 400 × 320 overview. Grouping is visual, only
// the edges in the public dataset represent routes.
const positions: Record<string, number[]> = {
  Identity: [60, 53],
  Email: [200, 42],
  Network: [340, 53],
  Cloud: [200, 151],
  File: [60, 235],
  Host: [200, 259],
  Application: [340, 235],
};
const byId = new Map(graph.nodes.map((node) => [node.id, node]));
type Frame = {
  node: {
    question: {
      metadata: {
        layerId: string;
        layerVersion: string;
        source: { relationship: string; references: { nodeId: string }[] };
      };
    };
  };
};
const examples = catalog.scenarios.map(({ id, bundle }) => {
  const model = caseModel(JSON.parse(readFileSync('public/investigations/v1/' + bundle, 'utf8')));
  if (!model) throw Error('Missing Lab walkthrough ' + id);
  return { id, frames: model.frames as Frame[] };
});
const domains = Object.entries(positions).map(([name, [x, y]]) => {
  const nodes = graph.nodes.filter((n) => n.category === name);
  const entry = nodes.find((n) => graph.entryNodeIds.includes(n.id));
  if (!entry) throw Error('Missing domain entry ' + name);
  const uses = examples.flatMap(({ id, frames }) => {
    const step = frames.findIndex(({ node }) =>
      node.question.metadata.source.references.some((r) => r.nodeId === entry.id),
    );
    return step < 0 ? [] : [{ id, step, relation: frames[step].node.question.metadata.source.relationship }];
  });
  const routes = graph.edges.filter((e) => e.source === entry.id);
  const leads = routes.flatMap((e) => {
    const target = byId.get(e.target);
    return target && target.category !== name
      ? [{ answer: e.decision, id: e.target, name: target.category }]
      : [];
  });
  return {
    name,
    x,
    y,
    count: nodes.length,
    id: entry.id,
    text: entry.text,
    routes: routes.length,
    leads,
    uses,
  };
});
for (const domain of domains) {
  for (const lead of domain.leads) {
    if (lead.answer !== 'yes' || !domains.some((d) => d.id === lead.id))
      throw Error('Update Lab route preview for ' + lead.id);
  }
}
if (domains.reduce((total, d) => total + d.count, 0) !== graph.nodes.length)
  throw Error('Incomplete Lab graph');
const layers = examples
  .find((e) => e.id === 'cloud-review')!
  .frames.map(({ node }) => {
    const { source, layerId, layerVersion } = node.question.metadata;
    if (source.relationship !== 'direct')
      throw Error('Cloud review must reuse the published example questions');
    return { id: source.references[0].nodeId, layer: layerId, version: layerVersion };
  });
export const labGraph = {
  version: graph.version,
  count: graph.nodes.length,
  routes: graph.edges.length,
  domains,
  layers,
};
