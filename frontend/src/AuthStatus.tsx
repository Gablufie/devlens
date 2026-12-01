import { useEffect, useState } from 'react'
type User = { username:string; name:string|null; avatar_url:string|null }
export default function AuthStatus(){
 const [user,setUser]=useState<User|null>(null)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState(new URLSearchParams(window.location.search).get('auth')==='failed'?'GitHub sign-in failed. Please retry.':'')
 useEffect(()=>{fetch('/api/auth/me').then(async r=>{if(!r.ok)throw Error();return r.json()}).then(d=>setUser(d.user)).catch(()=>setError('Could not check session.')).finally(()=>setLoading(false))},[])
 async function logout(){try{const r=await fetch('/api/auth/logout',{method:'POST'});if(!r.ok)throw Error();setUser(null);setError('')}catch{setError('Sign out failed. Try again.')}}
 return <div className="ml-auto flex flex-wrap items-center gap-3 text-sm">{loading?<span>Checking session…</span>:user?<><span className="text-emerald-400">@{user.username}</span><button onClick={logout} className="rounded-lg border border-slate-600 px-3 py-2">Sign out</button></>:<a href="/api/auth/github" className="rounded-lg bg-blue-600 px-4 py-2 text-white">Sign in with GitHub</a>}{error&&<span role="alert" className="text-red-400">{error}</span>}</div>
}
