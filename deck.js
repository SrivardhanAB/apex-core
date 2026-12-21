// deck.js: page shell and the "Today" screen.
// Order of importance: 1) the verdict (is there anything to buy?), 2) the ten researched stocks, 3) the market as context.
// Real data only: research from data.js, moves from the live feed or the last close, 15-minute paths from Alpaca when connected.
(function(){
const UP='116,184,150',DN='224,116,92',GOLD='#e3b36b',TXT='#ece8e1',MUT='#8a8f98',FU='"Chakra Petch",sans-serif',FN='"IBM Plex Mono",monospace',FS='"IBM Plex Sans",sans-serif';
const SN={T:'Tech',F:'Financials',H:'Health',C:'Consumer',I:'Industrials',M:'Media & telecom',D:'Staples',E:'Energy',B:'Materials',R:'Real estate',U:'Utilities'};
const SY=(window.SPHERE||'').split(',').filter(Boolean).map(e=>e.split(':')[0]),SEC={};SY.forEach((s,i)=>SEC[s]=(window.SECT||'')[i]||'X');
const D0={};(window.__SPH||[]).forEach(p=>D0[p.s]=+p.d1.toFixed(1));C.radar.forEach(r=>D0[r[0]]=r[6]);
const DS=Object.fromEntries(C.dossiers.map(d=>[d.s,d])),RANK={BUY:0,WATCH:1,REJECTED:2};
const mv=s=>{const v=LV.on?LV.d1(s):null;return v!=null?v:(D0[s]!=null?D0[s]:null)};
const LSg=k=>{try{return localStorage.getItem('apex.'+k)}catch(e){return null}},LSs=(k,v)=>{try{localStorage.setItem('apex.'+k,v)}catch(e){}};
const pct=v=>(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1)+'%',cls=v=>v>0?'g':v<0?'r':'m',exitOf=d=>d.px*(1-d.stop/100),tgtOf=d=>d.px*1.1;
const first=t=>{t=String(t||'');const m=t.match(/^.*?[.!?](\s|$)/);return (m?m[0]:t).trim()};
let sel=null,PATH=null,pBusy=false,pAt=0,pDay='',hits=[];

// ---------- styles that belong to this screen ----------
const st=document.createElement('style');
st.textContent=`
.c6{grid-column:span 6}@media(max-width:900px){.c6{grid-column:span 12}}
.vd{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px 28px;align-items:end;padding:18px 20px!important}
.vd h1{font:500 30px/1.15 var(--f);letter-spacing:-.01em;color:var(--t);margin:0 0 6px}.vd h1 i{font-style:normal;color:var(--g)}
.vd p{font:400 14px/1.5 var(--f);color:#c9c6bf;margin:0;max-width:82ch}.vd p b{font:600 14px var(--f);color:var(--t)}
.vf{display:flex;gap:26px;text-align:right}.vf div{display:flex;flex-direction:column;gap:2px}.vf span{font:400 11.5px var(--f);color:var(--m)}.vf strong{font:400 30px/1 var(--fd);letter-spacing:.02em;color:var(--t)}
.vk{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px 18px;padding-top:12px;border-top:1px solid var(--l);font:400 12px var(--f);color:var(--m)}.vk b{font:500 12.5px var(--f);color:var(--t)}
.ph{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:0 0 12px}.ph h3{font:600 15px var(--f);color:var(--t);margin:0}.ph span{font:400 12px var(--f);color:var(--m)}.ph .sp{flex:1}
.ig{display:grid;grid-template-columns:repeat(auto-fill,minmax(232px,1fr));gap:10px}
.ic{background:#161a20;border:1px solid rgba(255,255,255,.06);border-radius:6px;padding:12px 13px 11px;cursor:pointer;display:flex;flex-direction:column;gap:9px;transition:border-color .2s,background .2s}
.ic:hover,.ic:focus-visible{border-color:rgba(255,255,255,.18);background:#191e25;outline:0}
.ic .t{display:flex;align-items:baseline;gap:8px}.ic .t b{font:700 15px var(--fu);letter-spacing:.02em;color:var(--t)}.ic .t .nm{flex:1;min-width:0;font:400 12px var(--f);color:var(--m);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vt{font:600 10.5px var(--fu);letter-spacing:.08em;padding:2px 7px;border-radius:3px;white-space:nowrap}.own{font:500 10.5px var(--f);color:#c9c6bf;border:1px solid rgba(255,255,255,.14);border-radius:3px;padding:1px 6px;white-space:nowrap}.vt.b{background:var(--g);color:#0c0f13}.vt.w{background:rgba(227,179,107,.16);color:var(--a)}.vt.s{background:rgba(255,255,255,.06);color:#a3a7ae}
.ic .p{display:flex;align-items:baseline;gap:10px}.ic .p strong{font:500 21px/1 var(--fn);color:var(--t);letter-spacing:-.01em}.ic .p em{font:500 13px var(--fn);font-style:normal}.ic .p small{margin-left:auto;font:400 11px var(--f);color:var(--m)}
.rb{position:relative;height:22px}.rb .ln{position:absolute;left:0;right:0;top:7px;height:2px;background:rgba(255,255,255,.08);border-radius:1px}
.rb .zn{position:absolute;top:7px;height:2px;background:rgba(116,184,150,.35)}.rb .zx{position:absolute;top:7px;height:2px;background:rgba(224,116,92,.35)}
.rb i{position:absolute;top:3px;width:2px;height:10px;margin-left:-1px;border-radius:1px}.rb i.e{background:var(--r)}.rb i.g{background:var(--g)}.rb i.n{top:2px;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:var(--t);border:2px solid #161a20;transition:left .8s ease}
.rb span{position:absolute;top:13px;font:400 10.5px var(--fn);color:var(--m);white-space:nowrap}.rb span.e{left:0}.rb span.g{right:0}
.ic .why{font:400 12.5px/1.45 var(--f);color:#b9b6af;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:36px}
.mkw{position:relative}#mk-c{display:block;width:100%;cursor:crosshair}
.lg{display:flex;flex-wrap:wrap;gap:4px 16px;font:400 11.5px var(--f);color:var(--m);margin-top:8px}.lg i{display:inline-block;width:14px;height:8px;border-radius:2px;margin-right:6px;vertical-align:0}
.sx{display:grid;gap:2px}.sr{display:grid;grid-template-columns:104px 1fr 54px;align-items:center;gap:10px;padding:5px 6px;border-radius:4px;cursor:pointer;font:400 12.5px var(--f);color:#d5d2cb}
.sr:hover,.sr.on{background:rgba(255,255,255,.05)}.sr.off{opacity:.4}.sr b{font:500 12px var(--fn);text-align:right}
.sb{position:relative;height:6px}.sb::before{content:"";position:absolute;left:50%;top:-3px;bottom:-3px;width:1px;background:rgba(255,255,255,.14)}.sb i{position:absolute;top:0;height:6px;border-radius:1px;background:#4a4f57}
.mvs{display:grid;grid-template-columns:1fr 1fr;gap:0 24px}.mvs h4{font:500 12px var(--f);color:var(--m);margin:0 0 4px}
.mr{display:grid;grid-template-columns:62px 1fr auto;gap:8px;align-items:baseline;padding:6px 4px;border-top:1px solid rgba(255,255,255,.05);cursor:pointer;font:400 12px var(--f);color:var(--m)}
.mr:hover{background:rgba(255,255,255,.04)}.mr b{font:700 13px var(--fu);letter-spacing:.02em;color:var(--t)}.mr em{font:500 13px var(--fn);font-style:normal}
#hs-c{display:block;width:100%}
.sk{background:linear-gradient(90deg,rgba(255,255,255,.04) 0%,rgba(255,255,255,.09) 50%,rgba(255,255,255,.04) 100%);background-size:200% 100%;animation:sk 1.4s ease-in-out infinite;border-radius:4px}
@keyframes sk{0%{background-position:100% 0}100%{background-position:-100% 0}}
@media(max-width:900px){
 .vd{grid-template-columns:1fr;padding:16px!important}.vd h1{font-size:24px}.vf{justify-content:flex-start;text-align:left;gap:22px}
 .ig{grid-template-columns:1fr;gap:0}.ic{border-radius:0;border-width:0 0 1px;background:none;padding:11px 2px;gap:6px}.ic:hover{background:rgba(255,255,255,.03)}
 .ic .why,.ic .rb,.ph .tip{display:none}.ic .p strong{font-size:16px}.mvs{grid-template-columns:1fr;gap:12px}.sr{grid-template-columns:92px 1fr 50px}}`;
document.head.append(st);

// ---------- page shell: side menu, cleaner top bar ----------
const grid=document.querySelector('.grid'),bar=document.querySelector('.bar');
const VIEWS=[['today','Today'],['portfolio','My portfolio'],['research','Research'],['charts','Charts'],['scout','Scout'],['wall','Market wall'],['record','Track record'],['lab','Strategy lab'],['india','India']];
const rail=el('nav','rail');rail.setAttribute('aria-label','Sections');
const rb=el('div','rbrand');rb.innerHTML='<span class="brand">APEX//CORE</span><small>Research terminal</small>';rail.append(rb);
const rl=el('div','rlist');rail.append(rl);
const rf=el('div','rfoot');rf.innerHTML='Research only. Not financial advice. You place every order yourself in Upstox.';rail.append(rf);
document.body.prepend(rail);document.body.classList.add('shell');
// top bar: search, market status, live chip, details menu
const oldBrand=bar.querySelector('.brand');if(oldBrand)oldBrand.classList.add('bbrand');
const det=el('div','det'),dbt=el('button','dbt','Details'),dpn=el('div','dpn');dbt.setAttribute('aria-expanded','false');dpn.hidden=true;det.append(dbt,dpn);
[...bar.querySelectorAll(':scope > .m')].forEach(n=>{if(n.id!=='b-mk')dpn.append(n)});['b-reg','b-age','b-al','b-help'].forEach(id=>{const n=$(id);if(n)dpn.append(n)});
dbt.onclick=e=>{e.stopPropagation();dpn.hidden=!dpn.hidden;dbt.setAttribute('aria-expanded',String(!dpn.hidden))};
document.addEventListener('click',e=>{if(!det.contains(e.target)){dpn.hidden=true;dbt.setAttribute('aria-expanded','false')}});
bar.append(det);const lb=$('b-live');if(lb)lb.classList.add('chip');

// ---------- Today screen panels ----------
const P=(cls,html)=>{const q=el('div','pn '+cls);q.dataset.tab='today';q.innerHTML=html;return q};
const pV=P('c12 vd','<div id="vd-a"></div><div class="vf" id="vd-f"></div><div class="vk" id="vd-k"></div>');
const pI=P('c12','<div class="ph"><h3>Your researched stocks</h3><span id="ig-t"></span><span class="sp"></span><span class="tip">Tap a stock for the full research</span></div><div class="ig" id="ig"></div>');
const pM=P('c8','<div class="ph"><h3>Market today</h3><span id="mk-t"></span></div><div class="mkw"><canvas id="mk-c" role="img" aria-label="How US stocks moved today"></canvas></div><div class="lg" id="mk-l"></div>');
const pS=P('c4','<div class="ph"><h3>Sectors</h3><span id="sx-t">Average move, tap to focus</span></div><div class="sx" id="sx"></div>');
const pO=P('c8','<div class="ph"><h3>Biggest movers</h3><span id="mv-t"></span></div><div class="mvs"><div><h4>Up the most</h4><div id="mv-u"></div></div><div><h4>Down the most</h4><div id="mv-d"></div></div></div>');
const pH=P('c4','<div class="ph"><h3>How far stocks moved</h3><span>Number of stocks</span></div><canvas id="hs-c" role="img" aria-label="Number of stocks by size of move"></canvas>');
grid.prepend(pV,pI,pM,pS,pO,pH);
// skeletons until the first render
$('ig').innerHTML='<div class="sk" style="height:150px"></div>'.repeat(5);

// ---------- views ----------
const tabOf=q=>{const h=id=>q.querySelector('#'+id);return h('fl')||h('cloud')||h('heat')?'none':h('ch')?'charts':h('sc')||h('er')?'scout':h('wl-u')?'wall':h('tr')?'record':h('lb')?'lab':h('in-heat')?'india':'research'};
let cur=LSg('view')||'today';if(!VIEWS.some(v=>v[0]===cur))cur='today';
function showTab(t){if(t==='deck')t='today';cur=t;LSs('view',t);[...grid.children].forEach(q=>{if(!q.classList.contains('pn'))return;const k=q.dataset.tab||(q.dataset.tab=tabOf(q));q.style.display=k===t?'':'none'});
 [...rl.children].forEach(b=>{const on=b.dataset.t===t;b.classList.toggle('on',on);b.setAttribute('aria-current',on?'page':'false')});window.scrollTo({top:0});dispatchEvent(new Event('resize'));if(t==='today')soon()}
VIEWS.forEach(([k,n])=>{const b=el('button',null,n);b.dataset.t=k;b.onclick=()=>showTab(k);rl.append(b)});window.showTab=showTab;
const openS=s=>{if(DS[s]){pick(s);showTab('research')}else if(window.pinStock)window.pinStock(s)};

// ---------- verdict ----------
function verdict(L){const R=[...C.dossiers].sort((a,b)=>RANK[a.verdict]-RANK[b.verdict]||b.conv-a.conv),buys=R.filter(d=>d.verdict==='BUY'),waits=R.filter(d=>d.verdict==='WATCH'),top=R[0];
 const A=$('vd-a');A.replaceChildren();const h=el('h1'),p=el('p');
 if(buys.length){h.innerHTML='';h.append(document.createTextNode(buys.length===1?'One buy today: ':buys.length+' buys today: '),Object.assign(el('i'),{textContent:buys.map(d=>d.n+' ('+d.s+')').join(', ')}));
  const d=buys[0];p.append(el('b',null,d.n+': '),document.createTextNode(first(d.ag.why)+' Exit at $'+exitOf(d).toFixed(2)+', target $'+tgtOf(d).toFixed(2)+'.'))}
 else{h.textContent='No buy today.';p.append(el('b',null,'Closest: '+top.n+' ('+top.s+'), '+(top.verdict==='WATCH'?'wait':'skip')+', '+top.conv.toFixed(1)+' out of 10. '),document.createTextNode(top.ag&&top.ag.flip?'It turns into a buy if: '+top.ag.flip.replace(/\.$/,'').replace(/^./,c=>c.toLowerCase())+'.':''))}
 A.append(h,p);
 const up=L.filter(a=>a.v>0).length,dn=L.filter(a=>a.v<0).length,F=$('vd-f');F.replaceChildren();
 [[String(buys.length),'Buy'],[String(waits.length),'Wait'],[String(R.length-buys.length-waits.length),'Skip']].forEach(([n,l])=>{const d=el('div');add(d,el('strong',null,n),el('span',null,l));F.append(d)});
 const K=$('vd-k');K.replaceChildren();const kv=(l,v,c)=>{const s=el('span');s.append(document.createTextNode(l+' '));const b=el('b',null,v);if(c)b.className=c;s.append(b);K.append(s)};
 kv('Market mood',typeof caution!=='undefined'&&caution?'cautious, trade sizes halved':'healthy',typeof caution!=='undefined'&&caution?'a':'g');
 kv('Stocks today',up+' up · '+dn+' down');kv('Last research run','cycle '+C.id+' · '+C.ranAt);kv('Stocks screened',String(C.universe))}

// ---------- researched stocks ----------
function ideas(){const G=$('ig');G.replaceChildren();const R=[...C.dossiers].sort((a,b)=>RANK[a.verdict]-RANK[b.verdict]||b.conv-a.conv);
 $('ig-t').textContent=R.length+' stocks, best first';
 R.forEach(d=>{const px=(LV.px[d.s]&&LV.px[d.s].p)||d.px,v=mv(d.s),ex=exitOf(d),tg=tgtOf(d),lo=Math.min(ex,px)*.985,hi=Math.max(tg,px)*1.015,X=q=>((q-lo)/(hi-lo)*100).toFixed(2)+'%';
  const c=el('div','ic');c.tabIndex=0;c.setAttribute('role','button');c.dataset.s=d.s;
  const t=el('div','t'),vt=el('span','vt '+(d.verdict==='BUY'?'b':d.verdict==='WATCH'?'w':'s'),VW[d.verdict]+' '+d.conv.toFixed(1));add(t,el('b',null,d.s),el('span','nm',d.n));if(window.PF&&PF.has(d.s))t.append(el('span','own','You own'));t.append(vt);
  const p=el('div','p'),pr=el('strong',null,'$'+px.toFixed(2));pr.dataset.px=d.s;const ch=el('em',v==null?'m':cls(v),v==null?'—':pct(v));add(p,pr,ch,el('small',null,'today'));
  const r=el('div','rb');r.innerHTML='<div class="ln"></div><div class="zx"></div><div class="zn"></div><i class="e"></i><i class="g"></i><i class="n"></i><span class="e"></span><span class="g"></span>';
  r.querySelector('.zx').style.cssText='left:'+X(ex)+';width:calc('+X(px)+' - '+X(ex)+')';r.querySelector('.zn').style.cssText='left:'+X(px)+';width:calc('+X(tg)+' - '+X(px)+')';
  r.querySelector('i.e').style.left=X(ex);r.querySelector('i.g').style.left=X(tg);r.querySelector('i.n').style.left=X(px);
  r.querySelector('span.e').textContent='Exit '+ex.toFixed(2);r.querySelector('span.g').textContent='Target '+tg.toFixed(2);
  r.title='Exit $'+ex.toFixed(2)+' · now $'+px.toFixed(2)+' · target $'+tg.toFixed(2);
  const w=el('div','why',d.verdict==='WATCH'&&d.ag.flip?'Waiting for: '+d.ag.flip.replace(/^./,q=>q.toLowerCase()):first(d.ag.why)||d.ag.one||'');
  add(c,t,p,r,w);c.onclick=()=>openS(d.s);c.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openS(d.s)}};G.append(c)})}

