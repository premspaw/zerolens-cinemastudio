import React, { useState, useRef, useEffect } from 'react';
import { motion, useInView, AnimatePresence } from 'framer-motion';
import { T, resolveAsset } from '../landingConstants';
import { SectionEye, SectionTitle, Chip, Reveal } from './HeroSubcomponents';
import ViewportVideo from '../../common/ViewportVideo';
import { VCell } from './PipelineSection';

function FeatureCard({ f, isMobile }) {
  const [hovered, setHovered] = useState(false);
  return (
    <motion.div
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      animate={{ background: hovered ? '#0e0e0e' : T.bg }}
      style={{
        padding: isMobile ? '32px 20px' : '48px 40px', position: 'relative',
        overflow: 'hidden', cursor: 'pointer', height: '100%',
        display: 'flex', flexDirection: 'column'
      }}
    >
      <motion.div
        animate={{ scaleX: hovered ? 1 : 0 }}
        initial={{ scaleX: 0 }}
        transition={{ duration: 0.5, ease: [0.77, 0, 0.175, 1] }}
        style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: 2,
          background: T.lime, transformOrigin: 'left'
        }}
      />
      <span style={{
        fontFamily: "'DM Mono',monospace", fontSize: 8,
        letterSpacing: '0.3em', color: 'rgba(240,237,232,0.18)',
        marginBottom: 20, display: 'block', textTransform: 'uppercase'
      }}>
        {f.n}
      </span>
      <span style={{ fontSize: isMobile ? 24 : 32, marginBottom: 16, display: 'block' }}>{f.ico}</span>
      <h3 style={{
        fontFamily: "'Bebas Neue',sans-serif", fontSize: isMobile ? 24 : 32,
        letterSpacing: '0.03em', color: T.white, lineHeight: 0.95, marginBottom: 12
      }}>
        {f.title}
      </h3>
      <p style={{ fontSize: isMobile ? 12 : 13, lineHeight: 1.6, color: 'rgba(240,237,232,0.38)', flex: 1 }}>
        {f.desc}
      </p>
      <span style={{
        display: 'inline-block', marginTop: 24, alignSelf: 'flex-start',
        fontFamily: "'DM Mono',monospace", fontSize: 8,
        letterSpacing: '0.25em', textTransform: 'uppercase',
        color: T.lime, border: '1px solid rgba(200,241,53,0.15)', padding: '4px 10px'
      }}>
        {f.tag}
      </span>
    </motion.div>
  );
}


