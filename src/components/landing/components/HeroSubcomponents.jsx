import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence, useInView } from 'framer-motion';
import { T, SLIDES, MQ_ITEMS } from '../landingConstants';

function SectionEye({ children }) {
  return (
    <div style={{
      fontFamily: "'DM Mono',monospace", fontSize: 9, letterSpacing: '0.4em',
      color: T.lime, textTransform: 'uppercase', display: 'flex', alignItems: 'center',
      gap: 10, marginBottom: 16
    }}>
      <span style={{ opacity: 0.4 }}>//</span>
      {children}
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <h2 style={{
      fontFamily: "'Bebas Neue',sans-serif",
      fontSize: 'clamp(52px,7vw,96px)', letterSpacing: '0.02em', lineHeight: 0.88
    }}>
      {children}
    </h2>
  );
}

function Chip({ label, active }) {
  return (
    <span style={{
      fontFamily: "'DM Mono',monospace", fontSize: 8, letterSpacing: '0.2em',
      textTransform: 'uppercase', padding: '6px 12px',
      border: `1px solid ${active ? 'rgba(200,241,53,0.25)' : 'rgba(240,237,232,0.1)'}`,
      color: active ? 'rgba(200,241,53,0.7)' : 'rgba(240,237,232,0.25)',
      transition: 'all 0.25s',
    }}>
      {label}
    </span>
  );
}

function Reveal({ children, delay = 0, style = {} }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 36 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.85, delay, ease: [0.16, 1, 0.3, 1] }}
      style={style}
    >
      {children}
    </motion.div>
  );
}