// ---------- today's 15-minute paths ----------
const slot=t=>{const d=new Date(new Date(t).toLocaleString('en-US',{timeZone:'America/New_York'}));return Math.floor((d.getHours()*60+d.getMinutes()-570)/15)};
async function fetchPaths(){const X=window.apx;if(!X||!X.ok()||pBusy||!SY.length)return;pBusy=true;
 try{const day=(window.__FAN&&window.__FAN.day)||X.nyd(Date.now()-36e5*30),start=new Date(Date.parse(day+'T13:00:00Z')).toISOString(),Pt={};let mx='';
  const grab=async i=>{let tok=null;do{const j=await X.api(X.DATA+'/bars?symbols='+SY.slice(i,i+200).map(s=>encodeURIComponent(X.toA(s))).join(',')+'&timeframe=15Min&start='+start+'&limit=10000&adjustment=split&feed=iex'+(tok?'&page_token='+encodeURIComponent(tok):''));
    for(const k in j.bars||{}){const s=X.fromA(k),a=Pt[s]||(Pt[s]=[]);for(const b of j.bars[k]){const d=X.nyd(b.t);if(d>mx)mx=d;a.push([d,slot(b.t),b.c])}}tok=j.next_page_token}while(tok)};
  const jobs=[];for(let i=0;i<SY.length;i+=200)jobs.push(grab(i));await Promise.all(jobs);
  const out={};for(const s in Pt){const o=LV.px[s];if(!o||!o.pc)continue;const v=new Array(26).fill(null);for(const b of Pt[s])if(b[0]===mx&&b[1]>=0&&b[1]<26)v[b[1]]=+((b[2]/o.pc-1)*100).toFixed(2);let last=null;for(let i=0;i<26;i++){if(v[i]==null)v[i]=last;else last=v[i]}if(last!=null)out[s]=v}
  if(Object.keys(out).length>50){PATH=out;pDay=mx}pAt=Date.now()}catch(e){}pBusy=false;render()}

