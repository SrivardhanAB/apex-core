// flow.js: the "market flow" fan and the up/down tile wall. Real data only:
//  - with the live key: 20 sessions of closes for about 780 large US stocks (the same download the scout uses), ending in the live price
//  - without it: the 63 largest stocks' 1, 5 and 20 session moves from the last research cycle
(function(){
const UP='116,184,150',DN='224,116,92',REF='150,158,172',GOLD='#e3b36b';
const nyd=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'America/New_York'}),DS=Object.fromEntries(C.dossiers.map(d=>[d.s,d]));
const pinS=s=>{if(window.pinStock)window.pinStock(s);else if(DS[s])pick(s)};
// ---------- panels ----------
const st=document.createElement('style');
st.textContent='#fl{display:block;width:100%;cursor:crosshair}.flh{display:flex;gap:18px;align-items:baseline;margin-bottom:4px}.flh b{font:600 22px var(--f);letter-spacing:-.01em}.flh span{font-size:11px;letter-spacing:.1em}'
+'.wlw{display:grid;grid-template-columns:1fr 1fr;gap:8px}@media(max-width:900px){.wlw{grid-template-columns:1fr}}.wlb{display:grid;grid-template-columns:repeat(24,minmax(0,1fr));grid-auto-rows:17px;grid-auto-flow:dense;gap:2px}@media(max-width:900px){.wlb{grid-template-columns:repeat(16,minmax(0,1fr))}}'
+'.wlb i{font-style:normal;cursor:pointer;overflow:hidden;white-space:nowrap;font-size:10px;line-height:17px;text-align:center;color:#f3efe8}.wlb i.b{grid-column:span 6;grid-row:span 3;font-size:11px;line-height:1.25;display:flex;flex-direction:column;justify-content:center}.wlb i.b b{font:600 15px var(--f);display:block}.wlb i.m{grid-column:span 4}@media(max-width:900px){.wlb i.b{grid-column:span 8}.wlb i.m{grid-column:span 4}}';
document.head.append(st);
const mk=(title,id,help,body)=>{const p=el('div','pn c12'),h=el('h2');add(h,el('span',null,title),el('span','m'));h.lastChild.id=id+'-t';p.append(h,el('p','hp',help));p.insertAdjacentHTML('beforeend',body);return p};
const flow=mk('MARKET FLOW · WHERE EVERY STOCK WENT','fl','Every line is one stock. All start level on the left, 20 trading sessions ago, and travel right to today. Lines that end above the blue middle line rose (green); below it they fell (pink). The tiles on the right name the biggest winners and losers. Gold lines are your researched stocks. Tap a tile to chart it.','<div class="flh"><b id="fl-u" style="color:rgb('+UP+')">—</b><span class="m">ROSE</span><b id="fl-d" style="color:rgb('+DN+')">—</b><span class="m">FELL</span></div><canvas id="fl" role="img" aria-label="Fan chart of stock moves over 20 sessions"></canvas>'),
 wallP=mk('MARKET WALL · TODAY','wl','Every tile is one stock, coloured by today\'s move: left block rose, right block fell, biggest movers first and largest. Tap a tile to chart it.','<div class="wlw"><div class="wlb" id="wl-u"></div><div class="wlb" id="wl-d"></div></div>');
