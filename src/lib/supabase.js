import { createAuthenticatedFetch } from './authenticatedFetch.js'
import { API_BASE_URL } from '../config/apiConfig.js'
import { createClient } from '@supabase/supabase-js'

const getEnv = (key) => {
    if (typeof window !== 'undefined' && window.__ENV__ && window.__ENV__[key]) {
        return window.__ENV__[key];
    }
    return import.meta.env[key];
};

const supabaseUrl = getEnv('VITE_SUPABASE_URL')
const supabaseAnonKey = getEnv('VITE_SUPABASE_ANON_KEY')

let client = typeof globalThis !== 'undefined' ? globalThis.__zerolens_supabase_client || null : null;

try {
    if (!client && supabaseUrl && supabaseUrl.startsWith('https://') && supabaseAnonKey && supabaseAnonKey !== 'YOUR_SUPABASE_ANON_KEY_HERE') {
        client = createClient(supabaseUrl, supabaseAnonKey, {
            auth: {
                persistSession: true,
                autoRefreshToken: true,
                detectSessionInUrl: true,
            },
        });
        if (typeof globalThis !== 'undefined') {
            globalThis.__zerolens_supabase_client = client;
        }
    } else if (!client) {
        console.warn('Supabase credentials missing or invalid. Check your .env file.')
    }
} catch (error) {
    console.error('Supabase initialization failed:', error)
}

if (!client) {
    console.log('[SUPABASE] Creating local development mock client to prevent app crashes...');
    const dummyAuth = {
        getUser: async () => ({ data: { user: { id: 'local_user', email: 'local@example.com' } }, error: null }),
        getSession: async () => ({ data: { session: { access_token: 'local_token', user: { id: 'local_user', email: 'local@example.com' } } }, error: null }),
        onAuthStateChange: (callback) => {
            setTimeout(() => {
                try {
                    callback('SIGNED_IN', { access_token: 'local_token', user: { id: 'local_user', email: 'local@example.com' } });
                } catch (e) {
                    console.warn('[SUPABASE_MOCK] Auth change callback error:', e);
                }
            }, 0);
            return { data: { subscription: { unsubscribe: () => {} } } };
        },
        signOut: async () => ({ error: null }),
        resetPasswordForEmail: async () => ({ error: null }),
        signInWithPassword: async () => ({ data: { session: { access_token: 'local_token' } }, error: null }),
        signInWithOAuth: async () => ({ data: { provider: 'google', url: null }, error: null }),
        signUp: async () => ({ data: { session: { access_token: 'local_token' } }, error: null }),
        updateUser: async () => ({ error: null }),
    };

    const makeQueryBuilder = () => {
        const builder = new Proxy({}, {
            get(target, prop) {
                if (prop === 'then') {
                    return (resolve) => resolve({ data: [], error: null });
                }
                return () => builder;
            }
        });
        return builder;
    };

    const dummyStorage = {
        from: () => ({
            upload: async () => ({ data: { path: 'local_path' }, error: null }),
            getPublicUrl: (path) => ({ data: { publicUrl: `/uploads/${path}` } }),
        }),
    };

    client = {
        auth: dummyAuth,
        from: () => makeQueryBuilder(),
        storage: dummyStorage,
        isDemo: true,
    };
}

// Decommissioned Meta Conversions API Gateway (CAPIG) host still referenced by
// Meta's remote fbevents.js config for Pixel 937740248650918. Server-side CAPI
// is handled directly by /api/meta/capi, so short-circuiting this dead host
// prevents noisy ERR_NAME_NOT_RESOLVED console errors until removed in Meta Events Manager.
const DECOMMISSIONED_META_CAPIG_HOST = '7r-3c0d146726ae4cb698a4c85f7b2ff5f9.ecs.us-west-2.on.aws';

function isDecommissionedCapigUrl(input) {
    try {
        const url = typeof input === 'string' ? input : input?.url;
        return typeof url === 'string' && url.includes(DECOMMISSIONED_META_CAPIG_HOST);
    } catch {
        return false;
    }
}

// Attach browser sessions only to configured first-party API destinations.
if (typeof window !== 'undefined') {
    const rawFetch = window.__zerolens_raw_fetch || window.fetch.bind(window);
    window.__zerolens_raw_fetch = rawFetch;
    const guardedFetch = (input, init) => {
        if (isDecommissionedCapigUrl(input)) {
            return Promise.resolve(new Response(null, { status: 204 }));
        }
        return rawFetch(input, init);
    };
    window.fetch = createAuthenticatedFetch({
        fetch: guardedFetch,
        getSession: () => client.auth.getSession(),
        origin: window.location.origin,
        apiBaseUrl: API_BASE_URL
    });
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function' && !navigator.__zerolens_beacon_guarded) {
        const rawBeacon = navigator.sendBeacon.bind(navigator);
        navigator.__zerolens_beacon_guarded = true;
        navigator.sendBeacon = (url, data) => {
            if (isDecommissionedCapigUrl(url)) return true;
            return rawBeacon(url, data);
        };
    }
}

export const supabase = client
