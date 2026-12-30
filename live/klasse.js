// Align ticks to round multiples, leaving room above and below the signal.
function measurementAxis(valid,isH){
 const min=valid.reduce((a,b)=>Math.min(a,b)),max=valid.reduce((a,b)=>Math.max(a,b));
 const pad=Math.max(isH?5:0.01,(max-min)*0.08);
 const a=min-pad,b=max+pad,unit=10**Math.floor(Math.log10((b-a)/5));
 for(const factor of [1,2,5,10,20]){
  const tick=factor*unit,first=Math.floor(a/tick+1e-8),last=Math.ceil(b/tick-1e-8);
  if(last-first<=5)return {lo:first*tick,hi:last*tick,tick,count:last-first};
 }
}
function paintStep(c){
 const w=c.getBoundingClientRect().width;if(!w)return;const d=devicePixelRatio||1;c.width=w*d;c.height=330*d;const x=c.getContext('2d');x.scale(d,d);x.clearRect(0,0,w,330);x.font=(w>700?'bold 14px':'11px')+' Segoe UI';
 const s=state?.step_test;if(!s?.samples?.length){x.fillStyle='#6c8587';x.fillText('Noch keine Messkurve.',20,35);return;}
 const edge=s.edge??s.baseline,tmin=-edge,tmax=Math.max(s.duration,s.samples.at(-1).t-edge),left=58,right=w-15,px=t=>left+(t-tmin)/(tmax-tmin)*(right-left);
 function plot(key,top,bottom,color,label){
  const isH=key==='y';
  const values=s.samples.map(p=>isH?p.h:p.u);
  const valid=values.filter(Number.isFinite);
  x.fillStyle='#395e60';x.fillText(label,left,top-10);
  if(!valid.length){
   x.fillText(isH?'Höhe fehlt – Kalibrierung prüfen':'Kein Ventilwert',left,(top+bottom)/2,right-left);
   return;
  }
  const {lo,hi,tick:spacing,count}=measurementAxis(valid,isH);
  const py=v=>bottom-(v-lo)/(hi-lo)*(bottom-top);
  for(let j=0;j<=count;j++){
   const v=lo+spacing*j,y=py(v);
   x.strokeStyle='#e1e9e6';x.setLineDash([]);x.beginPath();x.moveTo(left,y);x.lineTo(right,y);x.stroke();
   x.fillText(v.toFixed(isH?0:spacing<0.01?3:2).replace('.',','),3,y+4,left-6);
  }
  x.save();x.beginPath();x.rect(left,top,right-left,bottom-top);x.clip();
  x.strokeStyle=color;x.lineWidth=2;x.beginPath();
  values.forEach((v,i)=>{
   if(!Number.isFinite(v))return;
   const xx=px(s.samples[i].t-edge);
   if(!Number.isFinite(values[i-1]))x.moveTo(xx,py(v));
   else {if(!isH)x.lineTo(xx,py(values[i-1]));x.lineTo(xx,py(v));}
  });
  x.stroke();
 x.restore();
 if(s.returned!=null){
  const at=px(s.returned-edge);
  x.strokeStyle='#426495';x.setLineDash([4,3]);x.beginPath();x.moveTo(at,top);x.lineTo(at,bottom);x.stroke();
  if(key==='y'){x.fillStyle='#426495';const label='Rückkehr '+(s.returned-edge).toFixed(1)+' s';x.fillText(label,Math.max(left,at-x.measureText(label).width-5),top+13);}
 }
 x.strokeStyle='#bd8336';x.setLineDash([3,4]);x.beginPath();x.moveTo(px(0),top);x.lineTo(px(0),bottom);x.stroke();x.setLineDash([]);
 }
 plot('u',30,118,'#bc8339','Ventilspannung Uᵧ in V');
 plot('y',158,302,'#137e6b','Höhe h in mm');
 x.fillStyle='#65807c';

  const ideal=(tmax-tmin)/Math.max(3,Math.floor((right-left)/88));
  const unit=Math.pow(10,Math.floor(Math.log10(ideal)));
  const interval=unit*[1,2,2.5,5,10].find(v=>v*unit>=ideal);
  x.textAlign='center';
  for(let i=Math.ceil(tmin/interval);i<=Math.floor(tmax/interval);i++){
   const t=i*interval,label=Number(t.toFixed(3))+' s';
   x.fillText(label,Math.min(w-x.measureText(label).width/2-3,px(t)),322);
  }
  }
