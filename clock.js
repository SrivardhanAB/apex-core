// clock.js: corrects for a wrong device clock. Market open/closed, today's chart and the scout all depend on the
// current New York time, so if this computer's clock is off, the page reads the real time from the web server's
// "Date" header and uses that instead. Loaded before every other script.
(function(){
const D=Date;let sk=0;
function FD(...a){if(!new.target)return new D(D.now()+sk).toString();return a.length?new D(...a):new D(D.now()+sk)}
FD.prototype=D.prototype;Object.setPrototypeOf(FD,D);FD.now=()=>D.now()+sk;FD.parse=D.parse;FD.UTC=D.UTC;
window.Date=FD;window.__clockSkew=()=>sk;
const t0=D.now();
fetch(location.pathname+'?clock='+t0,{method:'HEAD',cache:'no-store'}).then(r=>{const h=r.headers.get('date');if(!h)return;
 const real=D.parse(h)+(D.now()-t0)/2,off=real-D.now();if(Math.abs(off)<90e3)return;sk=off;
 console.info('Device clock is off by '+Math.round(off/6e4)+' min; using server time.');
 const kick=()=>{try{if(typeof live==='function')live()}catch(e){}try{if(window.heat)window.heat()}catch(e){}dispatchEvent(new Event('resize'))};
 if(document.readyState==='complete')kick();else addEventListener('load',kick)}).catch(()=>{});
})();
