import { MathUtils } from 'three';
import type { Expression } from './fawnRig';
import type { SceneEvents, SkyCue } from './NightSky';

const {damp, smoothstep, lerp} = MathUtils;
const between = (a:number,b:number)=>lerp(a,b,Math.random());

type Idle = 'sniff' | 'doze' | 'shake' | 'snow' | 'watch' | 'hop' | 'listen';
const curious: Idle[] = ['sniff','sniff','snow','snow','hop','hop','watch','shake','listen'];
const shy: Idle[] = ['sniff','doze','doze','doze','watch','watch','shake','listen','snow'];
const durations: Record<Idle, [number,number]> = {
  sniff:[2.6,4.3],doze:[4.8,8.2],shake:[1.1,1.6],snow:[4.4,4.4],
  watch:[2.2,3.7],hop:[1.12,1.12],listen:[1.6,3.3],
};

export class FawnLife {
  along: number;
  facing = 1;
  meet = 0;
  retreat = 0;
  inward = 0;
  attention = 0;
  focus = 0;
  follow = 0;
  petting = false;
  greet = 0;
  hop = 0;
  glance = 0;
  walking = true;
  expression: Expression = {sniff:0,doze:0,shake:0,jump:0,pet:0,sky:0,snow:0,nuzzle:0,lean:0,rub:0};
  private start: number;
  private end: number;
  private duration: number;
  private elapsed = 0;
  private first = true;
  private firstSnow = true;
  private action: Idle = 'listen';
  private last: Idle = 'listen';
  private pause = 0;

  constructor(readonly left:boolean) {
    this.along=this.start=left?1.63:1.86;
    this.end=left?.37:.58;
    this.duration=left?2.4:3.15;
  }

  private wander() {
    this.walking=true;
    this.start=this.along;
    // Pick a point in the opposite part of this deer's own clearing.
    this.end=this.along>.54?between(.03,.33):between(.7,.98);
    this.elapsed=0;
    this.duration=(this.left?between(2.35,4.3):between(3.6,5.8))*Math.max(.56,Math.abs(this.start-this.end));
  }

  private rest(other:FawnLife, reduced:boolean) {
    const choices=this.left?curious:shy;
    const busy=other.busy || other.interacting;
    const valid=choices.filter(a=>a!==this.last && (!(busy||reduced) || (a!=='hop'&&a!=='snow'&&a!=='shake')));
    let idle=valid[Math.floor(Math.random()*valid.length)];
    if(this.first)idle=this.left?'watch':'listen';
    else if(this.left && this.firstSnow && !busy && !reduced){
      idle='snow';
      this.firstSnow=false;
    }
    this.first=false;
    this.action=this.last=idle;
    this.walking=false;
    this.elapsed=0;
    this.duration=between(...durations[idle]);
    if(idle==='hop')this.hop=1.12;
  }

  get busy() {
    return this.hop>0 || this.expression.snow>0 || this.expression.shake>.05;
  }
  get interacting() {
    return this.greet>0 || this.petting || this.hop>0;
  }

  notice(hop=false) {
    this.greet=hop?2.45:3.6;
    if(hop && this.hop<=0)this.hop=1.12;
    // Do not wake from a nap just to resume the same nap a moment later.
    if(!this.walking) { this.action='listen'; this.elapsed=0; this.duration=.45; }
  }

  beginMeeting() {
    this.greet=0;
    this.petting=false;
    this.walking=false;
    this.action='listen';
    this.elapsed=0;
    this.duration=.85;
  }

