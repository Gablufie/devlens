import { pool } from './db.js';
export const evaluationCases = [
 {id:'purpose', question:'What problem does StockRadar solve?', expected:[['inventory','stock'],['unsold','slow-moving','dead stock','slow moving','capital']]},
 {id:'stack', question:'What technologies does StockRadar use?', expected:[['react'],['python','fastapi']]},
 {id:'unknown', question:'How many paying customers does StockRadar have?', expected:[['not provided','not available','not mentioned','does not','cannot','insufficient','no information','not specify','not specified','unknown','no evidence']]},
] as const;
export function checkTerms(answer:string, groups:readonly (readonly string[])[]) {
 const text=answer.toLowerCase();
 return groups.map(group=>({expected:group,matched:group.some(term=>text.includes(term.toLowerCase()))}));
}
export async function initEvaluation(){
 await pool.query(`CREATE TABLE IF NOT EXISTS ai_evaluations (
 id BIGSERIAL PRIMARY KEY, github_id BIGINT NOT NULL, case_id TEXT NOT NULL,
 repository TEXT NOT NULL, question TEXT NOT NULL, answer TEXT, evidence JSONB NOT NULL,
 checks JSONB NOT NULL, retrieval TEXT, latency_ms INTEGER NOT NULL, model TEXT NOT NULL,
 http_status INTEGER NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 groundedness SMALLINT CHECK (groundedness BETWEEN 0 AND 2),
 relevance SMALLINT CHECK (relevance BETWEEN 0 AND 2),
 accuracy SMALLINT CHECK (accuracy BETWEEN 0 AND 2),
 retrieval_quality SMALLINT CHECK (retrieval_quality BETWEEN 0 AND 2),
 hallucination BOOLEAN, review_notes TEXT)`);
}
export async function recordEvaluation(input:{githubId:string;caseId:string;repository:string;question:string;answer:string|null;evidence:unknown;retrieval:string|null;latency:number;model:string;status:number}){
 const test=evaluationCases.find(c=>c.id===input.caseId);
 if(!test)return;
 const checks=input.answer===null?[]:checkTerms(input.answer,test.expected);
 await pool.query(`INSERT INTO ai_evaluations (github_id,case_id,repository,question,answer,evidence,checks,retrieval,latency_ms,model,http_status) VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7::jsonb,$8,$9,$10,$11)`,[input.githubId,input.caseId,input.repository,input.question,input.answer,JSON.stringify(input.evidence),JSON.stringify(checks),input.retrieval,input.latency,input.model,input.status]);
}
