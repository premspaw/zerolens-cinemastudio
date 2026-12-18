import { callUnifiedDirectorLLM } from '../shared/llm.js';

const labels = { codex: 'OpenAI', claude: 'Claude', hydrogen: 'Hydrogen', neon: 'Neon' };

export function editorModelError(engine, cause) {
  // Provider responses can include credentials, account details or the user's prompt.
  const message = String(cause?.message || '');
  const reason = /insufficient_quota|billing|credit.balance|quota.exhausted|402/i.test(message)
    ? 'The account has reached its billing or quota limit.'
    : /429|rate.limit|resource.exhausted/i.test(message) ? 'Too many requests or no quota left.'
    : /401|403|api.key|unauthorized|permission.denied/i.test(message) ? 'Access was denied. Check the model credentials.'
    : /timeout|timed out|aborted/i.test(message) ? 'The request timed out.'
    : /invalid response/i.test(message) ? 'The model returned an invalid response.'
    : 'The model is unavailable right now.';
  return Object.assign(new Error((labels[engine] || 'Selected model') + ' failed. ' + reason + ' Try another model.'), {
    code: 'EDITOR_MODEL_ERROR', status: 502,
  });
}

export async function callEditorModel({ engine = 'hydrogen', ...options }) {
  const selected = engine === 'openai' ? 'codex' : engine === 'anthropic' ? 'claude' : engine;
  if (!Object.hasOwn(labels, selected)) throw editorModelError(selected);
  const modelOverride = selected === 'hydrogen' ? process.env.HYDROGEN_MODEL || 'gemini-4-hydrogen'
    : selected === 'neon' ? process.env.CODER_MODEL || 'gemini-4-neon' : undefined;
  try {
    const result = await callUnifiedDirectorLLM({
      ...options, role: 'wonder', engine: selected, strictEngine: true,
      allowEngineOverride: true, jsonMode: true, modelOverride,
    });
    if (!result?.text || (modelOverride && result.modelUsed !== modelOverride)) throw Error('Invalid response');
    return result;
  } catch (cause) {
    throw editorModelError(selected, cause);
  }
}
