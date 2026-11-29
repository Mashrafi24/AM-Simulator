(() => {
const $ = id => document.getElementById(id);
const DEF = {shape:'sine', scheme:'am', fm:1, fc:12, Ac:1, mu:0.7};
const S = {...DEF};
const COL = {msg:'#2457d6', car:'#b87d00', mod:'#c53a1f', ink:'#17212b', mute:'#5b6773', grid:'#e3e7ec'};
const TAU = 2*Math.PI;

// ---- message ----
function msg(t){
  const p = S.fm*t; // fm in kHz, t in ms
  switch(S.shape){
    case 'square': return Math.sin(TAU*p) >= 0 ? 1 : -1;
    case 'triangle': return 2/Math.PI*Math.asin(Math.sin(TAU*p));
    case 'sawtooth': return 2*(p - Math.floor(p+.5));
    default: return Math.sin(TAU*p);
  }
}
// m(t) = sum b_n sin(n*2*pi*fm*t)
function harmonics(){
  const h=[];
  if(S.shape==='sine') return [{n:1,b:1}];
  for(let n=1;n<=7;n++){
    if(S.shape==='square' && n%2) h.push({n,b:4/(Math.PI*n)});
    if(S.shape==='triangle' && n%2) h.push({n,b:8/(Math.PI**2*n*n)*(((n-1)/2)%2?-1:1)});
    if(S.shape==='sawtooth') h.push({n,b:2/(Math.PI*n)*(n%2?1:-1)});
  }
  return h;
}
const fv = () => 1.5*S.fm; // VSB vestige half-width

// ---- spectrum lines: {f, a (signed), k:'c'|'s'} ----
function lines(){
  const out=[], {fc,fm,Ac,mu,scheme}=S;
  if(scheme==='am') out.push({f:fc,a:Ac,k:'c'});
  harmonics().forEach(({n,b})=>{
    const off=n*fm; if(off>=fc) return;
    let up, lo;
    if(scheme==='am'){up=Ac*mu*b/2; lo=-up;}
    else if(scheme==='dsb'){up=Ac*b/2; lo=-up;}
    else if(scheme==='ssb'){up=Ac*b; lo=0;}
    else {const H=Math.min(1,Math.max(0,.5+off/(2*fv()))); up=Ac*b*H; lo=-Ac*b*(1-H);}
    out.push({f:fc+off,a:up,k:'s',n},{f:fc-off,a:lo,k:'s',n});
  });
  return out.filter(l=>Math.abs(l.a)>1e-3);
}
function modulated(t){
  const {fc,Ac,mu,scheme}=S;
  if(scheme==='am') return Ac*(1+mu*msg(t))*Math.cos(TAU*fc*t);
  if(scheme==='dsb') return Ac*msg(t)*Math.cos(TAU*fc*t);
  let y=0; for(const l of LINES) y += l.a*Math.sin(TAU*l.f*t); return y;
}
function envelope(t){
  const {Ac,mu,scheme}=S;
  if(scheme==='am') return Ac*(1+mu*msg(t));
  if(scheme==='dsb') return Ac*Math.abs(msg(t));
  return null;
}
let LINES=[];

// ---- drawing ----
function prep(c){
  const d=window.devicePixelRatio||1, w=c.clientWidth, h=c.clientHeight;
  if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d);}
  const x=c.getContext('2d'); x.setTransform(d,0,0,d,0,0); x.clearRect(0,0,w,h);
  return {x,w,h};
}
function timePlot(id, fn, ymax, color, env){
  const {x,w,h}=prep($(id)), T=2/S.fm, pad=6, mid=h/2, sy=(mid-pad)/ymax;
  x.strokeStyle=COL.grid; x.lineWidth=1; x.beginPath(); x.moveTo(0,mid); x.lineTo(w,mid); x.stroke();
  const draw=(f,sign,dash)=>{
    x.beginPath(); x.setLineDash(dash?[5,4]:[]); 
    const N=Math.min(6000,Math.max(600,Math.round(w*4)));
    for(let i=0;i<=N;i++){const t=T*i/N, v=sign*f(t); const px=w*i/N, py=mid-Math.max(-ymax*1.05,Math.min(ymax*1.05,v))*sy; i?x.lineTo(px,py):x.moveTo(px,py);}
    x.stroke(); x.setLineDash([]);
  };
  if(env && envelope(0)!==null){x.strokeStyle=COL.ink; x.globalAlpha=.55; x.lineWidth=1.2; draw(envelope,1,true); draw(envelope,-1,true); x.globalAlpha=1;}
  x.strokeStyle=color; x.lineWidth=1.6; draw(fn,1,false);
  x.fillStyle=COL.mute; x.font='11px system-ui'; x.fillText('+'+ymax.toFixed(1),4,12); x.fillText('t (ms)  0 – '+T.toFixed(2),w-110,h-4);
}
function specPlot(id, ls, fmax, ymax, label){
  const {x,w,h}=prep($(id)), L=36, B=22, T=10, pw=w-L-8, ph=h-B-T;
  x.strokeStyle=COL.mute; x.lineWidth=1; x.beginPath(); x.moveTo(L,T); x.lineTo(L,T+ph); x.lineTo(L+pw,T+ph); x.stroke();
  x.fillStyle=COL.mute; x.font='11px system-ui'; x.textAlign='center';
  const step=fmax>30?10:fmax>12?5:fmax>5?2:1;
  for(let f=0;f<=fmax;f+=step){const px=L+pw*f/fmax; x.fillText(f,px,h-8); x.strokeStyle=COL.grid; x.beginPath(); x.moveTo(px,T); x.lineTo(px,T+ph); x.stroke();}
  x.textAlign='right'; x.fillText(ymax.toFixed(1),L-4,T+8); x.fillText('0',L-4,T+ph); x.textAlign='left'; x.fillText(label,L+pw-70,h-8+0);
  ls.forEach(l=>{
    const px=L+pw*l.f/fmax, py=T+ph*(1-Math.abs(l.a)/ymax);
    x.strokeStyle=l.col||(l.k==='c'?COL.car:COL.mod); x.lineWidth=3; x.beginPath(); x.moveTo(px,T+ph); x.lineTo(px,py); x.stroke();
    x.fillStyle=x.strokeStyle; x.beginPath(); x.arc(px,py,3,0,TAU); x.fill();
  });
}

