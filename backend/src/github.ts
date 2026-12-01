import { Router } from 'express';
import { pool } from './db.js';

export const developerRouter = Router();
async function github(path: string) {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'DevLens', ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Object.assign(new Error('GitHub request failed'), { status: response.status });
  return response.json();
}
developerRouter.get('/:username', async (req, res) => {
  const username = req.params.username.trim();
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/.test(username)) { res.status(400).json({ message: 'Enter a valid GitHub username.' }); return; }
  try {
    const profile = await github(`/users/${encodeURIComponent(username)}`);
    const repositories = await github(`/users/${encodeURIComponent(profile.login)}/repos?sort=updated&per_page=30`);
    await pool.query(`INSERT INTO developers (github_id, username, name, avatar_url, bio, public_repos, followers, following)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      ON CONFLICT (github_id) DO UPDATE SET username=EXCLUDED.username, name=EXCLUDED.name, avatar_url=EXCLUDED.avatar_url, bio=EXCLUDED.bio, public_repos=EXCLUDED.public_repos, followers=EXCLUDED.followers, following=EXCLUDED.following, updated_at=NOW()`,
      [profile.id, profile.login, profile.name, profile.avatar_url, profile.bio, profile.public_repos, profile.followers, profile.following]);
    res.json({ profile, repositories });
  } catch (error) {
    const status = (error as {status?: number}).status;
    if (status === 404) { res.status(404).json({message:'GitHub profile not found.'}); return; }
    if (status === 403 || status === 429) { res.status(429).json({message:'GitHub request limit reached or access denied. Try again later.'}); return; }
    console.error('Developer lookup failed');
    res.status(502).json({message:'Could not retrieve or save developer data. Try again.'});
  }
});