function HeroTitle({ isMobile }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIdx(i => (i + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(id);
  }, []);

  const cur = SLIDES[idx];

  const slideVariants = {
    enter: { opacity: 0, y: 12 },
    center: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1] } },
    exit: { opacity: 0, y: -8, transition: { duration: 0.5, ease: [0.77, 0, 0.175, 1] } },
  };

  const fs = 'clamp(52px,8.5vw,130px)';

  return (
    <h1 style={{
      fontFamily: "'Bebas Neue',sans-serif",
      fontSize: fs, lineHeight: isMobile ? 1.1 : 0.9,
      letterSpacing: '-0.01em', marginBottom: isMobile ? 32 : 40,
      position: 'relative', zIndex: 10,
    }}>
      <span style={{
        display: 'block', overflow: 'hidden',
        height: isMobile ? '2.15em' : '1.05em', position: 'relative'
      }}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={idx}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
            style={{
              display: 'block', lineHeight: '1.05', position: 'absolute',
              top: 0, left: 0, width: '100%',
              whiteSpace: isMobile ? 'normal' : 'nowrap'
            }}
          >
            {isMobile ? (
              <>
                {cur.line1.split(' ').slice(0, 2).join(' ')}
                <br />
                {cur.line1.split(' ').slice(2).join(' ')}
              </>
            ) : cur.line1}
          </motion.span>
        </AnimatePresence>
      </span>

      {/* LINE 2 — fades between */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={`l2-${idx}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          style={{
            display: 'block',
            WebkitTextStroke: '1px rgba(240,237,232,0.18)',
            color: 'transparent',
          }}
        >
          {cur.line2}
        </motion.span>
      </AnimatePresence>

      {/* LINE 3 — dynamic prefix from slides */}
      <span style={{ display: 'block' }}>
        {cur.prefix}
        <span style={{ display: 'inline-flex', overflow: 'hidden', verticalAlign: 'top', height: '0.87em', position: 'relative', width: '5.5em' }}>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={`acc-${idx}`}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              style={{ display: 'block', lineHeight: '0.87', color: T.lime, whiteSpace: 'nowrap', position: 'absolute', top: 0, left: 0 }}
            >
              {cur.accent}
            </motion.span>
          </AnimatePresence>
        </span>
      </span>
    </h1>
  );
}

// ═══════════════════════════════════════════════════════════════
//  VIDEO PLACEHOLDER CELL

function Marquee({ reverse }) {
  const items = [...MQ_ITEMS, ...MQ_ITEMS, ...MQ_ITEMS, ...MQ_ITEMS];
  return (
    <div style={{ overflow: 'hidden', padding: '24px 0' }}>
      <motion.div
        animate={{ x: reverse ? ['0%', '-50%'] : ['-50%', '0%'] }}
        transition={{ duration: 22, ease: 'linear', repeat: Infinity }}
        style={{ display: 'flex', whiteSpace: 'nowrap', willChange: 'transform' }}
      >
        {items.map((item, i) => (
          <span key={i} style={{ display: 'inline-flex', alignItems: 'center' }}>
            <span style={{
              fontFamily: "'Bebas Neue',sans-serif", fontSize: 76,
              padding: '0 32px', lineHeight: 1,
              ...(i % 2 === 0
                ? { WebkitTextStroke: '1px rgba(240,237,232,0.1)', color: 'transparent' }
                : { color: T.white }),
            }}>
              {item}
            </span>
            <span style={{
              width: 12, height: 12, background: T.lime,
              borderRadius: '50%', flexShrink: 0
            }} />
          </span>
        ))}
      </motion.div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
//  ANIMATED STATS

function SubCopy({ isMobile }) {
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setIdx(i => (i + 1) % SLIDES.length), 5000);
    return () => clearInterval(id);
  }, []);
  return (
    <div style={{ position: 'relative', minHeight: isMobile ? '6em' : '4.5em' }}>
      <AnimatePresence initial={false}>
        <motion.p
          key={idx}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -14 }}
          transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          style={{ fontSize: 16, lineHeight: 1.6, color: 'rgba(240,237,232,0.4)', position: 'absolute', top: 0, left: 0, width: '100%' }}
        >
          {SLIDES[idx].sub}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

function BtnPrimary({ children, onClick, isMobile }) {
  const [hovered, setHovered] = useState(false);
  return (
    <motion.button
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      onClick={onClick}
      style={{
        fontFamily: "'DM Mono',monospace", fontSize: isMobile ? 11 : 12,
        letterSpacing: '0.18em', textTransform: 'uppercase',
        background: T.lime, color: hovered ? T.lime : '#000',
        border: 'none', padding: isMobile ? '16px 28px' : '18px 36px', cursor: 'pointer',
        position: 'relative', overflow: 'hidden',
        width: isMobile ? '100%' : 'auto'
      }}
    >
      <motion.div
        animate={{ x: hovered ? '0%' : '-101%' }}
        transition={{ duration: 0.4, ease: [0.77, 0, 0.175, 1] }}
        style={{ position: 'absolute', inset: 0, background: '#000' }}
      />
      <span style={{ position: 'relative', zIndex: 1 }}>{children}</span>
    </motion.button>
  );
}

function BtnGhost({ children, onClick, isMobile }) {
  const [hovered, setHovered] = useState(false);
  return (
    <motion.button
      onHoverStart={() => setHovered(true)}
      onHoverEnd={() => setHovered(false)}
      onClick={onClick}
      animate={{
        borderColor: hovered ? T.lime : 'rgba(240,237,232,0.18)',
        color: hovered ? T.lime : T.white,
      }}
      style={{
        fontFamily: "'DM Mono',monospace", fontSize: isMobile ? 11 : 12,
        letterSpacing: '0.18em', textTransform: 'uppercase',
        background: 'transparent', border: '1px solid rgba(240,237,232,0.18)',
        padding: isMobile ? '16px 28px' : '18px 36px', cursor: 'pointer', color: T.white,
        width: isMobile ? '100%' : 'auto'
      }}
    >
      {children}
    </motion.button>
  );
}


export {
  SectionEye,
  SectionTitle,
  Chip,
  Reveal,
  HeroTitle,
  SubCopy,
  Marquee,
  BtnPrimary,
  BtnGhost,
};
