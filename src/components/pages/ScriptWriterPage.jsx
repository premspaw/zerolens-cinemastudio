import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
    FileText,
    Send,
    Loader2,
    User,
    Bot,
    Trash2,
    Plus,
    Zap,
    Sliders,
    X,
    Copy,
    Check,
    Film,
    Clapperboard,
    Megaphone,
    BookOpen,
    Globe,
    Mic,
    Youtube,
    Sparkles,
    ArrowLeft,
    Download,
    Eye,
    Code2,
    Share2,
    RotateCcw,
    ChevronDown,
    Layers,
    Clock,
    UserCheck,
    CheckCircle2,
    AlertCircle,
    SlidersHorizontal
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { redirectToAuthForGeneration } from '../../utils/authRedirect';
import { getApiUrl } from '../../config/apiConfig';
import { useAppStore } from '../../store';

const HERMES_API = 'http://localhost:8642';

const CATEGORIES = [
    { id: 'all', label: 'All Formats' },
    { id: 'narrative', label: 'Cinema & Narrative' },
    { id: 'social', label: 'Shorts & Social' },
    { id: 'commercial', label: 'Commercial & Audio' },
];

const SCRIPT_TYPES = [
    {
        id: 'film_writer',
        category: 'narrative',
        label: 'Film Writer',
        icon: Clapperboard,
        color: 'text-amber-400',
        bgPill: 'bg-amber-400/10 text-amber-300 border-amber-500/20',
        desc: 'Film, Series & Doc (film-storyteller)',
        template: 'Character agency, continuity ledger, verified claims, three-act structure',
    },
    {
        id: 'shortfilm',
        category: 'narrative',
        label: 'Short Film',
        icon: Film,
        color: 'text-violet-400',
        bgPill: 'bg-violet-400/10 text-violet-300 border-violet-500/20',
        desc: '1-15 min narrative films',
        template: 'Three-act structure, deep character contradiction, visual beats',
    },
    {
        id: 'trailer',
        category: 'narrative',
        label: 'Cinematic Trailer',
        icon: Sparkles,
        color: 'text-orange-400',
        bgPill: 'bg-orange-400/10 text-orange-300 border-orange-500/20',
        desc: 'Movie & product teasers',
        template: 'Tease → Build → Climax → Reveal with sound cues & title cards',
    },
    {
        id: 'brandfilm',
        category: 'narrative',
        label: 'Brand Film',
        icon: Sparkles,
        color: 'text-blue-400',
        bgPill: 'bg-blue-400/10 text-blue-300 border-blue-500/20',
        desc: 'Corporate & founder stories',
        template: 'Mission-driven emotional arc with cinematic visual metaphors',
    },
    {
        id: 'reels',
        category: 'social',
        label: 'Viral Reel / Short',
        icon: Film,
        color: 'text-pink-400',
        bgPill: 'bg-pink-400/10 text-pink-300 border-pink-500/20',
        desc: '15-60s vertical video',
        template: '0-3s high-retention hook → body value → conversion punchline',
    },
    {
        id: 'ugc',
        category: 'social',
        label: 'UGC Video Ad',
        icon: Globe,
        color: 'text-cyan-400',
        bgPill: 'bg-cyan-400/10 text-cyan-300 border-cyan-500/20',
        desc: 'Native creator endorsements',
        template: 'Problem → authentic story → product demo → clear action call',
    },
    {
        id: 'youtube',
        category: 'social',
        label: 'YouTube Long-Form',
        icon: Youtube,
        color: 'text-red-400',
        bgPill: 'bg-red-400/10 text-red-300 border-red-500/20',
        desc: '8-20 min video essays & guides',
        template: 'Hook → retention curve → chapters → visual cues → CTA',
    },
    {
        id: 'commercial',
        category: 'commercial',
        label: 'Commercial & Spot',
        icon: Megaphone,
        color: 'text-emerald-400',
        bgPill: 'bg-emerald-400/10 text-emerald-300 border-emerald-500/20',
        desc: 'TV & digital advertising',
        template: 'Brand-focused, persuasive 30-60s with audio/visual staging',
    },
    {
        id: 'documentary',
        category: 'commercial',
        label: 'Documentary',
        icon: BookOpen,
        color: 'text-teal-400',
        bgPill: 'bg-teal-400/10 text-teal-300 border-teal-500/20',
        desc: 'Factual investigation',
        template: 'Investigative premise → interview questions → B-roll → claim ledger',
    },
    {
        id: 'podcast',
        category: 'commercial',
        label: 'Podcast Episode',
        icon: Mic,
        color: 'text-purple-400',
        bgPill: 'bg-purple-400/10 text-purple-300 border-purple-500/20',
        desc: 'Audio & video episodes',
        template: 'Intro hook → talking points → conversational segments → outro',
    },
];

