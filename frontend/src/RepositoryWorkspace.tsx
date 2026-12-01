import { useEffect, useRef, useState } from 'react'
const tabs = [['overview','Overview'],['commits','Commits'],['pulls','Pull requests'],['branches','Branches'],['issues','Issues'],['languages','Languages']] as const
type Tab = typeof tabs[number][0]
type Item = {sha?:string; name?:string; number?:number; title?:string; state?:string; merged_at?:string|null; html_url?:string; user?:{login:string}; commit?:{message?:string; author?:{name:string;date:string}}}
type Overview = {info:{description:string|null;default_branch:string;stargazers_count:number;forks_count:number};readme:string}
export default function RepositoryWorkspace({owner,repo,onClose}:{owner:string;repo:string;onClose:()=>void}) {
  const [tab,setTab]=useState<Tab>('overview')
  const [cache,setCache]=useState<Partial<Record<Tab,unknown>>>({})
  const [error,setError]=useState('')
  const [retry,setRetry]=useState(0)
  const panel=useRef<HTMLElement>(null)
  useEffect(()=>{panel.current?.scrollIntoView({behavior:'smooth',block:'start'})},[])
  const data=cache[tab]
  useEffect(()=>{
    if(data!==undefined)return
    const controller=new AbortController()
    fetch(`/api/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${tab}`,{signal:controller.signal}).then(async r=>{const body=await r.json();if(!r.ok)throw new Error(body.message||'Request failed');return body}).then(body=>{if(!controller.signal.aborted)setCache(old=>({...old,[tab]:body}))}).catch(e=>{if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Request failed')})
    return ()=>controller.abort()
  },[owner,repo,tab,data,retry])
  const overview=tab==='overview'?data as Overview|undefined:undefined
  const languages=tab==='languages'&&data?Object.entries(data as Record<string,number>):[]
  const total=languages.reduce((sum,[,n])=>sum+n,0)
  return <section ref={panel} className="mt-8 scroll-mt-4 rounded-2xl border border-slate-700 bg-slate-900 p-4 sm:p-6">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs text-blue-400">REPOSITORY INTELLIGENCE</p><h2 className="text-xl font-bold break-all">{owner}/{repo}</h2></div><button onClick={onClose} className="rounded-lg border border-slate-600 px-3 py-2">Close</button></div>
    <div className="my-5 flex flex-wrap gap-2">{tabs.map(([id,label])=><button key={id} aria-pressed={tab===id} onClick={()=>{setError('');setTab(id)}} className={`rounded-lg px-3 py-2 text-sm ${tab===id?'bg-blue-600 text-white':'bg-slate-800 text-slate-300'}`}>{label}</button>)}</div>
    {error?<div role="alert" className="text-red-400">{error} <button className="underline" onClick={()=>{setError('');setRetry(n=>n+1)}}>Retry</button></div>:data===undefined?<p role="status" className="text-slate-400">Loading repository data…</p>:null}
    {overview&&<div className="space-y-4"><p>{overview.info.description||'No description provided.'}</p><p className="text-sm text-slate-400">Default branch: {overview.info.default_branch} · Stars: {overview.info.stargazers_count} · Forks: {overview.info.forks_count}</p><h3 className="font-semibold">README</h3><pre className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-950 p-4 text-sm">{overview.readme||'No README available.'}</pre></div>}
    {tab==='languages'&&data!==undefined&&<div className="space-y-3">{!total&&<p>No language data available.</p>}{languages.map(([name,bytes])=><div key={name}><div className="flex justify-between text-sm"><span>{name}</span><span>{(bytes/total*100).toFixed(1)}%</span></div><div className="mt-1 h-2 rounded bg-slate-700"><div className="h-2 rounded bg-blue-500" style={{width:`${bytes/total*100}%`}}/></div></div>)}</div>}
    {Array.isArray(data)&&<div className="space-y-3"><p className="text-xs text-slate-400">Showing {data.length} items (up to 30 per request).</p>{data.length===0&&<p>No items found.</p>}{(data as Item[]).map((item,i)=><article key={item.sha||item.name||item.number||i} className="rounded-lg border border-slate-700 p-3"><p className="break-words font-medium">{item.html_url?<a className="text-blue-400" href={item.html_url} target="_blank" rel="noreferrer">{item.title||item.commit?.message||item.name}</a>:item.name||item.title||item.commit?.message}</p><p className="mt-2 text-xs text-slate-400">{[item.number!==undefined?`#${item.number}`:null,item.merged_at?'merged':item.state,item.user?.login||item.commit?.author?.name,item.commit?.author?.date?new Date(item.commit.author.date).toLocaleDateString():null,item.sha?.slice(0,7)].filter(Boolean).join(' · ')}</p></article>)}</div>}
  </section>
}
