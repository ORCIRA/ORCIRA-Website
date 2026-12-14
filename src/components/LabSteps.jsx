import { useEffect, useRef, useState } from 'react';
import { entryTitle, statusLabel, subjectLabel, timeLabel } from '../lib/displayLabels.mjs';
import QuestionSource from './QuestionSource.jsx';
import LabIcon from './LabIcon.jsx';

import { DisplayChoice } from './LabDisplay.jsx';
import LabPath from './LabPath.jsx';
import { layerName } from './LabGraph.jsx';
function StepList({ frames, index, onSelect }) {
  return (
    <ol className="il-timeline">
      {frames.map((frame, i) => (
        <li key={i} data-layer={frame.node.layerId} data-visited={i <= index}>
          <button aria-current={i === index ? 'step' : undefined} onClick={() => onSelect(i)}>
            <span>{i + 1}</span>
            <span>
              {frame.title}
              <small>
                {frame.node.category} · {layerName[frame.node.layerId]} layer
              </small>
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export default function LabSteps({
  graph,
  model,
  bundle,
  report,
  source,
  expandedFold,
  questions,
  index,
  onStep,
  onInspect,
  onFinish,
}) {
  const { frames } = model;
  const { node, assessment, limitation, decision, actor, inputs, instance } = frames[index];
  const { outcome, rationale } = assessment;
  // The public examples also retain the limitation at the end of the full rationale.
  const explanation =
    rationale?.endsWith(limitation) && rationale.length > limitation.length
      ? rationale.slice(0, -limitation.length).trimEnd()
      : rationale;
  const [rail, setRail] = useState(true);
  const sheet = useRef(null),
    heading = useRef(null);
  const [playing, setPlaying] = useState(false);
  const last = index === frames.length - 1;
  useEffect(() => {
    if (!playing) return;
    if (last) {
      setPlaying(false);
      return;
    }
    const pause = () => setPlaying(false);
    const timer = setTimeout(() => onStep(index + 1), 3500);
    document.addEventListener('visibilitychange', pause);
    window.addEventListener('popstate', pause);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', pause);
      window.removeEventListener('popstate', pause);
    };
  }, [playing, index, last, onStep]);

  function jump(step) {
    setPlaying(false);
    sheet.current?.close();
    onStep(step);
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
    });
  }
  const steps = <StepList {...{ frames, index }} onSelect={jump} />;
  return (
    <div
      className="il-guide"
      data-journey={Boolean(source.caseId)}
      onClickCapture={(event) => {
        if (!event.target.closest('.il-play')) setPlaying(false);
      }}
      data-rail={rail}
      data-case-ready="true"
      data-case-step={index}
    >
      <div className="il-journey">
        {source.caseId && <LabPath graph={graph} model={model} index={index} />}
        <nav className="il-rail" aria-label="Investigation steps">
          {steps}
        </nav>
      </div>
      <dialog className="il-dialog" ref={sheet} aria-label="Investigation steps">
        <div className="il-row">
          <h2>Steps</h2>
          <button className="il-icon" aria-label="Close steps" onClick={() => sheet.current.close()}>
            <LabIcon name="close" />
          </button>
        </div>
        {steps}
      </dialog>
      <div className="il-reading">
        <div className="il-row">
          <span className="il-number">
            <span>Step </span>
            {index + 1} of {frames.length}
          </span>
          {source.caseId && <DisplayChoice />}
          {source.caseId && (
            <button
              className="il-jump il-play"
              onClick={() => {
                if (last) onStep(0);
                setPlaying(!playing);
              }}
            >
              <LabIcon name={playing ? 'pause' : 'play'} size={16} />
              {playing ? 'Pause' : last ? 'Replay' : 'Play path'}
            </button>
          )}
          <button
            className="il-jump"
            onClick={() => {
              if (window.matchMedia('(min-width: 760px)').matches) setRail(!rail);
              else {
                sheet.current.showModal();
                const active = sheet.current.querySelector('[aria-current]');
                active?.focus({ preventScroll: true });
                active?.scrollIntoView({ block: 'nearest' });
              }
            }}
          >
            <LabIcon name="steps" size={18} /> Steps
          </button>
        </div>
        <div className="il-progress" aria-hidden="true">
          {frames.map((_, i) => (
            <span key={i} data-reached={i <= index} />
          ))}
        </div>
        <article className="il-step" key={index}>
          {!source.caseId && (
            <p className="il-domain">
              {node.category} · {layerName[node.layerId]} layer
            </p>
          )}
          <h3 className="il-question" tabIndex={-1} ref={heading}>
            {node.question.prompt}
          </h3>
          <h4 className="il-answer" data-answer={outcome}>
            <LabIcon name={outcome} size={29} />
            {statusLabel(outcome)}
          </h4>
          <p>{explanation}</p>
          {assessment.supersedes && (
            <p className="il-revision">
              Revised from {statusLabel(model.byId.get(assessment.supersedes.entryId)?.outcome)}.{' '}
              {assessment.supersedes.reason}
            </p>
          )}
          <h4 className="il-limit">
            <LabIcon name="limit" size={19} /> Limit
          </h4>
          <p>{limitation}</p>
          <details
            className="il-fold"
            data-fold="evidence"
            open={Boolean(expandedFold?.includes('evidence'))}
          >
            <summary>
              Evidence <LabIcon name="more" size={17} />
            </summary>
            <p>
              {subjectLabel(instance)} · {timeLabel(instance.timeContext)}
            </p>
            <p>
              Assessed by {actor.label} ({actor.kind})
            </p>
            {inputs.map((input) => (
              <button key={input.id} className="il-reference" onClick={() => onInspect(input.id)}>
                {entryTitle(input, { entriesById: model.byId, questions })}
              </button>
            ))}
            <button className="il-reference" onClick={() => onInspect(assessment.id)}>
              Inspect this assessment and its inputs
            </button>
            {decision && (
              <>
                <h4>Recorded decision</h4>
                <p>{decision.rationale}</p>
                <button className="il-reference" onClick={() => onInspect(decision.id)}>
                  Inspect the decision and authority
                </button>
              </>
            )}
          </details>
          <details className="il-fold" data-fold="source" open={Boolean(expandedFold?.includes('source'))}>
            <summary>
              Question source <LabIcon name="more" size={17} />
            </summary>
            <QuestionSource {...{ bundle, report }} question={node.question} />
            <button className="il-reference" onClick={() => onInspect(instance.id)}>
              Inspect question and criteria
            </button>
            {source.caseId && (
              <a href={'/investigations/' + source.caseId + '/?step=' + index}>
                Open this step in the graph ↗
              </a>
            )}
          </details>
        </article>
        <nav className="il-pager" aria-label="Step controls">
          <button
            className="il-outline"
            aria-label="Previous case step"
            disabled={index === 0}
            onClick={() => jump(index - 1)}
          >
            <LabIcon name="left" size={24} />
          </button>
          {index + 1 < frames.length ? (
            <button className="btn btn-primary" aria-label="Next case step" onClick={() => jump(index + 1)}>
              Next step <LabIcon name="right" size={22} />
            </button>
          ) : (
            <button className="btn btn-primary" onClick={onFinish}>
              Review checks <LabIcon name="right" />
            </button>
          )}
        </nav>
      </div>
    </div>
  );
}
