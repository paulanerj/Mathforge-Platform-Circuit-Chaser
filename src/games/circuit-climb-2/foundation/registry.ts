/** Batch B: host-neutral presentation component registry. Never executes game commands. */
export type Value = number | boolean | string;
export type Values = Record<string, Value>;
export type Field =
  | {kind:'number'; label:string; description:string; min:number; max:number; step:number; default:number}
  | {kind:'boolean'; label:string; description:string; default:boolean}
  | {kind:'choice'; label:string; description:string; options:readonly string[]; default:string};
export type ComponentKind = 'material'|'motion'|'music'|'sound';
export interface Component {
  id:string; version:1; kind:ComponentKind; description:string;
  authority:'presentation'; fields:Record<string,Field>;
}
export interface Selection {id:string; version:1; values:Values}
export const record=(x:unknown): x is Record<string,unknown> =>
  typeof x==='object' && x!==null && !Array.isArray(x) &&
  (Object.getPrototypeOf(x)===Object.prototype || Object.getPrototypeOf(x)===null);
export function exact(x:unknown, keys:readonly string[]): asserts x is Record<string,unknown> {
  if(!record(x)||JSON.stringify(Object.keys(x).sort())!==JSON.stringify([...keys].sort()))
    throw Error('FND_SCHEMA_KEYS');
}
const idPattern=/^[a-z][a-z0-9.-]{1,79}$/;
const fieldPattern=/^[a-z][A-Za-z0-9]{0,39}$/;
const unsafe=new Set(['constructor','prototype','__proto__']);
export function checkValue(f:Field,v:unknown):Value {
  if(f.kind==='number'){
    if(typeof v!=='number'||!Number.isFinite(v)||v<f.min||v>f.max)throw Error('FND_NUMBER_RANGE');
    return v;
  }
  if(f.kind==='boolean'&&typeof v==='boolean')return v;
  if(f.kind==='choice'&&typeof v==='string'&&f.options.includes(v))return v;
  throw Error('FND_VALUE_TYPE');
}
export class ComponentRegistry {
  private catalog=new Map<string,Component>();
  register(d:Component):void {
    if(!d||!idPattern.test(d.id)||this.catalog.has(d.id)||d.version!==1||
      d.authority!=='presentation'||!['material','motion','music','sound'].includes(d.kind)||
      typeof d.description!=='string'||!d.description.trim()||!record(d.fields))
      throw Error('FND_COMPONENT_DEFINITION');
    for(const [key,f] of Object.entries(d.fields)){
      if(!fieldPattern.test(key)||unsafe.has(key)||!f.label||!f.description)throw Error('FND_FIELD');
      if(f.kind==='number'&&(![f.min,f.max,f.step].every(Number.isFinite)||f.max<f.min||f.step<=0))throw Error('FND_FIELD_RANGE');
      if(f.kind==='choice'&&(!Array.isArray(f.options)||f.options.some(x=>typeof x!=='string')||new Set(f.options).size!==f.options.length))throw Error('FND_FIELD_OPTIONS');
      checkValue(f,f.default);
    }
    this.catalog.set(d.id,structuredClone(d));
  }
  get(id:string):Component {
    const d=this.catalog.get(id);if(!d)throw Error('FND_COMPONENT_UNKNOWN');
    return structuredClone(d);
  }
  list(kind?:ComponentKind):Component[]{
    return [...this.catalog.values()].filter(d=>!kind||d.kind===kind)
      .sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map(d=>structuredClone(d));
  }
  defaults(id:string):Selection {
    const d=this.get(id);
    return {id,version:1,values:Object.fromEntries(Object.entries(d.fields).map(([k,f])=>[k,f.default]))};
  }
  validate(raw:unknown,kind?:ComponentKind):Selection {
    exact(raw,['id','version','values']);
    if(typeof raw.id!=='string'||raw.version!==1)throw Error('FND_COMPONENT_VERSION');
    const d=this.get(raw.id);
    if(kind&&kind!==d.kind)throw Error('FND_COMPONENT_KIND');
    const values=raw.values;exact(values,Object.keys(d.fields));
    return {id:d.id,version:1,values:Object.fromEntries(Object.entries(d.fields).map(([k,f])=>[k,checkValue(f,values[k])]))};
  }
}
export const numeric=(label:string,description:string,def:number,min=0,max=1,step=.01):Field=>
  ({kind:'number',label,description,default:def,min,max,step});
export const toggle=(label:string,description:string,def:boolean):Field=>
  ({kind:'boolean',label,description,default:def});