function StackVideo({ src, objectFit = 'cover', objectPosition = 'center' }) {
  const [isMuted, setIsMuted] = useState(true);
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '200px' });

  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
      {inView ? (
        <>
          <ViewportVideo
            key={src}
            muted={isMuted}
            src={resolveAsset(src)}
            style={{ width: '100%', height: '100%', objectFit, objectPosition }}
          />
          <motion.button
            onClick={(e) => { e.stopPropagation(); setIsMuted(!isMuted); }}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            style={{
              position: 'absolute', top: 12, right: 12, zIndex: 30,
              background: isMuted ? 'rgba(0,0,0,0.6)' : T.lime,
              color: isMuted ? T.white : '#000',
              border: `1px solid ${isMuted ? 'rgba(255,255,255,0.15)' : 'transparent'}`,
              borderRadius: '50%', width: 32, height: 32,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: 'pointer', backdropFilter: 'blur(12px)',
              boxShadow: isMuted ? 'none' : `0 0 25px ${T.lime}88`
            }}
          >
            {isMuted ? (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <line x1="23" y1="9" x2="17" y2="15" />
                <line x1="17" y1="9" x2="23" y2="15" />
              </svg>
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              </svg>
            )}
          </motion.button>
        </>
      ) : (
        <div style={{ width: '100%', height: '100%', background: 'linear-gradient(135deg,#0c0c0c,#111)' }} />
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// PATCH 4: STACK SECTION — replace with mobile version
// ─────────────────────────────────────────────────────────────

function MobileStackSection({ assets, isMobile, onPlayVideo }) {
  const ugcVideos = (assets?.ugcAssets || []).filter(video => video.src);
  const productVideos = (assets?.productAssets || []).filter(video => video.src);
  const cinemaVideo = assets?.cinemaAssets?.[0];

  const sectionStyle = {
    borderTop: `1px solid ${T.gray}`,
    background: T.bg,
    padding: '18px 20px 48px',
  };

  const headingStyle = {
    fontFamily: "'Bebas Neue',sans-serif",
    fontSize: 28,
    lineHeight: 1.1,
    letterSpacing: '0.02em',
    marginBottom: 24,
  };

  const videoGridStyle = {
    display: 'grid',
    gridTemplateColumns: 'repeat(2,1fr)',
    gap: 3,
    marginTop: 24,
  };

  const videoCardStyle = {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: 4,
    aspectRatio: '9/16',
    background: T.bg2,
  };

  const labelStyle = {
    position: 'absolute', bottom: 14, left: 14, right: 14, zIndex: 2,
    pointerEvents: 'none',
  };

  const tagStyle = {
    fontFamily: "'DM Mono',monospace", fontSize: 7,
    letterSpacing: '0.25em', color: T.lime,
    border: `1px solid rgba(200,241,53,0.25)`,
    padding: '2px 6px', display: 'inline-block', marginBottom: 5,
  };

  const nameStyle = {
    fontFamily: "'Bebas Neue',sans-serif", fontSize: 16,
    color: T.white, lineHeight: 1,
  };

  const gradientOverlay = {
    position: 'absolute', inset: 0,
    background: 'linear-gradient(to top, rgba(5,5,5,0.88) 0%, transparent 55%)',
    pointerEvents: 'none', zIndex: 1,
  };

  const fallbackUgcCards = [
    { tag: 'TALKING HEAD', name: 'PRODUCT DROP' },
    { tag: 'LIFESTYLE', name: 'BRAND STORY' },
    { tag: 'UNBOXING', name: 'REVEAL FORMAT' },
    { tag: 'TESTIMONIAL', name: 'SOCIAL PROOF' },
  ];

  const activeUgcCards = ugcVideos.length > 0 
    ? ugcVideos.map((vid, idx) => ({
        tag: vid.tag || fallbackUgcCards[idx]?.tag || 'UGC',
        name: vid.name || fallbackUgcCards[idx]?.name || `VIDEO #${idx + 1}`,
      }))
    : fallbackUgcCards;

  const fallbackProductCards = [
    { tag: 'MACRO DETAIL', name: 'TEXTURE SHOT' },
    { tag: 'HERO SHOT', name: 'FULL EDITORIAL' },
    { tag: 'LIFESTYLE', name: 'BRAND STORY' },
    { tag: 'CAMPAIGN', name: 'SOCIAL EDIT' },
  ];

  const activeProductCards = productVideos.length > 0 
    ? productVideos.map((vid, idx) => ({
        tag: vid.tag || fallbackProductCards[idx]?.tag || 'PRODUCT',
        name: vid.name || fallbackProductCards[idx]?.name || `PRODUCT VIDEO #${idx + 1}`,
      }))
    : fallbackProductCards;

  return (
    <>
      {/* ── UGC Section ── */}
      <div style={sectionStyle}>
        <SectionEye>UGC FACTORY</SectionEye>
        <div style={headingStyle}>
          5 CLICKS. <span style={{ color: T.lime }}>60 SECONDS.</span> FULL AD.
        </div>
        <p style={{
          fontFamily: "'Syne',sans-serif", fontSize: 14, lineHeight: 1.6,
          color: 'rgba(240,237,232,0.35)', marginBottom: 8,
        }}>
          Upload character, drop product, choose format — AI renders in 60 seconds.
        </p>
        <div style={videoGridStyle}>
          {activeUgcCards.map((card, i) => (
            <div key={i} style={videoCardStyle}>
              {ugcVideos[i]?.src ? (
                <StackVideo 
                  src={ugcVideos[i].src}
                  objectFit="cover"
                  objectPosition="center top"
                />
              ) : (
                <div style={{
                  position: 'absolute', inset: 0,
                  backgroundImage: `linear-gradient(rgba(200,241,53,0.04) 1px,transparent 1px),linear-gradient(90deg,rgba(200,241,53,0.04) 1px,transparent 1px)`,
                  backgroundSize: '28px 28px',
                }} />
              )}
              <div style={gradientOverlay} />
              <div style={labelStyle}>
                <span style={tagStyle}>{card.tag}</span>
                <div style={nameStyle}>{card.name}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Product Studio Section ── */}
      <div style={{ ...sectionStyle, background: T.bg2 }}>
        <SectionEye>PRODUCT STUDIO</SectionEye>
        <div style={headingStyle}>
          DROP A PRODUCT OR WARDROBE. <span style={{ color: T.lime }}>GET A SHOOT.</span>
        </div>
        <p style={{
          fontFamily: "'Syne',sans-serif", fontSize: 14, lineHeight: 1.6,
          color: 'rgba(240,237,232,0.35)', marginBottom: 8,
        }}>
          One product photo → complete advertisement campaign. Every angle, every format.
        </p>
        <div style={{ ...videoGridStyle, gridTemplateColumns: isMobile ? 'repeat(2,1fr)' : `repeat(${Math.min(activeProductCards.length, 4)}, 1fr)` }}>
          {activeProductCards.map((card, i) => (
            <div key={i} style={{ ...videoCardStyle, aspectRatio: i === 1 ? '3/4' : '9/16' }}>
              {productVideos[i]?.src ? (
                <StackVideo 
                  src={productVideos[i].src}
                  objectFit="cover"
                />
              ) : (
                <div style={{
                  position: 'absolute', inset: 0,
                  backgroundImage: `linear-gradient(rgba(200,241,53,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(200,241,53,0.03) 1px,transparent 1px)`,
                  backgroundSize: '32px 32px',
                }} />
              )}
              <div style={gradientOverlay} />
              <div style={labelStyle}>
                <span style={tagStyle}>{card.tag}</span>
                <div style={nameStyle}>{card.name}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Cinema Section ── */}
      <div style={{ ...sectionStyle, background: '#0a0807' }}>
        <SectionEye>CINEMA DIRECTOR</SectionEye>
        <div style={headingStyle}>
          SET THE SCENE. <span style={{ color: T.lime }}>ROLL CAMERA.</span>
        </div>
        <div style={{
          position: 'relative', borderRadius: 4, overflow: 'hidden',
          aspectRatio: '16/9', background: T.bg2, marginTop: 20,
        }}>
          {cinemaVideo?.src ? (
            <StackVideo src={cinemaVideo.src} />
          ) : (
            <div style={{
              position: 'absolute', inset: 0,
              backgroundImage: `linear-gradient(rgba(200,241,53,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(200,241,53,0.03) 1px,transparent 1px)`,
              backgroundSize: '40px 40px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <div style={{
                width: 60, height: 60,
                border: `1px solid rgba(200,241,53,0.2)`,
                borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <div style={{
                  width: 0, height: 0,
                  borderTop: '9px solid transparent',
                  borderBottom: '9px solid transparent',
                  borderLeft: `15px solid rgba(200,241,53,0.3)`,
                  marginLeft: 3,
                }} />
              </div>
            </div>
          )}
          {/* Cinescope letterbox bars */}
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '10%', background: '#0a0807', zIndex: 1 }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '10%', background: '#0a0807', zIndex: 1 }} />
        </div>
        <p style={{
          fontFamily: "'Syne',sans-serif", fontSize: 13, lineHeight: 1.7,
          color: 'rgba(240,237,232,0.3)', marginTop: 16,
        }}>
          Full cinematic previs in widescreen. Set lens, angle, lighting — AI frames every shot.
        </p>
      </div>
    </>
  );
}

// ═══════════════════════════════════════════════════════════════
//  STACK SECTION (SCROLL STACK EFFECT)

function StackSection({ assets, isMobile, onPlayVideo }) {
  // Use section-specific assets from the config
  const ugcVideos = (assets?.ugcAssets || []).filter(video => video.src);
  const productVideos = (assets?.productAssets || []).filter(video => video.src);
  const cinemaVideo = assets?.cinemaAssets?.[0];

  const fallbackDesktopUgc = [
    { tag: 'TALKING HEAD', name: 'PRODUCT DROP', meta: '9:16 · TIKTOK', offset: 0 },
    { tag: 'LIFESTYLE', name: 'BRAND STORY', meta: '9:16 · REELS', offset: 0 },
    { tag: 'UNBOXING', name: 'REVEAL FORMAT', meta: '9:16 · STORIES', offset: 0 },
    { tag: 'TESTIMONIAL', name: 'SOCIAL PROOF', meta: '9:16 · YOUTUBE', offset: 0 },
  ];

  const activeDesktopUgc = ugcVideos.length > 0
    ? ugcVideos.map((vid, idx) => ({
        tag: vid.tag || fallbackDesktopUgc[idx]?.tag || 'UGC',
        name: vid.name || fallbackDesktopUgc[idx]?.name || `VIDEO #${idx + 1}`,
        meta: vid.meta || fallbackDesktopUgc[idx]?.meta || '9:16 · MULTIPLATFORM',
        offset: fallbackDesktopUgc[idx]?.offset || 0,
      }))
    : fallbackDesktopUgc;

  const fallbackDesktopProduct = [
    { tag: 'MACRO DETAIL', name: 'TEXTURE SHOT', meta: '1:1 · CLOSE-UP' },
    { tag: 'HERO SHOT', name: 'FULL EDITORIAL', meta: '4:5 · CAMPAIGN' },
    { tag: 'LIFESTYLE', name: 'IN-USE SCENE', meta: '9:16 · SOCIAL' },
    { tag: 'CAMPAIGN', name: 'REELS EDIT', meta: '9:16 · STORIES' },
  ];

  const activeDesktopProduct = productVideos.length > 0
    ? productVideos.map((vid, idx) => ({
        tag: vid.tag || fallbackDesktopProduct[idx]?.tag || 'PRODUCT',
        name: vid.name || fallbackDesktopProduct[idx]?.name || `PRODUCT VIDEO #${idx + 1}`,
        meta: vid.meta || fallbackDesktopProduct[idx]?.meta || '9:16 · MULTIPLATFORM',
      }))
    : fallbackDesktopProduct;

  return (
    <div style={{ position: 'relative', display: 'flex', flexDirection: 'column' }}>

      {/* ── CARD 1: UGC ── */}
      <div
        style={{
          position: 'relative', zIndex: 10,
          minHeight: '100vh', overflow: 'hidden',
          background: T.bg,
          borderTop: `1px solid ${T.gray}`,
          display: 'flex', flexDirection: 'column',
          padding: isMobile ? '30px 24px' : '40px 48px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', flexDirection: 'column', marginBottom: 40, flexShrink: 0 }}>
          <div style={{ marginBottom: 20 }}>
            <SectionEye>UGC FACTORY</SectionEye>
            <div style={{
              fontFamily: "'Bebas Neue',sans-serif",
              fontSize: isMobile ? 48 : 84,
              lineHeight: 1, letterSpacing: '0.02em',
              display: 'flex', gap: isMobile ? 12 : 24, flexWrap: 'wrap'
            }}>
              <span>5 CLICKS.</span>
              <span style={{ color: T.lime }}>60 SECONDS.</span>
              <span>FULL AD.</span>
            </div>
          </div>
          
          <div style={{ 
            display: 'flex', 
            flexDirection: isMobile ? 'column' : 'row', 
            gap: isMobile ? 12 : 32, 
            alignItems: 'center',
            borderTop: '1px solid rgba(255,255,255,0.05)',
            paddingTop: 16
          }}>
            {[
              'Upload your character photo',
              'Drop the product',
              'Choose format & duration',
              'AI writes the script',
              'Render & export instantly including videos',
            ].map((step, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{
                  fontFamily: "'DM Mono',monospace", fontSize: 8,
                  letterSpacing: '0.2em', color: T.lime,
                  background: `rgba(200,241,53,0.08)`,
                  padding: '4px 8px', borderRadius: 2, flexShrink: 0
                }}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span style={{
                  fontFamily: "'DM Mono',monospace", fontSize: 9,
                  letterSpacing: '0.1em', color: 'rgba(240,237,232,0.45)',
                  textTransform: 'uppercase', whiteSpace: 'nowrap'
                }}>
                  {step}
                </span>
                {i < 4 && !isMobile && (
                  <div style={{ width: 12, height: 1, background: 'rgba(255,255,255,0.1)', marginLeft: 8 }} />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Vertical Videos */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? 'repeat(2,1fr)' : `repeat(${Math.min(activeDesktopUgc.length, 6)}, 1fr)`,
          gap: 12, flex: 1, minHeight: 0,
          overflowY: activeDesktopUgc.length > 6 ? 'auto' : 'hidden',
          paddingBottom: activeDesktopUgc.length > 6 ? 20 : 0,
        }}>
          {activeDesktopUgc.map((card, i) => (
            <VCell
              key={i}
              style={{
                marginTop: isMobile ? 0 : card.offset,
                flex: 1, minHeight: 280
              }}
              cell={{ ...card, src: ugcVideos[i]?.src }}
              onClick={onPlayVideo}
              aspectRatio="9/16"
            />
          ))}
        </div>
      </div>

      {/* ── CARD 2: PRODUCT SHOOT ── */}
      <div
        style={{
          position: 'relative', zIndex: 20,
          minHeight: '100vh', overflow: 'hidden',
          background: T.bg2,
          borderTop: `1px solid ${T.gray}`,
          display: 'flex', flexDirection: 'column',
          padding: isMobile ? '40px 24px' : '60px 48px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 40, flexShrink: 0 }}>
          <div>
            <SectionEye>PRODUCT STUDIO</SectionEye>
            <div style={{
              fontFamily: "'Bebas Neue',sans-serif",
              fontSize: isMobile ? 48 : 72,
              lineHeight: 0.9, letterSpacing: '0.02em'
            }}>
              DROP A PRODUCT OR WARDROBE. <span style={{ color: T.lime }}>GET A SHOOT.</span>
            </div>
          </div>
          <p style={{
            fontFamily: "'Syne',sans-serif", fontSize: 14,
            lineHeight: 1.8, color: 'rgba(240,237,232,0.3)',
            maxWidth: 300, textAlign: 'right'
          }}>
            One product photo generates a complete advertisement campaign in seconds. No studio. No photographer.
          </p>
        </div>

        {/* Dynamic Product Videos */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? 'repeat(2,1fr)' : `repeat(${Math.min(activeDesktopProduct.length, 6)}, 1fr)`,
          gap: 12, flex: 1, minHeight: 0,
          overflowY: activeDesktopProduct.length > 6 ? 'auto' : 'hidden',
          paddingBottom: activeDesktopProduct.length > 6 ? 20 : 0,
        }}>
          {activeDesktopProduct.map((card, i) => (
            <VCell
              key={i}
              style={{ flex: 1, minHeight: 280 }}
              cell={{ ...card, src: productVideos[i]?.src }}
              onClick={onPlayVideo}
            />
          ))}
        </div>
      </div>

      {/* ── CARD 3: CINEMA ── */}
      <div
        style={{
          position: 'relative', zIndex: 30,
          minHeight: '100vh', overflow: 'hidden',
          background: '#0a0807',
          borderTop: `1px solid ${T.gray}`,
          display: 'flex', flexDirection: 'column',
          padding: isMobile ? '40px 24px' : '60px 48px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 32, flexShrink: 0 }}>
          <div>
            <SectionEye>CINEMA DIRECTOR</SectionEye>
            <div style={{
              fontFamily: "'Bebas Neue',sans-serif",
              fontSize: isMobile ? 48 : 72,
              lineHeight: 0.9, letterSpacing: '0.02em'
            }}>
              SET THE SCENE. <span style={{ color: T.lime }}>ROLL CAMERA.</span>
            </div>
          </div>
          <p style={{
            fontFamily: "'Syne',sans-serif", fontSize: 14,
            lineHeight: 1.8, color: 'rgba(240,237,232,0.3)',
            maxWidth: 300, textAlign: 'right'
          }}>
            Full cinematic previs in widescreen. Set your lens, angle, and lighting. AI frames every shot like a Vogue film director.
          </p>
        </div>

        {/* 1 Big Cinema Video - 16:9 - Increased height and removed overlays */}
        <div style={{ flex: 1.25, minHeight: 0, position: 'relative', borderRadius: 4, overflow: 'hidden' }}>
          {cinemaVideo?.src ? (
            <StackVideo src={cinemaVideo.src} />
          ) : (
            <div style={{
              width: '100%', height: '100%',
              backgroundImage: `linear-gradient(rgba(200,241,53,0.03) 1px,transparent 1px),linear-gradient(90deg,rgba(200,241,53,0.03) 1px,transparent 1px)`,
              backgroundSize: '60px 60px',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              position: 'relative',
            }}>
              {/* Cinescope letterbox lines */}
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '12%', background: '#050505' }} />
              <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '12%', background: '#050505' }} />
              <div style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16
              }}>
                <div style={{
                  width: 80, height: 80,
                  border: `1px solid rgba(200,241,53,0.2)`,
                  borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <div style={{
                    width: 0, height: 0,
                    borderTop: '12px solid transparent',
                    borderBottom: '12px solid transparent',
                    borderLeft: `20px solid rgba(200,241,53,0.3)`,
                    marginLeft: 4,
                  }} />
                </div>
                <span style={{
                  fontFamily: "'DM Mono',monospace", fontSize: 10,
                  letterSpacing: '0.4em', color: 'rgba(240,237,232,0.15)',
                  textTransform: 'uppercase'
                }}>
                  CINEMATIC VIDEO SPACE
                </span>
              </div>
            </div>
          )}

          {/* Overlays removed per user request */}
        </div>
      </div>

    </div>
  );
}

export { StackSection, MobileStackSection, StackVideo, FeatureCard };
