import crypto from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {redisSetJson, redisGetJson, redisDel} from '../../lib/redisConfig.js';

// Hybrid OAuth grant store: stateless HMAC-signed codes & refresh tokens survive Cloud Run
// restarts, redeploys, and multi-instance scaling even without Redis; mirrored to Redis + memory for replay protection.
const authCodes=new Map(), refreshTokens=new Map(), clients=new Map(), spentGrants=new Map();
const TTL=Math.max(3600, Number(process.env.MCP_ACCESS_TOKEN_TTL_SEC) || 24*3600);
const AUTH_CODE_TTL_SEC=300, REFRESH_TOKEN_TTL_SEC=90*86400, MAX_ENTRIES=5000;
const MCP_SCOPES='generate_image generate_video check_generation list_projects get_project get_usage search fetch';
const publicAppUrl = (process.env.PUBLIC_APP_URL || 'https://zerolens.in').replace(/\/+$/, '');
export const MCP_ISSUER = publicAppUrl === 'https://www.zerolens.in' ? 'https://zerolens.in' : publicAppUrl;
export const MCP_RESOURCE=MCP_ISSUER+'/api/mcp';
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const random=()=>crypto.randomBytes(32).toString('base64url');
const constantEqual=(a,b)=>{
  if(typeof a!=='string'||typeof b!=='string')return false;
  const x=Buffer.from(a),y=Buffer.from(b);
  return x.length===y.length && crypto.timingSafeEqual(x,y);
};
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const noStore=res=>{res.setHeader('Cache-Control','no-store');res.setHeader('Pragma','no-cache');};
function prune(map){for(const [key,value] of map)if(value.expiresAt<=Date.now())map.delete(key);}
function put(map,key,value){
  prune(map);
  if(map.size>=MAX_ENTRIES){
    const oldestKey=map.keys().next().value;
    if(oldestKey!==undefined)map.delete(oldestKey);
  }
  map.set(key,value);
}
async function storeGrant(map,prefix,key,value,ttlSec){
  put(map,key,value);
  await redisSetJson(`mcp:oauth:${prefix}:${key}`,value,ttlSec).catch(()=>{});
}
async function loadGrant(map,prefix,key){
  const local=map.get(key);
  if(local){
    if(local.expiresAt<=Date.now()){map.delete(key);return null;}
    return local;
  }
  const remote=await redisGetJson(`mcp:oauth:${prefix}:${key}`).catch(()=>null);
  if(remote && Number.isFinite(remote.expiresAt) && remote.expiresAt>Date.now()){
    put(map,key,remote);
    return remote;
  }
  return null;
}
async function deleteGrant(map,prefix,key){
  map.delete(key);
  await redisDel(`mcp:oauth:${prefix}:${key}`).catch(()=>{});
}
async function markSpent(prefix,key,ttlSec){
  put(spentGrants,`${prefix}:${key}`,{spent:true,expiresAt:Date.now()+ttlSec*1000});
  await redisSetJson(`mcp:oauth:spent:${prefix}:${key}`,{spent:true,expiresAt:Date.now()+ttlSec*1000},ttlSec).catch(()=>{});
}
async function isSpent(prefix,key){
  const local=spentGrants.get(`${prefix}:${key}`);
  if(local){
    if(local.expiresAt<=Date.now()){spentGrants.delete(`${prefix}:${key}`);return false;}
    return true;
  }
  const remote=await redisGetJson(`mcp:oauth:spent:${prefix}:${key}`).catch(()=>null);
  return Boolean(remote?.spent && (!remote.expiresAt || remote.expiresAt>Date.now()));
}
function signGrantToken(prefixTag,payloadObj){
  const body=Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig=crypto.createHmac('sha256',getOAuthSecret()).update(`${prefixTag}:${body}`).digest('base64url');
  return `${prefixTag}_${body}.${sig}`;
}
function verifyGrantToken(prefixTag,token){
  if(typeof token!=='string'||!token.startsWith(`${prefixTag}_`)||token.length>8192)return null;
  const dot=token.indexOf('.',prefixTag.length+1);
  if(dot<0)return null;
  const body=token.slice(prefixTag.length+1,dot),sig=token.slice(dot+1);
  try{
    const expected=crypto.createHmac('sha256',getOAuthSecret()).update(`${prefixTag}:${body}`).digest('base64url');
    if(!constantEqual(sig,expected))return null;
    const data=JSON.parse(Buffer.from(body,'base64url').toString('utf8'));
    if(!data||!Number.isFinite(data.expiresAt)||data.expiresAt<=Date.now())return null;
    return data;
  }catch{return null;}
}
export function getOAuthSecret(){
  const secret=process.env.ZEROLENS_MCP_SECRET;
  if(!secret || Buffer.byteLength(secret)<32)throw new Error('Configure ZEROLENS_MCP_SECRET with at least 32 random bytes');
  return secret;
}
export function getOAuthClientCredentials(){return {
  clientId:process.env.OPENAI_APP_CLIENT_ID||'zerolens-chatgpt-app',
  clientSecret:process.env.OPENAI_APP_CLIENT_SECRET||null,
};}
const allowedRedirects=()=>new Set((process.env.MCP_REDIRECT_URIS||'').split(',').map(s=>s.trim()).filter(Boolean));
const isOpenAiHost=host=>host==='chatgpt.com'||host.endsWith('.chatgpt.com')||host==='openai.com'||host.endsWith('.openai.com');
const isClaudeHost=host=>host==='claude.ai'||host.endsWith('.claude.ai')||host==='claude.com'||host.endsWith('.claude.com');
const isMetaHost=host=>host==='agent.meta.ai'||host.endsWith('.meta.ai');
const isTrustedMcpHost=host=>isOpenAiHost(host)||isClaudeHost(host)||isMetaHost(host);
function validRedirect(uri){
  if(typeof uri!=='string')return false;
  try{
    const u=new URL(uri);
    if(u.protocol!=='https:'||u.username||u.password||u.hash)return false;
    return allowedRedirects().has(uri)||isTrustedMcpHost(u.hostname);
  }catch{return false;}
}
function signClientId(redirectUris){
  const payload=encode({r:redirectUris,exp:Date.now()+365*86400000});
  const sig=crypto.createHmac('sha256',getOAuthSecret()).update('dcr:'+payload).digest('base64url');
  return 'zl_'+payload+'.'+sig;
}
function verifyClientId(id){
  if(typeof id!=='string'||!id.startsWith('zl_')||id.length>4096)return null;
  const dot=id.indexOf('.',3);
  if(dot<0){
    // Legacy unsigned DCR client IDs cached by OpenAI before stateless signed DCR
    // (both zl_<43-char-base64url> and zl_client_<timestamp>_<hex>).
    // Treated as public clients: still strictly bound to trusted HTTPS redirects + S256 PKCE.
    if(/^zl_[A-Za-z0-9_-]{43}$/.test(id) || /^zl_client_\d+_[a-f0-9]{6,32}$/i.test(id))return {clientId:id,clientSecret:null,redirects:new Set()};
    return null;
  }
  const payload=id.slice(3,dot),sig=id.slice(dot+1);
  try{
    const expected=crypto.createHmac('sha256',getOAuthSecret()).update('dcr:'+payload).digest('base64url');
    if(!constantEqual(sig,expected))return null;
    const data=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));
    if(!Array.isArray(data?.r)||!data.r.length||!Number.isFinite(data.exp)||data.exp<=Date.now())return null;
    return {clientId:id,clientSecret:null,redirects:new Set(data.r)};
  }catch{return null;}
}
function getClient(id){
  const configured=getOAuthClientCredentials();
  if(id===configured.clientId)return {...configured,redirects:allowedRedirects()};
  prune(clients);return clients.get(id)||verifyClientId(id);
}
function normalizeResource(resource){
  if(typeof resource!=='string')return '';
  const trimmed=resource.trim().replace(/\/+$/,'');
  return trimmed.startsWith('https://www.zerolens.in')
    ? 'https://zerolens.in'+trimmed.slice('https://www.zerolens.in'.length)
    : trimmed;
}
function normalizeChallenge(challenge){
  return typeof challenge==='string'?challenge.replace(/=+$/,''):'';
}
function hasValidPkce(p){
  const challenge=normalizeChallenge(p.code_challenge);
  return p.code_challenge_method==='S256' && /^[A-Za-z0-9_-]{43,128}$/.test(challenge);
}
function diagnoseAuthorizeParams(p){
  const client=getClient(p.client_id);
  const redirectValid=validRedirect(p.redirect_uri);
  const redirectOk=Boolean(client && redirectValid && (client.redirects.has(p.redirect_uri)||isTrustedMcpHost(new URL(p.redirect_uri).hostname)));
  const responseTypeOk=p.response_type===undefined||p.response_type==='code';
  const pkceProvided=p.code_challenge!==undefined||p.code_challenge_method!==undefined;
  const pkceOk=pkceProvided?hasValidPkce(p):Boolean(client?.clientSecret);
  const stateOk=p.state===undefined||(typeof p.state==='string'&&p.state.length<=4096);
  const resourceOk=!p.resource||isAllowedResource(p.resource);
  const ok=redirectOk&&responseTypeOk&&pkceOk&&stateOk&&resourceOk;
  return {
    ok,
    clientFound:Boolean(client),
    hasClientSecret:Boolean(client?.clientSecret),
    redirectOk,
    responseTypeOk,
    pkceProvided,
    pkceOk,
    stateOk,
    resourceOk,
  };
}
function authorizeParams(p){
  return diagnoseAuthorizeParams(p).ok;
}
const encode=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url');
export function generateAccessToken(payload,expiresInSeconds=TTL){
  if(typeof payload.sub!=='string'||!payload.sub)throw new Error('Missing subject');
  const now=Math.floor(Date.now()/1000);
  const unsigned=encode({alg:'HS256',typ:'at+jwt'})+'.'+encode({
    sub:payload.sub,email:payload.email,role:'authenticated',iss:MCP_ISSUER,aud:payload.aud||MCP_RESOURCE,
    scope:'generate_image generate_video check_generation list_projects get_project get_usage search fetch',
    iat:now,exp:now+Math.min(TTL,expiresInSeconds),
  });
  return unsigned+'.'+crypto.createHmac('sha256',getOAuthSecret()).update(unsigned).digest('base64url');
}
const isAllowedResource = (resource) => {
  const normalized = normalizeResource(resource);
  return normalized === MCP_RESOURCE || normalized === `${MCP_ISSUER}/mcp` || normalized === MCP_ISSUER;
};

