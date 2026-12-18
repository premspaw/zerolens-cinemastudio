import React from 'react';
import { AnimatePresence } from 'motion/react';
import { MessageSquare, Globe, Headphones, Sparkles, Loader2, Plus } from 'lucide-react';
import { LANGUAGES } from '../podcastConstants';
import { PodcastDropdown } from './PodcastDropdown';
import { DialogueLine } from './DialogueLine';

export const PodcastScriptSection = ({
  lang,
  setLang,
  lines,
  hosts,
  activeLine,
  setActiveLine,
  updateLine,
  removeLine,
  moveLine,
  addLine,
  title,
  setTitle,
  topic,
  setTopic,
  generateScript,
  genScript,
  generateAllAudio,
  genAudioIdx,
  generateAudio,
  generateVideo,
  genVideoIdx,
  videoMsg,
}) => {
  return (
    <div className="flex-1 flex flex-col overflow-hidden border-r border-[#2A2E3D]/40 bg-[#0C0C0E]/50">
      {/* Script header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A2E3D]/40 bg-[#0C0C0E]/70 flex-shrink-0 gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <MessageSquare size={14} className="text-[#D5FF40]" />
          <span className="text-[10px] font-black uppercase tracking-[0.15em] text-white">
            Podcast Script
          </span>

          <div className="w-32">
            <PodcastDropdown
              value={`${lang.flag} ${lang.label}`}
              options={LANGUAGES.map((l) => `${l.flag} ${l.label}`)}
              onChange={(val) => {
                const selected = LANGUAGES.find((l) => `${l.flag} ${l.label}` === val);
                if (selected) setLang(selected);
              }}
              icon={Globe}
            />
          </div>

          <span className="px-2 py-0.5 bg-white/5 border border-[#2A2E3D] rounded-full text-[7px] font-mono text-[#C0C2B8]">
            {lines.length} lines
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button data-zl-action="generate"
            type="button"
            onClick={generateAllAudio}
            disabled={genAudioIdx !== null || lines.every((l) => !l.text.trim())}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest border transition-all disabled:opacity-30 cursor-pointer"
            style={{
              background: 'rgba(255,255,255,0.04)',
              borderColor: '#2A2E3D',
              color: '#C0C2B8',
            }}
          >
            <Headphones size={11} />
            All Voices
          </button>
        </div>
      </div>

      {/* Topic + title inputs */}
      <div className="px-4 pt-3 pb-3 border-b border-[#2A2E3D]/40 flex-shrink-0 space-y-2 bg-[#0C0C0E]/80">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <p className="text-[8px] text-[#C0C2B8]/70 uppercase tracking-widest mb-1">
              Podcast Title
            </p>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Two Minds on AI"
              className="w-full bg-[#14161F] border border-[#2A2E3D] rounded-lg px-3 py-2 text-[11px] text-white focus:outline-none focus:border-[#D5FF40] transition-colors placeholder-[#C0C2B8]/40"
            />
          </div>
          <div>
            <p className="text-[8px] text-[#C0C2B8]/70 uppercase tracking-widest mb-1">
              Episode Topic
            </p>
            <input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={`e.g. AI in ${lang.label} cinema`}
              className="w-full bg-[#14161F] border border-[#2A2E3D] rounded-lg px-3 py-2 text-[11px] text-white focus:outline-none focus:border-[#D5FF40] transition-colors placeholder-[#C0C2B8]/40"
            />
          </div>
        </div>
        <button data-zl-action="generate"
          type="button"
          onClick={generateScript}
          disabled={!topic.trim() || genScript}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border disabled:opacity-30 cursor-pointer"
          style={
            topic.trim() && !genScript
              ? { background: '#D5FF40', color: '#0C0C0E', borderColor: '#D5FF40' }
              : {
                  background: 'rgba(255,255,255,0.04)',
                  color: '#C0C2B8',
                  borderColor: '#2A2E3D',
                }
          }
        >
          {genScript ? <Loader2 size={13} className="animate-spin" /> : <Sparkles size={13} />}
          {genScript ? 'Generating Script…' : `Generate Script in ${lang.label}`}
        </button>
      </div>

      {/* Dialogue lines */}
      <div
        className="flex-1 overflow-y-auto px-4 py-3 space-y-2"
        style={{ scrollbarWidth: 'thin', scrollbarColor: '#1a1a1a transparent' }}
      >
        <AnimatePresence mode="popLayout">
          {lines.map((line, i) => (
            <DialogueLine
              key={line.id}
              line={line}
              idx={i}
              hosts={hosts}
              total={lines.length}
              onUpdate={(u) => updateLine(i, u)}
              onRemove={() => removeLine(i)}
              onMoveUp={() => moveLine(i, -1)}
              onMoveDown={() => moveLine(i, 1)}
              isActive={activeLine === i}
              onActivate={() => setActiveLine(i)}
              isGenAudio={genAudioIdx === i}
              isGenVideo={genVideoIdx === i}
              videoMsg={videoMsg}
              onGenAudio={() => generateAudio(i)}
              onGenVideo={() => generateVideo(i)}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Add line row */}
      <div className="px-4 py-3 border-t border-[#2A2E3D]/40 flex gap-2 flex-shrink-0 bg-[#0C0C0E]/70">
        <button
          type="button"
          onClick={() => addLine(0)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all cursor-pointer"
          style={{
            background: 'rgba(213,255,64,0.08)',
            borderColor: 'rgba(213,255,64,0.3)',
            color: '#D5FF40',
          }}
        >
          <Plus size={10} /> {hosts[0].name || 'Host 1'}
        </button>
        <button
          type="button"
          onClick={() => addLine(1)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all cursor-pointer"
          style={{
            background: 'rgba(0,255,224,0.08)',
            borderColor: 'rgba(0,255,224,0.3)',
            color: '#00FFE0',
          }}
        >
          <Plus size={10} /> {hosts[1].name || 'Host 2'}
        </button>
      </div>
    </div>
  );
};

