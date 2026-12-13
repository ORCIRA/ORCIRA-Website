import catalog from '../../public/investigations/v1/catalog.json';
import profiles from '../../public/graphs/working/event-profiles/catalog.json';
import { discoveryResources, questionContext } from '../lib/investigationDiscovery.mjs';
import { graph, criteria, questions, questionPath } from './current-dataset';

export const resources = discoveryResources(catalog, profiles, criteria.domains);
export const questionsForSearch = questions.map(node => {
  const card = criteria.nodes[node.id as keyof typeof criteria.nodes];
  const context = questionContext(node, card, graph.entryNodeIds.includes(node.id));
  return {
    id: node.id, predicate: node.text, archetype: node.archetype, ...context, title: context.label, category: 'Base question · ' + context.stage,
    url: questionPath(node.id), domain: node.category,
    text: [context.label, node.text, node.archetype, context.focus, context.stage].join(' '),
  };
});
