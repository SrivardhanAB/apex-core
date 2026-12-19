// live.js: live prices (Alpaca free IEX feed), stock search, pinned charts, agent room, daily brief.
// Loaded after the main script and uses its globals (C, E, S, LV, cur, pick, chart, heat, tape ...).
// The data key is typed by the owner into the page and kept only in that browser's storage. It is never in this repository.
(function(){
const LS={get(k){try{return localStorage.getItem('apex.'+k)}catch(e){return null}},set(k,v){try{v==null?localStorage.removeItem('apex.'+k):localStorage.setItem('apex.'+k,v)}catch(e){}}};
const DATA='https://data.alpaca.markets/v2/stocks',WSU='wss://stream.data.alpaca.markets/v2/iex',ASSETS=['https://paper-api.alpaca.markets','https://api.alpaca.markets'];
const toA=s=>s.replace('-','.'),fromA=s=>s.replace('.','-'),nyd=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'America/New_York'});
let KEY=LS.get('k'),SEC=LS.get('s'),state='',blocked=false,ws=null,wsState='off',subbed=[],cap=30,retry=0,heatSet=0;
const api=async u=>{const r=await fetch(u,{headers:{'APCA-API-KEY-ID':KEY,'APCA-API-SECRET-KEY':SEC}});if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;throw e}return r.json()};
const AG=window.AGENTS||{},SPH=window.__SPH||[],SI=Object.fromEntries(SPH.map(p=>[p.s,p])),DS=Object.fromEntries(C.dossiers.map(d=>[d.s,d]));
const NM=Object.fromEntries([...C.radar.map(r=>[r[0],r[1]]),...C.dossiers.map(d=>[d.s,d.n]),['SPY','S&P 500 ETF']]);
const UNI=[...new Set([...C.dossiers.map(d=>d.s),...C.radar.map(r=>r[0]),'SPY',...C.heat.split(';').map(x=>x.split(',')[0]),...SPH.map(p=>p.s)])];
const nyNow=()=>{const n=new Date(new Date().toLocaleString('en-US',{timeZone:'America/New_York'}));return {d:n.getDay(),m:n.getHours()*60+n.getMinutes()}};
const isExt=()=>{const t=nyNow();return t.d>=1&&t.d<=5&&t.m>=240&&t.m<1200};
const MON=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const tm=s=>{const m=/(\d{4})-(\d\d)-(\d\d) (?:[\d:]+–)?([\d:]+)/.exec(s||'');return m?+m[3]+' '+MON[m[2]-1]+' '+m[4]+' IST':'—'};

// ---------- live price store and painting ----------
const dirty=new Set(),cards={};let pt=0,lastChart=0;
function setPx(s,p,pc,t){if(!(p>0))return;const o=LV.px[s]||(LV.px[s]={});if(o.p&&p!==o.p)o.dir=p>o.p?1:-1;o.p=p;if(pc>0)o.pc=pc;if(t)LV.last=Math.max(LV.last||0,t);dirty.add(s);if(!pt)pt=setTimeout(paint,250)}
function paint(){pt=0;for(const s of dirty){const o=LV.px[s],t=o.p.toFixed(2);
  document.querySelectorAll('[data-px="'+s+'"]').forEach(e=>{if(e.textContent===t)return;e.textContent=t;if(o.dir){e.classList.remove('fu','fd');e.classList.add(o.dir>0?'fu':'fd');clearTimeout(e._f);e._f=setTimeout(()=>e.classList.remove('fu','fd'),600)}});
  const d1=LV.d1(s);if(d1!=null){document.querySelectorAll('[data-ch="'+s+'"]').forEach(e=>{e.textContent=sg(d1)+'%';e.className=cl(d1)});const p=SI[s];if(p){p.d1=d1;p.len=Math.min(.42,Math.abs(d1)*.035)}}
  if(cards[s])cards[s].tick(o.p)}
 if(dirty.has(cur)&&Date.now()-lastChart>3000){lastChart=Date.now();chart()}
 dirty.clear()}

