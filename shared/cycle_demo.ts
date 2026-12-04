// Display-only illustrative model. Never use for measurement/export records.
export function cycleDemo(count:number) {
 const n=Number.isSafeInteger(count)&&count>0?count:0;
 const angle=2.17;
 const variation=Math.sin(n*angle/2)*Math.sin((n+1)*angle/2)/Math.sin(angle/2);
 const cumulativeMJ=n*70+5*variation;
 return {count:n,energyMJ:n?70+5*Math.sin(n*angle):null,
   voltage:Math.sqrt(.1*.1+2*cumulativeMJ/1000/.47)};
}
