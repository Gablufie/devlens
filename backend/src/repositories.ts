import { Router } from 'express';
import { github, GitHubError } from './github-client.js';
export const repositoryRouter = Router();
repositoryRouter.get('/:owner/:repo/:section', async(req,res)=>{
  const {owner,repo,section}=req.params;
  if(!/^[\w-]{1,39}$/.test(owner)||!/^[\w.-]{1,100}$/.test(repo)||repo==='.'||repo==='..'){res.status(400).json({message:'Invalid repository'});return;}
  const paths:Record<string,string>={commits:'/commits?per_page=30',pulls:'/pulls?state=all&per_page=30',branches:'/branches?per_page=30',issues:'/issues?state=all&per_page=30',languages:'/languages'};
  if(section!=='overview'&&!Object.hasOwn(paths,section)){res.status(400).json({message:'Unknown section'});return;}
  const base=`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  try {
    // Always verify current visibility before serving cached details.
    const info=await github(base,0);
    if(info.private!==false||(info.visibility&&info.visibility!=='public')){res.status(404).json({message:'Public repositories only'});return;}
    if(section==='overview'){
      let readme='';
      try{const data=await github(`${base}/readme`);readme=Buffer.from(data.content||'','base64').toString('utf8');}catch(e){if(!(e instanceof GitHubError)||e.status!==404)throw e;}
      res.json({info,readme});return;
    }
    const data=await github(base+paths[section]);
    res.json(section==='issues'?data.filter((item:{pull_request?:unknown})=>!item.pull_request):data);
  }catch(e){if(e instanceof GitHubError){res.status([404,429,403].includes(e.status)?e.status:502).json({message:e.message});return;}res.status(502).json({message:'Could not load repository details.'});}
});
