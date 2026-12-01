import { createHash } from 'node:crypto';
import { geminiFetch } from './gemini-client.js';
import { pool } from './db.js';
const model = () => process.env.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001';
export async function initRag() {
  await pool.query(`CREATE TABLE IF NOT EXISTS repository_chunks (
    repository_id BIGINT NOT NULL, fingerprint TEXT NOT NULL, embedding_model TEXT NOT NULL,
    chunk_index INTEGER NOT NULL, label TEXT NOT NULL, url TEXT NOT NULL, content TEXT NOT NULL,
    embedding vector(768) NOT NULL, PRIMARY KEY(repository_id, chunk_index)
  )`);
}
async function embed(text: string, taskType: string): Promise<number[]> {
  const r = await geminiFetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model())}:embedContent`, {
    method:'POST', headers:{'x-goog-api-key':process.env.GEMINI_API_KEY!.trim(),'Content-Type':'application/json'},
    body:JSON.stringify({content:{parts:[{text}]},taskType,outputDimensionality:768})
  }, 30000);
  if(!r.ok) throw Object.assign(new Error('Embedding request failed'),{embeddingStatus:r.status});
  const d=await r.json(); const v=d.embedding?.values;
  if(!Array.isArray(v)||v.length!==768||!v.every(Number.isFinite)||!v.some(x=>x!==0)) throw Error('Invalid embedding');
  return v;
}
export async function retrieve(info:any, readme:string, languages:unknown, question:string) {
  const chunks=[{label:'Repository metadata and languages',url:info.html_url,content:JSON.stringify({name:info.full_name,description:info.description,language:info.language,homepage:info.homepage || null,languages})}];
  for(let start=0;start<readme.length;start+=2200){
    chunks.push({label:`README chunk ${chunks.length}`,url:info.html_url+'#readme',content:readme.slice(start,start+2400)});
    if(start+2400>=readme.length)break;
  }
  const fallback = () => {
    const words = [...new Set(question.toLowerCase().match(/[a-z0-9]{3,}/g) || [])];
    const ranked = chunks.slice(1).map(c => ({...c, similarity: null, score: words.filter(w => c.content.toLowerCase().includes(w)).length})).sort((a,b)=>b.score-a.score);
    return {chunks:[{...chunks[0],similarity:null}, ...ranked.slice(0,3).map(({score,...c})=>c)], indexed:chunks.length, retrieval:'keyword' as const};
  };
  try {
  const fingerprint=createHash('sha256').update(JSON.stringify(chunks)).digest('hex');
  const id=String(info.id); const m=model();
  const existing=await pool.query('SELECT count(*)::int AS n FROM repository_chunks WHERE repository_id=$1 AND fingerprint=$2 AND embedding_model=$3',[id,fingerprint,m]);
  if(existing.rows[0].n!==chunks.length){
    const vectors:number[][]=[];
    for(const c of chunks) vectors.push(await embed(c.content,'RETRIEVAL_DOCUMENT'));
    const client=await pool.connect();
    try{
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock($1::bigint)',[id]);
      await client.query('DELETE FROM repository_chunks WHERE repository_id=$1',[id]);
      for(let i=0;i<chunks.length;i++){
        const c=chunks[i]; await client.query('INSERT INTO repository_chunks VALUES ($1,$2,$3,$4,$5,$6,$7,$8::vector)',[id,fingerprint,m,i,c.label,c.url,c.content,JSON.stringify(vectors[i])]);
      }
      await client.query('COMMIT');
    }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
  }
  const q=await embed(question,'RETRIEVAL_QUERY');
  const result=await pool.query(`SELECT label,url,content,1-(embedding <=> $4::vector) AS similarity FROM repository_chunks WHERE repository_id=$1 AND fingerprint=$2 AND embedding_model=$3 ORDER BY (chunk_index=0) DESC, embedding <=> $4::vector LIMIT 4`,[id,fingerprint,m,JSON.stringify(q)]);
  if(!result.rowCount)throw Error('No matching indexed chunks; retry');
  return {chunks:result.rows,indexed:chunks.length,retrieval:'semantic' as const};
  } catch (e) {
    const status = (e as {embeddingStatus?:number}).embeddingStatus;
    if (status === 429 || (status && status >= 500)) return fallback();
    throw e;
  }
}
