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
