/**
 * ZEROLENS — Auth Page
 * Full-screen space-themed login/signup experience.
 */

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '../../lib/supabase';
import BrandLogo from '../common/BrandLogo';
import { useAppStore } from '../../store';
import { hasPendingLandingDraftFlag, loadPendingLandingDraft } from '../../utils/landingDraftStorage';
import { getAuthReturnTarget, clearAuthReturnTarget } from '../../utils/authRedirect';
import { trackMetaEvent } from '../../utils/metaPixel';

// ─── DESIGN TOKENS ────────────────────────────────────────────
const T = {
    lime: '#c8f135',
    limeGlow: '#9ef01a',
    limeDim: 'rgba(200, 241, 53, 0.1)',
    cyan: '#00ffe0',
    red: '#ff3a3a',
    bg: '#050505',
    bg2: '#0c0c0c',
    white: '#f0ede8',
    gray: '#2a2a2a',
    gray2: '#1a1a1a',
};

// ─── HELPER: STARFIELD BACKGROUD ──────────────────────────────
function StarField() {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        let width = canvas.width = window.innerWidth;
        let height = canvas.height = window.innerHeight;

        const stars = Array.from({ length: 150 }, () => ({
            x: Math.random() * width,
            y: Math.random() * height,
            size: Math.random() * 1.5,
            speed: 0.2 + Math.random() * 0.5,
            opacity: 0.1 + Math.random() * 0.8
        }));

        let animationFrame;
        const render = () => {
            ctx.clearRect(0, 0, width, height);
            stars.forEach(star => {
                ctx.fillStyle = `rgba(200, 241, 53, ${star.opacity})`;
                ctx.beginPath();
                ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
                ctx.fill();

                star.y -= star.speed;
                if (star.y < 0) star.y = height;
            });
            animationFrame = requestAnimationFrame(render);
        };

        const handleResize = () => {
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
        };

        render();
        window.addEventListener('resize', handleResize);
        return () => {
            cancelAnimationFrame(animationFrame);
            window.removeEventListener('resize', handleResize);
        };
    }, []);

    return <canvas ref={canvasRef} style={{ position: 'absolute', inset: 0, zIndex: 0, opacity: 0.6 }} />;
}

