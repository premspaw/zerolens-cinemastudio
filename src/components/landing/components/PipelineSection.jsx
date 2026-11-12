import React, { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import ViewportVideo from '../../common/ViewportVideo';
import { landingVideoPoster } from '../../../config/landingMedia';
import { T, PIPE, resolveAsset } from '../landingConstants';
import { SectionEye, SectionTitle, Chip, Reveal } from './HeroSubcomponents';

function VCell({ cell, style = {}, onClick, aspectRatio = '3/4', playbackGroup, previewPaused = false }) {
  const [hovered, setHovered] = useState(false);
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '200px' });

  return (
    <div
      ref={ref}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => onClick && onClick(cell)}
      style={{
        position: 'relative', overflow: 'hidden',
        background: T.bg2, cursor: 'pointer',
        ...style,
      }}
    >
      {/* Placeholder bg or Real Video */}
      <div style={{
        width: '100%', aspectRatio: aspectRatio,
        background: 'linear-gradient(135deg,#0c0c0c,#111)',
        position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center'
      }}>
        {cell.src && inView ? (
          <>
            <ViewportVideo
              key={cell.src}
              src={resolveAsset(cell.src)}
              poster={cell.poster || cell.thumbnail || landingVideoPoster(cell.src)}
              playbackGroup={playbackGroup}
              autoPlay={!previewPaused}
              style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 1 }}
            />
            {/* Hover Darken Overlay */}
            <div style={{
              position: 'absolute', inset: 0,
              background: hovered ? 'rgba(0,0,0,0.3)' : 'transparent',
              transition: 'background 0.3s'
            }} />
          </>
        ) : !cell.src ? (
          <>
            {/* grid lines */}
            <div style={{
              position: 'absolute', inset: 0,
              backgroundImage: `linear-gradient(rgba(200,241,53,0.04) 1px,transparent 1px),
                linear-gradient(90deg,rgba(200,241,53,0.04) 1px,transparent 1px)`,
              backgroundSize: '48px 48px',
              opacity: hovered ? 0.4 : 1, transition: 'opacity 0.4s'
            }} />
            {/* play icon placeholder */}
            <div style={{
              position: 'relative', zIndex: 1, display: 'flex', flexDirection: 'column',
              alignItems: 'center', gap: 14
            }}>
              <div style={{
                width: 72, height: 72,
                border: `1px solid rgba(200,241,53,${hovered ? 0.3 : 0.12})`,
                borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                transition: 'border-color 0.3s, box-shadow 0.3s',
                boxShadow: hovered ? `0 0 40px rgba(200,241,53,0.12)` : 'none'
              }}>
                <div style={{
                  width: 0, height: 0,
                  borderTop: '10px solid transparent', borderBottom: '10px solid transparent',
                  borderLeft: `16px solid rgba(200,241,53,${hovered ? 0.5 : 0.2})`,
                  marginLeft: 5, transition: 'border-left-color 0.3s'
                }} />
              </div>
              <span style={{
                fontFamily: "'DM Mono',monospace", fontSize: 10,
                letterSpacing: '0.3em', color: 'rgba(240,237,232,0.15)', textTransform: 'uppercase'
              }}>
                VIDEO SPACE
              </span>
            </div>
          </>
        ) : null}

        {/* Overlay: Anchored inside the 3/4 video box */}
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: 16
        }}>
          <span style={{
            fontFamily: "'DM Mono',monospace", fontSize: 'clamp(8px, 2vw, 10px)',
            letterSpacing: '0.3em', color: T.lime, textTransform: 'uppercase',
            border: `1px solid rgba(200,241,53,0.25)`, display: 'inline-block',
            padding: '4px 10px', marginBottom: 10, width: 'fit-content'
          }}>
            {cell.tag}
          </span>
          <div style={{
            fontFamily: "'Bebas Neue',sans-serif", fontSize: 'clamp(18px, 4vw, 30px)',
            letterSpacing: '0.05em', color: T.white, lineHeight: 1
          }}>
            {cell.name}
          </div>
          <div style={{
            fontFamily: "'DM Mono',monospace", fontSize: 'clamp(8px, 2vw, 10px)',
            letterSpacing: '0.2em', color: 'rgba(240,237,232,0.3)',
            textTransform: 'uppercase', marginTop: 6
          }}>
            {cell.meta}
          </div>
        </div>
      </div>

      {/* Hover play btn */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: hovered ? 1 : 0, opacity: hovered ? 1 : 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
        style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%,-50%)',
          width: 60, height: 60, background: T.lime, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5
        }}
      >
        <div style={{
          width: 0, height: 0,
          borderTop: '9px solid transparent', borderBottom: '9px solid transparent',
          borderLeft: '15px solid #000', marginLeft: 3
        }} />
      </motion.div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  UGC CARD COMPONENT

