import { caseOccurrenceView } from './caseInvestigations.mjs';

// Keep distinct visits, but update the same marker when an assessment is revised.
// Selected leads with no assessment yet belong on the detailed map only.
export function labPath(model, index) {
  const { trace } = caseOccurrenceView(model, index);
  const visits = new Map();
  const assessmentSteps = new Map();
  for (const [i, frame] of model.frames.slice(0, index + 1).entries()) {
    const id = frame.instance.id;
    const { category, layerId } = frame.node;
    const step = i + 1;
    const previous = visits.get(id);
    visits.set(id, {
      id,
      category,
      layerId,
      step,
      revisedFrom: previous?.step,
      source: frame.node.question.metadata.source,
    });
    assessmentSteps.set(frame.assessment.id, step);
  }
  const edges = trace.selectedEdges.flatMap((edge) => {
    const from = visits.get(edge.source),
      to = visits.get(edge.target);
    if (!from || !to) return [];
    return [{ id: edge.id, from, to, fromStep: assessmentSteps.get(edge.selectedAssessmentId) }];
  });
  return { points: [...visits.values()], edges, current: visits.get(trace.currentId) };
}
