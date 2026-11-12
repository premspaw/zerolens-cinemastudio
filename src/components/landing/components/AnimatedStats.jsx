import React, { useState, useEffect, useRef } from 'react';
import { motion, useInView } from 'framer-motion';
import { T } from '../landingConstants';
import { Reveal } from './HeroSubcomponents';

function AnimatedCounter({ start = 0, end, prefix = '', suffix = '', duration = 2000 }) {
  const [count, setCount] = useState(start);
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const started = useRef(false);

  useEffect(() => {
    if (!inView || started.current) return;
    started.current = true;
    const startTime = performance.now();
    const range = end - start;
    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(start + eased * range));
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [inView, start, end, duration]);

  return (
    <span ref={ref}>
      {prefix}{count}{suffix}
    </span>
  );
}

function AnimatedTimeStat({ duration = 2500 }) {
  const [value, setValue] = useState(5);
  const [unit, setUnit] = useState('hr');
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const started = useRef(false);

  useEffect(() => {
    if (!inView || started.current) return;
    started.current = true;
    const startTime = performance.now();

    // Phase 1 (0–40%): 5hr → 1hr countdown
    // Phase 2 (40–55%): switch unit hr → min, jump to 60
    // Phase 3 (55–100%): 60min → 1min countdown
    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);

      if (progress < 0.4) {
        // Phase 1: 5hr → 1hr
        const p = progress / 0.4;
        setValue(Math.round(5 - p * 4));
        setUnit('hr');
      } else if (progress < 0.55) {
        // Phase 2: switch to min
        const p = (progress - 0.4) / 0.15;
        setValue(Math.round(60 - p * 10));
        setUnit('min');
      } else {
        // Phase 3: 50min → 1min
        const p = (progress - 0.55) / 0.45;
        const eased3 = 1 - Math.pow(1 - p, 3);
        setValue(Math.round(50 - eased3 * 49));
        setUnit('min');
      }

      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [inView, duration]);

  return (
    <span ref={ref}>
      {value} {unit}
    </span>
  );
}

function AnimatedStats({ isMobile }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });

  return (
    <Reveal>
      <div ref={ref} style={{
        background: T.bg2, borderTop: `1px solid ${T.gray}`,
        borderBottom: `1px solid ${T.gray}`,
        display: 'grid', gridTemplateColumns: 'repeat(4,1fr)'
      }}>
        {/* $100 → $5 */}
        <div style={{
          padding: isMobile ? '12px 6px' : '44px 48px',
          borderRight: `1px solid ${T.gray}`,
          display: 'flex', flexDirection: 'column', gap: isMobile ? 4 : 8,
          alignItems: isMobile ? 'center' : 'flex-start',
          textAlign: isMobile ? 'center' : 'left'
        }}>
          <div style={{
            fontFamily: "'Bebas Neue',sans-serif", fontSize: isMobile ? 20 : 56,
            letterSpacing: '0.02em', color: T.lime, lineHeight: 1
          }}>
            <AnimatedCounter start={100} end={5} prefix="$" duration={2200} />
          </div>
          <div style={{
            fontFamily: "'DM Mono',monospace", fontSize: isMobile ? 6 : 9,
            letterSpacing: '0.15em', color: 'rgba(240,237,232,0.25)', textTransform: 'uppercase'
          }}>
            Video Cost
          </div>
        </div>

        {/* 5hr → 5min */}
        <div style={{
          padding: isMobile ? '12px 6px' : '44px 48px',
          borderRight: `1px solid ${T.gray}`,
          display: 'flex', flexDirection: 'column', gap: isMobile ? 4 : 8,
          alignItems: isMobile ? 'center' : 'flex-start',
          textAlign: isMobile ? 'center' : 'left'
        }}>
          <div style={{
            fontFamily: "'Bebas Neue',sans-serif", fontSize: isMobile ? 20 : 56,
            letterSpacing: '0.02em', color: T.lime, lineHeight: 1
          }}>
            <AnimatedTimeStat duration={2500} />
          </div>
          <div style={{
            fontFamily: "'DM Mono',monospace", fontSize: isMobile ? 6 : 9,
            letterSpacing: '0.15em', color: 'rgba(240,237,232,0.25)', textTransform: 'uppercase'
          }}>
            Gen Time
          </div>
        </div>

        {/* ZERO → CREW */}
        <div style={{
          padding: isMobile ? '12px 6px' : '44px 48px',
          borderRight: `1px solid ${T.gray}`,
          display: 'flex', flexDirection: 'column', gap: isMobile ? 4 : 8,
          alignItems: isMobile ? 'center' : 'flex-start',
          textAlign: isMobile ? 'center' : 'left'
        }}>
          <div style={{
            fontFamily: "'Bebas Neue',sans-serif", fontSize: isMobile ? 20 : 56,
            letterSpacing: '0.02em', color: T.lime, lineHeight: 1
          }}>
            ZERO
          </div>
          <div style={{
            fontFamily: "'DM Mono',monospace", fontSize: isMobile ? 6 : 9,
            letterSpacing: '0.15em', color: 'rgba(240,237,232,0.25)', textTransform: 'uppercase'
          }}>
            No Crew
          </div>
        </div>

        {/* ∞ pulsing */}
        <div style={{
          padding: isMobile ? '12px 6px' : '44px 48px',
          display: 'flex', flexDirection: 'column', gap: isMobile ? 4 : 8,
          alignItems: isMobile ? 'center' : 'flex-start',
          textAlign: isMobile ? 'center' : 'left'
        }}>
          <div style={{
            fontFamily: "'Bebas Neue',sans-serif", fontSize: isMobile ? 20 : 56,
            letterSpacing: '0.02em', color: T.lime, lineHeight: 1
          }}>
            <motion.span
              className="landing-infinity-pulse"
              style={{ display: 'inline-block' }}
            >
              ∞
            </motion.span>
          </div>
          <div style={{
            fontFamily: "'DM Mono',monospace", fontSize: isMobile ? 6 : 9,
            letterSpacing: '0.15em', color: 'rgba(240,237,232,0.25)', textTransform: 'uppercase'
          }}>
            Variations
          </div>
        </div>
      </div>
    </Reveal>
  );
}


// ═══════════════════════════════════════════════════════════════
//  MAIN LANDING PAGE COMPONENT

export { AnimatedStats, AnimatedCounter, AnimatedTimeStat };