  update(dt:number,other:FawnLife,events:SceneEvents,meeting:number,sky:number,x:number,lookIn:boolean) {
    const e=this.expression;
    const social=meeting>0;
    const calm=events.quiet || events.gift || social;
    this.greet=Math.max(0,this.greet-dt);
    this.hop=Math.max(0,this.hop-dt);
    this.glance=Math.max(0,this.glance-dt);
    const interested=(this.greet>0||this.petting)&&!calm;
    const tracking=sky>0 && !interested && !calm && !this.busy;
    this.attention=damp(this.attention,interested?1:0,interested?8:4,dt);
    this.pause=damp(this.pause,calm||interested||tracking||this.glance>0?1:0,8,dt);
    const lookingAtFriend=this.glance>0 && !interested;
    const normal=!calm && !interested && !tracking && !lookingAtFriend;
    const advance=this.busy&&!interested&&!social ? dt : dt*(1-this.pause);
    if(!social){
      this.elapsed+=advance;
      if(this.walking){
        const pivot=this.first?0:.93;
        const progress=smoothstep(this.elapsed,pivot,pivot+this.duration);
        this.along=lerp(this.start,this.end,progress);
        if(progress===1)this.rest(other,events.reduced);
      }else if(this.elapsed>=this.duration && normal){
        if(Math.random()<(this.left?.76:.65))this.wander();
        else this.rest(other,events.reduced);
      }
    }

    const idle=normal && !this.walking?this.action:null;
    const snow=!this.walking && this.action==='snow'?this.elapsed/4.4:0;
    if(e.snow<.77 && snow>=.77)other.glance=1.8;
    e.snow=snow<1?snow:0;
    e.jump=this.hop>0?1-this.hop/1.12:0;
    e.sniff=damp(e.sniff,idle==='sniff'?1:0,4.3,dt);
    e.doze=damp(e.doze,idle==='doze'?1:0,idle==='doze'?2.3:6,dt);
    e.shake=damp(e.shake,idle==='shake'?1:0,8,dt);
    e.pet=damp(e.pet,this.petting && interested?1:0,6,dt);
    e.sky=damp(e.sky,tracking?sky:idle==='watch'?.6:0,tracking?(this.left?7:3.8):3,dt);
    this.follow=damp(this.follow,tracking?x:0,5,dt);
    this.focus=damp(this.focus,lookingAtFriend||lookIn||idle==='watch'?1:0,4,dt);

    // The red scarf leads, the shy one hesitates before stepping forward.
    const approach=smoothstep(meeting,this.left?.6:1.42,5);
    const leave=smoothstep(meeting,10.14,this.left?14.12:13.67);
    this.meet=approach*(1-leave);
    this.retreat=this.left?0:smoothstep(meeting,.3,.94)*(1-smoothstep(meeting,1.1,2.1));
    // After touching noses, take one more step. The red scarf tucks in first,
    // the green one answers with a slower cheek rub, then they ease apart.
    e.nuzzle=smoothstep(meeting,4.43,5.09)*(1-smoothstep(meeting,9.10,9.65));
    e.lean=smoothstep(meeting,5.18,6.40)*(1-smoothstep(meeting,8.31,9.09));
    const stroke=meeting-(this.left?6.18:6.52);
    e.rub=e.lean*(smoothstep(stroke,0,.45)-1.7*smoothstep(stroke,.45,1.08)+.7*smoothstep(stroke,1.08,1.76));
    const towards=this.start>this.end?1:-1;
    const direction=social ? (meeting<9.45?1:-1) :
      lookIn || lookingAtFriend || idle==='watch' ? 1 : towards;
    this.facing=damp(this.facing,direction,social?3.5:3,dt);
    this.inward=smoothstep(meeting,1,4.2)*(1-smoothstep(meeting,9.23,10.10));
  }
}

export class FawnPair {
  red=new FawnLife(true);
  green=new FawnLife(false);
  meeting=0;
  private wait=between(45,80);
  private flash=0;
  private wish=0;
  private show=0;
  private wasFlying=false;
  private burst=0;
  private lastTap:{deer:FawnLife;when:number;x:number;y:number}|null=null;

  tap(deer:FawnLife,now:number,x:number,y:number,reduced:boolean) {
    if(this.meeting>0)return false;
    const prev=this.lastTap;
    const twice=prev && prev.deer===deer && now-prev.when<415 && Math.hypot(x-prev.x,y-prev.y)<48;
    const both=prev && prev.deer!==deer && now-prev.when<2050;
    this.lastTap=twice?null:{deer,when:now,x,y};
    deer.notice(!!twice && !reduced);
    const other=deer===this.red?this.green:this.red;
    if(twice && this.wait<1)this.wait=between(45,80);
    if(both&&!reduced)this.wait=.85;
    else if(!other.busy)other.glance=1.5;
    return !!twice;
  }

  update(dt:number,active:boolean,events:SceneEvents,cue:SkyCue) {
    if(this.wasFlying&&!events.flying)this.wish=3.7;
    this.wasFlying=events.flying;
    if(events.burst!==this.burst){this.burst=events.burst;this.flash=3.8;}
    this.show=events.fireworks?this.show+dt:0;
    if(!active){
      this.lastTap=null;
      this.red.greet=this.green.greet=0;
      return;
    }
    const calm=events.quiet||events.gift;
    this.flash=Math.max(0,this.flash-dt);
    this.wish=Math.max(0,this.wish-dt);
    const lightShow=this.show>0 && this.show%8<2.75;
    const sky=this.flash>0||this.wish>0||lightShow?1:cue.light;
    if(!calm && !events.reduced && this.meeting===0 && sky===0) {
      this.wait-=dt;
      if(this.wait<=0 && !this.red.busy && !this.green.busy && !this.red.petting && !this.green.petting){
        this.meeting=dt;
        this.red.beginMeeting();
        this.green.beginMeeting();
        this.lastTap=null;
      }
    }
    if(this.meeting>0){
      this.meeting+=dt;
      if(this.meeting>=14.22){this.meeting=0; this.wait=between(45,90);}
    }
    const lookIn=events.gift || this.wish>0;
    const x=cue.light>0?cue.x:0;
    this.red.update(dt,this.green,events,this.meeting,sky,x,lookIn);
    this.green.update(dt,this.red,events,this.meeting,sky,x,lookIn);
  }
}