// ---------- market chart ----------
const q=(a,p)=>{if(!a.length)return 0;const i=(a.length-1)*p,l=Math.floor(i),h=Math.ceil(i);return a[l]+(a[h]-a[l])*(i-l)};
function canvas(id,H){const cv=$(id),W=cv.clientWidth,dpr=Math.min(2,window.devicePixelRatio||1);if(W<120)return null;cv.width=W*dpr;cv.height=H*dpr;cv.style.height=H+'px';const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,W,H);return {x,W,H}}
function labelsRight(x,items,xr,top,bot){items.sort((a,b)=>a.y-b.y);for(let i=1;i<items.length;i++)if(items[i].y-items[i-1].y<14)items[i].y=items[i-1].y+14;const over=items.length?items[items.length-1].y-bot:0;if(over>0)for(let i=items.length-1;i>=0;i--){items[i].y-=over;if(i&&items[i].y-items[i-1].y>=14)break}
 for(const it of items){x.strokeStyle=it.c;x.globalAlpha=.5;x.lineWidth=1;x.beginPath();x.moveTo(it.x0,it.y0);x.lineTo(xr+4,it.y);x.stroke();x.globalAlpha=1;x.fillStyle=it.c;x.font='700 11.5px '+FU;x.textAlign='left';x.fillText(it.s,xr+8,it.y);const w=x.measureText(it.s).width;x.font='500 11px '+FN;x.fillStyle=it.vc;x.fillText(pct(it.v),xr+12+w,it.y);hits.push([xr,it.y-8,120,16,it.s])}}