// ---------- snapshots (all tracked stocks, once a minute) ----------
async function poll(list){for(let i=0;i<list.length;i+=150){const j=await api(DATA+'/snapshots?feed=iex&symbols='+list.slice(i,i+150).map(s=>encodeURIComponent(toA(s))).join(',')),m=j.snapshots||j;
  for(const k in m){const v=m[k];if(!v)continue;const lt=v.latestTrade,db=v.dailyBar,pb=v.prevDailyBar,p=(lt&&lt.p)||(db&&db.c);let pc=pb&&pb.c;if(lt&&db&&nyd(lt.t)>nyd(db.t))pc=db.c;setPx(fromA(k),p,pc,lt&&Date.parse(lt.t))}}}
function fail(e){if(e&&(e.status===401||e.status===403)){state='bad';$('lv-m').textContent='KEY REJECTED. CHECK BOTH VALUES.';$('lv').hidden=false}else if(e&&!e.status){blocked=true}tag()}
async function fullPoll(){if(!KEY||state==='bad')return;try{await poll([...new Set([...UNI,...pins.map(p=>p.s)])]);blocked=false;if(!LV.on){LV.on=true;$('lv').hidden=true}if(!heatSet){heatSet=1;$('f-heat').value='1'}heat();tape();live();tag()}catch(e){fail(e)}}
setInterval(()=>{if(KEY&&isExt())fullPoll()},60000);
setInterval(()=>{if(KEY&&state!=='bad'&&wsState==='busy'&&isExt())poll(watch()).catch(()=>{})},5000);

// ---------- streaming (up to 30 stocks tick by tick) ----------
function watch(){return [...new Set([cur,...pins.map(p=>p.s),'SPY',...C.dossiers.map(d=>d.s),...C.radar.map(r=>r[0])])].slice(0,cap)}
function sub(){if(!ws||ws.readyState!==1||wsState!=='on')return;const want=watch().map(toA),drop=subbed.filter(s=>!want.includes(s)),more=want.filter(s=>!subbed.includes(s));
 if(drop.length)ws.send(JSON.stringify({action:'unsubscribe',trades:drop}));if(more.length)ws.send(JSON.stringify({action:'subscribe',trades:more}));subbed=want;tag()}
function wsOpen(){if(!KEY||state==='bad')return;try{if(ws)ws.close()}catch(e){}let w;try{w=ws=new WebSocket(WSU)}catch(e){blocked=true;tag();return}wsState='wait';subbed=[];tag();
 w.onmessage=ev=>{let a;try{a=JSON.parse(ev.data)}catch(e){return}for(const m of [].concat(a)){
   if(m.T==='success'&&m.msg==='connected')w.send(JSON.stringify({action:'auth',key:KEY,secret:SEC}));
   else if(m.T==='success'&&m.msg==='authenticated'){retry=0;wsState='on';sub()}
   else if(m.T==='t')setPx(fromA(m.S),m.p,null,Date.parse(m.t));
   else if(m.T==='error'){if(m.code===402||m.code===401){state='bad';fail({status:401})}else if(m.code===406){wsState='busy';tag()}else if(m.code===405&&cap>10){cap-=5;subbed=[];sub()}}}};
 w.onclose=()=>{if(ws!==w||!KEY||state==='bad'||wsState==='busy')return;wsState='wait';tag();setTimeout(wsOpen,Math.min(30000,2000*2**retry++))}}
function tag(){const b=$('b-live');let t='CONNECT LIVE',c='';
 if(KEY){if(state==='bad'){t='KEY REJECTED';c='r'}else if(blocked){t='FEED BLOCKED ON THIS PAGE';c='a'}else if(wsState==='on'){t=isExt()?'LIVE · '+subbed.length+' STREAMING':'LIVE LINK ON · MARKET CLOSED';c='g'}else if(wsState==='busy'){t='LIVE ON ANOTHER DEVICE · 5S REFRESH';c='a'}else{t='CONNECTING';c='a'}}
 b.textContent=t;b.className=c}
function start(){state='';blocked=false;cap=30;retry=0;tag();fullPoll().then(()=>{renderCards();scoreAll()});wsOpen();loadNames()}
function stop(){try{if(ws){const w=ws;ws=null;w.close()}}catch(e){}wsState='off';LV.on=false;live();tag();renderCards()}
$('b-live').onclick=()=>{const p=$('lv');p.hidden=!p.hidden;if(!p.hidden)$('lv-k').focus()};
$('lv-go').onclick=()=>{const k=$('lv-k').value.trim(),s=$('lv-s').value.trim();if(!k||!s){$('lv-m').textContent='ENTER BOTH VALUES';return}KEY=k;SEC=s;LS.set('k',k);LS.set('s',s);$('lv-k').value=$('lv-s').value='';$('lv-m').textContent='';start()};
$('lv-off').onclick=()=>{KEY=SEC=null;LS.set('k');LS.set('s');$('lv-m').textContent='DISCONNECTED. KEY REMOVED FROM THIS BROWSER.';stop()};

