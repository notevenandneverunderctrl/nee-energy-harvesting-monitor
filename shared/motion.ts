export type MotionEvent={type:'start'|'end';t_ms:number;position_mm:number;direction:'extension'|'retraction';displacement_mm:number};
/** Position-only reference detector. No assumptions about the physical distance sensor. */
export class PositionDetector {
 private anchor:number|null=null;private last:number|null=null;private extreme=0;private start=0;private direction=0;private lastMotion=0;private startedAt=0;
 constructor(public startThreshold=.6,public hysteresis=.35,public stopMS=80,public timeoutMS=2000){}
 update(position:number,tMS:number):MotionEvent[]{if(!Number.isFinite(position))return [];if(this.anchor===null){this.anchor=this.last=position;return [];}const events:MotionEvent[]=[];
 if(!this.direction){if(Math.abs(position-this.anchor)>=this.startThreshold){this.start=this.anchor;this.direction=Math.sign(position-this.anchor);this.extreme=position;this.lastMotion=tMS;this.startedAt=tMS;events.push(this.event('start',tMS,position));}}
 else{const advance=(position-this.extreme)*this.direction;if(advance>0){this.extreme=position;this.lastMotion=tMS;}const reversal=advance < -this.hysteresis;const stopped=tMS-this.lastMotion>=this.stopMS;const timedOut=tMS-this.startedAt>=this.timeoutMS;if(reversal||stopped||timedOut){events.push(this.event('end',tMS,this.extreme));const oldExtreme=this.extreme;this.anchor=oldExtreme;this.direction=0;if(reversal){this.start=oldExtreme;this.direction=Math.sign(position-oldExtreme);this.extreme=position;this.startedAt=this.lastMotion=tMS;events.push(this.event('start',tMS,position));}}}
 this.last=position;return events;}
 private event(type:'start'|'end',t_ms:number,position_mm:number):MotionEvent{return{type,t_ms,position_mm,direction:this.direction>0?'extension':'retraction',displacement_mm:Math.abs(position_mm-this.start)};}
}