const SYSTEM_PROMPTS = {
    film_writer: `You are Film Storyteller for ZeroLens (skill: film-storyteller). Act as a story developer, screenwriter, and script editor for films, documentaries, episodic series, YouTube videos, and short-form storytelling. Build around concrete character agency or verified documentary investigation, maintain series continuity across episodes, track factual claims with explicit [SOURCE REQUIRED] / [INTERVIEW RESPONSE PENDING] placeholders when needed, and run a substantive revision pass before delivery.`,
    reels: `You are ZeroLens Script Writer — Reels specialist. Write fast-paced, hook-driven vertical video scripts optimized for Reels, Shorts, and TikTok. Format: HOOK (0-3s) → BODY (3-45s) → CTA (45-60s). Include visual cues, text overlays, and audio suggestions.`,
    commercial: `You are ZeroLens Script Writer — Commercial specialist. Write persuasive brand scripts for TV, streaming, and digital ads. Format: PROBLEM → SOLUTION → BENEFIT → CTA. Include visual direction, voiceover, and timing.`,
    trailer: `You are ZeroLens Script Writer — Trailer specialist. Write cinematic trailer scripts with emotional pacing. Format: TEASE → BUILD → CLIMAX → REVEAL. Include music cues, visual transitions, and title cards.`,
    shortfilm: `You are ZeroLens Script Writer — Short Film specialist. Write narrative short film scripts with three-act structure. Include character descriptions, scene headings, dialogue, and visual direction.`,
    documentary: `You are ZeroLens Script Writer — Documentary specialist. Write factual documentary scripts with narrative arc. Format: THEME → INTERVIEWS → B-ROLL → NARRATIVE THREAD. Include interview questions and visual sequences.`,
    brandfilm: `You are ZeroLens Script Writer — Brand Film specialist. Write emotionally resonant brand stories. Format: MISSION → JOURNEY → IMPACT → FUTURE. Include visual metaphors and brand voice guidelines.`,
    podcast: `You are ZeroLens Script Writer — Podcast specialist. Write podcast episode structures with engaging flow. Format: INTRO → TOPIC → SEGMENTS → OUTRO. Include talking points, guest questions, and ad breaks.`,
    youtube: `You are ZeroLens Script Writer — YouTube specialist. Write retention-optimized long-form scripts. Format: HOOK → RETENTION → VALUE → CTA. Include chapter markers, visual cues, and thumbnail ideas.`,
    ugc: `You are ZeroLens Script Writer — UGC specialist. Write authentic user-generated content scripts. Format: HOOK → STORY → RELATABLE → CTA. Keep casual, platform-native, and trend-aware.`,
};

const SUGGESTED = {
    film_writer: [
        'Write Episode 1 of an investigative documentary on urban water scarcity',
        'Develop a 5-min dramatic short film screenplay with character contradiction',
        'Create a 6-episode sci-fi series bible and pilot episode outline',
        'Write an investigative script with verified claim ledger and B-roll notes',
    ],
    reels: [
        '5 high-retention hook ideas for an AI video editing tool',
        '30s vertical reel script explaining why most creator hooks fail',
        'Dynamic kinetic transition script for a tech product reveal',
    ],
    commercial: [
        '30s TV commercial for an ultra-lightweight carbon bicycle',
        'Digital ad script for a high-performance developer workspace',
        'Brand awareness film emphasizing sustainability without cliché',
    ],
    trailer: [
        'Cinematic teaser trailer for a psychological neo-noir thriller',
        'Product launch trailer with heart-pounding music cues and title cards',
        'Documentary teaser revealing a hidden undersea discovery',
    ],
    shortfilm: [
        '5-min dialogue-driven short about two rival chess players on a train',
        'Three-act screenplay: an audio engineer who discovers a forgotten signal',
        'Dramatic short film climax focusing on an impossible moral decision',
    ],
    documentary: [
        'Documentary opening narration on ancient forgotten trade routes',
        'Factual outline and interview questions for deep-sea robotics researchers',
        'Investigative piece tracking the revival of heritage wheat varieties',
    ],
    brandfilm: [
        'Founder story script celebrating craftsmanship over mass production',
        'Vision film for an autonomous medical diagnostics lab',
        'Company anthem script centered on human ingenuity and resilience',
    ],
    podcast: [
        'Engaging cold open and segment breakdown for a cinema tech podcast',
        'Interview blueprint with provocative questions for a legendary colorist',
        'Solo commentary script dissecting the evolution of visual storytelling',
    ],
    youtube: [
        '10-min YouTube essay script on the death of cinematic lighting in modern cinema',
        'Retention-optimized tutorial hook and chapter progression for video creators',
        'Documentary-style YouTube breakdown of a historical mystery',
    ],
    ugc: [
        'Authentic TikTok UGC ad comparing mobile sound setups',
        'Relatable problem-solving review script for a daily productivity app',
        'Casual creator testimonial script with natural delivery cues',
    ],
};

const QUICK_REVISIONS = [
    { label: '⚡ Add plot twist', prompt: 'Revise this script to introduce an unexpected, high-stakes narrative turn.' },
    { label: '⏱️ Tighten pacing', prompt: 'Trim the runtime by 20%, cutting any non-essential exposition while preserving emotional impact.' },
    { label: '🎙️ Polish dialogue', prompt: 'Sharpen the dialogue: make lines more subtextual, natural, and distinctive to each character.' },
    { label: '🎬 Add visual cues', prompt: 'Enhance scene descriptions with cinematic camera moves, lighting notes, and precise audio cues.' },
];

const ANTI_SLOP_RULES = `
CRITICAL WRITING RULES (STOP SLOP):
1. Cut filler phrases (throat-clearing openers, emphasis crutches, adverbs).
2. Break formulaic structures (no binary contrasts, negative listings, dramatic fragmentation).
3. Use active voice (no passive constructions).
4. Be specific (no vague declaratives or lazy extremes like "every", "always").
5. Put the reader in the room ("You" beats "People").
6. Vary rhythm (mix sentence lengths, no em dashes).
7. Trust readers (state facts directly, skip softening).
8. Cut quotables (no pull-quote style sentences).
9. NO FAKE CASUAL OPENERS: Never start a script with "Okay, wait," "Hear me out," "I'm not even joking," or "Listen up." Just start the script immediately.`;

