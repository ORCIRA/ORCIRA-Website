import { asText } from '../lib/investigationLab.mjs';
import { actionNotice, currentSources, reviewSummary } from '../lib/recordReview.mjs';

export default function RecordReview({ bundle, report, onInspect }) {
  const sources = currentSources(bundle, report);
  const { actions, unknown, unavailable, unassessed, omissions, authorities } = reviewSummary(bundle);
  const inspect = (entry, label) => typeof entry.id === 'string'
    ? <button className="il-reference" type="button" onClick={() => onInspect(entry.id)}>{label}</button> : label;
  return <div className="il-review">
    <p>{sources ? <>Definition matches the <a href={sources.definitionPath}>current dataset</a> · graph {sources.graph.version} · policy {sources.policy.id} v{sources.policy.version}</>
      : 'No verified match to a current case definition and its source declarations.'}</p>
    {actions.slice(0, 3).map((entry, i) => <p key={i}><strong>{actionNotice(entry.stage)}</strong> {inspect(entry, 'Inspect action ' + (i + 1))}</p>)}
    {actions.length > 3 && <p>See Actions for all {actions.length} reported actions.</p>}
    <details>
      <summary>Review gaps · {unknown} unknown assessments · {unassessed.length} unassessed questions · {omissions.length} declared omissions</summary>
      <p>Counts include earlier assessments. {unavailable} evidence references report unavailable material. Confirm the evidence, any approval and actual outcome independently.</p>
      <p>{authorities.length ? 'The record contains authority claims. Receiver verification has not been performed here.' : 'No authority assertion is supplied.'} Earlier snapshots have not been compared.</p>
      {unassessed.slice(0, 10).map((entry, i) => <p key={i}>{inspect(entry, 'Unassessed question ' + (i + 1))} · {asText(entry.questionId)}</p>)}
      {omissions.slice(0, 10).map((entry, i) => <p key={i}><strong>Declared omission · {asText(entry?.expectedType)}</strong> {asText(entry?.reason)} {asText(entry?.effect)}</p>)}
      {(omissions.length > 10 || unassessed.length > 10) && <p>Showing the first ten of each kind. Inspect the complete record for the remainder.</p>}
      <p>Compare with the applicable procedure to identify required steps that were never recorded. An unselected route alone does not establish a missing step.</p>
    </details>
  </div>;
}
