(() => {
  const $ = (id) => document.getElementById(id);
  const controls = { fm: $('fm'), fc: $('fc'), amplitude: $('amplitude'), index: $('index'), waveform: $('waveform') };
  const defaults = { fm: 1, fc: 20, amplitude: 1, index: 0.5, waveform: 'sine' };
  let scheme = 'conventional';
  let audioContext = null, audioOscillator = null, audioGain = null, playing = false;
  const canvases = { messageTime: $('messageTime'), messageSpectrum: $('messageSpectrum'), amTime: $('amTime'), amSpectrum: $('amSpectrum') };
  const colors = { green: '#21eda1', blue: '#7891ff', orange: '#ff9a53', grid: '#1a2134', axis: '#313b57', labels: '#64708d' };

  function message(x) {
    const phase = ((x % 1) + 1) % 1;
    switch (controls.waveform.value) {
      case 'square': return phase < .5 ? 1 : -1;
      case 'triangle': return 1 - 4 * Math.abs(phase - .5);
      case 'sawtooth': return 2 * phase - 1;
      default: return Math.cos(phase * 2 * Math.PI);
    }
  }
  function fitCanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), rect = canvas.getBoundingClientRect();
    const w = Math.max(rect.width, 120), h = Math.max(rect.height, 100);
    if (canvas.width !== Math.round(w*dpr) || canvas.height !== Math.round(h*dpr)) { canvas.width = Math.round(w*dpr); canvas.height = Math.round(h*dpr); }
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr,0,0,dpr,0,0); return { ctx, w, h };
  }
  function baseChart(canvas, yMin, yMax, xLabels, yLabels) {
    const { ctx, w, h } = fitCanvas(canvas), pad = { l: 34, r: 9, t: 11, b: 24 }, pw=w-pad.l-pad.r, ph=h-pad.t-pad.b;
    ctx.clearRect(0,0,w,h); ctx.font='9px "DM Mono", monospace'; ctx.lineWidth=1;
    for(let i=0;i<=4;i++){const y=pad.t+ph*i/4;ctx.strokeStyle=colors.grid;ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();ctx.fillStyle=colors.labels;ctx.textAlign='right';ctx.fillText(yLabels[i],pad.l-5,y+3)}
    xLabels.forEach((label,i)=>{const x=pad.l+pw*i/(xLabels.length-1);ctx.strokeStyle=colors.grid;ctx.beginPath();ctx.moveTo(x,pad.t);ctx.lineTo(x,h-pad.b);ctx.stroke();ctx.fillStyle=colors.labels;ctx.textAlign='center';ctx.fillText(label,x,h-8)});
    const xMap=(v)=>pad.l+pw*v, yMap=(v)=>pad.t+ph-(v-yMin)/(yMax-yMin)*ph;
    return {ctx,w,h,pad,pw,ph,xMap,yMap};
  }
  function line(c, points, color, width=1.5, dash=[]) { const {ctx}=c;ctx.beginPath();ctx.setLineDash(dash);ctx.lineWidth=width;ctx.strokeStyle=color;points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.setLineDash([]); }
  function drawTime() {
    const fm=+controls.fm.value, fc=+controls.fc.value, ac=+controls.amplitude.value, mu=+controls.index.value;
    const tMax=3/fm, duration=1/(fm*1000), messageChart=baseChart(canvases.messageTime,-1.2,1.2,['0','1','2','3','4'],['1','0.5','0','−0.5','−1']);
    const pts=[];for(let i=0;i<=420;i++){let x=i/420;pts.push([messageChart.xMap(x),messageChart.yMap(message(x*3))])}line(messageChart,pts,colors.green,1.7);
    const cycles=Math.min(Math.max(fc/fm*3,28),170), amChart=baseChart(canvases.amTime,-2.7,2.7,['0','1','2','3','4'],['2','1','0','−1','−2']);
    const signal=[],upper=[],lower=[],modeFactor=scheme==='dsbsc'?0:1;
    for(let i=0;i<=1500;i++){let x=i/1500,t=x*tMax,m=message(x*3),envelope=ac*(modeFactor+mu*m),carrier=Math.cos(2*Math.PI*cycles*x);let sig=scheme==='ssb'?ac*m*Math.cos(2*Math.PI*cycles*x):scheme==='vsb'?ac*(.8*m*Math.cos(2*Math.PI*cycles*x)+.2*m*Math.cos(2*Math.PI*(cycles-3)*x)):envelope*carrier;signal.push([amChart.xMap(x),amChart.yMap(sig)]);upper.push([amChart.xMap(x),amChart.yMap(Math.abs(envelope))]);lower.push([amChart.xMap(x),amChart.yMap(-Math.abs(envelope))]);}
    line(amChart,upper,colors.orange,1.2,[4,3]);line(amChart,lower,colors.orange,1.2,[4,3]);line(amChart,signal,colors.blue,1);
    const spec1=baseChart(canvases.messageSpectrum,0,.8,['−2','−1','0','1','2'],['0.6','0.4','0.2','0.1','0']);
    const drawStem=(chart,x,h,color)=>{const px=chart.xMap(x),py=chart.yMap(h),base=chart.yMap(0);chart.ctx.strokeStyle=color;chart.ctx.lineWidth=2;chart.ctx.beginPath();chart.ctx.moveTo(px,base);chart.ctx.lineTo(px,py);chart.ctx.stroke();chart.ctx.fillStyle=color;chart.ctx.beginPath();chart.ctx.arc(px,py,2,0,Math.PI*2);chart.ctx.fill()};
    drawStem(spec1,.5,.52,colors.green);drawStem(spec1,.5,.52,colors.green);drawStem(spec1,.3,.01,colors.green);drawStem(spec1,.7,.01,colors.green);
    const spec2=baseChart(canvases.amSpectrum,0,Math.max(.68,ac*.64),['0','10','20','30','40','50'],['0.6','0.4','0.2','0.1','0']);
    let carrierX=Math.min(.95,fc/50);let levels=scheme==='dsbsc'?0:ac/2;let side=ac*mu/4;
    drawStem(spec2,carrierX,levels,colors.blue);drawStem(spec2,Math.max(.03,carrierX-fm/50),side,colors.orange);drawStem(spec2,Math.min(.98,carrierX+fm/50),side,colors.orange);
    void duration;
  }
  function render() {
    const fm=+controls.fm.value, fc=+controls.fc.value, ac=+controls.amplitude.value, mu=+controls.index.value;
    $('fmOut').textContent=`${fm.toFixed(1)} kHz`; $('fcOut').textContent=`${fc.toFixed(0)} kHz`; $('amplitudeOut').textContent=`${ac.toFixed(1)} V`; $('indexOut').textContent=mu.toFixed(2);
    const pc=ac*ac/2, ps=pc*mu*mu/2, eta=mu*mu/(2+mu*mu)*100;
    $('bandwidth').innerHTML=`${(2*fm).toFixed(1)} <small>kHz</small>`; $('metricIndex').textContent=mu.toFixed(2); $('carrierPower').innerHTML=`${pc.toFixed(3)} <small>W</small>`; $('sidebandPower').innerHTML=`${ps.toFixed(3)} <small>W</small>`; $('efficiency').innerHTML=`${eta.toFixed(1)}<small>%</small>`;
    $('indexOut').classList.toggle('warning',mu>1); $('plotTitle').textContent={conventional:'Conventional AM',dsbsc:'Double sideband suppressed carrier',ssb:'Single sideband',vsb:'Vestigial sideband'}[scheme];
    drawTime();
  }
  function stopAudio(){if(audioOscillator){try{audioOscillator.stop()}catch{}audioOscillator=null}if(audioContext){audioContext.close().catch(()=>{});audioContext=null}playing=false;$('listen').classList.remove('playing');$('listen').querySelector('span:last-child').textContent='Listen';$('listenNote').textContent='Hear the message tone (press to play)'}
  async function toggleAudio(){if(playing){stopAudio();return}try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw new Error();audioContext=new Audio();audioOscillator=audioContext.createOscillator();audioGain=audioContext.createGain();audioOscillator.type=controls.waveform.value;audioOscillator.frequency.value=+controls.fm.value*1000;audioGain.gain.value=.12;audioOscillator.connect(audioGain).connect(audioContext.destination);audioOscillator.start();playing=true;$('listen').classList.add('playing');$('listen').querySelector('span:last-child').textContent='Stop audio';$('listenNote').textContent='Playing message signal · use headphones';}catch{$('listenNote').textContent='Audio is not supported in this browser.'}}
  Object.values(controls).forEach(el=>el.addEventListener('input',render));
  document.querySelectorAll('.scheme').forEach(btn=>btn.addEventListener('click',()=>{scheme=btn.dataset.scheme;document.querySelectorAll('.scheme').forEach(b=>b.classList.toggle('active',b===btn));render()}));
  $('listen').addEventListener('click',toggleAudio);
  $('reset').addEventListener('click',()=>{stopAudio();Object.entries(defaults).forEach(([k,v])=>controls[k].value=v);scheme='conventional';document.querySelectorAll('.scheme').forEach(b=>b.classList.toggle('active',b.dataset.scheme===scheme));render()});
  $('themeToggle').addEventListener('click',()=>{document.body.classList.toggle('light');render()});
  window.addEventListener('resize',render);render();
})();