// ---------- pinned charts ----------
const RG=[['1D','5Min',5],['5D','30Min',9],['3M','1Day',95],['1Y','1Day',370]];
let pins=null;try{pins=JSON.parse(LS.get('pins')||'null')}catch(e){}
if(!Array.isArray(pins)||!pins.length)pins=C.dossiers.filter(d=>E.spark[d.s]).slice(0,3).map(d=>({s:d.s,r:'3M'}));
const savePins=()=>LS.set('pins',JSON.stringify(pins));
async function bars(s,r){const g=RG.find(x=>x[0]===r),u=DATA+'/'+encodeURIComponent(toA(s))+'/bars?timeframe='+g[1]+'&start='+new Date(Date.now()-g[2]*864e5).toISOString()+'&limit=10000&adjustment=split&sort=asc';let j=null;
 if(g[1]==='1Day'){try{j=await api(u+'&feed=sip&end='+new Date(Date.now()-17*6e4).toISOString())}catch(e){if(e.status===401)throw e}}
 if(!j)j=await api(u+'&feed=iex');let b=j.bars||[];if(r==='1D'&&b.length){const day=nyd(b[b.length-1].t);b=b.filter(x=>nyd(x.t)===day)}
 return b.map(x=>[Date.parse(x.t),x.c])}
