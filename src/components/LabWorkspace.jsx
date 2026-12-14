import RecordReview from './RecordReview.jsx';
import { actionNotice } from '../lib/recordReview.mjs';
import { subjectLabel, timeLabel, typeLabel, valueLabel, dateTimeLabel, statusLabel } from '../lib/displayLabels.mjs';
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { parseBundle, validateBundle } from '../vendor/tensor-core/index.mjs';
import {
  MAX_BUNDLE_BYTES,
  SECTIONS,
  asText,
  attributionLabel,
  entryTitle,
  getDefinitionQuestions,
  getEntries,
  groupEntries,
  indexEntries,
  questionKey,
  serializeForLab,
  summarizeValidation,
  validateImportSize,
  downloadName,
  decodeBundleBytes,
  filterEntries,
} from '../lib/investigationLab.mjs';

import { Badge } from './WorkspaceUI.jsx';
import LabIcon from './LabIcon.jsx';
import LabSteps from './LabSteps.jsx';
import { caseModel } from '../lib/caseInvestigations.mjs';
import dataset from '../../public/dataset/current.json';
import { datasetArtifact } from '../lib/datasetArtifact.mjs';

const PAGE_SIZE = 15;
const CaseInvestigation = lazy(() => import('./CaseInvestigation.jsx'));
const InvestigationGraph = lazy(() => import('./InvestigationGraph.jsx'));
const recordSections = SECTIONS.filter((s) => !['walkthrough', 'map', 'checks'].includes(s.id));
const isRecord = (section) => recordSections.some((s) => s.id === section);

function Status({ value, children }) {
  return <Badge value={value}>{children || statusLabel(asText(value))}</Badge>;
}

function JsonDetails({ value, label = 'Inspect complete JSON' }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <details className="il-json" onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary>{label}</summary>
      {expanded && <pre>{JSON.stringify(value, null, 2)}</pre>}
    </details>
  );
}

function Field({ label, value }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div>
      <dt>{label}</dt>
      <dd>{valueLabel(value)}</dd>
    </div>
  );
}

function EntryReference({ id, entriesById, questions, onInspect, label }) {
  if (!id) return null;
  const entry = typeof id === 'string' ? entriesById.get(id) : undefined;
  return entry ? (
    <button type="button" className="il-reference" onClick={() => onInspect(id)}>
      {label || entryTitle(entry, { questions, entriesById })}
    </button>
  ) : (
    <span className="il-missing-reference">
      {label ? `${label}: ` : ''}Referenced entry{' '}
      <small>({entriesById.has(id) ? 'ambiguous identity' : 'not included'})</small>
    </span>
  );
}

function ReferenceList({ ids, ...props }) {
  return Array.isArray(ids) && ids.length > 0 ? (
    <ul className="il-reference-list">
      {ids.map((id, index) => (
        <li key={index}>
          <EntryReference id={id} {...props} />
        </li>
      ))}
    </ul>
  ) : null;
}