// ---- stats ----
function stats(){
  const {scheme,Ac,mu,fm}=S, hs=harmonics(), nMax=Math.max(...LINES.filter(l=>l.n).map(l=>l.n),1);
  let Pm=0; for(let i=0;i<400;i++){const m=msg(2/fm*i/400/2); Pm+=m*m/400;}
  let bw, P, eff;
  if(scheme==='am'){bw=2*nMax*fm; P=Ac*Ac/2*(1+mu*mu*Pm); eff=mu*mu*Pm/(1+mu*mu*Pm);}
  else if(scheme==='dsb'){bw=2*nMax*fm; P=Ac*Ac*Pm/2; eff=1;}
  else {bw=scheme==='ssb'?nMax*fm:nMax*fm+fv(); P=LINES.reduce((s,l)=>s+l.a*l.a/2,0); eff=1;}
  $('s-bw').textContent=bw.toFixed(1)+' kHz';
  $('s-p').textContent=P.toFixed(2)+' W (1 Ω)';
  $('s-eff').textContent=(eff*100).toFixed(1)+' %';
  $('note').textContent={
    am:'Carrier plus two sidebands. Only the sidebands carry information, so efficiency is limited.',
    dsb:'Carrier removed: all power is in the sidebands. The envelope crosses zero and phase flips.',
    ssb:'One sideband only: half the bandwidth of DSB. No visible envelope of the message.',
    vsb:'Upper sideband plus a vestige of the lower one, easier to filter than pure SSB.'}[scheme];
}

// ---- render ----
function render(){
  $('o-fm').textContent=S.fm.toFixed(1)+' kHz'; $('o-fc').textContent=S.fc+' kHz';
  $('o-Ac').textContent=S.Ac.toFixed(1)+' V'; $('o-mu').textContent=S.mu.toFixed(2);
  $('mu-row').style.display=S.scheme==='am'?'':'none';
  $('warn').hidden=!(S.scheme==='am'&&S.mu>1);
  LINES=lines(); stats();
  timePlot('c-msg', msg, 1, COL.msg);
  timePlot('c-car', t=>S.Ac*Math.cos(TAU*S.fc*t), 2, COL.car);
  const ymod = S.scheme==='am'? S.Ac*(1+Math.max(S.mu,0)) : Math.max(S.Ac,...LINES.map(l=>Math.abs(l.a))*1) *(S.scheme==='dsb'?1:S.shape==='sine'?1:1.6);
  timePlot('c-mod', modulated, Math.max(ymod,0.5), COL.mod, true);
  const hs=harmonics();
  specPlot('c-smsg', hs.map(h=>({f:h.n*S.fm,a:h.b,col:COL.msg})), 8*S.fm, 1.2, 'kHz');
  const nM=Math.max(...LINES.filter(l=>l.n).map(l=>l.n),1);
  const fmax=Math.ceil((S.fc+(nM+1)*S.fm)/5)*5;
  specPlot('c-smod', LINES, fmax, Math.max(S.Ac,...LINES.map(l=>Math.abs(l.a)))*1.1, 'kHz');
  if(osc){osc.type=S.shape; osc.frequency.value=S.fm*1000;}
}

// ---- audio ----
let ac=null, osc=null, gain=null;
function toggleAudio(){
  const b=$('listen');
  if(osc){osc.stop(); osc.disconnect(); osc=null; b.classList.remove('on'); b.textContent='Listen'; return;}
  ac=ac||new (window.AudioContext||window.webkitAudioContext)();
  ac.resume();
  osc=ac.createOscillator(); gain=ac.createGain(); gain.gain.value=0.06;
  osc.type=S.shape; osc.frequency.value=S.fm*1000;
  osc.connect(gain).connect(ac.destination); osc.start();
  b.classList.add('on'); b.textContent='Stop';
}

// ---- wiring ----
function sync(){['shape','scheme','fm','fc','Ac','mu'].forEach(k=>$(k).value=S[k]);}
['shape','scheme'].forEach(k=>$(k).addEventListener('change',e=>{S[k]=e.target.value;render();}));
['fm','fc','Ac','mu'].forEach(k=>$(k).addEventListener('input',e=>{S[k]=parseFloat(e.target.value);render();}));
$('listen').addEventListener('click',toggleAudio);
$('reset').addEventListener('click',()=>{Object.assign(S,DEF); sync(); render();});
window.addEventListener('resize',render);
sync(); render();
})();
