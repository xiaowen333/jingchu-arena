#!/usr/bin/env node
// Transfer the committed game history, never the user's working tree.
// Usage: node scripts/github-private.mjs [path/to/jingchu-arena.bundle]
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {existsSync,mkdtempSync,realpathSync} from 'node:fs';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';

export const owner='xiaowen333',target=owner+'/jingchu-arena';
const repo='repos/'+target;
const pushUrl='https://github.com/'+target+'.git';
const helper=['-c','credential.helper=','-c','credential.helper=!gh auth git-credential','-c','http.followRedirects=false'];
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
function runner(cwd=process.cwd()){
  return (tool,...args)=>{
    const result=spawnSync(tool,args,{encoding:'utf8',cwd,windowsHide:true,
      env:{...process.env,GH_HOST:'github.com',GH_PROMPT_DISABLED:'1',GIT_TERMINAL_PROMPT:'0'}});
    if(result.error?.code==='ENOENT')throw Error('请先装好 '+(tool==='gh'?'GitHub CLI 并用 gh auth login 登录':'Git')+'。');
    if(result.status===0)return result.stdout.trim();
    if(tool==='gh'&&args[0]==='api'&&args[1]===repo&&/HTTP 404/.test(result.stderr))return '';
    const http=result.stderr?.match(/HTTP \d{3}/)?.[0];
    const label=tool==='gh'&&args.includes('create')?'创建私有仓库':tool+' '+args[0];
    throw Error(label+' 没有成功'+(http?'（'+http+'）':'')+'。请检查登录和仓库权限。本机提交仍在。');
  };
}

export function publish(run,log=console.log){
  const gh=(...args)=>run('gh',...args);
  const git=(...args)=>run('git',...args);
  const api=(path,...args)=>gh('api',path,...args);
  const sha=git('rev-parse','--verify','HEAD^{commit}');
  check(/^[a-f0-9]{40}$/.test(sha),'请在解出本游戏的 Git 仓库后再发布。');
  check(git('branch','--show-current')==='main','只允许发布本游戏的 main 分支。');
  const pkg=JSON.parse(git('show','HEAD:package.json'));
  check(pkg.name==='jingchu-arena'&&pkg.private,'请选择荆楚大亨联机版的 Git 仓库。');
  check(git('ls-remote','--get-url',pushUrl)===pushUrl,'Git 的地址重写改变了目标，请检查配置。');
  check(api('user','--jq','.login')===owner,'请先在 GitHub CLI 登录 '+owner+'。');
  const verify=()=>{
    const raw=api(repo);
    if(!raw)return false;
    const r=JSON.parse(raw);
    check(r.full_name===target&&r.private===true&&r.visibility==='private',
      '仓库名或可见性不符，已停止。不会向公开仓库推送。');
    check(r.permissions?.push===true&&!r.archived&&!r.disabled,'当前登录没有该私有仓库的写入权限。');
    return true;
  };
  if(!verify()){
    gh('repo','create',target,'--private','--description','荆楚大亨 · 武汉话 3D 文化经营棋与 MCP 对战');
    check(verify(),'创建后还无法确认仓库可见性，未推送。请待 GitHub 同步后再试。');
  }
  const refs=git(...helper,'ls-remote','--heads',pushUrl);
  if(refs){
    const main=refs.split(/\r?\n/).find(line=>line.endsWith('\trefs/heads/main'));
    check(main,'远端已有其他分支，请先检查仓库内容。');
    const tip=main.split('\t')[0];
    check(git('rev-list','HEAD').split(/\r?\n/).includes(tip),'远端有本机尚未合入的提交，未覆盖。');
    if(tip===sha){log('已同步 '+pushUrl+' · '+sha);return sha;}
  }
  check(verify(),'推送前无法再确认私有状态，已停止。');
  git(...helper,'push',pushUrl,'HEAD:refs/heads/main');
  check(verify()&&api(repo+'/commits/main','--jq','.sha')===sha,'已尝试推送。请到 GitHub 核对远端提交。');
  log('已核对私有仓库 https://github.com/'+target+' · main · '+sha);
  return sha;
}

function main(){
  const here=dirname(fileURLToPath(import.meta.url));
  const companion=join(here,'jingchu-arena.bundle');
  const bundle=process.argv[2]|| (existsSync(companion)?companion:null);
  let work;
  if(bundle){
    const path=realpathSync(bundle);
    work=join(mkdtempSync(join(tmpdir(),'jingchu-')),'jingchu-arena');
    runner()('git','clone','-q','--branch','main','--',path,work);
    console.log('Git 副本已解出到 '+work);
  }else{
    work=realpathSync(resolve(here,'..'));
    check(existsSync(join(work,'.git'))&&realpathSync(runner(work)('git','rev-parse','--show-toplevel'))===work,
      '请提供配套的 jingchu-arena.bundle，或从游戏仓库运行。');
  }
  publish(runner(work));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{main();}catch(error){console.error(error.message);process.exitCode=1;}
}