function EntryCard({ entry, questions, entriesById, onInspect }) {
  const refs = { entriesById, questions, onInspect };
  const question =
    entry.type === 'QuestionInstance' ? questions.get(questionKey(entry.definitionRef, entry.questionId)) : null;
  return (
    <article className="tensor-panel il-entry">
      <div className="il-entry-top">
        <span className="il-eyebrow">{typeLabel(entry.type)}</span>
        <Status value={entry.outcome || entry.stage || entry.availability || entry.status}>
          {entry.type === 'ActionRecord' && 'Reported · '}
          {statusLabel(asText(entry.outcome || entry.stage || entry.availability || entry.status || 'recorded'))}
        </Status>
      </div>
      <h3>{question?.prompt ? asText(question.prompt) : entryTitle(entry, { questions, entriesById })}</h3>
      <p className="il-attribution">
        {attributionLabel(entry, entriesById)}
        <span aria-hidden="true"> · </span>
        <time>{dateTimeLabel(entry.recordedAt || 'Recorded time unspecified')}</time>
      </p>
      {entry.type === 'QuestionInstance' && (
        <>
          {!question && (
            <p className="il-caption">
              The pinned question is unavailable or ambiguous. Details are in the validation report and complete
              instance JSON.
            </p>
          )}
          <dl className="il-fields">
            <Field label="Subject" value={subjectLabel(entry)} />
            <Field label="Time context" value={timeLabel(entry.timeContext)} />
            <Field label="Definition version" value={entry.definitionRef?.version} />
            <Field label="Domain" value={question?.metadata?.domain} />
            <Field label="Graph layer" value={question?.metadata?.layerId} />
            <Field label="Layer version" value={question?.metadata?.layerVersion} />
            <Field label="Origin" value={entry.origin?.rationale || entry.origin?.kind} />
          </dl>
          {question && (
            <details className="il-criteria">
              <summary>Question criteria and parameter bindings</summary>
              <p>{asText(question.proposition)}</p>
              <dl className="il-fields">
                <Field label="Yes" value={question.assessmentCriteria?.yes} />
                <Field label="No" value={question.assessmentCriteria?.no} />
                <Field label="Unknown" value={question.assessmentCriteria?.unknown} />
                <Field label="Applicability" value={question.applicabilityCriteria} />
                <Field label="Bindings" value={entry.parameterBindings} />
              </dl>
            </details>
          )}
        </>
      )}
      {entry.type === 'EvidenceReference' && (
        <dl className="il-fields">
          <Field label="Source" value={entry.source} />
          <Field label="Access limitation" value={entry.locatorAbsentReason} />
          <Field label="Restrictions" value={entry.accessRestrictions} />
          <Field label="Locator (not opened)" value={entry.locator} />
          <Field label="Integrity" value={entry.integrity} />
        </dl>
      )}
      {entry.type === 'Observation' && (
        <>
          <dl className="il-fields">
            <Field label="Method" value={entry.method} />
            <Field label="Event time" value={entry.eventTime} />
          </dl>
          <p className="il-field-label">Evidence references</p>
          <ReferenceList ids={entry.evidenceRefIds} {...refs} />
        </>
      )}
      {entry.type === 'Assessment' && (
        <>
          <p>{asText(entry.rationale)}</p>
          <dl className="il-fields">
            <Field label="Applicability" value={entry.applicability} />
            <Field label="Method" value={entry.method} />
          </dl>
          <p className="il-field-label">Question instance</p>
          <EntryReference id={entry.targetInstanceId} {...refs} />
          {Array.isArray(entry.inputs) && entry.inputs.length > 0 && (
            <>
              <p className="il-field-label">Inputs and their roles</p>
              <ul className="il-reference-list">
                {entry.inputs.map((input, i) => (
                  <li key={i}>
                    <span className="il-input-role">{asText(input?.role)}</span>
                    <EntryReference id={input?.entryId} {...refs} />
                  </li>
                ))}
              </ul>
            </>
          )}
          {Array.isArray(entry.unknownReasons) && (
            <div className="il-unknown-reasons">
              {entry.unknownReasons.map((reason, i) => (
                <p key={i}>
                  <strong>{asText(reason?.code)}</strong> — {asText(reason?.explanation)}
                </p>
              ))}
            </div>
          )}
        </>
      )}
      {entry.type === 'Decision' && (
        <>
          <dl className="il-fields">
            <Field label="Disposition" value={entry.disposition} />
            <Field label="Policy status" value={entry.policyStatus?.status} />
            <Field label="Authority status" value={entry.authorityStatus?.status} />
          </dl>
          <p>{asText(entry.rationale)}</p>
          {entry.targetInstanceId && (
            <>
              <p className="il-field-label">Question instance</p>
              <EntryReference id={entry.targetInstanceId} {...refs} />
            </>
          )}
          {entry.selectedAssessmentId && (
            <>
              <p className="il-field-label">Selected assessment</p>
              <EntryReference id={entry.selectedAssessmentId} {...refs} />
            </>
          )}
          <ReferenceList ids={entry.selectedInputIds} {...refs} />
          {Array.isArray(entry.selections) && (
            <>
              <p className="il-field-label">Explicit transition selections</p>
              <ul className="il-reference-list">
                {entry.selections.map((selection, i) => (
                  <li key={i}>
                    <span>Continue to </span>
                    <EntryReference id={selection?.targetInstanceId} {...refs} />
                  </li>
                ))}
              </ul>
            </>
          )}
          {Array.isArray(entry.reviewedEntryIds) && (
            <>
              <p className="il-field-label">Reviews these historical entries</p>
              <ReferenceList ids={entry.reviewedEntryIds} {...refs} />
            </>
          )}
          <ReferenceList ids={entry.policyStatus?.policyRefIds} {...refs} />
          <ReferenceList ids={entry.authorityStatus?.authorityRefIds} {...refs} />
        </>
      )}
      {entry.type === 'ActionRecord' && (
        <>
          <p>
            <strong>{actionNotice(entry.stage)}</strong>
          </p>
          <dl className="il-fields">
            <Field label="Operation subject" value={entry.operationSubject} />
            <Field label="Event time" value={entry.eventTime} />
            <Field label="Reported result" value={entry.result} />
          </dl>
          {entry.decisionId && (
            <>
              <p className="il-field-label">Related decision</p>
              <EntryReference id={entry.decisionId} {...refs} />
            </>
          )}
          <p className="il-caption">
            Action stages are attributed reports. Execution and authorization are managed by the surrounding system.
          </p>
        </>
      )}
      {entry.type === 'Actor' && (
        <dl className="il-fields">
          <Field label="Actor kind" value={entry.kind} />
          <Field label="Asserted identity status" value={entry.identityStatus} />
        </dl>
      )}
      {entry.type === 'PolicyReference' && (
        <dl className="il-fields">
          <Field label="Version" value={entry.version} />
          <Field label="Effective time" value={entry.effectiveTime} />
          <Field label="Applicable scope" value={entry.applicableScope} />
          <Field label="Conditions" value={entry.conditions} />
          <Field label="Access limitation" value={entry.locatorAbsentReason} />
        </dl>
      )}
      {entry.type === 'AuthorityAssertion' && (
        <>
          <dl className="il-fields">
            <Field label="Scope" value={entry.scope} />
            <Field label="Claimed validity" value={entry.validityStatus} />
            <Field label="Receiver verification" value={entry.receiverLocalVerification} />
          </dl>
          <p className="il-field-label">Claimed issuer and grantee</p>
          <ReferenceList ids={[entry.issuerId, entry.granteeId].filter(Boolean)} {...refs} />
          <p className="il-field-label">Asserted basis</p>
          <ReferenceList ids={entry.basisReferences} {...refs} />
          <p className="il-caption">This is a recorded authority claim; local permission checks remain separate.</p>
        </>
      )}
      {entry.type === 'Hypothesis' && <EntryReference id={entry.relatedInstanceId} {...refs} />}
      {entry.supersedes && (
        <div className="il-revision">
          <p className="il-field-label">Supersedes a retained entry</p>
          <EntryReference id={entry.supersedes.entryId} {...refs} />
          <p>{asText(entry.supersedes.reason)}</p>
        </div>
      )}
      <details className="il-entry-id">
        <summary>Exact identifiers</summary>
        <p>
          Entry ID <code>{asText(entry.id)}</code>
        </p>
        {entry.questionId && (
          <p>
            Question ID <code>{asText(entry.questionId)}</code>
          </p>
        )}
      </details>
      <JsonDetails value={entry} />
    </article>
  );
}

