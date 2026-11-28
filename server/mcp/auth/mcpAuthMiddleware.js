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
      const challenge=`Bearer resource_metadata="${metadataUrl}", resource="${MCP_RESOURCE}", error="invalid_token", error_description="Connect your ZeroLens account to continue."`;
      res.setHeader('WWW-Authenticate', challenge);
      if(req.body?.method==='tools/call' && req.body?.id!==undefined){
        return res.status(200).json({
          jsonrpc:'2.0', id:req.body.id,
          result:{content:[{type:'text',text:'Authentication required. Connect your ZeroLens account to continue.'}],
            _meta:{'mcp/www_authenticate':[challenge]},isError:true}
        });
      }
      return res.status(401).json({error:'unauthorized',error_description:'Valid Bearer token required.'});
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
