// Quant engine v2. Runs in the browser on Yahoo Finance daily adjusted prices, 6 years.
// Universe: top 1,200 US-listed stocks by market cap (>= $2B, avg volume > 200k, major exchanges). Benchmark SPY.
// Setups (signal uses data up to the close of day i; entry is the NEXT day's open):
//   JUMP     day return >= 2.5x the stock's prior 60-day daily volatility
//   VOLSPIKE volume >= 3x prior 20-day average on an up day
//   BREAKOUT new 252-day closing high with volume >= 1.5x average
//   TREND    6-month return >= 30%, above 50-day average, within 10% of 252-day high (first day it turns true)
//   DIP      above 200-day average, >= 12% below 20-day high, RSI(14) < 35
//   BASELINE every 20th day, no signal (the base rate to beat)
// Trade simulation: stop = 2.5x 20-day daily volatility below entry (clamped 4%..15%), target +10%,
// max 40 trading days, exits checked on closes, 0.2% round-trip cost. One open trade per stock per setup.
// In-sample: entries before 2025-01-01. Out-of-sample: entries on or after it.
// v2 adds: results by year, by market regime (SPY above/below its 200-day average), JUMP with and without a
// volume spike, the spread of outcomes (percentiles), and each researched stock's own history after its jumps.
// Known bias: universe is today's survivors and today's large caps, so results lean optimistic.
const P=window.__P, U=window.__U, spy=P.SPY; const OOS=20089, TGT=0.10, HOR=40, COST=0.002;
const spyAt=new Map(spy.d.map((d,i)=>[d,spy.c[i]]));
function roll(a,n,fn){const o=new Float64Array(a.length).fill(NaN);for(let i=n-1;i<a.length;i++){o[i]=fn(a,i-n+1,i);}return o;}
const mean=(a,s,e)=>{let t=0;for(let i=s;i<=e;i++)t+=a[i];return t/(e-s+1);};
const std=(a,s,e)=>{const m=mean(a,s,e);let t=0;for(let i=s;i<=e;i++)t+=(a[i]-m)**2;return Math.sqrt(t/(e-s));};
const max=(a,s,e)=>{let m=-Infinity;for(let i=s;i<=e;i++)if(a[i]>m)m=a[i];return m;};
const spy200=roll(spy.c,200,mean), spyReg=new Map(spy.d.map((d,i)=>[d,spy.c[i]>spy200[i]]));
function feats(p){const n=p.c.length,c=p.c,ret=new Float64Array(n);for(let i=1;i<n;i++)ret[i]=c[i]/c[i-1]-1;
 const v60=roll(ret,60,std),v20=roll(ret,20,std),va=roll(p.v,20,mean),s50=roll(c,50,mean),s200=roll(c,200,mean),h252=roll(c,252,max),h20=roll(c,20,max);
 const rsi=new Float64Array(n).fill(NaN);for(let i=14;i<n;i++){let g=0,l=0;for(let k=i-13;k<=i;k++){if(ret[k]>0)g+=ret[k];else l-=ret[k];}rsi[i]=l===0?100:100-100/(1+g/l);}
 return {n,ret,v60,v20,va,s50,s200,h252,h20,rsi};}
function sig(p,f,i){const c=p.c,t=[];if(i<253)return t;const z=f.ret[i]/f.v60[i-1],vr=p.v[i]/f.va[i-1];
 if(z>=2.5)t.push('JUMP');if(vr>=3&&f.ret[i]>0)t.push('VOLSPIKE');if(c[i]>=f.h252[i]&&vr>=1.5)t.push('BREAKOUT');
 const tr=k=>c[k]/c[k-126]-1>=0.30&&c[k]>f.s50[k]&&c[k]>=0.9*f.h252[k];if(tr(i)&&!tr(i-1))t.push('TREND');
 if(c[i]>f.s200[i]&&c[i]<=0.88*f.h20[i]&&f.rsi[i]<35)t.push('DIP');return t;}
const stopOf=(f,i)=>Math.min(0.15,Math.max(0.04,2.5*f.v20[i]));
function sim(p,f,i){if(i+1+HOR>=f.n)return null;const e=p.o[i+1],st=stopOf(f,i);let x=i+HOR,out='time';
 for(let j=i+1;j<=i+HOR;j++){if(p.c[j]<=e*(1-st)){x=j;out='stop';break;}if(p.c[j]>=e*(1+TGT)){x=j;out='target';break;}}
 const r=p.c[x]/e-1-COST,s0=spyAt.get(p.d[i]),s1=spyAt.get(p.d[x]);
 return {r,out,x,days:x-i,ex:(s0&&s1)?r-(s1/s0-1):null,oos:p.d[i+1]>=OOS,yr:new Date(p.d[i+1]*864e5).getUTCFullYear(),reg:spyReg.get(p.d[i])};}
