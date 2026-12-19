// deck.js: the connected first screen. Read left to right: sector ranking -> today's price path of every stock -> the column where
// the paths end -> connectors -> stock cards. Real data only: sectors from Yahoo Finance (sectors.js), moves from the live feed or the
// last close, 15-minute paths from the Alpaca feed when the key is connected. Research cards show the agents' own calls and levels.
(function(){
const UP='116,184,150',DN='224,116,92',REF='150,158,172',GOLD='#e3b36b',FF='"Chakra Petch",sans-serif',FN='"IBM Plex Mono",monospace';
const SN={T:'TECH',F:'FINANCIALS',H:'HEALTH',C:'CONSUMER',I:'INDUSTRIALS',M:'MEDIA & TELECOM',D:'STAPLES',E:'ENERGY',B:'MATERIALS',R:'REAL ESTATE',U:'UTILITIES'};
const SM={I:'INDUSTRY',M:'MEDIA',R:'PROPERTY',F:'FINANCE',B:'MATERIAL',C:'CONSUMER',U:'UTILITY'};
const SY=(window.SPHERE||'').split(',').filter(Boolean).map(e=>e.split(':')[0]),SEC={};SY.forEach((s,i)=>SEC[s]=(window.SECT||'')[i]||'X');
const D0={};(window.__SPH||[]).forEach(p=>D0[p.s]=+p.d1.toFixed(1));C.radar.forEach(r=>D0[r[0]]=r[6]);const DS=Object.fromEntries(C.dossiers.map(d=>[d.s,d]));
const mv=s=>{const v=LV.on?LV.d1(s):null;return v!=null?v:(D0[s]!=null?D0[s]:null)};
const LSg=k=>{try{return localStorage.getItem('apex.'+k)}catch(e){return null}},LSs=(k,v)=>{try{localStorage.setItem('apex.'+k,v)}catch(e){}};
let sel=null,PATH=null,pBusy=false,pAt=0,pDay='',hits=[];
// ---------- panel ----------
const st=document.createElement('style');
st.textContent='.deck{padding:10px 10px 8px}.dkh{display:flex;flex-wrap:wrap;gap:6px 22px;align-items:baseline;margin-bottom:4px}.dkh h2{margin:0;flex:1 1 200px}.dkn{font:700 26px var(--f);line-height:1}.dkl{font-size:10px;letter-spacing:.1em;color:var(--m);margin-left:5px}'
+'#dk-r{display:block;width:100%;height:46px;margin-bottom:4px}.dkw{position:relative}#dk-c{display:block;width:100%;cursor:pointer}'
+'.dkc{position:absolute;right:0;top:0;bottom:0;display:flex;gap:10px}.dkc>div{display:flex;flex-direction:column;justify-content:space-between}.dkc .grp{display:flex;flex-direction:column;gap:5px}#dk-s{width:138px}#dk-f{width:300px}'
+'.sc2,.fc{position:relative;cursor:pointer;border:1px solid;background-clip:padding-box}.u{border-color:rgba('+UP+',.5);background:linear-gradient(180deg,rgba('+UP+',.22),rgba('+UP+',.07))}.d{border-color:rgba('+DN+',.5);background:linear-gradient(180deg,rgba('+DN+',.22),rgba('+DN+',.07))}'
+'.sc2::before,.fc::before,.sc2::after,.fc::after{content:"";position:absolute;width:7px;height:7px;border:1.5px solid currentColor;opacity:.9}.sc2::before,.fc::before{left:-2px;top:-2px;border-right:0;border-bottom:0}.sc2::after,.fc::after{right:-2px;bottom:-2px;border-left:0;border-top:0}.u{color:rgb('+UP+')}.d{color:rgb('+DN+')}'
+'.sc2{height:39px;padding:4px 8px;display:grid;grid-template-columns:1fr auto;align-items:center}.sc2 b{font:700 13px var(--f);color:#f3efe8}.sc2 span{font:700 13px var(--f)}.sc2 em{grid-column:1/-1;font-style:normal;font-size:9px;letter-spacing:.08em;color:var(--m);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
+'.fc{padding:3px 9px 4px}.fh{display:flex;gap:7px;align-items:baseline}.fh b{font:700 14px var(--f);color:#f3efe8}.fh span{flex:1;min-width:0;font-size:10px;color:var(--m);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tg{font:700 10px var(--f);font-style:normal;letter-spacing:.06em;padding:1px 6px;color:#0a0c10}.tg.b{background:rgb('+UP+')}.tg.w{background:'+GOLD+'}.tg.s{background:#8a8f98}'
+'.fb{display:flex;align-items:center;gap:10px;height:22px}.fb strong{font:700 19px var(--f);line-height:1;min-width:80px}.fb svg{flex:1;height:20px;min-width:0}.ff{display:flex;gap:10px;font-size:10px;color:var(--m);white-space:nowrap;overflow:hidden}.ff span:first-child{color:#f3efe8}'
+'.tabs{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px;padding:2px 0}.tabs button{padding:6px 14px;font:600 11.5px var(--f);letter-spacing:.09em}.tabs button.on{border-color:var(--b);color:#f3efe8;background:#1d2229}'
+'@media(max-width:900px){.dkh h2{flex-basis:100%}.dkc{position:static;margin-top:8px;display:grid;grid-template-columns:1fr;gap:8px}.dkc>div{display:block}#dk-s,#dk-f{width:auto}#dk-s .grp{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:5px}#dk-f .grp{margin-bottom:5px}}';
document.head.append(st);
const p=el('div','pn c12 deck');p.dataset.tab='deck';
p.innerHTML='<div class="dkh"><h2><span>MARKET FLOW · TODAY</span><span class="m" id="dk-t"></span></h2><span><span class="dkn" id="dk-u" style="color:rgb('+UP+')">—</span><span class="dkl">ROSE</span></span><span><span class="dkn" id="dk-d" style="color:rgb('+DN+')">—</span><span class="dkl">FELL</span></span></div>'
+'<p class="hp">Read it left to right. Far left: the eleven sectors, best to worst today (tap one to light up only its stocks). Middle: one line per stock, starting level at yesterday\'s close and showing where it went through the day; green ended up, pink ended down. The tall column is where every line ends. Right: the day\'s biggest movers, then your researched stocks with the agents\' call (Buy, Wait or Skip), the safety exit and the target. The thin strip on top is every stock as one tick, grouped by sector. Tap any card to open it.</p>'
+'<canvas id="dk-r" role="img" aria-label="One tick per stock, grouped by sector"></canvas><div class="dkw"><canvas id="dk-c" role="img" aria-label="Price paths of every stock today, flowing into the biggest movers and researched stocks"></canvas><div class="dkc"><div id="dk-s"></div><div id="dk-f"></div></div></div>';
const grid=document.querySelector('.grid');grid.prepend(p);
// ---------- tabs for everything below ----------
const TABS=[['research','RESEARCH'],['charts','CHARTS'],['scout','SCOUT'],['wall','MARKET WALL'],['record','TRACK RECORD'],['lab','STRATEGY LAB'],['india','INDIA']];
const tabOf=q=>{const h=id=>q.querySelector('#'+id);return h('fl')||h('cloud')||h('heat')?'none':h('ch')?'charts':h('sc')||h('er')?'scout':h('wl-u')?'wall':h('tr')?'record':h('lb')?'lab':h('in-heat')?'india':'research'};
const bar=el('div','tabs');p.after(bar);let cur=LSg('tab')||'research';if(!TABS.some(t=>t[0]===cur))cur='research';
function showTab(t){cur=t;LSs('tab',t);[...grid.children].forEach(q=>{if(!q.classList.contains('pn'))return;const k=q.dataset.tab||(q.dataset.tab=tabOf(q));if(k==='deck')return;q.style.display=k===t?'':'none'});[...bar.children].forEach(b=>b.classList.toggle('on',b.dataset.t===t));dispatchEvent(new Event('resize'))}
TABS.forEach(([k,n])=>{const b=el('button',null,n);b.dataset.t=k;b.onclick=()=>showTab(k);bar.append(b)});window.showTab=showTab;
const openS=s=>{if(DS[s]){pick(s);showTab('research');const q=$('d-b');if(q)q.closest('.pn').scrollIntoView({block:'nearest',behavior:'smooth'})}else if(window.pinStock)window.pinStock(s)};
// ---------- today's 15-minute paths ----------
const slot=t=>{const d=new Date(new Date(t).toLocaleString('en-US',{timeZone:'America/New_York'}));return Math.floor((d.getHours()*60+d.getMinutes()-570)/15)};
async function fetchPaths(){const X=window.apx;if(!X||!X.ok()||pBusy||!SY.length)return;pBusy=true;
 try{const day=(window.__FAN&&window.__FAN.day)||X.nyd(Date.now()-36e5*30),start=new Date(Date.parse(day+'T13:00:00Z')).toISOString(),P={};let mx='';
  const grab=async i=>{let tok=null;do{const j=await X.api(X.DATA+'/bars?symbols='+SY.slice(i,i+200).map(s=>encodeURIComponent(X.toA(s))).join(',')+'&timeframe=15Min&start='+start+'&limit=10000&adjustment=split&feed=iex'+(tok?'&page_token='+encodeURIComponent(tok):''));
    for(const k in j.bars||{}){const s=X.fromA(k),a=P[s]||(P[s]=[]);for(const b of j.bars[k]){const d=X.nyd(b.t);if(d>mx)mx=d;a.push([d,slot(b.t),b.c])}}tok=j.next_page_token}while(tok)};
  const jobs=[];for(let i=0;i<SY.length;i+=200)jobs.push(grab(i));await Promise.all(jobs);
  const out={};for(const s in P){const o=LV.px[s];if(!o||!o.pc)continue;const v=new Array(26).fill(null);for(const b of P[s])if(b[0]===mx&&b[1]>=0&&b[1]<26)v[b[1]]=+((b[2]/o.pc-1)*100).toFixed(2);let last=null;for(let i=0;i<26;i++){if(v[i]==null)v[i]=last;else last=v[i]}if(last!=null)out[s]=v}
  if(Object.keys(out).length>50){PATH=out;pDay=mx}pAt=Date.now()}catch(e){}pBusy=false;render()}
// ---------- cards ----------
function cards(L){const S=$('dk-s'),F=$('dk-f');S.replaceChildren();F.replaceChildren();const sm=innerWidth<900,wide=innerWidth>=1240;S.style.display=wide||sm?'':'none';
 const pool=sel?L.filter(a=>SEC[a.s]===sel):L,n=sm?4:6,ups=pool.filter(a=>a.v>0).slice(0,n),dns=pool.filter(a=>a.v<0).slice(-n).reverse();
 const mkS=a=>{const c=el('div','sc2 '+(a.v>=0?'u':'d'));c.dataset.s=a.s;add(c,el('b',null,a.s),el('span',null,sg(a.v)+'%'),el('em',null,DS[a.s]?VW[DS[a.s].verdict]+' · RESEARCHED':(SN[SEC[a.s]]||'')));c.onclick=()=>openS(a.s);return c};
 const g1=el('div','grp'),g2=el('div','grp');ups.forEach(a=>g1.append(mkS(a)));dns.reverse().forEach(a=>g2.append(mkS(a)));S.append(g1,g2);
 const R=C.dossiers.map(d=>({s:d.s,d,v:mv(d.s)})).map(a=>(a.v==null&&(a.v=0),a)).sort((a,b)=>b.v-a.v),f1=el('div','grp'),f2=el('div','grp');
 R.forEach(a=>{const d=a.d,c=el('div','fc '+(a.v>=0?'u':'d')),px=(LV.px[a.s]&&LV.px[a.s].p)||d.px,pa=PATH&&PATH[a.s]?[0,...PATH[a.s].filter(x=>x!=null)]:E.spark[a.s];c.dataset.s=a.s;
  let sp='';if(pa&&pa.length>2){const lo=Math.min(...pa),hi=Math.max(...pa),r=(hi-lo)||1;sp='<svg viewBox="0 0 100 24" preserveAspectRatio="none"><polyline fill="none" stroke="currentColor" stroke-width="1.4" vector-effect="non-scaling-stroke" points="'+pa.map((x,i)=>(i/(pa.length-1)*100).toFixed(1)+','+(22-(x-lo)/r*20).toFixed(1)).join(' ')+'"/></svg>'}
  c.innerHTML='<div class="fh"><b></b><span></span><i class="tg '+(d.verdict==='BUY'?'b':d.verdict==='WATCH'?'w':'s')+'"></i></div><div class="fb"><strong></strong>'+sp+'</div><div class="ff"><span></span><span></span><span></span><span></span></div>';
  c.querySelector('.fh b').textContent=a.s;c.querySelector('.fh span').textContent=d.n;c.querySelector('.tg').textContent=VW[d.verdict]+' '+d.conv.toFixed(1);c.querySelector('strong').textContent=sg(a.v)+'%';
  const f=c.querySelectorAll('.ff span');f[0].textContent='$'+px.toFixed(2);f[1].textContent='EXIT '+(d.px*(1-d.stop/100)).toFixed(2);f[2].textContent='TARGET '+(d.px*1.1).toFixed(2);f[3].textContent=(10/d.stop).toFixed(1)+'× RISK';
  c.onclick=()=>openS(a.s);(a.v>=0?f1:f2).append(c)});F.append(f1,f2)}
// ---------- drawing ----------
function draw(L){const cv=$('dk-c'),wrap=cv.parentElement,W=wrap.clientWidth;if(W<200||!L.length)return;const sm=innerWidth<900,wide=innerWidth>=1240,H=sm?400:672,dpr=Math.min(2,window.devicePixelRatio||1);
 cv.width=W*dpr;cv.height=H*dpr;cv.style.height=H+'px';if(!sm)wrap.style.height=H+'px';else wrap.style.height='';const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,W,H);x.textBaseline='middle';
 const CW=sm?0:(wide?448:300),LW=sm?104:176,BW=sm?14:26,xL=LW+(sm?8:18),xB=W-CW-(sm?0:70)-BW,xR=xB,mid=H/2;
 const abs=L.map(a=>Math.abs(a.v)).sort((p,q)=>p-q),cap=Math.max(3,Math.min(15,abs[Math.floor(abs.length*.99)]||3)),Y=v=>mid-Math.max(-cap,Math.min(cap,v))/cap*(mid-16);
 const live=PATH&&window.apx&&window.apx.isExt()&&pDay===window.apx.nyd(Date.now()),nowS=live?Math.max(0,Math.min(25,slot(Date.now()))):25,XS=i=>xL+(i+1)/27*(xR-xL);
 // sectors
 const G={};L.forEach(a=>{const k=SEC[a.s];if(!SN[k])return;const g=G[k]||(G[k]={k,n:0,t:0,u:0});g.n++;g.t+=a.v;if(a.v>0)g.u++});const SL=Object.values(G).map(g=>(g.avg=g.t/g.n,g)).sort((a,b)=>b.avg-a.avg),rh=(H-20)/Math.max(1,SL.length),mxA=Math.max(.5,...SL.map(g=>Math.abs(g.avg)));hits=[];
 const fS='700 '+(sm?10:11.5)+'px '+FF,fP='500 '+(sm?10:11.5)+'px '+FN;SL.forEach((g,i)=>{const y=10+i*rh+rh/2,col=g.avg>=0?UP:DN,on=!sel||sel===g.k;x.globalAlpha=on?1:.3;
  x.fillStyle='rgb('+col+')';x.fillRect(4,y-rh/2+2,2,rh-4);x.font=fS;x.fillStyle=sel===g.k?'#ffffff':'#ece8e1';x.textAlign='left';x.fillText(sm?(SM[g.k]||SN[g.k]):SN[g.k],12,y-5);x.font=fP;x.fillStyle='rgb('+col+')';x.textAlign='right';x.fillText(sg(+g.avg.toFixed(1))+'%',LW-4,y-5);
  x.fillStyle='rgba('+col+',.2)';x.fillRect(12,y+5,LW-16,3);x.fillStyle='rgb('+col+')';x.fillRect(12,y+5,(LW-16)*Math.abs(g.avg)/mxA,3);
  x.strokeStyle='rgba('+col+',.35)';x.lineWidth=.8;x.beginPath();x.moveTo(LW,y);x.bezierCurveTo(LW+(xL-LW)*.6,y,LW+(xL-LW)*.4,Y(0),xL,Y(0));x.stroke();x.globalAlpha=1;hits.push([0,y-rh/2,LW,rh,g.k])});
 // level lines
 x.font='10px '+FN;[[cap,.14],[cap/2,.14],[0,.9],[-cap/2,.14],[-cap,.14]].forEach(([v,al])=>{x.strokeStyle='rgba('+REF+','+al+')';x.lineWidth=v===0?1.2:.6;x.beginPath();x.moveTo(xL,Y(v));x.lineTo(xR,Y(v));x.stroke();if(v){x.fillStyle='rgba(138,143,152,.85)';x.textAlign='left';x.fillText((v>0?'+':'')+(Math.round(v*10)/10)+'%',xL+3,Y(v)-7)}});
 // paths (additive, so dense areas brighten)
 const order=[...L].sort((p,q)=>Math.abs(p.v)-Math.abs(q.v));
 const path=a=>{const pa=PATH&&PATH[a.s];x.beginPath();x.moveTo(xL,Y(0));if(pa){for(let i=0;i<=nowS;i++)if(pa[i]!=null)x.lineTo(XS(i),Y(pa[i]));if(live){x.lineTo(XS(nowS+1),Y(a.v));x.lineTo(xR,Y(a.v))}else x.lineTo(xR,Y(a.v))}else{const c=xL+(xR-xL)*.5;x.bezierCurveTo(c,Y(0),c,Y(a.v),xR,Y(a.v))}};
 for(const a of order){const on=!sel||SEC[a.s]===sel,k=Math.min(1,Math.abs(a.v)/cap);x.strokeStyle='rgba('+(a.v>=0?UP:DN)+','+(on?(.07+k*.38):.025).toFixed(3)+')';x.lineWidth=.75;path(a);x.stroke()}
 for(const a of L){if(!DS[a.s])continue;x.strokeStyle=GOLD;x.lineWidth=1.3;path(a);x.stroke()}
 // the column where the paths end
 x.fillStyle='rgba(12,19,48,.9)';x.fillRect(xB,10,BW,H-20);for(const a of L){const on=!sel||SEC[a.s]===sel;x.fillStyle='rgba('+(a.v>=0?UP:DN)+','+(on?.55:.1)+')';x.fillRect(xB+2,Y(a.v),BW-4,1)}
 const gr=x.createLinearGradient(0,10,0,H-10);gr.addColorStop(0,'rgb('+UP+')');gr.addColorStop(Y(0)/H,'rgb('+UP+')');gr.addColorStop(Y(0)/H,'rgb('+DN+')');gr.addColorStop(1,'rgb('+DN+')');x.strokeStyle=gr;x.lineWidth=1.5;x.strokeRect(xB+.5,10.5,BW-1,H-21);
 // connectors to the cards
 if(!sm){const wr=wrap.getBoundingClientRect();wrap.querySelectorAll('.sc2,.fc').forEach(c=>{if(!c.offsetParent)return;const r=c.getBoundingClientRect(),v=mv(c.dataset.s);if(v==null)return;const tx=r.left-wr.left,ty=r.top-wr.top+r.height/2,y0=Y(v),x0=xB+BW;
   x.strokeStyle=DS[c.dataset.s]?'rgba(227,179,107,.75)':'rgba('+(v>=0?UP:DN)+',.6)';x.lineWidth=DS[c.dataset.s]?1.1:.9;x.beginPath();x.moveTo(x0,y0);x.bezierCurveTo(x0+(tx-x0)*.55,y0,x0+(tx-x0)*.45,ty,tx,ty);x.stroke();x.fillStyle=x.strokeStyle;x.fillRect(x0-1,y0-1.5,3,3)})}
 x.fillStyle='rgba(138,143,152,.85)';x.font='600 9.5px '+FF;x.textAlign='left';x.fillText(PATH?'OPEN':'LAST CLOSE',xL+3,H-7);x.textAlign='right';x.fillText(live?'NOW':'CLOSE',xR-4,H-7);x.textAlign='left'}
function ribbon(L){const cv=$('dk-r'),W=cv.clientWidth,H=46,dpr=Math.min(2,window.devicePixelRatio||1);if(W<100)return;cv.width=W*dpr;cv.height=H*dpr;const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,W,H);
 const G={};L.forEach(a=>{const k=SEC[a.s];if(SN[k])(G[k]=G[k]||[]).push(a)});const SL=Object.keys(G).map(k=>({k,a:G[k].sort((p,q)=>q.v-p.v),avg:G[k].reduce((t,q)=>t+q.v,0)/G[k].length})).sort((a,b)=>b.avg-a.avg),n=SL.reduce((t,g)=>t+g.a.length,0),gap=6,step=(W-gap*(SL.length-1))/n;let px=0;
 x.strokeStyle='rgba('+REF+',.55)';x.lineWidth=1;x.beginPath();x.moveTo(0,H/2+3);x.lineTo(W,H/2+3);x.stroke();x.font='600 9px '+FF;x.textBaseline='top';
 SL.forEach(g=>{const on=!sel||sel===g.k,w=g.a.length*step;x.globalAlpha=on?1:.25;x.fillStyle=g.avg>=0?'rgb('+UP+')':'rgb('+DN+')';const lb=SN[g.k].split(' ')[0]+' '+sg(+g.avg.toFixed(1))+'%',lw=x.measureText(lb).width;if(lw<w-4)x.fillText(lb,px,0);else if(x.measureText(SN[g.k].split(' ')[0]).width<w-4)x.fillText(SN[g.k].split(' ')[0],px,0);
  g.a.forEach((a,i)=>{const h=Math.max(-17,Math.min(17,a.v/6*17));x.fillStyle='rgba('+(a.v>=0?UP:DN)+',.9)';x.fillRect(px+i*step,h>=0?H/2+3-h:H/2+3,Math.max(1,step-.6),Math.abs(h)||1)});px+=w+gap});x.globalAlpha=1}
