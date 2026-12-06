// Batch B protects the entire qualified Batch A tree, including its verifier.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
const base='5f1c42f38e4ba457cff5a4fb0cbe090df9599dca';
const root='src/games/circuit-climb-2/foundation/';
const allowed=new Set([...['registry.ts','presets.ts','events.ts','audio.ts','foundation.test.ts','studio.ts'].map(p=>root+p),
  'tools/cc2-foundation/build-lab.mjs','tools/cc2-foundation/verify-b.mjs','tools/cc2-foundation/lab-browser.mjs',
  'docs/circuit-climb-2/foundation/BATCH-B.md','.github/workflows/cc2-foundation-batch-b.yml']);
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:64*1024*1024}).trimEnd();
git('merge-base','--is-ancestor',base,'HEAD');
const entries=git('diff','--name-status','--no-renames','-z',base,'HEAD').split('\0').filter(Boolean);
assert.equal(entries.length%2,0);
for(let i=0;i<entries.length;i+=2)assert(entries[i]==='A'&&allowed.has(entries[i+1]),'unauthorized '+entries[i]+' '+entries[i+1]);
assert.equal(git('status','--porcelain','--untracked-files=no'),'','tracked worktree dirty');
const out='cc2-foundation-b-evidence';mkdirSync(out,{recursive:true});
const evidence={base,head:git('rev-parse','HEAD'),changes:entries.length/2,node:process.version,scope:'all inherited tracked files protected'};
if(process.argv.includes('--built')){
  const expected='706ae90261f8fd37dd4ad063800c71596b980e6841475de19e2a236da5766827';
  const digest=createHash('sha256').update(readFileSync('dist/cc2-30.html')).digest('hex');
  assert.equal(digest,expected,'protected playable drift');
  Object.assign(evidence,{protectedHtmlSha256:digest,protectedHtmlIdentical:true});
}
writeFileSync(out+'/guard.json',JSON.stringify(evidence,null,2)+'\n');
console.log('PASS Batch B guard',evidence);
