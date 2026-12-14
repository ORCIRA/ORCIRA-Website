import { graph } from '../../data/current-dataset';

// Geometry only. Basic mode and private records don't need this resource.
export function GET() {
  return Response.json({
    version: graph.version,
    questions: graph.nodes.map(({ id, category }) => ({ id, category })),
    routes: graph.edges.map(({ source, target }) => ({ source, target })),
  });
}
