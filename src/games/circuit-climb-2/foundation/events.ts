/** Explicitly run-scoped source observation, deterministic dedupe and event-relative animation.
 * A receipt is supplied by the host. This module cannot authorize any game action.
 */
import {exact,record} from './registry';
import {CircuitScoreDirector13,type ScoreEvent13,type ScoreSource13} from '../music/circuitScoreDirector13';
export type Channel='core'|'feature'|'creature';
export interface Receipt extends ScoreEvent13 {channel:Channel}
const finiteTick=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const token=(x:unknown):x is string=>typeof x==='string'&&x.length>0&&x.length<=180;
function validate(raw:unknown):Receipt{
  exact(raw,['channel','id','runId','tick','type','detail']);
  if(!['core','feature','creature'].includes(String(raw.channel))||!token(raw.id)||!token(raw.runId)||!token(raw.type)||!finiteTick(raw.tick)||!record(raw.detail))throw Error('FND_RECEIPT');
  const entries=Object.entries(raw.detail).sort(([a],[b])=>a<b?-1:a>b?1:0);
  if(entries.length>64||entries.some(([k,v])=>!token(k)||!(['string','boolean'].includes(typeof v)||typeof v==='number'&&Number.isFinite(v))||typeof v==='string'&&v.length>4096))throw Error('FND_RECEIPT_DETAIL');
  return {channel:raw.channel as Channel,id:raw.id,runId:raw.runId,tick:raw.tick,type:raw.type,detail:Object.fromEntries(entries) as ScoreEvent13['detail']};
}
export class ReceiptRouter{
  private runId='';private tick=0;private seen=new Map<string,string>();private history:Receipt[]=[];
  private duplicate=0;private foreign=0;
  constructor(private readonly capacity=50000){if(!Number.isSafeInteger(capacity)||capacity<1)throw Error('FND_CAPACITY');}
  begin(runId:string):void{
    if(!token(runId)||runId===this.runId)throw Error('FND_RUN');
    this.runId=runId;this.tick=0;this.seen.clear();this.history=[];this.duplicate=0;this.foreign=0;
  }
  /** Transactional input; historical duplicates are harmless, new late events reject. */
  ingest(tick:number,input:readonly unknown[]):Receipt[]{
    if(!this.runId||!finiteTick(tick)||tick<this.tick||input.length>this.capacity)throw Error('FND_CLOCK');
    const next=new Map<string,string>();const accepted:Receipt[]=[];let duplicates=0,foreign=0;
    let last=this.history.at(-1)?.tick??0;
    for(const raw of input){
      const e=validate(raw);
      if(e.runId!==this.runId){foreign++;continue;}
      const key=JSON.stringify([e.channel,e.id,e.type]);const fingerprint=JSON.stringify(e);
      const previous=next.get(key)??this.seen.get(key);
      if(previous!==undefined){if(previous!==fingerprint)throw Error('FND_RECEIPT_CONFLICT');duplicates++;continue;}
      if(e.tick>tick||e.tick<last)throw Error('FND_RECEIPT_ORDER');
      if(this.seen.size+next.size>=this.capacity)throw Error('FND_RECEIPT_CAPACITY');
      last=e.tick;next.set(key,fingerprint);accepted.push(e);
    }
    for(const [k,v] of next)this.seen.set(k,v);
    this.history.push(...accepted);this.tick=tick;this.duplicate+=duplicates;this.foreign+=foreign;
    return structuredClone(accepted);
  }
  report():Receipt[]{return structuredClone(this.history);}
  diagnostics(){return {runId:this.runId,tick:this.tick,accepted:this.history.length,duplicates:this.duplicate,foreign:this.foreign};}
}
export function visualPhase(tick:number,start:number,duration:number,easing:'linear'|'smooth'|'ease-out'){
  if(!finiteTick(tick)||!finiteTick(start)||!finiteTick(duration)||duration===0||!['linear','smooth','ease-out'].includes(easing))throw Error('FND_PHASE');
  const t=Math.max(0,Math.min(1,(tick-start)/duration));
  return {progress:t,weight:easing==='smooth'?t*t*(3-2*t):easing==='ease-out'?1-(1-t)**2:t,done:t===1};
}
/** Explicit lab/host adapter. The existing score director owns musical policy.
 * Source frame progression is monotonic; repeated snapshots don't replay cues.
 */
export class ScoreObserver{
  private router=new ReceiptRouter();private director=new CircuitScoreDirector13();
  begin(runId:string){this.router.begin(runId);this.director=new CircuitScoreDirector13();}
  consume(source:ScoreSource13,receipts:readonly unknown[],sensed:boolean){
    if(source.runId!==this.router.diagnostics().runId||!finiteTick(source.completedRows)||typeof source.paused!=='boolean'||typeof source.phase!=='string'||typeof sensed!=='boolean')throw Error('FND_SCORE_SOURCE');
    const accepted=this.router.ingest(source.tick,receipts);
    const clean=(e:Receipt):ScoreEvent13=>({id:e.id,runId:e.runId,tick:e.tick,type:e.type,detail:e.detail});
    this.director.consume({...source},accepted.filter(e=>e.channel==='core').map(clean),accepted.filter(e=>e.channel==='feature').map(clean),sensed);
    return this.director.drain();
  }
  commitBar(bar:number){return this.director.commitBar(bar);}
  snapshot(){return this.director.snapshot();}
  diagnostics(){return this.router.diagnostics();}
}
