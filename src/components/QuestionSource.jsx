import { currentSources } from '../lib/recordReview.mjs';

export default function QuestionSource({ bundle, report, question }) {
  const sources = currentSources(bundle, report);
  if (!sources) return <p className="case-owner">Source versions could not be matched to the current public dataset. Refer to the supplied definition.</p>;
  const { source, layerId } = question.metadata;
  const label = { direct: 'Reused directly', related: source.references.length === 1 ? 'Related public question' : 'Related public questions', local: 'Defined in this case' }[source.relationship];
  const layer = sources.layers.find(l => l.id === layerId);
  return <div className="case-source">
    <strong>{label}</strong>
    {source.references.map(ref => {
      const href = ref.profileId ? '/graphs/profiles/' + ref.profileId + '/?node=' + ref.nodeId
        : ref.layerId ? '/extensions/' : '/questions/' + sources.graph.version + '/' + ref.nodeId + '/';
      return <span key={ref.nodeId}> · <a href={href}>{ref.profileId ? ref.profileId + ':' + ref.nodeId + ' v' + ref.profileVersion : ref.nodeId}</a></span>;
    })}
    <details>
      <summary>Source and scope · graph {sources.graph.version}</summary>
      <p>{source.scope}</p>
      {source.relationship === 'related' && source.references.map(ref => <p key={ref.nodeId}><strong>{ref.nodeId}</strong> {ref.predicate}</p>)}
      {layerId === 'company' && <p>Policy {sources.policy.id} · v{sources.policy.version}</p>}
      <p>Case definition v{bundle.record.definitionReferences[0].version} · <a href={sources.definitionPath}>Exact definition</a></p>
      <p>Graph SHA256 <code>{sources.graph.sha256}</code></p>
      {layerId !== 'public' && <p>{layer.sourceId} · v{layer.version} · SHA256 <code>{layer.sha256}</code></p>}
      <a href="/dataset/current.json">Compare source digests</a>
    </details>
  </div>;
}
