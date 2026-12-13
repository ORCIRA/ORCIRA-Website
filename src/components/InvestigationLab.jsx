import { useEffect, useRef, useState } from 'react';
import { CASES, MAX_BUNDLE_BYTES } from '../lib/labCatalog.mjs';
import LabIcon from './LabIcon.jsx';

const labels = {
  'soc-signin': ['Suspicious sign-in', 'Identity', 'user'],
  'workload-cloud-egress': ['Cloud data access', 'Cloud', 'cloud'],
  'attachment-host-tool': ['Email attachment', 'Email', 'mail'],
  'parallel-followup': ['Parallel leads', 'Cross-domain', 'branch'],
  'cloud-review': ['Cloud change review', 'Cloud', 'change'],
};
const findCase = () => CASES.find((c) => c.id === new URLSearchParams(location.search).get('case'));

function CaseList({ guided, onOpen, busy }) {
  return (
    <section className="il-list">
      <h2>{guided ? 'Guided cases' : 'Record examples'}</h2>
      {CASES.filter((c) => Boolean(c.walkthrough) === guided).map((sample) => {
        const [title, domain, icon] = labels[sample.id] ?? [sample.title, '', 'file'];
        return (
          <button
            type="button"
            className="il-case"
            key={sample.id}
            title={sample.description}
            disabled={busy}
            onClick={() => onOpen(sample)}
          >
            <LabIcon name={icon} size={guided ? 28 : 24} />
            <span>
              <strong>{title}</strong>
              {guided && (
                <small>
                  {domain} · {sample.frames} steps
                </small>
              )}
            </span>
            <LabIcon name="more" size={17} />
          </button>
        );
      })}
    </section>
  );
}