export default function AuthPage({ onAuthSuccess, isModal = false }) {
    const pendingLandingUgcDraft = useAppStore((s) => s.pendingLandingUgcDraft);
    const setActiveTab = useAppStore((s) => s.setActiveTab);
    const isSampleTrialFlow = Boolean(pendingLandingUgcDraft || hasPendingLandingDraftFlag());
    const authReturnTarget = !isSampleTrialFlow ? getAuthReturnTarget() : null;
    const [isLogin, setIsLogin] = useState(() => !isSampleTrialFlow);
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isForgotPassword, setIsForgotPassword] = useState(false);

    // Helper to ensure profile exists
    const ensureProfile = async (user) => {
        if (!user) return;
        try {
            const { data, error: profileError } = await supabase
                .from('profiles')
                .select('id')
                .eq('id', user.id)
                .maybeSingle();
            
            if (!data && !profileError) {
                // Create profile if missing
                await supabase.from('profiles').insert({
                    id: user.id,
                    email: user.email,
                    full_name: user.user_metadata?.full_name || '',
                    shorts_balance: 60, // Default starting balance: 60 Free Shorts (50⚡ Video + 10⚡ Images)
                    tier: 'FREE',
                    brand_voice: {
                        free_tier: true,
                        free_video_credits: 50,
                        free_image_credits: 10,
                        free_gpt_images_used: 0,
                        max_free_gpt_images: 2
                    }
                });
            }
        } catch (e) {
            console.error("Error ensuring profile:", e);
        }
    };

    // Load fonts
    useEffect(() => {
        const id = 'ag-fonts-auth';
        if (document.getElementById(id)) return;
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Mono:wght@300;400;500&family=Syne:wght@400;700;800&display=swap';
        document.head.appendChild(link);
    }, []);

    const handleGoogleSignIn = async () => {
        setError('');
        setSuccess('');
        if (!supabase) {
            setError('Supabase is not configured. Check your .env file.');
            return;
        }
        setGoogleLoading(true);
        try {
            try {
                sessionStorage.setItem('zerolens_oauth_pending', '1');
            } catch {
                // Ignore storage errors in private browsing
            }
            const { error: oauthError } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    redirectTo: window.location.origin,
                    queryParams: {
                        prompt: 'select_account',
                    },
                },
            });
            if (oauthError) throw oauthError;
        } catch (err) {
            try {
                sessionStorage.removeItem('zerolens_oauth_pending');
            } catch {
                // Ignore storage errors
            }
            setError(err.message || 'Google sign-in failed. Please try again.');
            setGoogleLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (!email) {
            setError('Please enter your email.');
            return;
        }

        setLoading(true);

        try {
            if (!supabase) {
                setError('Supabase is not configured. Check your .env file.');
                setLoading(false);
                return;
            }

            if (isForgotPassword) {
                const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
                    redirectTo: window.location.origin,
                });
                if (resetError) throw resetError;
                setSuccess('Password reset link sent! Check your email.');
                setLoading(false);
                return;
            }

            if (!password) {
                setError('Please enter your password.');
                setLoading(false);
                return;
            }

            if (!isLogin && password !== confirmPassword) {
                setError('Passwords do not match.');
                setLoading(false);
                return;
            }

            if (password.length < 6) {
                setError('Password must be at least 6 characters.');
                setLoading(false);
                return;
            }

            if (isLogin) {
                const { data, error: authError } = await supabase.auth.signInWithPassword({
                    email,
                    password,
                });
                if (authError) throw authError;
                if (data?.user) {
                    await ensureProfile(data.user);
                    onAuthSuccess(data.user);
                }
            } else {
                if (!fullName) {
                    setError('Please enter your full name.');
                    setLoading(false);
                    return;
                }
                const savedDraft = pendingLandingUgcDraft ||
                    (hasPendingLandingDraftFlag() ? await loadPendingLandingDraft() : null);
                if (savedDraft) {
                    await useAppStore.getState().setPendingLandingUgcDraft({
                        ...savedDraft,
                        signupEmail: email.trim().toLowerCase(),
                    });
                }
                const { data, error: authError } = await supabase.auth.signUp({
                    email,
                    password,
                    options: {
                        data: {
                            full_name: fullName,
                        }
                    }
                });
                if (authError) throw authError;
                if (data?.user && !data.user.identities?.length) {
                    setError('An account with this email already exists.');
                } else if (data?.session) {
                    trackMetaEvent(
                        'CompleteRegistration',
                        { status: 'confirmed', content_name: 'ZeroLens Account' },
                        { userData: { email, externalId: data.user?.id, firstName: fullName.split(/\s+/)[0] } }
                    );
                    await ensureProfile(data.user);
                    onAuthSuccess(data.user);
                } else {
                    trackMetaEvent(
                        'CompleteRegistration',
                        { status: 'pending_email', content_name: 'ZeroLens Account' },
                        { userData: { email, externalId: data?.user?.id, firstName: fullName.split(/\s+/)[0] } }
                    );
                    setSuccess('Account created! Check your email for a confirmation link.');
                    setIsLogin(true);
                    setPassword('');
                    setConfirmPassword('');
                }
            }
        } catch (err) {
            setError(err.message || 'Authentication failed. Please try again.');
        }
        setLoading(false);
    };

    const inputStyle = {
        width: '100%',
        background: 'rgba(255,255,255,0.02)',
        border: '1px solid rgba(240,237,232,0.05)',
        borderRadius: 12,
        padding: isModal ? '10px 14px' : '13px 16px',
        fontFamily: "'Syne',sans-serif",
        fontSize: 13,
        color: T.white,
        outline: 'none',
        transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
    };

    return (
        <div style={{
            minHeight: isModal ? 'auto' : '100vh',
            height: isModal ? 'auto' : undefined,
            background: isModal ? 'transparent' : T.bg,
            color: T.white,
            fontFamily: "'Syne',sans-serif",
            display: 'flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            position: 'relative',
            overflowX: 'hidden',
            overflowY: isModal ? 'visible' : 'auto',
        }}>
            {/* ── Background Layer ── */}
            {!isModal && <StarField />}

            {/* Ambient Nebula Glows */}
            <div style={{
                position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 1,
                background: isModal ? 'transparent' : 'radial-gradient(circle at 20% 30%, rgba(200,241,53,0.06) 0%, transparent 60%), radial-gradient(circle at 80% 70%, rgba(0,255,224,0.04) 0%, transparent 60%)',
            }} />

            {/* ── Main Layout Container ── */}
            <div style={{
                position: 'relative',
                zIndex: 10,
                width: '100%',
                minHeight: isModal ? 'auto' : '100vh',
                height: 'auto',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'flex-start',
                padding: isModal ? '16px 8px 24px 8px' : '20px 20px 40px 20px',
                margin: isModal ? undefined : '0 auto',
            }}>

                {/* Branding Section */}
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                    style={{ textAlign: 'center', marginBottom: isModal ? 10 : 16 }}
                >
                    <BrandLogo size={isModal ? 28 : 34} className="mb-2 mx-auto drop-shadow-[0_0_20px_rgba(200,241,53,0.3)]" />
                    <h1 style={{
                        fontFamily: "'Bebas Neue',sans-serif",
                        fontSize: isModal ? 30 : 38,
                        letterSpacing: '0.1em',
                        lineHeight: 0.9,
                        marginBottom: 4,
                        color: T.white,
                        textShadow: '0 0 40px rgba(255,255,255,0.1)'
                    }}>
                        ZEROLENS
                    </h1>
                    <p style={{
                        fontFamily: "'DM Mono',monospace",
                        fontSize: 7.5,
                        letterSpacing: '0.4em',
                        color: T.lime,
                        textTransform: 'uppercase',
                        opacity: 0.6
                    }}>
                        Future of Cinematic Creation
                    </p>
                </motion.div>

                {/* Integrated Auth Form (No floating card look) */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 1, delay: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    style={{
                        width: '100%',
                        maxWidth: 400,
                        position: 'relative',
                    }}
                >
                    {/* Glassmorphic subtle container for the form itself */}
                    <div style={{
                        padding: isModal ? '14px 20px' : '20px 24px',
                        borderRadius: 24,
                        border: '1px solid rgba(255,255,255,0.03)',
                        background: 'rgba(255,255,255,0.01)',
                        backdropFilter: 'blur(10px)',
                    }}>

                        {/* Free Credits Context Banner (when launched from Studio pages) */}
                        {!isSampleTrialFlow && (
                            <div style={{
                                marginBottom: 14,
                                padding: '11px 14px',
                                borderRadius: 16,
                                border: '1px solid rgba(200, 241, 53, 0.28)',
                                background: 'linear-gradient(180deg, rgba(200, 241, 53, 0.1) 0%, rgba(16, 20, 12, 0.85) 100%)',
                                textAlign: 'left',
                            }}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                    marginBottom: 4,
                                }}>
                                    <span style={{
                                        fontFamily: "'DM Mono',monospace",
                                        fontSize: 10,
                                        fontWeight: 700,
                                        letterSpacing: '0.12em',
                                        color: T.lime,
                                        textTransform: 'uppercase',
                                    }}>
                                        SIGN IN OR SIGN UP · FREE CREDITS
                                    </span>
                                    <span style={{
                                        fontFamily: "'DM Mono',monospace",
                                        fontSize: 9.5,
                                        color: '#08090C',
                                        background: T.lime,
                                        padding: '2px 7px',
                                        borderRadius: 999,
                                        fontWeight: 700,
                                    }}>
                                        60⚡ FREE
                                    </span>
                                </div>
                                <p style={{
                                    fontFamily: "'Syne',sans-serif",
                                    fontSize: 12,
                                    lineHeight: 1.45,
                                    color: 'rgba(240,237,232,0.9)',
                                    margin: 0,
                                }}>
                                    Get <strong style={{ color: T.lime }}>10⚡ free image credits</strong> (try <strong>3+ free generations on NB2 2.1</strong> + 2 GPT trials) and <strong style={{ color: T.lime }}>50⚡</strong> for 1 free AI video.
                                    {authReturnTarget?.label ? ` You'll return straight to ${authReturnTarget.label}.` : ''}
                                </p>
                                {!isModal && authReturnTarget?.tab && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const backTab = authReturnTarget.tab;
                                            clearAuthReturnTarget();
                                            setActiveTab?.(backTab);
                                        }}
                                        style={{
                                            marginTop: 8,
                                            padding: 0,
                                            background: 'transparent',
                                            border: 'none',
                                            color: 'rgba(240,237,232,0.65)',
                                            fontFamily: "'DM Mono',monospace",
                                            fontSize: 10.5,
                                            cursor: 'pointer',
                                            textDecoration: 'underline',
                                        }}
                                    >
                                        ← Back to {authReturnTarget.label}
                                    </button>
                                )}
                            </div>
                        )}

                        {/* Free Trial Sample Video Context Banner (when launched from Home Landing Chat Bar) */}
                        {isSampleTrialFlow && (
                            <div style={{
                                marginBottom: 14,
                                padding: '12px 14px',
                                borderRadius: 16,
                                border: '1px solid rgba(200, 241, 53, 0.35)',
                                background: 'linear-gradient(180deg, rgba(200, 241, 53, 0.12) 0%, rgba(16, 20, 12, 0.85) 100%)',
                                textAlign: 'left',
                            }}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 8,
                                    marginBottom: 4,
                                }}>
                                    <span style={{
                                        fontFamily: "'DM Mono',monospace",
                                        fontSize: 10,
                                        fontWeight: 700,
                                        letterSpacing: '0.14em',
                                        color: T.lime,
                                        textTransform: 'uppercase',
                                    }}>
                                        FREE TRIAL · 1 SAMPLE VIDEO
                                    </span>
                                    <span style={{
                                        fontFamily: "'DM Mono',monospace",
                                        fontSize: 9.5,
                                        color: '#08090C',
                                        background: T.lime,
                                        padding: '2px 7px',
                                        borderRadius: 999,
                                        fontWeight: 700,
                                    }}>
                                        0₹ FREE
                                    </span>
                                </div>
                                <p style={{
                                    fontFamily: "'Syne',sans-serif",
                                    fontSize: 12.5,
                                    lineHeight: 1.45,
                                    color: 'rgba(240,237,232,0.92)',
                                    margin: 0,
                                }}>
                                    Create an account or sign in to return to your draft and generate your video.
                                </p>
                                {(pendingLandingUgcDraft?.productDataUrl || pendingLandingUgcDraft?.locationDataUrl || pendingLandingUgcDraft?.selfieDataUrl) && (
                                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                                        {pendingLandingUgcDraft?.productDataUrl && (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 8px', borderRadius: 8, background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(200,241,53,0.3)', fontSize: 10, fontFamily: "'DM Mono',monospace", color: T.lime }}>
                                                <img src={pendingLandingUgcDraft.productDataUrl} alt="" style={{ width: 14, height: 14, borderRadius: 4, objectFit: 'cover' }} />
                                                Product
                                            </span>
                                        )}
                                        {pendingLandingUgcDraft?.locationDataUrl && (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 8px', borderRadius: 8, background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(245,158,11,0.35)', fontSize: 10, fontFamily: "'DM Mono',monospace", color: '#FDE68A' }}>
                                                <img src={pendingLandingUgcDraft.locationDataUrl} alt="" style={{ width: 14, height: 14, borderRadius: 4, objectFit: 'cover' }} />
                                                Location ✓
                                            </span>
                                        )}
                                        {pendingLandingUgcDraft?.selfieDataUrl && (
                                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 8px', borderRadius: 8, background: 'rgba(0,0,0,0.45)', border: '1px solid rgba(56,189,248,0.35)', fontSize: 10, fontFamily: "'DM Mono',monospace", color: '#BAE6FD' }}>
                                                <img src={pendingLandingUgcDraft.selfieDataUrl} alt="" style={{ width: 14, height: 14, borderRadius: 4, objectFit: 'cover' }} />
                                                Selfie ✓
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Mode Toggle Switcher */}
                        {!isForgotPassword && (
                            <div style={{
                                display: 'flex',
                                marginBottom: isModal ? 16 : 20,
                                position: 'relative',
                                borderBottom: '1px solid rgba(255,255,255,0.05)',
                            }}>
                            {['LOGIN', 'SIGN UP'].map((mode, i) => {
                                const active = (i === 0 && isLogin) || (i === 1 && !isLogin);
                                return (
                                    <button
                                        key={mode}
                                        onClick={() => setIsLogin(i === 0)}
                                        style={{
                                            flex: 1,
                                            padding: isModal ? '8px 0' : '12px 0',
                                            fontFamily: "'Bebas Neue',sans-serif",
                                            fontSize: 16,
                                            letterSpacing: '0.1em',
                                            color: active ? T.lime : 'rgba(255,255,255,0.25)',
                                            background: 'transparent',
                                            border: 'none',
                                            cursor: 'pointer',
                                            transition: 'all 0.3s ease',
                                            position: 'relative',
                                        }}
                                    >
                                        {mode}
                                        {active && (
                                            <motion.div
                                                layoutId="mode-underline"
                                                style={{
                                                    position: 'absolute', bottom: -1, left: 0, right: 0,
                                                    height: 2, background: T.lime,
                                                    boxShadow: `0 0 10px ${T.lime}`
                                                }}
                                            />
                                        )}
                                    </button>
                                );
                            })}
                            </div>
                        )}

                        {/* Google OAuth Button */}
                        {!isForgotPassword && (
                            <div style={{ marginBottom: isModal ? 12 : 16 }}>
                                <motion.button
                                    type="button"
                                    whileHover={{ scale: 1.01 }}
                                    whileTap={{ scale: 0.99 }}
                                    disabled={loading || googleLoading}
                                    onClick={handleGoogleSignIn}
                                    style={{
                                        width: '100%',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: 10,
                                        padding: isModal ? '10px 14px' : '12px 16px',
                                        borderRadius: 12,
                                        background: 'rgba(255,255,255,0.06)',
                                        border: '1px solid rgba(255,255,255,0.12)',
                                        color: T.white,
                                        fontFamily: "'Syne',sans-serif",
                                        fontSize: 13,
                                        fontWeight: 700,
                                        letterSpacing: '0.02em',
                                        cursor: (loading || googleLoading) ? 'not-allowed' : 'pointer',
                                        opacity: (loading || googleLoading) ? 0.65 : 1,
                                        transition: 'background 0.2s ease, border-color 0.2s ease',
                                    }}
                                >
                                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                                        <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
                                        <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.94H1.28v3.1A12 12 0 0 0 12 24z" />
                                        <path fill="#FBBC05" d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.28a12 12 0 0 0 0 10.8l4-3.1z" />
                                        <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.6l4 3.1C6.23 6.87 8.88 4.76 12 4.76z" />
                                    </svg>
                                    <span>{googleLoading ? 'CONNECTING TO GOOGLE...' : 'Continue with Google'}</span>
                                </motion.button>

                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 10,
                                    marginTop: isModal ? 12 : 16,
                                    opacity: 0.35,
                                }}>
                                    <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.2)' }} />
                                    <span style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, letterSpacing: '0.18em' }}>OR</span>
                                    <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.2)' }} />
                                </div>
                            </div>
                        )}

                        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: isModal ? 10 : 12 }}>
                            <AnimatePresence>
                                {!isLogin && !isForgotPassword && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        style={{ display: 'flex', flexDirection: 'column', gap: isModal ? 4 : 8, overflow: 'hidden' }}
                                    >
                                        <label style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, letterSpacing: '0.2em', opacity: 0.3 }}>FULL_NAME</label>
                                        <input
                                            type="text"
                                            value={fullName}
                                            onChange={(e) => setFullName(e.target.value)}
                                            placeholder="John Doe"
                                            style={inputStyle}
                                        />
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            <div style={{ display: 'flex', flexDirection: 'column', gap: isModal ? 4 : 8 }}>
                                <label style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, letterSpacing: '0.2em', opacity: 0.3 }}>EMAIL_ADDRESS</label>
                                <input
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="your@email.com"
                                    className="auth-input"
                                    style={inputStyle}
                                />
                            </div>

                            {!isForgotPassword && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: isModal ? 4 : 8 }}>
                                    <div style={{ display: 'flex', justifyStyle: 'space-between', alignItems: 'center', justifyContent: 'space-between' }}>
                                        <label style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, letterSpacing: '0.2em', opacity: 0.3 }}>PASSWORD_KEY</label>
                                        <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ background: 'none', border: 'none', color: T.lime, fontSize: 10, fontFamily: "'DM Mono',monospace", cursor: 'pointer', opacity: 0.6 }}>{showPassword ? 'HIDE' : 'SHOW'}</button>
                                    </div>
                                    <input
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="••••••••"
                                        style={inputStyle}
                                    />
                                </div>
                            )}

                            {!isForgotPassword && isLogin && (
                                <button
                                    type="button"
                                    onClick={() => { setIsForgotPassword(true); setError(''); setSuccess(''); }}
                                    style={{
                                        background: 'transparent',
                                        border: 'none',
                                        color: 'rgba(255,255,255,0.4)',
                                        fontSize: 12,
                                        fontFamily: "'DM Mono',monospace",
                                        textAlign: 'right',
                                        cursor: 'pointer',
                                        marginTop: -8,
                                    }}
                                >
                                    Forgot password?
                                </button>
                            )}

                            <AnimatePresence>
                                {!isLogin && !isForgotPassword && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        exit={{ opacity: 0, height: 0 }}
                                        style={{ display: 'flex', flexDirection: 'column', gap: isModal ? 4 : 8, overflow: 'hidden' }}
                                    >
                                        <label style={{ fontFamily: "'DM Mono',monospace", fontSize: 10, letterSpacing: '0.2em', opacity: 0.3 }}>CONFIRM_SECRET</label>
                                        <input
                                            type="password"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            placeholder="••••••••"
                                            style={inputStyle}
                                        />
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {/* Error Message */}
                            <AnimatePresence>
                                {error && (
                                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ color: T.red, fontSize: 12, textAlign: 'center', fontFamily: "'DM Mono',monospace" }}>
                                        {error}
                                    </motion.p>
                                )}
                            </AnimatePresence>

                            {/* Success Message */}
                            <AnimatePresence>
                                {success && (
                                    <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ color: T.lime, fontSize: 12, textAlign: 'center', fontFamily: "'DM Mono',monospace" }}>
                                        {success}
                                    </motion.p>
                                )}
                            </AnimatePresence>

                            <motion.button
                                whileHover={{ scale: 1.02 }}
                                whileTap={{ scale: 0.98 }}
                                disabled={loading}
                                style={{
                                    marginTop: isModal ? 6 : 8,
                                    padding: isModal ? '10px' : '13px',
                                    borderRadius: 12,
                                    background: loading ? 'rgba(200,241,53,0.1)' : T.lime,
                                    color: '#000',
                                    border: 'none',
                                    fontFamily: "'Bebas Neue',sans-serif",
                                    fontSize: 16,
                                    letterSpacing: '0.1em',
                                    cursor: loading ? 'not-allowed' : 'pointer',
                                    boxShadow: `0 0 30px rgba(200,241,53,0.15)`
                                }}
                            >
                                {loading
                                    ? 'AUTHENTICATING...'
                                    : isForgotPassword
                                        ? 'SEND RESET LINK →'
                                        : isSampleTrialFlow
                                            ? (isLogin ? 'SIGN IN & GENERATE SAMPLE VIDEO →' : 'SIGN UP & GENERATE SAMPLE VIDEO →')
                                            : (isLogin ? 'ENTER STUDIO →' : 'INITIALIZE ACCOUNT →')}
                            </motion.button>

                            {isForgotPassword && (
                                <button
                                    type="button"
                                    onClick={() => { setIsForgotPassword(false); setError(''); setSuccess(''); }}
                                    style={{
                                        background: 'transparent',
                                        border: 'none',
                                        color: 'rgba(255,255,255,0.3)',
                                        fontSize: 12,
                                        fontFamily: "'DM Mono',monospace",
                                        textAlign: 'center',
                                        cursor: 'pointer',
                                    }}
                                >
                                    ← BACK TO LOGIN
                                </button>
                            )}
                        </form>
                    </div>

                    {/* Bottom Links */}
                    <div style={{ textAlign: 'center', marginTop: isModal ? 20 : 40, opacity: 0.3, fontFamily: "'DM Mono',monospace", fontSize: 9 }}>
                        © 2026 ZEROLENS SYSTEMS · ALL RIGHTS RESERVED
                    </div>
                </motion.div>
            </div>

            {/* Corner Decorative Elements */}
            {!isModal && <div style={{ position: 'absolute', top: 24, left: 24, opacity: 0.1, zIndex: 5, fontFamily: "'DM Mono',monospace", fontSize: 9, letterSpacing: '0.4em' }}>ZEROLENS_AUTH_V4</div>}
            {!isModal && <div style={{ position: 'absolute', bottom: 24, right: 24, opacity: 0.1, zIndex: 5, fontFamily: "'DM Mono',monospace", fontSize: 9, letterSpacing: '0.4em' }}>SYS_READY_00X</div>}
        </div>
    );
}
