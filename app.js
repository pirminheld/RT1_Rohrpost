'use strict';
const $=id=>document.getElementById(id);
const fmt=(n,d=0)=>n.toFixed(d).replace('.',',');
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const neutral=3.325, scale=(4.041-1.105)/2000, dt=.02;
const sense=h=>1.105+scale*h;
let h,v,u,auto,goal,steps,run,historyRows,marks,selected,prev,acc,air,dirty;
const time=()=>steps*dt;
const control=()=>clamp(neutral+.15*scale*(goal-h),3.25,3.4);
function save(){
 const row={t:time(),h,u,y:sense(h),auto,goal};
 historyRows.push(row);dirty=true;
}
function start(on){
 run=on;prev=performance.now();acc=0;
 $('play').textContent=on?'Ⅱ Pause':steps?'▶ Weiter':'▶ Start';
}
function reset(){
 h=600;v=0;u=neutral;auto=false;goal=600;steps=0;marks=[];selected=null;air=0;
 historyRows=[];start(false);save();paint();
}
function tick(){
 if(auto&&steps%5===0)u=control();
 // Local approximation. The lag is illustrative, not identified from open-loop data.
 const targetVelocity=.72*(u-neutral)/scale;
 v+=(targetVelocity-v)*(1-Math.exp(-dt/.35));
 h=clamp(h+dt*v,0,2000);
 if(h===0||h===2000)v=0;
 air=(air+dt*(48+360*(u-neutral)))%32;
 steps++;
 if(steps%5===0)save();
 if(steps>=6000){selected=null;start(false)}
}
function frame(now){
 if(run){
  acc+=Math.max(0,Math.min(.2,(now-prev)/1000))*Number($('speed').value);prev=now;
  while(run&&acc>=dt){acc-=dt;tick()}
  paint();
 }
 requestAnimationFrame(frame);
}
function change(val){
 if(auto||steps>=6000)return;
 u=clamp(Math.round(val),3250,3400)/1000;
 save();paint();
}
$('valve').oninput=e=>change(+e.target.value);
$('less').onclick=()=>change(1000*u-10);
$('more').onclick=()=>change(1000*u+10);
$('zero').onclick=()=>change(1000*neutral);
$('set').oninput=e=>{goal=+e.target.value;u=control();save();paint()};
function mode(on){
 if(auto===on)return;
 auto=on;
 if(auto){goal=clamp(Math.round(h/10)*10,100,1900);u=control()}
 save();paint();
}
$('auto').onclick=()=>mode(true);
$('hand').onclick=()=>mode(false);
$('play').onclick=()=>{if(run)save();selected=null;start(!run);dirty=true;paint()};
$('reset').onclick=reset;
$('mark').onclick=()=>{const t=historyRows[selected??historyRows.length-1].t;
 const i=marks.indexOf(t);if(i<0){if(marks.length>=8)marks.shift();marks.push(t)}else marks.splice(i,1);
 dirty=true;paint()};
