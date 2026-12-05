// CC2-FND Batch A: read-only verification and reproducibility evidence.
// Run from repository root with Node 22; no runtime/game files are edited.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';

const manifest=JSON.parse(readFileSync('docs/circuit-climb-2/foundation/baseline.json','utf8'));
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:64*1024*1024}).trimEnd();
const sha256=b=>createHash('sha256').update(b).digest('hex');
const parseTree=raw=>new Map(raw.split('\0').filter(Boolean).map(line=>{
  const i=line.indexOf('\t'); assert(i>0,'invalid tree row');
  return [line.slice(i+1),line.slice(0,i)];
}));
const changes=(before,after)=>[...new Set([...before.keys(),...after.keys()])].sort()
  .filter(p=>before.get(p)!==after.get(p))
  .map(path=>({path,kind:!before.has(path)?'added':!after.has(path)?'deleted':'modified'}));
const allowed=(diff,paths)=>diff.filter(c=>c.kind!=='added'||!paths.includes(c.path));
const equalArtifact=(a,b)=>assert.equal(sha256(a),sha256(b),'non-reproducible standalone bytes');
const out='cc2-foundation-evidence';
function selfTest(){
  const a=new Map([['src/game.ts','100644 blob a']]);
  assert.deepEqual(changes(a,new Map(a)),[]);
  assert.equal(allowed(changes(a,new Map([...a,['docs/allowed.md','100644 blob b']])),['docs/allowed.md']).length,0);
  assert.equal(allowed(changes(a,new Map([...a,['src/rogue.ts','100644 blob b']])),['docs/allowed.md']).length,1);
  assert.equal(allowed(changes(a,new Map([['src/game.ts','100644 blob b']])),['src/game.ts']).length,1);
  assert.equal(allowed(changes(a,new Map()),[]).length,1);
  assert.equal(allowed(changes(a,new Map([['src/game.ts','100755 blob a']])),[]).length,1);
  assert.deepEqual([...parseTree('100644 blob a\tsrc/with space.ts\0')],[['src/with space.ts','100644 blob a']]);
  equalArtifact(Buffer.from('same'),Buffer.from('same'));
  assert.throws(()=>equalArtifact(Buffer.from('one'),Buffer.from('two')));
  console.log('PASS: 9 verifier self-checks');
}
function verify(){
  assert.equal(Number(process.versions.node.split('.')[0]),manifest.build.nodeMajor,'Node major');
  const baseline=manifest.referenceSha;
  git('merge-base','--is-ancestor',baseline,'HEAD');
  // The qualified source differs from the documentation reference in one file only.
  const delta=git('diff','--name-only',manifest.qualifiedGameplaySha,baseline);
  assert.equal(delta,'docs/circuit-climb-2/CC2-46C-GREEN-HONEY-SIGNATURE-HANDBACK.md');
  const before=parseTree(git('ls-tree','-r','-z',baseline));
  const after=parseTree(git('ls-tree','-r','-z','HEAD'));
  const diff=changes(before,after);
  assert.deepEqual(allowed(diff,manifest.batchAAllowedAdditions),[],'unapproved tracked changes');
  // Do not allow local tracked worktree/index modifications to bypass committed-tree checks.
  assert.equal(git('status','--porcelain','--untracked-files=no'),'','tracked worktree dirty');
  for(const [path,expected] of Object.entries(manifest.blobFingerprints)){
    assert.equal(git('rev-parse',baseline+':'+path),expected,'baseline blob '+path);
    assert.equal(git('hash-object',path),expected,'working blob '+path);
  }
  mkdirSync(out,{recursive:true});
  const inventory=[...before].map(([path,entry])=>({path,mode:entry.split(' ')[0],object:entry.split(' ')[2]}));
  writeFileSync(join(out,'source-inventory.json'),JSON.stringify(inventory,null,2)+'\n');
  const evidence={schema:'cc2-foundation-evidence/v1',reference:baseline,head:git('rev-parse','HEAD'),node:process.version,npm:execFileSync('npm',['--version'],{encoding:'utf8'}).trim(),trackedReferenceFiles:before.size,allowedChanges:diff,verifiedBlobs:Object.keys(manifest.blobFingerprints).length,inventorySha256:sha256(readFileSync(join(out,'source-inventory.json')))};
  writeFileSync(join(out,'source-evidence.json'),JSON.stringify(evidence,null,2)+'\n');
  console.log('PASS: tracked tree, protected blobs and source inventory',evidence);
}
function reproduce(){
  // Build twice in the same clean CI checkout, deleting generated preview outputs between builds.
  // This qualifies the portable HTML only, not all Vite outputs or cross-machine byte identity.
  verify();
  const path=manifest.build.artifact;
  const standalone=manifest.build.standalone;
  const build=()=>{
    // Remove only the exact generated paths; never delete source.
    for(const p of [path,standalone]){
      if(existsSync(p)){
        // Refuse removal if the output is actually tracked.
        assert(!git('ls-files','--',p),'refusing to remove tracked '+p);
        execFileSync(process.execPath,['-e','require("fs").unlinkSync(process.argv[1])',p]);
      }
    }
    execFileSync('npm',['run','build'],{stdio:'inherit'});
    const bytes=readFileSync(path);
    assert(bytes.length>100000,'preview missing or implausibly small');
    for(const marker of ['cc246c-syrup-controller','cc246c-syrup-style'])assert(bytes.includes(marker),'missing '+marker);
    equalArtifact(bytes,readFileSync(standalone));
    return bytes;
  };
  const a=build(),b=build();
  equalArtifact(a,b);
  // Historical bytes are a second, independent anti-drift reference. A toolchain
  // mismatch is a review blocker, not grounds to silently replace the golden.
  assert.equal(sha256(b),manifest.ci.artifact.portableHtmlSha256,'rebuild differs from qualified historical portable artifact');
  verify();
  const report={schema:'cc2-foundation-build/v1',head:git('rev-parse','HEAD'),node:process.version,artifact:path,bytes:b.length,sha256:sha256(b),builds:2,scope:'same-checkout portable HTML'};
  writeFileSync(join(out,'build-evidence.json'),JSON.stringify(report,null,2)+'\n');
  console.log('PASS: portable HTML rebuilt byte-identically',report);
}
selfTest();
const mode=process.argv[2]||'verify';
if(mode==='verify')verify();
else if(mode==='reproduce')reproduce();
else if(mode!=='self-test')throw Error('Unknown mode '+mode);
