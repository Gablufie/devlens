export class GitHubError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
const cache = new Map<string, { expires: number; data: any }>();
const pending = new Map<string, Promise<any>>();
export async function github(path: string, ttl = 300000): Promise<any> {
  const cached = cache.get(path);
  if (ttl && cached && cached.expires > Date.now()) return cached.data;
  if (ttl && pending.has(path)) return pending.get(path);
  const request = (async () => {
    const token = process.env.GITHUB_TOKEN?.trim();
    const r = await fetch(`https://api.github.com${path}`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'DevLens', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      signal: AbortSignal.timeout(15000), redirect: 'error'
    });
    if (!r.ok) {
      const limited = r.status === 429 || (r.status === 403 && (r.headers.get('x-ratelimit-remaining') === '0' || r.headers.has('retry-after')));
      const reset = Number(r.headers.get('x-ratelimit-reset'));
      throw new GitHubError(limited ? 429 : r.status, limited ? `GitHub rate limit reached. ${reset > Date.now()/1000 ? 'Primary limit resets at '+new Date(reset*1000).toISOString()+'.' : 'Try again later.'}` : r.status === 401 ? 'GitHub token is invalid or expired.' : r.status === 403 ? 'GitHub denied access. Check token permissions or try again later.' : r.status === 404 ? 'GitHub resource not found.' : 'GitHub request failed.');
    }
    const data = await r.json();
    if (ttl) {
      if (cache.size >= 200) { const first = cache.keys().next().value; if (first !== undefined) cache.delete(first); }
      cache.set(path, { expires: Date.now()+ttl, data });
    }
    return data;
  })();
  if (ttl) pending.set(path, request);
  try { return await request; } finally { if (ttl) pending.delete(path); }
}
