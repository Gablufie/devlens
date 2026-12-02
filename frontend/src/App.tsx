import RepositoryAI from './RepositoryAI'
import PublicPortfolio from './PublicPortfolio'
import AuthStatus from './AuthStatus'
import { useState } from 'react'
import PortfolioStudio from './PortfolioStudio'
import DeveloperAnalytics from './DeveloperAnalytics'
import RepositoryWorkspace from './RepositoryWorkspace'
import type { FormEvent } from 'react'
import { ScanSearch, Search, Star, GitFork, ExternalLink } from 'lucide-react'

type Profile = { login: string; name: string | null; avatar_url: string; bio: string | null; public_repos: number; followers: number; following: number; html_url: string }
export type Repo = { id: number; name: string; description: string | null; language: string | null; stargazers_count: number; forks_count: number; html_url: string; updated_at?: string }
type Result = { profile: Profile; repositories: Repo[] }
export default function App() {
  if(window.location.pathname.startsWith("/p/")) return <PublicPortfolio/>;
  return <Explorer/>
}
function Explorer() {
  const [tab, setTab] = useState<'explorer' | 'analytics' | 'portfolio' | 'ai'>('explorer')
  const [selected, setSelected] = useState<Repo | null>(null)
  const [username, setUsername] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  async function search(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!username.trim() || loading) return
    setTab('explorer'); setSelected(null); setLoading(true); setError(''); setResult(null)
    try {
      const response = await fetch(`/api/developers/${encodeURIComponent(username.trim())}`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'Search failed')
      setResult(data)
    } catch (err) { setError(err instanceof Error ? err.message : 'Search failed') }
    finally { setLoading(false) }
  }
  return <main className="min-h-screen mx-auto max-w-6xl px-5 py-8 sm:px-10">
    <header className="flex items-center gap-3 border-b border-slate-700 pb-6"><ScanSearch className="text-blue-400" size={32}/><div><h1 className="text-2xl font-bold">DevLens</h1><p className="text-xs text-slate-400">Developer Intelligence · V1.0</p></div><AuthStatus/></header>
    <section className="py-10"><p className="text-sm text-blue-400">GITHUB EXPLORER</p><h2 className="mt-2 text-3xl sm:text-4xl font-bold">Discover the developer behind the code.</h2><p className="mt-3 text-slate-400">Explore any public GitHub profile and its projects.</p>
      <form onSubmit={search} className="mt-6 flex flex-wrap gap-3"><input aria-label="GitHub username" value={username} onChange={e=>setUsername(e.target.value)} placeholder="Enter GitHub username" required className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-900 p-3"/><button disabled={loading} className="flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 font-medium text-white disabled:opacity-50"><Search size={18}/>{loading?'Searching…':'Explore'}</button></form>
      {error && <p role="alert" className="mt-4 text-red-400">{error}</p>}
    </section>
    {result && <section><div className="rounded-2xl border border-slate-700 bg-slate-900 p-6"><div className="flex flex-wrap items-center gap-5"><img src={result.profile.avatar_url} alt="GitHub avatar" className="h-20 w-20 rounded-full"/><div className="min-w-0"><h2 className="text-2xl font-bold">{result.profile.name || result.profile.login}</h2><a href={result.profile.html_url} target="_blank" rel="noreferrer" className="text-blue-400">@{result.profile.login}</a><p className="mt-2 text-slate-400">{result.profile.bio}</p></div></div><div className="mt-6 grid grid-cols-3 gap-2">{[['Repositories',result.profile.public_repos],['Followers',result.profile.followers],['Following',result.profile.following]].map(([label,value])=><div key={label} className="rounded-xl border border-slate-700 p-3"><p className="text-xs text-slate-400">{label}</p><p className="text-2xl font-bold">{value}</p></div>)}</div><p className="mt-4 text-xs text-emerald-400">Profile saved to PostgreSQL</p></div>
    <nav className="my-6 flex flex-wrap gap-2" aria-label="Developer views">{(['explorer','analytics','portfolio','ai'] as const).map(t => <button key={t} onClick={()=>setTab(t)} aria-pressed={tab===t} className={`rounded-xl px-5 py-3 font-medium capitalize ${tab===t?'bg-blue-600 text-white':'border border-slate-700 text-slate-300'}`}>{t==='portfolio'?'Portfolio Studio':t==='ai'?'AI Assistant':t}</button>)}</nav>
    {tab==='ai' ? <RepositoryAI key={result.profile.login} owner={result.profile.login} repositories={result.repositories}/> : tab==='portfolio' ? <PortfolioStudio key={result.profile.login} profile={result.profile} repositories={result.repositories}/> : tab==='analytics' ? <DeveloperAnalytics repositories={result.repositories} total={result.profile.public_repos} onSelect={repo=>{setSelected(repo);setTab('explorer')}}/> : <>
    {selected && <RepositoryWorkspace key={selected.id} owner={result.profile.login} repo={selected.name} onClose={()=>setSelected(null)}/>}
    <h2 className="mt-8 mb-4 text-xl font-bold">Recently updated repositories</h2><p className="mb-4 text-sm text-slate-400">Showing {result.repositories.length} repositories (up to 30).</p><div className="grid gap-4 md:grid-cols-2">{result.repositories.map(repo=><article key={repo.id} className="rounded-xl border border-slate-700 bg-slate-900 p-5"><button onClick={()=>setSelected(repo)} className="flex items-center gap-2 font-semibold text-blue-400 break-all text-left"><ScanSearch size={18}/>{repo.name}</button><a href={repo.html_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex gap-1 text-xs text-slate-400">GitHub <ExternalLink size={12}/></a><p className="my-3 text-sm text-slate-400">{repo.description || 'No description provided.'}</p><div className="flex flex-wrap gap-4 text-xs text-slate-300"><span>{repo.language || 'Not specified'}</span><span className="flex gap-1"><Star size={14}/>{repo.stargazers_count}</span><span className="flex gap-1"><GitFork size={14}/>{repo.forks_count}</span></div></article>)}</div></>}</section>}
  </main>
}
