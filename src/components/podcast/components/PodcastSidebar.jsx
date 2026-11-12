import React from 'react';
import { Users, Globe, Film, Video, Check } from 'lucide-react';
import { THEMES } from '../podcastConstants';
import { HostCard } from './HostCard';

export const PodcastSidebar = ({
  hosts,
  updateHost,
  generateHostImg,
  genH0Img,
  genH1Img,
  podcastLocation,
  setPodcastLocation,
  imgEngine,
  setImgEngine,
  gpt2Quality,
  setGpt2Quality,
  theme,
  setTheme,
  duration,
  setDuration,
  aspect,
  setAspect,
}) => {
  return (
    <div
      className="w-72 flex-shrink-0 border-r border-[#2A2E3D]/40 bg-[#0C0C0E]/95 flex flex-col overflow-y-auto"
      style={{ scrollbarWidth: 'thin', scrollbarColor: '#222 transparent' }}
    >
      <div className="p-4 space-y-4">
        {/* Hosts */}
        <section>
          <p className="text-[8px] font-black uppercase tracking-[0.2em] text-[#C0C2B8] mb-2.5 flex items-center gap-2">
            <Users size={10} className="text-[#D5FF40]" /> Cast
          </p>
          <div className="space-y-2.5">
            <HostCard
              host={hosts[0]}
              idx={0}
              onChange={(u) => updateHost(0, u)}
              onGenerateImg={generateHostImg}
              isGenerating={genH0Img}
            />
            <HostCard
              host={hosts[1]}
              idx={1}
              onChange={(u) => updateHost(1, u)}
              onGenerateImg={generateHostImg}
              isGenerating={genH1Img}
            />
          </div>
        </section>

        {/* Podcast Setup — Location */}
        <section>
          <p className="text-[8px] font-black uppercase tracking-[0.2em] text-[#C0C2B8] mb-2.5 flex items-center gap-2">
            <Globe size={10} className="text-[#D5FF40]" /> Podcast Setup
          </p>
          <div className="space-y-2">
            <div>
              <p className="text-[8px] text-[#C0C2B8]/70 uppercase tracking-widest mb-1">
                Location / Setting
              </p>
              <input
                type="text"
                value={podcastLocation}
                onChange={(e) => setPodcastLocation(e.target.value)}
                placeholder="e.g. near garden, rooftop café, home studio…"
                className="w-full bg-[#14161F] border border-[#2A2E3D] rounded-lg px-2.5 py-2 text-[10px] text-white focus:outline-none focus:border-[#D5FF40] transition-colors placeholder-[#C0C2B8]/40"
              />
            </div>
            {/* Image Engine selector */}
            <div>
              <p className="text-[8px] text-[#C0C2B8]/70 uppercase tracking-widest mb-1">
                Image Engine
              </p>
              <select
                value={imgEngine}
                onChange={(e) => setImgEngine(e.target.value)}
                className="w-full bg-[#14161F] border border-[#2A2E3D] rounded-lg px-2.5 py-2 text-[10px] text-white/80 outline-none cursor-pointer focus:border-[#D5FF40] transition-colors uppercase font-bold"
              >
                <option value="nb2" className="bg-[#111113]">
                  NB2 (1 cr)
                </option>
                <option value="nb2-open" className="bg-[#111113]">
                  NB2 GA (1 cr)
                </option>
                <option value="nb2-lite" className="bg-[#111113]">
                  NB2 Lite (0.5 cr)
                </option>
                <option value="gpt2" className="bg-[#111113]">
                  GT2 (1-3 cr)
                </option>
              </select>
            </div>
            {imgEngine === 'gpt2' && (
              <div>
                <p className="text-[8px] text-[#C0C2B8]/70 uppercase tracking-widest mb-1">
                  GPT Quality
                </p>
                <div className="flex gap-1 p-1 bg-[#14161F] rounded-xl border border-[#2A2E3D]">
                  {['low', 'medium', 'high'].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setGpt2Quality(q)}
                      className="flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                      style={
                        gpt2Quality === q
                          ? { background: '#00FFE0', color: '#000' }
                          : { color: '#C0C2B8' }
                      }
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Studio Theme */}
        <section>
          <p className="text-[8px] font-black uppercase tracking-[0.2em] text-[#C0C2B8] mb-2.5 flex items-center gap-2">
            <Film size={10} className="text-[#D5FF40]" /> Studio Scene
          </p>
          <div className="space-y-1">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl border transition-all text-left"
                style={
                  theme.id === t.id
                    ? { background: 'rgba(213,255,64,0.1)', borderColor: 'rgba(213,255,64,0.35)' }
                    : { background: 'rgba(255,255,255,0.02)', borderColor: '#2A2E3D' }
                }
              >
                <span className="text-base leading-none">{t.icon}</span>
                <span
                  className="text-[9px] font-bold uppercase tracking-widest"
                  style={{ color: theme.id === t.id ? '#D5FF40' : '#C0C2B8' }}
                >
                  {t.label}
                </span>
                {theme.id === t.id && <Check size={10} className="ml-auto text-[#D5FF40]" />}
              </button>
            ))}
          </div>
        </section>

        {/* Output settings */}
        <section>
          <p className="text-[8px] font-black uppercase tracking-[0.2em] text-[#C0C2B8] mb-2.5 flex items-center gap-2">
            <Video size={10} className="text-[#D5FF40]" /> Output
          </p>
          <div className="space-y-2.5">
            <div>
              <p className="text-[8px] text-[#C0C2B8]/70 uppercase tracking-widest mb-1">
                Duration
              </p>
              <div className="flex gap-1 p-1 bg-[#14161F] rounded-xl border border-[#2A2E3D]">
                {['4', '6', '8'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setDuration(s)}
                    className="flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                    style={
                      duration === s
                        ? { background: '#D5FF40', color: '#000' }
                        : { color: '#C0C2B8' }
                    }
                  >
                    {s}s
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-[8px] text-[#C0C2B8]/70 uppercase tracking-widest mb-1">
                Aspect Ratio
              </p>
              <div className="flex gap-1 p-1 bg-[#14161F] rounded-xl border border-[#2A2E3D]">
                {['9:16', '16:9', '1:1'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setAspect(r)}
                    className="flex-1 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                    style={
                      aspect === r
                        ? { background: '#D5FF40', color: '#000' }
                        : { color: '#C0C2B8' }
                    }
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