function market(L){const sm=innerWidth<900,c=canvas('mk-c',sm?300:380);if(!c)return;const {x,W,H}=c;hits=[];x.textBaseline='middle';
 const pool=sel?L.filter(a=>SEC[a.s]===sel):L,abs=pool.map(a=>Math.abs(a.v)).sort((p,r)=>p-r),rv=C.dossiers.map(d=>Math.abs(mv(d.s)||0)),cap=Math.max(2,Math.min(15,Math.ceil(Math.max(q(abs,.97),...rv)+.5))),padL=40,padR=sm?96:118,top=14,bot=H-26,xl=padL,xr=W-padR;
 const Y=v=>top+(cap-Math.max(-cap,Math.min(cap,v)))/(2*cap)*(bot-top);
 // grid
 x.font='400 10.5px '+FN;x.textAlign='right';const stp=cap<=3?1:cap<=6?2:cap<=10?3:4;for(let v=-Math.floor(cap/stp)*stp;v<=cap;v+=stp){x.strokeStyle=v===0?'rgba(236,232,225,.28)':'rgba(255,255,255,.05)';x.lineWidth=1;x.setLineDash(v===0?[3,3]:[]);x.beginPath();x.moveTo(xl,Y(v));x.lineTo(xr,Y(v));x.stroke();x.setLineDash([]);x.fillStyle=MUT;x.fillText((v>0?'+':v<0?'−':'')+Math.abs(v)+'%',xl-6,Y(v))}
 const L2=$('mk-l');L2.replaceChildren();const leg=(c2,t)=>{const s=el('span'),i=el('i');i.style.background=c2;s.append(i,document.createTextNode(t));L2.append(s)};
 const items=[];
 if(PATH){const live=window.apx&&window.apx.isExt()&&pDay===window.apx.nyd(Date.now()),nowS=live?Math.max(0,Math.min(25,slot(Date.now()))):25,XS=i=>xl+(i+1)/26*(xr-xl);
  const S=pool.map(a=>a.s).filter(s=>PATH[s]);const B=[];for(let i=0;i<=nowS;i++){const a=S.map(s=>PATH[s][i]).filter(v=>v!=null).sort((p,r)=>p-r);B.push([q(a,.1),q(a,.25),q(a,.5),q(a,.75),q(a,.9)])}
  const band=(lo,hi,f)=>{x.fillStyle=f;x.beginPath();x.moveTo(xl,Y(0));B.forEach((b,i)=>x.lineTo(XS(i),Y(b[hi])));for(let i=B.length-1;i>=0;i--)x.lineTo(XS(i),Y(B[i][lo]));x.closePath();x.fill()};
  band(0,4,'rgba(150,158,172,.10)');band(1,3,'rgba(150,158,172,.16)');
  x.strokeStyle=TXT;x.lineWidth=1.6;x.beginPath();x.moveTo(xl,Y(0));B.forEach((b,i)=>x.lineTo(XS(i),Y(b[2])));x.stroke();
  for(const d of C.dossiers){const pa=PATH[d.s];if(!pa)continue;const col=d.verdict==='BUY'?'rgb('+UP+')':d.verdict==='WATCH'?GOLD:'rgba(170,176,186,.75)';x.strokeStyle=col;x.lineWidth=d.verdict==='REJECTED'?1:1.4;x.beginPath();x.moveTo(xl,Y(0));let lx=xl,ly=Y(0);for(let i=0;i<=nowS;i++)if(pa[i]!=null){lx=XS(i);ly=Y(pa[i]);x.lineTo(lx,ly)}x.stroke();
   const v=mv(d.s);if(v!=null&&(!sel||SEC[d.s]===sel||true))items.push({s:d.s,y:ly,y0:ly,x0:lx,c:col,v,vc:v>=0?'rgb('+UP+')':'rgb('+DN+')'})}
  const md=B[B.length-1][2];items.push({s:'Typical',y:Y(md),y0:Y(md),x0:XS(B.length-1),c:TXT,v:md,vc:md>=0?'rgb('+UP+')':'rgb('+DN+')'});
  x.font='400 10.5px '+FN;x.fillStyle=MUT;x.textAlign='center';[[0,'9:30'],[6,'11:00'],[12,'12:30'],[18,'2:00'],[25,'4:00 ET']].forEach(([i,t])=>x.fillText(t,i?XS(i):xl,H-9));
  leg(TXT,'Typical stock (middle of '+S.length+')');leg('rgba(150,158,172,.45)','Where half of all stocks were');leg('rgba(150,158,172,.22)','Where 8 in 10 were');leg(GOLD,'Your wait list');leg('rgba(170,176,186,.75)','Skipped');
  $('mk-t').textContent=(sel?SN[sel]+' only · ':'')+'every 15 minutes since the open'+(live?', live':'')}
 else{// no intraday paths: one dot per stock, one row per sector, placed by today's move
  const G={};pool.forEach(a=>{const k=SEC[a.s];if(SN[k])(G[k]=G[k]||[]).push(a)});const SL=Object.keys(G).map(k=>({k,a:G[k],avg:G[k].reduce((t,r)=>t+r.v,0)/G[k].length})).sort((a,b)=>b.avg-a.avg);
  const X=v=>xl+(Math.max(-cap,Math.min(cap,v))+cap)/(2*cap)*(xr-xl),rh=(bot-top)/Math.max(1,SL.length);
  // redraw grid vertically for this view
  x.clearRect(0,0,W,H);x.font='400 10.5px '+FN;x.textAlign='center';for(let v=-Math.floor(cap/stp)*stp;v<=cap;v+=stp){x.strokeStyle=v===0?'rgba(236,232,225,.28)':'rgba(255,255,255,.05)';x.setLineDash(v===0?[3,3]:[]);x.beginPath();x.moveTo(X(v),top);x.lineTo(X(v),bot);x.stroke();x.setLineDash([]);x.fillStyle=MUT;x.fillText((v>0?'+':v<0?'−':'')+Math.abs(v)+'%',X(v),H-9)}
  const lw=sm?78:96;x.textAlign='left';
  SL.forEach((g,i)=>{const yc=top+i*rh+rh/2;x.font='400 '+(sm?10.5:11.5)+'px '+FS;x.fillStyle='#c9c6bf';x.fillText(SN[g.k],4,yc);
   g.a.forEach(a=>{const j=((a.s.charCodeAt(0)*31+(a.s.charCodeAt(1)||7)*17+(a.s.charCodeAt(a.s.length-1)||3)*13)%100)/100-.5;x.fillStyle=a.v>=0?'rgba('+UP+',.55)':'rgba('+DN+',.55)';x.beginPath();x.arc(X(a.v),yc+j*rh*.62,1.8,0,7);x.fill()});
   x.strokeStyle=TXT;x.lineWidth=2;x.beginPath();x.moveTo(X(g.avg),yc-rh*.36);x.lineTo(X(g.avg),yc+rh*.36);x.stroke()});
  for(const d of C.dossiers){const v=mv(d.s),k=SEC[d.s],i=SL.findIndex(g=>g.k===k);if(v==null||i<0)continue;const yc=top+i*rh+rh/2,col=d.verdict==='BUY'?'rgb('+UP+')':d.verdict==='WATCH'?GOLD:'rgba(170,176,186,.9)';
   x.strokeStyle=col;x.lineWidth=1.6;x.beginPath();x.arc(X(v),yc,4,0,7);x.stroke();items.push({s:d.s,y:yc,y0:yc,x0:X(v)+4,c:col,v,vc:v>=0?'rgb('+UP+')':'rgb('+DN+')'})}
  leg('rgba(116,184,150,.7)','One dot per stock, by today\'s move');leg(TXT,'Sector average');leg(GOLD,'Your wait list (ringed)');leg('rgba(170,176,186,.9)','Skipped (ringed)');
  void lw;$('mk-t').textContent=(sel?SN[sel]+' only · ':'')+(LV.on?'live moves; connect for 15-minute paths':'moves at the last close · connect live for the day\'s paths')}
 labelsRight(x,items,xr,top,bot)}

