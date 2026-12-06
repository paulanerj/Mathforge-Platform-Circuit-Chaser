/** Batch B adapters reuse existing source contracts rather than redefining abilities or musical material. */
import {ComponentRegistry,numeric,toggle,exact,record,type Field,type Selection} from './registry';
import {CREATURE_MANIFESTS,type CreatureSpecies} from '../features/creatureAbilitySDK30B';
import {proposedExtensionCatalog} from '../architecture/extensionRegistry';
import {CREATURE_MATERIAL_FAMILIES,defaultMaterialPreset,validateMaterialPreset,projectCreatureMaterial,type CreatureMaterialPreset,type MaterialSpecies} from '../presentation/creatureMaterials39A';
import {STEM_NAMES} from '../music/SpeedGridMusicReference24';
export const speciesList=Object.keys(CREATURE_MANIFESTS).sort() as CreatureSpecies[];
export const materialId=(species:CreatureSpecies)=>'material.'+species.toLowerCase().replaceAll('_','-');
export const musicId='music.speedgrid-reference';
export const motionId='motion.source-tick';
export const soundId='sound.bus-profile';
export const roleDefaults={pulse:.23,foundation:.32,rhythm:.13,energy:.13,tension:.12};
export function createRegistry():ComponentRegistry{
  const r=new ComponentRegistry();
  for(const species of speciesList){
    const p=defaultMaterialPreset(species as MaterialSpecies);
    const fields:Record<string,Field>={};
    const descriptions={energy:'Edge energy projection',motion:'Source-tick deformation strength',glow:'Projected emission intensity',opacity:'Body visibility',outline:'Outline style value; retained by source preset, not consumed by the projection',particles:'Projected secondary particle budget'};
    for(const key of ['energy','motion','glow','opacity','outline','particles'] as const)
      fields[key]=numeric(key,descriptions[key],p[key]);
    fields.reducedMotion=toggle('Reduced motion','Suppress projected deformation',p.reducedMotion);
    r.register({id:materialId(species),version:1,kind:'material',authority:'presentation',
      description:CREATURE_MATERIAL_FAMILIES[species as MaterialSpecies].family,fields});
  }
  r.register({id:motionId,version:1,kind:'motion',authority:'presentation',description:'Source-relative visual phase timing; no movement authority',
    fields:{duration:numeric('Duration','Length of visual phase in source ticks',32,1,600,1),
      easing:{kind:'choice',label:'Easing',description:'Visual interpolation only',options:['linear','smooth','ease-out'],default:'smooth'}}});
  r.register({id:musicId,version:1,kind:'music',authority:'presentation',description:'Original five-stem reference levels',
    fields:Object.fromEntries(STEM_NAMES.map(role=>[role,numeric(role,'Reference stem level',roleDefaults[role])]))});
  r.register({id:soundId,version:1,kind:'sound',authority:'presentation',description:'Laboratory audio bus settings; not yet bound to gameplay',
    fields:{master:numeric('Master','Master gain',.35),music:numeric('Music','Music bus gain',.5),
      effects:numeric('Effects','Effects bus gain',.4),enabled:toggle('Enabled','Allow lab audio after gesture',true)}});
  return r;
}
export interface Preset {
  schema:'cc2-presentation-preset/v2'; species:CreatureSpecies;
  material:Selection; motion:Selection; music:Selection; sound:Selection;
}
export function defaultPreset(species:CreatureSpecies='MOLASSES_GUARDIAN',r=createRegistry()):Preset{
  if(!speciesList.includes(species))throw Error('FND_SPECIES');
  return {schema:'cc2-presentation-preset/v2',species,material:r.defaults(materialId(species)),
    motion:r.defaults(motionId),music:r.defaults(musicId),sound:r.defaults(soundId)};
}
export function validatePreset(raw:unknown,r=createRegistry()):Preset{
  exact(raw,['schema','species','material','motion','music','sound']);
  if(raw.schema!=='cc2-presentation-preset/v2'||typeof raw.species!=='string'||!speciesList.includes(raw.species as CreatureSpecies))throw Error('FND_PRESET_SCHEMA');
  const species=raw.species as CreatureSpecies;
  const material=r.validate(raw.material,'material'),motion=r.validate(raw.motion,'motion'),
    music=r.validate(raw.music,'music'),sound=r.validate(raw.sound,'sound');
  if(material.id!==materialId(species)||motion.id!==motionId||music.id!==musicId||sound.id!==soundId)throw Error('FND_PRESET_COMPATIBILITY');
  if(!Number.isInteger(motion.values.duration))throw Error('FND_DURATION_INTEGER');
  return {schema:'cc2-presentation-preset/v2',species,material,motion,music,sound};
}
/** Explicit migration from the existing material preset, not arbitrary old Studio JSON. */
export function migrateMaterial(species:CreatureSpecies,raw:CreatureMaterialPreset,r=createRegistry()):Preset{
  const legacy=validateMaterialPreset(raw);
  const p=defaultPreset(species,r);
  if(legacy.family!==CREATURE_MATERIAL_FAMILIES[species as MaterialSpecies].family)throw Error('FND_MATERIAL_FAMILY');
  const {schema,family,...values}=legacy;
  p.material.values=values;
  return validatePreset(p,r);
}
export function materialProjection(raw:unknown,position:{x:number;y:number},tick:number,quality:'full'|'balanced'|'low'='full'){
  const p=validatePreset(raw);
  if(!['full','balanced','low'].includes(quality))throw Error('FND_QUALITY');
  const species=p.species as MaterialSpecies;
  const legacy={...defaultMaterialPreset(species),...p.material.values} as CreatureMaterialPreset;
  return projectCreatureMaterial(species,position,tick,legacy,quality);
}
export function describeCapabilities(){
  return {species:speciesList.map(id=>({...CREATURE_MANIFESTS[id]})),
    advisoryExtensions:proposedExtensionCatalog().definitions(),
    appliesToGameplay:false as const};
}
export function diffPresets(a:unknown,b:unknown){
  const x=validatePreset(a),y=validatePreset(b);
  const flatten=(p:Preset)=>Object.fromEntries([['species',p.species],...(['material','motion','music','sound'] as const).flatMap(k=>[[k+'.id',p[k].id],...Object.entries(p[k].values).map(([key,v])=>[k+'.'+key,v])])]);
  const u=flatten(x),v=flatten(y);
  return [...new Set([...Object.keys(u),...Object.keys(v)])].sort().filter(k=>u[k]!==v[k]).map(path=>({path,before:u[path],after:v[path]}));
}
export function importPreset(json:string):Preset{
  if(json.length>100000)throw Error('FND_IMPORT_SIZE');
  const x:unknown=JSON.parse(json);
  if(!record(x))throw Error('FND_IMPORT');
  return validatePreset(x);
}