const el=id=>document.getElementById(id);
let state=null,held=false,online=false;
const voltage=v=>Number.isFinite(v)?v.toFixed(3).replace('.',',')+' V':'–';
function draw(){
 if(!state)return;
 const s=state.step_test;
 el('status').className=held||!online||state.source!=='usb'?'wait':'';
 el('status').textContent=held?'Standbild':!online?'Letzter Stand':state.source==='usb'?'● Live · USB':state.source==='demo'?'Simulation':'Kein Gerät';
 el('phase').textContent=({baseline:'Vorlauf',response:'Sprung',postrun:'Nachlauf',complete:'Abgeschlossen',aborted:'Abgebrochen'})[s?.status]||'Vorbereitung';
 el('mm').textContent=state.mm==null?'–':state.mm+' mm';
 el('ain').textContent=voltage(state.ain);
 el('dac').textContent=state.source==='none'?'–':voltage(state.dac);
 const c=el('tube').getContext('2d');
 c.clearRect(0,0,216,460);c.fillStyle='#edf7f5';c.fillRect(88,16,108,420);c.strokeStyle='#639b98';c.lineWidth=3;c.strokeRect(88,16,108,420);
 c.font='21px Segoe UI';c.fillStyle='#264e50';c.textAlign='right';
 for(const n of [0,1000,2000])c.fillText(n,77,423-.19*n);
 if(state.mm!=null){c.fillStyle='#f4b545';c.fillRect(96,399-.19*Math.max(0,Math.min(2000,state.mm)),92,34)}
 paintStep(el('chart'));
 el('values').textContent=s?'t = 0 beim ersten Spannungssprung':'Warten auf den Sprungversuch';
 el('save').disabled=!s?.samples.length;
 el('freeze').disabled=false;
 el('freeze').textContent=held?'Live fortsetzen':'Bild anhalten';
 el('info').textContent=(held?'Standbild auf diesem Gerät':online?'Nur Anzeige · Anhalten gilt nur für dein Gerät':'Keine Verbindung · Letzte Anzeige')+' · '+state.stamp;
}
let latest=null,received=0;
function receive(msg){
 const frame=JSON.parse(msg.data);
 if(frame.step_test)frame.step_test.samples=frame.step_test.samples.map(([t,y,u,h])=>({t,y,u,h}));
 frame.stamp=new Date().toLocaleTimeString('de-DE');
 received=Date.now();latest=frame;online=true;
 if(!held){state=frame;draw()}
}
el('freeze').onclick=()=>{held=!held;if(!held)state=latest;draw()};
el('save').onclick=()=>{
 const image=document.createElement('canvas');image.width=2000;image.height=930;
 const x=image.getContext('2d');x.scale(2,2);x.fillStyle='white';x.fillRect(0,0,1000,465);x.fillStyle='#153f43';x.font='bold 22px Segoe UI';
 x.fillText('FTS   RT1 · Rohrpost   /   '+(state.source==='demo'?'Simulation':'Messung')+'   /   '+el('phase').textContent+'   /   '+state.stamp,25,34);
 x.font='18px Segoe UI';x.fillText('Uᵧ = '+el('dac').textContent+'     h = '+el('mm').textContent,25,68);
 const plot=document.createElement('canvas');plot.getBoundingClientRect=()=>({width:950});paintStep(plot);x.drawImage(plot,25,82,950,330);
 x.fillText(el('values').textContent,25,445);
 const link=document.createElement('a');link.download='RT1_Rohrpost.png';link.href=image.toDataURL();link.click();
};
window.addEventListener('resize',draw);

function notice(title,text){
 el('status').className='wait';el('status').textContent=title;el('info').textContent=text;
}
function start(){
 const params=new URLSearchParams(location.hash.slice(1));
 const channel=params.get('c'),token=params.get('t');
 if(!/^rohrpost:[A-Za-z0-9_-]{16}$/.test(channel)||!token){
  notice('Kein Zugang','Scanne den aktuellen QR-Code deiner Lehrkraft. Du kannst dann die Messkurven anhalten und als Bild sichern.');
  el('values').textContent='Für diesen Versuch ist ein QR-Code erforderlich.';return;
 }
 let clientId='rt1-'+crypto.randomUUID();
 try{
  const k='rt1-rohrpost-viewer';
  clientId=localStorage.getItem(k)||clientId;
  localStorage.setItem(k,clientId);
 }catch{}
 const query=new URLSearchParams({v:'1.1',accessToken:token,channels:channel,clientId});
 const stream=new EventSource('https://main.realtime.ably.net/sse?'+query);
 stream.onmessage=event=>{
  const msg=JSON.parse(event.data);
  if(msg.name==='werte')receive(msg);
 };
 stream.onerror=()=>{
  online=false;
  if(state)draw();else notice('Keine Verbindung','Internetverbindung und aktuellen QR-Code prüfen.');
 };
 window.addEventListener('pagehide',()=>stream.close());
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 setInterval(()=>{if(received&&online&&Date.now()-received>7000)stream.onerror()},1000);
 setTimeout(()=>{if(!received)notice('Keine Messdaten','Freigabe und Internetverbindung prüfen. Bei abgelaufenem Zugang den neuen QR-Code scannen.')},10000);
}
start();