export default function InvestigationLab() {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [importing, setImporting] = useState(false);
  const dialog = useRef(null),
    file = useRef(null),
    ticket = useRef(0);
  const library = useRef(null);
  const [choosing, setChoosing] = useState(true);

  async function open(source, payload, fromURL = false) {
    const id = ++ticket.current;
    setError('');
    setBusy(true);
    try {
      // Fetch the public example while loading the reader. Local files never go to fetch.
      const [reader, input] = await Promise.all([
        import('./LabWorkspace.jsx'),
        source.caseId ? fetch(source.path, { credentials: 'omit', redirect: 'error' }) : payload,
      ]);
      const data = await reader.readBundle(source, input);
      if (id !== ticket.current) return;
      if (!fromURL) {
        const url = new URL(location.pathname, location.origin);
        if (source.caseId) url.searchParams.set('case', source.caseId);
        history[source.caseId ? 'pushState' : 'replaceState'](null, '', url);
      }
      dialog.current?.close();
      setSession({ id, Workspace: reader.default, data });
      setChoosing(false);
    } catch (cause) {
      if (id === ticket.current) setError(cause instanceof Error ? cause.message : 'Could not open this bundle.');
    } finally {
      if (id === ticket.current) setBusy(false);
    }
  }
  function loadCase(sample, fromURL = false) {
    open(
      { ...sample, caseId: sample.id, label: labels[sample.id]?.[0] || sample.title, kind: 'synthetic' },
      null,
      fromURL,
    );
  }
  function choose() {
    ticket.current++;
    setError('');
    setBusy(false);
    setChoosing(true);
    if (session?.data.source.caseId) history.pushState(null, '', location.pathname);
    requestAnimationFrame(() => {
      window.scrollTo(0, 0);
      library.current?.focus({ preventScroll: true });
    });
  }
  useEffect(() => {
    setReady(true);
    const sample = findCase();
    if (sample) loadCase(sample, true);
    return () => {
      ticket.current++;
    };
  }, []);
  useEffect(() => {
    function restore() {
      ++ticket.current;
      setError('');
      setBusy(false);
      dialog.current?.close();
      const sample = findCase();
      if (!sample) {
        setChoosing(true);
        return;
      }
      if (sample.id !== session?.data.source.caseId || choosing) loadCase(sample, true);
    }
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [session, choosing]);

  const feedback = (
    <>
      <div role="status" className="il-live">
        {busy && 'Checking this record in your browser…'}
      </div>
      {error && (
        <div className="il-error" role="alert">
          <strong>Could not open this bundle</strong>
          <p>{error}</p>
          {session && <p>Your previous record is unchanged.</p>}
        </div>
      )}
    </>
  );
  return (
    <div className="tensor-investigation-lab" aria-busy={busy || !ready} data-dataset-id={session?.data.datasetId}>
      <h1 tabIndex={-1} ref={library} className={choosing ? 'il-heading' : 'il-sr'}>
        Investigation Lab
      </h1>
      {!ready && (
        <noscript>
          <div className="il-tool-fallback">
            <p>
              The interactive Lab requires JavaScript. You can still read the cases and download example bundles below.
            </p>
            <a href="/start/">Read the SOC investigation</a>
          </div>
        </noscript>
      )}
      {choosing && (
        <div className="il-start" hidden={!ready}>
          <div className="il-library-intro">
            <p>Follow a case or inspect your own record.</p>
            <div>
              <button
                className="il-outline"
                disabled={busy}
                onClick={() => {
                  setError('');
                  setImporting(true);
                  dialog.current.showModal();
                }}
              >
                <LabIcon name="import" />
                Import JSON
              </button>
              <small>Files stay in your browser.</small>
            </div>
          </div>
          {session && (
            <button
              type="button"
              className="il-return"
              disabled={busy}
              onClick={() => {
                setChoosing(false);
                setError('');
                if (session.data.source.caseId) history.pushState(null, '', '?case=' + session.data.source.caseId);
              }}
            >
              Resume {session.data.source.label} <LabIcon name="right" />
            </button>
          )}
          {!importing && feedback}
          <div className="il-library-grid">
            <CaseList guided busy={busy} onOpen={loadCase} />
            <CaseList guided={false} busy={busy} onOpen={loadCase} />
          </div>
        </div>
      )}
      <input
        hidden
        type="file"
        id="il-bundle-file"
        ref={file}
        accept=".json,application/json"
        aria-label="Import a local bundle"
        disabled={busy}
        onChange={(event) => {
          const selected = event.target.files?.[0];
          event.target.value = '';
          if (selected) open({ label: selected.name, kind: 'import' }, selected);
        }}
      />
      <dialog
        className="il-dialog"
        ref={dialog}
        aria-labelledby="il-import-heading"
        onClose={() => {
          if (busy) {
            ticket.current++;
            setBusy(false);
          }
          setError('');
          setImporting(false);
          dialog.current?.querySelector('form')?.reset();
        }}
      >
        <div className="il-row">
          <h2 id="il-import-heading">Import JSON</h2>
          <button className="il-icon" aria-label="Close import" onClick={() => dialog.current.close()}>
            <LabIcon name="close" />
          </button>
        </div>
        <p>
          Open a Core bundle up to 2 MiB. Processing stays in this browser. The Lab never retrieves evidence or executes
          actions.
        </p>
        <button className="il-outline" disabled={busy} onClick={() => file.current.click()}>
          <LabIcon name="import" />
          Choose file
        </button>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            open({ label: 'Pasted bundle', kind: 'import' }, event.currentTarget.elements.json.value);
          }}
        >
          <label htmlFor="il-json-paste">Or paste bundle JSON</label>
          <textarea
            name="json"
            id="il-json-paste"
            required
            rows={5}
            spellCheck={false}
            autoComplete="off"
            maxLength={MAX_BUNDLE_BYTES}
          />
          <button className="btn btn-primary" type="submit" disabled={busy}>
            Open pasted bundle
          </button>
        </form>
        {importing && feedback}
      </dialog>
      {session && (
        <div hidden={choosing}>
          <session.Workspace key={session.id} {...session.data} onChoose={choose} active={!choosing} />
        </div>
      )}
    </div>
  );
}
