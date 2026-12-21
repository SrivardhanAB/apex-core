// pf.js: "My portfolio". Your real holdings and trades, and what your trading habits look like.
// Everything here is stored ONLY in this browser (localStorage), never in the public repository.
// Sources: a sync from Upstox done by Claude through the read-only Upstox link, or trades you add yourself.
// Pattern findings are descriptive. They need about 20 trades before they mean much, and they never change the safety rules.
(function(){
const KEY='apex.'+(/[?&]pftest/.test(location.search)?'pftest':'pf');
const load=()=>{try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&Array.isArray(v.t))return v}catch(e){}return {h:null,t:[],cash:null}};
let PFD=load();const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(PFD))}catch(e){}};
const SY=(window.SPHERE||'').split(',').filter(Boolean).map(e=>e.split(':')[0]),SEC={};SY.forEach((s,i)=>SEC[s]=(window.SECT||'')[i]||'X');
const SN={T:'Tech',F:'Financials',H:'Health',C:'Consumer',I:'Industrials',M:'Media & telecom',D:'Staples',E:'Energy',B:'Materials',R:'Real estate',U:'Utilities'};
const DS=Object.fromEntries(C.dossiers.map(d=>[d.s,d]));
const usd=v=>v==null||isNaN(v)?'—':(v<0?'−':'')+'$'+Math.abs(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const pct=v=>v==null||isNaN(v)?'—':(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1)+'%',cls=v=>v>0?'g':v<0?'r':'m';
const qf=q=>+q>=1?(+q).toFixed(+q%1?3:0):(+q).toFixed(4);
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'America/New_York'});
const OWN={};let BARS={},barsAt=0,busy=false;

// ---------- positions: last synced snapshot + trades made after it ----------
function positions(){const P={};const snapD=PFD.h&&PFD.h.d;
 if(PFD.h)for(const x of PFD.h.rows)P[x.s]={s:x.s,q:+x.q,cost:+x.q*+x.avg,lp:x.lp!=null?+x.lp:null};
 const tr=[...PFD.t].sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0);
 for(const x of tr){if(snapD&&x.d<=snapD&&x.src!=='manual-after')continue;const p=P[x.s]||(P[x.s]={s:x.s,q:0,cost:0,lp:null});const q=+x.q;
  if(x.side==='B'){p.q+=q;p.cost+=q*+x.px}else{const avg=p.q>0?p.cost/p.q:0;p.q=Math.max(0,p.q-q);p.cost=Math.max(0,p.cost-avg*q)}}
 return Object.values(P).filter(p=>p.q>1e-9).map(p=>{const o=(window.LV&&LV.px[p.s])||OWN[p.s]||{};const px=o.p||p.lp,pc=o.pc;p.avg=p.cost/p.q;p.px=px;p.val=px!=null?px*p.q:null;p.pnl=p.val!=null?p.val-p.cost:null;p.pnlP=p.val!=null&&p.cost?(p.val/p.cost-1)*100:null;p.day=px!=null&&pc?(px-pc)*p.q:null;p.dayP=px!=null&&pc?(px/pc-1)*100:null;p.live=!!o.p;return p}).sort((a,b)=>(b.val||b.cost)-(a.val||a.cost))}
window.PF={has:s=>positions().some(p=>p.s===s),
 // Claude calls this after reading your Upstox account. rows: [{s,q,avg,lp}], trades: [{d,s,side,q,px}]
 importSnapshot(o){PFD.h={d:o.d||today(),at:new Date().toISOString(),src:o.src||'Upstox',rows:o.rows||[]};if(o.cash!=null)PFD.cash=+o.cash;
  for(const t of o.trades||[]){const id=t.id||[t.d,t.s,t.side,t.q,t.px].join('|');if(!PFD.t.some(x=>x.id===id))PFD.t.push({id,d:t.d,s:t.s,side:t.side,q:+t.q,px:+t.px,why:t.why||'',src:t.src||'Upstox'})}
  save();BARS={};render();return {holdings:PFD.h.rows.length,trades:PFD.t.length}},
 addTrades(list){for(const t of list){const id=t.id||[t.d,t.s,t.side,t.q,t.px].join('|');if(!PFD.t.some(x=>x.id===id))PFD.t.push({id,d:t.d,s:t.s.toUpperCase(),side:t.side,q:+t.q,px:+t.px,why:t.why||'',src:t.src||'manual'})}save();BARS={};render();return PFD.t.length},
 data:()=>JSON.parse(JSON.stringify(PFD))};

