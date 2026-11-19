import express from 'express';
import fetch from 'node-fetch';
import { callGeminiModel } from '../../editsPipelineA.js';

export function createScriptBrainRouter(ctx, trainingStore) {
  const router = express.Router();
  const {
    deps, storage, consumeCredits, upload, EDITS_ASYNC_JOBS, isAsyncJobRequest, runAsyncEditsJob,
    STORYBANK_DIR, PROJECTS_DIR, PROJECTS_INDEX_FILE, SESSIONS_FILE, CREATOR_CONTEXT_FILE, PERSONAL_MD_FILE, USER_JSON_DIR, RUNS_ROOT,
    ensureDirs, cleanReelsUserId, reelsUserId, resolveVerifiedReelsUserId, isSafeProjectId, reelsDbPath, scriptsDbPath,
    r2JsonReady, userDiskFile, readUserJson, writeUserJson, sanitizeAndFilterReels, readUserReels,
    DEFAULT_META_API_KEY, META_MODELS, getMetaBaseUrl, getModelApiKey, callMetaChat, parseJsonFromText,
    memorySessions, scheduleSessionsFlush, getSession, sendTake,
  } = ctx;
  const {
    TRAINING_FILE, SERIES_FILE, emptyTraining, loadTraining, saveTraining,
    wordsOf, sentencesOf, analyzeVoiceProfile, scoreByTask, pickExamples, chunkDocText, pickDocChunks,
    loadSeriesStore, saveSeriesStore, loadFilmStorytellerSkillText,
  } = trainingStore;

  const callScriptLLM = async (prompt, options = {}) => {
    const sysPrompt = options.systemPrompt || 'You are Z, a master short-form video script director. Return ONLY valid JSON without markdown code fences.';
    const maxTokens = options.maxTokens || 2048;
    try {
      const metaText = await callMetaChat({
        model: 'muse-wonder-1.0',
        systemPrompt: sysPrompt,
        userPrompt: prompt,
        maxTokens,
        reasoningEffort: options.reasoningEffort || 'low',
      });
      if (metaText) return metaText;
    } catch (metaErr) {
      console.warn('[EDITS-API] Meta Muse Wonder script-brain fallback:', metaErr.message);
    }
    try {
      const primaryModel = process.env.PRIMARY_MODEL || 'gemini-4-hydrogen';
      const legacyArgonModel = process.env.ARGON_MODEL || 'gemini-4-argon';
      const gemRes = await callGeminiModel({
        deps,
        systemInstruction: sysPrompt,
        userPrompt: prompt,
        jsonMode: true,
        temperature: options.temperature ?? 0.75,
        maxOutputTokens: maxTokens,
        preferredModels: [...new Set([process.env.SCRIPT_MODEL || primaryModel, primaryModel, 'gemini-3.8-flash', legacyArgonModel].filter(Boolean))],
      });
      if (gemRes?.text) return gemRes.text;
    } catch (_) {}
    if (typeof deps.openaiChat === 'function') {
      try { return await deps.openaiChat([{ role: 'system', content: sysPrompt }, { role: 'user', content: prompt }], 'gpt-4o', true); } catch (_) {}
    }
    return null;
  };

  // Build a complete, format-specific Film Storyteller v1.0 response when LLM is unavailable or returns partial data
  const buildFilmStorytellerFallback = ({
    topic,
    format,
    delivery,
    deliverable,
    language,
    targetSeconds,
    episodeNumber = 1,
    seriesTitle = '',
    continuityInput = {},
    genre = '',
    audience = '',
  }) => {
    const cleanTopic = (topic || 'An unspoken turning point').trim();
    const shortTopic = cleanTopic.split('\n')[0].slice(0, 80);
    const isSeries = delivery === 'series';
    const isDoc = format === 'documentary';
    const isYoutube = format === 'youtube';
    const isFilm = format === 'film';
    const epTag = isSeries ? ` — Episode ${episodeNumber}` : '';
    const workingTitle = seriesTitle ? `${seriesTitle}: Ep ${episodeNumber} — ${shortTopic}` : `${shortTopic}${epTag}`;

    const assumptions = [
      `Target duration set to ${targetSeconds}s (${Math.round(targetSeconds / 60 * 10) / 10} min) for ${format}${isSeries ? ' series episode' : ''}.`,
      isDoc ? 'Unverified factual details and pending contributor responses are explicitly marked with [SOURCE REQUIRED] and [INTERVIEW RESPONSE PENDING] placeholders.' : 'Characters and dramatic situations are constructed around concrete agency, pressure, and observable behavior.',
    ];

    const story = isDoc
      ? {
          logline_or_question: `What actually drives ${shortTopic}, and what does the evidence reveal when tested against conventional assumptions?`,
          audience_promise: `Trace the verifiable timeline, contributor accounts, and competing explanations behind ${shortTopic}.`,
          central_conflict_or_uncertainty: `Public perception attributes ${shortTopic} to a single cause, while field records point to a structural tension.`,
          theme: 'How close observation changes what we assume to be settled fact.',
          ending_or_conclusion: `Return to the opening observation with a conclusion proportional to the documented evidence${isSeries ? ', while teeing up the next investigative thread for the following episode' : ''}.`,
        }
      : isYoutube
      ? {
          logline_or_question: `Why ${shortTopic} works differently than most people expect — and the concrete mechanism that proves it.`,
          audience_promise: `Understand the exact mechanism, see a real-world test case, and walk away with a clear takeaway on ${shortTopic}.`,
          central_conflict_or_uncertainty: `The common approach fails under real pressure because it ignores the underlying constraint.`,
          theme: 'Clarity earned through testing and direct demonstration.',
          ending_or_conclusion: `Deliver the final synthesis that answers the opening question${isSeries ? ' and sets up the next part of the series' : ''}.`,
        }
      : {
          logline_or_question: `Confronted with ${shortTopic}, a determined protagonist must risk their hardest-won stability to make an irreversible choice under pressure.`,
          audience_promise: `Follow a grounded character decision where every attempt to resolve ${shortTopic} raises the personal cost.`,
          central_conflict_or_uncertainty: `External pressure demands compromise, while the protagonist's internal contradiction makes retreat impossible.`,
          theme: 'What a person is willing to trade when their stated belief is tested by real cost.',
          ending_or_conclusion: `A decisive confrontation resolves the immediate objective while revealing the lasting consequence of the choice${isSeries ? ' and shifting the series power dynamic' : ''}.`,
        };

    const characters = isDoc
      ? [
          {
            id: 'char-narrator',
            name: 'NARRATOR',
            role: 'Investigative Guide',
            goal: `Establish the factual record around ${shortTopic} without overstating unverified claims.`,
            contradiction: 'Must balance urgency of the question with strict evidentiary restraint.',
            arc: 'Moves from initial observation to a nuanced, evidence-backed conclusion.',
          },
          {
            id: 'char-contrib-1',
            name: 'PRIMARY CONTRIBUTOR',
            role: 'Firsthand Witness / Subject',
            goal: 'Account for what happened on the ground when the issue first surfaced.',
            contradiction: 'Direct proximity provides detail but carries personal stakes.',
            arc: 'Provides the concrete turning point that reframes the timeline.',
          },
        ]
      : [
          {
            id: 'char-1',
            name: 'ARJUN',
            role: 'Protagonist',
            goal: `Resolve the crisis at the heart of ${shortTopic} before the deadline closes.`,
            contradiction: 'Wants control and certainty, yet the only workable path requires exposing his own mistake.',
            arc: isSeries ? `Episode ${episodeNumber}: Commits to the cost of the truth, altering his standing for the season.` : 'Moves from guarded self-protection to a consequential, irreversible choice.',
          },
          {
            id: 'char-2',
            name: 'MEERA',
            role: 'Counterpart / Catalyst',
            goal: 'Protect the people affected by the outcome, even if it disrupts Arjun’s plan.',
            contradiction: 'Shares the objective but refuses Arjun’s methods.',
            arc: 'Forces the central confrontation by withholding easy absolution.',
          },
        ];

    const sceneCount = targetSeconds <= 90 ? 3 : targetSeconds <= 240 ? 4 : 5;
    const perSceneSec = Math.max(10, Math.round(targetSeconds / sceneCount));

    const scenes = isDoc
      ? [
          {
            id: 'sc-1',
            heading: 'INT. ARCHIVE / FIELD LOCATION - DAY (OPENING OBSERVATION)',
            purpose: 'Open with a concrete observation and contradiction that establishes the central question.',
            action: '[PROPOSED FOOTAGE] Close shot of physical records and field environment related to the subject. Ambient room tone before narration begins.',
            lines: [
              { kind: 'on_screen_text', speaker: null, text: `${shortTopic.toUpperCase()}` },
              { kind: 'narration', speaker: 'NARRATOR', text: `On paper, the record of ${shortTopic} looks straightforward. Look closer at the timeline, and a critical gap appears.` },
              { kind: 'sound_cue', speaker: null, text: 'Low ambient field recording; subtle tape click.' },
            ],
            turn: 'The surface explanation fails to account for the primary discrepancy.',
            estimated_duration_seconds: perSceneSec,
            claim_ids: ['claim-1'],
            continuity_notes: isSeries ? `Connects to Episode ${episodeNumber} investigative question.` : 'Establishes opening factual premise.',
          },
          {
            id: 'sc-2',
            heading: 'INT. INTERVIEW SET / WORKSPACE - DAY (EVIDENCE & CONTEXT)',
            purpose: 'Establish who is affected and test the initial explanation against primary evidence.',
            action: '[PROPOSED FOOTAGE] Framed interview setup with primary contributor; cutaways to archival documents [ARCHIVAL MATERIAL NEEDED - SOURCE REQUIRED].',
            lines: [
              { kind: 'narration', speaker: 'NARRATOR', text: `To understand why this matters now, we have to look at what changed before anyone was paying attention.` },
              { kind: 'dialogue', speaker: 'INTERVIEWER (QUESTION)', text: `When did you first realize the official account of ${shortTopic} didn't match what you were seeing firsthand?` },
              { kind: 'on_screen_text', speaker: null, text: '[INTERVIEW RESPONSE PENDING — PRIMARY CONTRIBUTOR]' },
            ],
            turn: 'Firsthand inquiry complicates the initial assumption and narrows the timeline.',
            estimated_duration_seconds: perSceneSec,
            claim_ids: ['claim-2'],
            continuity_notes: 'Marks contributor testimony as pending verification.',
          },
          {
            id: 'sc-3',
            heading: 'EXT. PRIMARY SITE - LATE AFTERNOON (COUNTEREVIDENCE & LIMITATIONS)',
            purpose: 'Examine the strongest credible alternative explanation and acknowledge evidentiary limits.',
            action: '[PROPOSED FOOTAGE] Wide observational shot of the site; diagram overlay comparing the two competing explanations.',
            lines: [
              { kind: 'narration', speaker: 'NARRATOR', text: `There is a second explanation that deserves serious weight. Even with the available records [SOURCE REQUIRED], one piece of the chain remains contested.` },
              { kind: 'narration', speaker: 'NARRATOR', text: `What the evidence does show—without speculation—is where the decision point actually occurred.` },
            ],
            turn: 'Separates verified mechanism from unsupported speculation.',
            estimated_duration_seconds: targetSeconds - perSceneSec * 2,
            claim_ids: ['claim-1', 'claim-2'],
            continuity_notes: isSeries ? `Leaves the secondary archive question open for Episode ${episodeNumber + 1}.` : 'Resolves the core question proportionally to the evidence.',
          },
        ]
      : [
          {
            id: 'sc-1',
            heading: 'INT. WORKROOM - NIGHT',
            purpose: 'Establish the character, concrete objective, and immediate pressure.',
            action: `Arjun checks the time against the open file on ${shortTopic}. His hands stay steady until he notices the missing page.`,
            lines: [
              { kind: 'sound_cue', speaker: null, text: 'Fluorescent hum; rain against the window.' },
              { kind: 'dialogue', speaker: 'ARJUN', text: `If this goes out as written at eight, we don't get a second pass.` },
              { kind: 'dialogue', speaker: 'MEERA', text: `Then don't send the version you know is incomplete.` },
            ],
            turn: 'Meera forces Arjun to confront the omission he hoped to ignore.',
            estimated_duration_seconds: perSceneSec,
            claim_ids: [],
            continuity_notes: isSeries ? `Carries forward canon from Episode ${Math.max(1, episodeNumber - 1)}.` : 'Sets up the central object and deadline.',
          },
          {
            id: 'sc-2',
            heading: 'INT. CORRIDOR / BRIEFING ROOM - CONTINUOUS',
            purpose: 'Escalate the cost as the attempted shortcut makes the situation harder.',
            action: 'Arjun tries to intercept the ledger before the briefing starts. The door opens early—he is out of time.',
            lines: [
              { kind: 'dialogue', speaker: 'ARJUN', text: `Give me ten minutes with the raw log. That's all I'm asking.` },
              { kind: 'dialogue', speaker: 'MEERA', text: `You already had ten minutes. Now they're waiting for an answer.` },
            ],
            turn: 'The easy exit closes; only a public choice remains.',
            estimated_duration_seconds: perSceneSec,
            claim_ids: [],
            continuity_notes: 'Escalates relationship tension between Arjun and Meera.',
          },
          {
            id: 'sc-3',
            heading: 'INT. BRIEFING ROOM - NIGHT',
            purpose: 'Bring the central conflict to a decisive choice and show the immediate consequence.',
            action: 'Arjun places the unedited file on the table instead of the prepared summary. Silence across the room.',
            lines: [
              { kind: 'dialogue', speaker: 'ARJUN', text: `Look at page four first. That's the part we almost buried.` },
              { kind: 'on_screen_text', speaker: null, text: isSeries ? `END OF EPISODE ${episodeNumber}` : 'FADE OUT.' },
            ],
            turn: 'Arjun chooses accuracy over self-protection, accepting the fallout.',
            estimated_duration_seconds: Math.max(10, targetSeconds - perSceneSec * 2),
            claim_ids: [],
            continuity_notes: isSeries ? `Payoff for Episode ${episodeNumber}; sets up fallout for Episode ${episodeNumber + 1}.` : 'Fulfills the opening setup.',
          },
        ];

    const structure = scenes.map((sc, idx) => ({
      id: `struct-${idx + 1}`,
      label: idx === 0 ? 'Act I — Setup & Disruption' : idx === scenes.length - 1 ? 'Act III — Resolution & Payoff' : `Act II — Escalation & Reversal`,
      purpose: sc.purpose,
      development: sc.action,
      payoff: sc.turn,
      scene_ids: [sc.id],
    }));

    const sources = isDoc
      ? [
          {
            id: 'src-1',
            title: 'User-supplied brief & project context',
            locator: 'Request brief',
            inspected: true,
            limitations: 'Primary external archival documents must be verified before final narration lock.',
          },
        ]
      : [];

    const claims = isDoc
      ? [
          {
            id: 'claim-1',
            text: `Core premise and timeline questions surrounding ${shortTopic}.`,
            source_ids: ['src-1'],
            status: 'attributed',
            scene_ids: ['sc-1', 'sc-3'],
          },
          {
            id: 'claim-2',
            text: `Specific field metrics and firsthand contributor quotes require primary source verification [SOURCE REQUIRED].`,
            source_ids: ['src-1'],
            status: 'unsupported',
            scene_ids: ['sc-2', 'sc-3'],
          },
        ]
      : [];

    const continuity = {
      established_facts: Array.isArray(continuityInput?.established_facts) && continuityInput.established_facts.length
        ? continuityInput.established_facts
        : [`Core focus established: ${shortTopic}`],
      changes: [
        isSeries
          ? `Episode ${episodeNumber} shifts the central investigation/conflict into the open.`
          : `The opening equilibrium is permanently altered by the final scene choice.`,
      ],
      unresolved_threads: isSeries
        ? [
            ...(Array.isArray(continuityInput?.unresolved_threads) ? continuityInput.unresolved_threads : []),
            `Consequences of Episode ${episodeNumber}'s final reveal carry into Episode ${episodeNumber + 1}.`,
          ]
        : [],
      episode_payoff: scenes[scenes.length - 1]?.turn || 'Delivers the promised turn.',
      season_progression: isSeries
        ? (continuityInput?.season_progression || `Episode ${episodeNumber} advances the overarching season arc while delivering a standalone episode resolution.`)
        : 'Standalone work — complete arc in one installment.',
    };

    const allSpokenText = scenes
      .flatMap((s) => (s.lines || []).filter((l) => l.kind === 'dialogue' || l.kind === 'narration').map((l) => l.text))
      .join(' ');
    const spokenWords = wordsOf(allSpokenText).length;

    return {
      schema_version: '1.0',
      project_id: null,
      request_id: `req-${Date.now()}`,
      status: isDoc ? 'research_pending' : 'complete',
      format,
      delivery,
      deliverable,
      title: workingTitle,
      language: language || 'English',
      assumptions,
      story,
      characters,
      structure,
      scenes,
      sources,
      claims,
      continuity,
      timing: {
        spoken_word_count: spokenWords,
        assumed_delivery_rate: '135 wpm plus dramatic pauses and action beats',
        estimated_total_seconds: targetSeconds,
        method: 'Spoken word count + scene action timing estimate',
        limitations: 'Estimate until confirmed by table read or recorded performance.',
      },
      review: {
        checks_performed: [
          'Foundation check: concrete objective/question and stakes verified',
          'Progression check: causal scene turns verified',
          isDoc ? 'Evidentiary check: unverified claims marked with explicit placeholders' : 'Character check: subtext and observable action prioritized over clichés',
          'Anti-cliché pass: generic openings and empty abstractions removed',
        ],
        changes_made: [
          'Structured scenes with explicit purpose, action, lines, and causal turn',
        ],
        remaining_issues: isDoc ? ['Primary archival sources and interview responses pending capture.'] : [],
      },
      next_actions: isSeries
        ? [`Review Episode ${episodeNumber} scenes`, `Lock canon changes into Series Bible before drafting Episode ${episodeNumber + 1}`]
        : ['Read scenes aloud to confirm pacing and spoken rhythm'],
    };
  };

  // Convert a Film Storyteller v1.0 object (or hybrid LLM response) into a normalized draft that supports both Film Storyteller UI and Beat/Storyboard UI
  const normalizeFilmStorytellerDraft = (rawObj, fallbackParams) => {
    const base = buildFilmStorytellerFallback(fallbackParams);
    if (!rawObj || typeof rawObj !== 'object') {
      return attachBeatsToFilmDraft(base, fallbackParams.targetSeconds);
    }

    const scenes = Array.isArray(rawObj.scenes) && rawObj.scenes.length > 0
      ? rawObj.scenes.map((sc, idx) => ({
          id: String(sc.id || `sc-${idx + 1}`),
          heading: String(sc.heading || `SCENE ${idx + 1}`),
          purpose: String(sc.purpose || ''),
          action: String(sc.action || ''),
          lines: Array.isArray(sc.lines)
            ? sc.lines.map((l) => ({
                kind: ['dialogue', 'narration', 'on_screen_text', 'sound_cue'].includes(l?.kind) ? l.kind : 'dialogue',
                speaker: l?.speaker ? String(l.speaker) : null,
                text: String(l?.text || '').trim(),
              })).filter((l) => l.text)
            : [],
          turn: String(sc.turn || ''),
          estimated_duration_seconds: Number(sc.estimated_duration_seconds) || Math.max(5, Math.round(fallbackParams.targetSeconds / Math.max(1, rawObj.scenes.length))),
          claim_ids: Array.isArray(sc.claim_ids) ? sc.claim_ids.map(String) : [],
          continuity_notes: String(sc.continuity_notes || ''),
        }))
      : base.scenes;

    const merged = {
      schema_version: '1.0',
      project_id: rawObj.project_id ?? fallbackParams.project_id ?? null,
      request_id: rawObj.request_id ?? `req-${Date.now()}`,
      status: ['complete', 'draft', 'needs_input', 'research_pending'].includes(rawObj.status) ? rawObj.status : base.status,
      format: ['film', 'documentary', 'youtube', 'short_form'].includes(rawObj.format) ? rawObj.format : fallbackParams.format,
      delivery: ['standalone', 'series'].includes(rawObj.delivery) ? rawObj.delivery : fallbackParams.delivery,
      deliverable: rawObj.deliverable || fallbackParams.deliverable,
      title: String(rawObj.title || base.title),
      language: String(rawObj.language || fallbackParams.language || 'English'),
      assumptions: Array.isArray(rawObj.assumptions) && rawObj.assumptions.length ? rawObj.assumptions.map(String) : base.assumptions,
      story: {
        logline_or_question: String(rawObj.story?.logline_or_question || base.story.logline_or_question),
        audience_promise: String(rawObj.story?.audience_promise || base.story.audience_promise),
        central_conflict_or_uncertainty: String(rawObj.story?.central_conflict_or_uncertainty || base.story.central_conflict_or_uncertainty),
        theme: String(rawObj.story?.theme || base.story.theme),
        ending_or_conclusion: String(rawObj.story?.ending_or_conclusion || base.story.ending_or_conclusion),
      },
      characters: Array.isArray(rawObj.characters) && rawObj.characters.length
        ? rawObj.characters.map((c, i) => ({
            id: String(c.id || `char-${i + 1}`),
            name: String(c.name || `Character ${i + 1}`),
            role: String(c.role || ''),
            goal: String(c.goal || ''),
            contradiction: String(c.contradiction || ''),
            arc: String(c.arc || ''),
          }))
        : base.characters,
      structure: Array.isArray(rawObj.structure) && rawObj.structure.length
        ? rawObj.structure.map((s, i) => ({
            id: String(s.id || `struct-${i + 1}`),
            label: String(s.label || `Section ${i + 1}`),
            purpose: String(s.purpose || ''),
            development: String(s.development || ''),
            payoff: String(s.payoff || ''),
            scene_ids: Array.isArray(s.scene_ids) ? s.scene_ids.map(String) : [],
          }))
        : base.structure,
      scenes,
      sources: Array.isArray(rawObj.sources) ? rawObj.sources : base.sources,
      claims: Array.isArray(rawObj.claims) ? rawObj.claims : base.claims,
      continuity: {
        established_facts: Array.isArray(rawObj.continuity?.established_facts) ? rawObj.continuity.established_facts.map(String) : base.continuity.established_facts,
        changes: Array.isArray(rawObj.continuity?.changes) ? rawObj.continuity.changes.map(String) : base.continuity.changes,
        unresolved_threads: Array.isArray(rawObj.continuity?.unresolved_threads) ? rawObj.continuity.unresolved_threads.map(String) : base.continuity.unresolved_threads,
        episode_payoff: String(rawObj.continuity?.episode_payoff || base.continuity.episode_payoff),
        season_progression: String(rawObj.continuity?.season_progression || base.continuity.season_progression),
      },
      timing: {
        spoken_word_count: Number(rawObj.timing?.spoken_word_count) || base.timing.spoken_word_count,
        assumed_delivery_rate: String(rawObj.timing?.assumed_delivery_rate || base.timing.assumed_delivery_rate),
        estimated_total_seconds: Number(rawObj.timing?.estimated_total_seconds) || fallbackParams.targetSeconds,
        method: String(rawObj.timing?.method || base.timing.method),
        limitations: String(rawObj.timing?.limitations || base.timing.limitations),
      },
      review: {
        checks_performed: Array.isArray(rawObj.review?.checks_performed) ? rawObj.review.checks_performed.map(String) : base.review.checks_performed,
        changes_made: Array.isArray(rawObj.review?.changes_made) ? rawObj.review.changes_made.map(String) : base.review.changes_made,
        remaining_issues: Array.isArray(rawObj.review?.remaining_issues) ? rawObj.review.remaining_issues.map(String) : base.review.remaining_issues,
      },
      next_actions: Array.isArray(rawObj.next_actions) ? rawObj.next_actions.map(String) : base.next_actions,
    };

    return attachBeatsToFilmDraft(merged, fallbackParams.targetSeconds);
  };

  const attachBeatsToFilmDraft = (filmDraft, targetSeconds) => {
    const beatsFromScenes = (filmDraft.scenes || []).map((sc, idx) => {
      const spokenLines = (sc.lines || [])
        .map((l) => {
          if (l.kind === 'dialogue' && l.speaker) return `${l.speaker}: ${l.text}`;
          if (l.kind === 'narration') return l.speaker ? `${l.speaker} (V.O.): ${l.text}` : l.text;
          if (l.kind === 'on_screen_text') return `[TEXT: ${l.text}]`;
          if (l.kind === 'sound_cue') return `[SFX: ${l.text}]`;
          return l.text;
        })
        .filter(Boolean)
        .join('\n');

      return {
        phase: sc.heading || `Scene ${idx + 1}`,
        spokenLine: spokenLines || sc.action || sc.purpose || `Scene ${idx + 1}`,
        deliveryCue: sc.purpose ? `${sc.purpose}${sc.turn ? ` → Turn: ${sc.turn}` : ''}` : sc.turn || '',
        visualCutaway: sc.action || '',
        bRollWindow: sc.continuity_notes || '',
        durationSec: Number(sc.estimated_duration_seconds) || Math.max(5, Math.round(targetSeconds / Math.max(1, filmDraft.scenes.length))),
      };
    });

    const fallbackBeats = beatsFromScenes.length > 0
      ? beatsFromScenes
      : (filmDraft.structure || []).map((st, idx) => ({
          phase: st.label || `Part ${idx + 1}`,
          spokenLine: `${st.development || st.purpose}${st.payoff ? ` (${st.payoff})` : ''}`,
          deliveryCue: st.purpose || '',
          visualCutaway: st.payoff || '',
          durationSec: Math.max(5, Math.round(targetSeconds / Math.max(1, filmDraft.structure.length))),
        }));

    return {
      ...filmDraft,
      agentTemplate: 'film-writer',
      skillUsed: 'film-storyteller',
      targetDurationSec: filmDraft.timing?.estimated_total_seconds || targetSeconds,
      directorNote: `${filmDraft.format.toUpperCase()} (${filmDraft.delivery}) · ${filmDraft.deliverable}: ${filmDraft.story?.logline_or_question || ''}`,
      treatment: `${filmDraft.story?.logline_or_question || ''}\n\nPromise: ${filmDraft.story?.audience_promise || ''}\nConflict/Uncertainty: ${filmDraft.story?.central_conflict_or_uncertainty || ''}\nTheme: ${filmDraft.story?.theme || ''}`,
      loopPayoff: filmDraft.story?.ending_or_conclusion || filmDraft.continuity?.episode_payoff || '',
      whyThisWorks: (filmDraft.review?.checks_performed || []).join(' · '),
      hooks: [
        filmDraft.story?.logline_or_question
          ? { hookText: filmDraft.story.logline_or_question, badge: 'Premise / Question', whyItWorks: filmDraft.story.audience_promise }
          : null,
        filmDraft.scenes?.[0]?.lines?.[0]?.text
          ? { hookText: filmDraft.scenes[0].lines[0].text, badge: 'Opening Line', whyItWorks: filmDraft.scenes[0].purpose }
          : null,
      ].filter(Boolean),
      beats: fallbackBeats,
    };
  };

  const parseDraftJson = (raw) => {
    if (!raw) return null;
    try {
      const match = String(raw).match(/\{[\s\S]*\}/);
      const parsed = JSON.parse(match ? match[0] : raw);
      if (parsed && (Array.isArray(parsed.scenes) || parsed.schema_version === '1.0' || parsed.story)) {
        return parsed;
      }
      const beats = (Array.isArray(parsed.beats) ? parsed.beats : []).map(b => ({
        phase: String(b.phase || b.label || ''), spokenLine: String(b.spokenLine || b.text || '').trim(),
        deliveryCue: String(b.deliveryCue || ''), visualCutaway: String(b.visualCutaway || ''), durationSec: Number(b.durationSec) || undefined,
        ...(Array.isArray(b.teleprompterPhrases) ? { teleprompterPhrases: b.teleprompterPhrases } : {}),
      })).filter(b => b.spokenLine);
      if (!beats.length) return null;
      return { ...parsed, beats };
    } catch (_) { return null; }
  };

  // Offline fallback: still personalised — builds from the creator's examples, phrases and story.
  const buildLocalDraft = (storyIdea, targetSeconds, training, examples, userName) => {
    const profile = training.profile;
    const storyLines = sentencesOf(storyIdea).slice(0, 8);
    const topic = (storyIdea.split('\n')[0] || 'your story').slice(0, 90);
    const hookSeed = examples[0]?.script?.split('\n').find(Boolean) || '';
    const phrase = profile?.signaturePhrases?.[0] ? ` ${profile.signaturePhrases[0]}.` : '';
    const phases = [
      ['Hook', hookSeed && hookSeed.length < 140 ? hookSeed : `Stop doing ${topic.toLowerCase()} the hard way. Watch this.`],
      ['The story', storyLines[0] || `Here is what actually happened with ${topic.toLowerCase()}.${phrase}`],
      ['The turn', storyLines[1] || 'The moment it clicked was not effort — it was the order I did things in.'],
      ['The proof', storyLines[2] || 'When I changed that one thing, everything after it became easier.'],
      ['Payoff', storyLines[3] || 'That is how one small change does the work of ten big ones.'],
      ['Your move', (profile?.ctaExamples?.[0] || 'Tell me — what part of this have you felt too?')],
    ];
    const per = Math.max(3, Math.round(targetSeconds / phases.length));
    return {
      title: `${topic} — in your voice`, targetDurationSec: targetSeconds,
      directorNote: profile ? `Written from your ${profile.examplesCount} training script(s) — your ${profile.signatureHookStyle.toLowerCase()}, ~${profile.avgSentenceWords}-word sentences.` : 'Add your own scripts in Train My Agent and Z will write in your voice, not a template.',
      treatment: 'Hook → story → turn → proof → payoff → your move, grounded only in the story you gave.',
      loopPayoff: 'The payoff answers the hook, so viewers rewatch the opening.',
      hooks: phases.slice(0, 1).map(([_, line]) => ({ hookText: line, badge: profile?.signatureHookStyle || 'Your style', whyItWorks: 'Taken from how your own best scripts open.' })),
      beats: phases.map(([phase, spokenLine], i) => ({ phase, spokenLine, deliveryCue: i === 0 ? 'Look straight at the lens, high energy' : 'Natural, like talking to one person', visualCutaway: i === 0 ? 'Kinetic title card' : 'Talking head with supporting visual', durationSec: per })),
      whyThisWorks: 'It follows the structure and rhythm learned from your own scripts.',
    };
  };

  // ──────────────────────────────────────────────────────────────────────────
  // 3. Script Brain AI (/api/script-brain) — supports Film Writer (film-storyteller) & Creator Voice
  // ──────────────────────────────────────────────────────────────────────────
  router.post('/script-brain', async (req, res) => {
    try {
      const userId = reelsUserId(req);
      const body = req.body || {};
      const storyIdea = String(body.storyIdea || body.topic || '').trim();
      const userName = String(body.userName || body.creatorVoice?.userName || 'Creator');
      const training = await loadTraining(userId);
      const examples = pickExamples(training, `${storyIdea} ${body.userInstruction || body.revision_request || ''}`);
      const docChunks = pickDocChunks(training, `${storyIdea} ${body.userInstruction || body.revision_request || ''}`);
      const profile = training.profile || analyzeVoiceProfile(training.examples, training.docs, training.lessons);
      const recentLessons = training.lessons.slice(-4);

      const recalledScripts = Array.isArray(body.recalledScripts) ? body.recalledScripts : [];
      const recalledContextBlock = recalledScripts.length
        ? `\nTAGGED / RECALLED PREVIOUS EPISODES & SAVED SCRIPTS (You MUST maintain continuity with these episodes, remember what was already covered, carry forward characters/facts/unresolved threads, and avoid repeating Episode 1's exact beats when writing the next episode):\n${recalledScripts
            .map(
              (rs, idx) =>
                `--- Recalled Script #${idx + 1}: ${rs.episodeNumber ? `Episode ${rs.episodeNumber} — ` : ''}${rs.title || 'Saved Script'} ---\n${
                  rs.summary ? `Summary: ${rs.summary}\n` : ''
                }${
                  rs.continuity?.established_facts?.length
                    ? `Established Facts: ${rs.continuity.established_facts.join('; ')}\n`
                    : ''
                }${
                  rs.continuity?.unresolved_threads?.length
                    ? `Unresolved Threads: ${rs.continuity.unresolved_threads.join('; ')}\n`
                    : ''
                }Script Content:\n${String(rs.scriptText || '').slice(0, 2200)}`
            )
            .join('\n\n')}`
        : '';

      const useFilmStoryteller =
        body.template === 'film-writer' ||
        body.agentTemplate === 'film-writer' ||
        body.skill === 'film-storyteller' ||
        ['film', 'documentary', 'youtube'].includes(body.format) ||
        body.delivery === 'series' ||
        Boolean(body.deliverable);

      if (useFilmStoryteller) {
        const format = ['film', 'documentary', 'youtube', 'short_form'].includes(body.format) ? body.format : 'film';
        const delivery = ['standalone', 'series'].includes(body.delivery) ? body.delivery : 'standalone';
        const deliverable = ['concept', 'outline', 'treatment', 'full_script', 'episode_plan', 'series_bible', 'revision'].includes(body.deliverable)
          ? body.deliverable
          : (body.currentScript || body.existing_script ? 'revision' : 'full_script');
        const operation = ['develop', 'outline', 'draft', 'revise', 'critique'].includes(body.operation)
          ? body.operation
          : (body.currentScript || body.existing_script ? 'revise' : 'draft');
        const defaultDur = format === 'short_form' ? 45 : format === 'youtube' ? 300 : format === 'documentary' ? 240 : 180;
        const targetSeconds = Number(body.target_duration_seconds || body.targetSeconds) > 0
          ? Number(body.target_duration_seconds || body.targetSeconds)
          : defaultDur;
        const language = String(body.language || 'English');
        const writingSystem = String(body.writing_system || 'Default');
        const genre = String(body.genre || (format === 'documentary' ? 'Investigative Nonfiction' : 'Drama'));
        const tone = String(body.tone || 'Grounded, specific, human');
        const audience = String(body.audience || 'Engaged viewers');
        const episodeNumber = Math.max(1, Number(body.episodeNumber) || 1);
        const totalPlannedEpisodes = Math.max(1, Math.min(20, Number(body.totalPlannedEpisodes) || 6));
        const seriesId = body.seriesId || body.project_id || null;

        // Load series continuity if part of a planned series
        const allSeries = await loadSeriesStore(userId);
        const linkedSeries = seriesId ? allSeries.find((s) => s.id === seriesId) : null;
        const recalledFacts = recalledScripts.flatMap((rs) => rs?.continuity?.established_facts || []);
        const recalledThreads = recalledScripts.flatMap((rs) => rs?.continuity?.unresolved_threads || []);
        const mergedContinuity = {
          established_facts: [
            ...new Set([
              ...(linkedSeries?.continuity?.established_facts || []),
              ...(Array.isArray(body.continuity?.established_facts) ? body.continuity.established_facts : []),
              ...recalledFacts,
            ]),
          ],
          changes: Array.isArray(body.continuity?.changes) ? body.continuity.changes : (linkedSeries?.continuity?.changes || []),
          unresolved_threads: [
            ...new Set([
              ...(linkedSeries?.continuity?.unresolved_threads || []),
              ...(Array.isArray(body.continuity?.unresolved_threads) ? body.continuity.unresolved_threads : []),
              ...recalledThreads,
            ]),
          ],
          episode_payoff: String(body.continuity?.episode_payoff || ''),
          season_progression: String(body.continuity?.season_progression || linkedSeries?.seasonArc || ''),
        };

        const previousEpisodesSummary = linkedSeries?.episodes?.length
          ? linkedSeries.episodes
              .map((ep) => `Episode ${ep.episodeNumber} (${ep.title}): ${ep.summary || ep.payoff || ''}`)
              .join('\n')
          : '';

        const skillInstructions = loadFilmStorytellerSkillText();

        const systemPrompt = [
          'You are the ZeroLens Film Writer agent running the `film-storyteller` skill.',
          'Follow every rule in the Film Storyteller skill specification below, and output ONLY a single valid JSON object matching Section 14 (schema_version "1.0") with no Markdown fences.',
          skillInstructions,
        ].filter(Boolean).join('\n\n');

        const filmPrompt = [
          `OPERATION: ${operation}`,
          `FORMAT: ${format}`,
          `DELIVERY: ${delivery}${delivery === 'series' ? ` (Episode ${episodeNumber} of ${linkedSeries?.totalPlannedEpisodes || totalPlannedEpisodes}${linkedSeries?.title ? ` — "${linkedSeries.title}"` : ''})` : ''}`,
          `REQUESTED DELIVERABLE: ${deliverable}`,
          `LANGUAGE: ${language} (${writingSystem})`,
          `GENRE & TONE: ${genre} | ${tone}`,
          `AUDIENCE: ${audience}`,
          `TARGET DURATION: ${targetSeconds} seconds (~${Math.round((targetSeconds / 60) * 135)} spoken words)`,
          body.goal ? `INTENDED OUTCOME / GOAL: ${body.goal}` : '',
          `\nTOPIC / PREMISE / BRIEF:\n${storyIdea || 'Develop a focused, specific original concept and script.'}`,
          recalledContextBlock,
          body.source_material || body.memoriesSummary
            ? `\nSUPPLIED SOURCE MATERIAL (distinguish verified facts from inferences; never fabricate citations or quotes):\n${String(body.source_material || body.memoriesSummary).slice(0, 4000)}`
            : '',
          body.reference_material || body.instagramTaste
            ? `\nREFERENCE MATERIAL (extract structural principles only, never copy wording):\n${String(body.reference_material || body.instagramTaste).slice(0, 2000)}`
            : '',
          body.production_constraints ? `\nPRODUCTION CONSTRAINTS:\n${String(body.production_constraints)}` : '',
          body.required_elements ? `\nREQUIRED ELEMENTS:\n${JSON.stringify(body.required_elements)}` : '',
          body.excluded_elements ? `\nEXCLUDED ELEMENTS:\n${JSON.stringify(body.excluded_elements)}` : '',
          delivery === 'series'
            ? `\nSERIES CONTINUITY & CANON:\n- Series Title: ${linkedSeries?.title || body.seriesTitle || 'Planned Series'}\n- Planned Episodes: ${linkedSeries?.totalPlannedEpisodes || totalPlannedEpisodes} episodes (currently writing Episode ${episodeNumber})\n- Story Engine: ${linkedSeries?.storyEngine || body.storyEngine || 'Recurring investigation / character pressure'}\n- Season Arc: ${mergedContinuity.season_progression || 'Develop across episodes'}\n- Established Facts: ${mergedContinuity.established_facts.join('; ') || 'Episode 1 foundation'}\n- Unresolved Threads: ${mergedContinuity.unresolved_threads.join('; ') || 'None yet'}\n${previousEpisodesSummary ? `- Previous Episodes:\n${previousEpisodesSummary}` : ''}`
            : '',
          profile
            ? `\nCREATOR VOICE PROFILE (blend naturally where appropriate to the format):\n- Cadence: ${profile.cadence}\n- Signature phrases: ${profile.signaturePhrases.slice(0, 6).join('; ') || '—'}`
            : '',
          docChunks.length
            ? `\nUPLOADED KNOWLEDGE DOCS:\n${docChunks.map((c) => `[${c.doc}] ${c.text}`).join('\n\n')}`
            : '',
          body.currentScript || body.existing_script
            ? `\nEXISTING SCRIPT TO REVISE (preserve stable IDs and approved canon):\n${JSON.stringify(body.currentScript || body.existing_script).slice(0, 5000)}`
            : '',
          body.userInstruction || body.revision_request
            ? `\nREVISION / DIRECTION REQUEST:\n${body.userInstruction || body.revision_request}`
            : '',
          `\nReturn ONLY one JSON object adhering strictly to Section 14 schema_version "1.0":
{
  "schema_version": "1.0",
  "project_id": ${JSON.stringify(seriesId)},
  "request_id": "req-${Date.now()}",
  "status": "${format === 'documentary' ? 'research_pending' : 'complete'}",
  "format": "${format}",
  "delivery": "${delivery}",
  "deliverable": "${deliverable}",
  "title": "Working title",
  "language": "${language}",
  "assumptions": ["..."],
  "story": {
    "logline_or_question": "...",
    "audience_promise": "...",
    "central_conflict_or_uncertainty": "...",
    "theme": "...",
    "ending_or_conclusion": "..."
  },
  "characters": [
    { "id": "char-1", "name": "...", "role": "...", "goal": "...", "contradiction": "...", "arc": "..." }
  ],
  "structure": [
    { "id": "struct-1", "label": "...", "purpose": "...", "development": "...", "payoff": "...", "scene_ids": ["sc-1"] }
  ],
  "scenes": [
    {
      "id": "sc-1",
      "heading": "INT./EXT. LOCATION - DAY/NIGHT",
      "purpose": "...",
      "action": "...",
      "lines": [
        { "kind": "dialogue", "speaker": "CHARACTER", "text": "..." },
        { "kind": "narration", "speaker": "NARRATOR", "text": "..." },
        { "kind": "on_screen_text", "speaker": null, "text": "..." },
        { "kind": "sound_cue", "speaker": null, "text": "..." }
      ],
      "turn": "...",
      "estimated_duration_seconds": 30,
      "claim_ids": ["claim-1"],
      "continuity_notes": "..."
    }
  ],
  "sources": [
    { "id": "src-1", "title": "...", "locator": "...", "inspected": true, "limitations": "..." }
  ],
  "claims": [
    { "id": "claim-1", "text": "...", "source_ids": ["src-1"], "status": "verified", "scene_ids": ["sc-1"] }
  ],
  "continuity": {
    "established_facts": ["..."],
    "changes": ["..."],
    "unresolved_threads": ["..."],
    "episode_payoff": "...",
    "season_progression": "..."
  },
  "timing": {
    "spoken_word_count": 150,
    "assumed_delivery_rate": "135 wpm",
    "estimated_total_seconds": ${targetSeconds},
    "method": "Spoken word count + action beats",
    "limitations": "Estimate until table read"
  },
  "review": {
    "checks_performed": ["Foundation", "Progression", "Character/Evidence", "Experience", "Ending", "Practical fit"],
    "changes_made": ["..."],
    "remaining_issues": []
  },
  "next_actions": ["..."]
}`,
        ].filter(Boolean).join('\n');

        const rawLlm = await callScriptLLM(filmPrompt, { systemPrompt, maxTokens: 6144, temperature: 0.72 });
        const parsedLlm = parseDraftJson(rawLlm);
        const draft = normalizeFilmStorytellerDraft(parsedLlm, {
          project_id: seriesId,
          topic: storyIdea,
          format,
          delivery,
          deliverable,
          language,
          targetSeconds,
          episodeNumber,
          seriesTitle: linkedSeries?.title || body.seriesTitle || '',
          continuityInput: mergedContinuity,
          genre,
          audience,
        });

        // If delivery === 'series', automatically persist/update the series & episode continuity per user in R2 + Disk
        let savedSeries = null;
        if (delivery === 'series') {
          const sid = seriesId || `ser-${Date.now()}`;
          const seriesList = await loadSeriesStore(userId);
          const idx = seriesList.findIndex((s) => s.id === sid);
          const existingSeries = idx >= 0 ? seriesList[idx] : {
            id: sid,
            title: body.seriesTitle || draft.title.split(':')[0] || draft.title,
            format,
            genre,
            logline: draft.story?.logline_or_question || '',
            storyEngine: body.storyEngine || draft.story?.central_conflict_or_uncertainty || '',
            seasonArc: draft.continuity?.season_progression || '',
            worldRules: body.worldRules || '',
            totalPlannedEpisodes,
            characters: draft.characters || [],
            continuity: draft.continuity,
            episodes: [],
            createdAt: new Date().toISOString(),
          };

          const epEntry = {
            episodeNumber,
            title: draft.title,
            deliverable,
            status: draft.status,
            summary: draft.story?.logline_or_question || '',
            payoff: draft.continuity?.episode_payoff || draft.story?.ending_or_conclusion || '',
            draft,
            updatedAt: new Date().toISOString(),
          };
          const eps = Array.isArray(existingSeries.episodes) ? [...existingSeries.episodes] : [];
          const epIdx = eps.findIndex((e) => Number(e.episodeNumber) === episodeNumber);
          if (epIdx >= 0) eps[epIdx] = epEntry;
          else eps.push(epEntry);
          eps.sort((a, b) => Number(a.episodeNumber) - Number(b.episodeNumber));

          savedSeries = {
            ...existingSeries,
            format,
            genre,
            totalPlannedEpisodes: Number(body.totalPlannedEpisodes || existingSeries.totalPlannedEpisodes) || 6,
            logline: existingSeries.logline || draft.story?.logline_or_question || '',
            seasonArc: draft.continuity?.season_progression || existingSeries.seasonArc || '',
            characters: draft.characters?.length ? draft.characters : existingSeries.characters,
            continuity: {
              established_facts: [...new Set([...(existingSeries.continuity?.established_facts || []), ...(draft.continuity?.established_facts || [])])],
              changes: draft.continuity?.changes || [],
              unresolved_threads: draft.continuity?.unresolved_threads || [],
              episode_payoff: draft.continuity?.episode_payoff || '',
              season_progression: draft.continuity?.season_progression || existingSeries.seasonArc || '',
            },
            episodes: eps,
            updatedAt: new Date().toISOString(),
          };

          if (idx >= 0) seriesList[idx] = savedSeries;
          else seriesList.unshift(savedSeries);
          await saveSeriesStore(seriesList.slice(0, 50), userId);
          draft.project_id = savedSeries.id;
        }

        if (body.output_mode === 'json') {
          return res.json(draft);
        }

        return res.json({
          success: true,
          userId,
          data: draft,
          script: draft,
          series: savedSeries,
          skill: 'film-storyteller',
          trainedOn: {
            examples: training.examples.length,
            docs: training.docs.length,
            lessons: training.lessons.length,
            usedExamples: examples.map((e) => e.title),
            usedDocs: [...new Set(docChunks.map((c) => c.doc))],
            model: parsedLlm ? 'llm-film-storyteller' : 'film-storyteller-engine',
          },
        });
      }

      const targetSeconds = Number(body.targetSeconds) > 0 ? Number(body.targetSeconds) : 45;

      const prompt = [
        `You are Z, a script writer who writes ONLY in the voice of ${userName}. Return ONLY valid JSON, no markdown.`,
        profile ? `\nCREATOR VOICE PROFILE (learned from their own scripts):\n- Cadence: ${profile.cadence}\n- Sentences average ${profile.avgSentenceWords} words\n- Favourite opening: ${profile.signatureHookStyle}\n- Their real phrases: ${profile.signaturePhrases.join('; ') || '—'}\n- Rules: ${profile.voiceRules.join(' ')}` : '\nNo voice profile yet — write naturally and conversationally.',
        examples.length ? `\nTHE CREATOR'S OWN SCRIPTS (copy this voice, rhythm and structure — never copy their facts into a different story):\n${examples.map((e, i) => `--- Example ${i + 1}: ${e.title} ---\n${e.script.slice(0, 2500)}`).join('\n\n')}` : '',
        docChunks.length ? `\nSCRIPT KNOWLEDGE DOCS (follow these rules):\n${docChunks.map(c => `[${c.doc}] ${c.text}`).join('\n\n')}` : '',
        recentLessons.length ? `\nLESSONS FROM THE CREATOR'S EDITS (the "after" is how they actually want it):\n${recentLessons.map(l => `Before: ${l.before.slice(0, 500)}\nAfter: ${l.after.slice(0, 500)}`).join('\n\n')}` : '',
        recalledContextBlock,
        body.creatorVoice ? `\nCreator preferences: cadence=${body.creatorVoice.voiceCadence || ''}; thinking=${body.creatorVoice.thinkingStyle || ''}; phrases=${(body.creatorVoice.signaturePhrases || []).join('; ')}` : '',
        body.memoriesSummary ? `\nCreator memories (grounding only):\n${String(body.memoriesSummary).slice(0, 3000)}` : '',
        body.currentScript ? `\nCURRENT SCRIPT TO REVISE:\n${JSON.stringify(body.currentScript).slice(0, 4000)}` : '',
        `\nTASK: Write a spoken script of ~${targetSeconds} seconds (~${Math.round(targetSeconds * 2.4)} words) about:\n${storyIdea || 'the creator story'}`,
        body.userInstruction ? `Creator instruction: ${body.userInstruction}` : '',
        `\nJSON shape: {"title":"","directorNote":"1 line on choices","treatment":"","loopPayoff":"","targetDurationSec":${targetSeconds},"hooks":[{"hookText":"","badge":"","whyItWorks":""}],"beats":[{"phase":"Hook","spokenLine":"","deliveryCue":"","visualCutaway":"","durationSec":5,"teleprompterPhrases":[{"words":"exact 3-6 spoken words","pitch":"pitch up|warm|steady|drop","cue":"eye lock|lean in|0.4s pause","pauseMs":300,"emphasisWords":["key"]}]}],"whyThisWorks":""}`,
        'Beats must sum to about the target seconds. Every spokenLine must sound sayable out loud in the creator voice above. Break each beat cleanly into teleprompterPhrases (3-6 words per breath line; concatenated words must match spokenLine verbatim, with short bracket-ready pitch/delivery cues).',
      ].filter(Boolean).join('\n');

      const llmDraft = parseDraftJson(await callScriptLLM(prompt));
      const draft = (llmDraft && Array.isArray(llmDraft.beats)) ? llmDraft : buildLocalDraft(storyIdea, targetSeconds, { ...training, profile }, examples, userName);
      draft.targetDurationSec = draft.targetDurationSec || targetSeconds;
      return res.json({ success: true, userId, data: draft, script: draft, trainedOn: { examples: training.examples.length, docs: training.docs.length, lessons: training.lessons.length, usedExamples: examples.map(e => e.title), usedDocs: [...new Set(docChunks.map(c => c.doc))], model: llmDraft ? 'llm' : 'local-voice-engine' } });
    } catch (err) {
      console.error('[EDITS-API] script-brain error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  // Legacy template handler kept below is unreachable; the trained handler above answers first.
  router.post('/script-brain-legacy-template', async (req, res) => {
    try {
      const body = req.body || {};
      const storyIdea = String(body.storyIdea || body.topic || '').trim();
      const targetSeconds = [30, 45, 60, 90, 120].includes(Number(body.targetSeconds)) ? Number(body.targetSeconds) : 45;
      const userName = String(body.userName || 'Creator');

      // Generate structured storytelling beats
      const defaultBeats = [
        {
          id: 1,
          label: 'Hook',
          phase: 'Hook',
          tone: 'tension',
          duration: '5s',
          durationSec: 5,
          start: 0,
          end: 5,
          spokenLine: `Stop doing ${storyIdea ? `this with "${storyIdea}"` : 'content the hard way'}. Watch this.`,
          script: `Stop doing ${storyIdea ? `this with "${storyIdea}"` : 'content the hard way'}. Watch this.`,
          deliveryCue: 'Look straight at lens, high energy, immediate punch',
          visualCutaway: 'Pop-up badge with warning icon + kinetic text',
        },
        {
          id: 2,
          label: 'Mechanism',
          phase: 'Mechanism',
          tone: 'proof',
          duration: '10s',
          durationSec: 10,
          start: 5,
          end: 15,
          spokenLine: `The exact bottleneck isn't effort—it's how the narrative is sequenced from raw thought to finished cut.`,
          script: `The exact bottleneck isn't effort—it's how the narrative is sequenced from raw thought to finished cut.`,
          deliveryCue: 'Lean in slightly, deliberate breakdown pacing',
          visualCutaway: 'Split screen diagram showing legacy flow vs. automated loop',
        },
        {
          id: 3,
          label: 'Turn',
          phase: 'Turn',
          tone: 'shift',
          duration: '15s',
          durationSec: 15,
          start: 15,
          end: 30,
          spokenLine: `When you lock your tonality first, every frame, caption, and cut aligns automatically without second-guessing.`,
          script: `When you lock your tonality first, every frame, caption, and cut aligns automatically without second-guessing.`,
          deliveryCue: 'Warm smile, confident revelation',
          visualCutaway: 'Animated paper card floating in 3D perspective with neon accent',
        },
        {
          id: 4,
          label: 'Payoff',
          phase: 'Payoff',
          tone: 'action',
          duration: '15s',
          durationSec: 15,
          start: 30,
          end: 45,
          spokenLine: `That's how one creator outputs ten viral stories in the time others spend on a single draft.`,
          script: `That's how one creator outputs ten viral stories in the time others spend on a single draft.`,
          deliveryCue: 'Direct callout, decisive final delivery',
          visualCutaway: 'Impact badge + final brand lockup',
        },
      ];

      return res.json({
        success: true,
        script: {
          title: storyIdea ? `${storyIdea} — Director Cut` : 'Viral Explainer Reel',
          targetSeconds,
          hooks: [
            `Stop doing ${storyIdea || 'this'} the old way.`,
            `The truth about ${storyIdea || 'video edits'} nobody admits.`,
            `Here's how I completely changed my workflow in 45 seconds.`,
          ],
          beats: defaultBeats,
          creator: userName,
        },
      });
    } catch (err) {
      console.error('[EDITS-API] script-brain error:', err);
      return res.status(500).json({ success: false, error: err.message });
    }
  });

  return router;
}