const sphP=$('cloud')&&$('cloud').closest('.pn'),heatP=$('heat')&&$('heat').closest('.pn'),agP=$('ag')&&$('ag').closest('.pn');
if(agP)agP.before(flow,wallP);else document.querySelector('.grid').append(flow,wallP);
[sphP,heatP].forEach(q=>{if(q){q.hidden=true;q.style.display='none'}});
// ---------- data ----------
function series(){const F=window.__FAN,out=[];
 if(F&&F.f&&Object.keys(F.f).length>50){const ld=LV.on&&LV.last?nyd(LV.last):'',cum=(p,d)=>+(((1+p/100)*(1+d/100)-1)*100).toFixed(1);
  // the newest point follows the live price: replace today's bar if it is already in the history, or add a point if today is newer
  for(const s in F.f){const v=F.f[s].map(x=>x/10),d=ld?LV.d1(s):null;if(d!=null){if(ld>F.day)v.push(cum(v[v.length-1],d));else if(ld===F.day)v[v.length-1]=cum(v.length>1?v[v.length-2]:0,d)}out.push({s,v:[0,...v]})}
  return {out,lab:out.length+' STOCKS · LAST 20 SESSIONS'+(ld?' · LIVE PRICES':'')}}
 C.heat.split(';').forEach(x=>{const a=x.split(','),d1=+a[1],d5=+a[2],d20=+a[3];if(isNaN(d20))return;const c=k=>+(((1+d20/100)/(1+k/100)-1)*100).toFixed(1);out.push({s:a[0],v:[0,c(d5),c(d1),d20],xs:[0,.75,.95,1]})});
 return {out,lab:out.length+' LARGEST STOCKS · 20 SESSIONS · CONNECT LIVE FOR ALL 780'}}
// ---------- fan ----------
let hits=[];
function draw(){const cv=$('fl'),W=cv.parentElement.clientWidth-18;if(W<200)return;const sm=W<700,H=sm?330:460,dpr=Math.min(2,window.devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;cv.style.height=H+'px';
 const x=cv.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,W,H);const S=series(),A=S.out;if(!A.length)return;
 A.forEach(a=>a.f=a.v[a.v.length-1]);const fin=A.map(a=>a.f).sort((p,q)=>p-q),cap=Math.max(8,Math.min(70,Math.max(Math.abs(fin[Math.floor(fin.length*.03)]),Math.abs(fin[Math.floor(fin.length*.97)]))));
 const TW=sm?108:176,x0=34,x1=W-TW-30,mid=H/2,Y=v=>mid-Math.max(-cap,Math.min(cap,v))/cap*(mid-14),X=(a,i)=>x0+(a.xs?a.xs[i]:i/(a.v.length-1))*(x1-x0);
 x.font='10px "Chakra Petch",sans-serif';x.textBaseline='middle';
 [[cap,.16],[cap/2,.16],[0,.85],[-cap/2,.16],[-cap,.16]].forEach(([v,al])=>{x.strokeStyle='rgba('+REF+','+al+')';x.lineWidth=v===0?1:.6;x.beginPath();x.moveTo(x0,Y(v));x.lineTo(x1,Y(v));x.stroke();x.fillStyle='rgba(138,143,152,.9)';x.fillText((v>0?'+':'')+Math.round(v)+'%',2,Y(v))});
 const many=A.length>200;A.sort((p,q)=>Math.abs(p.f)-Math.abs(q.f));
 for(const a of A){const k=Math.min(1,Math.abs(a.f)/cap);x.strokeStyle='rgba('+(a.f>=0?UP:DN)+','+((many?.07:.22)+k*(many?.45:.6)).toFixed(2)+')';x.lineWidth=many?.6:.9;x.beginPath();a.v.forEach((v,i)=>i?x.lineTo(X(a,i),Y(v)):x.moveTo(X(a,i),Y(v)));x.stroke()}
 for(const a of A){if(!DS[a.s])continue;x.strokeStyle=GOLD;x.lineWidth=1.3;x.beginPath();a.v.forEach((v,i)=>i?x.lineTo(X(a,i),Y(v)):x.moveTo(X(a,i),Y(v)));x.stroke()}
 // spines
 const g=x.createLinearGradient(0,14,0,H-14);g.addColorStop(0,'rgb('+UP+')');g.addColorStop(.5,'rgba('+REF+',.9)');g.addColorStop(1,'rgb('+DN+')');x.strokeStyle=g;x.lineWidth=2;x.beginPath();x.moveTo(x1,10);x.lineTo(x1,H-10);x.stroke();
 x.strokeStyle='rgba('+REF+',.9)';x.lineWidth=2;x.beginPath();x.moveTo(x0,mid-22);x.lineTo(x0,mid+22);x.stroke();
 // tiles
 const K=sm?6:9,th=sm?19:20,gp=3,by=[...A].sort((p,q)=>q.f-p.f),ups=by.slice(0,K).filter(a=>a.f>0),dns=by.slice(-K).reverse().filter(a=>a.f<0);hits=[];
 const tile=(a,ty,col)=>{const tx=W-TW;x.strokeStyle='rgba('+col+',.5)';x.lineWidth=.8;x.beginPath();x.moveTo(x1,Y(a.f));x.bezierCurveTo(x1+16,Y(a.f),tx-14,ty+th/2,tx,ty+th/2);x.stroke();
  x.fillStyle='rgba('+col+',.16)';x.fillRect(tx,ty,TW,th);x.strokeStyle='rgba('+col+',.75)';x.strokeRect(tx+.5,ty+.5,TW-1,th-1);x.fillStyle=DS[a.s]?GOLD:'#f3efe8';x.font='600 11px "Chakra Petch",sans-serif';x.textAlign='left';x.fillText(a.s,tx+7,ty+th/2+.5);
  x.fillStyle='rgb('+col+')';x.textAlign='right';x.fillText((a.f>0?'+':'')+a.f.toFixed(1)+'%',tx+TW-7,ty+th/2+.5);x.textAlign='left';hits.push([tx,ty,TW,th,a.s])};
 ups.forEach((a,i)=>tile(a,8+i*(th+gp),UP));dns.forEach((a,i)=>tile(a,H-8-th-i*(th+gp),DN));
 x.fillStyle='rgba(138,143,152,.9)';x.font='10px "Chakra Petch",sans-serif';x.fillText('20 SESSIONS AGO',x0+6,H-6);x.textAlign='right';x.fillText('NOW',x1-6,H-6);x.textAlign='left';
 $('fl-u').textContent=A.filter(a=>a.f>0).length;$('fl-d').textContent=A.filter(a=>a.f<0).length;$('fl-t').textContent=S.lab}