// ---------- sectors, movers, distribution ----------
function sectors(L){const G={};L.forEach(a=>{const k=SEC[a.s];if(!SN[k])return;const g=G[k]||(G[k]={k,n:0,t:0,u:0});g.n++;g.t+=a.v;if(a.v>0)g.u++});
 const SL=Object.values(G).map(g=>(g.avg=g.t/g.n,g)).sort((a,b)=>b.avg-a.avg),mx=Math.max(.5,...SL.map(g=>Math.abs(g.avg))),S=$('sx');S.replaceChildren();
 SL.forEach(g=>{const r=el('div','sr'+(sel===g.k?' on':sel?' off':''));r.tabIndex=0;r.title=g.u+' of '+g.n+' rose';const b=el('div','sb'),i=el('i'),w=Math.abs(g.avg)/mx*50;i.style.cssText=g.avg>=0?'left:50%;width:'+w+'%':'left:'+(50-w)+'%;width:'+w+'%';b.append(i);
  add(r,el('span',null,SN[g.k]),b,el('b',cls(g.avg),pct(g.avg)));r.onclick=()=>{sel=sel===g.k?null:g.k;render()};r.onkeydown=e=>{if(e.key==='Enter')r.onclick()};S.append(r)});
 $('sx-t').textContent=sel?SN[sel]+' selected · tap again to clear':'Average move, tap to focus'}
