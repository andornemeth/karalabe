import {makeKohlrabi,splitFaces,volumeCentroid,RX,RY} from './src/slicer.js';
const whole=makeKohlrabi(); const V=volumeCentroid(whole).vol;
console.log('faces',whole.length,'vol',V.toFixed(4),'ellipsoid',(4/3*Math.PI*RX*RX*RY).toFixed(4));
let rnd=(()=>{let s=7;return()=>(s=(s*16807)%2147483647)/2147483647})();
let worst=0,cuts=0,miss=0;
for(let t=0;t<200;t++){ let ps=[whole];
  for(let k=0;k<5;k++){ const a=rnd()*6.283,b=Math.acos(2*rnd()-1); const n=[Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)]; const d=(rnd()-.5)*1.2;
    const nx=[]; for(const p of ps){const r=splitFaces(p,n,d); if(r){nx.push(r[0],r[1]);cuts++}else{nx.push(p);miss++}} ps=nx; }
  const s=ps.reduce((a,p)=>a+volumeCentroid(p).vol,0); worst=Math.max(worst,Math.abs(s-V)/V);
  if(ps.some(p=>volumeCentroid(p).vol<=0)) console.log('NEG VOL');
}
console.log('cuts',cuts,'miss',miss,'worst rel err',worst.toExponential(2));
const h=splitFaces(whole,[1,0,0],0); console.log('half',(volumeCentroid(h[0]).vol/V).toFixed(4));
