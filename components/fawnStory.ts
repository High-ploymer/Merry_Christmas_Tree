import { MathUtils } from 'three';

const ease=MathUtils.smoothstep;
function between(t:number,a:number,b:number,c:number,d:number) {
  return ease(t,a,b)*(1-ease(t,c,d));
}

// The first study break ends with a look at the treetop. Later breaks are
// shorter and staggered, leaving time for the usual roaming and encounters.
export class FawnStory {
  time=0;
  active=false;
  private first=true;
  private remaining=5.2;
  private length=0;
  private stagger=0;
  private hurry=false;

  finish(){
    this.first=false;
    this.active=this.hurry=false;
    this.remaining=18+Math.random()*16;
    this.time=0;
  }

  requestMeeting(){
    if(!this.active)return;
    this.hurry=true;
    // Once the book has left the table, let both deer finish approaching.
    if(!this.first || this.time<5.32){
      // Ease back to the roaming positions before the normal approach.
      this.first=false;
      this.length=this.time+Math.min(1.2,this.time);
    }
  }

  advance(dt:number,reduced:boolean,clear:boolean,busy:boolean) {
    if(reduced){
      if(this.active)this.finish();
      return;
    }
    // Always complete the landing, even if another interaction starts mid-leap.
    const inAir=this.bounce>0 && this.bounce<1;
    if(!inAir && (!clear || (busy&&!this.hurry)))return;
    if(!this.active){
      this.remaining-=dt;
      if(this.remaining>0)return;
      this.active=true;
      this.length=10+Math.random()*6;
      this.stagger=.6+Math.random()*1.6;
    }
    if(this.hurry && this.first && this.time>=11.85 && this.time<16.6)this.time=16.6;
    this.time+=dt*(this.hurry&&this.first?1.45:1);
    if(!this.first && this.time>=this.length)this.finish();
  }

  get opening(){return this.active && this.first;}
  get handoff(){return this.opening && this.time>=18.25;}
  get share(){return this.opening?between(this.time,10.88,11.82,16.66,17.66):0;}
  get carry(){return this.opening?between(this.time,5.32,6.05,10.96,11.68):0;}
  get posture(){
    if(!this.active)return 0;
    return this.first?ease(this.time,0,1.35):between(this.time,0,1.35,this.length-1.2,this.length);
  }
  approach(left:boolean){
    return this.opening?ease(this.time,left?8.93:6.23,left?11.78:10.96):0;
  }
  desk(left:boolean){
    if(!this.active)return 0;
    if(!this.first){
      const delay=left||this.hurry?0:this.stagger;
      return between(this.time,.78+delay,1.58+delay,this.length-1.25,this.length-.36);
    }
    return between(this.time,.78,1.58,left?8.06:5.30,left?8.7:6.02);
  }
  studying(left:boolean){
    if(!this.opening)return this.desk(left);
    const t=this.time;
    const solo=left?between(t,1,1.92,6.38,7.2):between(t,1.2,2.12,5.56,6.26);
    const read=left?between(t,11.61,12.51,15.23,16.1):between(t,10.56,11.24,14.52,15.41);
    const reach=left?0:between(t,4.82,5.34,5.47,5.93);
    return Math.max(solo,read,this.share*.24)+reach*.48;
  }
  get close(){return this.opening?ease(this.time,7.28,8.04):0;}
  get deskClearance(){return this.opening?1-ease(this.time,17.28,18.24):1;}
  get bounce(){return this.opening?MathUtils.clamp((this.time-8.29)/1.12,0,1):0;}
  get nod(){return this.opening?between(this.time,15.18,15.61,15.76,16.3):0;}
}