function ValidationReport({ bundle, report, onInspect, onDownload }) {
  const [checkPage, setCheckPage] = useState(0);
  useEffect(() => setCheckPage(0), [report]);
  const summary = summarizeValidation(report);
  const checks = Array.isArray(report?.checks) ? report.checks : [];
  const ordered = [...checks].sort(
    (a, b) =>
      (({ fail: 0, indeterminate: 1, notRun: 2, pass: 3 })[a.status] ?? 4) -
      ({ fail: 0, indeterminate: 1, notRun: 2, pass: 3 }[b.status] ?? 4),
  );
  return (
    <section className="tensor-panel il-validation" aria-labelledby="il-validation-title">
      <div className="il-validation-heading">
        <div>
          <p className="il-eyebrow">Local validation</p>
          <h2 id="il-validation-title">{summary.title}</h2>
        </div>
        <Status value={report.status}>Record · {report.status}</Status>
      </div>
      <p>{summary.description}</p>
      <p className="il-check-counts">
        {summary.counts.pass} passed · {summary.counts.fail} failed · {summary.counts.indeterminate} indeterminate
        {summary.counts.notRun ? ` · ${summary.counts.notRun} not run` : ''}
      </p>
      <RecordReview report={report} bundle={bundle} onInspect={onInspect} />
      <details className="il-checks" open={report.status !== 'pass'}>
        <summary>Inspect {checks.length} check results</summary>
        <p className="il-caption">
          Failures and indeterminate checks appear first.{' '}
          {checks.length > 50
            ? `Showing ${checkPage * 50 + 1}–${Math.min((checkPage + 1) * 50, checks.length)} of ${checks.length}.`
            : ''}
        </p>
        <ol>
          {ordered.slice(checkPage * 50, (checkPage + 1) * 50).map((check, index) => (
            <li key={`${check.id}-${index}`}>
              <div>
                <Status value={check.status}>{asText(check.status)}</Status>
                <strong>{asText(check.id)}</strong>
                {check.requirement && <span className="il-requirement">{asText(check.requirement)}</span>}
              </div>
              <p>{asText(check.message)}</p>
              {check.path && <code>{asText(check.path)}</code>}
            </li>
          ))}
        </ol>
        {checks.length > 50 && (
          <div className="il-pagination">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={checkPage === 0}
              onClick={() => setCheckPage((value) => value - 1)}
            >
              Previous checks
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={(checkPage + 1) * 50 >= checks.length}
              onClick={() => setCheckPage((value) => value + 1)}
            >
              Next checks
            </button>
          </div>
        )}
      </details>
      <details className="il-checks">
        <summary>Validation scope and complete report</summary>
        <p className="il-caption">{asText(report.scope?.claims)}</p>
        <JsonDetails value={report.scope} label="Claims and exclusions" />
        <JsonDetails value={report} label="Machine-readable report" />
      </details>
      <button type="button" className="il-text-button" onClick={onDownload}>
        Download validation report ↓
      </button>
    </section>
  );
}