// ---------- prices for holdings outside the tracked list ----------
async function prices(){const X=window.apx;if(!X||!X.ok())return;const need=positions().map(p=>p.s).filter(s=>!(window.LV&&LV.px[s]&&LV.px[s].p));if(!need.length)return;
 try{const j=await X.api(X.DATA+'/snapshots?feed=iex&symbols='+need.map(s=>encodeURIComponent(X.toA(s))).join(',')),m=j.snapshots||j;
  for(const k in m){const v=m[k];if(!v)continue;const lt=v.latestTrade,db=v.dailyBar,pb=v.prevDailyBar;let pc=pb&&pb.c;if(lt&&db&&X.nyd(lt.t)>X.nyd(db.t))pc=db.c;OWN[X.fromA(k)]={p:(lt&&lt.p)||(db&&db.c),pc}}}catch(e){}}

// ---------- daily bars around your trades (for the pattern checks) ----------
async function bars(){const X=window.apx;if(!X||!X.ok()||busy||!PFD.t.length)return;if(Object.keys(BARS).length&&Date.now()-barsAt<36e5)return;busy=true;
 try{const syms=[...new Set([...PFD.t.map(t=>t.s),'SPY'])],first=PFD.t.map(t=>t.d).sort()[0],start=new Date(Date.parse(first)-20*864e5).toISOString().slice(0,10),B={};let tok=null;
  do{const j=await X.api(X.DATA+'/bars?symbols='+syms.map(s=>encodeURIComponent(X.toA(s))).join(',')+'&timeframe=1Day&start='+start+'&limit=10000&adjustment=split&feed=iex'+(tok?'&page_token='+encodeURIComponent(tok):''));
   for(const k in j.bars||{}){const a=B[X.fromA(k)]||(B[X.fromA(k)]=[]);for(const b of j.bars[k])a.push([X.nyd(b.t),b.c])}tok=j.next_page_token}while(tok);BARS=B;barsAt=Date.now()}catch(e){}busy=false;render()}
const idx=(a,d)=>{let i=a.findIndex(b=>b[0]>=d);return i<0?a.length-1:i};
const ret=(s,d,n)=>{const a=BARS[s];if(!a||!a.length)return null;const i=idx(a,d),j=i+n;if(j>=a.length||i<0)return null;return (a[j][1]/a[i][1]-1)*100};
const before=(s,d,n)=>{const a=BARS[s];if(!a||!a.length)return null;const i=idx(a,d)-1,j=i-n;if(j<0||i<0)return null;return (a[i][1]/a[j][1]-1)*100};

