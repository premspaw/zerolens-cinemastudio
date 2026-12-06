import { planPropertyKeyframes } from './propertyFilmDirector.js';

export function updatePropertyAnalysis(workflow, values) {
  const analysis = { ...workflow.analysis, ...values };
  const changed = Object.keys(values).some((key) => JSON.stringify(values[key]) !== JSON.stringify(workflow.analysis[key]));
  return {
    ...workflow,
    analysis,
    analysisApproved: true,
    ...(changed ? { segments: [], masterReference: null, keyframes: {}, imageJobs: {}, keyframesApproved: false } : {}),
  };
}

export function resetPropertyKeyframe(workflow, key) {
  const specs = planPropertyKeyframes(workflow, workflow.segments);
  if (key === 'master' ? !workflow.masterReference : !specs.has(key) || specs.get(key).source) return workflow;
  const invalid = new Set([key]);
  for (const [name, spec] of specs) {
    if (spec.source) continue;
    if (spec.refs?.some((ref) => typeof ref === 'string'
      ? invalid.has(ref)
      : ref && invalid.has('master') && ref.url === workflow.masterReference?.url)) {
      invalid.add(name);
    }
  }
  const retain = (entries) => Object.fromEntries(Object.entries(entries || {}).filter(([name]) => !invalid.has(name)));
  const segments = workflow.segments.map((shot) => {
    if ((!invalid.has(shot.first) && !invalid.has(shot.last)) || (!shot.url && !shot.jobId && !shot.started)) return shot;
    return { ...shot, url: null, jobId: null, started: false, status: 'pending', attempt: (shot.attempt || 0) + 1 };
  });
  return {
    ...workflow,
    ...(key === 'master' ? { masterReference: null } : {}),
    keyframes: retain(workflow.keyframes),
    imageJobs: retain(workflow.imageJobs),
    keyframesApproved: false,
    segments,
    assemblyUrl: null,
    assemblyTaskId: null,
  };
}

export function waitForNextPoll(signal, milliseconds) {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, milliseconds);
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener('abort', abort, { once: true });
  });
}

export function stopWorkflowAtCheckpoint(workflow, error, paused, activeShotIndex) {
  const checkpoint = {
    ...workflow,
    status: paused ? 'paused' : 'failed',
    error: paused ? null : error.message || 'Film generation failed.',
  };
  if (error.terminalJob) {
    const shot = workflow.segments?.[activeShotIndex];
    if (workflow.phase === 'video' && shot && !shot.url) {
      checkpoint.segments = [...workflow.segments];
      checkpoint.segments[activeShotIndex] = {
        ...shot, jobId: null, started: false, status: 'pending', attempt: (shot.attempt || 0) + 1,
      };
    }
    if (workflow.phase === 'assembly' && !workflow.assemblyUrl) {
      checkpoint.assemblyTaskId = null;
      checkpoint.assemblyAttempt = (workflow.assemblyAttempt || 0) + 1;
    }
  }
  return checkpoint;
}