export async function readBundle(source, input) {
  let text;
  if (source.caseId) {
    if (!input.ok) throw new Error('Case unavailable. Try again or download the example below.');
    if (Number(input.headers.get('content-length')) > MAX_BUNDLE_BYTES) throw new Error('Example exceeds 2 MiB.');
    text = decodeBundleBytes(
      await datasetArtifact(
        input,
        dataset.files.find((f) => f.publicPath === source.path),
      ),
    );
  } else if (typeof input === 'string') {
    text = input;
  } else {
    if (input.size > MAX_BUNDLE_BYTES) throw new Error('This file exceeds the 2 MiB import limit.');
    text = decodeBundleBytes(await input.arrayBuffer());
  }
  validateImportSize(text);
  const bundle = parseBundle(text, { maxBytes: MAX_BUNDLE_BYTES });
  const [report, questions] = await Promise.all([
    validateBundle(bundle, { maxBytes: MAX_BUNDLE_BYTES }),
    getDefinitionQuestions(bundle),
  ]);
  let model = null;
  if (report.status === 'pass') {
    try {
      model = caseModel(bundle);
    } catch {
      /* Optional presentation metadata cannot prevent record inspection. */
    }
  }
  return { source, bundle, questions, model, initialReport: report, datasetId: source.caseId ? dataset.id : undefined };
}

