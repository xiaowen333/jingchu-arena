// No GitHub access or credentials. Record the exact commands a local release would run.
import test from 'node:test';
import assert from 'node:assert/strict';
import {publish,target,owner} from '../scripts/github-private.mjs';

const head='a'.repeat(40),prev='b'.repeat(40);
const valid={full_name:target,visibility:'private',private:true,permissions:{push:true}};
function session({authenticated=owner,repo=valid,refs='',changed}={}){
  const sent=[];
  let reads=0;
  function cli(tool,...args){
    if(tool==='git'){
      if(args.includes('rev-parse'))return head;
      if(args.includes('branch'))return 'main';
      if(args[0]==='show')return '{"name":"jingchu-arena","private":true}';
      if(args.includes('rev-list'))return head+'\n'+prev;
      if(args.includes('--get-url'))return args.at(-1);
      if(args.includes('ls-remote'))return refs;
      if(args.includes('push')){
        sent.push('push');
        assert.deepEqual(args.slice(-2),['https://github.com/'+target+'.git','HEAD:refs/heads/main']);
        assert.ok(!args.flat().some(a=>a.includes('force')||a.startsWith('+')));
        return '';
      }
    }else{
      if(args[0]==='repo'&&args[1]==='create'){
        assert.equal(args[2],target);
        assert.ok(args.includes('--private'));
        sent.push('create');repo=valid;return '';
      }
      if(args[1]==='user')return authenticated;
      if(args[1]==='repos/'+target)return repo?JSON.stringify(++reads>1&&changed?changed:repo):'';
      if(args[1]==='repos/'+target+'/commits/main')return head;
    }
    throw Error('Unexpected command');
  }
  return {start:()=>publish(cli,()=>{}),sent};
}
test('private release creates only the requested target and verifies main, identical pushes are skipped',()=>{
  for(const [repo,refs,expected] of [[null,'',['create','push']],[valid,'',['push']],
    [valid,head+'\trefs/heads/main',[]],[valid,prev+'\trefs/heads/main',['push']]]){
    const s=session({repo,refs});
    assert.equal(s.start(),head);
    assert.deepEqual(s.sent,expected);
  }
});
test('wrong account, different target, public or changed visibility, divergence and lack of permission all stop before push',()=>{
  for(const opts of [
    {authenticated:'example'}, {repo:{...valid,private:false}}, {repo:{...valid,archived:true}},
    {repo:{...valid,visibility:'public'}},{changed:{...valid,private:false}},
    {repo:{...valid,full_name:'someone/another'}},{repo:{...valid,permissions:{push:false}}},
    {refs:'c'.repeat(40)+'\trefs/heads/main'}, {refs:prev+'\trefs/heads/release'}
  ]){
    const s=session(opts);
    assert.throws(s.start);
    assert.deepEqual(s.sent,[]);
  }
});
