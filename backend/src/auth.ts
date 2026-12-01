import { Router } from 'express';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { pool } from './db.js';
export const authRouter = Router();
const origin = process.env.FRONTEND_URL || 'http://localhost:5173';
const callback = process.env.GITHUB_CALLBACK_URL || `${origin}/api/auth/github/callback`;
const secure = origin.startsWith('https:');
const options = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/api/auth' };
const hash = (s:string) => createHash('sha256').update(s).digest('hex');
function cookie(header:string|undefined, name:string) { return header?.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1) || ''; }
export async function initAuth() {
 await pool.query(`CREATE TABLE IF NOT EXISTS auth_users (github_id BIGINT PRIMARY KEY, username TEXT NOT NULL, name TEXT, avatar_url TEXT, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()); CREATE TABLE IF NOT EXISTS auth_sessions (token_hash TEXT PRIMARY KEY, github_id BIGINT NOT NULL REFERENCES auth_users(github_id) ON DELETE CASCADE, expires_at TIMESTAMPTZ NOT NULL);`);
}
authRouter.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
authRouter.get('/github', (_req,res)=>{
 const id=process.env.GITHUB_CLIENT_ID;
 if(!id || !process.env.GITHUB_CLIENT_SECRET){res.status(503).json({message:'GitHub OAuth is not configured'});return;}
 const state=randomBytes(32).toString('hex');
 res.cookie('dl_state',state,{...options,maxAge:600000});
 res.redirect('https://github.com/login/oauth/authorize?'+new URLSearchParams({client_id:id,redirect_uri:callback,state,scope:'read:user'}));
});
authRouter.get('/github/callback', async(req,res)=>{
 const state=typeof req.query.state==='string'?req.query.state:'';
 const expected=cookie(req.headers.cookie,'dl_state');
 res.clearCookie('dl_state',options);
 if(!/^[a-f0-9]{64}$/.test(state)||!/^[a-f0-9]{64}$/.test(expected)||!timingSafeEqual(Buffer.from(state),Buffer.from(expected))||typeof req.query.code!=='string'){res.redirect(origin+'/?auth=failed');return;}
 try {
 const r=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:process.env.GITHUB_CLIENT_ID||'',client_secret:process.env.GITHUB_CLIENT_SECRET||'',code:req.query.code,redirect_uri:callback}),signal:AbortSignal.timeout(15000)});
 const token=await r.json(); if(!r.ok||typeof token.access_token!=='string')throw Error('OAuth exchange failed');
 const u=await fetch('https://api.github.com/user',{headers:{Authorization:`Bearer ${token.access_token}`,Accept:'application/vnd.github+json','User-Agent':'DevLens'},signal:AbortSignal.timeout(15000)});
 const user=await u.json(); if(!u.ok||!Number.isSafeInteger(user.id)||typeof user.login!=='string')throw Error('Profile lookup failed');
 await pool.query(`INSERT INTO auth_users(github_id,username,name,avatar_url) VALUES($1,$2,$3,$4) ON CONFLICT(github_id) DO UPDATE SET username=EXCLUDED.username,name=EXCLUDED.name,avatar_url=EXCLUDED.avatar_url,updated_at=NOW()`,[user.id,user.login,user.name,user.avatar_url]);
 const old=cookie(req.headers.cookie,'dl_session'); if(old)await pool.query('DELETE FROM auth_sessions WHERE token_hash=$1',[hash(old)]);
 await pool.query('DELETE FROM auth_sessions WHERE expires_at<=NOW()');
 const session=randomBytes(32).toString('hex'); await pool.query("INSERT INTO auth_sessions(token_hash,github_id,expires_at) VALUES($1,$2,NOW()+INTERVAL '7 days')",[hash(session),user.id]);
 res.clearCookie('dl_session',options);res.cookie('dl_session',session,{...options,path:'/api',maxAge:604800000});res.redirect(origin);
 }catch{console.error('GitHub OAuth failed');res.redirect(origin+'/?auth=failed');}
});
authRouter.get('/me',async(req,res)=>{const token=cookie(req.headers.cookie,'dl_session');if(!token){res.json({user:null});return;}try{const r=await pool.query('SELECT u.github_id,u.username,u.name,u.avatar_url FROM auth_sessions s JOIN auth_users u USING(github_id) WHERE s.token_hash=$1 AND s.expires_at>NOW()',[hash(token)]);res.json({user:r.rows[0]||null});}catch{res.status(503).json({message:'Session lookup failed'});}});
authRouter.post('/logout',async(req,res)=>{if(req.headers.origin!==origin){res.status(403).json({message:'Invalid origin'});return;}try{const token=cookie(req.headers.cookie,'dl_session');if(token)await pool.query('DELETE FROM auth_sessions WHERE token_hash=$1',[hash(token)]);res.clearCookie('dl_session',options);res.clearCookie('dl_session',{...options,path:'/api'});res.json({ok:true});}catch{res.status(503).json({message:'Logout failed'});}});