function movers(L){const pool=sel?L.filter(a=>SEC[a.s]===sel):L,n=innerWidth<900?4:6,U=pool.filter(a=>a.v>0).slice(0,n),Dn=pool.filter(a=>a.v<0).slice(-n).reverse();
 const row=a=>{const r=el('div','mr');r.dataset.s=a.s;add(r,el('b',null,a.s),el('span',null,DS[a.s]?'Researched · '+VW[DS[a.s].verdict].toLowerCase():(SN[SEC[a.s]]||'')),el('em',cls(a.v),pct(a.v)));r.onclick=()=>openS(a.s);return r};
 $('mv-u').replaceChildren(...U.map(row));$('mv-d').replaceChildren(...Dn.map(row));$('mv-t').textContent=(sel?SN[sel]+' · ':'')+'tap to open a chart'}
function histo(L){const c=canvas('hs-c',innerWidth<900?170:208);if(!c)return;const {x,W,H}=c,pool=sel?L.filter(a=>SEC[a.s]===sel):L,B=[];for(let k=-5;k<=5;k++)B.push({k,n:0});
 pool.forEach(a=>{const k=Math.max(-5,Math.min(5,Math.round(a.v)));B[k+5].n++});const mx=Math.max(1,...B.map(b=>b.n)),bw=(W-8)/11,top=18,bot=H-22;x.textBaseline='alphabetic';
 B.forEach((b,i)=>{const h=(bot-top)*b.n/mx,x0=4+i*bw;x.fillStyle=b.k===0?'#5a5f67':'#474c54';x.fillRect(x0+3,bot-h,bw-6,h);x.font='500 10.5px '+FN;x.textAlign='center';x.fillStyle='#c9c6bf';if(b.n)x.fillText(String(b.n),x0+bw/2,bot-h-5);
  x.fillStyle=b.k>0?'rgb('+UP+')':b.k<0?'rgb('+DN+')':MUT;x.fillText(b.k===-5?'≤−5':b.k===5?'≥5':(b.k>0?'+':b.k<0?'−':'')+Math.abs(b.k),x0+bw/2,H-6)})}