function card(pin){const s=pin.s,box=el('div','cc'),hd=el('div','hd'),px=el('b',null,'—'),ch=el('span','m',''),svg=document.createElementNS(NS,'svg'),rd=el('div','rd'),rg=el('div','rg2'),sym=el('b',null,s),x=el('button',null,'×');
 svg.setAttribute('viewBox','0 0 300 110');svg.setAttribute('role','img');svg.setAttribute('aria-label',s+' price chart');px.dataset.px=s;ch.dataset.ch=s;
 const o=LV.px[s],rad=C.radar.find(r=>r[0]===s),d0=LV.d1(s)!=null?LV.d1(s):rad?rad[6]:SI[s]?+SI[s].d1.toFixed(1):null;
 px.textContent=o&&o.p?o.p.toFixed(2):DS[s]?DS[s].px.toFixed(2):rad?rad[5].toFixed(2):'—';if(d0!=null){ch.textContent=sg(d0)+'%';ch.className=cl(d0)}
 if(DS[s]){sym.classList.add('a');sym.style.cursor='pointer';sym.title='Open the research';sym.onclick=()=>pick(s)}
 x.setAttribute('aria-label','Remove '+s);x.onclick=()=>{pins=pins.filter(q=>q!==pin);savePins();renderCards();sub()};
 add(hd,sym,el('span','nm',NM[s]||''),px,ch,x);
 RG.forEach(g=>{const b=el('button',pin.r===g[0]?'on':'',g[0]);b.onclick=()=>{pin.r=g[0];savePins();[...rg.children].forEach(c=>c.classList.toggle('on',c===b));load()};rg.append(b)});
 add(box,hd,rg,svg,rd);
 let pts=[],note='',kind='',lab='',dt=0;
 function draw(){svg.replaceChildren();rd.textContent='';rd.className='rd';if(pts.length<2){sv(svg,'text',{x:150,y:58,fill:'#6b716f','text-anchor':'middle'},note||'LOADING');return}
  const v=pts.map(p=>p[1]),lo=Math.min(...v),hi=Math.max(...v),sp=(hi-lo)||1,W=300,H=110,R=48,X=i=>i/(v.length-1)*(W-R),Y=q=>H-8-(q-lo)/sp*(H-18),c=v[v.length-1]>=v[0]?'#3e9c6c':'#b9524f',str=v.map((q,i)=>X(i).toFixed(1)+','+Y(q).toFixed(1)).join(' '),chg=+((v[v.length-1]/v[0]-1)*100).toFixed(1);
  sv(svg,'polygon',{points:'0,'+H+' '+str+' '+(W-R)+','+H,fill:c,opacity:.1});sv(svg,'polyline',{points:str,fill:'none',stroke:c,'stroke-width':1.2});
  sv(svg,'text',{x:W-R+4,y:Y(hi)+8,fill:'#6b716f'},hi.toFixed(2));sv(svg,'text',{x:W-R+4,y:Y(lo)-1,fill:'#6b716f'},lo.toFixed(2));
  const base=lab+' · '+sg(chg)+'%';rd.textContent=base;const dot=sv(svg,'circle',{r:2.5,fill:'#a8884a',visibility:'hidden'});
  svg.onpointermove=e=>{const r=svg.getBoundingClientRect(),i=Math.max(0,Math.min(v.length-1,Math.round((e.clientX-r.left)/r.width*W/(W-R)*(v.length-1))));dot.setAttribute('cx',X(i));dot.setAttribute('cy',Y(v[i]));dot.setAttribute('visibility','visible');
   const t=pts[i][0];rd.textContent=(t?new Date(t).toLocaleString('en-GB',kind==='day'?{day:'2-digit',month:'short',year:'2-digit'}:{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'}).toUpperCase():((v.length-1-i)*3)+' SESSIONS AGO')+' · '+v[i].toFixed(2)};
  svg.onpointerleave=()=>{dot.setAttribute('visibility','hidden');rd.textContent=base}}
 async function load(){pts=[];note='';const live=KEY&&state!=='bad'&&!blocked;rg.hidden=!live;draw();
  if(live){try{pts=await bars(s,pin.r);kind=pin.r==='3M'||pin.r==='1Y'?'day':'intra';lab=pin.r==='1D'?'LAST SESSION, 5-MIN STEPS':pin.r==='5D'?'LAST WEEK, 30-MIN STEPS':pin.r==='3M'?'3 MONTHS, DAILY':'1 YEAR, DAILY'}catch(e){pts=[];if(e.status===401||e.status===403)fail(e)}}
  if(pts.length<2){const sp=E.spark[s];if(sp){pts=sp.map(v=>[0,v]);kind='spark';lab='90 SESSIONS AT '+C.asOf+' CLOSE'}else{pts=[];note=live?'CHART NOT RETRIEVED':'CONNECT LIVE TO LOAD THIS CHART'}}
  draw()}
 cards[s]={tick(p){if(pts.length<2||kind==='spark')return;pts[pts.length-1][1]=p;if(Date.now()-dt>1000){dt=Date.now();draw()}}};
 load();return box}
function renderCards(){const h=$('ch');h.replaceChildren();for(const k in cards)delete cards[k];pins.forEach(p=>h.append(card(p)));$('ch-t').textContent=pins.length+' OF 6 PINNED'+(KEY?'':' · CONNECT LIVE FOR ANY STOCK')}

// ---------- search ----------
const q=$('q'),qr=$('q-r');let names=null,nreq=0,res=[],hi=0;
async function loadNames(){if(names||nreq||!KEY)return;nreq=1;try{const c=JSON.parse(LS.get('nm')||'null');if(c&&Date.now()-c.t<6048e5)names=c.a}catch(e){}
 if(!names)for(const base of ASSETS){try{const j=await api(base+'/v2/assets?status=active&asset_class=us_equity'),ok={NYSE:1,NASDAQ:1,ARCA:1,AMEX:1,BATS:1};
   names=j.filter(a=>a.tradable&&ok[a.exchange]&&!/\b(Warrants?|Units?|Rights?)\b/i.test(a.name)).map(a=>[fromA(a.symbol),a.name.replace(/\s+(Class [A-Z] )?(Common Stock|Ordinary Shares?|Common Shares?).*$/i,'').trim()]);LS.set('nm',JSON.stringify({t:Date.now(),a:names}));break}catch(e){}}
 nreq=0;if(q.value)find(q.value)}
function find(t){t=t.trim().toUpperCase();res=[];if(!t){qr.hidden=true;return}const a=[],b=[],c=[];
 for(const e of names||UNI.map(s=>[s,NM[s]||''])){const s=e[0],n=e[1];if(s===t)a.push(e);else if(s.startsWith(t))b.push(e);else if(n&&n.toUpperCase().includes(t))c.push(e)}
 b.sort((x,y)=>x[0].length-y[0].length||(x[0]<y[0]?-1:1));res=[...a,...b,...c].slice(0,12);hi=0;show()}
function show(){qr.replaceChildren();qr.hidden=false;if(!res.length){const d=el('div','m',names?'NO MATCH':KEY?'LOADING THE FULL LIST…':'NOT IN THE '+UNI.length+' STOCKS TRACKED HERE. CONNECT LIVE TO SEARCH EVERY US STOCK.');d.style.padding='8px';qr.append(d);return}
 res.forEach((e,i)=>{const r=el('div','qr'+(i===hi?' on':''));add(r,el('b',DS[e[0]]?'a':'',e[0]),el('span','m',e[1]||(SI[e[0]]?'LARGE US STOCK':'')),el('span','m',DS[e[0]]?'RESEARCHED':pins.some(p=>p.s===e[0])?'PINNED':''));r.onmousedown=ev=>{ev.preventDefault();pin(e[0])};qr.append(r)})}
function pin(s){q.value='';qr.hidden=true;q.blur();const i=pins.findIndex(p=>p.s===s);if(i>=0)pins.unshift(pins.splice(i,1)[0]);else{pins.unshift({s,r:KEY?'1D':'3M'});if(pins.length>6)pins.pop()}
 savePins();renderCards();sub();if(KEY&&state!=='bad')poll([s]).catch(()=>{});if(DS[s])pick(s);$('ch').scrollIntoView({block:'center',behavior:'smooth'})}
q.oninput=()=>find(q.value);q.onfocus=()=>{loadNames();if(q.value)find(q.value)};q.onblur=()=>setTimeout(()=>{qr.hidden=true},150);
q.onkeydown=e=>{if(e.key==='Enter'&&res[hi]){pin(res[hi][0])}else if(e.key==='Escape'){q.value='';qr.hidden=true}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(res.length){hi=(hi+(e.key==='ArrowDown'?1:res.length-1))%res.length;show()}}};
addEventListener('keydown',e=>{if(e.key==='/'&&document.activeElement.tagName!=='INPUT'){e.preventDefault();q.focus()}});

// ---------- agent room ----------
let agSel=-1;const okUrl=u=>/^https?:\/\//.test(u||'');
function agents(){const d=DS[cur],g=d.ag||{},x=S[cur]||{u:[],d:[]},ow=E.own[cur],T=tm(C.ranAt),TA=tm(AG.ranAt),M=AG.macro,EV=AG.events,NW=AG.news;
 return [
 {n:'MARKET RESEARCH',st:M?M.mood:caution?'CAUTION':'RISK-ON',c:(M?M.mood!=='RISK-ON':caution)?'a':'g',o:M?M.headline:'S&P '+sg(C.market.spyVs200)+'% vs its 200-day average.',t:M?TA:T,
  d:M?[...M.points.map(p=>[p.t,p.url,p.src+' · '+p.date]),...(M.calendar||[]).map(c=>['AHEAD · '+c.date+' · '+c.event,c.url,c.src]),...(M.notRetrieved||[]).map(n=>['Not retrieved: '+n])]:[['S&P 500 ETF at '+C.market.spy+', '+sg(C.market.spyVs200)+'% vs its 200-day average.'],[C.market.above200+'% of stocks are above their 200-day average.']]},
 {n:'CURRENT EVENTS',st:EV?EV.items.length+' EVENTS':'NOT RUN YET',c:EV?'':'m',o:EV?EV.headline:'Runs with the next research cycle.',t:EV?TA:'—',d:EV?[...EV.items.map(i=>[(i.sectors?i.sectors.toUpperCase()+' · ':'')+i.t+(i.tickers&&i.tickers.length?' ('+i.tickers.join(', ')+')':''),i.url,i.src+' · '+i.date]),...(EV.notRetrieved||[]).map(n=>['Not retrieved: '+n])]:[]},
 {n:'DAILY NEWS',st:NW?NW.items.filter(i=>i.verified).length+' OF '+NW.items.length+' CONFIRMED':'NOT RUN YET',c:NW?'':'m',o:NW?((NW.items.find(i=>i.s===cur)||{}).t||'No fresh news found'):'Runs every morning.',t:NW?TA:'—',d:NW?[...NW.items.map(i=>[i.s+' · '+i.t,i.url,i.src?i.src+' · '+i.date:'']),...(NW.notRetrieved||[]).map(n=>['Not retrieved: '+n])]:[]},
 {n:'SCOUT',st:C.candidates+' FLAGGED',c:'',o:'Out of '+C.universe.toLocaleString()+' US stocks screened.',t:T,d:[...Object.entries(C.setupCounts).map(([a,b])=>[PN[a]+': '+b+' stocks']),['Top of the list: '+C.radar.slice(0,10).map(r=>r[0]).join(', ')+'.']]},
 {n:'QUANT',st:J[1]+'% HIT +10%',c:'g',o:'Big-jump rule: '+sg(J[4])+'% a trade vs '+sg(B[4])+'% on a random day.',t:T,d:[...C.stats.map(s=>[(PN[s[0]]||'RANDOM DAY')+': '+s[2][0].toLocaleString()+' past trades, '+s[2][1]+'% hit +10%, '+s[2][2]+'% hit the exit, average '+sg(s[2][4])+'% a trade.']),...(ow?[[cur+' own record: '+ow[0]+' big jumps, '+ow[1]+'% hit +10%, average '+sg(ow[2])+'%.']]:[])]},
 {n:'COMPANY · '+cur,st:g.grade?'BUSINESS '+g.grade:d.sec.split(' · ')[0].toUpperCase(),c:g.grade==='STRONG'?'g':g.grade==='WEAK'?'r':'',o:g.one||d.fund.split(', ').slice(0,2).join(', ').replace(/\.$/,'')+'.',t:T,d:[[d.sec],[d.fund],...(d.na!=null?[['Analysts: '+d.na+' cover it, rating '+d.rec+', average target '+d.tgt+' (range '+d.tlo+' to '+d.thi+').']]:[])]},
 {n:'INSIDER · '+cur,st:g.signal?'INSIDERS '+g.signal:C.insiderRun===false?'EARLIER DATA':'SCANNED',c:g.signal==='BUYING'?'g':g.signal==='SELLING'?'r':C.insiderRun===false?'m':'',o:g.ione||d.alt.split('. ')[0].replace(/\.$/,'')+'.',t:C.insiderRun===false&&C.prevRanAt?tm(C.prevRanAt):T,d:[[d.alt]]},
 {n:'OPTIMIST · '+cur,st:g.strength?g.strength+' CASE':'CASE FOR',c:g.strength==='THIN'?'m':'g',o:x.u.join(' · '),t:T,d:[[d.bull]]},
 {n:'SCEPTIC · '+cur,st:g.block!=null?(g.block?'BLOCKED':'NO BLOCK'):d.verdict==='BUY'?'NO BLOCK':'DOUBT RAISED',c:(g.block!=null?!g.block:d.verdict==='BUY')?'g':'r',o:x.d.join(' · '),t:T,d:[[d.bear],...(g.rule&&g.rule!=='none'?[['Rule that triggered the block: '+g.rule+'.']]:[])]},
 {n:'RISK · '+cur,st:g.approve!=null?(g.approve?'APPROVED ₹'+(g.amt||0).toLocaleString('en-IN'):'VETO'):'EXIT −'+d.stop+'%',c:g.approve===false?'r':'a',o:'Exit '+(d.px*(1-d.stop/100)).toFixed(2)+' · target '+(d.px*1.1).toFixed(2),t:T,d:[[d.risk],['Size rule: risk 0.5% of capital a trade'+(caution?', halved now because the market is in caution':'')+'. Never more than 10% in one stock.']]},
 {n:'DECISION · '+cur,st:VW[d.verdict]+' '+d.conv.toFixed(1)+'/10',c:vc[d.verdict],o:g.why||(d.verdict==='BUY'?'Hold '+d.hold+'.':'Not a buy today.'),t:T,d:[...(g.why?[[g.why]]:[]),...(g.flip?[['What would change it: '+g.flip]]:[]),...(d.verdict==='BUY'&&d.hold?[['Planned holding time: '+d.hold+'.']]:[]),['This cycle: '+nV('BUY')+' buy, '+nV('WATCH')+' wait, '+nV('REJECTED')+' skip.']]}]}
function renderAg(){const A=agents(),h=$('ag'),dv=$('ag-d');h.replaceChildren();dv.replaceChildren();
 A.forEach((a,i)=>{const b=el('button','ac'+(i<5?' mk':'')+(i===agSel?' on':''));b.type='button';b.setAttribute('aria-expanded',i===agSel);add(b,el('b',null,a.n),el('span',a.c,a.st),el('span','o',a.o),el('span','m',a.t));b.onclick=()=>{agSel=agSel===i?-1:i;renderAg()};h.append(b)});
 if(agSel>=0)A[agSel].d.forEach(r=>{const p=el('p',null,r[0]);if(okUrl(r[1])){const l=el('a',null,'  ↗ '+(r[2]||''));l.href=r[1];l.target='_blank';l.rel='noopener';p.append(l)}dv.append(p)});
 $('ag-t').textContent='CYCLE '+C.id+' · '+tm(C.ranAt)}
function brief(){const h=$('nb'),NW=AG.news;h.replaceChildren();if(!NW){h.append(el('span','m','—'),el('span','m','The Daily news agent has not run yet.'));return}
 const tc={good:'g',bad:'r',mixed:'a',none:'m'};NW.items.forEach(i=>{const t=el('span',i.tone==='none'?'m':'',i.t);if(okUrl(i.url)){const l=el('a',null,'  ↗');l.href=i.url;l.target='_blank';l.rel='noopener';l.title=(i.src||'')+' '+(i.date||'');t.append(l)}h.append(el('b',tc[i.tone]||'',i.s),t)});
 $('nb-t').textContent=tm(AG.ranAt)}

// ---------- track record: every logged call becomes a paper trade ----------
// Rule (same as the backtest): enter at the next session's open, take profit at a close 10% above entry, exit at a close below the
// quant exit, or after 40 sessions. Only BUY calls get money. WAIT and SKIP are scored too, to show whether the calls separate winners.
const TR={};let capI=+(LS.get('cap')||50000)||50000;
const calls=()=>{const m={};C.log.forEach(l=>{m[l.date+'|'+l.s]=l});return Object.values(m).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:(b.cycle||0)-(a.cycle||0))};
function evalT(l,b){if(!b.length)return {st:'ENTERS NEXT OPEN'};const sl=1-l.stop/l.px,en=b[0].o;let st='OPEN',ex=null,days=0;
 for(const x of b){days++;if(x.c>=en*1.1){st='HIT TARGET';ex=x.c;break}if(x.c<=en*(1-sl)){st='STOPPED';ex=x.c;break}if(days>=40){st='TIME EXIT';ex=x.c;break}}
 return {st,en,ex,days,last:b[b.length-1].c}}
async function score(l){const k=l.date+'|'+l.s;if(TR[k]||!KEY||state==='bad'||blocked)return;TR[k]={st:'CHECKING'};
 try{const u=DATA+'/'+encodeURIComponent(toA(l.s))+'/bars?timeframe=1Day&start='+new Date(Date.parse(l.date+'T00:00:00Z')+864e5).toISOString()+'&limit=1000&adjustment=split&sort=asc';let j=null;
  try{j=await api(u+'&feed=sip&end='+new Date(Date.now()-17*6e4).toISOString())}catch(e){if(e.status===401)throw e}if(!j)j=await api(u+'&feed=iex');
  TR[k]=evalT(l,(j.bars||[]).filter(x=>nyd(x.t)>l.date))}catch(e){delete TR[k];TR[k+'!']=1}}
async function scoreAll(){for(const l of calls())await score(l);renderTR()}
function renderTR(){const h=$('tr');if(!h)return;h.replaceChildren();const L=calls(),agg={BUY:[],WATCH:[],REJECTED:[]};
 ['STOCK','CALL','CALLED','ENTRY','NOW / EXIT','MOVE','STATUS','AMOUNT','PROFIT / LOSS'].forEach((t,i)=>h.append(el('span','m th'+(i===2||i===7?' hm':''),t)));
 L.forEach(l=>{const t=TR[l.date+'|'+l.s],sl=1-l.stop/l.px,risk=capI*.005*(caution?.5:1),amt=Math.min(risk/sl,capI*.1),buy=l.call==='BUY';let mv=null,now=null,st=t?t.st:!KEY?'CONNECT LIVE TO SCORE':TR[l.date+'|'+l.s+'!']?'NOT RETRIEVED':'CHECKING';
  if(t&&t.en){now=t.ex||(LV.px[l.s]&&LV.px[l.s].p)||t.last;mv=(now/t.en-1)*100-.2;(agg[l.call]||[]).push(mv)}
  const c=(x,k,hm)=>el('span',(k||'')+(hm?' hm':''),x);
  h.append(c(l.s,buy?'a':''),c(VW[l.call]||l.call,vc[l.call]),c(l.date.slice(8)+' '+MON[l.date.slice(5,7)-1],'m',1),c(t&&t.en?t.en.toFixed(2):'—'),c(now?now.toFixed(2):l.px.toFixed(2),now?'':'m'),c(mv==null?'—':sg(+mv.toFixed(1))+'%',mv==null?'m':cl(mv)),c(st,st==='HIT TARGET'?'g':st==='STOPPED'?'r':'m'),c(buy?'₹'+Math.round(amt).toLocaleString('en-IN'):'—','m',1),c(buy&&mv!=null?(mv>=0?'+':'−')+'₹'+Math.abs(Math.round(amt*mv/100)).toLocaleString('en-IN'):'—',buy&&mv!=null?cl(mv):'m'))});
 const sb=$('tr-s');sb.replaceChildren();[['BUY','BUY'],['WATCH','WAIT'],['REJECTED','SKIP']].forEach(([k,n])=>{const a=agg[k],avg=a.length?a.reduce((x,y)=>x+y,0)/a.length:null,d=el('div');add(d,el('b',avg==null?'m':cl(avg),avg==null?'—':sg(+avg.toFixed(1))+'%'),el('span','m',n+' CALLS · '+a.length+' SCORED'));sb.append(d)});
 $('tr-t').textContent=L.length+' CALLS LOGGED · AFTER 0.2% COSTS'}
(function(){const p=el('div','pn c12'),st=document.createElement('style');
 st.textContent='#tr{display:grid;grid-template-columns:repeat(9,auto);gap:0 14px;overflow-x:auto}#tr>*{padding:4px 0;border-bottom:1px solid var(--l);white-space:nowrap}#tr .th{font-size:9px;letter-spacing:.1em}#tr-s{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;gap:6px;margin-bottom:8px;align-items:stretch}#tr-s div,.capb{border:1px solid var(--l);padding:6px}#tr-s b{display:block;font:500 18px var(--f)}.capb input{width:96px;margin-top:3px}@media(max-width:900px){#tr{grid-template-columns:repeat(7,auto);gap:0 10px}#tr .hm{display:none}#tr-s{grid-template-columns:repeat(3,minmax(0,1fr))}.capb{grid-column:span 3}}';
 const h2=el('h2');add(h2,el('span',null,'TRACK RECORD · PAPER TRADES'),el('span','m'));h2.lastChild.id='tr-t';
 const hp=el('p','hp','Every call the engine makes is logged here and followed with pretend money, so you can see if it works before real money follows it. A paper trade enters at the next market open, takes profit at +10%, and exits at the safety exit or after 40 sessions. The three boxes show the average result of Buy, Wait and Skip calls: Buys should beat Skips. Amounts use your capital and the size rule (rupee figures ignore currency moves).');
 const row=el('div'),sb=el('div'),cb=el('div','capb'),inp=document.createElement('input'),tb=el('div');row.style.cssText='display:flex;gap:6px;flex-wrap:wrap;align-items:stretch';sb.id='tr-s';sb.style.flex='1 1 300px';tb.id='tr';
 inp.type='number';inp.min=5000;inp.max=1000000;inp.step=1000;inp.value=capI;inp.setAttribute('aria-label','Capital in rupees');inp.onchange=()=>{capI=Math.max(5000,Math.min(1e6,+inp.value||50000));inp.value=capI;LS.set('cap',capI);renderTR()};
 add(cb,el('span','m','CAPITAL ₹'),document.createElement('br'),inp);add(row,sb,cb);add(p,st,h2,hp,row,tb);document.querySelector('.grid').append(p)})();
setInterval(()=>{if(LV.on&&isExt())renderTR()},5000);
window.onPick=()=>{renderAg();sub()};
renderAg();brief();renderCards();renderTR();tag();if(KEY)start();
})();