$('unit').onchange=()=>{dirty=true;paint()};
const tubeY=x=>324-x*.129;
$('ticks').innerHTML=Array.from({length:21},(_,i)=>'<path d="M'+(i%2?87:80)+' '+tubeY(i*100)+'H97" stroke="#647785"/>'+(i%2?'':'<text x="74" text-anchor="end" y="'+(tubeY(i*100)+5)+'">'+(i*100)+'</text>')).join('');
const span=()=>Math.max(20,Math.ceil(time()/10)*10);
function graph(id,top){
 const mm=$('unit').value==='h', end=span(), bot=top?149:114;
 const X=t=>65+437*t/end;
 let lo=3.25,hi=3.4;
 if(top){
  let low=600,high=600;
  for(const p of historyRows){low=Math.min(low,p.h,p.auto?p.goal:2000);high=Math.max(high,p.h,p.auto?p.goal:0)}
  lo=Math.max(0,Math.floor((low-80)/100)*100);
  hi=Math.min(2000,Math.ceil((high+80)/100)*100);
 }
 const Y=x=>bot-(bot-12)*(x-lo)/(hi-lo);
 let svg='';
 for(let i=0;i<=4;i++){
  const n=lo+i*(hi-lo)/4,y=Y(n);
  svg+='<path stroke="#dbe4e6" d="M65 '+y+'H502"/><text x="58" y="'+(y+5)+'" text-anchor="end">'+(top?(mm?fmt(n):fmt(sense(n),3)):fmt(n,3))+'</text>';
 }
 for(let i=0;i<=5;i++){
  const t=i*end/5,x=X(t);
  svg+='<path stroke="#dbe4e6" d="M'+x+' 12V'+bot+'"/><text x="'+x+'" y="'+(bot+20)+'" text-anchor="middle">'+t+(i===5?' s':'')+'</text>';
 }
 let line='',ref='',last=null;
 for(const p of historyRows){
  const x=X(p.t).toFixed(2),y=Y(top?p.h:p.u).toFixed(2);
  if(top&&p.auto)ref+=(last?.auto?'H'+x+'V':'M'+x+' ')+Y(p.goal).toFixed(2);
  line+=!last?'M'+x+' '+y:top?'L'+x+' '+y:'H'+x+'V'+y;
  last=p;
 }
 if(ref)svg+='<path stroke="#2c60b0" stroke-dasharray="6 4" stroke-width="2" fill="none" d="'+ref+'"/>';
 svg+='<path stroke="'+(top?'#087f7c':'#a45e06')+'" stroke-linejoin="round" stroke-width="2.7" fill="none" d="'+line+'"/>';
 for(const t of marks)svg+='<path d="M'+X(t)+' 12V'+bot+'" stroke="#8c5292" stroke-dasharray="4 3"/>';
 const p=historyRows[selected??historyRows.length-1],px=X(p.t);
 if(selected!==null)svg+='<path stroke="#173241" d="M'+px+' 12V'+bot+'"/>';
 $(id).innerHTML=svg+'<circle cx="'+px+'" cy="'+Y(top?p.h:p.u)+'" r="4" fill="#173241"/>';
}
function inspect(e){
 const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM().inverse());
 const t=clamp((pt.x-65)*span()/437,0,time());
 selected=historyRows.reduce((best,p,i)=>Math.abs(p.t-t)<=Math.abs(historyRows[best].t-t)?i:best,0);
 dirty=true;paint();
}
for(const id of ['upper','lower'])$(id).onclick=inspect;
$('cursor').onclick=()=>{selected=null;dirty=true;paint()};
function paint(){
 const y=tubeY(h),done=steps>=6000;
 $('capsule').setAttribute('transform','translate(0 '+y+')');
 $('laser').setAttribute('d','M142 325V'+y);
 $('goal').setAttribute('d',auto?'M87 '+tubeY(goal)+'H197':'');
 $('reading').setAttribute('d','M80 '+y+'H108');
 $('stream').setAttribute('stroke-dashoffset',-air*26/32);
 let arrows='';
 for(let j=0;j<9;j++){
  const pos=318-j*32-air;
  if(pos>y+12&&pos<319)for(const x of [121,163])arrows+='<path d="M'+(x-4)+' '+pos+'l4 -6 4 6"/>';
 }
 $('air').innerHTML=arrows;
 $('height').textContent=fmt(h)+' mm';
 $('clock').textContent=fmt(time(),1)+' s';
 $('status').textContent=done?'Aufzeichnung beendet · 120 s':h===0||h===2000?'Rohrende erreicht · Messbereich verlassen':run?'Aufzeichnung läuft':steps?'Pause · Kurven zum Ablesen antippen':'Bereit · Starten Sie die Aufzeichnung';
 $('volts').textContent=$('dac').textContent=fmt(u,3)+' V';
 $('want').textContent=fmt(goal)+' mm';
 $('ain').textContent=fmt(sense(h),3)+' V';
 $('hand').setAttribute('aria-pressed',!auto);$('auto').setAttribute('aria-pressed',auto);
 $('manual').hidden=auto;$('automatic').hidden=!auto;
 $('valve').value=Math.round(1000*u);$('set').value=goal;
 $('info').textContent=auto?'Regeldifferenz e = '+fmt(goal-h)+' mm':'Sie stellen das Ventil selbst. Der Laser misst die Höhe weiter.';
 for(const id of ['play','valve','set','more','less','zero','hand','auto'])$(id).disabled=done;
 if(!dirty)return;
 $('legend').textContent=$('unit').value==='h'?'Schwebehöhe h in mm':'Sensorspannung in V · AIN0';
 $('goalKey').hidden=!historyRows.some(p=>p.auto);
 graph('upper',true);graph('lower',false);
 const p=historyRows[selected??historyRows.length-1];
 $('cursor').textContent=fmt(p.t,2)+' s · '+fmt(p.h)+' mm · AIN0 '+fmt(p.y,3)+' V · DAC0 '+fmt(p.u,3)+' V'+(selected===null?'':' · Live ↩');
 $('mark').textContent=marks.includes(p.t)?'Markierung entfernen':'Zeitpunkt markieren';
 dirty=false;
}
$('export').onclick=()=>{
 const rows=historyRows.map(p=>[fmt(p.t,2),fmt(p.h,1),fmt(p.y,4),fmt(p.u,3),p.auto?'Automatik':'Hand',p.auto?p.goal:'',marks.includes(p.t)?'x':''].join(';'));
 const url=URL.createObjectURL(new Blob(['\ufeffZeit_s;Hoehe_mm;AIN0_V;DAC0_V;Betrieb;Soll_mm;Markierung\n'+rows.join('\n')],{type:'text/csv;charset=utf-8'}));
 const a=document.createElement('a');a.href=url;a.download='Rohrpost_Simulation.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
};
function openDialog(id){if(run)$('play').click();$(id).showModal()}
$('help').onclick=()=>openDialog('guide');$('qrBtn').onclick=()=>openDialog('qr');
document.querySelectorAll('.dismiss').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('beam').onclick=()=>$('beam').setAttribute('aria-pressed',document.body.classList.toggle('project'));
document.addEventListener('visibilitychange',()=>{if(document.hidden&&run)$('play').click()});
reset();requestAnimationFrame(frame);
