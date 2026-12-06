import {describe,it,expect} from 'vitest';
import {ComponentRegistry,numeric} from './registry';
import {createRegistry,defaultPreset,validatePreset,migrateMaterial,materialProjection,describeCapabilities,diffPresets,importPreset,speciesList,materialId} from './presets';
import {ReceiptRouter,ScoreObserver,visualPhase,type Receipt} from './events';
import {defaultMaterialPreset,projectCreatureMaterial} from '../presentation/creatureMaterials39A';
import {createCreatureAbility} from '../features/creatureAbilitySDK30B';
const receipt=(id='one',tick=1,runId='a',type='ROW_COMPLETED'):Receipt=>({channel:'core',id,tick,runId,type,detail:{row:1}});
describe('Batch B registry and configurations',()=>{
  it('recovers all six source species and five advisory extensions',()=>{
    const c=describeCapabilities();expect(c.species).toHaveLength(6);expect(c.advisoryExtensions).toHaveLength(5);
    expect(c.species.filter(x=>x.enabled).map(x=>x.species)).toEqual(['MOLASSES_GUARDIAN']);
    expect(c.appliesToGameplay).toBe(false);
  });
  it('keeps reserved abilities unavailable',()=>{for(const s of speciesList.filter(x=>x!=='MOLASSES_GUARDIAN'))expect(()=>createCreatureAbility(s,'run')).toThrow();});
  it('registers and filters nine components',()=>{const r=createRegistry();expect(r.list()).toHaveLength(9);expect(r.list('material')).toHaveLength(6);});
  it('isolates catalog mutations',()=>{const r=createRegistry(),d=r.get(materialId('MOLASSES_GUARDIAN'));d.fields.glow.default=1;expect(r.get(d.id).fields.glow.default).not.toBe(1);});
  it('rejects duplicate component',()=>{const r=createRegistry();expect(()=>r.register(r.list()[0])).toThrow();});
  it('rejects invalid default and range',()=>{const r=new ComponentRegistry();expect(()=>r.register({id:'test.invalid',version:1,kind:'material',authority:'presentation',description:'test',fields:{v:numeric('value','description',2)}})).toThrow();});
  it.each(speciesList)('matches the original material projection for %s',s=>{
    const p=defaultPreset(s);expect(materialProjection(p,{x:2,y:3},33)).toEqual(projectCreatureMaterial(s,{x:2,y:3},33));
  });
  it.each(speciesList)('migrates the actual material schema for %s',s=>{
    const old=defaultMaterialPreset(s);old.glow=.9;
    const p=migrateMaterial(s,old);expect(p.material.values.glow).toBe(.9);expect(validatePreset(p)).toEqual(p);
  });
  it('rejects wrong material species',()=>{expect(()=>migrateMaterial('RELAY',defaultMaterialPreset('MOLASSES_GUARDIAN'))).toThrow();});
  it.each([-1,2,NaN,Infinity,'0.5',null])('rejects bad material values %s',v=>{const p=defaultPreset();(p.material.values as any).glow=v;expect(()=>validatePreset(p)).toThrow();});
  it('rejects unknown parameter and mechanics edits',()=>{const p=defaultPreset();expect(()=>validatePreset({...p,slowMultiplier:.1})).toThrow();p.material.values.slowMultiplier=.1;expect(()=>validatePreset(p)).toThrow();});
  it('rejects missing fields',()=>{const p=defaultPreset();delete p.material.values.glow;expect(()=>validatePreset(p)).toThrow();});
  it('rejects wrong version',()=>{expect(()=>validatePreset({...defaultPreset(),schema:'unknown'})).toThrow();});
  it('rejects mismatched components',()=>{const p=defaultPreset();p.material=defaultPreset('RELAY').material;expect(()=>validatePreset(p)).toThrow();});
  it('rejects fractional source ticks',()=>{const p=defaultPreset();p.motion.values.duration=2.5;expect(()=>validatePreset(p)).toThrow();});
  it('round trips and reports exact differences',()=>{const a=defaultPreset(),b=importPreset(JSON.stringify(a));b.material.values.glow=.9;expect(diffPresets(a,b)).toEqual([{path:'material.glow',before:.18,after:.9}]);});
  it('rejects malformed import',()=>{expect(()=>importPreset('bad')).toThrow();expect(()=>importPreset(' '.repeat(100001))).toThrow();});
  it('honors reduced motion and quality',()=>{const p=defaultPreset();p.material.values.reducedMotion=true;p.material.values.particles=1;const f=materialProjection(p,{x:0,y:0},9,'full'),l=materialProjection(p,{x:0,y:0},9,'low');expect(f.deformationX).toBe(0);expect(f.deformationY===0).toBe(true);expect(l.particleBudget).toBeLessThan(f.particleBudget);});
});
describe('Batch B source events and music',()=>{
  it('deduplicates identical source receipt',()=>{const r=new ReceiptRouter();r.begin('a');expect(r.ingest(1,[receipt(),receipt()])).toHaveLength(1);expect(r.ingest(2,[receipt()])).toHaveLength(0);expect(r.diagnostics().duplicates).toBe(2);});
  it('canonicalizes detail order',()=>{const r=new ReceiptRouter();r.begin('a');r.ingest(1,[{...receipt(),detail:{b:2,a:1}}]);expect(r.ingest(2,[{...receipt(),detail:{a:1,b:2}}])).toHaveLength(0);});
  it('rejects conflicting duplicate atomically',()=>{const r=new ReceiptRouter();r.begin('a');expect(()=>r.ingest(1,[receipt(),{...receipt(),detail:{row:2}}])).toThrow();expect(r.report()).toEqual([]);});
  it('rejects future receipt and reverse clock',()=>{const r=new ReceiptRouter();r.begin('a');expect(()=>r.ingest(1,[receipt('x',2)])).toThrow();r.ingest(2,[]);expect(()=>r.ingest(1,[])).toThrow();});
  it('rejects late new receipts',()=>{const r=new ReceiptRouter();r.begin('a');r.ingest(2,[receipt('x',2)]);expect(()=>r.ingest(3,[receipt('y',1)])).toThrow();});
  it('isolates runs and rejects duplicate begin',()=>{const r=new ReceiptRouter();r.begin('a');expect(()=>r.begin('a')).toThrow();r.ingest(1,[receipt()]);r.begin('b');expect(r.ingest(1,[receipt()])).toHaveLength(0);expect(r.diagnostics().foreign).toBe(1);expect(r.ingest(1,[receipt('one',1,'b')])).toHaveLength(1);});
  it('fails closed at capacity',()=>{const r=new ReceiptRouter(1);r.begin('a');r.ingest(1,[receipt()]);expect(()=>r.ingest(2,[receipt('two',2)])).toThrow();expect(r.report()).toHaveLength(1);});
  it('rejects nonfinite details',()=>{const r=new ReceiptRouter();r.begin('a');expect(()=>r.ingest(1,[{...receipt(),detail:{bad:NaN}}])).toThrow();});
  it('returns independent snapshots',()=>{const r=new ReceiptRouter();r.begin('a');const e=r.ingest(1,[receipt()]);(e[0].detail as any).row=9;expect(r.report()[0].detail.row).toBe(1);});
  it('uses source-relative bounded phases',()=>{expect(visualPhase(0,10,20,'linear').progress).toBe(0);expect(visualPhase(20,10,20,'smooth').weight).toBe(.5);expect(visualPhase(40,10,20,'ease-out').done).toBe(true);expect(()=>visualPhase(0,0,0,'linear')).toThrow();});
  it('routes actual source vocabulary into original score director exactly once',()=>{const s=new ScoreObserver();s.begin('a');const frame={runId:'a',tick:1,completedRows:1,paused:false,phase:'outbound'};expect(s.consume(frame,[receipt()],false).map(x=>x.kind)).toEqual(['solved']);expect(s.consume(frame,[receipt()],false)).toEqual([]);expect(s.snapshot().streak).toBe(1);expect(s.commitBar(0)).toBe(1);});
  it('does not invent musical rewards for creature receipts',()=>{const s=new ScoreObserver();s.begin('a');expect(s.consume({runId:'a',tick:1,completedRows:0,paused:false,phase:'outbound'},[{...receipt(),channel:'creature',type:'FIELD_CAST'}],false)).toEqual([]);});
});