// ---------- what your trades say about you ----------
function patterns(pos){const T=[...PFD.t].sort((a,b)=>a.d<b.d?-1:1),buys=T.filter(t=>t.side==='B'),sells=T.filter(t=>t.side==='S'),F=[],n=T.length;
 const conf=k=>k>=20?'Reliable':k>=8?'Early sign':'Too few trades yet';
 // round trips (first in, first out)
 const lots={},closed=[];for(const t of T){const L=lots[t.s]||(lots[t.s]=[]);if(t.side==='B')L.push({q:+t.q,px:+t.px,d:t.d});else{let q=+t.q;while(q>1e-9&&L.length){const l=L[0],m=Math.min(q,l.q);closed.push({s:t.s,r:(t.px/l.px-1)*100,days:Math.max(0,(Date.parse(t.d)-Date.parse(l.d))/864e5),usd:m*(t.px-l.px)});l.q-=m;q-=m;if(l.q<=1e-9)L.shift()}}}
 if(closed.length){const w=closed.filter(c=>c.r>0),l=closed.filter(c=>c.r<=0),av=a=>a.reduce((x,y)=>x+y,0)/a.length;
  F.push({h:'Winners vs losers',v:Math.round(w.length/closed.length*100)+'% of closed trades won',d:'Average win '+(w.length?pct(av(w.map(c=>c.r))):'—')+', average loss '+(l.length?pct(av(l.map(c=>c.r))):'—')+', held '+Math.round(av(closed.map(c=>c.days)))+' days on average.'+(w.length&&l.length&&Math.abs(av(l.map(c=>c.r)))>av(w.map(c=>c.r))?' Your losses are bigger than your wins: you may be holding losers too long or selling winners too soon.':''),k:closed.length})}
 // what happened right before you bought
 const tagged=buys.map(b=>({b,pre:before(b.s,b.d,5),post:ret(b.s,b.d,10),spy:ret('SPY',b.d,10)})).filter(x=>x.pre!=null);
 if(tagged.length){const ch=tagged.filter(x=>x.pre>=3),dp=tagged.filter(x=>x.pre<=-3),av=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null,aft=a=>av(a.filter(x=>x.post!=null).map(x=>x.post));
  F.push({h:'When you buy',v:Math.round(ch.length/tagged.length*100)+'% after a rise, '+Math.round(dp.length/tagged.length*100)+'% after a fall',d:'A rise or fall means 3% or more in the 5 days before your buy. 10 days later: after-rise buys '+pct(aft(ch))+', after-fall buys '+pct(aft(dp))+' on average.',k:tagged.length})}
 // did your buys beat simply buying the S&P 500?
 const vs=tagged.filter(x=>x.post!=null&&x.spy!=null);if(vs.length){const e=vs.reduce((t,x)=>t+(x.post-x.spy),0)/vs.length;F.push({h:'Your picks vs the S&P 500',v:pct(e)+' per buy over 10 days',d:'How much your buys gained or lost compared with buying the S&P 500 on the same day, 10 trading days later.',k:vs.length})}
 // did you sell too early?
 const sl=sells.map(s=>ret(s.s,s.d,20)).filter(v=>v!=null);if(sl.length){const up=sl.filter(v=>v>5).length,a=sl.reduce((x,y)=>x+y,0)/sl.length;F.push({h:'After you sell',v:pct(a)+' move in the next 20 days',d:up+' of '+sl.length+' sells kept rising more than 5% afterwards.'+(a>3?' You tend to sell too early.':a<-3?' Your exits are well timed.':''),k:sl.length})}
 // concentration and style
 const tot=pos.reduce((t,p)=>t+(p.val||p.cost),0);if(pos.length&&tot){const top=pos[0],w=(top.val||top.cost)/tot*100,S={};pos.forEach(p=>{const k=SN[SEC[p.s]]||'Other';S[k]=(S[k]||0)+(p.val||p.cost)});const ts=Object.entries(S).sort((a,b)=>b[1]-a[1])[0];
  F.push({h:'Concentration',v:top.s+' is '+w.toFixed(0)+'% of your portfolio',d:pos.length+' holdings. Biggest sector: '+ts[0]+' at '+(ts[1]/tot*100).toFixed(0)+'%.'+(w>25?' One stock carries most of your risk; the terminal\'s own rule caps one stock at 10%.':''),k:pos.length,always:true})}
 if(buys.length){const tk=buys.map(b=>b.q*b.px).sort((a,b)=>a-b),md=tk[Math.floor(tk.length/2)];F.push({h:'Trade size',v:'Typical buy '+usd(md),d:buys.length+' buys, '+sells.length+' sells logged since '+T[0].d+'.',k:n,always:true})}
 return F.map(f=>(f.c=f.always?'':conf(f.k),f))}

