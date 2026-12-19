// Strategy lab. Runs in the browser after pull.js. Tests entry rules x market mood x exit plans against a random-day baseline.
// Entry is always the next day's open after the signal; 0.2% round-trip cost; in-sample before 2025, out-of-sample after.
(()=>{const P=window.__P,U=window.__U,spy=P.SPY,OOS=20089,COST=0.002;
const roll=(a,n,fn)=>{const o=new Float64Array(a.length).fill(NaN);for(let i=n-1;i<a.length;i++)o[i]=fn(a,i-n+1,i);return o};
const mean=(a,s,e)=>{let t=0;for(let i=s;i<=e;i++)t+=a[i];return t/(e-s+1)},std=(a,s,e)=>{const m=mean(a,s,e);let t=0;for(let i=s;i<=e;i++)t+=(a[i]-m)**2;return Math.sqrt(t/(e-s))},max=(a,s,e)=>{let m=-Infinity;for(let i=s;i<=e;i++)if(a[i]>m)m=a[i];return m};
const spy200=roll(spy.c,200,mean),reg=new Map(spy.d.map((d,i)=>[d,spy.c[i]>spy200[i]]));
// exit plans: [name, target, stop multiple of 20-day volatility, max sessions, trailing]
const EX=[['T10',.10,2.5,40,0],['T15',.15,2.5,40,0],['T20',.20,2.5,60,0],['TRAIL',0,2.5,60,1],['TIGHT',.10,1.5,20,0],['QUICK',.07,2.5,15,0]];
const RULES=['BASE','JUMP','JUMPVOL','BIGJUMP','GAP','GAPHOLD','BREAKOUT','DIP'];
const A={};const key=(r,e,g,o)=>r+'|'+e+'|'+g+'|'+o;
function addT(r,e,g,o,t){const k=key(r,e,g,o),a=A[k]||(A[k]={n:0,s:0,w:0,h:0,sw:0,sl:0,d:0});a.n++;a.s+=t.r;if(t.r>0){a.w++;a.sw+=t.r}else a.sl-=t.r;if(t.out===1)a.h++;a.d+=t.days}
function sim(p,f,i,E){const hor=E[3];if(i+1+hor>=f.n)return null;const e=p.o[i+1],st=Math.min(.15,Math.max(.04,E[2]*f.v20[i]));let x=i+hor,out=0,hi=e;
 for(let j=i+1;j<=i+hor;j++){const c=p.c[j];if(E[4]){if(c>hi)hi=c;if(c<=hi*(1-st)){x=j;out=-1;break}}else{if(c<=e*(1-st)){x=j;out=-1;break}if(c>=e*(1+E[1])){x=j;out=1;break}}}
 return {r:p.c[x]/e-1-COST,out,x,days:x-i}}
let stocks=0;
for(const u of U){const p=P[u.s];if(!p||p.c.length<300)continue;stocks++;const n=p.c.length,c=p.c,ret=new Float64Array(n);for(let i=1;i<n;i++)ret[i]=c[i]/c[i-1]-1;
 const f={n,v60:roll(ret,60,std),v20:roll(ret,20,std),va:roll(p.v,20,mean),s200:roll(c,200,mean),h252:roll(c,252,max),h20:roll(c,20,max)};
 const rsi=new Float64Array(n).fill(NaN);for(let i=14;i<n;i++){let g=0,l=0;for(let k=i-13;k<=i;k++){if(ret[k]>0)g+=ret[k];else l-=ret[k]}rsi[i]=l===0?100:100-100/(1+g/l)}
 const free={};
 for(let i=253;i<n;i++){const z=ret[i]/f.v60[i-1],vr=p.v[i]/f.va[i-1],gz=(p.o[i]/c[i-1]-1)/f.v60[i-1],t=[];
  if(i%20===0)t.push('BASE');if(z>=2.5)t.push('JUMP');if(z>=2.5&&vr>=3)t.push('JUMPVOL');if(z>=4)t.push('BIGJUMP');if(gz>=2.5&&vr>=2)t.push('GAP');if(gz>=2.5&&vr>=2&&c[i]>=p.o[i])t.push('GAPHOLD');
  if(c[i]>=f.h252[i]&&vr>=1.5)t.push('BREAKOUT');if(c[i]>f.s200[i]&&c[i]<=.88*f.h20[i]&&rsi[i]<35)t.push('DIP');
  if(!t.length)continue;const g=reg.get(p.d[i])?'UP':'DOWN',o=p.d[i+1]>=OOS?'O':'I';
  for(const r of t)for(const E of EX){const fk=r+E[0];if((free[fk]||0)>i)continue;const tr=sim(p,f,i,E);if(!tr)continue;free[fk]=tr.x+1;addT(r,E[0],'ALL',o,tr);addT(r,E[0],g,o,tr)}}}
const S=k=>{const a=A[k];return a?{n:a.n,avg:a.s/a.n*100,win:a.w/a.n*100,hit:a.h/a.n*100,pf:a.sl?a.sw/a.sl:0,days:a.d/a.n}:null};
const rows=[];for(const r of RULES)for(const E of EX)for(const g of ['ALL','UP','DOWN']){const I=S(key(r,E[0],g,'I')),O=S(key(r,E[0],g,'O')),bI=S(key('BASE',E[0],g,'I')),bO=S(key('BASE',E[0],g,'O'));if(!I||!O||!bI||!bO)continue;
 rows.push({r,e:E[0],g,iN:I.n,iAvg:I.avg,iEdge:I.avg-bI.avg,oN:O.n,oAvg:O.avg,oEdge:O.avg-bO.avg,hit:O.hit,win:O.win,pf:O.pf,days:O.days,perDay:O.avg/O.days})}
const f1=x=>(+x).toFixed(1),line=x=>[x.r,x.e,x.g,x.iN,f1(x.iAvg),f1(x.iEdge),x.oN,f1(x.oAvg),f1(x.oEdge),f1(x.hit),f1(x.win),(+x.pf).toFixed(2),f1(x.days)].join(',');
const robust=rows.filter(x=>x.r!=='BASE'&&x.iN>=150&&x.oN>=150&&x.iEdge>=.5&&x.oEdge>=.5&&x.pf>=1.2).sort((a,b)=>Math.min(b.iEdge,b.oEdge)-Math.min(a.iEdge,a.oEdge));
const cur=rows.filter(x=>x.r==='JUMP'&&x.e==='T10'),base=rows.filter(x=>x.r==='BASE'&&x.g==='ALL');
window.__LAB={stocks,tested:rows.filter(x=>x.r!=='BASE').length,robustN:robust.length,top:robust.slice(0,14).map(line),cur:cur.map(line),base:base.map(line),
 worst:rows.filter(x=>x.r!=='BASE'&&x.oN>=150).sort((a,b)=>a.oEdge-b.oEdge).slice(0,3).map(line)};
const now=Date.now()/1000,ear=U.filter(u=>{const t=u.es||u.earn;return t&&t>now-86400&&t<now+35*86400}).map(u=>u.s+':'+new Date((u.es||u.earn)*1000).toISOString().slice(5,10)+(u.ee&&u.es&&u.ee-u.es>86400?'~':''));
window.__EARN=ear;return JSON.stringify({stocks,tested:window.__LAB.tested,robustN:robust.length,earnN:ear.length})})()
