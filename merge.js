// Merge the separate agents' reports into data.js as cycle 3. Prices and quant numbers are unchanged (same Friday close).
const fs=require('fs'),D='/home/claude/cycle3/',T='/home/claude/terminal/';
global.window={};require(T+'data.js');require(T+'agents.js');const C=window.CYCLE,A=window.AGENTS;
const rd=f=>{try{return JSON.parse(fs.readFileSync(D+f,'utf8'))}catch(e){return null}},by=j=>j?Object.fromEntries(j.items.map(i=>[i.s,i])):{};
const co=by(rd('company.json')),op=by(rd('optimist.json')),sc=by(rd('sceptic.json')),rk=by(rd('risk.json')),dc=by(rd('decision.json')),insJ=rd('insider.json'),ins=by(insJ),nw=Object.fromEntries(A.news.items.map(i=>[i.s,i]));
if(!Object.keys(dc).length)throw new Error('decision.json missing');
const ran=process.argv[2];if(C.id!==3)C.prevRanAt=C.ranAt;C.id=3;C.ranAt=ran;
for(const d of C.dossiers){const s=d.s,c=co[s],o=op[s],k=sc[s],r=rk[s],v=dc[s],i=ins[s],n=nw[s];
 if(c)d.fund=c.fund;if(i)d.alt=i.alt;if(o)d.bull=o.bull;if(k)d.bear=k.bear;if(r)d.risk=r.risk;
 if(n&&n.verified&&n.url){d.cat=n.t;if(!d.src.some(x=>x[1]===n.url))d.src=[[n.src,n.url],...d.src].slice(0,3)}
 d.verdict=v.verdict;d.conv=v.conv;d.hold=v.hold||d.hold||'';
 d.ag={grade:c&&c.grade,one:c&&c.one,signal:i&&i.signal,ione:i&&i.one,strength:o&&o.strength,block:k?k.block:null,rule:k&&k.rule,approve:r?r.approve:null,amt:r&&r.amount_inr,why:v.why,flip:v.flip};
 C.short[s]={c:v.c,u:(o&&o.u)||C.short[s].u,d:(k&&k.d)||C.short[s].d}}
C.dossiers.sort((a,b)=>b.conv-a.conv);
C.log=C.log.filter(l=>l.cycle!==3);for(const d of C.dossiers)C.log.push({cycle:3,date:C.asOf,s:d.s,call:d.verdict,px:d.px,stop:+(d.px*(1-d.stop/100)).toFixed(2),target:+(d.px*1.1).toFixed(2)});
C.summary=rd('decision.json').summary;C.insiderRun=!!insJ;
const head=fs.readFileSync(T+'data.js','utf8').split('window.CYCLE')[0];
fs.writeFileSync(T+'data.js',head+'window.CYCLE='+JSON.stringify(C)+';\n');
console.log(C.dossiers.map(d=>d.s+' '+d.verdict+' '+d.conv).join(' | '),'log',C.log.length,'insider',!!insJ);
