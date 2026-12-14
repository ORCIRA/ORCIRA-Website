import catalog from '../../public/investigations/v1/catalog.json' with { type: 'json' };

export const MAX_BUNDLE_BYTES = 2 * 1024 * 1024;
export const CASES = Object.freeze([
  ...catalog.scenarios.map((s) => ({
    id: s.id,
    title: s.title,
    description: s.description,
    path: `/investigations/v1/${s.bundle}`,
    walkthrough: true,
    frames: s.frames,
  })),
  {
    id: 'case-a',
    title: 'An agent’s outbound transfer',
    description: 'An unknown payload, a precautionary pause, and a revised assessment after new evidence.',
    path: '/core/0.1.0-draft.1/examples/case-a.bundle.json',
  },
  {
    id: 'case-b',
    title: 'An ambiguous identity incident',
    description: 'A human–agent handoff, competing explanations, and a correction with retained uncertainty.',
    path: '/core/0.1.0-draft.1/examples/case-b.bundle.json',
  },
]);

export const labels = {
  'soc-signin': ['Suspicious sign-in', 'Identity', 'user'],
  'workload-cloud-egress': ['Cloud data access', 'Cloud', 'cloud'],
  'attachment-host-tool': ['Email attachment', 'Email', 'mail'],
  'parallel-followup': ['Parallel leads', 'Cross-domain', 'branch'],
  'cloud-review': ['Cloud change review', 'Cloud', 'change'],
};