export function verifyAccessToken(token){
  try{
    if(typeof token!=='string'||token.length>16384)return null;
    const parts=token.split('.');if(parts.length!==3)return null;
    const [h,p,s]=parts;
    const signature=crypto.createHmac('sha256',getOAuthSecret()).update(h+'.'+p).digest('base64url');
    if(!constantEqual(s,signature))return null;
    const header=JSON.parse(Buffer.from(h,'base64url').toString('utf8')),payload=JSON.parse(Buffer.from(p,'base64url').toString('utf8'));
    const now=Math.floor(Date.now()/1000);
    if(header.alg!=='HS256'||header.typ!=='at+jwt'||payload.iss!==MCP_ISSUER||(!isAllowedResource(payload.aud)&&payload.aud!=='zerolens-mcp')
      ||typeof payload.sub!=='string'||!payload.sub||!Number.isFinite(payload.exp)||payload.exp<=now
      ||!Number.isFinite(payload.iat)||payload.iat>now+30)return null;
    return payload;
  }catch{return null;}
}
function formSignature(p,nonce,expires){
  return crypto.createHmac('sha256',getOAuthSecret()).update(JSON.stringify([
    p.client_id,p.redirect_uri,p.state||'',normalizeChallenge(p.code_challenge),p.resource||'',nonce,expires])).digest('base64url');
}
function redirectOAuthError(res,p,error){
  const target=new URL(p.redirect_uri);
  target.searchParams.set('error',error);
  if(p.state)target.searchParams.set('state',p.state);
  target.searchParams.set('iss',MCP_ISSUER);
  return res.redirect(target.toString());
}
export async function handleAuthorizeGet(req,res){
  noStore(res);
  const p=req.query||{};
  const diag=diagnoseAuthorizeParams(p);
  if(!diag.ok){
    console.warn('[MCP OAuth] Authorize GET rejected:', {
      ...diag,
      client_id: typeof p.client_id==='string'?p.client_id.slice(0,80):null,
      redirect_uri: typeof p.redirect_uri==='string'?p.redirect_uri.slice(0,200):null,
      resource: typeof p.resource==='string'?p.resource.slice(0,200):null,
      response_type: p.response_type??null,
      code_challenge_method: p.code_challenge_method??null,
      code_challenge_len: typeof p.code_challenge==='string'?p.code_challenge.length:0,
      state_len: typeof p.state==='string'?p.state.length:0,
    });
    return res.status(400).send('Invalid OAuth client, resource, redirect URI or S256 challenge.');
  }
  try{
    const nonce=random(),expires=Date.now()+600000,csrf=nonce+'.'+expires+'.'+formSignature(p,nonce,expires);
    res.setHeader('Set-Cookie','__Host-zerolens-oauth='+csrf+'; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=600');
    res.setHeader('Content-Type','text/html; charset=utf-8');
    const redirectUrl=new URL(p.redirect_uri);
    const redirectOrigin=redirectUrl.origin;
    const clientIsClaude=isClaudeHost(redirectUrl.hostname);
    const clientIsOpenAi=isOpenAiHost(redirectUrl.hostname);
    const clientName=clientIsClaude?'Claude':clientIsOpenAi?'ChatGPT':'AI Client';
    const clientBrandHtml=clientIsClaude
      ?'<div class="logo claude"><img src="/claude-logo.png" alt="Claude"></div><span class="tag claude">Claude</span>'
      :clientIsOpenAi
        ?'<div class="logo gpt"><img src="/chatgpt-logo.png" alt="ChatGPT"></div><span class="tag gpt">ChatGPT</span>'
        :'<div class="logo claude" aria-label="MCP Client"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12h8M12 8v8"/></svg></div><span class="tag mcp">MCP Client</span>';
    res.setHeader('Content-Security-Policy',`default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'self' ${MCP_ISSUER} ${redirectOrigin} https://chatgpt.com https://platform.openai.com https://claude.ai https://claude.com https://agent.meta.ai; frame-ancestors 'none'; base-uri 'none'`);
    const fields={client_id:p.client_id,redirect_uri:p.redirect_uri,state:p.state||'',resource:p.resource||'',csrf};
    if(p.code_challenge){
      fields.code_challenge=normalizeChallenge(p.code_challenge);
      fields.code_challenge_method='S256';
    }
    const cancelUrl=new URL(p.redirect_uri);cancelUrl.searchParams.set('error','access_denied');if(p.state)cancelUrl.searchParams.set('state',p.state);
    return res.send('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Authorize ZeroLens for '+escapeHtml(clientName)+'</title>'+
      '<style>*{box-sizing:border-box;margin:0;padding:0}body{font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#050505;background-image:radial-gradient(circle at 25% 15%,rgba(200,241,53,.12),transparent 48%),radial-gradient(circle at 75% 15%,rgba(217,119,87,.14),transparent 48%);color:#f4f5f7;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}'+
      '.card{width:100%;max-width:440px;background:rgba(15,18,26,.92);border:1px solid rgba(255,255,255,.09);border-radius:24px;padding:36px 30px;box-shadow:0 30px 60px -15px rgba(0,0,0,.85)}'+
      '.bridge{display:flex;align-items:center;justify-content:center;gap:16px;margin-bottom:24px}.brand{display:flex;flex-direction:column;align-items:center;gap:7px}'+
      '.logo{width:58px;height:58px;border-radius:16px;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:6px}.logo.zl{background:rgba(200,241,53,.1);border:1.5px solid rgba(200,241,53,.4);box-shadow:0 0 22px rgba(200,241,53,.22)}.logo.gpt{background:rgba(16,163,127,.14);border:1.5px solid rgba(16,163,127,.4);box-shadow:0 0 22px rgba(16,163,127,.22)}.logo.claude{background:rgba(217,119,87,.14);border:1.5px solid rgba(217,119,87,.45);box-shadow:0 0 22px rgba(217,119,87,.22)}'+
      '.logo img{width:100%;height:100%;object-fit:contain;border-radius:10px;display:block}.tag{font-size:10px;font-weight:800;letter-spacing:.9px;text-transform:uppercase}.tag.zl{color:#c8f135}.tag.gpt{color:#34d399}.tag.claude{color:#e89275}.tag.mcp{color:#38bdf8}.sep{color:#64748b;font-size:18px;margin-bottom:18px}'+
      'h1{font-size:22px;font-weight:800;text-align:center;margin-bottom:8px;letter-spacing:-.3px}p.sub{font-size:13px;color:#94a3b8;text-align:center;margin-bottom:22px}'+
      '.perms{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07);border-radius:14px;padding:14px 16px;margin-bottom:22px;font-size:12.5px;color:#cbd5e1}.perm{display:flex;gap:10px;margin-bottom:8px}.perm:last-child{margin-bottom:0}.chk{color:#c8f135;font-weight:900}'+
      'label{display:block;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;color:#94a3b8;margin-bottom:6px}input{width:100%;padding:12px 14px;margin-bottom:14px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.1);border-radius:11px;color:#fff;font-size:14px;outline:none}input:focus{border-color:#c8f135;box-shadow:0 0 0 3px rgba(200,241,53,.2)}'+
      'button{width:100%;padding:14px;border:0;border-radius:11px;background:linear-gradient(135deg,#c8f135,#a3d917);color:#090d02;font-size:14px;font-weight:800;cursor:pointer;margin-top:4px}button:hover{opacity:.95}'+
      '.cancel{display:block;text-align:center;color:#94a3b8;font-size:12.5px;text-decoration:none;margin-top:12px}.cancel:hover{color:#fff}.foot{text-align:center;font-size:11px;color:#64748b;margin-top:18px}</style>'+
      '<div class="card"><div class="bridge"><div class="brand"><div class="logo zl"><img src="/zerolens-logo.png" alt="ZeroLens"></div><span class="tag zl">ZeroLens</span></div><span class="sep">⇄</span><div class="brand">'+clientBrandHtml+'</div></div>'+
      '<h1>Connect ZeroLens</h1><p class="sub">Allow '+escapeHtml(clientName)+' to use your credits, create media, and access your projects.</p>'+
      '<div class="perms"><div class="perm"><span class="chk">✓</span><span>Generate AI images &amp; videos with your account</span></div><div class="perm"><span class="chk">✓</span><span>Check render progress &amp; retrieve assets</span></div><div class="perm"><span class="chk">✓</span><span>View your projects and account usage</span></div></div>'+
      '<form method="POST" action="/api/mcp/auth/authorize">'+
      Object.entries(fields).map(([k,v])=>'<input type="hidden" name="'+k+'" value="'+escapeHtml(v)+'">').join('')+
      '<label>Email<input name="email" type="email" autocomplete="username" placeholder="you@example.com" required></label>'+
      '<label>Password<input name="password" type="password" autocomplete="current-password" placeholder="••••••••" required></label>'+
      '<button>Authorize Access</button></form>'+
      '<a class="cancel" href="'+escapeHtml(cancelUrl.toString())+'">Cancel and Return</a>'+
      '<div class="foot">ZeroLens AI Studio • Secure OAuth 2.0</div></div></html>');
  }catch{return res.status(503).send('OAuth is not configured.');}
}
export async function handleAuthorizePost(req,res,deps={}){
  noStore(res);const p=req.body||{};
  if(p.resource==='')delete p.resource;
  const diag=diagnoseAuthorizeParams(p);
  if(!diag.ok){
    console.warn('[MCP OAuth] Authorize POST rejected:', {
      ...diag,
      client_id: typeof p.client_id==='string'?p.client_id.slice(0,80):null,
      redirect_uri: typeof p.redirect_uri==='string'?p.redirect_uri.slice(0,200):null,
      resource: typeof p.resource==='string'?p.resource.slice(0,200):null,
    });
    return res.status(400).send('Invalid OAuth request.');
  }
  try{
    const cookie=(req.headers?.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('__Host-zerolens-oauth='))?.slice(22);
    const [nonce,expires,signature]=String(p.csrf||'').split('.');
    const sameOriginPost=req.headers?.origin===MCP_ISSUER && (!req.headers?.['sec-fetch-site']||req.headers['sec-fetch-site']==='same-origin');
    const csrfCookieOk=cookie?constantEqual(cookie,p.csrf):sameOriginPost;
    if(!csrfCookieOk||!nonce||!Number.isFinite(Number(expires))||Number(expires)<Date.now()
      ||!constantEqual(signature,formSignature(p,nonce,Number(expires)))){
      console.warn('[MCP OAuth] CSRF check failed:', { hasCookie: Boolean(cookie), cookieMatch: constantEqual(cookie,p.csrf), sameOriginPost, expired: Number(expires)<Date.now() });
      return res.status(403).send('Invalid CSRF token.');
    }
    if(typeof p.email!=='string'||p.email.length>254||typeof p.password!=='string'||p.password.length>1024)
      return res.status(400).send('Invalid email or password.');
    const url=(process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL||'').trim();
    const key=(process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY||process.env.SUPABASE_KEY||process.env.SUPABASE_SERVICE_ROLE_KEY||'').trim();
    // Do not mutate the shared server Supabase session by signing a user into it.
    const auth=deps.createOAuthAuthClient?.() || (url&&key?createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}):null);
    if(!auth)return res.status(503).send('Authentication is not configured.');
    const {data,error}=await auth.auth.signInWithPassword({email:p.email.trim().toLowerCase(),password:p.password});
    if(error||!data?.user?.id)return res.status(401).send('Invalid credentials.');
    const codeData={userId:data.user.id,email:data.user.email,clientId:p.client_id,
      redirectUri:p.redirect_uri,challenge:normalizeChallenge(p.code_challenge)||null,resource:p.resource?normalizeResource(p.resource):undefined,
      jti:random(),expiresAt:Date.now()+AUTH_CODE_TTL_SEC*1000};
    const code=signGrantToken('zlc',codeData);
    await storeGrant(authCodes,'code',hash(code),codeData,AUTH_CODE_TTL_SEC);
    const target=new URL(p.redirect_uri);target.searchParams.set('code',code);if(p.state)target.searchParams.set('state',p.state);
    target.searchParams.set('iss',MCP_ISSUER);
    res.setHeader('Set-Cookie','__Host-zerolens-oauth=; Path=/; HttpOnly; Secure; SameSite=None; Max-Age=0');
    return res.redirect(target.toString());
  }catch{return res.status(503).send('Authorization unavailable. Please retry.');}
}
function requestClient(req){
  const p=req.body||{};let id=p.client_id,secret=p.client_secret;
  const auth=req.headers?.authorization;
  if(typeof auth==='string'&&auth.startsWith('Basic ')){
    const decoded=Buffer.from(auth.slice(6),'base64').toString('utf8'),sep=decoded.indexOf(':');
    if(sep<0)return null;
    id=decodeURIComponent(decoded.slice(0,sep));secret=decodeURIComponent(decoded.slice(sep+1));
  }
  const client=getClient(id);
  if(!client || client.clientSecret && !constantEqual(secret,client.clientSecret))return null;
  return {...client,clientId:id};
}
async function issueTokens(res,data,clientId){
  const refreshData={userId:data.userId,email:data.email,clientId,resource:data.resource,jti:random(),expiresAt:Date.now()+REFRESH_TOKEN_TTL_SEC*1000};
  const refresh=signGrantToken('zlr',refreshData);
  const access=generateAccessToken({sub:data.userId,email:data.email,aud:data.resource||MCP_RESOURCE});
  await storeGrant(refreshTokens,'refresh',hash(refresh),refreshData,REFRESH_TOKEN_TTL_SEC);
  return res.json({access_token:access,token_type:'Bearer',expires_in:TTL,refresh_token:refresh,
    scope:MCP_SCOPES});
}
export async function handleTokenPost(req,res){
  noStore(res);const p=req.body||{};
  try{
    getOAuthSecret();
    const client=requestClient(req);
    if(!client)return res.status(401).json({error:'invalid_client'});
    if(p.resource&&!isAllowedResource(p.resource))return res.status(400).json({error:'invalid_target'});
    if(p.grant_type==='authorization_code'){
      const rawCode=String(p.code||''),key=hash(rawCode);
      if(await isSpent('code',key))return res.status(400).json({error:'invalid_grant'});
      const data=(await loadGrant(authCodes,'code',key)) || verifyGrantToken('zlc',rawCode);
      const reqResource=p.resource?normalizeResource(p.resource):undefined;
      const pkceValid=data?.challenge
        ? (typeof p.code_verifier==='string'&&/^[A-Za-z0-9._~-]{43,128}$/.test(p.code_verifier)
          && constantEqual(crypto.createHash('sha256').update(p.code_verifier).digest('base64url'),data.challenge))
        : Boolean(client.clientSecret);
      if(!data||data.expiresAt<=Date.now()||data.clientId!==client.clientId||data.redirectUri!==p.redirect_uri
        ||(data.resource&&reqResource&&data.resource!==reqResource)||!pkceValid){
        console.warn('[MCP OAuth] Token exchange (authorization_code) rejected:', {
          hasData: Boolean(data),
          expired: Boolean(data && data.expiresAt<=Date.now()),
          clientMatch: Boolean(data && data.clientId===client.clientId),
          redirectMatch: Boolean(data && data.redirectUri===p.redirect_uri),
          resourceMatch: !(data?.resource&&reqResource&&data.resource!==reqResource),
          pkceValid,
        });
        return res.status(400).json({error:'invalid_grant'});
      }
      await deleteGrant(authCodes,'code',key);
      await markSpent('code',key,AUTH_CODE_TTL_SEC);
      return await issueTokens(res,data,client.clientId);
    }
    if(p.grant_type==='refresh_token'){
      const rawRefresh=String(p.refresh_token||''),key=hash(rawRefresh);
      if(await isSpent('refresh',key))return res.status(400).json({error:'invalid_grant'});
      const data=(await loadGrant(refreshTokens,'refresh',key)) || verifyGrantToken('zlr',rawRefresh);
      const reqResource=p.resource?normalizeResource(p.resource):undefined;
      if(!data||data.expiresAt<=Date.now()||data.clientId!==client.clientId
        ||(data.resource&&reqResource&&data.resource!==reqResource))return res.status(400).json({error:'invalid_grant'});
      await deleteGrant(refreshTokens,'refresh',key);
      await markSpent('refresh',key,REFRESH_TOKEN_TTL_SEC);
      return await issueTokens(res,data,client.clientId);
    }
    return res.status(400).json({error:'unsupported_grant_type'});
  }catch{return res.status(503).json({error:'temporarily_unavailable'});}
}
export async function handleClientRegistration(req,res){
  noStore(res);const {redirect_uris,client_name='MCP Client'}=req.body||{};
  if(!Array.isArray(redirect_uris)||!redirect_uris.length||redirect_uris.length>5
    ||!redirect_uris.every(validRedirect))return res.status(400).json({error:'invalid_redirect_uri'});
  if(typeof client_name!=='string'||client_name.length>120)return res.status(400).json({error:'invalid_client_metadata'});
  try{
    getOAuthSecret();const clientId=signClientId(redirect_uris);
    put(clients,clientId,{clientId,clientSecret:null,redirects:new Set(redirect_uris),expiresAt:Date.now()+30*86400000});
    return res.status(201).json({client_id:clientId,client_name,redirect_uris,token_endpoint_auth_method:'none',
      grant_types:['authorization_code','refresh_token'],response_types:['code']});
  }catch{return res.status(503).json({error:'temporarily_unavailable'});}
}
export async function handleUserInfoGet(req,res,user){
  noStore(res);
  if(!user)return res.status(401).json({error:'unauthorized'});
  return res.json({sub:user.id,email:user.email,role:'authenticated'});
}
export function getOAuthMetadata(baseUrl=MCP_ISSUER){
  const base=baseUrl.replace(/\/+$/,'');
  return {issuer:base,authorization_response_iss_parameter_supported:true,authorization_endpoint:base+'/api/mcp/auth/authorize',token_endpoint:base+'/api/mcp/auth/token',
    userinfo_endpoint:base+'/api/mcp/auth/userinfo',registration_endpoint:base+'/api/mcp/auth/register',jwks_uri:base+'/api/mcp/auth/jwks.json',
    response_types_supported:['code'],grant_types_supported:['authorization_code','refresh_token'],
    token_endpoint_auth_methods_supported:['client_secret_post','client_secret_basic','none'],code_challenge_methods_supported:['S256'],scopes_supported:['generate_image','generate_video','check_generation','list_projects','get_project','get_usage','search','fetch'],
    agent_auth:{skill:base+'/auth.md',register_uri:base+'/api/mcp/auth/register',identity_types_supported:['identity_assertion'],identity_assertion:{assertion_types_supported:['urn:ietf:params:oauth:token-type:id-jag'],credential_types_supported:['bearer']}}};
}
export function getProtectedResourceMetadata(resource=MCP_RESOURCE, baseUrl=MCP_ISSUER){
  const base=baseUrl.replace(/\/+$/,'');
  return {
    resource,
    authorization_servers:[base],
    scopes_supported:['generate_image','generate_video','check_generation','list_projects','get_project','get_usage','search','fetch'],
    bearer_methods_supported:['header'],
    resource_documentation:base
  };
}
export function handleJwksGet(req,res){noStore(res);return res.json({keys:[]});}
