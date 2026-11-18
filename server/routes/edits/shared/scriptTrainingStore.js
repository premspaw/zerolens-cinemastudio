import fs from 'fs';
import path from 'path';

export function createScriptTrainingStore(ctx) {
  const { STORYBANK_DIR, ensureDirs, readUserJson, writeUserJson } = ctx;
  const TRAINING_FILE = path.join(STORYBANK_DIR, 'script-training.json');
  const emptyTraining = () => ({
    examples: [],
    docs: [],
    lessons: [],
    profile: null,
    activeTemplate: 'creator-voice',
    activeSkills: ['film-storyteller', 'creator-voice'],
    updatedAt: null,
  });

  const loadTraining = async (userId = 'anon') => {
    try {
      const parsed = await readUserJson(userId, 'script-training', null, TRAINING_FILE);
      if (parsed && typeof parsed === 'object') {
        return {
          ...emptyTraining(),
          ...parsed,
          examples: Array.isArray(parsed.examples) ? parsed.examples : [],
          docs: Array.isArray(parsed.docs) ? parsed.docs : [],
          lessons: Array.isArray(parsed.lessons) ? parsed.lessons : [],
          activeTemplate: parsed.activeTemplate || 'creator-voice',
          activeSkills: Array.isArray(parsed.activeSkills) && parsed.activeSkills.length
            ? parsed.activeSkills
            : ['film-storyteller', 'creator-voice'],
        };
      }
    } catch (_) {}
    return emptyTraining();
  };

  const saveTraining = async (data, userId = 'anon') => {
    ensureDirs();
    data.updatedAt = new Date().toISOString();
    await writeUserJson(userId, 'script-training', data, TRAINING_FILE);
    return data;
  };

  const STOP = new Set('the a an and or to of in on for with is are was were be been it its this that i you he she we they my your his her our their me him them us so but if then than too very just about from into over after before not no yes do does did have has had will would can could should am an at by as'.split(' '));
  const wordsOf = (t) => String(t || '').toLowerCase().match(/[a-z0-9']+/g) || [];
  const sentencesOf = (t) => String(t || '').split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);

  function analyzeVoiceProfile(examples, docs, lessons) {
    const scripts = examples.map(e => e.script || '').filter(Boolean);
    if (!scripts.length) return null;
    const all = scripts.join('\n');
    const sentences = scripts.flatMap(sentencesOf);
    const avgSentenceWords = sentences.length ? +(sentences.reduce((n, s) => n + wordsOf(s).length, 0) / sentences.length).toFixed(1) : 0;
    // Frequent 3-word phrases the creator actually says
    const grams = new Map();
    for (const s of sentences) {
      const w = wordsOf(s);
      for (let i = 0; i + 3 <= w.length; i++) {
        const g = w.slice(i, i + 3).join(' ');
        if (w.slice(i, i + 3).some(x => STOP.has(x) && x.length < 3)) continue;
        grams.set(g, (grams.get(g) || 0) + 1);
      }
    }
    const signaturePhrases = [...grams.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([g]) => g);
    const classifyHook = (line) => {
      const l = line.toLowerCase();
      if (/^(stop|never|don't|dont|avoid|quit)\b/.test(l)) return 'Warning / stop-doing-this opening';
      if (l.endsWith('?')) return 'Question opening';
      if (/^(i used to|i was|i thought|i believed|nobody told me|the truth)/.test(l)) return 'Confession / belief-shift opening';
      if (/^\d+|^(three|3|five|5|seven|7)\b/.test(l)) return 'Number / list opening';
      if (/^(imagine|picture this|one day|last week|when i)/.test(l)) return 'Story-scene opening';
      return 'Direct statement opening';
    };
    const hookCounts = new Map();
    const hookExamples = [];
    const ctaExamples = [];
    for (const script of scripts) {
      const lines = script.split(/\n+/).map(s => s.trim()).filter(Boolean);
      const first = lines[0] || sentencesOf(script)[0] || '';
      if (first) { hookCounts.set(classifyHook(first), (hookCounts.get(classifyHook(first)) || 0) + 1); if (hookExamples.length < 6) hookExamples.push(first.slice(0, 180)); }
      const last = lines[lines.length - 1] || '';
      if (last && last !== first && ctaExamples.length < 5) ctaExamples.push(last.slice(0, 180));
    }
    const hookPatterns = [...hookCounts.entries()].sort((a, b) => b[1] - a[1]).map(([pattern, count]) => ({ pattern, count }));
    const totalWords = wordsOf(all).length;
    return {
      examplesCount: scripts.length,
      docsCount: docs.length,
      lessonsCount: lessons.length,
      totalWords,
      avgSentenceWords,
      cadence: avgSentenceWords <= 9 ? 'Short, punchy sentences. One idea per line.' : avgSentenceWords <= 16 ? 'Medium sentences, conversational flow.' : 'Long, flowing sentences with build-up.',
      signatureHookStyle: hookPatterns[0]?.pattern || 'Direct statement opening',
      hookPatterns, hookExamples, ctaExamples, signaturePhrases,
      voiceRules: [
        `Average sentence is ~${avgSentenceWords} words — match that rhythm.`,
        hookPatterns[0] ? `Favourite opening: ${hookPatterns[0].pattern.toLowerCase()}.` : '',
        signaturePhrases.length ? `Reuse the creator's real phrases where natural: ${signaturePhrases.slice(0, 6).join('; ')}.` : '',
        lessons.length ? `Apply ${lessons.length} lesson(s) learned from the creator's own edits.` : '',
      ].filter(Boolean),
      trainedAt: new Date().toISOString(),
    };
  }

  const scoreByTask = (text, task) => {
    const terms = [...new Set(wordsOf(task).filter(w => w.length > 3 && !STOP.has(w)))];
    const hay = String(text || '').toLowerCase();
    return terms.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
  };
  const pickExamples = (training, task, k = 4) => [...training.examples]
    .map((e, i) => ({ e, i, s: scoreByTask(`${e.title} ${e.topic || ''} ${e.script}`, task) }))
    .sort((a, b) => b.s - a.s || b.i - a.i).slice(0, k).map(x => x.e);
  const chunkDocText = (text, size = 1200) => {
    const paras = String(text || '').split(/\n+/).map(p => p.trim()).filter(p => p.length > 20);
    const chunks = [];
    let current = '';
    for (const para of paras) {
      if (para.length > size) {
        if (current) { chunks.push(current); current = ''; }
        for (let i = 0; i < para.length; i += size) chunks.push(para.slice(i, i + size));
      } else if ((current + '\n' + para).length > size) {
        chunks.push(current); current = para;
      } else current = current ? `${current}\n${para}` : para;
    }
    if (current) chunks.push(current);
    return chunks;
  };
  const pickDocChunks = (training, task, k = 4) => training.docs.flatMap(d =>
    chunkDocText(d.content).map(text => ({ doc: d.name, text }))
  ).map((c, i) => ({ c, i, s: scoreByTask(c.text, task) })).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, k).map(x => x.c);

  const SERIES_FILE = path.join(STORYBANK_DIR, 'script-series.json');
  const loadSeriesStore = async (userId = 'anon') => {
    try {
      const parsed = await readUserJson(userId, 'script-series', null, SERIES_FILE);
      if (Array.isArray(parsed)) return parsed;
      if (Array.isArray(parsed?.series)) return parsed.series;
    } catch (_) {}
    return [];
  };
  const saveSeriesStore = async (seriesList, userId = 'anon') => {
    ensureDirs();
    await writeUserJson(
      userId,
      'script-series',
      { updatedAt: new Date().toISOString(), series: seriesList },
      SERIES_FILE
    );
    return seriesList;
  };

  const loadFilmStorytellerSkillText = () => {
    const candidates = [
      path.join(process.cwd(), '.agents', 'skills', 'film-storyteller', 'SKILL.md'),
      path.join(process.cwd(), '.agent', 'skills', 'film-storyteller', 'SKILL.md'),
      path.join(process.cwd(), 'data', 'z-animator', 'skills', 'film-storyteller', 'SKILL.md'),
    ];
    for (const p of candidates) {
      try {
        if (fs.existsSync(p)) return fs.readFileSync(p, 'utf8');
      } catch (_) {}
    }
    return '';
  };

  return {
    TRAINING_FILE, SERIES_FILE, emptyTraining, loadTraining, saveTraining,
    wordsOf, sentencesOf, analyzeVoiceProfile, scoreByTask, pickExamples, chunkDocText, pickDocChunks,
    loadSeriesStore, saveSeriesStore, loadFilmStorytellerSkillText,
  };
}