const SET=['JUMP','VOLSPIKE','BREAKOUT','TREND','DIP','BASELINE'];const T={};SET.forEach(s=>T[s]=[]);
const F={};for(const u of U){const p=P[u.s];if(!p||p.c.length<300)continue;const f=feats(p);F[u.s]=f;const free={};
 for(let i=253;i<f.n;i++){const tg=sig(p,f,i);const vs=tg.includes('VOLSPIKE');if(i%20===0)tg.push('BASELINE');for(const s of tg){if((free[s]||0)>i)continue;const t=sim(p,f,i);if(!t)continue;free[s]=t.x+1;t.vs=vs;t.sym=u.s;T[s].push(t);}}}
function summ(a){if(!a.length)return null;const r=a.map(t=>t.r),w=r.filter(x=>x>0),l=r.filter(x=>x<=0),sum=x=>x.reduce((p,q)=>p+q,0),ex=a.filter(t=>t.ex!=null).map(t=>t.ex);
 const sr=[...r].sort((p,q)=>p-q);return {n:a.length,hit:a.filter(t=>t.out==='target').length/a.length,stop:a.filter(t=>t.out==='stop').length/a.length,win:w.length/a.length,
  avg:sum(r)/r.length,med:sr[Math.floor(sr.length/2)],ex:sum(ex)/ex.length,pf:l.length?sum(w)/-sum(l):null,days:sum(a.map(t=>t.days))/a.length};}
const stats=SET.map(s=>({setup:s,is:summ(T[s].filter(t=>!t.oos)),oos:summ(T[s].filter(t=>t.oos))}));
const byYear={},byReg={};for(const s of ['JUMP','BASELINE']){byYear[s]={};for(const y of [2022,2023,2024,2025,2026])byYear[s][y]=summ(T[s].filter(t=>t.yr===y));byReg[s]={up:summ(T[s].filter(t=>t.reg===true)),down:summ(T[s].filter(t=>t.reg===false))};}
const combo={withVol:summ(T.JUMP.filter(t=>t.vs)),noVol:summ(T.JUMP.filter(t=>!t.vs))};
const jo=T.JUMP.filter(t=>t.oos).map(t=>t.r).sort((a,b)=>a-b),pc=q=>jo[Math.floor(q*(jo.length-1))];const pct={p10:pc(.1),p25:pc(.25),p50:pc(.5),p75:pc(.75),p90:pc(.9)};
const last=spy.d[spy.d.length-1];const cands=[];let a200=0,a50=0,nh=0,tot=0;const heat=[];
for(const u of U){const p=P[u.s],f=F[u.s];if(!f||p.d[f.n-1]!==last)continue;const i=f.n-1,c=p.c;tot++;if(c[i]>f.s200[i])a200++;if(c[i]>f.s50[i])a50++;if(c[i]>=f.h252[i])nh++;
 heat.push({s:u.s,mc:u.mc,d1:f.ret[i],d5:c[i]/c[i-5]-1,d20:c[i]/c[i-20]-1});
 const tg=new Set();for(let k=i-2;k<=i;k++)for(const s of sig(p,f,k))tg.add(s);
 if(tg.size)cands.push({s:u.s,n:u.n,mc:u.mc,px:c[i],setups:[...tg],stop:stopOf(f,i),d1:f.ret[i],d5:c[i]/c[i-5]-1,m6:c[i]/c[i-126]-1,hi:c[i]/f.h252[i]-1,a200:c[i]/f.s200[i]-1,adv:u.adv,fpe:u.fpe});}
const own=s=>{const p=P[s],f=F[s];if(!f)return null;const a=T.JUMP.filter(t=>t.sym===s),i=f.n-1;return {px:p.c[i],d1:f.ret[i],stop:stopOf(f,i),own:summ(a),spark:Array.from(p.c.slice(-90)).map(x=>+x.toFixed(2))};};
const sc=spy.c,sn=sc.length,s200=mean(sc,sn-200,sn-1);
window.__Q={asOf:new Date(last*86400000).toISOString().slice(0,10),universe:tot,stats,byYear,byReg,combo,pct,cands,heat,own,
 market:{spy:sc[sn-1],spyVs200:sc[sn-1]/s200-1,spy1m:sc[sn-1]/sc[sn-21]-1,spy3m:sc[sn-1]/sc[sn-63]-1,above200:a200/tot,above50:a50/tot,newHighs:nh,spyVol20:std(Float64Array.from(sc.slice(sn-21).map((x,k,a)=>k?x/a[k-1]-1:0)).slice(1),0,19)*Math.sqrt(252),spark:Array.from(sc.slice(-90)).map(x=>+x.toFixed(1))}};
