// ─────────────────────────────────────────────────────────────────────────────
// FALLBACK HERO THEMES — Rich script-grounded SVG heroes & 3-phase animations.
// Multi-beat scene switching ensures center stage visually develops across beats.
// Keeps templateFallback.js modular and strictly under the 600-line limit.
// ─────────────────────────────────────────────────────────────────────────────

export function detectTopicFlags(topicLower = '') {
  return {
    isHanuman: /hanuman|ramayana|bajrang|anjaneya/i.test(topicLower),
    isAstronaut: /astronaut|space|mars|orbit|galaxy|cosmos|rocket/i.test(topicLower),
    isEgyptian: /egypt|pharaoh|cleopatra|pyramid|nile/i.test(topicLower),
    isCar: /car|vehicle|mustang|ferrari|drive|driving|speed|race/i.test(topicLower),
    isTech: /code|coding|software|developer|ai|neural|computer|cyber|hack|terminal/i.test(topicLower),
    isFinance: /money|wealth|finance|crypto|bitcoin|invest|stock|profit|rich|\$|dollar|rupee/i.test(topicLower),
    isNature: /ocean|sea|water|nature|forest|tree|mountain|river|earth|wild/i.test(topicLower),
  };
}

export function getFallbackCenterStageJsx() {
  return `{/* Script-Grounded Multi-Scene Hero Character Dispatched Per Beat */}
            {IS_HANUMAN ? (
              <g transform={\`translate(160, \${134 + Math.sin(t * 3.5) * 6}) scale(\${0.88 + 0.12 * enter})\`}>
                {activeIdx % 4 === 0 ? (
                  /* Beat 0: Heroic Blessing Stance & Golden Mukut */
                  <g>
                    <circle cx="0" cy="-30" r={58 + Math.sin(t * 4) * 6} fill="none" stroke="#FBBF24" strokeWidth="2.5" strokeDasharray="6 6" opacity={0.6 + 0.4 * midAction} transform={\`rotate(\${t * 30} 0 -30)\`} />
                    <circle cx="0" cy="-30" r="44" fill="#FEF3C7" opacity="0.25" />
                    <path d="M-36,36 C-38,6 0,0 0,0 C0,0 38,6 36,36 C34,64 22,86 0,86 C-22,86 -34,64 -36,36 Z" fill="#EA580C" stroke="#7C2D12" strokeWidth="3" />
                    <path d="M-32,58 Q0,76 32,58 L28,96 Q0,108 -28,96 Z" fill="#F97316" stroke="#9A3412" strokeWidth="2.5" />
                    <rect x="-18" y="56" width="36" height="8" rx="4" fill="#FBBF24" stroke="#78350F" strokeWidth="1.5" />
                    <ellipse cx="0" cy="-18" rx="26" ry="24" fill="#F97316" stroke="#9A3412" strokeWidth="2.5" />
                    <circle cx="-10" cy="-20" r="4" fill="#18181B" /><circle cx="10" cy="-20" r="4" fill="#18181B" />
                    <circle cx="-11" cy="-21.5" r="1.5" fill="#FFFFFF" /><circle cx="9" cy="-21.5" r="1.5" fill="#FFFFFF" />
                    <ellipse cx="0" cy="-10" rx="14" ry="9" fill="#EA580C" stroke="#7C2D12" strokeWidth="2" />
                    <path d="M-7,-10 Q0,-4 7,-10" fill="none" stroke="#451A03" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M-3,-32 L0,-24 L3,-32 Z" fill="#DC2626" />
                    <path d="M-22,-34 L-12,-58 L0,-66 L12,-58 L22,-34 Q0,-40 -22,-34 Z" fill="#FBBF24" stroke="#78350F" strokeWidth="2" />
                    <circle cx="0" cy="-52" r="4" fill="#DC2626" />
                    <g transform={\`translate(28, 22) scale(\${isCue2 ? 1 : 0.8})\`} opacity={isCue2 ? 1 : 0.7}>
                      <circle cx="0" cy="0" r="12" fill="#FBBF24" stroke="#78350F" strokeWidth="2" />
                      <path d="M-4,-6 L4,-6 M-4,0 L4,0 M-4,6 L4,6" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
                    </g>
                  </g>
                ) : activeIdx % 4 === 1 ? (
                  /* Beat 1: Flying Heroic Leap Across Ocean with Golden Cape */
                  <g transform={\`translate(\${Math.sin(t * 2) * 16}, \${Math.sin(t * 3) * 8})\`}>
                    <ellipse cx="-110" cy="50" rx="36" ry="10" fill="#FEF3C7" opacity="0.6" />
                    <ellipse cx="110" cy="-40" rx="42" ry="12" fill="#FEF3C7" opacity="0.5" />
                    <g transform="rotate(-25)">
                      <path d="M-44,20 C-46,-10 -10,-14 -10,-14 C-10,-14 26,-8 24,20 C22,46 12,68 -10,68 C-30,68 -42,46 -44,20 Z" fill="#EA580C" stroke="#7C2D12" strokeWidth="3" />
                      <path d={\`M-32,10 Q\${-70 + Math.sin(t * 10) * 12},\${-10 + Math.cos(t * 10) * 8} -90,20 Q\${-60 + Math.cos(t * 8) * 10},40 -32,32 Z\`} fill="#FBBF24" stroke="#B45309" strokeWidth="2" />
                      <ellipse cx="16" cy="-22" rx="22" ry="20" fill="#F97316" stroke="#9A3412" strokeWidth="2.5" />
                      <circle cx="10" cy="-24" r="3.5" fill="#18181B" /><circle cx="24" cy="-24" r="3.5" fill="#18181B" />
                      <path d="M6,-36 L16,-56 L26,-36 Z" fill="#FBBF24" stroke="#78350F" strokeWidth="2" />
                      <line x1="22" y1="-4" x2="68" y2="-18" stroke="#EA580C" strokeWidth="10" strokeLinecap="round" />
                      <circle cx="68" cy="-18" r="8" fill="#F97316" stroke="#7C2D12" strokeWidth="2" />
                    </g>
                  </g>
                ) : activeIdx % 4 === 2 ? (
                  /* Beat 2: Outstretched Hand Lifting Sanjeevani Mountain */
                  <g>
                    <path d="M-36,36 C-38,6 0,0 0,0 C0,0 38,6 36,36 C34,64 22,86 0,86 C-22,86 -34,64 -36,36 Z" fill="#EA580C" stroke="#7C2D12" strokeWidth="3" />
                    <ellipse cx="0" cy="-18" rx="26" ry="24" fill="#F97316" stroke="#9A3412" strokeWidth="2.5" />
                    <circle cx="-10" cy="-20" r="4" fill="#18181B" /><circle cx="10" cy="-20" r="4" fill="#18181B" />
                    <path d="M-22,-34 L0,-66 L22,-34 Z" fill="#FBBF24" stroke="#78350F" strokeWidth="2" />
                    <line x1="-24" y1="18" x2="-60" y2="-12" stroke="#EA580C" strokeWidth="9" strokeLinecap="round" />
                    <ellipse cx="-60" cy="-12" rx="10" ry="7" fill="#F97316" stroke="#7C2D12" strokeWidth="2" />
                    <g transform={\`translate(-60, \${-48 - midActionEase * 14}) scale(\${0.8 + midActionEase * 0.3})\`}>
                      <circle cx="0" cy="0" r="38" fill="#10B981" opacity="0.28" />
                      <polygon points="0,-42 34,22 -34,22" fill="#15803D" stroke="#14532D" strokeWidth="2.5" />
                      <polygon points="0,-42 14,-14 0,-8 -14,-14" fill="#FDE047" opacity="0.9" />
                      <circle cx="0" cy="-48" r="6" fill="#FBBF24" />
                      <circle cx="-16" cy="4" r="3" fill="#FDE047" /><circle cx="16" cy="4" r="3" fill="#FDE047" />
                    </g>
                  </g>
                ) : (
                  /* Beat 3: Golden Gada Mace Strike with Radiant Shockwaves */
                  <g>
                    <path d="M-36,36 C-38,6 0,0 0,0 C0,0 38,6 36,36 C34,64 22,86 0,86 C-22,86 -34,64 -36,36 Z" fill="#EA580C" stroke="#7C2D12" strokeWidth="3" />
                    <ellipse cx="0" cy="-18" rx="26" ry="24" fill="#F97316" stroke="#9A3412" strokeWidth="2.5" />
                    <circle cx="-10" cy="-20" r="4" fill="#18181B" /><circle cx="10" cy="-20" r="4" fill="#18181B" />
                    <path d="M-22,-34 L0,-66 L22,-34 Z" fill="#FBBF24" stroke="#78350F" strokeWidth="2" />
                    <g transform={\`translate(24, 10) rotate(\${-30 + midActionEase * 65})\`}>
                      <line x1="0" y1="0" x2="48" y2="-58" stroke="#92400E" strokeWidth="7" strokeLinecap="round" />
                      <ellipse cx="48" cy="-58" rx="22" ry="28" fill="#FBBF24" stroke="#78350F" strokeWidth="3" transform="rotate(32 48 -58)" />
                      <circle cx="56" cy="-70" r="5" fill="#DC2626" />
                    </g>
                    {isCue2 && (
                      <g transform="translate(68, -44)">
                        <circle cx="0" cy="0" r={18 + midActionEase * 34} fill="none" stroke="#FBBF24" strokeWidth="3" opacity={1 - midActionEase * 0.7} />
                        <circle cx="0" cy="0" r={8 + midActionEase * 22} fill="none" stroke="#EF4444" strokeWidth="2" opacity={1 - midActionEase * 0.7} />
                      </g>
                    )}
                  </g>
                )}
              </g>
            ) : IS_ASTRONAUT ? (
              <g transform={\`translate(160, \${130 + Math.sin(t * 2.2) * 8}) scale(\${0.88 + 0.12 * enter})\`}>
                {activeIdx % 4 === 0 ? (
                  /* Beat 0: Spacewalk Floating with Gold Reflective Visor */
                  <g>
                    <g transform={\`translate(\${68 + midActionEase * 12}, \${-48 - midActionEase * 8}) scale(\${0.6 + midActionEase * 0.4})\`} opacity={0.4 + midActionEase * 0.6}>
                      <circle cx="0" cy="0" r="22" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="2" />
                      <ellipse cx="0" cy="0" rx="38" ry="8" fill="none" stroke="#93C5FD" strokeWidth="3" transform="rotate(-18)" />
                    </g>
                    <rect x="-34" y="0" width="68" height="74" rx="22" fill="#F1F5F9" stroke="#334155" strokeWidth="3" />
                    <rect x="-18" y="14" width="36" height="32" rx="8" fill="#0284C7" stroke="#0369A1" strokeWidth="2" />
                    <circle cx="-8" cy="24" r="3" fill="#22C55E" /><circle cx="0" cy="24" r="3" fill="#EAB308" /><circle cx="8" cy="24" r="3" fill="#EF4444" />
                    <circle cx="0" cy="-28" r="32" fill="#F8FAFC" stroke="#334155" strokeWidth="3" />
                    <ellipse cx="0" cy="-26" rx="22" ry="16" fill="#F59E0B" stroke="#B45309" strokeWidth="2" />
                    <ellipse cx="-6" cy="-30" rx="10" ry="4" fill="#FEF3C7" opacity="0.75" transform="rotate(-15 -6 -30)" />
                  </g>
                ) : activeIdx % 4 === 1 ? (
                  /* Beat 1: Rocket Thruster Launch & Propulsion Flame */
                  <g transform={\`translate(0, \${-midActionEase * 18})\`}>
                    <polygon points="0,-72 28,14 -28,14" fill="#F8FAFC" stroke="#334155" strokeWidth="3" />
                    <circle cx="0" cy="-22" r="12" fill="#0284C7" stroke="#0369A1" strokeWidth="2" />
                    <polygon points="-28,14 -46,38 -20,32" fill="#EF4444" stroke="#991B1B" strokeWidth="2" />
                    <polygon points="28,14 46,38 20,32" fill="#EF4444" stroke="#991B1B" strokeWidth="2" />
                    <g transform={\`translate(0, 32) scale(1, \${0.7 + midActionEase * 0.9 + Math.sin(t * 18) * 0.3})\`}>
                      <polygon points="-16,0 0,48 16,0" fill="#38BDF8" opacity="0.9" />
                      <polygon points="-9,0 0,26 9,0" fill="#FFFFFF" />
                    </g>
                  </g>
                ) : activeIdx % 4 === 2 ? (
                  /* Beat 2: Moon Crater Landing with Mission Flag */
                  <g>
                    <path d="M-120,62 Q0,44 120,62 L120,96 L-120,96 Z" fill="#475569" stroke="#334155" strokeWidth="2" />
                    <circle cx="-60" cy="74" r="12" fill="#334155" opacity="0.6" />
                    <circle cx="48" cy="78" r="16" fill="#334155" opacity="0.6" />
                    <rect x="-24" y="-8" width="48" height="52" rx="16" fill="#F1F5F9" stroke="#334155" strokeWidth="2.5" />
                    <circle cx="0" cy="-28" r="22" fill="#F8FAFC" stroke="#334155" strokeWidth="2.5" />
                    <ellipse cx="0" cy="-26" rx="15" ry="11" fill="#F59E0B" />
                    <g transform={\`translate(38, \${-20 + (1 - midActionEase) * 24})\`} opacity={midActionEase}>
                      <line x1="0" y1="0" x2="0" y2="72" stroke="#E2E8F0" strokeWidth="3" />
                      <polygon points="0,4 28,14 0,24" fill="#EF4444" />
                    </g>
                  </g>
                ) : (
                  /* Beat 3: Orbital Holographic Navigation Deck */
                  <g>
                    <circle cx="0" cy="0" r="54" fill="none" stroke="#38BDF8" strokeWidth="2" strokeDasharray="6 6" transform={\`rotate(\${t * 20})\`} />
                    <ellipse cx="0" cy="0" rx="82" ry="24" fill="none" stroke="#818CF8" strokeWidth="1.5" opacity="0.7" transform="rotate(-18)" />
                    <rect x="-38" y="-28" width="76" height="56" rx="12" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
                    <polyline points="-28,4 -10,-12 12,2 28,-14" fill="none" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
                    <circle cx="28" cy="-14" r="4" fill="#34D399" />
                  </g>
                )}
              </g>
            ) : IS_CAR ? (
              <g transform={\`translate(160, \${136 + Math.sin(t * 8) * 2}) scale(\${0.88 + 0.12 * enter})\`}>
                {activeIdx % 4 === 0 ? (
                  /* Beat 0: Front 3/4 Stance & Headlights */
                  <g>
                    <path d="M-72,26 L-48,-8 L48,-8 L72,26 L84,36 L-84,36 Z" fill={THEME.accent} stroke="#0F172A" strokeWidth="3" />
                    <polygon points="-38,-4 -18,-18 18,-18 38,-4" fill="#0F172A" stroke="#38BDF8" strokeWidth="1.5" />
                    <ellipse cx="-58" cy="28" rx="8" ry="4" fill="#00F0FF" />
                    <ellipse cx="58" cy="28" rx="8" ry="4" fill="#00F0FF" />
                    <g transform={\`translate(-52, 42) rotate(\${t * 360})\`}><circle r="14" fill="#0F172A" stroke="#E2E8F0" strokeWidth="3" /><circle r="5" fill="#38BDF8" /></g>
                    <g transform={\`translate(52, 42) rotate(\${t * 360})\`}><circle r="14" fill="#0F172A" stroke="#E2E8F0" strokeWidth="3" /><circle r="5" fill="#38BDF8" /></g>
                  </g>
                ) : activeIdx % 4 === 1 ? (
                  /* Beat 1: Side Profile High-Speed Dash */
                  <g>
                    <line x1="-120" y1="52" x2="120" y2="52" stroke="#334155" strokeWidth="4" />
                    <line x1="-120" y1="52" x2="120" y2="52" stroke="#FDE047" strokeWidth="3" strokeDasharray="16 14" strokeDashoffset={t * -220} />
                    <path d="M-82,34 L-58,4 L38,4 L78,22 L86,34 Z" fill={THEME.accent} stroke="#0F172A" strokeWidth="2.5" />
                    <polygon points="-46,8 -24,-12 18,-12 36,8" fill="#0F172A" />
                    <g transform={\`translate(-48, 38) rotate(\${t * 480})\`}><circle r="16" fill="#0F172A" stroke="#94A3B8" strokeWidth="3" /><circle r="6" fill="#38BDF8" /></g>
                    <g transform={\`translate(48, 38) rotate(\${t * 480})\`}><circle r="16" fill="#0F172A" stroke="#94A3B8" strokeWidth="3" /><circle r="6" fill="#38BDF8" /></g>
                  </g>
                ) : activeIdx % 4 === 2 ? (
                  /* Beat 2: Cockpit Speedometer & RPM Gauges */
                  <g>
                    <circle cx="-44" cy="14" r="38" fill="#0F172A" stroke={THEME.accent} strokeWidth="3" />
                    <circle cx="44" cy="14" r="38" fill="#0F172A" stroke={THEME.secondary} strokeWidth="3" />
                    <line x1="-44" y1="14" x2={-44 + Math.cos(-2.2 + midActionEase * 3.6) * 28} y2={14 + Math.sin(-2.2 + midActionEase * 3.6) * 28} stroke="#EF4444" strokeWidth="3" strokeLinecap="round" />
                    <line x1="44" y1="14" x2={44 + Math.cos(-2.2 + midActionEase * 3.2) * 28} y2={14 + Math.sin(-2.2 + midActionEase * 3.2) * 28} stroke="#10B981" strokeWidth="3" strokeLinecap="round" />
                    <text x="-44" y="24" fill="#FFFFFF" fontSize="13" fontWeight="900" textAnchor="middle" fontFamily={THEME.fontMono}>{Math.round(140 + midActionEase * 180)}</text>
                    <text x="44" y="24" fill="#FFFFFF" fontSize="13" fontWeight="900" textAnchor="middle" fontFamily={THEME.fontMono}>RPM</text>
                  </g>
                ) : (
                  /* Beat 3: Rear View Dual Nitro Jet Flames */
                  <g>
                    <rect x="-68" y="0" width="136" height="48" rx="14" fill={THEME.accent} stroke="#0F172A" strokeWidth="3" />
                    <rect x="-56" y="8" width="112" height="6" rx="3" fill="#EF4444" />
                    <rect x="-44" y="44" width="18" height="12" rx="4" fill="#0F172A" />
                    <rect x="26" y="44" width="18" height="12" rx="4" fill="#0F172A" />
                    <g transform={\`translate(-35, 56) scale(1, \${0.6 + midActionEase * 0.9 + Math.sin(t * 22) * 0.3})\`}><polygon points="-8,0 0,34 8,0" fill="#00F0FF" /></g>
                    <g transform={\`translate(35, 56) scale(1, \${0.6 + midActionEase * 0.9 + Math.sin(t * 22) * 0.3})\`}><polygon points="-8,0 0,34 8,0" fill="#00F0FF" /></g>
                  </g>
                )}
              </g>
            ) : IS_TECH ? (
              <g transform={\`translate(160, 130) scale(\${0.88 + 0.12 * enter})\`}>
                {activeIdx % 4 === 0 ? (
                  /* Beat 0: Terminal Window & Code Editor */
                  <g>
                    <rect x="-110" y="-72" width="220" height="144" rx="14" fill="#0F172A" stroke={THEME.accent} strokeWidth="2" />
                    <circle cx="-94" cy="-56" r="4" fill="#EF4444" /><circle cx="-82" cy="-56" r="4" fill="#F59E0B" /><circle cx="-70" cy="-56" r="4" fill="#10B981" />
                    <line x1="-110" y1="-44" x2="110" y2="-44" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
                    <rect x="-94" y="-30" width="72" height="6" rx="3" fill="#38BDF8" />
                    <rect x="-14" y="-30" width="48" height="6" rx="3" fill="#F472B6" />
                    <rect x="-82" y="-14" width="86" height="6" rx="3" fill="#34D399" />
                    <rect x="-82" y="2" width="118" height="6" rx="3" fill="#FBBF24" />
                  </g>
                ) : activeIdx % 4 === 1 ? (
                  /* Beat 1: Neural Network & Synaptic Core */
                  <g>
                    {[-70, 0, 70].map((nx, ni) => (
                      <g key={ni}>
                        <circle cx={nx} cy="-30" r="14" fill="#0F172A" stroke={THEME.accent} strokeWidth="2.5" />
                        <circle cx={nx} cy="30" r="14" fill="#0F172A" stroke={THEME.secondary} strokeWidth="2.5" />
                        <line x1={nx} y1="-16" x2={nx} y2="16" stroke="#38BDF8" strokeWidth="2" strokeDasharray="3 3" />
                      </g>
                    ))}
                    <line x1="-56" y1="-30" x2="-14" y2="-30" stroke="#38BDF8" strokeWidth="2" />
                    <line x1="14" y1="-30" x2="56" y2="-30" stroke="#38BDF8" strokeWidth="2" />
                    <circle cx="0" cy="0" r={16 + midActionEase * 8} fill={THEME.accent} opacity="0.75" />
                  </g>
                ) : activeIdx % 4 === 2 ? (
                  /* Beat 2: Cloud Datacenter Server Rack */
                  <g>
                    <rect x="-84" y="-68" width="168" height="136" rx="10" fill="#0F172A" stroke="#64748B" strokeWidth="2.5" />
                    {[-40, -10, 20].map((sy, si) => (
                      <g key={si}>
                        <rect x="-74" y={sy} width="148" height="24" rx="5" fill="#1E293B" stroke="#475569" strokeWidth="1.5" />
                        <circle cx="-56" cy={sy + 12} r="4" fill={si === 0 ? '#10B981' : '#38BDF8'} />
                        <circle cx="-42" cy={sy + 12} r="4" fill="#F59E0B" />
                        <line x1="-20" y1={sy + 12} x2="58" y2={sy + 12} stroke="#38BDF8" strokeWidth="2" strokeDasharray="4 4" strokeDashoffset={t * -20} />
                      </g>
                    ))}
                  </g>
                ) : (
                  /* Beat 3: Mobile UI Interface Mockup */
                  <g>
                    <rect x="-56" y="-76" width="112" height="152" rx="18" fill="#0F172A" stroke={THEME.accent} strokeWidth="2.5" />
                    <rect x="-38" y="-60" width="76" height="28" rx="8" fill="#1E293B" />
                    <circle cx="0" cy="6" r="20" fill="none" stroke={THEME.secondary} strokeWidth="2.5" />
                    <path d="M-8 6 L-2 12 L10 0" fill="none" stroke="#10B981" strokeWidth="2.5" strokeLinecap="round" />
                    <rect x="-38" y="38" width="76" height="10" rx="5" fill={THEME.accent} opacity={0.8} />
                  </g>
                )}
              </g>
            ) : IS_FINANCE ? (
              <g transform={\`translate(160, 130) scale(\${0.88 + 0.12 * enter})\`}>
                {activeIdx % 4 === 0 ? (
                  /* Beat 0: Candlestick Bull Run Growth Chart */
                  <g>
                    <polyline points={\`-90,48 -40,\${28 - midActionEase * 22} 10,\${8 - midActionEase * 28} 60,\${-22 - midActionEase * 32} 96,-58\`} fill="none" stroke="#10B981" strokeWidth="4" strokeLinecap="round" />
                    {[-60, -20, 20, 60].map((bx, bIdx) => {
                      const bh = (26 + bIdx * 22) * (0.6 + midActionEase * 0.5);
                      return <rect key={bIdx} x={bx - 12} y={54 - bh} width="24" height={bh} rx="6" fill={bIdx === 3 ? '#10B981' : THEME.accent} opacity={0.5 + bIdx * 0.14} />;
                    })}
                    <g transform={\`translate(64, -62) scale(\${easeOutBack(midAction)})\`}>
                      <rect x="-26" y="-12" width="52" height="24" rx="8" fill="#10B981" />
                      <text x="0" y="5" fill="#FFFFFF" fontSize="12" fontWeight="900" textAnchor="middle" fontFamily={THEME.fontMono}>+{Math.round(40 + midActionEase * 100)}%</text>
                    </g>
                  </g>
                ) : activeIdx % 4 === 1 ? (
                  /* Beat 1: Vault Safe & Stacked Gold Bullion */
                  <g>
                    <rect x="-76" y="-56" width="152" height="112" rx="16" fill="#1E293B" stroke="#F59E0B" strokeWidth="3" />
                    <circle cx="0" cy="0" r="28" fill="#0F172A" stroke="#F59E0B" strokeWidth="3" />
                    <circle cx="0" cy="0" r="12" fill="#F59E0B" />
                    {[-42, -14, 14, 42].map((gx, gi) => (
                      <rect key={gi} x={gx - 10} y="24" width="20" height="12" rx="3" fill="#FBBF24" stroke="#B45309" strokeWidth="1.5" />
                    ))}
                  </g>
                ) : activeIdx % 4 === 2 ? (
                  /* Beat 2: Digital Crypto Coin Token */
                  <g>
                    <circle cx="0" cy="0" r={46 + Math.sin(t * 3) * 3} fill="#F59E0B" stroke="#B45309" strokeWidth="3.5" />
                    <circle cx="0" cy="0" r="36" fill="none" stroke="#FDE047" strokeWidth="2" strokeDasharray="5 5" />
                    <text x="0" y="12" fill="#78350F" fontSize="36" fontWeight="900" textAnchor="middle" fontFamily={THEME.fontMono}>₿</text>
                    <ellipse cx="0" cy="0" rx="72" ry="18" fill="none" stroke="#FBBF24" strokeWidth="2" opacity="0.6" transform="rotate(-24)" />
                  </g>
                ) : (
                  /* Beat 3: Global Wealth Transfer Network */
                  <g>
                    <circle cx="0" cy="0" r="54" fill="none" stroke="#10B981" strokeWidth="2" strokeDasharray="6 6" />
                    {[-48, 48].map((px, pi) => (
                      <g key={pi} transform={\`translate(\${px}, \${pi === 0 ? -24 : 24})\`}>
                        <circle r="18" fill="#0F172A" stroke="#10B981" strokeWidth="2.5" />
                        <text y="5" fill="#10B981" fontSize="13" fontWeight="900" textAnchor="middle">$</text>
                      </g>
                    ))}
                    <line x1="-30" y1="-15" x2="30" y2="15" stroke="#10B981" strokeWidth="3" strokeDasharray="6 6" strokeDashoffset={t * -30} />
                  </g>
                )}
              </g>
            ) : IS_NATURE ? (
              <g transform={\`translate(160, 130) scale(\${0.88 + 0.12 * enter})\`}>
                {activeIdx % 4 === 0 ? (
                  /* Beat 0: Ocean Wave Surge & Golden Sun */
                  <g>
                    <circle cx="68" cy="-48" r="24" fill="#FBBF24" opacity="0.9" />
                    <path d={\`M-130,42 Q-65,\${24 + Math.sin(t * 3) * 12} 0,42 T130,42 L130,88 L-130,88 Z\`} fill="#0284C7" opacity="0.85" />
                    <path d={\`M-130,56 Q-65,\${42 + Math.cos(t * 3.5) * 10} 0,56 T130,56 L130,88 L-130,88 Z\`} fill="#0369A1" />
                    <g transform={\`translate(\${-48 + midActionEase * 60}, \${-24 + Math.sin(t * 4) * 8}) scale(\${0.7 + midActionEase * 0.3})\`}>
                      <path d="M-14,0 Q0,-12 14,0 Q0,-4 -14,0 Z" fill="#1E293B" />
                    </g>
                  </g>
                ) : activeIdx % 4 === 1 ? (
                  /* Beat 1: Mountain Pine Forest Ridge */
                  <g>
                    <polygon points="-110,64 -40,-34 30,64" fill="#334155" />
                    <polygon points="-20,64 48,-46 116,64" fill="#475569" />
                    {[-60, -10, 40].map((tx, ti) => (
                      <polygon key={ti} points={\`\${tx},64 \${tx + 16},18 \${tx + 32},64\`} fill="#15803D" />
                    ))}
                  </g>
                ) : activeIdx % 4 === 2 ? (
                  /* Beat 2: Sprouting Plant & Blooming Leaf */
                  <g>
                    <path d="M-70,52 Q0,44 70,52 L70,84 L-70,84 Z" fill="#78350F" />
                    <path d={\`M0,52 Q\${Math.sin(t * 3) * 8},10 0,\${-30 - midActionEase * 20}\`} fill="none" stroke="#22C55E" strokeWidth="5" strokeLinecap="round" />
                    <ellipse cx="-16" cy="-10" rx="14" ry="7" fill="#16A34A" transform="rotate(-30 -16 -10)" />
                    <ellipse cx="16" cy="-22" rx="14" ry="7" fill="#16A34A" transform="rotate(30 16 -22)" />
                  </g>
                ) : (
                  /* Beat 3: Moonlit Night Lake & Floating Fireflies */
                  <g>
                    <circle cx="-56" cy="-44" r="22" fill="#FEF3C7" />
                    <circle cx="-48" cy="-48" r="20" fill={THEME.bg} />
                    <ellipse cx="0" cy="52" rx="100" ry="24" fill="#1E293B" />
                    {[0, 1, 2, 3].map((fi) => (
                      <circle key={fi} cx={Math.sin(t * 2 + fi * 1.5) * 60} cy={Math.cos(t * 1.8 + fi * 1.2) * 25} r="3" fill="#FDE047" opacity={0.8} />
                    ))}
                  </g>
                )}
              </g>
            ) : isPaperCard ? (
              <g>
                {activeIdx % 4 === 0 ? (
                  /* Beat 0: Hero Emblem with Yellow Marker Highlighter Sweep */
                  <g transform="translate(160, 126)">
                    <rect x="-84" y="-52" width={168 * enter} height="28" rx="8" fill={THEME.accent} opacity="0.35" />
                    <rect x="-76" y="-44" width="152" height="96" rx="16" fill={THEME.paper} stroke={THEME.ink} strokeWidth="2.5" />
                    <circle cx="0" cy="4" r="26" fill={THEME.accent} stroke={THEME.ink} strokeWidth="2" />
                    <path d="M-10,4 L-2,12 L12,-4" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                  </g>
                ) : activeIdx % 4 === 1 ? (
                  /* Beat 1: Hand-Drawn 3-Step Checklist Card */
                  <g transform="translate(160, 126)">
                    <rect x="-92" y="-62" width="184" height="124" rx="14" fill={THEME.paper} stroke={THEME.ink} strokeWidth="2.5" />
                    {[0, 1, 2].map((row) => (
                      <g key={row} transform={\`translate(-72, \${-36 + row * 34})\`}>
                        <rect x="0" y="0" width="18" height="18" rx="4" fill={THEME.paper} stroke={THEME.ink} strokeWidth="2" />
                        {(isCue1 || row === 0) && (isCue2 || row <= 1) && (
                          <path d="M3,9 L7,13 L15,4" fill="none" stroke={THEME.accent} strokeWidth="2.5" strokeLinecap="round" />
                        )}
                        <rect x="28" y="5" width={88 - row * 16} height="7" rx="3.5" fill={THEME.ink} opacity="0.55" />
                      </g>
                    ))}
                  </g>
                ) : activeIdx % 4 === 2 ? (
                  /* Beat 2: Comparison Split Metric Diagram */
                  <g transform="translate(160, 126)">
                    <polyline points={\`-80,48 -30,\${24 - progress * 20} 20,\${-8 - progress * 24} 80,-44\`} fill="none" stroke={THEME.accent} strokeWidth="5" strokeLinecap="round" strokeDasharray="260" strokeDashoffset={260 * (1 - progress)} />
                    <circle cx="80" cy="-44" r="6" fill={THEME.accent} stroke={THEME.ink} strokeWidth="2" />
                    <rect x="-86" y="-56" width="60" height="26" rx="6" fill={THEME.secondary} opacity="0.25" />
                    <rect x="26" y="24" width="60" height="26" rx="6" fill={THEME.accent} opacity="0.25" />
                  </g>
                ) : (
                  /* Beat 3: Highlighted Takeaway Certificate & Seal */
                  <g transform="translate(160, 126)">
                    <rect x="-88" y="-58" width="176" height="116" rx="16" fill={THEME.paper} stroke={THEME.ink} strokeWidth="2.5" />
                    <rect x="-68" y="-40" width="136" height="12" rx="4" fill={THEME.accent} />
                    <rect x="-68" y="-18" width="108" height="8" rx="4" fill={THEME.ink} opacity="0.4" />
                    <rect x="-68" y="-2" width="84" height="8" rx="4" fill={THEME.ink} opacity="0.3" />
                    <g transform={\`translate(52, 26) scale(\${easeOutBack(midAction)})\`}>
                      <circle r="18" fill={THEME.secondary} stroke={THEME.ink} strokeWidth="2" />
                      <circle r="12" fill={THEME.paper} />
                      <path d="M-5,0 L-1,4 L7,-4" fill="none" stroke={THEME.ink} strokeWidth="2" strokeLinecap="round" />
                    </g>
                  </g>
                )}
              </g>
            ) : isAnime ? (
              <g transform="translate(160, 128)">
                {activeIdx % 4 === 0 ? (
                  /* Beat 0: Hero Focus & Radial Manga Speedlines */
                  <g>
                    {Array.from({ length: 14 }).map((_, i) => {
                      const a = (i / 14) * Math.PI * 2 + t * 0.35;
                      return <line key={i} x1={Math.cos(a) * 44} y1={Math.sin(a) * 44} x2={Math.cos(a) * (110 + midActionEase * 18)} y2={Math.sin(a) * (110 + midActionEase * 18)} stroke={i % 2 ? THEME.accent : THEME.secondary} strokeWidth={i % 3 === 0 ? 5 : 2.5} strokeLinecap="round" opacity="0.85" />;
                    })}
                    <circle r={44 + midActionEase * 4} fill={THEME.accent} stroke="#141418" strokeWidth="3.5" />
                    <circle cx="-14" cy="-8" r="6" fill="#141418" /><circle cx="14" cy="-8" r="6" fill="#141418" />
                    <path d="M-12,14 Q0,24 12,14" fill="none" stroke="#141418" strokeWidth="3.5" strokeLinecap="round" />
                  </g>
                ) : activeIdx % 4 === 1 ? (
                  /* Beat 1: Diagonal Manga Blade Slash Panel */
                  <g>
                    <polygon points="-110,-50 110,-10 90,50 -110,30" fill="#18181B" stroke={THEME.accent} strokeWidth="3" />
                    <line x1="-120" y1="40" x2="120" y2="-40" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
                    <circle cx="0" cy="0" r="14" fill={THEME.secondary} />
                  </g>
                ) : activeIdx % 4 === 2 ? (
                  /* Beat 2: Power Charging Energy Aura */
                  <g>
                    <circle r={36 + Math.sin(t * 6) * 6} fill="none" stroke={THEME.accent} strokeWidth="4" strokeDasharray="8 8" transform={\`rotate(\${t * 60})\`} />
                    <circle r="22" fill={THEME.secondary} opacity="0.85" />
                    <circle r="8" fill="#FFFFFF" />
                  </g>
                ) : (
                  /* Beat 3: Sakuga Star Impact Explosion */
                  <g transform={\`scale(\${easeOutBack(midAction)})\`}>
                    <polygon points="0,-64 16,-20 62,-18 24,12 38,56 0,28 -38,56 -24,12 -62,-18 -16,-20" fill={THEME.accent} stroke="#141418" strokeWidth="3" />
                    <circle r="18" fill="#FFFFFF" />
                  </g>
                )}
              </g>
            ) : isProcedural ? (
              /* Procedural Generative Engine: 4 Distinct Narrative Scenes Dispatched Per Beat */
              <g transform="translate(160, 130)">
                {activeIdx % 4 === 0 ? (
                  /* Beat 0: Living Horizon Ridge & Rising Celestial Sun with Layered Atmospheric Parallax */
                  <g>
                    <circle cx="0" cy={-20 - Math.sin(t * 1.5) * 12} r="46" fill={THEME.accent} opacity="0.85" />
                    <circle cx="0" cy={-20 - Math.sin(t * 1.5) * 12} r="64" fill="none" stroke={THEME.secondary} strokeWidth="2.5" opacity={0.4 + 0.3 * Math.sin(t * 3)} />
                    <path d={\`M-130,55 Q-65,\${30 + Math.sin(t * 1.2) * 8} 0,45 Q65,\${25 - Math.sin(t * 1.2) * 8} 130,55 L130,85 L-130,85 Z\`} fill={THEME.secondary} opacity="0.35" />
                    <path d={\`M-130,68 Q-40,\${50 + Math.cos(t * 1.5) * 6} 20,62 Q80,\${48 - Math.cos(t * 1.5) * 6} 130,70 L130,88 L-130,88 Z\`} fill={THEME.accent} opacity="0.55" />
                    <path d="M-130,78 Q-50,72 30,76 Q90,70 130,82 L130,90 L-130,90 Z" fill={THEME.ink} opacity="0.8" />
                  </g>
                ) : activeIdx % 4 === 1 ? (
                  /* Beat 1: Fluid Dynamic Waveform Harmonics & Flowing Energy Current */
                  <g>
                    {[-28, -10, 8, 26].map((offsetY, idx) => {
                      const waveFreq = 0.04 + idx * 0.012;
                      const waveAmp = 14 + idx * 4;
                      const pathStr = Array.from({ length: 26 }).map((_, pt) => {
                        const px = -125 + pt * 10;
                        const py = offsetY + Math.sin(t * 3.5 + px * waveFreq + idx) * waveAmp;
                        return \`\${pt === 0 ? 'M' : 'L'}\${px.toFixed(1)},\${py.toFixed(1)}\`;
                      }).join(' ');
                      return (
                        <path key={idx} d={pathStr} fill="none" stroke={idx % 2 === 0 ? THEME.accent : THEME.secondary} strokeWidth={3 - idx * 0.4} opacity={0.9 - idx * 0.15} strokeLinecap="round" />
                      );
                    })}
                    <circle cx={Math.sin(t * 2.5) * 45} cy={Math.cos(t * 2.5) * 18} r={14 + midActionEase * 6} fill={THEME.accent} stroke="#FFFFFF" strokeWidth="2.5" />
                  </g>
                ) : activeIdx % 4 === 2 ? (
                  /* Beat 2: Concentric Energy Core & Geometric Harmonic Visualizer */
                  <g>
                    {[22, 38, 54, 72].map((radius, rIdx) => (
                      <circle key={rIdx} cx="0" cy="0" r={radius + Math.sin(t * 4 + rIdx) * 5} fill="none" stroke={rIdx % 2 === 0 ? THEME.accent : THEME.secondary} strokeWidth={2.5 - rIdx * 0.4} strokeDasharray={rIdx === 1 ? "8 6" : rIdx === 3 ? "4 8" : undefined} opacity={0.8 - rIdx * 0.15} transform={\`rotate(\${t * (rIdx % 2 === 0 ? 25 : -25)})\`} />
                    ))}
                    <circle cx="0" cy="0" r={16 + midActionEase * 6} fill={THEME.accent} />
                    <circle cx="0" cy="0" r="8" fill="#FFFFFF" />
                  </g>
                ) : (
                  /* Beat 3: Cosmic Particle Burst & Radiant Star Explosion Climax */
                  <g transform={\`scale(\${0.9 + midActionEase * 0.25})\`}>
                    {Array.from({ length: 16 }).map((_, i) => {
                      const angle = (i / 16) * Math.PI * 2 + t * 0.4;
                      const dist = 32 + midActionEase * 38 + Math.sin(t * 3 + i) * 8;
                      const p1 = Math.cos(angle) * 16;
                      const q1 = Math.sin(angle) * 16;
                      const p2 = Math.cos(angle) * dist;
                      const q2 = Math.sin(angle) * dist;
                      return (
                        <line key={i} x1={p1} y1={q1} x2={p2} y2={q2} stroke={i % 2 === 0 ? THEME.accent : THEME.secondary} strokeWidth={i % 4 === 0 ? 3.5 : 2} strokeLinecap="round" opacity={0.85} />
                      );
                    })}
                    <polygon points="0,-36 9,-11 34,-9 14,8 20,32 0,16 -20,32 -14,8 -34,-9 -9,-11" fill={THEME.accent} stroke={THEME.secondary} strokeWidth="2.5" />
                    <circle cx="0" cy="0" r="10" fill="#FFFFFF" />
                  </g>
                )}
              </g>
            ) : isMinimal ? (
              <g transform="translate(160, 130)">
                {activeIdx % 2 === 0 ? (
                  <g transform="translate(-124, -60)">
                    {[0, 1, 2].map((row) => {
                      const w = (52 + ((activeIdx * 37 + row * 29) % 38)) * clamp(progress * 1.4 - row * 0.18 + midActionEase * 0.2, 0.08, 1);
                      return (
                        <g key={row}>
                          <rect x="0" y={row * 44} width="248" height="34" rx="10" fill={THEME.paper} stroke={THEME.border} strokeWidth="1.5" />
                          <rect x="12" y={row * 44 + 13} width={w * 1.55} height="8" rx="4" fill={row === 0 ? THEME.accent : THEME.secondary} opacity={0.5 + row * 0.2} />
                          <text x="236" y={row * 44 + 22} fill={THEME.ink} fontSize="13" fontWeight="800" fontFamily={THEME.fontMono} textAnchor="end">{Math.round(w)}%</text>
                        </g>
                      );
                    })}
                  </g>
                ) : (
                  <g>
                    <circle cx="0" cy="0" r="52" fill="none" stroke={THEME.border} strokeWidth="8" />
                    <circle cx="0" cy="0" r="52" fill="none" stroke={THEME.accent} strokeWidth="8" strokeDasharray="326" strokeDashoffset={326 * (1 - progress)} strokeLinecap="round" transform="rotate(-90)" />
                    <text x="0" y="8" fill={THEME.ink} fontSize="24" fontWeight="900" textAnchor="middle" fontFamily={THEME.fontMono}>{Math.round(progress * 100)}%</text>
                  </g>
                )}
              </g>
            ) : (
              /* Default Multi-Scene Tactile Hero Dispatched Per Beat */
              <g transform={\`translate(160, \${134 + floatY}) scale(\${bounceX}, \${bounceY})\`}>
                <ellipse cx="0" cy="68" rx={48 * bounceX} ry="11" fill="rgba(0,0,0,0.25)" />
                {activeIdx % 4 === 0 ? (
                  /* Hero Pose 0: Cheerful Avatar with Specular Highlight */
                  <g>
                    <rect x="-46" y="-44" width="92" height="96" rx={28} fill={THEME.accent} stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} />
                    <circle cx="-16" cy="-4" r="7.5" fill="#141418" /><circle cx="16" cy="-4" r="7.5" fill="#141418" />
                    <circle cx="-18" cy="-6.5" r="2.8" fill="#FFFFFF" /><circle cx="14" cy="-6.5" r="2.8" fill="#FFFFFF" />
                    <path d="M-10,10 Q0,21 10,10" fill="none" stroke="#141418" strokeWidth="3.5" strokeLinecap="round" />
                    <circle cx={Math.cos(t * 2.4) * 60} cy={Math.sin(t * 2.4) * 28 - 20} r="16" fill={THEME.secondary} stroke="#FFFFFF" strokeWidth="2" />
                  </g>
                ) : activeIdx % 4 === 1 ? (
                  /* Hero Pose 1: Action Discovery with Magnifying Glass / Tool */
                  <g>
                    <rect x="-46" y="-44" width="92" height="96" rx={28} fill={THEME.secondary} stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} />
                    <circle cx="-16" cy="-4" r="7.5" fill="#141418" /><circle cx="16" cy="-4" r="7.5" fill="#141418" />
                    <path d="M-10,12 Q0,16 10,12" fill="none" stroke="#141418" strokeWidth="3.5" strokeLinecap="round" />
                    <g transform={\`translate(38, -12) scale(\${0.8 + midActionEase * 0.3})\`}>
                      <circle cx="0" cy="0" r="18" fill="none" stroke={THEME.accent} strokeWidth="4" />
                      <line x1="12" y1="12" x2="26" y2="26" stroke={THEME.accent} strokeWidth="4" strokeLinecap="round" />
                    </g>
                  </g>
                ) : activeIdx % 4 === 2 ? (
                  /* Hero Pose 2: Insight / Idea Burst with Glowing Star */
                  <g>
                    <rect x="-46" y="-44" width="92" height="96" rx={28} fill={THEME.accent} stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} />
                    <circle cx="-16" cy="-4" r="7.5" fill="#141418" /><circle cx="16" cy="-4" r="7.5" fill="#141418" />
                    <path d="M-6,8 Q0,16 6,8" fill="none" stroke="#141418" strokeWidth="3.5" strokeLinecap="round" />
                    <g transform="translate(0, -64)">
                      <polygon points="0,-16 5,-4 16,-4 8,4 12,16 0,8 -12,16 -8,4 -16,-4 -5,-4" fill="#FBBF24" />
                    </g>
                  </g>
                ) : (
                  /* Hero Pose 3: Celebration / Payoff Trophy */
                  <g>
                    <rect x="-46" y="-44" width="92" height="96" rx={28} fill={THEME.secondary} stroke="rgba(255,255,255,0.35)" strokeWidth={1.5} />
                    <circle cx="-16" cy="-4" r="7.5" fill="#141418" /><circle cx="16" cy="-4" r="7.5" fill="#141418" />
                    <path d="M-12,8 Q0,24 12,8" fill="none" stroke="#141418" strokeWidth="3.5" strokeLinecap="round" />
                    <g transform={\`translate(0, -60) scale(\${easeOutBack(midAction)})\`}>
                      <polygon points="-16,-12 16,-12 12,10 -12,10" fill="#FBBF24" stroke="#B45309" strokeWidth="2" />
                      <line x1="0" y1="10" x2="0" y2="20" stroke="#B45309" strokeWidth="3" />
                      <rect x="-10" y="20" width="20" height="6" rx="2" fill="#B45309" />
                    </g>
                  </g>
                )}
              </g>
            )}`;
}