function render(){const L=[];for(const s of SY){const v=mv(s);if(v!=null)L.push({s,v})}for(const d of C.dossiers)if(!SEC[d.s]){const v=mv(d.s);if(v!=null)L.push({s:d.s,v})}
 L.sort((a,b)=>b.v-a.v);cards(L);draw(L);ribbon(L);$('dk-u').textContent=L.filter(a=>a.v>0).length;$('dk-d').textContent=L.filter(a=>a.v<0).length;
 $('dk-t').textContent=L.length+' STOCKS · '+(PATH?'15-MINUTE PATHS':'CLOSE TO CLOSE')+(LV.on?' · LIVE FEED':' · CONNECT LIVE FOR TODAY\'S PATHS')+(sel?' · '+SN[sel]+' ONLY (TAP AGAIN TO CLEAR)':'')}
$('dk-c').onclick=e=>{const r=$('dk-c').getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;for(const h of hits)if(px>=h[0]&&px<=h[0]+h[2]&&py>=h[1]&&py<=h[1]+h[3]){sel=sel===h[4]?null:h[4];render();return}};
let dt=0;const soon=()=>{clearTimeout(dt);dt=setTimeout(render,80)};
const h0=window.heat;window.heat=function(){if(h0)h0();soon();const X=window.apx;if(X&&X.ok()&&LV.on&&(!PATH||(X.isExt()&&Date.now()-pAt>3e5))&&Date.now()-pAt>2e4)fetchPaths()};
const f0=window.onFan;window.onFan=function(){if(f0)f0();if(!PATH)fetchPaths()};const k0=window.onPick;window.onPick=function(s){if(k0)k0(s)};
addEventListener('resize',soon);showTab(cur);render();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(render);
})();