function readView(source, model, entriesById, status) {
  const fallback = status !== 'pass' ? 'checks' : model && source.caseId ? 'walkthrough' : 'overview';
  const params = new URLSearchParams(location.search);
  const matches = source.caseId && source.caseId === params.get('case');
  const saved = matches && history.state?.tensorLabView?.caseId === source.caseId ? history.state.tensorLabView : {};
  const id = matches && params.get('entry');
  const section = matches && params.get('section');
  const valid = isRecord(section) || section === 'checks' || (model && ['walkthrough', 'map'].includes(section));
  const step = Number(matches && params.get('step'));
  const selectedEntryId = id && entriesById.get(id) ? id : '';
  return {
    section: selectedEntryId ? 'all' : valid ? section : fallback,
    selectedEntryId,
    caseStep: model && Number.isInteger(step) ? Math.max(0, Math.min(step, model.frames.length - 1)) : 0,
    query: typeof saved.query === 'string' ? saved.query : '',
    page: Number.isInteger(saved.page) && saved.page >= 0 ? saved.page : 0,
    scrollY: saved.scrollY,
  };
}

export default function LabWorkspace({ graph, source, bundle, initialReport, model, questions, onChoose, active }) {
  const entries = useMemo(() => getEntries(bundle), [bundle]);
  const entriesById = useMemo(() => indexEntries(entries), [entries]);
  const groups = useMemo(() => groupEntries(entries), [entries]);
  const [report, setReport] = useState(initialReport);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [initial] = useState(() => readView(source, model, entriesById, report.status));
  const [section, setSection] = useState(initial.section);
  const [query, setQuery] = useState(initial.query);
  const [selectedEntryId, setSelectedEntryId] = useState(initial.selectedEntryId);
  const [page, setPage] = useState(initial.page);
  const [caseStep, setCaseStep] = useState(initial.caseStep);
  const contentRef = useRef(null);
  const [inspectionTrail, setInspectionTrail] = useState([]);
  const [expandedFold, setExpandedFold] = useState(null);
  const currentView = useRef(null);
  currentView.current = { section, query, selectedEntryId, page, caseStep };
  function applyView(view, scroll = true) {
    setExpandedFold(view.fold ?? null);
    setNotice('');
    setSection(view.section);
    setQuery(view.query || '');
    setSelectedEntryId(view.selectedEntryId || '');
    setPage(view.page || 0);
    setCaseStep(view.caseStep || 0);
    if (scroll)
      requestAnimationFrame(() => {
        contentRef.current?.focus({ preventScroll: true });
        if (Number.isFinite(view.scrollY)) window.scrollTo({ top: view.scrollY, behavior: 'instant' });
        else window.scrollTo({ top: 0, behavior: 'instant' });
      });
  }
  function publicLocation(view, kind = 'pushState') {
    if (source?.kind !== 'synthetic') return;
    const url = new URL(location.href);
    url.searchParams.set('case', source.caseId);
    url.searchParams.set('section', view.section);
    url.searchParams.set('step', String(view.caseStep || 0));
    if (view.selectedEntryId) url.searchParams.set('entry', view.selectedEntryId);
    else url.searchParams.delete('entry');
    history[kind]({ tensorLabView: { ...view, caseId: source.caseId } }, '', url);
  }
  function navigateView(view, remember = false) {
    const fold = [...(contentRef.current?.querySelectorAll('.il-fold[open]') || [])].map(
      (element) => element.dataset.fold,
    );
    const before = { ...currentView.current, scrollY: window.scrollY, fold };
    if (remember) setInspectionTrail((previous) => [...previous, before]);
    publicLocation(before, 'replaceState');
    publicLocation(view);
    applyView(view);
  }

  const visible = useMemo(() => {
    const scoped = section === 'history' || section === 'all' ? entries : groups[section] || [];
    return filterEntries(scoped, query, selectedEntryId);
  }, [entries, groups, section, query, selectedEntryId]);

  function download(text, name) {
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const href = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = href;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    setNotice(`Download prepared: ${name}`);
  }

  function showSection(next) {
    setInspectionTrail([]);
    navigateView({ section: next, query: '', selectedEntryId: '', page: 0, caseStep });
  }
  function inspectEntry(id) {
    if (!entriesById.get(id) || id === selectedEntryId) return;
    navigateView({ section: 'all', query: '', selectedEntryId: id, page: 0, caseStep }, true);
  }
  function returnToInspection() {
    const previous = inspectionTrail.at(-1);
    if (!previous) return;
    setInspectionTrail((trail) => trail.slice(0, -1));
    publicLocation(previous, 'replaceState');
    applyView(previous);
  }
  function changeCaseStep(step) {
    setExpandedFold(null);
    setCaseStep(step);
    publicLocation({ ...currentView.current, caseStep: step }, 'replaceState');
  }

  useEffect(() => {
    if (!active) return;
    contentRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
    publicLocation(currentView.current, 'replaceState');
    function restore() {
      if (!source.caseId || new URLSearchParams(location.search).get('case') !== source.caseId) return;
      setInspectionTrail([]);
      applyView(readView(source, model, entriesById, initialReport.status));
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [active, source, model, entriesById, initialReport]);

  const guided = model && report.status === 'pass';
  const summary = useMemo(() => summarizeValidation(report), [report]);
  if (!active) return null;
  const inRecord = isRecord(section);
  const count = (id) => (id === 'all' || id === 'history' ? entries.length : (groups[id]?.length ?? 0));
  async function recheck() {
    setBusy(true);
    setNotice('');
    try {
      const result = await validateBundle(bundle, { maxBytes: MAX_BUNDLE_BYTES });
      setReport(result);
      setNotice(summarizeValidation(result).title);
    } catch {
      setNotice('Could not repeat the checks. The last report is still shown.');
    } finally {
      setBusy(false);
    }
  }
  function exportRecord() {
    try {
      download(serializeForLab(bundle), downloadName(bundle));
    } catch {
      setNotice('This record could not be exported.');
    }
  }

  return (
    <>
      <div className="il-workspace-bar">
        <button className="il-back" onClick={onChoose}>
          <LabIcon name="left" size={17} /> Cases
        </button>
        <h2 title={source.title}>{source.label}</h2>
        <button className="il-icon" aria-label="Download bundle ↓" title="Download bundle" onClick={exportRecord}>
          <LabIcon name="download" size={23} />
        </button>
        {!source.caseId && <p className="il-eyebrow">Imported record · assertions unverified</p>}
      </div>
      <nav className="il-modes" aria-label="Lab views">
        {guided && (
          <button
            aria-label="Case walkthrough"
            aria-current={section === 'walkthrough' ? 'page' : undefined}
            onClick={() => showSection('walkthrough')}
          >
            Walkthrough
          </button>
        )}
        {guided && (
          <button aria-current={section === 'map' ? 'page' : undefined} onClick={() => showSection('map')}>
            Map
          </button>
        )}
        <button aria-current={inRecord ? 'page' : undefined} onClick={() => showSection('overview')}>
          Record
        </button>
        <button aria-current={section === 'checks' ? 'page' : undefined} onClick={() => showSection('checks')}>
          Checks
          {report.status !== 'pass' && <span className="il-alert"> !</span>}
          {section !== 'checks' && (
            <span id="il-validation-title" className="il-sr">
              {summary.title}
            </span>
          )}
        </button>
      </nav>
      <div className="il-live" role="status">
        {notice}
      </div>
      <div className="il-workbench">
        <section
          className="il-content"
          ref={contentRef}
          tabIndex={-1}
          aria-label={SECTIONS.find((item) => item.id === section)?.label}
        >
          {inspectionTrail.length > 0 && (
            <nav className="il-inspection-trail" aria-label="Inspection trail">
              <button className="btn btn-secondary" onClick={returnToInspection}>
                ← Back to{' '}
                {inspectionTrail.at(-1).selectedEntryId
                  ? 'previous entry'
                  : SECTIONS.find((s) => s.id === inspectionTrail.at(-1).section)?.label}
              </button>
              <span>
                {inspectionTrail.length} linked {inspectionTrail.length === 1 ? 'entry' : 'entries'} followed
              </span>
            </nav>
          )}
          <Suspense fallback={<p role="status">Preparing the map…</p>}>
            {section === 'walkthrough' && guided && (
              <LabSteps
                {...{ graph, model, bundle, report, source, expandedFold, questions }}
                index={caseStep}
                onStep={changeCaseStep}
                onInspect={inspectEntry}
                onFinish={() => showSection('checks')}
              />
            )}
            {section === 'map' && guided && source.caseId && (
              <div className="il-row il-version">
                <span>Case map · {model.graph.nodes.length} questions</span>
                <a href="/graphs/full/">Shared graph · {graph.count} ↗</a>
              </div>
            )}
            {section === 'map' && guided && (
              <CaseInvestigation
                bundle={bundle}
                initialStep={caseStep}
                onStep={changeCaseStep}
                publicCaseId={source.caseId}
                checkedReport={report}
                labMode
                onInspect={inspectEntry}
              />
            )}
            {section === 'checks' && (
              <div className="il-report">
                <ValidationReport
                  bundle={bundle}
                  report={report}
                  onInspect={inspectEntry}
                  onDownload={() => download(JSON.stringify(report, null, 2), downloadName(bundle, 'validation'))}
                />
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={recheck}>
                  {busy ? 'Checking…' : 'Run checks again'}
                </button>
                <p className="il-export-note">
                  A download preserves the record, definition strings and metadata. JSON formatting may change.
                  Reopening it here checks this tool. Independent exchange requires a second implementation.
                </p>
              </div>
            )}
            {inRecord && (
              <div
                className={'il-record' + (section === 'graph' ? ' il-replay' : '')}
                data-inspecting={Boolean(selectedEntryId)}
              >
                <nav className="il-sections" aria-label="Investigation sections">
                  {recordSections.map(({ id, label }) => (
                    <button
                      type="button"
                      key={id}
                      aria-current={id === section ? 'page' : undefined}
                      onClick={() => showSection(id)}
                    >
                      {label}
                      {!['overview', 'graph'].includes(id) && <span className="il-count">{count(id)}</span>}
                    </button>
                  ))}
                </nav>
                <select
                  className="il-picker"
                  aria-label="Record section"
                  value={section}
                  onChange={(event) => showSection(event.target.value)}
                >
                  {recordSections.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                      {!['overview', 'graph'].includes(id) && ' · ' + count(id)}
                    </option>
                  ))}
                </select>
                <div key={section} className="il-record-body">
                  {section === 'graph' ? (
                    <InvestigationGraph bundle={bundle} questions={questions} onInspect={inspectEntry} />
                  ) : section === 'overview' ? (
                    <>
                      <div className="il-content-heading">
                        <p className="il-eyebrow">Investigation context</p>
                        <h2>Scope and handoff</h2>
                      </div>
                      <div className="il-overview-metrics">
                        <div>
                          <strong>{entries.length}</strong>
                          <span>inspectable entries</span>
                        </div>
                        <div>
                          <strong>{groups.QuestionInstance?.length || 0}</strong>
                          <span>question instances</span>
                        </div>
                        <div>
                          <strong>{groups.Actor?.length || 0}</strong>
                          <span>actor entries</span>
                        </div>
                      </div>
                      <article className="tensor-panel il-overview-card">
                        <h3>Record boundary</h3>
                        <dl className="il-fields">
                          <Field label="Purpose" value={bundle.record?.scope?.purpose} />
                          <Field
                            label="Subjects"
                            value={[...new Set((groups.QuestionInstance || []).map(subjectLabel))]}
                          />
                          <Field label="Exchange scope" value={bundle.record?.completeness?.exchangeScope} />
                          <Field label="Completeness meaning" value={bundle.record?.completeness?.meaning} />
                          <Field label="Recorded at" value={bundle.record?.recordedAt} />
                          <Field label="Producer" value={bundle.record?.producer} />
                        </dl>
                        <JsonDetails
                          value={{
                            investigationId: bundle.record?.investigationId,
                            snapshotId: bundle.record?.snapshotId,
                            scope: bundle.record?.scope,
                          }}
                          label="Exact identities and complete scope"
                        />
                      </article>
                      <article className="tensor-panel il-overview-card">
                        <h3>Exact definition artifacts</h3>
                        <p>
                          Each attached definition retains its original content string. The validator checks the
                          record’s digest references against those bytes.
                        </p>
                        {Array.isArray(bundle.definitions) &&
                          bundle.definitions.map((definition, index) => (
                            <details className="il-definition" key={index}>
                              <summary>{asText(definition?.path)}</summary>
                              <pre>{asText(definition?.content)}</pre>
                            </details>
                          ))}
                      </article>
                      <article className="tensor-panel il-overview-card">
                        <h3>Limits and outstanding review</h3>
                        <p>
                          Missing source evidence can remain explicit in a complete Core exchange. A structurally valid
                          record can still contain unknown assessments or unresolved decisions.
                        </p>
                        <dl className="il-fields">
                          <Field label="Omissions" value={bundle.record?.omissions} />
                          <Field label="Transformation losses" value={bundle.record?.losses} />
                        </dl>
                        {report?.unresolvedReviews && (
                          <JsonDetails value={report.unresolvedReviews} label="Recorded review dependencies" />
                        )}
                      </article>
                      <JsonDetails value={bundle} label="Inspect complete bundle, including opaque metadata" />
                    </>
                  ) : (
                    <>
                      {selectedEntryId ? (
                        <button className="il-all" onClick={() => showSection('all')}>
                          View all {entries.length} entries
                        </button>
                      ) : (
                        <>
                          <div className="il-content-heading">
                            <p className="il-eyebrow">
                              {section === 'history' ? 'Preserved record order' : 'Inspectable assertions'}
                            </p>
                            <h2>{SECTIONS.find((item) => item.id === section)?.label}</h2>
                          </div>
                          {section === 'history' && (
                            <p className="il-caption">
                              Shown in file order. Timestamps describe recorded time and do not establish causality.
                              Supersession links retain the earlier entry.
                            </p>
                          )}
                          <label className="il-search-label" htmlFor="il-entry-search">
                            Find text or an entry ID
                          </label>
                          <input
                            id="il-entry-search"
                            className="il-search"
                            type="search"
                            value={query}
                            onChange={(event) => {
                              setQuery(event.target.value);
                              setSelectedEntryId('');
                              setPage(0);
                            }}
                          />
                          <p className="il-results">
                            {visible.length} {visible.length === 1 ? 'entry' : 'entries'}
                            {query ? ' matching the search' : ''}
                          </p>
                        </>
                      )}
                      {visible.length === 0 && <p className="il-empty">No matching entries in this section.</p>}
                      {section === 'history' ? (
                        <ol className="il-history" start={page * PAGE_SIZE + 1}>
                          {visible.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE).map((entry, index) => (
                            <li key={index}>
                              <div>
                                <span className="il-eyebrow">{typeLabel(entry.type)}</span>
                                <time>{dateTimeLabel(entry.recordedAt)}</time>
                              </div>
                              <EntryReference id={entry.id} {...{ entriesById, questions, onInspect: inspectEntry }} />
                              <p>{attributionLabel(entry, entriesById)}</p>
                              {entry.supersedes && (
                                <p className="il-caption">
                                  Earlier entry retained ·{' '}
                                  <EntryReference
                                    id={entry.supersedes.entryId}
                                    {...{ entriesById, questions, onInspect: inspectEntry }}
                                  />
                                </p>
                              )}
                            </li>
                          ))}
                        </ol>
                      ) : (
                        visible
                          .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
                          .map((entry, index) => (
                            <EntryCard
                              key={asText(entry.id) + '-' + index}
                              entry={entry}
                              questions={questions}
                              entriesById={entriesById}
                              onInspect={inspectEntry}
                            />
                          ))
                      )}
                      {visible.length > PAGE_SIZE && (
                        <div className="il-pagination">
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={page === 0}
                            onClick={() => setPage((value) => value - 1)}
                          >
                            Previous entries
                          </button>
                          <span>
                            Page {page + 1} of {Math.ceil(visible.length / PAGE_SIZE)}
                          </span>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={(page + 1) * PAGE_SIZE >= visible.length}
                            onClick={() => setPage((value) => value + 1)}
                          >
                            Next entries
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}
          </Suspense>
        </section>
      </div>
    </>
  );
}