function render(){const L=[];for(const s of SY){const v=mv(s);if(v!=null)L.push({s,v})}for(const d of C.dossiers)if(!SEC[d.s]){const v=mv(d.s);if(v!=null)L.push({s:d.s,v})}
 L.sort((a,b)=>b.v-a.v);verdict(L);if(cur!=='today')return;ideas();market(L);sectors(L);movers(L);histo(L)}
$('mk-c').onclick=e=>{const r=$('mk-c').getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;for(const h of hits)if(px>=h[0]&&px<=h[0]+h[2]&&py>=h[1]&&py<=h[1]+h[3]&&DS[h[4]]){openS(h[4]);return}};
let dt=0;function soon(){clearTimeout(dt);dt=setTimeout(render,120)}
const h0=window.heat;window.heat=function(){if(h0)h0();soon();const X=window.apx;if(X&&X.ok()&&LV.on&&(!PATH||(X.isExt()&&Date.now()-pAt>3e5))&&Date.now()-pAt>2e4)fetchPaths()};
const f0=window.onFan;window.onFan=function(){if(f0)f0();if(!PATH)fetchPaths()};
addEventListener('resize',soon);showTab(cur);render();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(render);

// ---------- sentence case for labels the older scripts write in capitals ----------
const KEEP=new Set('US S&P IEX NSE BSE SEC AI EPS RSI VIX ETF IST NY ET UTC API CEO CFO FDA GDP CPI FOMC OOS ATR EMA SMA P/E LTP NASDAQ NYSE IPO M&A USD INR ₹ PF ISIN Q1 Q2 Q3 Q4 SIP ADR OTC LIVE? PE'.split(' '));
const STOP=new Set('ON ALL IT A ARE NOW BE SO AN OR CAN FOR AT TO BY IN UP OUT ONE HAS GO ME DO KEY LOW HIGH BIG BEST PLAY LIFE FUN CAR WELL TRUE OPEN CASH EAT RUN SEE HE GOOD NEW NOT YOU WAIT BUY SKIP DAY DAYS TOP BACK LOVE HOME FAST REAL NICE TECH SAFE BOX MAIN RULE EDGE FLOW TAPE NEXT LAST PRICE RATE TALK WIN WORK CARE FIVE TEN GOLD IRON SNOW TELL SPOT CODE LINE LINK BAND PATH TIME YEAR MOVE STEP PLAN PICK LOVE SAVE ROCK COLD HOT WAVE SUN STAR BEAT CALM AIR FLY WOW CUT LAND SEA TREE NOTE ANY DOWN OF THE AND'.split(' '));
const TK=new Set([...SY.filter(s=>s.length>=3&&!STOP.has(s)),...C.dossiers.map(d=>d.s)]);
const MON={JAN:'Jan',FEB:'Feb',MAR:'Mar',APR:'Apr',MAY:'May',JUN:'Jun',JUL:'Jul',AUG:'Aug',SEP:'Sep',OCT:'Oct',NOV:'Nov',DEC:'Dec',MON:'Mon',TUE:'Tue',WED:'Wed',THU:'Thu',FRI:'Fri',SAT:'Sat',SUN:'Sun'};
const sc=s=>{let firstW=!/^[^A-Za-z]*\d/.test(s);return s.replace(/[A-Za-z][A-Za-z&'./-]*[A-Za-z0-9]|[A-Za-z]/g,w=>{const U=w.toUpperCase(),keep=w!==U||/\d/.test(w)||KEEP.has(U)||TK.has(U)||TK.has(U.replace(/[.'s]+$/,''));if(MON[U]&&w===U){firstW=false;return MON[U]}let o=keep?w:w.toLowerCase();if(firstW&&!keep)o=o.charAt(0).toUpperCase()+o.slice(1);firstW=false;return o})};
const SEL='h2 > span:first-child, h2 > span.m, .th, .kv, .lc > span:last-child, .tabs button, #b-mk, #b-age, .dpn .m, #b-al, #b-help, #lv label, #lv-m, .cc .rd, .ac b, .ac span.m, #tr-s span, #in-ix span, .rg span, .yr span, .lc b, button:not(.vt):not(.chip), #q, .dkl, #sc-t, #tr-t, #lb-t, #er-t, #ch-t, #cl-t, #ag-t, #nb-t, #d-h, #t-h, #c-rd, #lv span, span.th';
let busy=false;const pass=()=>{busy=false;document.querySelectorAll(SEL).forEach(e=>{if(e.closest('.rail,.vd,.ic,.ph,.sx,.mvs'))return;
 if(e.tagName==='INPUT'){const p=e.getAttribute('placeholder');if(p&&p===p.toUpperCase())e.setAttribute('placeholder',sc(p));return}
 for(const n of e.childNodes)if(n.nodeType===3){const t=n.nodeValue;if(/[A-Z]{2}/.test(t)&&t===t.toUpperCase()){const v=sc(t);if(v!==t)n.nodeValue=v}}})};
new MutationObserver(()=>{if(!busy){busy=true;requestAnimationFrame(pass)}}).observe(document.body,{subtree:true,childList:true,characterData:true});pass();
})();