// ---------- page ----------
const st=document.createElement('style');st.textContent=`
.pfs{display:flex;flex-wrap:wrap;gap:18px 34px;align-items:flex-end}.pfs div{display:flex;flex-direction:column;gap:3px}.pfs span{font:400 12px var(--f);color:var(--m)}.pfs strong{font:500 24px/1 var(--fn);color:var(--t)}.pfs strong.g{color:var(--g)}.pfs strong.r{color:var(--r)}
.pfs .sp{flex:1}.pfb{display:flex;gap:8px;flex-wrap:wrap}.pfn{font:400 12.5px/1.5 var(--f);color:var(--m);margin-top:12px}
.pft{width:100%;border-collapse:collapse;font:400 12.5px var(--f)}.pft th{font:500 11.5px var(--f);color:var(--m);text-align:right;padding:6px 8px;border-bottom:1px solid var(--l)}.pft th:first-child,.pft td:first-child{text-align:left}
.pft td{padding:8px;text-align:right;border-bottom:1px solid rgba(255,255,255,.05);font-family:var(--fn);color:#d5d2cb}.pft td b{font:700 13px var(--fu);color:var(--t)}.pft td small{display:block;font:400 11px var(--f);color:var(--m)}.pft tr:hover td{background:rgba(255,255,255,.03)}
.pft td.g{color:var(--g)}.pft td.r{color:var(--r)}.pft td.m{color:var(--m)}#pf-a .sb::before{display:none}.pfw{overflow-x:auto}.pfp{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px}.pfc{background:#161a20;border:1px solid rgba(255,255,255,.06);border-radius:6px;padding:12px 13px}
.pfc h4{font:500 12px var(--f);color:var(--m);margin:0 0 6px;display:flex;justify-content:space-between;gap:8px}.pfc h4 i{font-style:normal;font-size:11px;color:#a3a7ae}.pfc h4 i.lo{color:var(--a)}.pfc strong{display:block;font:500 16px/1.3 var(--f);color:var(--t);margin-bottom:6px}.pfc p{font:400 12.5px/1.5 var(--f);color:#b9b6af;margin:0}
.pff{display:grid;grid-template-columns:120px 90px 70px 90px 90px 1fr auto;gap:8px;align-items:end;margin-bottom:12px}.pff label{display:flex;flex-direction:column;gap:4px;font:400 11.5px var(--f);color:var(--m)}.pff input,.pff select{padding:6px 8px;font:400 13px var(--f)!important;border-radius:5px}
.pfe{font:400 13px/1.6 var(--f);color:var(--m);padding:8px 0}
@media(max-width:900px){.pff{grid-template-columns:1fr 1fr}.pfs strong{font-size:20px}}`;document.head.append(st);
const grid=document.querySelector('.grid'),mk=(c,h)=>{const q=el('div','pn '+c);q.dataset.tab='portfolio';q.innerHTML=h;return q};
const pS=mk('c12','<div class="ph"><h3>My portfolio</h3><span id="pf-src"></span></div><div class="pfs" id="pf-sum"></div><div class="pfn" id="pf-note"></div>');
const pH=mk('c8','<div class="ph"><h3>Holdings</h3><span id="pf-ht"></span></div><div class="pfw"><table class="pft" id="pf-h"></table></div>');
const pA=mk('c4','<div class="ph"><h3>Where your money is</h3><span>By sector</span></div><div class="sx" id="pf-a"></div>');
const pP=mk('c12','<div class="ph"><h3>Your patterns</h3><span>What your own trades say about how you trade</span></div><div class="pfp" id="pf-p"></div>');
const pT=mk('c12','<div class="ph"><h3>Trade log</h3><span id="pf-tt"></span></div>'
 +'<div class="pff"><label>Date<input type="date" id="pf-d"></label><label>Stock<input id="pf-s" placeholder="NVDA" autocomplete="off"></label><label>Action<select id="pf-sd"><option value="B">Buy</option><option value="S">Sell</option></select></label>'
 +'<label>Shares<input id="pf-q" inputmode="decimal" placeholder="0.25"></label><label>Price $<input id="pf-x" inputmode="decimal" placeholder="180.50"></label><label>Why (optional)<input id="pf-w" placeholder="dip, news, tip, research call…"></label><button id="pf-add">Add trade</button></div>'
 +'<div class="pfw"><table class="pft" id="pf-t"></table></div><div class="pfb" style="margin-top:12px"><button id="pf-exp">Download backup</button><label class="chip" style="cursor:pointer">Restore backup<input type="file" id="pf-imp" accept=".json" hidden></label></div>');
const anchor=[...grid.children].find(q=>q.dataset&&q.dataset.tab&&q.dataset.tab!=='today');grid.insertBefore(pS,anchor||null);[pH,pA,pP,pT].forEach(p=>grid.insertBefore(p,anchor||null));
$('pf-d').value=today();
$('pf-add').onclick=()=>{const s=$('pf-s').value.trim().toUpperCase(),q=+$('pf-q').value,x=+$('pf-x').value,d=$('pf-d').value;if(!s||!(q>0)||!(x>0)||!d){$('pf-tt').textContent='Fill in stock, shares and price';return}
 PF.addTrades([{d,s,side:$('pf-sd').value,q,px:x,why:$('pf-w').value.trim(),src:PFD.h&&d<=PFD.h.d?'manual':'manual-after'}]);['pf-s','pf-q','pf-x','pf-w'].forEach(i=>$(i).value='')};
$('pf-exp').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(PFD,null,1)],{type:'application/json'}));a.download='portfolio-backup-'+today()+'.json';a.click()};
$('pf-imp').onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{const v=JSON.parse(t);if(v&&Array.isArray(v.t)){PFD=v;save();render()}}).catch(()=>{})};

