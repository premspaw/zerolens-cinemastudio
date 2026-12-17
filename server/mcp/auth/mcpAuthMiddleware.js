import { verifyAccessToken, MCP_ISSUER, MCP_RESOURCE } from './oauthHandler.js';

/** Authenticate credentials; user ids, email addresses and query strings are never credentials. */
export async function resolveMcpUser(req, deps = {}) {
  const header=req.headers?.authorization || req.headers?.Authorization;
  if(typeof header!=='string' || !/^Bearer /i.test(header))return null;
  const token=header.slice(7).trim();
  if(!token || token.length>16384)return null;
  const payload=verifyAccessToken(token);
  if(payload)return {id:payload.sub,email:payload.email,role:'authenticated',authMethod:'oauth2',scopes:payload.scope.split(/\s+/).filter(Boolean)};
  if(deps.supabaseAdmin?.auth?.getUser){
    try{
      const {data,error}=await deps.supabaseAdmin.auth.getUser(token);
      if(!error && data?.user?.id){
        return {id:data.user.id,email:data.user.email,role:'authenticated',authMethod:'supabase',scopes:[]};
      }
    }catch{}
  }
  return null;
}
export function createMcpAuthMiddleware(deps = {}) {
  return async (req,res,next)=>{
    const user=await resolveMcpUser(req,deps);
    if(!user){
      const metadataUrl=`${new URL(MCP_RESOURCE).origin}/.well-known/oauth-protected-resource/api/mcp`;
      const hasBearer=/^Bearer /i.test(String(req.headers?.authorization || req.headers?.Authorization || ''));
      const challenge=`Bearer resource_metadata="${metadataUrl}", resource="${MCP_RESOURCE}", error="invalid_token", error_description="${hasBearer ? 'Access token expired or invalid. Refresh your token to continue.' : 'Connect your ZeroLens account to continue.'}"`;
      res.setHeader('WWW-Authenticate', challenge);
      // Always return HTTP 401 (never 200) on missing/expired tokens so Claude & ChatGPT
      // trigger automatic OAuth refresh_token exchange per RFC 9728 / MCP Auth spec.
      return res.status(401).json({
        error:'invalid_token',
        error_description: hasBearer
          ? 'Access token expired or invalid. Refresh your token to continue.'
          : 'Valid Bearer token required.',
        ...(req.body?.id!==undefined ? {
          jsonrpc:'2.0',
          id:req.body.id,
          result:{
            content:[{type:'text',text:'Authentication required. Connect your ZeroLens account to continue.'}],
            _meta:{'mcp/www_authenticate':[challenge]},
            isError:true
          }
        } : {})
      });
    }
    req.user=user;return next();
  };
}

/**
 * Ensure any 401 API response includes an RFC 9728 WWW-Authenticate resource_metadata challenge.
 */
export function protectedResourceChallengeMiddleware(_req, res, next) {
  if (typeof res.writeHead === 'function') {
    const originalWriteHead = res.writeHead.bind(res);
    res.writeHead = function writeHeadWithResourceMetadata(statusCode, ...args) {
      if (statusCode === 401 && !res.getHeader('WWW-Authenticate')) {
        const metadataUrl = `${MCP_ISSUER}/.well-known/oauth-protected-resource`;
        res.setHeader('WWW-Authenticate', `Bearer resource_metadata="${metadataUrl}"`);
      }
      return originalWriteHead(statusCode, ...args);
    };
  }
  return next();
}
