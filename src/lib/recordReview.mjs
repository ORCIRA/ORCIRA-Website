import dataset from '../../public/dataset/current.json' with { type: 'json' };
import { parseJSON, semanticEqual } from '../vendor/tensor-core/json.mjs';
import { getEntries, MAX_BUNDLE_BYTES } from './investigationLab.mjs';

// Core checks the exact definition bytes. Only resolve links for those known definitions.
// A matching definition makes no claim about the supplied observations or policy approval.
export function currentSources(bundle, report, inventory = dataset) {
  if (report?.status !== 'pass' || bundle?.definitions?.length !== 1 || bundle.record?.definitionReferences?.length !== 1) return null;
  const [pin] = bundle.record.definitionReferences;
  const file = inventory.files.find(f => f.sha256 === pin.sha256 && f.publicPath.startsWith('/investigations/v1/') && f.publicPath.endsWith('.definition.json'));
  if (!file) return null;
  const def = parseJSON(bundle.definitions[0].content, { maxBytes: MAX_BUNDLE_BYTES });
  const { sources, layers } = def.metadata || {};
  if (!sources || !semanticEqual(sources, bundle.record.metadata?.sources ?? null) || !semanticEqual(layers, bundle.record.metadata?.layers ?? null)) return null;
  const pins = [sources.graph, sources.criteria, sources.profiles, sources.layerPack, ...layers.filter(l => l.path)].filter(Boolean);
  if (sources.graph.version !== inventory.graphVersion ||
      !pins.every(p => inventory.files.some(f => f.source === p.path && f.sha256 === p.sha256))) return null;
  const policies = getEntries(bundle).filter(e => e.type === 'PolicyReference');
  if (policies.length !== 1 || policies[0].policyIdentity !== sources.policy.id || policies[0].version !== sources.policy.version) return null;
  return { ...sources, layers, definitionPath: file.publicPath };
}

export function actionNotice(stage) {
  if (stage === 'completed') return 'Completion reported. Independent corroboration is unavailable in this check.';
  if (stage === 'planned') return 'Planned only. Execution remains unverified.';
  return 'Reported action status only. Confirm the outcome with independent evidence.';
}

export function reviewSummary(bundle) {
  const entries = getEntries(bundle);
  const questions = entries.filter(e => e.type === 'QuestionInstance');
  const assessed = new Set(entries.filter(e => e.type === 'Assessment').map(e => e.targetInstanceId));
  const omissions = Array.isArray(bundle?.record?.omissions) ? bundle.record.omissions : [];
  return {
    actions: entries.filter(e => e.type === 'ActionRecord'),
    unavailable: entries.filter(e => e.type === 'EvidenceReference' && e.availability === 'unavailable').length,
    unknown: entries.filter(e => e.type === 'Assessment' && e.outcome === 'unknown').length,
    unassessed: questions.filter(q => !assessed.has(q.id)),
    authorities: entries.filter(e => e.type === 'AuthorityAssertion'),
    omissions,
  };
}