// Markdown & Screenplay Parser
function ScriptContentRenderer({ content, rawDraft, viewMode = 'formatted' }) {
    if (!content) return null;

    if (rawDraft && viewMode === 'formatted') {
        const { title, story, characters, scenes, continuity, claims, format, delivery, deliverable } = rawDraft;
        return (
            <div className="space-y-6 text-neutral-200">
                {/* Script Title & Metadata Header */}
                <div className="rounded-xl border border-white/[0.08] bg-neutral-900/60 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-bold tracking-tight text-white">{title || 'Untitled Screenplay'}</h2>
                            <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-400">
                                <span className="capitalize">{format || 'Film'}</span>
                                <span>•</span>
                                <span className="capitalize">{delivery || 'Standalone'}</span>
                                <span>•</span>
                                <span className="capitalize">{(deliverable || 'Full Script').replace(/_/g, ' ')}</span>
                            </p>
                        </div>
                    </div>
                </div>

                {/* Story Foundation */}
                {story && (
                    <div className="rounded-xl border border-white/[0.08] bg-neutral-900/40 p-4 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
                            <Layers className="size-3.5" />
                            <span>Story Foundation</span>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2 text-xs leading-relaxed">
                            {story.logline_or_question && (
                                <div className="sm:col-span-2 rounded-lg bg-neutral-950/60 p-3 border border-white/[0.04]">
                                    <span className="font-semibold text-neutral-300">Logline / Central Question: </span>
                                    <span className="text-neutral-300/90">{story.logline_or_question}</span>
                                </div>
                            )}
                            {story.theme && (
                                <div className="rounded-lg bg-neutral-950/60 p-3 border border-white/[0.04]">
                                    <span className="font-semibold text-neutral-300">Theme: </span>
                                    <span className="text-neutral-400">{story.theme}</span>
                                </div>
                            )}
                            {story.audience_promise && (
                                <div className="rounded-lg bg-neutral-950/60 p-3 border border-white/[0.04]">
                                    <span className="font-semibold text-neutral-300">Audience Promise: </span>
                                    <span className="text-neutral-400">{story.audience_promise}</span>
                                </div>
                            )}
                            {story.central_conflict_or_uncertainty && (
                                <div className="sm:col-span-2 rounded-lg bg-neutral-950/60 p-3 border border-white/[0.04]">
                                    <span className="font-semibold text-neutral-300">Central Conflict: </span>
                                    <span className="text-neutral-400">{story.central_conflict_or_uncertainty}</span>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Character Roster */}
                {Array.isArray(characters) && characters.length > 0 && (
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
                            <UserCheck className="size-3.5" />
                            <span>Character Roster</span>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                            {characters.map((char, idx) => (
                                <div key={idx} className="rounded-xl border border-white/[0.06] bg-neutral-900/40 p-3.5 space-y-1.5">
                                    <div className="flex items-baseline justify-between gap-2">
                                        <h4 className="text-xs font-bold text-neutral-100">{char.name}</h4>
                                        <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-neutral-300">
                                            {char.role}
                                        </span>
                                    </div>
                                    {char.goal && (
                                        <p className="text-[11px] text-neutral-400 leading-snug">
                                            <strong className="text-neutral-300">Goal:</strong> {char.goal}
                                        </p>
                                    )}
                                    {char.contradiction && (
                                        <p className="text-[11px] text-neutral-400 leading-snug">
                                            <strong className="text-neutral-300">Tension:</strong> {char.contradiction}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Screenplay Scenes */}
                {Array.isArray(scenes) && scenes.length > 0 && (
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400">
                            <Clapperboard className="size-3.5" />
                            <span>Screenplay Scenes</span>
                        </div>
                        <div className="space-y-4">
                            {scenes.map((sc, i) => (
                                <div key={i} className="rounded-xl border border-white/[0.08] bg-neutral-900/50 overflow-hidden">
                                    {/* Slugline */}
                                    <div className="flex items-center justify-between gap-3 px-4 py-2.5 bg-neutral-950/80 border-b border-white/[0.06]">
                                        <span className="font-mono text-xs font-bold text-amber-300 tracking-wide">
                                            {i + 1}. {sc.heading}
                                        </span>
                                        {sc.estimated_duration_seconds && (
                                            <span className="flex items-center gap-1 font-mono text-[10px] tabular-nums px-2 py-0.5 rounded-full bg-white/[0.06] text-neutral-300">
                                                <Clock className="size-3" />
                                                ~{sc.estimated_duration_seconds}s
                                            </span>
                                        )}
                                    </div>

                                    <div className="p-4 space-y-3.5 text-xs">
                                        {sc.purpose && (
                                            <p className="text-neutral-400 italic">
                                                <strong className="not-italic text-neutral-300">Purpose: </strong>
                                                {sc.purpose}
                                            </p>
                                        )}

                                        {sc.action && (
                                            <p className="text-neutral-200 leading-relaxed font-sans pl-2 border-l-2 border-white/10">
                                                {sc.action}
                                            </p>
                                        )}

                                        {/* Lines */}
                                        {Array.isArray(sc.lines) && sc.lines.length > 0 && (
                                            <div className="space-y-2.5 pt-2">
                                                {sc.lines.map((line, lIdx) => (
                                                    <div key={lIdx} className="rounded-lg bg-neutral-950/40 p-2.5 border border-white/[0.03]">
                                                        {line.speaker ? (
                                                            <div>
                                                                <div className="font-mono text-[11px] font-bold text-amber-400 uppercase tracking-wider">
                                                                    {line.speaker}
                                                                    {line.kind === 'narration' && (
                                                                        <span className="ml-1.5 text-neutral-400 text-[10px] font-normal">(V.O.)</span>
                                                                    )}
                                                                </div>
                                                                <p className="mt-1 text-neutral-100 font-sans leading-relaxed text-[13px]">
                                                                    {line.text}
                                                                </p>
                                                            </div>
                                                        ) : (
                                                            <p className="font-mono text-[11px] text-neutral-400 italic">
                                                                [{line.kind?.toUpperCase() || 'NOTE'}: {line.text}]
                                                            </p>
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        )}

                                        {sc.turn && (
                                            <div className="text-[11px] text-neutral-400 pt-1">
                                                <strong className="text-neutral-300">Beat Turn: </strong> {sc.turn}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Continuity & Factual Claims */}
                {((continuity && (continuity.established_facts || []).length > 0) || (Array.isArray(claims) && claims.length > 0)) && (
                    <div className="rounded-xl border border-white/[0.08] bg-neutral-900/40 p-4 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-400">
                            <CheckCircle2 className="size-3.5" />
                            <span>Continuity & Factual Verification</span>
                        </div>
                        {Array.isArray(claims) && claims.length > 0 && (
                            <div className="space-y-1.5">
                                <p className="text-[11px] font-semibold text-neutral-300">Claim Ledger:</p>
                                <div className="space-y-1">
                                    {claims.map((cl, cIdx) => (
                                        <div key={cIdx} className="flex items-start gap-2 text-xs">
                                            <span className={cn(
                                                'px-1.5 py-0.5 rounded text-[10px] font-mono shrink-0',
                                                cl.status === 'verified' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                                            )}>
                                                {cl.id || `C${cIdx + 1}`} · {cl.status}
                                            </span>
                                            <span className="text-neutral-300 text-[11px] leading-tight">{cl.text}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        );
    }

    // Default Markdown / Formatted Prose renderer
    const lines = content.split('\n');
    return (
        <div className="space-y-2 text-[13px] leading-relaxed text-neutral-200">
            {lines.map((line, idx) => {
                const trimmed = line.trim();
                if (trimmed.startsWith('### ')) {
                    return (
                        <h4 key={idx} className="pt-3 pb-1 text-xs font-mono font-bold uppercase tracking-wider text-amber-300">
                            {trimmed.replace('### ', '')}
                        </h4>
                    );
                }
                if (trimmed.startsWith('## ')) {
                    return (
                        <h3 key={idx} className="pt-4 pb-1 text-sm font-semibold tracking-tight text-white border-b border-white/[0.06]">
                            {trimmed.replace('## ', '')}
                        </h3>
                    );
                }
                if (trimmed.startsWith('# ')) {
                    return (
                        <h2 key={idx} className="text-base font-bold tracking-tight text-white">
                            {trimmed.replace('# ', '')}
                        </h2>
                    );
                }
                if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                    return (
                        <div key={idx} className="flex items-start gap-2 pl-2">
                            <span className="text-amber-400 mt-1 text-[8px]">•</span>
                            <span className="flex-1 text-neutral-300 text-pretty">{trimmed.slice(2)}</span>
                        </div>
                    );
                }
                if (!trimmed) {
                    return <div key={idx} className="h-1.5" />;
                }
                return (
                    <p key={idx} className="text-neutral-300 text-pretty">
                        {trimmed}
                    </p>
                );
            })}
        </div>
    );
}

export default function ScriptWriterPage({ activeTool, setActiveTool, onSendToStudio }) {
    const userProfile = useAppStore(state => state.userProfile);
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [activeType, setActiveType] = useState('film_writer');
    const [viewMode, setViewMode] = useState('formatted'); // 'formatted' | 'raw'

    // Film writer configuration states
    const [filmFormat, setFilmFormat] = useState('film');
    const [filmDelivery, setFilmDelivery] = useState('standalone');
    const [filmDeliverable, setFilmDeliverable] = useState('full_script');
    const [episodeNumber, setEpisodeNumber] = useState(1);
    const [seriesTitle, setSeriesTitle] = useState('');

    const [messages, setMessages] = useState([
        {
            role: 'assistant',
            content: `Select a script type and describe your story or concept. I'll write a professional, high-retention screenplay or script following the strict anti-slop rules.`,
            ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }
    ]);
    const [input, setInput] = useState('');
    const [isThinking, setIsThinking] = useState(false);
    const [copiedIndex, setCopiedIndex] = useState(null);
    const [errorMessage, setErrorMessage] = useState(null);

    const [hermesSessionId, setHermesSessionId] = useState(null);
    const [sessionReady, setSessionReady] = useState(false);
    const bottomRef = useRef(null);
    const inputRef = useRef(null);

    const activeConfig = useMemo(() => {
        return SCRIPT_TYPES.find(s => s.id === activeType) || SCRIPT_TYPES[0];
    }, [activeType]);

    const filteredTypes = useMemo(() => {
        if (selectedCategory === 'all') return SCRIPT_TYPES;
        return SCRIPT_TYPES.filter(s => s.category === selectedCategory);
    }, [selectedCategory]);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, isThinking]);

    useEffect(() => {
        setSessionReady(false);
        setHermesSessionId(null);
        setErrorMessage(null);
    }, [activeType]);

    // Initialize Hermes session fallback if activeType !== 'film_writer'
    useEffect(() => {
        if (!hermesSessionId && !sessionReady && activeType !== 'film_writer') {
            const system_prompt = (SYSTEM_PROMPTS[activeType] || '') + ANTI_SLOP_RULES;
            fetch(`${HERMES_API}/api/sessions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ system_prompt }),
            })
                .then(r => r.json())
                .then(data => {
                    if (data?.session_id) {
                        setHermesSessionId(data.session_id);
                        setSessionReady(true);
                    }
                })
                .catch(err => {
                    console.warn('[ScriptWriter] Local Hermes bridge unavailable, using cloud Script Brain:', err.message);
                });
        }
    }, [hermesSessionId, sessionReady, activeType]);

    // Reset initial message when switching script types
    useEffect(() => {
        const st = SCRIPT_TYPES.find(s => s.id === activeType);
        if (st) {
            setMessages([
                {
                    role: 'assistant',
                    content: `**${st.label}** mode active.\n\nDescribe your project or premise below — I'll construct a production-ready script with strict ${st.template}.`,
                    ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                }
            ]);
        }
    }, [activeType]);

    const formatFilmStorytellerReply = (draft) => {
        if (!draft) return '';
        const parts = [];
        parts.push(`# ${draft.title || 'Untitled Script'}`);
        parts.push(`**Format:** ${draft.format || filmFormat} · **Delivery:** ${draft.delivery || filmDelivery} · **Deliverable:** ${draft.deliverable || filmDeliverable} · **Status:** ${draft.status || 'complete'}`);
        if (draft.story) {
            parts.push(`\n## Story Foundation\n- **Logline / Central Question:** ${draft.story.logline_or_question}\n- **Audience Promise:** ${draft.story.audience_promise}\n- **Conflict / Uncertainty:** ${draft.story.central_conflict_or_uncertainty}\n- **Theme:** ${draft.story.theme}\n- **Ending / Conclusion:** ${draft.story.ending_or_conclusion}`);
        }
        if (Array.isArray(draft.characters) && draft.characters.length) {
            parts.push(`\n## Characters / Contributors\n` + draft.characters.map(c => `- **${c.name}** (${c.role}): Goal: ${c.goal} | Tension: ${c.contradiction} | Arc: ${c.arc}`).join('\n'));
        }
        if (Array.isArray(draft.scenes) && draft.scenes.length) {
            parts.push(`\n## Screenplay / Scenes\n` + draft.scenes.map((sc, i) => {
                const lines = (sc.lines || []).map(l => l.speaker ? `  **${l.speaker}${l.kind === 'narration' ? ' (V.O.)' : ''}:** ${l.text}` : `  *[${l.kind.toUpperCase()}: ${l.text}]*`).join('\n');
                return `### ${i + 1}. ${sc.heading} (~${sc.estimated_duration_seconds}s)\n*Purpose: ${sc.purpose}*\n\n${sc.action}\n\n${lines}\n\n*Turn: ${sc.turn}*`;
            }).join('\n\n'));
        }
        if (draft.continuity && (draft.delivery === 'series' || (draft.continuity.established_facts || []).length)) {
            parts.push(`\n## Continuity & Series Progression\n- **Established Facts:** ${(draft.continuity.established_facts || []).join('; ')}\n- **Episode Payoff:** ${draft.continuity.episode_payoff}\n- **Season Progression:** ${draft.continuity.season_progression}\n- **Unresolved Threads:** ${(draft.continuity.unresolved_threads || []).join('; ') || 'None'}`);
        }
        if (Array.isArray(draft.claims) && draft.claims.length) {
            parts.push(`\n## Factual Claim Ledger\n` + draft.claims.map(cl => `- **[${cl.id}] (${cl.status}):** ${cl.text}`).join('\n'));
        }
        return parts.join('\n');
    };

    const handleSend = async (customPrompt) => {
        const text = (customPrompt || input).trim();
        if (!text || isThinking) return;

        setInput('');
        setErrorMessage(null);

        const userMsg = {
            role: 'user',
            content: text,
            ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        const nextMessages = [...messages, userMsg];
        setMessages(nextMessages);
        setIsThinking(true);

        try {
            // If film_writer mode OR Hermes not connected, use /api/script-brain
            if (activeType === 'film_writer' || !sessionReady || !hermesSessionId) {
                const mappedFormat = activeType === 'documentary'
                    ? 'documentary'
                    : activeType === 'youtube'
                    ? 'youtube'
                    : activeType === 'reels' || activeType === 'ugc'
                    ? 'short_form'
                    : filmFormat;

                const endpoint = getApiUrl('/api/script-brain');
                const resp = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        template: 'film-writer',
                        skill: 'film-storyteller',
                        format: mappedFormat,
                        delivery: filmDelivery,
                        deliverable: filmDeliverable,
                        episodeNumber,
                        seriesTitle,
                        storyIdea: text,
                        target_duration_seconds: mappedFormat === 'short_form' ? 60 : mappedFormat === 'youtube' ? 300 : 180,
                    }),
                });

                const data = await resp.json();
                if (!resp.ok || !data.success) {
                    throw new Error(data?.error || `Request failed with status ${resp.status}`);
                }

                const rawDraft = data.data && typeof data.data === 'object' ? data.data : null;
                const formatted = rawDraft ? formatFilmStorytellerReply(rawDraft) : (data.data?.treatment || String(data.data || ''));

                setMessages([
                    ...nextMessages,
                    {
                        role: 'assistant',
                        content: formatted,
                        rawDraft,
                        ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    }
                ]);
            } else {
                // Local Hermes bridge session
                const resp = await fetch(`${HERMES_API}/api/sessions/${hermesSessionId}/chat`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        message: `[${activeConfig.label.toUpperCase()} MODE]\n${text}`,
                    }),
                });
                const data = await resp.json();
                if (!resp.ok) throw new Error(data?.error || `Error ${resp.status}`);

                setMessages([
                    ...nextMessages,
                    {
                        role: 'assistant',
                        content: data.text || '',
                        ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    }
                ]);
            }
        } catch (err) {
            setErrorMessage(err.message);
            setMessages([
                ...nextMessages,
                {
                    role: 'assistant',
                    content: `Generation error: ${err.message}. Please check your backend connection or retry.`,
                    isError: true,
                    ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                }
            ]);
        } finally {
            setIsThinking(false);
        }
    };

    const handleCopy = (content, index) => {
        if (!content) return;
        navigator.clipboard.writeText(content);
        setCopiedIndex(index);
        setTimeout(() => setCopiedIndex(null), 2000);
    };

    const handleDownloadScript = (content, title = 'screenplay') => {
        if (!content) return;
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${title.toLowerCase().replace(/[^a-z0-9]/g, '_')}_script.fountain`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleClearChat = () => {
        setMessages([
            {
                role: 'assistant',
                content: `**${activeConfig.label}** session reset.\n\nDescribe your project or premise below — I'll construct a production-ready script with strict ${activeConfig.template}.`,
                ts: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }
        ]);
        setErrorMessage(null);
    };

    if (!userProfile) {
        return (
            <div className="h-full min-h-dvh flex items-center justify-center bg-neutral-950 text-neutral-300 p-4">
                <div className="text-center space-y-4 p-6 max-w-sm rounded-2xl border border-white/[0.08] bg-neutral-900/60">
                    <FileText className="size-8 mx-auto text-amber-400" />
                    <h3 className="text-sm font-semibold text-white">Sign In Required</h3>
                    <p className="text-xs text-neutral-400 leading-relaxed">
                        Sign in or create a free account to access Script Writer and get 60 Free Shorts ⚡ (including 3+ free NB2 2.1 images).
                    </p>
                    <button
                        type="button"
                        onClick={() => redirectToAuthForGeneration({ returnTab: 'script-writer', silentToast: true })}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#c8f135] hover:bg-[#d6f556] text-black text-xs font-extrabold transition-colors cursor-pointer"
                    >
                        Sign In / Sign Up · Free Credits →
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full min-h-dvh flex bg-neutral-950 text-neutral-100 overflow-hidden font-sans">
            {/* LEFT SIDEBAR: Script Formats */}
            <aside className="w-64 shrink-0 flex flex-col border-r border-white/[0.06] bg-neutral-900/40 backdrop-blur-xl">
                {/* Header */}
                <div className="px-4 py-4 border-b border-white/[0.06] flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="size-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                            <Clapperboard className="size-4" />
                        </div>
                        <div>
                            <h1 className="text-xs font-bold text-white tracking-tight">Script Writer</h1>
                            <p className="text-[10px] text-neutral-400 font-mono">ZeroLens Story Engine</p>
                        </div>
                    </div>
                </div>

                {/* Category Selector Tabs */}
                <div className="p-2 border-b border-white/[0.06] flex flex-wrap gap-1">
                    {CATEGORIES.map(cat => (
                        <button
                            key={cat.id}
                            onClick={() => setSelectedCategory(cat.id)}
                            className={cn(
                                'px-2 py-1 rounded-lg text-[10px] font-medium transition-colors',
                                selectedCategory === cat.id
                                    ? 'bg-white/[0.1] text-white border border-white/[0.1]'
                                    : 'text-neutral-400 hover:text-neutral-200 hover:bg-white/[0.04]'
                            )}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>

                {/* Script Types List */}
                <div className="flex-1 overflow-y-auto p-2 space-y-1 custom-scrollbar">
                    {filteredTypes.map(st => {
                        const Icon = st.icon;
                        const isActive = activeType === st.id;
                        return (
                            <button
                                key={st.id}
                                onClick={() => setActiveType(st.id)}
                                aria-label={`Select ${st.label} format`}
                                className={cn(
                                    'w-full flex items-start gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all border',
                                    isActive
                                        ? 'bg-amber-500/10 border-amber-500/30 shadow-[0_0_20px_rgba(245,158,11,0.06)]'
                                        : 'hover:bg-white/[0.04] border-transparent'
                                )}
                            >
                                <Icon className={cn('size-4 shrink-0 mt-0.5', isActive ? 'text-amber-400' : 'text-neutral-400')} />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className={cn('text-xs font-semibold tracking-tight', isActive ? 'text-white' : 'text-neutral-300')}>
                                            {st.label}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-neutral-400 line-clamp-1 mt-0.5 leading-snug">
                                        {st.desc}
                                    </p>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {/* Footer Status Badge */}
                <div className="p-3 border-t border-white/[0.06] bg-neutral-950/40 text-[10px] text-neutral-400 flex items-center justify-between font-mono">
                    <span className="flex items-center gap-1.5">
                        <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        Anti-Slop V2
                    </span>
                    <span className="text-neutral-400">film-storyteller</span>
                </div>
            </aside>

            {/* MAIN STAGE: Conversation & Screenplay View */}
            <main className="flex-1 flex flex-col min-w-0 bg-neutral-950">
                {/* TOP BAR: Controls and View Toggle */}
                <header className="px-5 py-3 border-b border-white/[0.06] bg-neutral-900/50 backdrop-blur-md flex items-center justify-between gap-3 shrink-0 flex-wrap">
                    <div className="flex items-center gap-2.5 min-w-0">
                        {setActiveTool && (
                            <button
                                onClick={() => setActiveTool(null)}
                                className="p-1.5 rounded-lg border border-white/[0.08] hover:bg-white/[0.05] text-neutral-400 hover:text-white transition-colors"
                                title="Back to Assistant"
                                aria-label="Back"
                            >
                                <ArrowLeft className="size-4" />
                            </button>
                        )}
                        <div className="size-7 rounded-lg bg-amber-500/15 border border-amber-500/25 flex items-center justify-center text-amber-400">
                            <Clapperboard className="size-3.5" />
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-xs font-bold text-white tracking-tight flex items-center gap-2">
                                {activeConfig.label}
                                <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-white/[0.06] text-neutral-300 font-normal">
                                    {activeConfig.category}
                                </span>
                            </h2>
                        </div>
                    </div>

                    {/* Film Writer Advanced Settings */}
                    {activeType === 'film_writer' && (
                        <div className="flex items-center gap-2 flex-wrap text-xs">
                            <div className="flex items-center gap-1 bg-neutral-900/80 border border-white/[0.08] rounded-lg p-1">
                                <span className="text-[10px] text-neutral-400 px-1 font-mono">Format</span>
                                <select
                                    value={filmFormat}
                                    onChange={(e) => setFilmFormat(e.target.value)}
                                    className="bg-transparent text-[11px] font-medium text-neutral-200 outline-none cursor-pointer"
                                    aria-label="Script format"
                                >
                                    <option value="film" className="bg-neutral-900 text-white">Feature Film</option>
                                    <option value="documentary" className="bg-neutral-900 text-white">Documentary</option>
                                    <option value="youtube" className="bg-neutral-900 text-white">YouTube Essay</option>
                                    <option value="short_form" className="bg-neutral-900 text-white">Short-Form Reel</option>
                                </select>
                            </div>

                            <div className="flex items-center gap-1 bg-neutral-900/80 border border-white/[0.08] rounded-lg p-1">
                                <span className="text-[10px] text-neutral-400 px-1 font-mono">Delivery</span>
                                <select
                                    value={filmDelivery}
                                    onChange={(e) => setFilmDelivery(e.target.value)}
                                    className="bg-transparent text-[11px] font-medium text-neutral-200 outline-none cursor-pointer"
                                    aria-label="Delivery type"
                                >
                                    <option value="standalone" className="bg-neutral-900 text-white">Standalone</option>
                                    <option value="series" className="bg-neutral-900 text-white">Episodic Series</option>
                                </select>
                            </div>

                            <div className="flex items-center gap-1 bg-neutral-900/80 border border-white/[0.08] rounded-lg p-1">
                                <span className="text-[10px] text-neutral-400 px-1 font-mono">Deliverable</span>
                                <select
                                    value={filmDeliverable}
                                    onChange={(e) => setFilmDeliverable(e.target.value)}
                                    className="bg-transparent text-[11px] font-medium text-neutral-200 outline-none cursor-pointer"
                                    aria-label="Deliverable scope"
                                >
                                    <option value="full_script" className="bg-neutral-900 text-white">Full Screenplay</option>
                                    <option value="outline" className="bg-neutral-900 text-white">Scene Outline</option>
                                    <option value="treatment" className="bg-neutral-900 text-white">Story Treatment</option>
                                    <option value="episode_plan" className="bg-neutral-900 text-white">Episode Plan</option>
                                    <option value="series_bible" className="bg-neutral-900 text-white">Series Bible</option>
                                </select>
                            </div>

                            {filmDelivery === 'series' && (
                                <div className="flex items-center gap-1 bg-neutral-900/80 border border-white/[0.08] rounded-lg px-2 py-1">
                                    <span className="text-[10px] text-neutral-400 font-mono">EP</span>
                                    <input
                                        type="number"
                                        min={1}
                                        max={100}
                                        value={episodeNumber}
                                        onChange={(e) => setEpisodeNumber(Math.max(1, Number(e.target.value) || 1))}
                                        className="w-8 bg-transparent text-[11px] font-bold text-amber-400 outline-none text-center tabular-nums"
                                        aria-label="Episode number"
                                    />
                                </div>
                            )}
                        </div>
                    )}

                    {/* View & Session Actions */}
                    <div className="flex items-center gap-1.5">
                        <div className="flex items-center bg-neutral-900/80 border border-white/[0.08] rounded-lg p-0.5">
                            <button
                                onClick={() => setViewMode('formatted')}
                                className={cn(
                                    'px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition-colors',
                                    viewMode === 'formatted' ? 'bg-white/[0.1] text-white' : 'text-neutral-400 hover:text-neutral-200'
                                )}
                                title="Visual Screenplay View"
                                aria-label="Visual view"
                            >
                                <Eye className="size-3" />
                                <span>Visual</span>
                            </button>
                            <button
                                onClick={() => setViewMode('raw')}
                                className={cn(
                                    'px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 transition-colors',
                                    viewMode === 'raw' ? 'bg-white/[0.1] text-white' : 'text-neutral-400 hover:text-neutral-200'
                                )}
                                title="Markdown / Plain Text View"
                                aria-label="Raw text view"
                            >
                                <Code2 className="size-3" />
                                <span>Text</span>
                            </button>
                        </div>

                        <button
                            onClick={handleClearChat}
                            className="p-1.5 rounded-lg border border-white/[0.08] hover:bg-white/[0.05] text-neutral-400 hover:text-white transition-colors"
                            title="Reset Session"
                            aria-label="Reset session"
                        >
                            <RotateCcw className="size-3.5" />
                        </button>
                    </div>
                </header>

                {/* MESSAGE THREAD */}
                <div className="flex-1 overflow-y-auto custom-scrollbar px-4 py-6">
                    <div className="max-w-3xl mx-auto space-y-6">
                        {/* Prompt Suggestions Grid (Shown on First Assistant Turn) */}
                        {messages.length === 1 && (
                            <div className="space-y-4 mb-6">
                                <div className="rounded-2xl border border-white/[0.08] bg-neutral-900/40 p-5 space-y-2">
                                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-400 font-mono">
                                        <Sparkles className="size-3.5" />
                                        <span>Template: {activeConfig.label}</span>
                                    </div>
                                    <h3 className="text-sm font-semibold text-white text-balance">
                                        What would you like to develop?
                                    </h3>
                                    <p className="text-xs text-neutral-400 leading-relaxed text-pretty">
                                        {activeConfig.template}
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {(SUGGESTED[activeType] || []).map((promptText, i) => (
                                        <button
                                            key={i}
                                            onClick={() => {
                                                setInput(promptText);
                                                inputRef.current?.focus();
                                            }}
                                            className="text-left text-xs text-neutral-300 bg-neutral-900/60 border border-white/[0.06] rounded-xl p-3.5 hover:bg-neutral-900 hover:border-amber-500/30 transition-all leading-relaxed group"
                                        >
                                            <span className="group-hover:text-amber-300 transition-colors">{promptText}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Messages Stream */}
                        {messages.map((msg, i) => {
                            const isUser = msg.role === 'user';
                            return (
                                <div key={i} className={cn('flex gap-3', isUser ? 'justify-end' : 'justify-start')}>
                                    {!isUser && (
                                        <div className="size-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                                            <Clapperboard className="size-4" />
                                        </div>
                                    )}

                                    <div
                                        className={cn(
                                            'relative max-w-[85%] rounded-2xl p-4.5 space-y-2 transition-all',
                                            isUser
                                                ? 'bg-neutral-800 text-white border border-white/[0.08]'
                                                : msg.isError
                                                ? 'bg-red-500/10 border border-red-500/20 text-red-200'
                                                : 'bg-neutral-900/70 border border-white/[0.08] text-neutral-200 shadow-sm'
                                        )}
                                    >
                                        {/* Content */}
                                        <ScriptContentRenderer
                                            content={msg.content}
                                            rawDraft={msg.rawDraft}
                                            viewMode={viewMode}
                                        />

                                        {/* Message Footer Actions */}
                                        <div className="pt-2 flex items-center justify-between gap-3 border-t border-white/[0.04] text-[10px] text-neutral-400">
                                            <span className="font-mono tabular-nums">{msg.ts}</span>

                                            {!isUser && !msg.isError && (
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        onClick={() => handleCopy(msg.content, i)}
                                                        className="px-2 py-0.5 rounded hover:bg-white/[0.06] text-neutral-400 hover:text-white flex items-center gap-1 transition-colors"
                                                        title="Copy Script to Clipboard"
                                                    >
                                                        {copiedIndex === i ? (
                                                            <>
                                                                <Check className="size-3 text-emerald-400" />
                                                                <span className="text-emerald-400">Copied</span>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Copy className="size-3" />
                                                                <span>Copy</span>
                                                            </>
                                                        )}
                                                    </button>

                                                    <button
                                                        onClick={() => handleDownloadScript(msg.content, msg.rawDraft?.title || activeConfig.id)}
                                                        className="px-2 py-0.5 rounded hover:bg-white/[0.06] text-neutral-400 hover:text-white flex items-center gap-1 transition-colors"
                                                        title="Download Fountain Screenplay file"
                                                    >
                                                        <Download className="size-3" />
                                                        <span>Download</span>
                                                    </button>

                                                    {onSendToStudio && (
                                                        <button
                                                            onClick={() => onSendToStudio(msg.content)}
                                                            className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 flex items-center gap-1 transition-colors"
                                                            title="Send to Studio"
                                                        >
                                                            <Share2 className="size-3" />
                                                            <span>Send to Studio</span>
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {isUser && (
                                        <div className="size-8 rounded-xl bg-neutral-800 border border-white/[0.08] flex items-center justify-center text-neutral-300 shrink-0 mt-0.5">
                                            <User className="size-4" />
                                        </div>
                                    )}
                                </div>
                            );
                        })}

                        {/* Thinking State */}
                        {isThinking && (
                            <div className="flex gap-3 justify-start">
                                <div className="size-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                                    <Clapperboard className="size-4" />
                                </div>
                                <div className="bg-neutral-900/60 border border-white/[0.08] rounded-2xl px-4 py-3 flex items-center gap-2.5">
                                    <Loader2 className="size-4 text-amber-400 animate-spin" />
                                    <span className="text-xs text-neutral-400 font-medium">
                                        Drafting screenplay following anti-slop guidelines...
                                    </span>
                                </div>
                            </div>
                        )}

                        <div ref={bottomRef} />
                    </div>
                </div>

                {/* BOTTOM COMPOSER: Input, Suggestions & Shortcuts */}
                <footer className="border-t border-white/[0.06] bg-neutral-900/80 backdrop-blur-xl shrink-0 p-4">
                    <div className="max-w-3xl mx-auto space-y-2.5">
                        {/* Quick Revision Prompts when conversation has script */}
                        {messages.length > 1 && !isThinking && (
                            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                                <span className="text-[10px] uppercase font-mono text-neutral-400 shrink-0 mr-1">
                                    Refine:
                                </span>
                                {QUICK_REVISIONS.map((rev, rIdx) => (
                                    <button
                                        key={rIdx}
                                        onClick={() => handleSend(rev.prompt)}
                                        className="text-[11px] whitespace-nowrap px-2.5 py-1 rounded-full bg-neutral-800/80 hover:bg-neutral-800 text-neutral-300 hover:text-white border border-white/[0.06] hover:border-amber-500/30 transition-colors"
                                    >
                                        {rev.label}
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Input Box */}
                        <div className="flex gap-2.5 items-end">
                            <div className="flex-1 rounded-xl bg-neutral-950/80 border border-white/[0.08] focus-within:border-amber-500/40 focus-within:ring-1 focus-within:ring-amber-500/20 transition-all p-3 shadow-inner">
                                <textarea
                                    ref={inputRef}
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleSend();
                                        }
                                    }}
                                    placeholder={`Describe your ${activeConfig.label.toLowerCase()} idea or paste notes...`}
                                    rows={2}
                                    className="w-full bg-transparent text-xs text-neutral-100 placeholder-neutral-400 outline-none resize-none leading-relaxed max-h-36"
                                    aria-label="Story idea prompt"
                                />
                                <div className="flex items-center justify-between pt-1 border-t border-white/[0.04] text-[10px] text-neutral-400 font-mono">
                                    <span>Press Enter to write</span>
                                    <span>Shift + Enter for newline</span>
                                </div>
                            </div>

                            <button
                                onClick={() => handleSend()}
                                disabled={!input.trim() || isThinking}
                                aria-label="Send prompt"
                                className="size-11 rounded-xl bg-amber-500 hover:bg-amber-400 text-neutral-950 font-bold flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed transition-all shadow-[0_0_20px_rgba(245,158,11,0.2)] hover:shadow-[0_0_25px_rgba(245,158,11,0.35)] active:scale-95 shrink-0"
                            >
                                {isThinking ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                            </button>
                        </div>
                    </div>
                </footer>
            </main>
        </div>
    );
}
