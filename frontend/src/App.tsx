import { useEffect, useState } from 'react'
import { ScanSearch, Server } from 'lucide-react'

export default function App() {
  const [status, setStatus] = useState('Connecting…')
  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/health', { signal: controller.signal })
      .then(async response => {
        if (!response.ok) throw new Error('API unavailable')
        const data = await response.json()
        if (data.status !== 'ok') throw new Error('Unexpected response')
        setStatus('Connected')
      })
      .catch(() => { if (!controller.signal.aborted) setStatus('Disconnected') })
    return () => controller.abort()
  }, [])
  return (
    <main className="min-h-screen grid place-items-center p-6">
      <section className="w-full max-w-xl rounded-3xl border border-slate-700 bg-slate-900 p-8 sm:p-12">
        <ScanSearch className="mb-6 text-blue-400" size={44} />
        <p className="text-sm text-blue-400">DEVELOPER INTELLIGENCE · V0.1</p>
        <h1 className="mt-2 text-5xl font-bold tracking-tight">DevLens</h1>
        <p className="mt-4 text-slate-400">Explore. Understand. Showcase.</p>
        <div className="mt-8 flex items-center gap-3 rounded-xl border border-slate-700 p-4">
          <Server size={20} /> <span>Backend API</span>
          <span className={`ml-auto text-sm ${status === 'Connected' ? 'text-emerald-400' : 'text-amber-400'}`}>{status}</span>
        </div>
      </section>
    </main>
  )
}