$('fl').onclick=e=>{const r=$('fl').getBoundingClientRect(),px=e.clientX-r.left,py=e.clientY-r.top;for(const h of hits)if(px>=h[0]&&px<=h[0]+h[2]&&py>=h[1]&&py<=h[1]+h[3]){pinS(h[4]);return}};
// ---------- wall ----------
function wall(){const L=[];if(LV.on)for(const p of (window.__SPH||[])){const d=LV.d1(p.s);if(d!=null)L.push([p.s,d])}
 if(L.length<50){L.length=0;C.heat.split(';').forEach(x=>{const a=x.split(','),d=LV.d1(a[0]);L.push([a[0],d!=null?d:+a[1]])})}
 L.sort((a,b)=>b[1]-a[1]);const up=L.filter(a=>a[1]>0),dn=L.filter(a=>a[1]<0).reverse();
 const fill=(id,arr,col)=>{const h=$(id);h.replaceChildren();arr.forEach((a,i)=>{const t=document.createElement('i'),k=Math.min(1,Math.abs(a[1])/5);t.className=i<4?'b':i<(arr.length>100?28:16)?'m':'s';t.style.background='rgba('+col+','+(.14+k*.62).toFixed(2)+')';t.title=a[0]+' '+sg(a[1])+'%';
   if(t.className==='b'){add(t,el('b',null,a[0]),sg(a[1])+'%')}else if(t.className==='m')t.textContent=a[0]+' '+sg(a[1])+'%';else if(arr.length<=100)t.textContent=a[0];if(t.className==='s'&&arr.length<=100)t.style.gridColumn='span 2';t.onclick=()=>pinS(a[0]);h.append(t)})};
 fill('wl-u',up,UP);fill('wl-d',dn,DN);$('wl-t').textContent=up.length+' ROSE · '+dn.length+' FELL · '+(LV.on?'LIVE PRICES':'AT THE '+(+C.asOf.slice(8))+' '+['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'][C.asOf.slice(5,7)-1]+' CLOSE')}
let dt=0;const redraw=()=>{clearTimeout(dt);dt=setTimeout(draw,60)};
window.heat=function(){wall();redraw()};window.onFan=redraw;addEventListener('resize',redraw);
wall();draw();if(document.fonts&&document.fonts.ready)document.fonts.ready.then(draw);
})();
