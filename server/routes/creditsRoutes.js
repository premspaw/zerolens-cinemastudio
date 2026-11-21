import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import { sendWelcomeEmail, sendPaymentSuccessEmail } from '../services/emailService.js';
import { createCreditService } from '../services/creditService.js';

export default function createRouter(deps) {
    const router = express.Router();
    const { requireAuth, supabaseAdmin, supabase, LOCAL_ASSETS_FILE } = deps;
    const creditService = createCreditService({ supabaseAdmin, supabase });
    const consumeCreditsFn = deps.consumeCredits || creditService.consumeCredits;
    const getUserCreditSummaryFn = deps.getUserCreditSummary || creditService.getUserCreditSummary;

    // Helper to ensure requesting user is authorized as administrator
    async function requireAdmin(req) {
        const user = await requireAuth(req);
        const client = supabaseAdmin || supabase;
        if (!client) {
            throw Object.assign(new Error('Database not configured'), { status: 503 });
        }
        const { data: profile } = await client
            .from('profiles')
            .select('role, email')
            .eq('id', user.id)
            .maybeSingle();

        if (profile?.role === 'admin' || user?.email === 'premspaw@gmail.com') {
            return user;
        }
        throw Object.assign(new Error('Forbidden: Admin access required'), { status: 403 });
    }

    /**
     * GET /api/credits/balance
     * Header: Authorization: Bearer <supabase_access_token>
     * Single authoritative balance endpoint across all studio pages.
     */
    router.get('/credits/balance', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const summary = await getUserCreditSummaryFn(user.id, {
                email: user.email,
                full_name: user.user_metadata?.full_name || user.user_metadata?.name || ''
            });
            return res.json({
                success: true,
                ...summary
            });
        } catch (err) {
            console.error('[CREDITS_BALANCE_ERROR]:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    /**
     * POST /api/credits/spend
     * Body: { amount: number, reason: string }
     * Header: Authorization: Bearer <supabase_access_token>
     * Deducts credits from the authenticated user's balance server-side.
     */
    router.post('/credits/spend', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const { amount, reason } = req.body;

            if (!amount || typeof amount !== 'number' || amount <= 0) {
                return res.status(400).json({ error: 'Invalid amount. Must be a positive number.' });
            }
            if (!reason || typeof reason !== 'string') {
                return res.status(400).json({ error: 'reason is required.' });
            }

            const client = supabaseAdmin || supabase;
            if (!client) {
                if (process.env.NODE_ENV !== 'production') {
                    return res.json({ success: true, newBalance: Math.max(0, 15000 - amount) });
                }
                return res.status(503).json({ error: 'Database client unavailable.' });
            }

            // Check if profile exists first so first-time spend triggers welcome email if newly provisioned
            const { data: existingProfile } = await client
                .from('profiles')
                .select('id')
                .eq('id', user.id)
                .maybeSingle();

            const result = await consumeCreditsFn(user.id, amount, reason, {
                email: user.email,
                full_name: user.user_metadata?.full_name || user.user_metadata?.name || '',
                claimable: true
            });

            if (!existingProfile && user.email) {
                const initialBal = user.email === 'premspaw@gmail.com' ? 15000 : 60;
                sendWelcomeEmail({
                    email: user.email,
                    name: user.user_metadata?.full_name || '',
                    shortsBalance: initialBal
                }).catch(err => console.error('[CREDITS_WELCOME_EMAIL] Error:', err));
            }

            const newBalance = typeof result === 'object' && typeof result?.newBalance === 'number'
                ? result.newBalance
                : (await getUserCreditSummaryFn(user.id, { email: user.email })).balance;

            res.json({ success: true, newBalance });

        } catch (err) {
            console.error('[CREDITS_SPEND_ERROR]:', err);
            const status = err.status || 500;
            res.status(status).json({
                error: err.message,
                ...(err.balance !== undefined ? { balance: err.balance } : {}),
                ...(err.freeImageCredits !== undefined ? { freeImageCredits: err.freeImageCredits } : {}),
                ...(err.freeVideoCredits !== undefined ? { freeVideoCredits: err.freeVideoCredits } : {})
            });
        }
    });

    /**
     * POST /api/credits/refund
     * Body: { amount: number, reason: string }
     * Header: Authorization: Bearer <supabase_access_token>
     * Refunds credits to the authenticated user's balance server-side.
     */
    router.post('/credits/refund', async (req,res)=>{
        try{
            await requireAuth(req);
            return res.status(403).json({error:'Refunds are issued by the server after a verified failed generation.'});
        }catch(err){return res.status(err.status===503?503:401).json({error:'Authentication required'});}
    });

    /**
     * POST /api/pricing/purchase
     * Body: { userId, planId }
     * Simulates purchase/tier upgrade.
     */
    router.post('/pricing/purchase', async (req, res) => {
        try {
            await requireAdmin(req);
            if (process.env.NODE_ENV === 'production') {
                return res.status(403).json({ error: "Purchase simulation is disabled in production." });
            }

            const { userId, planId } = req.body;

            if (!supabase) {
                return res.status(503).json({ error: "Supabase connection not initialized" });
            }

            if (!userId || !planId) {
                return res.status(400).json({ error: "Missing userId or planId" });
            }

            let creditsToAdd = 0;
            let newTier = null;
            let priceAmount = 0;
            let planName = 'TOP-UP';
            let validityDays = 90;
            let unlimitedLiteDays = 0;

            switch (planId.toLowerCase()) {
                case 'starter':
                case 'starter-fuel':
                case 'pack_starter':
                case 'topup-starter':
                case '299':
                case '300':
                case '399':
                    creditsToAdd = 300;
                    newTier = 'STARTER';
                    priceAmount = 299;
                    planName = 'Starter Fuel';
                    validityDays = 90;
                    break;
                case 'creator':
                case 'creator-pro':
                case 'pack_creator':
                case 'topup-1000':
                case '1000':
                case '999':
                    creditsToAdd = 1000;
                    newTier = null;
                    priceAmount = 999;
                    planName = 'Creator Pro';
                    validityDays = 180;
                    break;
                case 'influencer':
                case 'studio':
                case 'studio-master':
                case 'pack_studio':
                case 'topup-2600':
                case '2600':
                case 'topup-2500':
                case '2500':
                case '2499':
                case '1999':
                    creditsToAdd = 2600;
                    newTier = 'INFLUENCER';
                    priceAmount = 2499;
                    planName = 'Studio Master';
                    validityDays = 365;
                    unlimitedLiteDays = 7;
                    break;
                case 'director':
                case 'enterprise-bulk':
                case 'pack_enterprise':
                case 'topup-5500':
                case '5000':
                case '4999':
                case '3999':
                    creditsToAdd = 5500;
                    newTier = 'DIRECTOR';
                    priceAmount = 4999;
                    planName = 'Enterprise Bulk';
                    validityDays = 365;
                    unlimitedLiteDays = 7;
                    break;
                case 'enterprise':
                case 'business':
                case 'agency':
                case 'agency-max':
                case 'pack_agency':
                case 'topup-11000':
                case '10000':
                case '9999':
                case '7999':
                    creditsToAdd = 11000;
                    newTier = 'ENTERPRISE';
                    priceAmount = 9999;
                    planName = 'Agency Max';
                    validityDays = 365;
                    unlimitedLiteDays = 7;
                    break;
                default:
                    return res.status(400).json({ error: "Invalid plan ID" });
            }

            const { data: profile, error: err1 } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .single();

            if (err1 || !profile) {
                console.error("[SERVER] Pricing Update Error (Fetch):", err1);
                return res.status(500).json({ error: "Could not fetch user profile" });
            }

            const nowMs = Date.now();
            const isExpired = Boolean(profile.credits_expires_at && new Date(profile.credits_expires_at).getTime() < nowMs);
            const newBalance = (isExpired ? 0 : (profile.shorts_balance ?? 0)) + creditsToAdd;
            const validityBaseMs = (profile.credits_expires_at && new Date(profile.credits_expires_at).getTime() > nowMs)
                ? new Date(profile.credits_expires_at).getTime()
                : nowMs;
            const nextExpiresAt = new Date(validityBaseMs + validityDays * 86400000).toISOString();

            const profileUpdate = {
                shorts_balance: newBalance,
                credits_expires_at: nextExpiresAt,
                ...(unlimitedLiteDays > 0
                    ? { unlimited_lite_until: new Date(nowMs + unlimitedLiteDays * 86400000).toISOString() }
                    : {})
            };
            if (newTier) {
                profileUpdate.tier = newTier;
            }

            let { error: err2 } = await supabase
                .from('profiles')
                .update(profileUpdate)
                .eq('id', userId);

            if (err2) {
                // Fallback if validity migration columns aren't created yet
                const fallbackUpdate = { shorts_balance: newBalance, ...(newTier ? { tier: newTier } : {}) };
                ({ error: err2 } = await supabase.from('profiles').update(fallbackUpdate).eq('id', userId));
            }

            if (err2) {
                console.error("[SERVER] Pricing Update Error (Update):", err2);
                return res.status(500).json({ error: "Failed to update profile" });
            }

            const txId = 'PURCHASE_' + Math.random().toString(36).substr(2, 9).toUpperCase();
            try {
                await supabase.from('shorts_transactions').insert({
                    user_id: userId,
                    amount: creditsToAdd,
                    action_type: newTier ? `PURCHASE_${newTier}` : 'TOPUP_PURCHASE',
                    reason: newTier ? `Purchase Plan: ${newTier}` : `Purchase Top-up Pack`
                });

                await supabase.from('billing_history').insert({
                    user_id: userId,
                    plan_name: planName,
                    amount: priceAmount,
                    status: 'SUCCESS',
                    transaction_id: txId
                });
            } catch (txErr) {
                console.warn("[SERVER] Failed to record transaction/billing log:", txErr);
            }

            const recipientEmail = profile.email || req.user?.email;
            if (recipientEmail) {
                sendPaymentSuccessEmail({
                    email: recipientEmail,
                    name: profile.full_name || profile.name || recipientEmail.split('@')[0],
                    planName,
                    amountPaid: priceAmount,
                    creditsAdded: creditsToAdd,
                    newBalance,
                    transactionId: txId,
                }).catch(e => console.error('[EMAIL_SERVICE] Payment receipt error:', e.message));
            }

            console.log(`[PRICING] User ${userId} purchased ${planId}. New Balance: ${newBalance}`);
            res.json({ success: true, newBalance, newTier });

        } catch (error) {
            console.error('Pricing Purchase Error:', error);
            res.status(500).json({ error: error.message });
        }
    });

    /**
     * POST /api/webhooks/razorpay
     * Verified Razorpay webhook (payment.captured) — automatically credits Shorts,
     * logs billing_history, and emails the official receipt from support@zerolens.in.
     */
    router.post('/webhooks/razorpay', async (req, res) => {
        try {
            const webhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
            if (!webhookSecret) {
                return res.status(503).json({ error: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.' });
            }
            const signature = String(req.headers['x-razorpay-signature'] || '');
            const rawBody = req.rawBody ? Buffer.from(req.rawBody) : Buffer.from(JSON.stringify(req.body || {}));
            const expectedSig = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
            const sigBuf = Buffer.from(signature);
            const expBuf = Buffer.from(expectedSig);
            if (!signature || sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
                return res.status(401).json({ error: 'Invalid Razorpay webhook signature.' });
            }

            const event = req.body?.event;
            if (event !== 'payment.captured') {
                return res.json({ received: true, ignored: event });
            }

            const payment = req.body?.payload?.payment?.entity || {};
            const paymentId = String(payment.id || '').trim();
            const amountInr = Math.round(Number(payment.amount || 0) / 100);
            const payerEmail = String(payment.email || payment.notes?.email || '').trim().toLowerCase();
            const clientUserId = String(payment.notes?.client_id || payment.notes?.user_id || '').trim();

            const client = supabaseAdmin || supabase;
            if (!client || !paymentId) {
                return res.json({ received: true });
            }

            // Idempotency guard: do not double-credit the same Razorpay payment ID
            const { data: existingTx } = await client
                .from('billing_history')
                .select('id')
                .eq('transaction_id', paymentId)
                .maybeSingle();
            if (existingTx) {
                return res.json({ received: true, duplicate: true });
            }

            // Map amount to pack credits & validity
            const packByAmount = amountInr >= 9000
                ? { credits: 11000, planName: 'Agency Max', tier: 'ENTERPRISE', validityDays: 365, unlimitedLiteDays: 7 }
                : amountInr >= 4000
                    ? { credits: 5500, planName: 'Enterprise Bulk', tier: 'DIRECTOR', validityDays: 365, unlimitedLiteDays: 7 }
                    : amountInr >= 2000
                        ? { credits: 2600, planName: 'Studio Master', tier: 'INFLUENCER', validityDays: 365, unlimitedLiteDays: 7 }
                        : amountInr >= 850
                            ? { credits: 1000, planName: 'Creator Pro', tier: null, validityDays: 180, unlimitedLiteDays: 0 }
                            : { credits: 300, planName: 'Starter Fuel', tier: 'STARTER', validityDays: 90, unlimitedLiteDays: 0 };

            let profile = null;
            if (clientUserId) {
                const { data } = await client.from('profiles').select('*').eq('id', clientUserId).maybeSingle();
                profile = data;
            }
            if (!profile && payerEmail) {
                const { data } = await client.from('profiles').select('*').ilike('email', payerEmail).maybeSingle();
                profile = data;
            }
            if (!profile) {
                console.warn(`[RAZORPAY_WEBHOOK] Captured ${paymentId} (₹${amountInr}) but no matching user profile for client_id=${clientUserId} email=${payerEmail}`);
                return res.json({ received: true, unmatched: true });
            }

            const nowMs = Date.now();
            const isExpired = Boolean(profile.credits_expires_at && new Date(profile.credits_expires_at).getTime() < nowMs);
            const newBalance = (isExpired ? 0 : (profile.shorts_balance ?? 0)) + packByAmount.credits;
            const validityBaseMs = (profile.credits_expires_at && new Date(profile.credits_expires_at).getTime() > nowMs)
                ? new Date(profile.credits_expires_at).getTime()
                : nowMs;
            const nextExpiresAt = new Date(validityBaseMs + packByAmount.validityDays * 86400000).toISOString();

            const updatePayload = {
                shorts_balance: newBalance,
                credits_expires_at: nextExpiresAt,
                ...(packByAmount.tier ? { tier: packByAmount.tier } : {}),
                ...(packByAmount.unlimitedLiteDays > 0
                    ? { unlimited_lite_until: new Date(nowMs + packByAmount.unlimitedLiteDays * 86400000).toISOString() }
                    : {}),
            };
            let { error: updErr } = await client.from('profiles').update(updatePayload).eq('id', profile.id);
            if (updErr) {
                ({ error: updErr } = await client.from('profiles').update({ shorts_balance: newBalance }).eq('id', profile.id));
            }
            if (updErr) throw updErr;

            await client.from('shorts_transactions').insert({
                user_id: profile.id,
                amount: packByAmount.credits,
                action_type: 'RAZORPAY_TOPUP',
                reason: `${packByAmount.planName} (Razorpay ${paymentId})`,
            }).catch(() => {});

            await client.from('billing_history').insert({
                user_id: profile.id,
                plan_name: packByAmount.planName,
                amount: amountInr,
                status: 'PAID',
                transaction_id: paymentId,
            }).catch(() => {});

            const receiptEmail = profile.email || payerEmail;
            if (receiptEmail) {
                sendPaymentSuccessEmail({
                    email: receiptEmail,
                    name: profile.full_name || profile.name || receiptEmail.split('@')[0],
                    planName: packByAmount.planName,
                    amountPaid: amountInr,
                    creditsAdded: packByAmount.credits,
                    newBalance,
                    transactionId: paymentId,
                }).catch(e => console.error('[RAZORPAY_WEBHOOK] Receipt email error:', e.message));
            }

            console.log(`[RAZORPAY_WEBHOOK] ✅ Credited +${packByAmount.credits} Shorts to ${profile.id} (${receiptEmail}) for ${paymentId} (₹${amountInr})`);
            return res.json({ received: true, credited: packByAmount.credits, newBalance });
        } catch (err) {
            console.error('[RAZORPAY_WEBHOOK_ERROR]:', err);
            return res.status(500).json({ error: err.message });
        }
    });

    /**
     * GET /api/credits/history
     * Header: Authorization: Bearer <token>
     * Returns the authenticated user's own credit debit/refund transaction log.
     */
    router.get('/credits/history', async (req, res) => {
        try {
            const user = await requireAuth(req);
            const client = supabaseAdmin || supabase;
            if (!client) {
                return res.json({ success: true, transactions: [] });
            }

            const { data: txs, error } = await client
                .from('shorts_transactions')
                .select('*')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false })
                .limit(60);

            if (error) {
                console.warn('[CREDITS_HISTORY_WARN]:', error.message);
                return res.json({ success: true, transactions: [] });
            }

            return res.json({ success: true, transactions: txs || [] });
        } catch (err) {
            console.error('[CREDITS_HISTORY_ERROR]:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    /**
     * GET /api/admin/users
     * Header: Authorization: Bearer <token>
     * Admin endpoint: Returns all users, their emails, roles, and current Shorts balances.
     */
    router.get('/admin/users', async (req, res) => {
        try {
            const admin = await requireAdmin(req);
            const client = supabaseAdmin || supabase;
            if (!client) {
                return res.json({
                    success: true,
                    users: [
                        { id: admin.id, email: admin.email || 'premspaw@gmail.com', role: 'admin', tier: 'ENTERPRISE', shorts_balance: 15000, updated_at: new Date().toISOString() }
                    ]
                });
            }

            const { data: users, error } = await client
                .from('profiles')
                .select('id, email, role, tier, shorts_balance, brand_voice, credits_expires_at, updated_at')
                .order('updated_at', { ascending: false })
                .limit(100);

            if (error) {
                const { data: basicUsers, error: basicErr } = await client
                    .from('profiles')
                    .select('id, shorts_balance')
                    .limit(100);
                if (basicErr) throw basicErr;
                return res.json({ success: true, users: basicUsers || [] });
            }

            const normalizedUsers = (users || []).map((u) => ({
                ...u,
                total_shorts: Math.round(((u.shorts_balance ?? 0) + (u.brand_voice?.fractional_shorts ?? 0)) * 100) / 100
            }));

            return res.json({ success: true, users: normalizedUsers });
        } catch (err) {
            console.error('[ADMIN_USERS_ERROR]:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    /**
     * GET /api/admin/user-audit
     * Query: ?userId=... or ?email=...
     * Admin endpoint: Returns user profile, transaction ledger, and generated assets.
     */
    router.get('/admin/user-audit', async (req, res) => {
        try {
            await requireAdmin(req);
            const { userId, email } = req.query;
            if (!userId && !email) {
                return res.status(400).json({ error: 'userId or email is required' });
            }

            const client = supabaseAdmin || supabase;
            if (!client) {
                return res.json({
                    success: true,
                    profile: { id: userId || 'dev_user', email: email || 'user@example.com', shorts_balance: 100, tier: 'CREATOR' },
                    transactions: [],
                    assets: []
                });
            }

            let profileQuery = client.from('profiles').select('*');
            if (userId) {
                profileQuery = profileQuery.eq('id', userId);
            } else {
                profileQuery = profileQuery.eq('email', email);
            }

            const { data: profile } = await profileQuery.maybeSingle();
            const targetUserId = profile?.id || userId;

            // Fetch transactions for this user
            let transactions = [];
            if (targetUserId) {
                const { data: txs } = await client
                    .from('shorts_transactions')
                    .select('*')
                    .eq('user_id', targetUserId)
                    .order('created_at', { ascending: false })
                    .limit(100);
                transactions = txs || [];
            }

            // Fetch generated assets for this user (Supabase or local JSON)
            let assets = [];
            if (targetUserId) {
                try {
                    const { data: dbAssets } = await client
                        .from('assets')
                        .select('*')
                        .eq('user_id', targetUserId)
                        .order('created_at', { ascending: false })
                        .limit(50);
                    if (Array.isArray(dbAssets) && dbAssets.length > 0) {
                        assets = dbAssets;
                    }
                } catch (_) {}

                try {
                    const localPath = LOCAL_ASSETS_FILE;
                    if (localPath && fs.existsSync(localPath)) {
                        const localJson = JSON.parse(fs.readFileSync(localPath, 'utf8'));
                        const matched = localJson.filter(a => a.user_id === targetUserId);
                        assets = [...assets, ...matched];
                    }
                } catch (_) {}
            }

            // Fetch billing / payment history for this user
            let billingHistory = [];
            if (targetUserId) {
                try {
                    const { data: bills } = await client
                        .from('billing_history')
                        .select('*')
                        .eq('user_id', targetUserId)
                        .order('created_at', { ascending: false })
                        .limit(50);
                    billingHistory = bills || [];
                } catch (bErr) {
                    console.warn('[ADMIN_USER_AUDIT] Billing history warning:', bErr.message);
                }
            }

            const enrichedProfile = profile
                ? {
                    ...profile,
                    total_shorts: Math.round(((profile.shorts_balance ?? 0) + (profile.brand_voice?.fractional_shorts ?? 0)) * 100) / 100
                }
                : { id: targetUserId, email: email || null, shorts_balance: 0, total_shorts: 0 };

            return res.json({
                success: true,
                profile: enrichedProfile,
                transactions,
                assets,
                billingHistory
            });
        } catch (err) {
            console.error('[ADMIN_USER_AUDIT_ERROR]:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    /**
     * GET /api/admin/billing-history
     * Header: Authorization: Bearer <token>
     * Admin endpoint: Returns recent billing and payment records across all users.
     */
    router.get('/admin/billing-history', async (req, res) => {
        try {
            await requireAdmin(req);
            const client = supabaseAdmin || supabase;
            if (!client) {
                return res.json({ success: true, payments: [] });
            }

            const { data: payments, error } = await client
                .from('billing_history')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(100);

            if (error) {
                console.warn('[ADMIN_BILLING_HISTORY_WARN]:', error.message);
                return res.json({ success: true, payments: [] });
            }

            // Enrich with user email if available
            const userIds = [...new Set((payments || []).map(p => p.user_id).filter(Boolean))];
            let userMap = {};
            if (userIds.length > 0) {
                const { data: profiles } = await client
                    .from('profiles')
                    .select('id, email, full_name, tier')
                    .in('id', userIds);
                if (profiles) {
                    profiles.forEach(pr => { userMap[pr.id] = pr; });
                }
            }

            const enriched = (payments || []).map(p => ({
                ...p,
                user_email: userMap[p.user_id]?.email || 'N/A',
                user_name: userMap[p.user_id]?.full_name || 'Creator',
                user_tier: userMap[p.user_id]?.tier || 'STARTER'
            }));

            return res.json({ success: true, payments: enriched });
        } catch (err) {
            console.error('[ADMIN_BILLING_HISTORY_ERROR]:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    /**
     * POST /api/admin/adjust-balance
     * Body: { userId, amount, reason, actionType }
     * Admin endpoint: Adds or deducts credits with a mandatory audit record.
     */
    router.post('/admin/adjust-balance', async (req, res) => {
        try {
            const admin = await requireAdmin(req);
            const { userId, amount, reason, actionType, exactBalance } = req.body;

            if (!userId) return res.status(400).json({ error: 'userId is required' });

            const client = supabaseAdmin || supabase;
            if (!client) {
                return res.json({ success: true, newBalance: exactBalance !== undefined ? exactBalance : (100 + (amount || 0)), message: 'Simulated admin adjustment' });
            }

            // 1. Fetch current profile
            const { data: profile } = await client
                .from('profiles')
                .select('shorts_balance, brand_voice, email')
                .eq('id', userId)
                .maybeSingle();

            const currentBal = (profile?.shorts_balance ?? 0) + (profile?.brand_voice?.fractional_shorts || 0);
            let newBal;
            let deltaAmount;

            if (typeof exactBalance === 'number') {
                newBal = Math.max(0, exactBalance);
                deltaAmount = newBal - currentBal;
            } else {
                if (typeof amount !== 'number' || isNaN(amount) || amount === 0) {
                    return res.status(400).json({ error: 'Valid non-zero amount or exactBalance is required' });
                }
                newBal = Math.max(0, currentBal + amount);
                deltaAmount = Math.round(amount);
            }

            const intPart = Math.floor(newBal);
            const fractPart = Number((newBal - intPart).toFixed(4));
            const updatedBrandVoice = { ...(profile?.brand_voice || {}), fractional_shorts: fractPart };

            // 2. Update profile
            const { error: updateErr } = await client
                .from('profiles')
                .upsert({
                    id: userId,
                    shorts_balance: intPart,
                    brand_voice: updatedBrandVoice,
                    updated_at: new Date().toISOString()
                });

            if (updateErr) throw updateErr;

            // 3. Insert audit log into shorts_transactions
            const txPayload = {
                user_id: userId,
                amount: Math.round(deltaAmount),
                action_type: actionType || (deltaAmount >= 0 ? 'admin_grant' : 'admin_deduction'),
                reason: reason ? `[Admin: ${admin.email || 'support'}] ${reason}` : `Manual Admin Adjustment by ${admin.email || 'support'}`,
                created_at: new Date().toISOString()
            };

            const { data: newTx } = await client
                .from('shorts_transactions')
                .insert(txPayload)
                .select()
                .maybeSingle();

            console.log(`[ADMIN_CREDIT_ADJUSTMENT] Admin ${admin.email} adjusted user ${userId} balance by delta ${deltaAmount}. New balance: ${newBal}. Reason: ${reason}`);

            return res.json({
                success: true,
                newBalance: newBal,
                transaction: newTx || txPayload
            });
        } catch (err) {
            console.error('[ADMIN_ADJUST_BALANCE_ERROR]:', err);
            res.status(err.status || 500).json({ error: err.message });
        }
    });

    return router;
}
