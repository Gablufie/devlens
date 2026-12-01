import { Router } from 'express';
import { pool } from './db.js';
import { github, GitHubError } from './github-client.js';
export const developerRouter = Router();
developerRouter.get('/:username', async (req,res) => {
  const username = req.params.username.trim();
  if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,38})$/.test(username)) { res.status(400).json({message:'Enter a valid GitHub username.'}); return; }
  try {
    const profile = await github(`/users/${encodeURIComponent(username.toLowerCase())}`);
    const repos = await github(`/users/${encodeURIComponent(profile.login)}/repos?sort=updated&per_page=30`);
    const repositories = repos.filter((r: {private?: boolean; visibility?: string}) => r.private === false && (!r.visibility || r.visibility === 'public'));
    await pool.query(`INSERT INTO developers (github_id, username, name, avatar_url, bio, public_repos, followers, following) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (github_id) DO UPDATE SET username=EXCLUDED.username, name=EXCLUDED.name, avatar_url=EXCLUDED.avatar_url, bio=EXCLUDED.bio, public_repos=EXCLUDED.public_repos, followers=EXCLUDED.followers, following=EXCLUDED.following, updated_at=NOW()`, [profile.id,profile.login,profile.name,profile.avatar_url,profile.bio,profile.public_repos,profile.followers,profile.following]);
    res.json({profile,repositories});
  } catch(e) {
    if(e instanceof GitHubError) { res.status([404,429,403].includes(e.status)?e.status:502).json({message:e.message}); return; }
    console.error('Developer lookup failed'); res.status(502).json({message:'Could not retrieve or save developer data. Try again.'});
  }
});
