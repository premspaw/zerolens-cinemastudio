/**
 * ZEROLENS — Cinematic Landing Page
 * Modularized Architecture
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LANDING_ASSETS as INITIAL_ASSETS } from '../../config/landingAssets';
import { getApiUrl, resolveUrl } from '../../config/apiConfig';
import BrandLogo from '../common/BrandLogo';
import ViewportVideo from '../common/ViewportVideo';
import { landingVideoPoster } from '../../config/landingMedia';
import { useAppStore } from '../../store';
import { T, SLIDES, resolveAsset } from '../landing/landingConstants';
import {
  SectionEye,
  SectionTitle,
  Chip,
  Reveal,
  HeroTitle,
  SubCopy,
  Marquee,
  BtnPrimary,
  BtnGhost,
} from '../landing/components/HeroSubcomponents';
import { AnimatedStats } from '../landing/components/AnimatedStats';
import { PipelineSection, VCell } from '../landing/components/PipelineSection';
import { StackSection, MobileStackSection } from '../landing/components/StackSection';

export default function LandingPage({ onEnter, onPricing }) {
  const [playingVideo, setPlayingVideo] = useState(null);
  const [assets, setAssets] = useState(INITIAL_ASSETS);
  const { isMuted, setIsMuted } = useAppStore();
  const [isMobile, setIsMobile] = useState(false);
  const videoRef = useRef(null);

  // Memoize the hero video source so it stays stable across re-renders
  const heroSrc = useMemo(() => {
    const raw = isMobile ? assets.heroBackground : (assets.heroBackgroundDesktop || assets.heroBackground);
    return resolveAsset(raw);
  }, [assets.heroBackground, assets.heroBackgroundDesktop, isMobile]);
  
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Autoplay — wait for browser to confirm video data is ready before calling play()
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !heroSrc) return;

    video.muted = true;

    const tryPlay = () => {
      const p = video.play();
      if (p) p.catch(err => {
        if (err.name !== 'AbortError') console.warn('[LandingPage] Autoplay deferred:', err.name);
      });
    };

    // If already has data, play immediately
    if (video.readyState >= 3) {
      tryPlay();
      return;
    }

    // Otherwise wait for canplay (or loadedmetadata as a fast fallback)
    video.addEventListener('canplay', tryPlay, { once: true });
    video.addEventListener('loadedmetadata', tryPlay, { once: true });

    return () => {
      video.removeEventListener('canplay', tryPlay);
      video.removeEventListener('loadedmetadata', tryPlay);
    };
  }, [heroSrc]);

  // Sync video muted state with store
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
    }
  }, [isMuted]);

  useEffect(() => {
    const fetchAssets = async () => {
      try {
        const response = await fetch(getApiUrl('/api/get-landing-assets'));
        const data = await response.json();
        if (data && Object.keys(data).length > 0) {
          setAssets(prev => {
            const hasChanges = Object.keys(data).some(key => {
              if (Array.isArray(data[key])) {
                if (!Array.isArray(prev[key]) || data[key].length !== prev[key].length) return true;
                return data[key].some((item, i) => item.src !== prev[key][i]?.src);
              }
              return data[key] !== prev[key];
            });
            return hasChanges ? { ...prev, ...data } : prev;
          });
        }
      } catch (err) {
        console.warn("[LandingPage] Failed to fetch dynamic assets, using initial config.");
      }
    };
    fetchAssets();
  }, []);

  const VCELLS = (assets.gallery && assets.gallery.length > 0) ? assets.gallery : (INITIAL_ASSETS.gallery || []);

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };


   const s = {
    page: {
      background: T.bg, color: T.white,
      fontFamily: "'Syne',sans-serif",
      overflowX: 'hidden', overflowY: 'auto', height: '100%',
      zoom: isMobile ? '100%' : '80%',
      scrollbarWidth: 'none', msOverflowStyle: 'none',
    },
  };


  return (
    <div style={s.page} className="landing-page-container">
      <style>{`.landing-page-container::-webkit-scrollbar { display: none; }`}</style>
      {/* Audio Toggle Badge */}
      <motion.button
        onClick={toggleMute}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        style={{
          position: 'fixed', bottom: isMobile ? 86 : 40, right: isMobile ? 20 : 40, zIndex: 1000,
          background: isMuted ? 'rgba(5,5,5,0.8)' : T.lime,
          border: `1px solid ${isMuted ? 'rgba(240,237,232,0.1)' : 'transparent'}`,
          borderRadius: 4, padding: isMobile ? '8px 12px' : '10px 16px',
          display: 'flex', alignItems: 'center', gap: 10,
          cursor: 'pointer', backdropFilter: 'blur(10px)',
          color: isMuted ? 'rgba(240,237,232,0.5)' : '#000',
          fontFamily: "'DM Mono',monospace", fontSize: isMobile ? 8 : 10, letterSpacing: '0.2em',
          textTransform: 'uppercase',
          boxShadow: isMuted ? 'none' : `0 0 20px ${T.lime}33`
        }}
      >
        <div style={{
          width: isMobile ? 6 : 8, height: isMobile ? 6 : 8, borderRadius: '50%',
          background: isMuted ? 'rgba(240,237,232,0.2)' : '#000',
          position: 'relative'
        }}>
          {!isMuted && (
            <motion.div
              animate={{ scale: [1, 2], opacity: [0.5, 0] }}
              transition={{ duration: 1, repeat: Infinity }}
              style={{ position: 'absolute', inset: 0, background: '#000', borderRadius: '50%' }}
            />
          )}
        </div>
        {isMuted ? 'AUDIO OFF' : 'AUDIO ON'}
      </motion.button>

      {/* ══════ HERO ══════ */}
      <section style={{
        minHeight: '100vh',
        display: 'flex', flexDirection: 'column',
        justifyContent: isMobile ? 'flex-end' : 'flex-end',
        padding: isMobile ? '0 20px 24px' : '0 48px 24px',
        position: 'relative', overflow: 'hidden',
      }}>

        {/* ── LAYER 1: BG VIDEO ── */}
        <div style={{ position: 'absolute', inset: 0, zIndex: 0, overflow: 'hidden', background: '#050505' }}>
          {assets.heroBackground && (
            <>
              {/* <video
                key={heroSrc}
                ref={videoRef}
                muted loop playsInline preload="metadata"
                src={heroSrc}
                style={{
                  position: 'absolute',
                  top: 0, left: 0,
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  objectPosition: 'right center',
                  opacity: 1,
                }}
              /> */}
              <div style={{
                position: 'absolute', inset: 0, zIndex: 1,
                background: isMobile
                  ? 'linear-gradient(to bottom, rgba(5,5,5,0.1) 0%, rgba(5,5,5,0.4) 60%, rgba(5,5,5,0.7) 100%)'
                  : 'linear-gradient(to right, rgba(5,5,5,0.6) 0%, rgba(5,5,5,0.15) 50%, transparent 90%)',
                pointerEvents: 'none',
              }} />
            </>
          )}
          {/* Overlays and Vignettes removed for maximum clarity */}
        </div>

        {/* Ambient lime glow top-left — CSS animation avoids JS loop */}
        <div className="landing-ambient-orb" style={{
            position: 'absolute', width: 700, height: 700, borderRadius: '50%',
            background: 'radial-gradient(circle,rgba(200,241,53,0.06) 0%,transparent 65%)',
            top: -200, left: -150, pointerEvents: 'none', zIndex: 1
          }} />
        <div style={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          flex: 1,
          padding: isMobile ? '80px 20px 24px' : '100px 48px 48px',
          gap: 40,
          zIndex: 2,
          position: 'relative'
        }}>
          {/* LEFT HALF */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              <HeroTitle isMobile={isMobile} />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.85, delay: 0.35, ease: [0.16, 1, 0.3, 1] }}
              style={{ display: 'flex', flexDirection: 'column', gap: 20 }}
            >
              <div style={{ position: 'relative', minHeight: isMobile ? '6em' : '5em', maxWidth: isMobile ? '100%' : 600 }}>
                <SubCopy isMobile={isMobile} />
              </div>

              <div style={{ display: 'flex', gap: 14 }}>
                <BtnPrimary onClick={onEnter}>START CREATING →</BtnPrimary>
                <BtnGhost onClick={onPricing}>VIEW PRICING</BtnGhost>
              </div>
            </motion.div>
          </div>

          {/* RIGHT HALF (Absolute Full Height Grid on Desktop, Relative on Mobile) */}
          <div style={{
            flex: 1.2,
            position: 'relative',
            margin: isMobile ? '40px -40px 0 -40px' : 0
          }}>
            <div style={{
              position: isMobile ? 'relative' : 'absolute',
              top: isMobile ? 0 : -100,
              bottom: isMobile ? 'auto' : -48,
              left: 0, right: 0,
              overflow: 'hidden',
              maskImage: isMobile ? 'none' : 'linear-gradient(to bottom, transparent 0%, black 5%, black 95%, transparent 100%)',
              WebkitMaskImage: isMobile ? 'none' : 'linear-gradient(to bottom, transparent 0%, black 5%, black 95%, transparent 100%)'
            }}>
              <style>{`
                @keyframes hero-roll-gallery {
                  0% { transform: translateY(0); }
                  100% { transform: translateY(-50%); }
                }
                @keyframes hero-roll-gallery-mobile {
                  0% { transform: translateX(-50%); }
                  100% { transform: translateX(0); }
                }
                .hero-rolling-grid {
                  animation: hero-roll-gallery 60s linear infinite;
                }
                .hero-rolling-grid-mobile {
                  animation: hero-roll-gallery-mobile 40s linear infinite;
                }
                .hero-rolling-grid:hover, .hero-rolling-grid-mobile:hover {
                  animation-play-state: paused;
                }
              `}</style>
              
              <div
                className={isMobile ? 'hero-rolling-grid-mobile' : 'hero-rolling-grid'}
                style={{
                  display: isMobile ? 'flex' : 'grid',
                  flexDirection: isMobile ? 'row' : 'unset',
                  gridTemplateColumns: isMobile ? 'none' : 'repeat(3,1fr)',
                  gap: isMobile ? 6 : 12,
                  width: isMobile ? 'max-content' : '100%',
                }}
              >
                {([...VCELLS, ...VCELLS, ...VCELLS, ...VCELLS, ...VCELLS, ...VCELLS])
                  .slice(0, isMobile ? 12 : 24)
                  .map((cell, i) => (
                    <VCell 
                      key={`hero-cell-${i}`} 
                      playbackGroup="landing-gallery"
                      previewPaused={!!playingVideo}
                      cell={cell} 
                      onClick={setPlayingVideo} 
                      style={isMobile ? { width: 'calc(50vw - 12px)', flexShrink: 0 } : {}}
                    />
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* Ticker */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          style={{
            borderTop: `1px solid ${T.gray}`, paddingTop: 10,
            marginLeft: isMobile ? -24 : -48, marginRight: isMobile ? -24 : -48,
            overflow: 'hidden', position: 'relative', zIndex: 2
          }}
        >
          <motion.div
            animate={{ x: ['0%', '-50%'] }}
            transition={{ duration: 28, ease: 'linear', repeat: Infinity }}
            style={{
              display: 'flex', gap: 60, whiteSpace: 'nowrap',
              fontFamily: "'DM Mono',monospace", fontSize: 10,
              letterSpacing: '0.35em', color: 'rgba(240,237,232,0.18)', textTransform: 'uppercase'
            }}
          >
            {[...Array(2)].map((_, ri) => (
              <span key={ri} style={{ display: 'inline-flex', gap: 60, flexShrink: 0 }}>
                {['CHARACTER LOCKING', 'UGC ADS', 'CINEMA PREVIS', 'BRAND CONTENT',
                  'SOCIAL REELS', 'PRODUCT FILMS', 'STORYBOARDS', 'GEMINI 2.0', 'VEO 2'].map((t, i) => (
                    <span key={i}>
                      {t}&nbsp;
                      <span style={{ color: T.lime }}>//</span>
                      &nbsp;
                    </span>
                  ))}
              </span>
            ))}
          </motion.div>
        </motion.div>
      </section>

      {/* ══════ STATS (Animated) ══════ */}
      <AnimatedStats isMobile={isMobile} />

      {/* ══════ SCROLL STACK ══════ */}
      {isMobile
        ? <MobileStackSection assets={assets} isMobile={isMobile} onPlayVideo={setPlayingVideo} />
        : <StackSection assets={assets} isMobile={false} onPlayVideo={setPlayingVideo} />
      }


      {/* FEATURES section removed per user request */}

      {/* ══════ SCRLLING HIGHLIGHTS ══════ */}
      <div style={{
        borderTop: `1px solid ${T.gray}`,
        borderBottom: `1px solid ${T.gray}`, background: T.bg2, overflow: 'hidden'
      }}>
        <Marquee />
        {!isMobile && (
          <div style={{ borderTop: `1px solid ${T.gray2}` }}>
            <Marquee reverse />
          </div>
        )}
      </div>

      {/* ══════ VIDEO GRID ══════ */}
      <section style={{
        height: isMobile ? 'auto' : '140vh',
        padding: isMobile ? '60px 20px' : '120px 48px',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: isMobile ? 'column' : 'row',
        alignItems: isMobile ? 'stretch' : 'center',
        gap: isMobile ? 32 : 64,
        background: T.bg,
      }}>
        <div style={{ flex: 1, maxWidth: isMobile ? '100%' : '40%' }}>
          <Reveal>
            <div style={{ marginBottom: 32 }}>
              <SectionEye>OUTPUT GALLERY</SectionEye>
              <SectionTitle>{isMobile ? 'GENERATED IN STUDIO' : <>GENERATED<br />IN STUDIO</>}</SectionTitle>
            </div>
            <p style={{
              fontFamily: "'Syne',sans-serif", fontSize: 16, lineHeight: 1.6,
              color: 'rgba(240,237,232,0.5)', maxWidth: 400
            }}>
              Every frame below was produced entirely by the ZEROLENS pipeline. No human director. No crew.
            </p>
          </Reveal>
        </div>

        <div style={{
          flex: 1.5, height: isMobile ? 'auto' : '130vh',
          overflow: 'hidden', display: 'flex', alignItems: 'center',
          position: 'relative'
        }}>
          {/* Internal CSS for the rolling effect */}
          <style>{`
            @keyframes roll-gallery {
              0% { transform: translateY(0); }
              100% { transform: translateY(-50%); }
            }
            @keyframes roll-gallery-mobile {
              0% { transform: translateX(-50%); }
              100% { transform: translateX(0); }
            }
            .rolling-grid {
              animation: roll-gallery 60s linear infinite;
            }
            .rolling-grid-mobile {
              animation: roll-gallery-mobile 40s linear infinite;
            }
            .rolling-grid:hover, .rolling-grid-mobile:hover {
              animation-play-state: paused;
            }
          `}</style>

          <Reveal delay={0.2} style={{ height: '100%', width: '100%', overflow: 'hidden' }}>
            <div
              className={isMobile ? 'rolling-grid-mobile' : 'rolling-grid'}
              style={{
                display: isMobile ? 'flex' : 'grid',
                flexDirection: isMobile ? 'row' : 'unset',
                gridTemplateColumns: isMobile ? 'none' : 'repeat(3,1fr)',
                gap: isMobile ? 6 : 8,
                width: isMobile ? 'max-content' : '100%',
              }}
            >
              {([...VCELLS, ...VCELLS, ...VCELLS, ...VCELLS, ...VCELLS, ...VCELLS, ...VCELLS])
                .slice(0, isMobile ? 12 : 24)
                .map((cell, i) => (
                  <VCell 
                    key={i} 
                    playbackGroup="landing-gallery"
                    previewPaused={!!playingVideo}
                    cell={cell} 
                    onClick={setPlayingVideo}
                    style={isMobile ? { width: 'calc(50vw - 12px)', flexShrink: 0 } : {}}
                  />
                ))}
            </div>
          </Reveal>
        </div>
      </section>


      {/* ══════ CTA ══════ */}
      <section style={{
        padding: isMobile ? '100px 24px' : '160px 48px', textAlign: 'center',
        background: T.bg2, borderTop: `1px solid ${T.gray}`,
        position: 'relative', overflow: 'hidden'
      }}>
        {/* Ghost BG text */}
        <div style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%,-50%)',
          fontFamily: "'Bebas Neue',sans-serif", fontSize: isMobile ? 120 : 500, lineHeight: 1,
          display: isMobile ? 'none' : 'block',
          WebkitTextStroke: '1px rgba(200,241,53,0.03)', color: 'transparent',
          pointerEvents: 'none', whiteSpace: 'nowrap', letterSpacing: '-0.05em',
          userSelect: 'none'
        }}>
          AG
        </div>
        <Reveal>
          <h2 style={{
            fontFamily: "'Bebas Neue',sans-serif",
            fontSize: isMobile ? 38 : 'clamp(64px,10vw,140px)', lineHeight: 0.95,
            letterSpacing: '-0.01em', marginBottom: 40, position: 'relative', zIndex: 1
          }}>
            ZERO CREW. ZERO STUDIO.<br />
            ZERO LIMITS. <span style={{ color: T.lime }}>ZERO LENS.</span><br />
            BUT <span style={{ color: T.lime }}>INFINITE CREATIVITY</span>
          </h2>
        </Reveal>
        <Reveal delay={0.2}>
          <div style={{ display: 'flex', flexDirection: isMobile ? 'column' : 'row', gap: 16, position: 'relative', zIndex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <BtnPrimary onClick={onEnter} isMobile={isMobile}>OPEN THE STUDIO →</BtnPrimary>
            <BtnGhost onClick={onPricing} isMobile={isMobile}>VIEW PRICING</BtnGhost>
          </div>
        </Reveal>
      </section>

      {/* ══════ FOOTER ══════ */}
      <footer style={{
        padding: isMobile ? '32px 24px' : '20px 48px', borderTop: `1px solid ${T.gray}`,
        display: 'flex', flexDirection: isMobile ? 'column' : 'row', 
        justifyContent: 'space-between', alignItems: 'center',
        gap: isMobile ? 32 : 20,
        fontFamily: "'DM Mono',monospace", fontSize: 9,
        letterSpacing: '0.25em', color: 'rgba(240,237,232,0.25)', textTransform: 'uppercase'
      }}>
        <div style={{
          fontFamily: "'Bebas Neue',sans-serif", fontSize: 20,
          letterSpacing: '0.15em', display: 'flex', alignItems: 'center', gap: 8
        }}>
          <motion.div animate={{ opacity: [1, 0.3, 1], scale: [1, 0.5, 1] }}
            transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
            style={{ width: 8, height: 8, background: T.lime, borderRadius: '50%' }} />
          A Synthcore product
        </div>
        
        <div style={{ display: 'flex', gap: isMobile ? 20 : 32, flexWrap: 'wrap', justifyContent: 'center' }}>
          {['PIPELINE', 'PRICING', 'DOCS', 'LEGAL'].map(l => (
            <a key={l} href="#" style={{ color: 'inherit', textDecoration: 'none', transition: 'color 0.2s' }}
               onMouseEnter={e => e.target.style.color = T.lime}
               onMouseLeave={e => e.target.style.color = 'inherit'}>{l}</a>
          ))}
        </div>

        <span style={{ fontSize: 8, color: 'rgba(240,237,232,0.15)' }}>© 2026 ZEROLENS. ALL RIGHTS RESERVED.</span>
      </footer>

      {/* ── VIDEO MODAL ── */}
      <AnimatePresence>
        {playingVideo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPlayingVideo(null)}
            style={{
              position: 'fixed', inset: 0, zIndex: 99999,
              background: 'rgba(0,0,0,0.9)', backdropFilter: 'blur(10px)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              padding: isMobile ? 20 : 40
            }}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'relative',
                width: '100%', maxWidth: 1000,
                aspectRatio: '16/9',
                background: '#000',
                borderRadius: 12,
                overflow: 'hidden',
                boxShadow: '0 20px 40px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.1)'
              }}
            >
              <video
                src={playingVideo?.src ? resolveAsset(typeof playingVideo.src === 'string' && playingVideo.src.startsWith('/') ? playingVideo.src : ((typeof playingVideo.src === 'object' && playingVideo.src.default) ? playingVideo.src.default : playingVideo.src)) : ''}
                autoPlay controls playsInline
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
              <button
                onClick={() => setPlayingVideo(null)}
                style={{
                  position: 'absolute', top: isMobile ? 12 : 20, right: isMobile ? 12 : 20,
                  width: isMobile ? 36 : 40, height: isMobile ? 36 : 40, borderRadius: '50%',
                  background: 'rgba(0,0,0,0.5)', color: '#fff',
                  border: '1px solid rgba(255,255,255,0.2)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', zIndex: 2
                }}
              >
                ✕
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