function UGCCard({ card, assets, index }) {
  const [hovered, setHovered] = useState(false);
  const videoSrc = assets?.ugcAssets && assets.ugcAssets[index]?.src;

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: T.bg,
        height: card.height,
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'flex-end',
        padding: 28,
      }}
    >
      {/* Media or Placeholder */}
      <div style={{ position: 'absolute', inset: 0, zIndex: 0 }}>
        {videoSrc ? (
          <ViewportVideo
            key={videoSrc}
            src={resolveAsset(videoSrc)}
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
          />
        ) : (
          <>
            {/* Grid bg */}
            <div style={{
              position: 'absolute', inset: 0,
              backgroundImage: `linear-gradient(rgba(200,241,53,0.03) 1px,transparent 1px), linear-gradient(90deg,rgba(200,241,53,0.03) 1px,transparent 1px)`,
              backgroundSize: '40px 40px',
            }} />
            {/* Glow */}
            <div style={{
              position: 'absolute', inset: 0,
              background: `radial-gradient(ellipse at center, rgba(200,241,53,0.04) 0%, transparent 70%)`,
            }} />
          </>
        )}
      </div>

      {/* Content */}
      <div style={{ position: 'relative', zIndex: 1 }}>
        <span style={{
          fontFamily: "'DM Mono',monospace", fontSize: 9,
          letterSpacing: '0.3em', color: T.lime,
          border: `1px solid rgba(200,241,53,0.25)`,
          padding: '4px 10px', display: 'inline-block', marginBottom: 10
        }}>
          {card.tag}
        </span>
        <div style={{ fontFamily: "'Bebas Neue',sans-serif", fontSize: 28, letterSpacing: '0.05em', color: T.white, lineHeight: 1 }}>
          {card.name}
        </div>
        <div style={{ fontFamily: "'DM Mono',monospace", fontSize: 9, letterSpacing: '0.2em', color: 'rgba(240,237,232,0.25)', textTransform: 'uppercase', marginTop: 6 }}>
          {card.meta}
        </div>
      </div>

      {/* Hover Play Button */}
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: hovered ? 1 : 0, opacity: hovered ? 1 : 0 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
        style={{
          position: 'absolute', top: '50%', left: '50%',
          transform: 'translate(-50%,-50%)',
          width: 54, height: 54, background: T.lime, borderRadius: '50%',
          display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5
        }}
      >
        <div style={{
          width: 0, height: 0,
          borderTop: '8px solid transparent', borderBottom: '8px solid transparent',
          borderLeft: '13px solid #000', marginLeft: 3
        }} />
      </motion.div>
    </div>
  );
}


// ═══════════════════════════════════════════════════════════════
//  PIPELINE SECTION

function PipelineSection({ isMobile }) {
  const [active, setActive] = useState(0);
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-100px' });
  const started = useRef(false);

  useEffect(() => {
    if (!inView || started.current) return;
    started.current = true;
    let i = 0;
    function step() {
      setActive(i);
      i = (i + 1) % PIPE.length;
      setTimeout(step, i === 0 ? 1400 : 900);
    }
    setTimeout(step, 500);
  }, [inView]);

  return (
    <section ref={ref} style={{
      padding: isMobile ? '80px 24px' : '120px 48px',
      background: T.bg2, borderTop: `1px solid ${T.gray}`, borderBottom: `1px solid ${T.gray}`
    }}>
      <Reveal>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 80 }}>
          <div>
            <SectionEye>HOW IT WORKS</SectionEye>
            <SectionTitle>{isMobile ? 'THE PIPELINE' : <>THE<br />PIPELINE</>}</SectionTitle>
          </div>
          <p style={{
            fontFamily: "'Syne',sans-serif", fontSize: 13, lineHeight: 1.7,
            color: 'rgba(240,237,232,0.3)', maxWidth: 260, textAlign: 'right'
          }}>
            Six autonomous AI steps. Raw inputs to broadcast-ready output.
          </p>
        </div>
      </Reveal>

      <Reveal delay={0.1}>
        <div style={{
          display: 'grid', gridTemplateColumns: isMobile ? 'repeat(2,1fr)' : 'repeat(6,1fr)',
          gap: isMobile ? '32px 20px' : 2,
          position: 'relative', marginTop: 0
        }}>
          {/* connector line */}
          {!isMobile && (
            <div style={{
              position: 'absolute', top: 26, left: '8%', right: '8%',
              height: 1, background: T.gray
            }} />
          )}

          {PIPE.map((p, i) => (
            <div key={p.n} style={{
              display: 'flex', flexDirection: 'column',
              alignItems: 'center', textAlign: 'center', padding: '0 10px'
            }}>
              <motion.div
                animate={active === i ? {
                  background: T.lime, color: '#000',
                  borderColor: T.lime,
                  boxShadow: `0 0 40px rgba(200,241,53,0.35)`,
                } : {
                  background: T.bg, color: 'rgba(240,237,232,0.25)',
                  borderColor: T.gray, boxShadow: 'none',
                }}
                transition={{ duration: 0.35 }}
                style={{
                  width: 54, height: 54, borderRadius: '50%',
                  border: `1px solid ${T.gray}`, display: 'flex',
                  alignItems: 'center', justifyContent: 'center',
                  fontFamily: "'DM Mono',monospace", fontSize: 10,
                  marginBottom: 28, position: 'relative', zIndex: 1
                }}
              >
                {p.n}
              </motion.div>
              <div style={{
                fontFamily: "'Bebas Neue',sans-serif", fontSize: 18,
                letterSpacing: '0.04em', color: T.white, marginBottom: 8
              }}>
                {p.name}
              </div>
              <div style={{
                fontFamily: "'DM Mono',monospace", fontSize: 10,
                letterSpacing: '0.15em', color: 'rgba(240,237,232,0.2)',
                textTransform: 'uppercase', lineHeight: 1.6, whiteSpace: 'pre-line'
              }}>
                {p.info}
              </div>
              <div style={{
                marginTop: 10, fontFamily: "'DM Mono',monospace", fontSize: 10,
                letterSpacing: '0.2em', color: T.lime, textTransform: 'uppercase'
              }}>
                {p.api}
              </div>
            </div>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

// ═══════════════════════════════════════════════════════════════
//  MARQUEE

export { PipelineSection, VCell, UGCCard };
