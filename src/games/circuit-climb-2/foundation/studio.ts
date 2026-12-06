/** Isolated designer lab. Uses actual CC2 headless material projection and reference music.
 * Canvas is an experimental view, NOT the Heritage game renderer.
 */
import {createRegistry,defaultPreset,validatePreset,materialProjection,describeCapabilities,diffPresets,speciesList,type Preset} from './presets';
import {visualPhase} from './events';
import {LabAudio} from './audio';
import type {CreatureSpecies} from '../features/creatureAbilitySDK30B';
import type {Value} from './registry';
const registry=createRegistry(),$=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
let p=defaultPreset(),a=structuredClone(p),tick=0,playing=false,last=0,carry=0;
let notes:{path:string;value:Value;tick:number;preset:Preset;comment:string}[]=[];
let ctx:AudioContext|null=null,audio:LabAudio|null=null,enabled=false,busy=false;
const groups=['material','motion','music','sound'] as const;
const status=(s:string)=>{$('status').textContent=s;};
const canvas=$<HTMLCanvasElement>('stage'),g=canvas.getContext('2d')!;
function drawOne(x:number,w:number,preset:Preset,label:string){
  const y=115,q=materialProjection(preset,{x:x+w/2,y},tick);
  const phase=visualPhase(tick%120,0,Number(preset.motion.values.duration),preset.motion.values.easing as 'linear'|'smooth'|'ease-out');
  g.save();g.beginPath();g.rect(x,0,w,canvas.height);g.clip();
  g.fillStyle='#152229';g.fillRect(x,0,w,canvas.height);
  g.fillStyle='#80959e';g.fillRect(x+12,177,w-24,5);g.fillStyle='#d1ded9';g.font='13px system-ui';g.fillText(label,x+12,20);
  g.translate(q.center.x,q.center.y);g.scale(q.scale,q.scale);
  const r=36+phase.weight*6,dx=q.deformationX,dy=q.deformationY;
  const fill=g.createRadialGradient(-12,-14,2,0,0,r+15);fill.addColorStop(0,'#eff8d7');fill.addColorStop(.32,q.color);fill.addColorStop(1,'#233b35');
  g.globalAlpha=q.alpha;g.fillStyle=fill;g.strokeStyle=q.color;
  g.lineWidth=.5+Number(preset.material.values.outline)*3;g.shadowColor=q.color;g.shadowBlur=q.glow*25;
  g.beginPath();
  if(q.silhouette==='drop'){g.moveTo(0,-r-dy);g.bezierCurveTo(r+dx,-18,r+dx,r,0,r);g.bezierCurveTo(-r-dx,r,-r-dx,-18,0,-r-dy);}
  else if(q.silhouette==='shard'||q.silhouette==='crystal'||q.silhouette==='spark'){
    const n=q.silhouette==='spark'?10:6;for(let i=0;i<n;i++){const z=i/n*Math.PI*2-Math.PI/2,rad=q.silhouette==='spark'&&i%2?r*.55:r;const xx=Math.cos(z)*(rad+dx),yy=Math.sin(z)*(rad+dy);if(i===0)g.moveTo(xx,yy);else g.lineTo(xx,yy);}g.closePath();
  }else{g.ellipse(0,0,r+dx,r*.6+dy,Math.sin(tick*.025)*.25,0,Math.PI*2);}
  g.fill();g.stroke();g.shadowBlur=0;
  if(q.silhouette==='weave'||q.silhouette==='tether'){
    for(let i=0;i<4;i++){g.beginPath();g.moveTo(-r,-15+i*10);g.bezierCurveTo(-10,40,10,-40,r,-15+i*10);g.stroke();}
  }
  g.globalAlpha=q.alpha*.5;g.fillStyle='#fff';g.beginPath();g.ellipse(-12,-13,12,5,-.4,0,Math.PI*2);g.fill();
  g.strokeStyle='#e5f8b9';g.globalAlpha=q.edgeEnergy;g.beginPath();g.arc(0,0,r*.8,tick*.035,tick*.035+1.2);g.stroke();
  for(let i=0;i<q.particleBudget;i++){const t=i*2.399+tick*.015;g.fillStyle=q.color;g.globalAlpha=.6;g.beginPath();g.arc(Math.cos(t)*(r+12+i%3*6),Math.sin(t)*(r+12+i%3*6),1.6,0,Math.PI*2);g.fill();}
  g.restore();
}
function draw(){
  drawOne(0,canvas.width/2,a,'A · reference');drawOne(canvas.width/2,canvas.width/2,p,'B · working');
  $('clock').textContent='Tick '+tick+' · '+(playing?'playing':'paused');
  $('diff').textContent=JSON.stringify(diffPresets(a,p),null,2);
}
function frame(now:number){
  if(playing){carry+=Math.min(now-last,100)*.06;const n=Math.floor(carry);carry-=n;tick+=n;draw();}
  last=now;requestAnimationFrame(frame);
}
function applyAudio(){
  if(!audio||!enabled)return;
  const s=audio.apply(p,Number($<HTMLInputElement>('musicstage').value),$<HTMLInputElement>('pressure').checked,true,false);
  $('audioState').textContent=JSON.stringify(s,null,2);
}
function setValue(group:typeof groups[number],key:string,value:Value){
  const next=structuredClone(p);next[group].values[key]=value;p=validatePreset(next,registry);draw();applyAudio();
}
function inspector(){
  const root=$('inspector');root.replaceChildren();
  for(const group of groups){
    const d=registry.get(p[group].id),section=document.createElement('details');section.open=group==='material';
    const summary=document.createElement('summary');summary.textContent=group+' · '+d.description;section.append(summary);
    for(const [key,f] of Object.entries(d.fields)){
      const row=document.createElement('div');row.className='control';
      const label=document.createElement('label');label.textContent=f.label;row.append(label);
      const input=f.kind==='choice'?document.createElement('select'):document.createElement('input');
      if(f.kind==='choice'){for(const opt of f.options){const o=document.createElement('option');o.value=o.textContent=opt;(input as HTMLSelectElement).append(o);}}
      else if(f.kind==='number'){const el=input as HTMLInputElement;el.type='range';el.min=String(f.min);el.max=String(f.max);el.step=String(f.step);}
      else{(input as HTMLInputElement).type='checkbox';(input as HTMLInputElement).checked=Boolean(p[group].values[key]);}
      input.value=String(p[group].values[key]);input.id=group+'-'+key;label.htmlFor=input.id;
      const output=document.createElement('output');output.textContent=String(p[group].values[key]);row.append(input,output);
      input.addEventListener('input',()=>{const v=f.kind==='number'?Number(input.value):f.kind==='boolean'?(input as HTMLInputElement).checked:input.value;setValue(group,key,v);output.textContent=String(v);});
      const desc=document.createElement('small');desc.textContent=f.description;row.append(desc);
      const btn=document.createElement('button');btn.textContent='Comment';btn.onclick=()=>{
        const frozen=structuredClone(p),at=tick,value=frozen[group].values[key];
        const text=document.createElement('textarea');text.placeholder='Comment on '+key+' = '+String(value);
        const save=document.createElement('button');save.textContent='Save contextual note';
        save.onclick=()=>{if(!text.value.trim())return;notes.push({path:group+'.'+key,value,tick:at,preset:frozen,comment:text.value.trim()});text.remove();save.remove();status(notes.length+' note(s) captured');};row.append(text,save);text.focus();
      };row.append(btn);section.append(row);
    }root.append(section);
  }
}
const species=$<HTMLSelectElement>('species');
for(const s of speciesList){const o=document.createElement('option');o.value=s;o.textContent=s.replaceAll('_',' ');species.append(o);}species.value=p.species;
species.onchange=()=>{p=defaultPreset(species.value as CreatureSpecies);inspector();draw();applyAudio();};
$('play').onclick=()=>{playing=!playing;draw();};$('reset').onclick=()=>{tick=0;carry=0;draw();};
$('capture').onclick=()=>{a=structuredClone(p);draw();status('A captured');};
$('restore').onclick=()=>{p=structuredClone(a);species.value=p.species;inspector();draw();applyAudio();};
$('export').onclick=()=>{const blob=new Blob([JSON.stringify({schema:'cc2-lab-export/v1',a,b:p,tick,notes},null,2)],{type:'application/json'});const link=document.createElement('a');const url=URL.createObjectURL(blob);link.href=url;link.download='cc2-lab-review.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$<HTMLInputElement>('import').onchange=async e=>{
  try{const file=(e.target as HTMLInputElement).files?.[0];if(!file)return;if(file.size>2000000)throw Error('File too large');
    const raw=JSON.parse(await file.text());const next=validatePreset(raw.schema==='cc2-lab-export/v1'?raw.b:raw);p=next;species.value=p.species;inspector();draw();applyAudio();status('Working preset imported; previous notes retained.');
  }catch(err){status('Import rejected: '+String(err));}
};
$('audioToggle').onclick=async()=>{
  if(busy)return;busy=true;
  try{if(enabled){enabled=false;audio?.apply(p,1,false,false,false);await ctx?.suspend();$('audioToggle').textContent='Start audio';return;}
    if(!ctx){ctx=new AudioContext();audio=new LabAudio(ctx,ctx.destination);}await ctx.resume();if(ctx.state!=='running')throw Error('Audio not running');
    enabled=true;applyAudio();$('audioToggle').textContent='Pause audio';
  }catch(err){enabled=false;status('Audio unavailable: '+String(err));}finally{busy=false;}
};
$('musicstage').oninput=applyAudio;$('pressure').onchange=applyAudio;
document.addEventListener('visibilitychange',()=>{if(document.hidden){playing=false;enabled=false;audio?.apply(p,1,false,false,false);void ctx?.suspend();$('audioToggle').textContent='Start audio';draw();}});
window.addEventListener('pagehide',()=>{playing=false;enabled=false;audio?.dispose();void ctx?.close();audio=null;ctx=null;},{once:true});
$('capabilities').textContent=JSON.stringify(describeCapabilities(),null,2);
inspector();draw();requestAnimationFrame(frame);
