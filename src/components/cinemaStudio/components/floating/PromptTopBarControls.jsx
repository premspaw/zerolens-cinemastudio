import React from 'react';
import { motion } from 'framer-motion';
import {
  Video,
  Camera,
  Film,
  Users,
  FolderOpen,
  ChevronDown,
  Sparkles,
} from 'lucide-react';
import { cn } from '../../../../lib/utils';
import { resolveUrl } from '../../../../config/apiConfig';
import { UpwardDropdown } from '../UpwardDropdown';
import {
  STYLE_OPTIONS,
  CAMERA_MOVEMENTS,
  LENS_MODELS,
} from '../../cinemaConstants';
import { CAMERA_ANGLES, CAMERA_MODELS } from '../../constants';

export default function PromptTopBarControls({
  activeTab,
  activeEngine,
  camera,
  handleCameraChange,
  lens,
  angle,
  lensModel,
  setLensModel,
  cameraMovement,
  setCameraMovement,
  imageStyle,
  setImageStyle,
  omniTask,
  setOmniTask,
  refBoardItems,
  onOpenRefBoard,
  onOpenProjectVault,
  onOpenAnglesModal,
  isConsumerCam,
  isOmni,
  firstFramePreview,
}) {
  return (
    <div
      className="flex items-center gap-1.5 overflow-x-auto no-scrollbar select-none w-full pb-1 mb-0.5 border-b border-white/[0.06] font-['Poppins',sans-serif]"
      style={{ scrollbarWidth: 'none' }}
    >
      {activeEngine !== 'kling/v3-turbo-image-to-video' && (
        <>
          <motion.button
            onClick={onOpenRefBoard}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[7.5px] font-black uppercase tracking-widest border bg-fuchsia-500/15 border-fuchsia-500/30 text-fuchsia-400 hover:bg-fuchsia-500/25 hover:border-fuchsia-500/40 transition-all shrink-0 origin-bottom cursor-pointer"
            title="Open Reference Board to stage Characters, Locations, Wardrobes, Props, and Moods"
          >
            {refBoardItems.length > 0 && (refBoardItems[0].imageUrl || refBoardItems[0].url) ? (
              <img 
                src={resolveUrl(refBoardItems[0].imageUrl || refBoardItems[0].url)} 
                alt="Ref Preview" 
                className="w-3.5 h-3.5 rounded-full object-cover border border-white/20 shrink-0" 
              />
            ) : (
              <Users size={9} className="text-fuchsia-400" />
            )}
            <span>Refs</span>
            {refBoardItems.length > 0 && (
              <span className="w-3.5 h-3.5 rounded-full bg-fuchsia-500 text-white text-[6.5px] font-black flex items-center justify-center shrink-0 ml-0.5">
                {refBoardItems.length}
              </span>
            )}
          </motion.button>

          <motion.button
            onClick={onOpenProjectVault}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[7.5px] font-black uppercase tracking-widest border bg-cyan-500/15 border-cyan-500/30 text-cyan-400 hover:bg-cyan-500/25 hover:border-cyan-500/40 transition-all shrink-0 origin-bottom shadow-[0_0_10px_rgba(6,182,212,0.15)] cursor-pointer"
            title="Universal Project Box"
          >
            <FolderOpen size={9} className="text-cyan-400" />
            <span>Box</span>
          </motion.button>

          <div className="w-px h-3.5 bg-white/10 shrink-0 self-center" />
        </>
      )}

      {/* CAMERA DROPDOWN (Image mode only) */}
      {activeTab === 'image' && (
        <UpwardDropdown
          icon={<Video size={8} />}
          label={isConsumerCam ? (CAMERA_MODELS.find(c => c.id === camera)?.label || 'Camera') : `${CAMERA_MODELS.find(c => c.id === camera)?.label?.split(' ')[0] || 'Arri'} · ${lens}`}
          accentColor="lime"
        >
          {(close) => (
            <div className="space-y-0.5">
              {CAMERA_MODELS.map((c, i) => (
                <motion.button
                  key={c.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.03, type: 'spring', stiffness: 400, damping: 25 }}
                  onClick={() => { handleCameraChange(c.id); close(); }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2 rounded-xl text-left transition-all cursor-pointer",
                    camera === c.id
                      ? "bg-lime-500/10 border border-lime-500/25"
                      : "border border-transparent hover:bg-white/[0.04] hover:border-white/5"
                  )}
                >
                  <div className={cn(
                    "w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-black shrink-0 transition-all",
                    camera === c.id ? "bg-lime-500/20 text-[#D5FF40]" : "bg-white/5 text-gray-500"
                  )}>
                    <Video size={10} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      "text-[10px] font-black uppercase tracking-wider truncate",
                      camera === c.id ? "text-[#D5FF40]" : "text-white/70"
                    )}>
                      {c.label}
                    </p>
                    <p className="text-[7.5px] text-gray-600 font-medium truncate">{c.desc}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </UpwardDropdown>
      )}

      {/* LENS MODEL DROPDOWN (Image mode only) */}
      {activeTab === 'image' && !isConsumerCam && (
        <UpwardDropdown
          icon={<Camera size={8} />}
          label={`Lens: ${LENS_MODELS.find(l => l.id === lensModel)?.label || 'Lens'}`}
          accentColor="violet"
        >
          {(close) => (
            <div className="space-y-0.5">
              {LENS_MODELS.map((opt, i) => (
                <motion.button
                  key={opt.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04, type: 'spring', stiffness: 350, damping: 22 }}
                  onClick={() => { setLensModel(opt.id); close(); }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer",
                    lensModel === opt.id
                      ? "bg-violet-500/10 border border-violet-500/25"
                      : "border border-transparent hover:bg-white/[0.04] hover:border-white/5"
                  )}
                >
                  <div className={cn(
                    "w-6 h-6 rounded-lg flex items-center justify-center text-[10px] shrink-0 transition-all",
                    lensModel === opt.id ? "bg-violet-500/20 text-violet-400" : "bg-white/5 text-gray-500"
                  )}>
                    <Sparkles size={10} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      "text-[10px] font-black uppercase tracking-wider truncate",
                      lensModel === opt.id ? "text-violet-400" : "text-white/70"
                    )}>
                      {opt.label}
                    </p>
                    <p className="text-[7.5px] text-gray-600 truncate font-semibold">{opt.desc}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </UpwardDropdown>
      )}

      {/* PERSPECTIVE & FRAMING PILL */}
      {activeTab === 'image' && (
        <motion.button
          onClick={onOpenAnglesModal}
          whileHover={{ scale: 1.1 }}
          whileTap={{ scale: 0.95 }}
          transition={{ type: 'spring', stiffness: 500, damping: 22 }}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[7px] font-black uppercase tracking-widest bg-black/60 border border-white/10 text-gray-400 hover:text-white hover:border-white/20 transition-colors shrink-0 cursor-pointer"
        >
          <Camera size={8} />
          <span className="whitespace-nowrap">{CAMERA_ANGLES.find(a => a.id === angle)?.label || 'Angle'}</span>
          <ChevronDown size={7} className="text-gray-600" />
        </motion.button>
      )}

      {/* STYLE PRESET DROPDOWN */}
      {activeTab === 'image' && (
        <UpwardDropdown
          icon={<Film size={9} />}
          label={STYLE_OPTIONS.find(s => s.value === imageStyle)?.label || 'Style'}
          accentColor="violet"
        >
          {(close) => (
            <div className="space-y-0.5">
              {STYLE_OPTIONS.map((opt, i) => (
                <motion.button
                  key={opt.value}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04, type: 'spring', stiffness: 350, damping: 22 }}
                  onClick={() => { setImageStyle(opt.value); close(); }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer",
                    imageStyle === opt.value
                      ? "bg-violet-500/10 border border-violet-500/25"
                      : "border border-transparent hover:bg-white/[0.04] hover:border-white/5"
                  )}
                >
                  <div className={cn(
                    "w-6 h-6 rounded-lg flex items-center justify-center text-[10px] shrink-0 transition-all",
                    imageStyle === opt.value ? "bg-violet-500/20 text-violet-400" : "bg-white/5 text-gray-500"
                  )}>
                    {opt.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      "text-[10px] font-black uppercase tracking-wider truncate",
                      imageStyle === opt.value ? "text-violet-400" : "text-white/70"
                    )}>{opt.label}</p>
                    <p className="text-[7.5px] text-gray-600 truncate">{opt.desc}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </UpwardDropdown>
      )}

      {/* CAMERA MOVEMENT DROPDOWN */}
      {activeTab === 'video' && (
        <UpwardDropdown
          icon={<Camera size={9} />}
          label={CAMERA_MOVEMENTS.find(m => m.value === cameraMovement)?.label || 'Camera'}
          accentColor="violet"
        >
          {(close) => (
            <div className="space-y-0.5">
              {CAMERA_MOVEMENTS.map((opt, i) => (
                <motion.button
                  key={opt.value}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04, type: 'spring', stiffness: 350, damping: 22 }}
                  onClick={() => { setCameraMovement(opt.value); close(); }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer",
                    cameraMovement === opt.value
                      ? "bg-violet-500/10 border border-violet-500/25"
                      : "border border-transparent hover:bg-white/[0.04] hover:border-white/5"
                  )}
                >
                  <div className={cn(
                    "w-6 h-6 rounded-lg flex items-center justify-center text-[10px] shrink-0 transition-all",
                    cameraMovement === opt.value ? "bg-violet-500/20 text-violet-400" : "bg-white/5 text-gray-500"
                  )}>
                    {opt.icon}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      "text-[10px] font-black uppercase tracking-wider truncate",
                      cameraMovement === opt.value ? "text-violet-400" : "text-white/70"
                    )}>{opt.label}</p>
                    <p className="text-[7.5px] text-gray-600 truncate">{opt.desc}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </UpwardDropdown>
      )}

      {/* OMNI TASK DROPDOWN */}
      {activeTab === 'video' && isOmni && (
        <UpwardDropdown
          icon={<Sparkles size={9} />}
          label={omniTask === 'image_to_video' ? 'First Frame to Video' : 'Multimodal'}
          accentColor="violet"
        >
          {(close) => (
            <div className="space-y-0.5">
              {[
                { id: 'auto', label: 'Multimodal', icon: '✨', desc: 'Default multimodal generation' },
                { id: 'image_to_video', label: 'First Frame to Video', icon: '🖼️', desc: 'Animate a starting frame image', disabled: !firstFramePreview },
              ].map((opt, i) => (
                <motion.button
                  key={opt.id}
                  disabled={opt.disabled}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04, type: 'spring', stiffness: 350, damping: 22 }}
                  onClick={() => { if (!opt.disabled) { setOmniTask(opt.id); close(); } }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer",
                    opt.disabled
                      ? "opacity-30 cursor-not-allowed"
                      : omniTask === opt.id
                      ? "bg-violet-500/10 border border-violet-500/25"
                      : "border border-transparent hover:bg-white/[0.04] hover:border-white/5"
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      "text-[10px] font-black uppercase tracking-wider truncate",
                      opt.disabled ? "text-white/30" : omniTask === opt.id ? "text-violet-400" : "text-white/70"
                    )}>{opt.label}</p>
                    <p className="text-[7.5px] text-gray-600 truncate">{opt.desc}</p>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </UpwardDropdown>
      )}
    </div>
  );
}