function render(){if(!$('pf-sum'))return;const pos=positions(),tot=pos.reduce((t,p)=>t+(p.val!=null?p.val:p.cost),0),cost=pos.reduce((t,p)=>t+p.cost,0),day=pos.reduce((t,p)=>t+(p.day||0),0),hasDay=pos.some(p=>p.day!=null);
 const S=$('pf-sum');S.replaceChildren();const k=(l,v,c)=>{const d=el('div');add(d,el('span',null,l),el('strong',c||null,v));S.append(d)};
 if(!pos.length&&!PFD.t.length){S.append(el('div','pfe','No portfolio yet. Once Upstox is connected, say "sync my portfolio" in the chat and Claude fills this in. You can also add trades yourself in the trade log below.'))}
 else{k('Value',usd(tot));k('Total gain',usd(tot-cost)+' · '+pct(cost?(tot/cost-1)*100:null),cls(tot-cost));if(hasDay)k('Today',usd(day),cls(day));k('Holdings',String(pos.length));if(PFD.cash!=null)k('Cash',usd(PFD.cash))}
 $('pf-src').textContent=PFD.h?'Last synced from '+PFD.h.src+' · '+new Date(PFD.h.at).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'Not synced yet';
 $('pf-note').textContent='Stored only in this browser. Download a backup to move it to your phone. Prices are '+(pos.some(p=>p.live)?'live':'as of the last sync')+'.';
 const H=$('pf-h');H.innerHTML='<tr><th>Stock</th><th>Shares</th><th>Avg cost</th><th>Price</th><th>Value</th><th>Gain</th><th>Today</th><th>Weight</th></tr>';
 pos.forEach(p=>{const r=el('tr'),c=(t,x)=>{const d=el('td',x||null);if(t instanceof Node)d.append(t);else d.textContent=t;r.append(d)};const nm=el('span');nm.append(el('b',null,p.s));const sub=DS[p.s]?'Researched · '+VW[DS[p.s].verdict].toLowerCase():(SN[SEC[p.s]]||'');nm.append(el('small',null,sub));
  c(nm);c(qf(p.q));c(usd(p.avg));c(usd(p.px));c(usd(p.val));c(pct(p.pnlP),cls(p.pnl));c(p.dayP!=null?pct(p.dayP):'—',p.dayP!=null?cls(p.dayP):'m');c(tot?((p.val!=null?p.val:p.cost)/tot*100).toFixed(0)+'%':'—');r.style.cursor='pointer';r.onclick=()=>{if(DS[p.s]){pick(p.s);showTab('research')}else if(window.pinStock)window.pinStock(p.s)};H.append(r)});
 $('pf-ht').textContent=pos.length?pos.length+' stocks, biggest first':'';
 const A=$('pf-a');A.replaceChildren();const G={};pos.forEach(p=>{const k=SN[SEC[p.s]]||'Other';G[k]=(G[k]||0)+(p.val!=null?p.val:p.cost)});Object.entries(G).sort((a,b)=>b[1]-a[1]).forEach(([k,v])=>{const r=el('div','sr'),b=el('div','sb'),i=el('i');i.style.cssText='left:0;width:'+(v/tot*100)+'%';b.append(i);add(r,el('span',null,k),b,el('b','m',(v/tot*100).toFixed(0)+'%'));A.append(r)});
 const P=$('pf-p');P.replaceChildren();const F=patterns(pos);
 if(!F.length)P.append(el('div','pfe','Patterns appear once there are trades to study. They need about 20 trades before they mean much.'));
 F.forEach(f=>{const c=el('div','pfc'),h=el('h4');h.append(document.createTextNode(f.h));if(f.c)h.append(el('i',f.c==='Reliable'?'':'lo',f.c));add(c,h,el('strong',null,f.v),el('p',null,f.d));P.append(c)});
 if(PFD.t.length&&!Object.keys(BARS).length)P.append(el('div','pfe',window.apx&&window.apx.ok()?'Checking prices around your trades…':'Connect live prices to measure what happened before and after each trade.'));
 const T=$('pf-t');T.innerHTML='<tr><th>Date</th><th>Stock</th><th>Action</th><th>Shares</th><th>Price</th><th>Amount</th><th>Why</th><th></th></tr>';
 [...PFD.t].sort((a,b)=>a.d<b.d?1:-1).forEach(t=>{const r=el('tr');[t.d,t.s,t.side==='B'?'Buy':'Sell',qf(t.q),usd(t.px),usd(t.q*t.px),t.why||''].forEach((v,i)=>{const d=el('td',i===2?(t.side==='B'?'g':'r'):null,v);if(i===6)d.style.fontFamily='var(--f)';r.append(d)});
  const x=el('td'),b=el('button',null,'Remove');b.onclick=()=>{PFD.t=PFD.t.filter(q=>q!==t);save();BARS={};render()};x.append(b);r.append(x);T.append(r)});
 $('pf-tt').textContent=PFD.t.length+' trades logged'}

render();prices().then(render);bars();
let v0='today';try{v0=localStorage.getItem('apex.view')||'today'}catch(e){}if(window.showTab)showTab(v0);
setInterval(()=>{if(document.hidden)return;prices().then(render);bars()},30000);
const h0=window.heat;window.heat=function(){if(h0)h0();if(pS.style.display!=='none')render()};
})();
