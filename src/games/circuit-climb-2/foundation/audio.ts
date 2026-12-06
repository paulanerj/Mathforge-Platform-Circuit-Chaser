/** Lab audio graph: reuses original reference stem synthesis and playback.
 * Caller owns the AudioContext. No context, timer or autoplay is created here.
 */
import {SpeedGridReferenceBridge24,type SpeedGridRole24,type SpeedGridCue24} from '../music/SpeedGridReferenceBridge24';
import {validatePreset} from './presets';
export class LabAudio {
  private master:GainNode;private music:GainNode;private effects:GainNode;
  private bridge:SpeedGridReferenceBridge24;private closed=false;
  constructor(private readonly ctx:AudioContext,destination:AudioNode){
    this.master=ctx.createGain();this.music=ctx.createGain();this.effects=ctx.createGain();
    this.master.gain.value=0;this.music.gain.value=0;this.effects.gain.value=0;
    this.music.connect(this.master);this.effects.connect(this.master);this.master.connect(destination);
    this.bridge=new SpeedGridReferenceBridge24(ctx,this.music);
  }
  /** Effects bus is a future connection point; original bridge cues use music bus. */
  apply(raw:unknown,stage:number,pressure:boolean,active:boolean,lowSensory:boolean){
    if(this.closed)throw Error('FND_AUDIO_CLOSED');
    if(!Number.isInteger(stage)||stage<1||stage>7||typeof pressure!=='boolean'||typeof active!=='boolean'||typeof lowSensory!=='boolean')throw Error('FND_AUDIO_STAGE');
    const p=validatePreset(raw),v=p.sound.values;
    const enabled=active&&v.enabled===true&&this.ctx.state==='running';
    const now=this.ctx.currentTime;
    for(const [node,gain] of [[this.master,enabled?Number(v.master):0],[this.music,Number(v.music)],[this.effects,Number(v.effects)]] as const)
      node.gain.setTargetAtTime(gain,now,.06);
    if(enabled)this.bridge.start();
    this.bridge.update(stage,pressure,enabled,lowSensory,p.music.values as Record<SpeedGridRole24,number>);
    return this.snapshot();
  }
  cue(kind:SpeedGridCue24){if(!this.closed)this.bridge.cue(kind);}
  snapshot(){return {...this.bridge.snapshot(),contextState:this.ctx.state,closed:this.closed,effectsConnectedToSource:false};}
  dispose(){if(this.closed)return;this.closed=true;this.bridge.dispose();
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);this.master.gain.value=0;
    this.music.disconnect();this.effects.disconnect();this.master.disconnect();}
}
