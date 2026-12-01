import {useEffect,useState} from 'react'
import PortfolioView from './PortfolioView'
import type {Draft,Project} from './PortfolioView'
type Content={draft:Draft;projects:Project[];avatar:string;github:string}
export default function PublicPortfolio(){const [data,setData]=useState<Content|null>(null);const [error,setError]=useState('');useEffect(()=>{fetch('/api/portfolios/public/'+encodeURIComponent(window.location.pathname.split('/')[2]||'')).then(async r=>{if(!r.ok)throw Error('Portfolio unavailable or unpublished.');return r.json()}).then(setData).catch(e=>setError(e.message))},[]);return <main className="mx-auto max-w-5xl p-5"><a href="/" className="mb-5 inline-block text-blue-400">DevLens</a>{data?<PortfolioView {...data} full/>:<p>{error||'Loading portfolio…'}</p>}</main>}
