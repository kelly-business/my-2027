{
/* ---------- helpers ---------- */
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dt=s=>{const[a,b,c]=s.split('-');return new Date(+a,b-1,+c)}, plus=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return iso(d)};
const wk=s=>plus(s,-dt(s).getDay()), say=(s,o)=>dt(s).toLocaleDateString('en-US',o||{weekday:'short',month:'short',day:'numeric'});
let T=iso(new Date());
const rel=s=>!s?'':s===T?'Today':s===plus(T,1)?'Tomorrow':s===plus(T,-1)?'Yesterday':say(s);
const low=s=>rel(s).replace(/^(Today|Tomorrow|Yesterday)$/,x=>x.toLowerCase());
const money=n=>(+n||0).toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:(+n||0)%1?2:0}), num=n=>(+n||0).toLocaleString('en-US');
const pct=(a,b)=>b>0?Math.max(0,Math.min(100,(+a||0)/b*100)):0;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const merge=(a,b)=>{const o={...a};for(const k in b)o[k]=b[k]&&typeof b[k]==='object'&&!Array.isArray(b[k])?merge(o[k]&&typeof o[k]==='object'?o[k]:{},b[k]):b[k];return o};
const svg=(p,v='0 0 24 24')=>`<svg viewBox="${v}" aria-hidden="true">${p}</svg>`;
const ring0=svg('<circle cx="12" cy="12" r="11"/>'), box=svg('<circle cx="12" cy="12" r="9.500"/><path class="t" d="M7.500 12.500l3 3 6-6.500"/>');
const I={x:svg('<path d="M6 6l12 12M18 6L6 18"/>'),back:svg('<path d="M15 5l-7 7 7 7"/>'),next:svg('<path d="M9 5l7 7-7 7"/>'),find:svg('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>'),
 gear:svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>')};

/* ---------- saved data ---------- */
let items={}, days={}, cfg={}, ready=false, canSave=true, refs=null;
const DEF={fol:2000,pr:10,fetch:0,mode:'auto',spark:true,name:'Kelly',hide:{},pet:true,petn:'Coco',petp:false,verse:true};
const C=k=>cfg[k]??DEF[k];
const store={items:{},days:{},cfg:{}}, pend={};           // store = what the database last said; pend = my changes on their way
function rebuild(){
  items={...store.items};days={...store.days};cfg=store.cfg.main||{};
  for(const key in pend){const[g,id]=key.split('/'),p=pend[key];for(const c of [p.fly,p.next]){if(!c)continue;
    const m=g==='items'?items:g==='days'?days:null;
    if(!m){cfg=merge(cfg,c.data);continue}
    if(c.del)delete m[id];else m[id]=c.whole?c.data:merge(m[id]||{},c.data)}}
}
function put(g,id,data,o={}){
  if(!ready){toast('One moment, your planner is still opening.');return false}
  const key=g+'/'+id,p=pend[key]??={};
  p.next=p.next&&!o.del&&!o.whole&&!p.next.del?{...p.next,data:merge(p.next.data,data)}:{data,...o};
  p.t??=Date.now();rebuild();paint();outbox();push(key);return true
}
async function push(key){
  const p=pend[key];if(!p||p.fly||!p.next)return;
  const[g,id]=key.split('/');p.fly=p.next;p.next=null;const c=p.fly;
  try{
    const ref=refs(g,id);
    const go=()=>c.del?ref.delete():c.whole||!store[g][id]?ref.set(merge({},c.data)):ref.update(c.data);
    try{await go()}catch(e){if(e?.code!=='unavailable'&&e?.code!=='resource_exhausted')throw e;await new Promise(r=>setTimeout(r,1200+Math.random()*800));await go()}
    if(c.del)delete store[g][id];else store[g][id]=c.whole?c.data:merge(store[g][id]||{},c.data);
    p.fly=null;p.bad='';if(p.next)push(key);else delete pend[key];outbox();net();
  }catch(e){
    p.next=p.next?(p.next.del||p.next.whole?p.next:{...c,data:merge(c.data,p.next.data)}):c;p.fly=null;p.bad=e?.code||'unavailable';
    net();
  }
}
/* changes that have not reached the saved planner yet are kept on this device and sent again when the connection is back */
let me='',netOn=false;
function outbox(){try{const o={};for(const k in pend){const l=[pend[k].fly,pend[k].next].filter(Boolean);if(l.length)o[k]=l.length>1&&!l[1].del&&!l[1].whole&&!l[0].del?{...l[0],data:merge(l[0].data,l[1].data)}:l.at(-1)}
  Object.keys(o).length?localStorage.setItem('unsent-'+me,JSON.stringify(o)):localStorage.removeItem('unsent-'+me)}catch{}}
function unsent(){let o;try{o=JSON.parse(localStorage.getItem('unsent-'+me)||'null')}catch{}for(const k in o||{}){pend[k]={next:o[k],t:Date.now()};push(k)}if(o)rebuild()}
function net(){const l=Object.values(pend),full=l.some(p=>p.bad==='quota_exceeded'),wait=l.some(p=>p.bad||Date.now()-p.t>6000)||l.length&&!navigator.onLine;
  if(full)note('Your planner is full, so the last change is not saved. Delete some old lines, then','retry');
  else if(wait)note('You’re offline or the connection is weak. Keep going: your changes are kept on this device and will save when you’re back. You can also','retry');
  else if(netOn)note('');netOn=!!(full||wait)}
const again=all=>{for(const k in pend)if(all||pend[k].bad&&!/invalid|quota/.test(pend[k].bad)){pend[k].bad='';push(k)}};
setInterval(()=>{if(ready){net();if(navigator.onLine)again()}},8000);
addEventListener('online',()=>{again();net()});addEventListener('offline',net);
const add=(kind,data)=>{const id=uid();return put('items',id,{kind,c:Date.now(),...data},{whole:true})?id:null};
const edit=(id,d)=>put('items',id,d);
function del(ids){const keep=ids.map(id=>[id,items[id]]).filter(x=>x[1]);keep.forEach(([id])=>put('items',id,{},{del:true}));
  toast(keep.length>1?keep.length+' deleted.':'Deleted.','Undo',()=>keep.forEach(([id,d])=>put('items',id,d,{whole:true})))}
const all=k=>Object.entries(items).filter(([,d])=>d.kind===k).map(([id,d])=>({...d,id})).sort((a,b)=>(a.c||0)-(b.c||0));
const D=s=>days[s]||{};
const byDate=(a,b)=>(a.on||'9999').localeCompare(b.on||'9999')||(a.c-b.c);

/* ---------- what each kind of entry holds ---------- */
const STG=['Idea','Filmed','Edited','Scheduled','Posted'], OUT=['To contact','Emailed','Replied','Yes','No thanks'], LVL=['Want to learn','Learning','Got it'], REP=['Once','Daily','Weekly','Monthly'];
const note_=['note','Notes','area'];
const K={
 todo:{n:'to-do',at:['todos','list'],f:[['t','What needs doing?'],['on','Day','date'],note_]},
 reset:{n:'reset step',at:['todos','reset'],f:[['t','Step']],ideas:['Laundry','Change my sheets','Tidy my room','Plan meals','Check school due dates','Plan this week’s videos','Clear my camera roll']},
 asg:{n:'assignment',at:['school','work'],f:[['t','Assignment'],['cls','Class','class'],['on','Due','date'],note_]},
 exam:{n:'exam',at:['school','exams'],f:[['t','Exam or test'],['cls','Class','class'],['on','Date','date'],['note','What it covers','area']]},
 study:{n:'study session',at:['school','plan'],f:[['t','What will you study?'],['cls','Class','class'],['on','Day','date'],note_]},
 grade:{n:'grade',at:['school','grades'],f:[['t','What was it for?'],['cls','Class','class'],['got','Score','number'],['of','Out of','number'],['w','Weight','number','Optional. Leave blank if everything counts the same.']]},
 course:{n:'class',at:['school','grades'],f:[['t','Class name'],['cr','Credits','number'],['goal','Grade I’m aiming for'],note_]},
 video:{n:'video',at:['channel','videos'],f:[['t','Video idea'],['st','Stage','select',STG],['on','Post day','date'],['note','Hook, caption or shots','area'],['url','Link','url']]},
 fol:{n:'follower count',at:['channel','growth'],f:[['v','Followers','number'],['ap','App','select',['Instagram','TikTok']],['on','Date','date']]},
 brand:{n:'brand',at:['channel','brands'],f:[['t','Brand'],['st','Where it stands','select',OUT],['on','Contacted on','date'],['fu','Follow up on','date'],['via','Email or form used'],note_]},
 pr:{n:'PR package',at:['channel','pr'],f:[['t','Brand'],['what','What came?'],['on','Arrived','date'],['due','Post by','date'],note_]},
 goal:{n:'goal',at:['goals','list'],f:[['t','Goal'],['now','Where I am now','number'],['to','Number to reach','number','Optional. Leave both blank for a simple check-off goal.'],['on','By','date'],['steps','Little steps','area','Optional. Write one step on each line, in order.'],['note','Why it matters','area']]},
 chal:{n:'30-day challenge',at:['goals','thirty'],f:[['t','Challenge'],['on','Start day','date'],['note','Rules or reward','area']]},
 dare:{n:'weekly dare',at:['goals','dare'],f:[['t','Dare'],['on','Week of','date'],['note','How it went','area']]},
 skill:{n:'skill',at:['goals','skills'],f:[['t','Skill'],['st','Level','select',LVL],['n','Practice sessions','number'],note_]},
 habit:{n:'habit',at:['habits','habits'],f:[['t','Habit'],note_],ideas:['Read 10 minutes','Make my bed','Stretch','Film one clip','No phone in bed','Say one kind thing to myself']},
 night:{n:'night step',at:['habits','night'],f:[['t','Step']],ideas:['Skincare','Pick tomorrow’s outfit','Tidy for 10 minutes','Pack my school bag','Write tomorrow’s top 3','Phone away']},
 stud:{n:'study step',at:['habits','study'],f:[['t','Step']],ideas:['Clear my desk','Phone in another room','Check what’s due','Study 25 minutes','Take a 5 minute break','Go over my notes']},
 skin:{n:'skincare step',at:['care','skin'],f:[['t','Step or product'],['when','When','select',['Both','Morning','Night']]],ideas:['Cleanser','Toner','Serum','Moisturizer','Sunscreen']},
 chore:{n:'chore',at:['house','chores'],f:[['t','Chore'],['rep','How often','select',REP]],ideas:['Dishes','Laundry','Vacuum','Take out trash','Clean bathroom','Wipe kitchen counters']},
 groc:{n:'grocery item',at:['house','list'],f:[['t','Item'],['q','How much']]},
 save:{n:'savings goal',at:['money','goals'],f:[['t','Saving for'],['to','Goal amount ($)','number'],['now','Saved for this so far ($)','number'],['on','By','date'],note_]},
 wish:{n:'wishlist item',at:['fun','wish'],f:[['t','Item'],['price','Price ($)','number'],['url','Link','url'],note_]},
 buck:{n:'bucket list item',at:['fun','bucket'],f:[['t','I want to'],['on','Maybe by','date'],note_]},
 fet:{n:'Fetch points',at:['fun','fetch'],f:[['v','Points you have now','number'],['on','Date','date'],['note','What you got points for']]},
};
const START={todo:()=>({on:T}),grade:()=>({of:100}),video:()=>({st:'Idea'}),fol:()=>({on:T,ap:'Instagram'}),brand:()=>({st:'To contact'}),pr:()=>({on:T}),chal:()=>({on:T}),dare:()=>({on:wk(T)}),skill:()=>({st:LVL[0]}),skin:()=>({when:'Both'}),chore:()=>({rep:'Weekly'}),fet:()=>({on:T})};
const DARES=['Pitch a brand that feels out of reach','Film a video in a style you’ve never tried','Ask a question in class','Post the video you keep putting off','Cook something new','Spend one evening without scrolling','Study a topic before it’s assigned','Learn one new editing trick','Declutter one drawer','Compliment a stranger','Write down five things you’re proud of','Get up an hour earlier one day'];

/* ---------- small pieces ---------- */
const B=(a,id,x,inner,cls='',more='')=>`<button type="button" class="${cls}" data-a="${a}" data-id="${esc(id)}" data-x="${esc(x)}" ${more}>${inner}</button>`;
const ck=(a,id,x,on,label,h)=>B(a,id,x,h===1?box:h||box,'ck',`role="checkbox" aria-checked="${!!on}" aria-label="${esc(label)}"`);
const row=(i,{c='',sub='',right='',off}={})=>`<li class="r ${off?'off':''}">${c}${B('open',i.id,'',`<span>${esc(i.t)}</span>${sub?`<small>${sub}</small>`:''}`,'main')}${right}</li>`;
const rows=a=>a.length?`<ul class="rows">${a.join('')}</ul>`:'';
const done=i=>ck('done',i.id,'',i.done,'Done: '+i.t);
const empty=t=>`<p class="empty">${t}</p>`;
const dot=a=>a.filter(Boolean).map(esc).join(' · ');
const ideas=k=>{const have=new Set(all(k).map(i=>i.t.toLowerCase())),l=(K[k].ideas||[]).filter(t=>!have.has(t.toLowerCase()));return l.length&&have.size<5?`<div class="ideas"><p>Ideas you can tap to add</p><div>${l.map(t=>B('idea',k,t,'+ '+esc(t))).join('')}</div></div>`:''};
const doneList=(a,f,label='Done')=>a.length?`<details class="dn"><summary class="link" style="cursor:pointer;padding-block:14px">${label} (${a.length})</summary>${rows(a.slice().reverse().slice(0,60).map(f))}</details>`:'';
const ring=p=>`<svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="38" fill="none" stroke="var(--line)" stroke-width="3.500"/>${p>0?`<circle cx="42" cy="42" r="38" fill="none" stroke="var(--accent)" stroke-width="3.500" stroke-dasharray="${(p/100*238.760).toFixed(1)} 300" transform="rotate(-90 42 42)"/>`:''}<text x="42" y="49" text-anchor="middle">${Math.round(p)}%</text></svg>`;
const pager=(label,a)=>`<div class="pager">${B(a,'',-1,I.back,'','aria-label="Earlier"')}<b>${label}</b>${B(a,'',1,I.next,'','aria-label="Later"')}</div>`;
const latest=(k,f=()=>true)=>all(k).filter(f).sort((a,b)=>(a.on||'').localeCompare(b.on||'')||a.c-b.c).at(-1);
const folNow=()=>latest('fol',i=>i.ap!=='TikTok')?.v||0;
const link=u=>/^https:\/\//i.test(u||'')?`<a class="pill" style="display:grid;place-items:center;text-decoration:none" href="${esc(u)}" target="_blank" rel="noopener">Open</a>`:'';
let charts={};
function chart(id,pts,{line,goal,unit=''}){charts[id]={pts,line,goal,unit};return `<svg class="chart" id="${id}" role="img" aria-label="Chart, ${pts.length} entries"></svg><p class="tip" id="${id}t">${pts.length?'Tap the chart to see a day.':''}</p>`}
function draw(){for(const id in charts){const el=document.getElementById(id);if(!el)continue;const{pts,line,goal,unit}=charts[id],W=el.clientWidth,H=190,L=44,b=26,vals=pts.map(p=>p.v??0),max=Math.max(goal||0,...vals,1)*1.08,x=i=>pts.length>1?L+10+(W-L-20)*i/(pts.length-1):W/2+L/2,y=v=>H-b-(H-b-16)*v/max,col='var(--accent)';
  let s=`<line x1="${L}" x2="${W}" y1="${H-b}" y2="${H-b}" stroke="var(--line)"/>`;
  if(goal)s+=`<line x1="${L}" x2="${W}" y1="${y(goal)}" y2="${y(goal)}" stroke="var(--mute)" stroke-dasharray="2 5"/><text x="${L-6}" y="${y(goal)+4}" text-anchor="end">${goal>=10000?(goal/1000)+'k':goal}</text>`;
  s+=`<text x="${L-6}" y="${H-b+4}" text-anchor="end">0</text>`;
  if(line){s+=`<polyline fill="none" stroke="${col}" stroke-width="2.500" stroke-linejoin="round" points="${pts.map((p,i)=>x(i)+','+y(p.v)).join(' ')}"/>`+pts.map((p,i)=>pts.length<40||i===pts.length-1?`<circle cx="${x(i)}" cy="${y(p.v)}" r="4.500" fill="${col}" stroke="var(--row)" stroke-width="2"/>`:'').join('')}
  else{const w=Math.min(24,(W-L-20)/pts.length-3);s+=pts.map((p,i)=>p.v?`<path d="M${x(i)-w/2} ${H-b}V${Math.min(y(p.v)+4,H-b)}q0-4 4-4h${w-8}q4 0 4 4V${H-b}Z" fill="${col}"/>`:'').join('')}
  if(pts.length){s+=`<text x="${pts.length>1?L:x(0)}" y="${H-6}" text-anchor="${pts.length>1?'start':'middle'}">${say(pts[0].d,{month:'short',day:'numeric'})}</text>`;if(pts.length>1)s+=`<text x="${W}" y="${H-6}" text-anchor="end">${say(pts.at(-1).d,{month:'short',day:'numeric'})}</text>`}
  const hw=(W-L)/Math.max(pts.length,1);s+=pts.map((p,i)=>`<rect class="hit" data-tip="${id}" data-t="${esc(say(p.d)+': '+(p.v==null?'nothing logged':num(p.v)+unit))}" x="${x(i)-hw/2}" y="0" width="${hw}" height="${H}"/>`).join('');el.innerHTML=s}}
new ResizeObserver(()=>draw()).observe(document.body);

/* per-day tick lists: habits (h), night routine (n), study routine (s), skincare (k), weekly reset (r) */
const tick=(m,i,day,x,h=1)=>ck('tick',i.id+(x||''),m+'|'+day,D(day)[m]?.[i.id+(x||'')],i.t+(day===T||day[0]==='w'?'':', '+say(day)),h);
const checklist=(k,m,day,msg)=>{const a=all(k),n=a.filter(i=>D(day)[m]?.[i.id]).length;return (a.length?`<div class="meter"><i style="width:${pct(n,a.length)}%"></i></div><p class="empty">${n} of ${a.length} done</p>`:empty(msg))+rows(a.map(i=>row(i,{c:tick(m,i,day),off:D(day)[m]?.[i.id]})))+ideas(k)};
const nextUp=()=>[...all('asg'),...all('exam')].filter(i=>!i.done).sort(byDate);
const schoolRow=i=>row(i,{c:done(i),off:i.done,sub:dot([i.kind==='exam'?'Exam':'',i.cls,rel(i.on)])});
const taskRow=i=>row(i,{c:done(i),off:i.done,sub:i.on&&i.on!==T?rel(i.on):''});
const chorePer=i=>{const l=i.last;return !!l&&(i.rep==='Daily'?l===T:i.rep==='Weekly'?l>=wk(T):i.rep==='Monthly'?l.slice(0,7)===T.slice(0,7):true)};
const videoRow=i=>{const s=STG.indexOf(i.st),n=STG[s+1];return row(i,{sub:dot([rel(i.on),i.note?.slice(0,80)]),right:n?B('stage',i.id,n,'Mark '+n.toLowerCase(),'pill'):link(i.url)})};

/* ---------- ready-made plans (the words are in plans.js) ---------- */
const W=()=>'w'+wk(T), chalOf=i=>PLANS.challenges.find(c=>c.id===i.plan), ticked=i=>Object.values(i.d||{}).filter(Boolean).length;
const nextDay=i=>{if(i.last===T&&i.d?.[i.ld])return i.ld;for(let x=1;x<=30;x++)if(!i.d?.[x])return x;return 0};
const subj=t=>PLANS.subjects.find(x=>x.m.test(t||'')), myClasses=()=>all('course').filter(c=>!c.done);
const studyOf=n=>{const w=Math.round(dt(wk(T))/6048e5),cs=myClasses();
  if(!cs.length)return PLANS.week[n].s.map(([t,m],x)=>({id:'d'+n+'s'+x,t,sub:m+' minutes'}));
  const out=PLANS.days[n].map(k=>{const c=cs.find(c=>subj(c.t)?.id===k);if(!c)return;const u=subj(c.t),when=PLANS.days.flatMap((d,x)=>d.includes(k)?[x]:[]),[t,m]=u.s[(w*when.length+when.indexOf(n))%u.s.length];return {id:'d'+n+k,t,cls:c.t,sub:dot([c.t,m+' minutes'])}}).filter(Boolean);
  cs.filter(c=>!subj(c.t)).forEach((c,x)=>{const g=PLANS.week.flatMap(d=>d.s).filter(y=>y[2]);[1+x%5,1+(x+2)%5].forEach((d,y)=>{if(d===n){const[t,m]=g[(w*2+x+y)%g.length];out.push({id:'d'+n+c.id,t,cls:c.t,sub:dot([c.t,m+' minutes'])})}})});
  const e=PLANS.extra[n];if(e)out.push({id:'d'+n+'e',t:e[0],sub:e[1]+' minutes'});return out};
const dayName=n=>myClasses().length?PLANS.names[n]:PLANS.week[n].n;
const pickClasses=()=>{const l=PLANS.subjects.filter(u=>!all('course').some(c=>subj(c.t)===u));return l.length?`<div class="ideas"><p>Tap the classes you take</p><div>${l.length>1?B('allcls','','','Add all '+l.length,'','style="border-style:solid;font-weight:500"'):''}${l.map(u=>B('idea','course',u.n,'+ '+esc(u.n))).join('')}</div></div>`:''};
const planRow=i=>{const on=D(W()).p?.[i.id];return `<li class="r ${on?'off':''}">${tick('p',i,W())}${B('tick',i.id,'p|'+W(),`<span>${esc(i.t)}</span><small>${i.sub}</small>`,'main')}</li>`};
const chalStep=i=>{const x=nextDay(i),c=chalOf(i),on=i.last===T;return `<li class="r ${on?'off':''}">${ck('cstep',i.id,'',on,'Day '+x+' done')}${B('cstep',i.id,'',`<span>${esc(c?c.d[x-1]:i.t)}</span><small>${dot(['Day '+x,c?i.t:'',on?'Done for today':''])}</small>`,'main')}</li>`};
const goingOn=()=>all('chal').filter(i=>nextDay(i)&&(!i.on||i.on<=T));

const stepsOf=i=>String(i.steps||'').split('\n').map(t=>t.trim()).filter(Boolean).slice(0,12);
const pathOf=i=>{const l=stepsOf(i);if(!l.length)return '';const n=l.findIndex((_,x)=>!i.sd?.[x]),k=l.filter((_,x)=>i.sd?.[x]).length;return G.path(l.length,x=>!!i.sd?.[x],n)+(n<0?`<p>All ${l.length} steps done.</p>`:`<p class="nxs"><small>Step ${k+1} of ${l.length}</small><b>${esc(l[n])}</b></p>${B('gstep',i.id,n,'Step done','btn tan wide')}`)};

/* ---------- folders ---------- */
let at={day:T,week:wk(T),jour:T,ag:T,cal:T};
const FO=[
{id:'todos',n:'To-Dos',p:'leo',g:0,tabs:[
 {id:'list',n:'To-dos',q:'todo',ph:'Add a to-do for today',b(){const a=all('todo'),o=a.filter(i=>!i.done).sort(byDate),pl=[...(C('hide').school?[]:[...all('study').filter(i=>!i.done&&i.on&&i.on<=T).map(i=>row(i,{c:done(i),sub:dot([i.cls,items[i.ex]&&'For '+items[i.ex].t])})),...studyOf(dt(T).getDay()).map(planRow)]),...(C('hide').goals?[]:goingOn().map(chalStep))],g=[['Today',o.filter(i=>i.on&&i.on<=T)],['Coming up',o.filter(i=>i.on>T)],['Anytime',o.filter(i=>!i.on)]].filter(x=>x[1].length);
  return (a.length?g.map(([n,l])=>`<h2 class="sec">${n}</h2>${rows(l.map(taskRow))}`).join('')||empty('All clear. Enjoy it.'):empty('Nothing here yet. Type a to-do above. To plan it for another day, tap it after you add it.'))+(pl.length?`<h2 class="sec">From my plans today</h2>${rows(pl)}`:'')+doneList(a.filter(i=>i.done).sort((x,y)=>x.done.localeCompare(y.done)),taskRow)}},
 {id:'reset',n:'Weekly reset',q:'reset',ph:'Add a reset step',b(){return `<h2 class="sec">Week of ${say(wk(T),{month:'long',day:'numeric'})}</h2>`+checklist('reset','r','w'+wk(T),'Build your reset once. The checks clear themselves every Sunday.')}}]},
{id:'school',n:'School',p:'dot',g:0,tabs:[
 {id:'work',n:'Assignments',a:'asg',b(){const a=all('asg');return (a.length?rows(a.filter(i=>!i.done).sort(byDate).map(schoolRow))||empty('Everything is turned in. Nice.'):empty('No assignments yet. Add one with its due date and it will also show on your dashboard.'))+doneList(a.filter(i=>i.done),schoolRow,'Turned in')}},
 {id:'exams',n:'Exams',a:'exam',b(){const a=all('exam'),st=all('study');return (a.length?rows(a.filter(i=>!i.done).sort(byDate).map(i=>{const l=st.filter(x=>x.ex===i.id);return row(i,{c:done(i),sub:dot([i.cls,rel(i.on),l.length?l.filter(x=>x.done).length+' of '+l.length+' study steps done':'',i.note?.slice(0,80)]),right:l.length?B('go','school','plan','See plan','pill'):B('explan',i.id,'','Make my plan','pill')})}))||empty('No exams coming up.'):empty('No exams yet. Add one with its date, then tap Make my plan and it will be split into steps for the days you have left.'))+doneList(a.filter(i=>i.done),schoolRow)}},
 {id:'plan',n:'Study plan',a:'study',b(){const a=all('study'),o=a.filter(i=>!i.done).sort(byDate),n=dt(T).getDay(),ex=id=>items[id]?.t,sr=i=>row(i,{c:done(i),off:i.done,sub:dot([rel(i.on),i.cls,ex(i.ex)&&'For '+ex(i.ex)])}),
  tot=PLANS.week.flatMap((_,x)=>studyOf(x)),dn=tot.filter(i=>D(W()).p?.[i.id]).length;
  return `<h2 class="sec">Today: ${dayName(n).toLowerCase()}</h2>${rows(studyOf(n).map(planRow))}<div class="meter"><i style="width:${pct(dn,tot.length)}%"></i></div><p class="empty">${dn} of ${tot.length} study sessions done this week. Do them at any time of day. Missed one? Skip it or do it on Saturday.</p>`
  +(myClasses().length?'':pickClasses())
  +(o.length?`<h2 class="sec">For my exams</h2>${rows(o.map(sr))}`:all('exam').some(i=>!i.done)?`<p style="margin-bottom:8px">${B('go','school','exams','Make a plan for your exam','link')}</p>`:'')
  +`<details><summary class="link" style="cursor:pointer;padding-block:14px">See my whole week</summary>${PLANS.week.map((w,x)=>`<h2 class="sec">${say(plus(wk(T),x),{weekday:'long'})}</h2><p class="empty" style="padding-block:0">${dayName(x)}</p>${rows(studyOf(x).map(planRow))}`).join('')}</details>`
  +doneList(a.filter(i=>i.done),sr)}},
 {id:'grades',n:'Grades',a:'grade',a2:'course',b(){const g=all('grade'),cs=all('course'),names=[...new Set([...cs.map(c=>c.t),...g.map(i=>i.cls||'No class')])];if(!names.length)return empty('Add your classes, then add grades as you get them. Each class average works itself out.')+pickClasses();
  const cr=cs.reduce((s,c)=>s+(+c.cr||0),0),fin=cs.filter(c=>c.done).reduce((s,c)=>s+(+c.cr||0),0);
  return (cr?`<p class="empty">${num(fin)} of ${num(cr)} credits finished</p>`:'')+`<div class="grid">${names.map(n=>{const c=cs.find(x=>x.t===n),l=g.filter(i=>(i.cls||'No class')===n&&+i.of>0),w=l.reduce((s,i)=>s+(+i.w||1),0),av=w?l.reduce((s,i)=>s+i.got/i.of*100*(+i.w||1),0)/w:null;
   return `<section class="panel card">${c?B('open',c.id,'',`<h3>${esc(n)}</h3>`,'h'):`<h3>${esc(n)}</h3>`}<p>${dot([c?.cr?num(c.cr)+' credits':'',c?.goal?'Aiming for '+c.goal:'',c?.done?'Finished':''])}</p>${av==null?'<p>No grades yet</p>':`<div class="step"><span class="big">${av.toFixed(1)}%</span></div><div class="meter"><i style="width:${pct(av,100)}%"></i></div>`}${rows(g.filter(i=>(i.cls||'No class')===n).map(i=>row(i,{sub:dot([`${num(i.got)} out of ${num(i.of)}`,i.w?'weight '+num(i.w):''])})))}${c?`<div class="foot">${B('done',c.id,'',c.done?'Not finished yet':'Mark finished','pill')}</div>`:''}</section>`}).join('')}</div>`+pickClasses()}}]},
{id:'channel',n:'My Channel',p:'zeb',g:0,tabs:[
 {id:'videos',n:'Videos',q:'video',ph:'Add a video idea',b(){const a=all('video');return a.length?`<div class="cols">${STG.map(s=>[s,a.filter(i=>(i.st||'Idea')===s).sort(byDate)]).filter(x=>x[1].length).map(([s,l])=>`<section><h2 class="sec">${s==='Idea'?'Ideas':s}</h2>${s==='Posted'?rows(l.reverse().slice(0,40).map(videoRow)):rows(l.map(videoRow))}</section>`).join('')}</div>`:empty('No videos yet. Add an idea, then tap its button each time you film, edit, schedule or post it.')}},
 {id:'growth',n:'Growth',a:'fol',b(){const h=ap=>{const l=all('fol').filter(i=>(i.ap||'Instagram')===ap).sort((x,y)=>(x.on||'').localeCompare(y.on||'')||x.c-y.c);if(!l.length)return ap==='TikTok'?'':empty('Log your follower count about once a week. One number is all it takes.');const now=l.at(-1),g=ap==='TikTok'?0:C('fol');
   return `<section class="panel card"><h2>${ap}</h2><div class="step"><span class="big">${num(now.v)}</span><p>${g?(now.v>=g?'You reached your goal':num(g-now.v)+' to go to '+num(g)):''}</p></div>${chart('ch'+ap,l.filter(i=>i.on).slice(-60).map(i=>({d:i.on,v:+i.v||0})),{line:1,goal:g})}${rows(l.slice(-6).reverse().map(i=>row({...i,t:num(i.v)},{sub:dot([rel(i.on)])})))}</section>`};return `<div class="stack">${h('Instagram')}${h('TikTok')}</div>`}},
 {id:'brands',n:'Brand outreach',q:'brand',ph:'Add a brand to contact',b(){const a=all('brand');if(!a.length)return empty('No brands yet. Add a name now and fill in the rest later.');const due=a.filter(i=>i.fu&&i.fu<=T&&i.st==='Emailed');
  const r=i=>{const n={'To contact':'Emailed',Emailed:'Replied',Replied:'Yes'}[i.st];return row(i,{sub:dot([i.on?'Contacted '+low(i.on):'',i.fu&&['Emailed','Replied'].includes(i.st)?'Follow up '+low(i.fu):'',i.via]),right:n?B('stage',i.id,n,n==='Yes'?'They said yes':'Mark '+n.toLowerCase(),'pill'):i.st==='Yes'?B('new','pr',i.id,'It arrived','pill'):''})};
  return (due.length?`<h2 class="sec">Ready for a follow-up</h2>${rows(due.map(r))}`:'')+`<div class="cols">${OUT.map(s=>[s,a.filter(i=>(i.st||'To contact')===s&&!due.includes(i))]).filter(x=>x[1].length).map(([s,l])=>`<section><h2 class="sec">${s==='Yes'?'Said yes':s}</h2>${rows(l.map(r))}</section>`).join('')}</div>`}},
 {id:'pr',n:'PR received',a:'pr',b(){const a=all('pr').sort(byDate).reverse(),g=C('pr');return `<section class="panel card save">${ring(pct(a.length,g))}<div><span class="big">${a.length}</span><p>of ${num(g)} packages for 2027</p></div></section><div style="height:14px"></div>`+(a.length?rows(a.map(i=>row(i,{c:done(i),off:0,sub:dot([i.what,'Arrived '+low(i.on),i.done?'Video made':i.due?'Post by '+low(i.due):'Video not made yet'])}))):empty('No packages yet. When one arrives, add it here and check it off once you’ve made the video.'))}}]},
{id:'goals',n:'Goals & Challenges',p:'wine',g:0,tabs:[
 {id:'list',n:'2027 goals',a:'goal',b(){const a=all('goal'),card=i=>`<section class="panel card">${B('open',i.id,'',`<h3>${esc(i.t)}</h3>`,'h')}<p>${dot([i.on?'By '+say(i.on,{month:'short',day:'numeric',year:'numeric'}):'',i.note])}</p>${+i.to>0?`<div class="meter"><i style="width:${pct(i.now,i.to)}%"></i></div><p>${num(i.now)} of ${num(i.to)}</p>`:''}${pathOf(i)}<div class="foot">${+i.to>0?B('bump',i.id,'now','+1','pill','aria-label="Add one"'):''}${B('done',i.id,'',i.done?'Reopen':'I did it','pill')}</div></section>`;
  return a.length?`<div class="grid">${a.filter(i=>!i.done).map(card).join('')}</div>`+(a.some(i=>i.done)?`<h2 class="sec">Achieved</h2><div class="grid">${a.filter(i=>i.done).map(card).join('')}</div>`:''):empty('No goals yet. Start with one that excites you. Followers and PR packages are already counted on your dashboard.')}},
 {id:'focus',n:'Monthly focus',b(){return `<div class="months">${Array.from({length:12},(_,m)=>{const k='2027-'+String(m+1).padStart(2,'0'),v=D('m'+k);return B('month',k,'',`<h3>${say(k+'-01',{month:'long'})}</h3><span>${esc(v.t||'Choose a focus')}</span>${v.note?`<small>${esc(v.note.slice(0,90))}</small>`:''}`,k===T.slice(0,7)?'now':'')}).join('')}</div>`}},
 {id:'thirty',n:'30-day challenges',a:'chal',b(){const a=all('chal').reverse(),have=new Set(a.map(i=>i.plan)),lib=PLANS.challenges.filter(c=>!have.has(c.id)),
  all30=(c,i)=>`<details><summary class="link" style="cursor:pointer;padding-block:12px">See all 30 days</summary><ul class="rows">${c.d.map((t,x)=>`<li class="r ${i?.d?.[x+1]?'off':''}"><p class="main" style="color:inherit"><span>${x+1}. ${esc(t)}</span></p></li>`).join('')}</ul></details>`;
  return (a.length?`<div class="stack">${a.map(i=>{const n=ticked(i),c=chalOf(i),x=nextDay(i);return `<section class="panel card wide">${B('open',i.id,'',`<h3>${esc(i.t)}</h3>`,'h')}<p>${dot([n+' of 30 days',i.on?'Started '+low(i.on):'',i.note])}</p>${x&&c?`<ul class="rows">${chalStep(i)}</ul>`:''}<div class="days">${Array.from({length:30},(_,x)=>ck('cday',i.id,x+1,i.d?.[x+1],'Day '+(x+1)+(c?': '+c.d[x]:''),ring0+`<em>${x+1}</em>`)).join('')}</div>${c?all30(c,i):''}</section>`}).join('')}</div>`:'')
  +(lib.length?`<h2 class="sec">${a.length?'More challenges for me':'Challenges made for me'}</h2><p class="empty">${a.length?'One or two at a time is plenty.':'Pick one to start. If you miss a day, carry on where you left off.'}</p><div class="stack">${lib.map(c=>`<section class="panel card"><h3>${c.t}</h3><p>${c.about}</p><div class="foot">${B('start',c.id,'','Start this one','btn')}</div>${all30(c)}</section>`).join('')}</div>`:'')}},
 {id:'dare',n:'Weekly dare',q:'dare',ph:'Write this week’s dare',b(){const a=all('dare'),w=a.filter(i=>i.on>=wk(T)),r=i=>row(i,{c:done(i),off:0,sub:dot([i.on<wk(T)?'Week of '+say(wk(i.on),{month:'short',day:'numeric'}):'',i.note])});return `<h2 class="sec">This week</h2>${w.length?rows(w.map(r)):empty('One small brave thing. Write your own above or draw one.')}<p style="margin-top:12px">${B('draw','','','Draw a dare for me','btn soft')}</p>`+(a.length>w.length?`<h2 class="sec">Before</h2>${rows(a.filter(i=>!w.includes(i)).reverse().map(r))}`:'')}},
 {id:'skills',n:'New skills',a:'skill',b(){const a=all('skill');return a.length?LVL.map(s=>[s,a.filter(i=>(i.st||LVL[0])===s)]).filter(x=>x[1].length).map(([s,l])=>`<h2 class="sec">${s}</h2>${rows(l.map(i=>row(i,{sub:dot([i.n?num(i.n)+(+i.n===1?' practice':' practices'):'',i.note]),right:s!=='Got it'?B('bump',i.id,'n','+ Practice','pill'):''})))}`).join(''):empty('Nothing yet. What have you always wanted to be able to do?')}}]},
{id:'habits',n:'Habits & Routines',p:'pink',g:1,tabs:[
 {id:'habits',n:'Habits',q:'habit',ph:'Add a habit',b(){const a=all('habit'),wd=[-6,-5,-4,-3,-2,-1,0].map(n=>plus(T,n));return (a.length?`<div class="grid">${a.map(i=>{const n=Object.keys(days).filter(d=>d.slice(0,7)===T.slice(0,7)&&days[d].h?.[i.id]).length;return `<section class="panel card">${B('open',i.id,'',`<h3>${esc(i.t)}</h3>`,'h')}<p>${n} ${n===1?'day':'days'} this month</p><div class="week">${wd.map(d=>`<div>${tick('h',i,d)}<span>${d===T?'Today':say(d,{weekday:'short'})}</span></div>`).join('')}</div></section>`}).join('')}</div>`:empty('Start with one or two. You can fill in the last seven days any time, so a missed day is no problem.'))+ideas('habit')}},
 {id:'night',n:'Night routine',q:'night',ph:'Add a night step',b(){return `<h2 class="sec">Tonight</h2>`+checklist('night','n',T,'Build it once. The checks clear themselves for the next day.')}},
 {id:'study',n:'Study routine',q:'stud',ph:'Add a study step',b(){return `<h2 class="sec">This session ${Object.values(D(T).s||{}).some(Boolean)?B('clear','','s','Start over','link','style="font:400 16px Jost,sans-serif"'):''}</h2>`+checklist('stud','s',T,'Set up the steps that get you into study mode. Start over whenever you sit down again.')}}]},
{id:'care',n:'Self-Care',p:'dal',g:1,tabs:[
 {id:'day',n:'Today',b(){const v=D(at.day),face=['M8 16.500c2-2.500 6-2.500 8 0','M8.500 16c2-1.200 5-1.200 7 0','M8.500 15.500h7','M8.500 14.500c2 1.700 5 1.700 7 0','M7.500 13.500c1.500 4 7.500 4 9 0Z'];
  return pager(rel(at.day),'pday')+`<div class="grid"><section class="panel card"><h2>Mood</h2><div class="moods">${['Rough','Low','Okay','Good','Lovely'].map((n,x)=>B('mood','',x+1,svg(`<circle cx="12" cy="12" r="10"/><path d="M8.500 9.500v.600M15.500 9.500v.600${face[x]}" ${v.mood===x+1?'':'fill="none"'}/>`)+n,'',`aria-pressed="${v.mood===x+1}"`)).join('')}</div></section>
  <section class="panel card"><h2>Water</h2><p>${v.water||0} of 8 glasses</p><div class="drops">${Array.from({length:8},(_,x)=>B('water','',x+1,svg('<path d="M10 2C5.500 8.500 2.500 12 2.500 16.200A7.500 7.500 0 0 0 17.500 16.200C17.500 12 14.500 8.500 10 2Z"/>','0 0 20 26'),'',`aria-pressed="${(v.water||0)>x}" aria-label="${x+1} glasses"`)).join('')}</div></section>
  <section class="panel card"><h2>Sleep</h2><div class="step">${B('num','sleep',-.5,'−','','aria-label="Less sleep"')}<span class="big">${v.sleep?v.sleep+' h':'–'}</span>${B('num','sleep',.5,'+','','aria-label="More sleep"')}</div></section>
  <section class="panel card"><h2>Movement</h2><div class="step">${B('num','mv',-5,'−','','aria-label="Less time"')}<span class="big">${v.mv?v.mv+' min':'–'}</span>${B('num','mv',5,'+','','aria-label="More time"')}</div>${B('move','','',v.mt?esc(v.mt):'Say what you did','link','style="margin-top:6px"')}</section></div>`}},
 {id:'skin',n:'Skincare',q:'skin',ph:'Add a step or product',b(){const a=all('skin'),s=(n,x,no)=>{const l=a.filter(i=>i.when!==no);return `<section><h2 class="sec">${n}</h2>${l.length?rows(l.map(i=>row(i,{c:tick('k',i,T,x),off:D(T).k?.[i.id+x]}))):empty('No steps for this one.')}</section>`};return (a.length?`<div class="cols">${s('Morning','a','Night')}${s('Night','p','Morning')}</div>`:empty('Add your products in the order you use them. Tap one to make it morning or night only.'))+ideas('skin')}},
 {id:'journal',n:'Journal',b(){const l=Object.keys(days).filter(d=>days[d].j&&d!==at.jour).sort().reverse();return l.length?`<h2 class="sec">Other entries</h2>${rows(l.slice(0,60).map(d=>`<li class="r">${B('jday',d,'',`<span>${say(d,{weekday:'long',month:'long',day:'numeric'})}</span><small>${esc(days[d].j.slice(0,110))}</small>`,'main')}</li>`))}`:''}},
 {id:'back',n:'Look back',b(){const l=Array.from({length:14},(_,x)=>plus(T,x-13)),c=(t,k,u,g)=>`<section class="panel card"><h2>${t}</h2><p>Last 14 days</p>${l.some(d=>D(d)[k])?chart('c'+k,l.map(d=>({d,v:D(d)[k]||null})),{unit:u,goal:g}):empty('Nothing logged yet.')}</section>`;return `<div class="grid">${c('Sleep','sleep',' hours',8)}${c('Water','water',' glasses',8)}${c('Movement','mv',' minutes')}${c('Mood','mood',' out of 5',5)}</div>`}}]},
{id:'house',n:'Home & Meals',p:'tig',g:1,tabs:[
 {id:'chores',n:'Chores',q:'chore',ph:'Add a chore',b(){const a=all('chore'),r=i=>row(i,{c:ck('chore',i.id,'',chorePer(i),'Done: '+i.t),off:chorePer(i),sub:dot([i.rep||'Weekly',i.last?'Last done '+low(i.last):''])}),o=a.filter(i=>!chorePer(i)),d=a.filter(chorePer);return (a.length?(o.length?`<h2 class="sec">To do</h2>${rows(o.map(r))}`:empty('The house is handled.'))+(d.length?`<h2 class="sec">Done for now</h2>${rows(d.map(r))}`:''):empty('No chores yet. Repeating ones come back by themselves when they’re due again.'))+ideas('chore')}},
 {id:'meals',n:'Meal plan',b(){return pager('Week of '+say(at.week,{month:'short',day:'numeric'}),'pweek')+rows(Array.from({length:7},(_,x)=>{const d=plus(at.week,x),m=D(d).m||{},s=[['Breakfast',m.b],['Lunch',m.l],['Dinner',m.d]].filter(y=>y[1]);return `<li class="r">${B('meal',d,'',`<span>${d===T?'Today':say(d,{weekday:'long',month:'short',day:'numeric'})}</span><small>${s.length?s.map(y=>y[0]+': '+esc(y[1])).join('<br>'):'Tap to plan'}</small>`,'main')}</li>`}))}},
 {id:'list',n:'Groceries',q:'groc',ph:'Add an item',b(){const a=all('groc'),b=a.filter(i=>i.done),r=i=>row(i,{c:done(i),off:i.done,sub:esc(i.q||'')});return a.length?rows(a.filter(i=>!i.done).map(r))+(b.length?`<h2 class="sec">In the cart ${B('clearb','','','Clear these','link','style="font:400 16px Jost,sans-serif"')}</h2>${rows(b.map(r))}`:''):empty('Your list is empty. Add things as you run out.')}}]},
{id:'money',n:'Savings',p:'cow',g:1,tabs:[
 {id:'goals',n:'Savings goals',a:'save',b(){const a=all('save');return a.length?`<div class="grid">${a.map(i=>`<section class="panel card"><div class="save">${ring(pct(i.now,i.to))}<div>${B('open',i.id,'',`<h3>${esc(i.t)}</h3>`,'h')}<p>${money(i.now)} of ${money(i.to)}${i.on?'<br>By '+say(i.on,{month:'short',day:'numeric',year:'numeric'}):''}</p></div></div><div class="foot">${B('cash',i.id,'','Add money','pill')}</div></section>`).join('')}</div>`:empty('No savings goals yet. Name something you’re saving for and how much you need. You don’t need to put any account details here.')}}]},
{id:'fun',n:'Fun',p:'lat',g:1,tabs:[
 {id:'wish',n:'Wishlist',q:'wish',ph:'Add something you want',b(){const a=all('wish'),o=a.filter(i=>!i.done),r=i=>row(i,{c:done(i),off:i.done,sub:dot([i.price?money(i.price):'',i.note]),right:link(i.url)}),s=o.reduce((x,i)=>x+(+i.price||0),0);return a.length?(s?`<p class="empty">${money(s)} in total</p>`:'')+rows(o.map(r))+doneList(a.filter(i=>i.done),r,'Got it'):empty('Your wishlist is empty. Add a name now, then tap it to add a price or link.')}},
 {id:'bucket',n:'Bucket list',q:'buck',ph:'Add a dream, big or small',b(){const a=all('buck'),r=i=>row(i,{c:ck('done',i.id,'',i.done,'Done: '+i.t,1),off:0,sub:dot([i.done?'Did it '+low(i.done):i.on?'By '+say(i.on,{month:'short',year:'numeric'}):'',i.note])});return a.length?rows(a.filter(i=>!i.done).map(r))+(a.some(i=>i.done)?`<h2 class="sec">Memories made</h2>${rows(a.filter(i=>i.done).map(r))}`:''):empty('What would you love to look back on?')}},
 {id:'fetch',n:'Fetch points',a:'fet',b(){const l=all('fet').sort((x,y)=>(x.on||'').localeCompare(y.on||'')||x.c-y.c),n=l.at(-1),g=+C('fetch');return `<section class="panel card save">${ring(pct(n?.v,g))}<div><span class="big">${num(n?.v)}</span><p>${g?`of ${num(g)} for your next reward`:'points'}</p>${B('set','','',g?'Change reward goal':'Set a reward goal','link')}</div></section><div style="height:14px"></div>`+(l.length?rows(l.slice().reverse().slice(0,60).map(i=>row({...i,t:num(i.v)+' points'},{sub:dot([rel(i.on),i.note])}))):empty('Log your total from the Fetch app whenever you scan receipts.'))}}]}
];

/* ---------- the looks of each folder (pictures are in the art folder) ---------- */
const LOOK={todos:['📝','Today’s list & weekly reset'],school:['🎒','Homework, exams & grades'],channel:['🎬','Videos, brands & growth'],goals:['🏆','Dream big, 30 days at a time','Goals'],habits:['⏰','Little things, every day','Habits'],care:['🌷','Mood, water & skincare'],house:['🏡','Chores, meals & groceries'],money:['💳','Save for what you want'],fun:['🎀','Wishlist, bucket list & Fetch']};
const ORDER=['todos','school','channel','goals','habits','care','house','money','fun'];
const TILES=[['📊','My graphs','progress',''],['✨','2027 goals','goals','list'],['🔥','30-day challenges','goals','thirty'],['📖','Journal','care','journal'],['🧴','Skincare','care','skin'],['🌙','Night routine','habits','night'],['🎓','Grades','school','grades'],['✏️','Study plan','school','plan'],['💌','Brand outreach','channel','brands'],['📦','PR received','channel','pr'],['📈','Growth','channel','growth'],['🥣','Meal plan','house','meals'],['🛒','Groceries','house','list'],['🛍️','Wishlist','fun','wish'],['🌍','Bucket list','fun','bucket']];
const QUICK=[['📝','To-do','todo'],['🎬','Video','video'],['📚','Assignment','asg'],['⏳','Exam','exam'],['🛒','Grocery','groc'],['🧺','Chore','chore'],['⏰','Habit','habit'],['✨','Goal','goal'],['💌','Brand','brand'],['📦','PR package','pr'],['📈','Followers','fol'],['🎓','Grade','grade'],['💳','Savings goal','save'],['🛍️','Wishlist','wish'],['🌍','Bucket list','buck']];
const VERSES=[['Be still, and know that I am God.','Psalm 46:10'],['We love him, because he first loved us.','1 John 4:19'],['I can do all things through Christ which strengtheneth me.','Philippians 4:13'],['This is the day which the LORD hath made; we will rejoice and be glad in it.','Psalm 118:24']];
const IC={year:svg('<circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="3"/><circle cx="7" cy="17" r="3"/><path d="M13.500 17.500l2.500 2.500 5-5.500"/>'),bars:svg('<path d="M4 20h16M7 20v-7M12 20V5M17 20v-10"/>'),home:svg('<path d="M4 11.500L12 4.500l8 7M6.500 10v9.500h11V10M10 19.500V14h4v5.500"/>'),cal:svg('<rect x="4" y="5.500" width="16" height="14.500" rx="2.500"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4M8.500 14h.010M12 14h.010M15.500 14h.010M8.500 17h.010M12 17h.010"/>'),video:svg('<path d="M4 10h16v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2ZM4.300 9.800L3.600 6.900 19 3.700l.700 3M8.500 5.900l2 2.800M13.500 4.800l2 2.800M10.500 13v4l3.500-2Z"/>'),pen:svg('<path d="M5 19l1.200-4.500L16.500 4.200l3.300 3.300L9.500 17.800ZM14.500 6.200l3.300 3.300"/>'),gear:svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>'),menu:svg('<path d="M4 7h16M4 12h16M4 17h16"/>'),pause:svg('<path d="M9 6v12M15 6v12"/>'),play:svg('<path d="M8 5.500v13l10.500-6.500Z"/>')};

/* ---------- getting around: a top bar, a bar at the bottom, a menu, and one page at a time ---------- */
let tab={},cur=null,page='',homeY=0;
const shown=()=>ORDER.map(x=>FO.find(f=>f.id===x)).filter(f=>!C('hide')[f.id]),tb=f=>f.tabs.find(t=>t.id===tab[f.id])||f.tabs[0];
const pageOf=()=>{const h=location.hash.slice(1);return h==='cal'||h==='progress'||h==='year'||FO.some(f=>f.id===h)?h:'home'};
const spot=()=>page==='care'&&tb(cur).id==='journal'?'journal':page;       // which button to light up
function fill(el,h){                                         // redraws a part only when it changed, and keeps the keyboard's place
  if(!el||el._h===h)return;el._h=h;const a=document.activeElement,k=el.contains(a)?[a.dataset.a,a.dataset.id,a.dataset.x]:null,op=[...el.querySelectorAll('details')].map(d=>d.open);
  el.innerHTML=h;el.querySelectorAll('details').forEach((d,i)=>d.open=!!op[i]);
  if(k)[...el.querySelectorAll('button')].find(b=>b.dataset.a===k[0]&&b.dataset.id===k[1]&&b.dataset.x===k[2])?.focus({preventScroll:true})}
const here=k=>spot()===k?'aria-current="page"':'';
const menuHTML=()=>{const hid=C('hide'),l=(id,x,e,n,k=id)=>B('go',id,x,`<i>${e}</i>${esc(n)}`,'',here(k)),f=id=>hid[id]?'':l(id,'',LOOK[id][0],FO.find(f=>f.id===id).n);
  return `<div class="brand"><span aria-hidden="true">27</span><p>MY<br><em>2027</em></p></div><nav aria-label="All pages"><p class="eye">Today &amp; planning</p>${l('home','',IC.home,'Dashboard')}${l('cal','',IC.cal,'Calendar')}${l('year','',IC.year,'My year')}${l('progress','',IC.bars,'My progress')}${f('todos')}${f('school')}${f('goals')}${l('care','journal','📖','Journal','journal')}<p class="eye">Life collections</p>${['channel','habits','care','house','money','fun'].map(f).join('')}</nav><div class="low">${B('search','','',`<i>${I.find}</i>Search`)}${B('set','','',`<i>${IC.gear}</i>Personalize &amp; settings`)}<p class="who"><span aria-hidden="true">✨</span><b>${esc(C('name')||'My planner')}</b><small>Private edition</small></p></div>`};
function chrome(){
  fill($('#side'),menuHTML());
  fill($('#bot'),[['home','',IC.home,'Dashboard','home'],['cal','',IC.cal,'Calendar','cal'],C('hide').channel?['todos','',IC.pen,'To-Dos','todos']:['channel','',IC.video,'Channel','channel'],['care','journal',IC.pen,'Journal','journal']].map(([id,x,i,n,k])=>B('go',id,x,i+`<span>${n}</span>`,'',here(k))).join('')+B('menu','','',IC.menu+'<span>More</span>'))}
const left=t=>{const k=t.q||t.a;return k&&!['fol','fet','grade','skin','night','stud','reset','habit'].includes(k)?all(k).filter(i=>k==='video'?i.st!=='Posted':k==='chore'?!chorePer(i):!i.done).length:0};
function nav(){
  flushJ();if(page==='home')homeY=scrollY;page=pageOf();const f=cur=FO.find(f=>f.id===page)||null;charts={};
  if(!$('#view'))$('#frame').innerHTML=`<header class="top"><div>${B('menu','','',IC.menu,'ib','aria-label="Open the menu"')}${B('go','home','','My 2027','name')}<span class="ok">Saved</span>${B('search','','',I.find,'ib','aria-label="Search"')}${B('quick','','','+ Quick add','btn')}</div></header><aside id="side"></aside><main id="view"></main><nav id="bot" aria-label="Main pages"></nav>`;
  const v=$('#view');v.className=page==='home'?'home':page==='cal'?'calp':page==='progress'?'progp':page==='year'?'yearp':'fp';
  if(page==='home')v.innerHTML=['hero','ban','pet','fold','next','prog','agenda','ess','water','nums','verse','coll'].map(x=>`<div id="${x}"></div>`).join('');
  else if(page==='year'){at.ms=0;at.playing=0;decAt=0;v.innerHTML=`<div class="yh on"><div class="ph"><div><p class="eye">One little goal a day</p><h1>One big <em>year</em></h1></div></div><button type="button" data-a="yplay" data-id="" data-x="" aria-label="2027, made of 365 little candies. Play it again"><canvas id="yc"></canvas></button><p id="yn"></p></div><div id="yt"></div><div id="yb"></div>`}
  else if(page==='progress')v.innerHTML='<div id="pgh"></div><div id="pgs"></div><div id="pgg"></div><div id="pgw"></div>';
  else if(page==='cal')v.innerHTML='<div id="calh"></div><div id="calg"></div><div id="cald"></div>';
  else{const t=tb(f),k=t.q||t.a,k2=K[t.a2],nm=k&&(['fol','fet'].includes(t.a)?'+ Log':'+ New');
   v.innerHTML=`<div class="ph on"><img src="art/${f.p}.webp" alt="" width="72" height="67"><div><p class="eye">My 2027 collection</p><h1>${esc(f.n)}</h1></div>${k?B('new',k,'',nm,'btn',`aria-label="New ${K[k].n}"`):''}</div>
   <section class="card0">${f.tabs.length>1?`<div class="tabs" role="tablist">${f.tabs.map(x=>B('tab','',x.id,x.n+` <small data-n="${x.id}"></small>`,'',`role="tab" aria-selected="${x===t}"`)).join('')}</div>`:''}
   <h2 class="tt">${t.n}</h2>${t.q?`<div class="addbar"><form class="quick" data-k="${t.q}"><input id="q" aria-label="${t.ph}" placeholder="${t.ph}" autocomplete="off" maxlength="300"><button class="btn">Add</button></form></div>`:''}${k2?`<div class="addbar act" style="justify-content:start">${B('new',t.a2,'','+ Add a '+k2.n,'btn soft')}</div>`:''}
   ${t.id==='journal'?pager(rel(at.jour),'pjour')+`<textarea class="jr" id="j" aria-label="Journal entry" placeholder="How was today?" maxlength="20000"></textarea><p class="st" id="js"></p>`:''}<div class="body" id="body"></div></section>`;
   if(t.id==='journal')$('#j').value=D(at.jour).j||''}
  paint();if(page==='year'&&ready&&!at.seen&&!document.getElementById('intro')){at.seen=1;yearPlay()}
}

/* what is on a day, for the agenda and the calendar */
const isDone=i=>i.kind==='video'?i.st==='Posted':!!i.done, DAYK={todo:'To-do',asg:'Assignment due',exam:'Exam',study:'Study',video:'Video',goal:'Goal',buck:'Bucket list',save:'Savings goal',brand:'Follow up with this brand',pr:'Make this PR video'};
const onDay=i=>i.kind==='brand'?(['Emailed','Replied'].includes(i.st)?i.fu:''):i.kind==='pr'?i.due:DAYK[i.kind]?i.on:'';
const folderOf=i=>K[i.kind].at[0];
function dayItems(d){return Object.entries(items).map(([id,i])=>({...i,id})).filter(i=>DAYK[i.kind]&&!C('hide')[folderOf(i)]).filter(i=>{const o=onDay(i);return o===d||d===T&&o&&o<T&&!isDone(i)&&['todo','asg','video','study'].includes(i.kind)}).sort((a,b)=>isDone(a)-isDone(b)||a.c-b.c)}
const dayRow=i=>row(i,{c:i.kind==='video'?ck('vtick',i.id,'',isDone(i),'Posted: '+i.t):['brand','save'].includes(i.kind)?`<span class="ck em" aria-hidden="true">${LOOK[folderOf(i)][0]}</span>`:done(i),off:isDone(i),sub:dot([i.kind==='video'?(isDone(i)?'Posted':['Edited','Scheduled'].includes(i.st)?'Video to post':'Video to make'):DAYK[i.kind],i.cls,onDay(i)<T&&!isDone(i)?'From '+low(onDay(i)):''])});
function plansFor(d){if(d!==T)return '';const h=C('hide'),n=h.school?0:studyOf(dt(T).getDay()).filter(i=>!D(W()).p?.[i.id]).length,c=h.goals?0:goingOn().filter(i=>i.last!==T).length,l=[n&&count(n,'study session'),c&&count(c,'challenge')].filter(Boolean);return l.length?`<p class="also">${B('go','todos','list','Also today: '+l.join(' and ')+' ›','link')}</p>`:''}
const count=(n,w)=>n+' '+w+(n===1?'':'s');

/* the dashboard, one card at a time */
const head=(eye,t,right='',cls='')=>`<div class="hd ${cls}"><div><p class="eye">${eye}</p><h2>${t}</h2></div>${right}</div>`;
const cups=v=>{const w=v.water||0,c=v.cup;return c&&(c.a||0)+(c.b||0)===w?[c.a||0,c.b||0]:[Math.min(4,w),Math.max(0,w-4)]};
const tumbler=(n,x)=>{const y=106-n*20.500,a=x?['#eeb3c6','#b85a7c']:['#86203f','#4f0f22'];return `<svg viewBox="0 0 110 130" aria-hidden="true"><defs><linearGradient id="tg${x}"><stop offset="0" stop-color="${a[1]}"/><stop offset=".35" stop-color="${a[0]}"/><stop offset=".52" stop-color="#fff" stop-opacity=".9"/><stop offset=".62" stop-color="${a[0]}"/><stop offset="1" stop-color="${a[1]}"/></linearGradient><clipPath id="tc${x}"><path d="M20 26H76L67 112Q66 117 61 117H35Q30 117 29 112Z"/></clipPath></defs><path d="M52 4L49 24" stroke="${a[0]}" stroke-width="5" stroke-linecap="round"/><path d="M74 44H88Q97 44 96 53L92 80Q91 88 83 88H70" fill="none" stroke="${a[1]}" stroke-width="9" stroke-linejoin="round"/><g clip-path="url(#tc${x})"><rect width="110" height="130" fill="${a[0]}" opacity=".22"/><rect y="${y}" width="110" height="130" fill="url(#tg${x})"/>${n&&n<4?`<path d="M0 ${y}Q25 ${y-4} 48 ${y}T110 ${y}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>`:''}</g><path d="M20 26H76L67 112Q66 117 61 117H35Q30 117 29 112Z" fill="none" stroke="${a[1]}" stroke-width="1.500" opacity=".6"/><rect x="15" y="17" width="66" height="11" rx="4" fill="${a[1]}"/><path d="M48 80c-7-5-10-8-10-12 0-3 2-5 5-5 2 0 4 1 5 3 1-2 3-3 5-3 3 0 5 2 5 5 0 4-3 7-10 12Z" fill="#f3d59a"/></svg>`};
const HOME={
 hero(){const h=new Date().getHours(),nm=C('name').trim();return `<section class="hero"><img src="art/hero.webp" alt=""><div><p class="eye">${say(T,{weekday:'long',month:'short',day:'numeric',year:'numeric'})}</p><h1>Good ${h>=4&&h<12?'morning':h>=12&&h<17?'afternoon':'evening'}${nm?`, <em>${esc(nm)}.</em>`:'.'}</h1><p>One small step at a time.</p>${B('go','cal','','Plan my day <span aria-hidden="true">✦</span>','btn')}</div>${inYear(T)?(g=>`<aside class="${g.d?'yes':''}">${ck('lg',T,'',g.d,'Done: '+g.t)}${B('go','year','',`<small>Today’s little goal</small><b>${esc(g.t)}</b>`,'','aria-label="'+esc(g.t)+'. Open my year"')}<span aria-hidden="true">›</span></aside>`)(lgOf(T)):''}</section>`},
 ban(){const hid=C('hide'),up=nextUp().filter(i=>i.on>=T),m=D('m'+T.slice(0,7)).t,fu=all('brand').filter(i=>i.fu&&i.fu<=T&&i.st==='Emailed').length,
  b=[...(hid.school?[]:up.filter(i=>i.on<=plus(T,3)).slice(0,2).map(i=>`${i.t} is ${i.kind==='exam'?'':'due '}${rel(i.on).replace(/^To/,'to')}.`)),fu&&!hid.channel?`${fu} ${fu===1?'brand is':'brands are'} ready for a follow-up.`:'',m?say(T,{month:'long'})+' focus: '+m+(/[.!?]$/.test(m)?'':'.'):''].filter(Boolean).join(' ');return b?`<p class="ban">${esc(b)}</p>`:''},
 pet(){if(!C('pet'))return '';const n=esc(C('petn')||'Coco');return `<section class="card nook">${`<div class="hd"><h2><span class="hb" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#heart"/></svg></span>${n}’s corner</h2><span class="two2">${B('petp','','',C('petp')?IC.play:IC.pause,'sq',`aria-label="${C('petp')?'Let '+n+' walk':'Pause '+n}"`)}${B('set','','',IC.gear,'sq','aria-label="Change the name or hide this"')}</span></div>`}<div class="stage ${C('petp')?'still':''}"><div class="walk"><img src="art/kit.webp" alt="${n}, a small plush leopard kitten with a bow" width="300" height="275"></div><span class="toy" aria-hidden="true"></span><p id="says" role="status"></p></div><div class="three">${B('pet','','pet','♡ Pet','sq')}${B('pet','','play','Play','sq')}${B('pet','','treat','Treat','sq')}</div></section>`},
 fold(){return `<section>${head('My folders','Your essentials',B('set','','','✦ Customize','btn tan'),'on')}<nav class="fold" aria-label="My folders">${[...shown().map(f=>[f.id,'',f.p,LOOK[f.id][0],LOOK[f.id][2]||f.n,LOOK[f.id][1]]),...(C('hide').care?[]:[['care','journal','sat','📖','Journal','Write about my day']])].map(([id,x,p,e,n,d])=>B('go',id,x,`<img src="art/${p}.webp" alt="" width="432" height="400"><span class="chip" aria-hidden="true">${e}</span><span class="plate"><b>${esc(n)}</b><small>${d}</small></span>`)).join('')}</nav></section>`},
 next(){const hid=C('hide'),v=hid.channel?null:all('video').filter(i=>i.st!=='Posted'&&i.on&&i.on>=T).sort(byDate)[0],n=hid.school?null:nextUp().filter(i=>i.on>=T)[0],i=v||n;return i?B('go',folderOf(i),i===v?'videos':i.kind==='exam'?'exams':'work',`<span class="chip" aria-hidden="true">${LOOK[folderOf(i)][0]}</span><span><b>${esc(i.t)}</b><small>${i===v?(['Edited','Scheduled'].includes(i.st)?'Next video to post':'Next video to make'):i.kind==='exam'?'Next exam':'Next due'} · ${rel(i.on)}</small></span><em>${i===v?'Videos':'School'} ›</em>`,'card nx'):''},
 prog(){const w=wins(),h=C('hide'),on=AREAS.map(a=>!h[a[1]]),s=wk(T),l=range(s,plus(s,6)).map(d=>[d,(w[d]||[]).reduce((a,b,i)=>a+(on[i]?b:0),0)]),n=l.reduce((a,x)=>a+x[1],0),m=Math.max(1,...l.map(x=>x[1]));
  return `<section class="card">${head('This week','My progress',`<p class="sum"><b>${n}</b> done</p>`)}<div class="wkb" role="img" aria-label="Things done each day this week: ${l.map(([d,v])=>say(d,{weekday:'long'})+' '+v).join(', ')}">${l.map(([d,v])=>`<span class="${d===T?'now':''}"><b>${v||''}</b><i style="height:${v?Math.max(8,v/m*72):3}px"></i><small>${say(d,{weekday:'narrow'})}</small></span>`).join('')}</div>${B('go','progress','','See all my graphs','btn tan wide')}</section>`},
 agenda(){const l=dayItems(at.ag),n=l.filter(isDone).length;return `<section class="card">${head(at.ag===T?'Today':say(at.ag),'Daily agenda',B('newon','todo',at.ag,'+ Add task','btn tan'))}<div class="strip">${[-2,-1,0,1,2,3,4].map(x=>{const d=plus(T,x);return B('ag',d,'',`<small>${say(d,{weekday:'short'})}</small>${dt(d).getDate()}`,'',`aria-pressed="${d===at.ag}" aria-label="${say(d,{weekday:'long',month:'long',day:'numeric'})}"`)}).join('')}</div>${l.length?rows(l.map(dayRow)):`<p class="empty">A little room to breathe. Nothing planned.</p>`}${plansFor(at.ag)}<div class="ft"><span>${n} of ${l.length} done</span>${B('go','cal',at.ag,'Full calendar','link')}</div></section>`},
 ess(){if(C('hide').habits)return '';const hb=all('habit'),dn=hb.filter(i=>D(T).h?.[i.id]).length;return `<section class="card">${head('Daily ritual','My habits',hb.length?`<p class="sum"><b>${dn}</b> / ${hb.length}</p>`:'')}${hb.length?`<div class="meter"><i style="width:${pct(dn,hb.length)}%"></i></div><div class="ess">${hb.map(i=>B('tick',i.id,'h|'+T,`${box}<span>${esc(i.t)}</span>`,'',`role="checkbox" aria-checked="${!!D(T).h?.[i.id]}" aria-label="${esc(i.t)}"`)).join('')}</div>`:B('go','habits','habits','Choose my daily habits','btn tan wide')}</section>`},
 water(){if(C('hide').care)return '';const v=D(T),c=cups(v),w=v.water||0;return `<section class="card">${head('Daily ritual','Hydration',`<p class="sum"><b>${w}</b> / 8 glasses</p>`)}<div class="meter"><i style="width:${pct(w,8)}%"></i></div><div class="cups">${[0,1].map(x=>`<div class="cup">${B('cup',x,'full',tumbler(c[x],x),'',`aria-label="Finish cup ${x+1}"`)}<h3>Cup ${x+1}</h3><b>${c[x]} / 4 glasses</b><div>${B('cup',x,-1,'−1','sq',`aria-label="Take a glass from cup ${x+1}" ${c[x]?'':'disabled'}`)}${B('cup',x,1,'+1 glass','sq',c[x]<4?'':'disabled')}</div></div>`).join('')}</div><p class="hint">Tap a cup to finish it.</p>${B('go','care','day',`<span aria-hidden="true">👟</span><span><b>Movement &amp; sleep</b><small>${v.mv?v.mv+' minutes moved today':'Log how you moved and slept'}</small></span><em>Open</em>`,'nx in')}</section>`},
 nums(){const h=C('hide'),a=all('save').filter(i=>!(i.now>=i.to)).concat(all('save').filter(i=>i.now>=i.to)).slice(0,3),fo=folNow(),pr=all('pr').length;if(h.channel&&h.money)return '';
  return `<section class="card">${h.channel?'':head('My channel','My numbers')+`<div class="tiles">${B('new','fol','',`<small>Followers</small><b>${num(fo)}</b><i class="meter"><i style="width:${pct(fo,C('fol'))}%"></i></i><small>of ${num(C('fol'))}</small>`)}${B('new','pr','',`<small>PR packages</small><b>${num(pr)}</b><i class="meter"><i style="width:${pct(pr,C('pr'))}%"></i></i><small>of ${num(C('pr'))}</small>`)}</div>${B('go','channel','','Open my channel','btn tan wide')}`}${h.money?'':`<div class="hd ${h.channel?'':'rule'}"><p class="eye">My savings goals</p>${B('go','money','','View goals →','link')}</div>${a.length?a.map(i=>B('open',i.id,'',`<span class="chip" aria-hidden="true">💳</span><span><b>${esc(i.t)}</b><i class="meter"><i style="width:${pct(i.now,i.to)}%"></i></i></span><small>${money(i.now)} of ${money(i.to)}</small>`,'sv')).join(''):B('new','save','','+ Add your first savings goal','btn tan wide')}`}</section>`},
 verse(){if(!C('verse'))return '';const v=VERSES[Math.round(dt(T)/864e5)%VERSES.length];return `<section class="card verse"><p class="eye">A moment with God</p><blockquote>“${v[0]}”</blockquote><p>${v[1]} (KJV)</p>${B('go','care','journal','Open my journal','btn tan')}</section>`},
 coll(){const h=C('hide');return `<section>${head('Quick links','Your collections','','on')}<nav class="coll" aria-label="Quick links">${TILES.filter(t=>!h[t[2]]).map(t=>B('go',t[2],t[3],`<i aria-hidden="true">${t[0]}</i>${t[1]}`,'card')).join('')}</nav></section>`}
};

/* ---------- my progress: every graph is drawn from what has been ticked and logged, never from made-up numbers ---------- */
const AREAS=[['School','school'],['Goals','todos'],['Channel','channel'],['Habits','habits'],['Care','care'],['Home','house']],LONG=['School','To-dos & goals','My channel','Habits','Self-care','Home'],MON=['J','F','M','A','M','J','J','A','S','O','N','D'],MOODS=['Rough','Low','Okay','Good','Lovely'];
function wins(){                                            // for each day, how many things were done in each area
  const w={},put1=(d,x,n=1)=>{if(n&&/^\d{4}-\d\d-\d\d$/.test(d||'')&&d<=T)(w[d]??=[0,0,0,0,0,0])[x]+=n},cnt=o=>Object.values(o||{}).filter(Boolean).length;
  for(const i of Object.values(items)){const k=i.kind;
    if(['asg','exam','study'].includes(k))put1(i.done,0);else if(['todo','goal','dare','buck'].includes(k))put1(i.done,1);else if(k==='pr')put1(i.done,2);else if(k==='groc')put1(i.done,5);
    else if(k==='video'){if(i.st==='Posted')put1(i.on,2)}else if(k==='brand'){if(i.st&&i.st!=='To contact')put1(i.on,2)}}
  for(const[d,v]of Object.entries(days)){if(d[0]==='w'){for(const p in v.p||{})if(v.p[p]&&/^d[0-6]/.test(p)){const on=plus(d.slice(1),+p[1]);put1(on>T?T:on,0)}continue}
    put1(d,3,cnt(v.h)+cnt(v.n));put1(d,0,cnt(v.s));put1(d,4,cnt(v.k)+['water','sleep','mood','mv','j'].filter(x=>v[x]).length);put1(d,5,cnt(v.c)+cnt(v.rs));put1(d,1,cnt(v.ch)+cnt(v.gs));if(v.lg?.d)put1(d,v.lg.a??1)}
  for(const i of all('chore'))if(i.last&&!D(i.last).c?.[i.id])put1(i.last,5);
  return w}
const span=()=>{const r=at.rng||'week',a=at.rd||T;if(r==='week'){const s=wk(a);return{r,from:s,to:plus(s,6),n:`${say(s,{month:'short',day:'numeric'})} to ${say(plus(s,6),{month:'short',day:'numeric'})}`,w:'this week',was:plus(s,-7)}}
  const y=+a.slice(0,4),m=+a.slice(5,7);if(r==='month')return{r,from:iso(new Date(y,m-1,1)),to:iso(new Date(y,m,0)),n:say(a,{month:'long',year:'numeric'}),w:'this month',was:iso(new Date(y,m-2,1))};return{r,from:y+'-01-01',to:y+'-12-31',n:''+y,w:'this year',was:(y-1)+'-01-01'}};
const range=(a,b)=>{const o=[];for(let d=a;d<=b;d=plus(d,1))o.push(d);return o};
let progW=0;
function progPaint(){
  const s=span(),v=$('#view'),two=innerWidth>=1000,vw=v.clientWidth-28,W=Math.max(220,Math.floor((two?(vw-18)/2:vw)-34)),WW=Math.max(220,Math.floor(vw-34));progW=v.clientWidth;
  const ds=range(s.from,s.to),past=ds.filter(d=>d<=T),h=C('hide'),on=AREAS.map(a=>!h[a[1]]),w=wins(),tot=d=>(w[d]||[]).reduce((a,b,i)=>a+(on[i]?b:0),0),sumOf=l=>l.reduce((a,d)=>a+tot(d),0),now=sumOf(past),inS=d=>d&&d>=s.from&&d<=s.to&&d<=T;
  const buck=s.r==='year'?MON.map((m,i)=>{const k=s.from.slice(0,5)+String(i+1).padStart(2,'0');return{l:m,n:say(k+'-01',{month:'long'}),ds:ds.filter(d=>d.slice(0,7)===k)}}):ds.map(d=>({l:s.r==='week'?say(d,{weekday:'short'}):''+dt(d).getDate(),n:say(d),ds:[d]}));
  const avg=(k,u)=>buck.map(b=>{const l=b.ds.map(d=>+D(d)[k]||0).filter(Boolean),a=l.length?l.reduce((x,y)=>x+y,0)/l.length:0;return{l:b.l,v:a,t:b.n+': '+(a?(+a.toFixed(1))+u+(b.ds.length>1?' a day on average':''):'nothing logged')}}),has=l=>l.some(x=>x.v);
  const out=[],wait=[],card=(id,eye,t,body,tip='Tap the graph to see the numbers.',cls='')=>out.push(`<section class="card gc ${cls}">${head(eye,t)}${body}<p class="tip" id="${id}t" aria-live="polite">${tip}</p></section>`),need=(t,d,b)=>wait.push([t,d,b]);
  /* what I did, by area */
  const ar=AREAS.map((a,i)=>({n:LONG[i],v:on[i]?past.reduce((x,d)=>x+(w[d]?.[i]||0),0):0,c:`var(--g${i+1})`})).filter((_,i)=>on[i]),best=ar.slice().sort((a,b)=>b.v-a.v)[0];
  if(now){card('gPie','Pie chart','Where my effort went',`<div class="pair">${G.donut('gPie',ar,now===1?'thing done':'things done')}${G.key(ar.map(x=>({...x,t:x.v})))}</div>`,`Most of it went to ${best.n}.`);
    const bs=buck.map(b=>{const n=sumOf(b.ds.filter(d=>d<=T));return{l:b.l,v:n,t:b.n+': '+count(n,'thing')+' done'}}),top=bs.slice().sort((a,b)=>b.v-a.v)[0];card('gBar','Bar graph',s.r==='year'?'Done each month':'Done each day',G.bars('gBar',W,bs),'Best so far: '+top.t+'.')}
  else need('Your main pie chart and bar graph','Check off anything in your planner',B('go','home','','Dashboard','pill'));
  /* goals as rings */
  const fo=folNow(),pr=all('pr').length,go_=all('goal'),ch=all('chal'),cd=ch.reduce((a,i)=>a+ticked(i),0),rg=[...(h.channel?[]:[{n:'Followers',p:fo/C('fol'),t:`${num(fo)} of ${num(C('fol'))}`,c:'var(--g1)'},{n:'PR packages',p:pr/C('pr'),t:`${pr} of ${num(C('pr'))}`,c:'var(--g2)'}]),...(h.goals?[]:[...(go_.length?[{n:'Goals achieved',p:go_.filter(i=>i.done).length/go_.length,t:`${go_.filter(i=>i.done).length} of ${go_.length}`,c:'var(--g3)'}]:[]),...(ch.length?[{n:'Challenge days',p:cd/(ch.length*30),t:`${cd} of ${ch.length*30}`,c:'var(--g5)'}]:[])])];
  if(rg.length)card('gRing','Progress rings','My big 2027 goals',`<div class="pair">${G.rings('gRing',rg)}${G.key(rg)}</div>`,'These count your whole year.');
  /* balance: on how many days each area got some care */
  if(now&&ar.length>2){const n=past.length,l=AREAS.map((a,i)=>{const k=past.filter(d=>w[d]?.[i]).length;return{n:a[0],v:n?k/n:0,t:`${LONG[i]}: ${k} of ${count(n,'day')}`}}).filter((_,i)=>on[i]),lo=l.slice().sort((a,b)=>a.v-b.v)[0];card('gWheel','Balance wheel','How balanced I am',G.radar('gWheel',W,l),lo.v<1?`A little time for ${lo.n.toLowerCase()} would round it out.`:'Every area got some time each day.')}
  /* to-dos */
  const td=all('todo').filter(i=>i.done?inS(i.done):i.on&&i.on>=s.from&&i.on<=s.to),tn=td.filter(i=>i.done).length;
  if(td.length)card('gTodo','Half-circle graph','To-dos finished',G.gauge('gTodo',tn,td.length,`${tn} of ${td.length}`),tn===td.length?'All done. Enjoy it.':count(td.length-tn,'to-do')+' left '+s.w+'.');
  /* habits */
  if(!h.habits){const hb=all('habit'),l=hb.map(i=>{const k=past.filter(d=>D(d).h?.[i.id]).length;return{n:i.t,v:k,max:past.length,t:count(k,'day'),c:'var(--g4)'}}).sort((a,b)=>b.v-a.v);if(l.some(x=>x.v))card('gHab','Habit bars','How often I kept each habit',G.rows('gHab',l.slice(0,10)),`Out of ${count(past.length,'day')} so far ${s.w}.`);else need('Habit bars',hb.length?'Tick a habit':'Choose a habit',B('go','habits','habits','Habits','pill'))}
  /* the channel */
  if(!h.channel){
    const fl=ap=>{const o={};all('fol').filter(i=>(i.ap||'Instagram')===ap&&i.on).forEach(i=>o[i.on]=+i.v||0);return Object.keys(o).sort().map(d=>({x:Math.round(dt(d)/864e5),v:o[d],l:say(d,{month:'short',day:'numeric'}),t:`${say(d,{month:'short',day:'numeric'})}: ${num(o[d])} followers`}))};
    for(const ap of['Instagram','TikTok']){const p=fl(ap);if(p.length){const g=p.at(-1).v-p[0].v;card('gF'+ap,'Line graph',ap+' followers',G.line('gF'+ap,W,p,{goal:ap==='TikTok'?0:C('fol'),fill:true}),p.length>1?(g>0?`Up ${num(g)} since ${p[0].l}.`:`${num(p.at(-1).v)} now.`)+(ap==='TikTok'?'':` Your goal is ${num(C('fol'))}.`):'Log it again next week to see your line grow.')}else if(ap==='Instagram')need('Follower line graph','Log your follower count',B('new','fol','','+ Log','pill'))}
    const vi=all('video');if(vi.length){const l=STG.map((n,i)=>{const k=vi.filter(x=>(x.st||'Idea')===n).length;return{n:n==='Idea'?'Ideas':n,v:k,t:''+k,max:vi.length,c:'var(--g3)'}});card('gVid','Bar graph','Where my videos are',G.rows('gVid',l),`${l[4].v} posted out of ${count(vi.length,'video')}.`)}else need('Video graph','Add a video idea',B('new','video','','+ Video','pill'));
    const br=all('brand'),at_=n=>br.filter(i=>OUT.indexOf(i.st)>=n&&i.st!=='No thanks').length,em=br.filter(i=>i.st&&i.st!=='To contact').length;if(em)card('gFun','Funnel','From email to yes',G.funnel('gFun',[{n:'Contacted',v:em},{n:'Replied',v:at_(2)+br.filter(i=>i.st==='No thanks').length},{n:'Said yes',v:at_(3)}]),'Most emails never get a reply, so keep sending.');else need('Brand funnel','Add a brand you’ve emailed',B('new','brand','','+ Brand','pill'));
    card('gPr','Picture graph','PR packages received',G.gifts('gPr',pr,+C('pr')),pr>=C('pr')?'You reached your goal!':`${pr} of ${num(C('pr'))} so far.`)}
  /* school */
  if(!h.school){const g=all('grade').filter(i=>+i.of>0),l=[...new Set(g.map(i=>i.cls||'No class'))].map(n=>{const k=g.filter(i=>(i.cls||'No class')===n),ws=k.reduce((a,i)=>a+(+i.w||1),0),av=k.reduce((a,i)=>a+i.got/i.of*100*(+i.w||1),0)/ws;return{n,v:av,max:100,t:av.toFixed(0)+'%',c:'var(--g1)'}}).sort((a,b)=>b.v-a.v);
    if(l.length)card('gGr','Bar graph','My class averages',G.rows('gGr',l),`Highest: ${l[0].n}, ${l[0].t}.`);else need('Grade bars','Add a grade',B('new','grade','','+ Grade','pill'));
    const sd=s.r==='week'&&D('w'+s.from).p?Object.values(D('w'+s.from).p).filter(Boolean).length:0,all7=PLANS.week.flatMap((_,x)=>studyOf(x)).length;if(sd)card('gSt','Half-circle graph','Study sessions',G.gauge('gSt',Math.min(sd,all7),all7,`${Math.min(sd,all7)} of ${all7}`),'From your study plan '+s.w+'.')}
  /* self-care */
  if(!h.care){const sl=avg('sleep',' hours'),wa=avg('water',' glasses'),mv=avg('mv',' minutes'),mo=MOODS.map((n,i)=>{const k=past.filter(d=>D(d).mood===i+1).length;return{l:n,v:k,t:n+': '+count(k,'day')}});
    if(has(sl)){const p=sl.map((x,i)=>({...x,x:i})).filter(x=>x.v);card('gSl','Area graph','My sleep',G.line('gSl',W,p,{fill:true,goal:8,max:Math.max(12,...p.map(q=>q.v)),c:'var(--g6)'}),'The dotted line is 8 hours.')}else need('Sleep graph','Log last night’s sleep',B('go','care','day','Sleep','pill'));
    if(has(wa))card('gWa','Bar graph','My water',G.bars('gWa',W,wa,{goal:8,c:'var(--g3)'}),'The dotted line is 8 glasses.');else need('Water graph','Log a glass of water',B('go','care','day','Water','pill'));
    if(has(mo))card('gMo','Bar graph','My moods',G.bars('gMo',W,mo,{c:'var(--g4)'}),'How many days you felt each way.');else need('Mood graph','Pick today’s mood',B('go','care','day','Mood','pill'));
    if(has(mv))card('gMv','Bar graph','Minutes I moved',G.bars('gMv',W,mv,{c:'var(--g5)'}));else need('Movement graph','Log a walk or workout',B('go','care','day','Movement','pill'));
    const sm=past.filter(d=>D(d).sleep&&D(d).mood).map(d=>({x:+D(d).sleep,y:D(d).mood,t:`${say(d)}: ${D(d).sleep} hours, felt ${MOODS[D(d).mood-1].toLowerCase()}`}));if(sm.length>2)card('gDot','Dot graph','Sleep and mood together',G.dots('gDot',W,sm,[4,6,8,10,12],MOODS),'Each dot is one day.')}
  /* money */
  if(!h.money){const sv=all('save').filter(i=>+i.to>0);if(sv.length)card('gSv','Savings bars','My savings goals',G.rows('gSv',sv.map(i=>({n:i.t,v:+i.now||0,max:+i.to,t:`${money(i.now)} of ${money(i.to)}`,c:'var(--g2)'}))),'How full each goal is.');else need('Savings bars','Add something you’re saving for',B('new','save','','+ Goal','pill'))}
  /* the whole year */
  const y=+(s.to>T?T:s.to).slice(0,4),Y=(m,d)=>{const q=new Date(y,m,d);if(q.getMonth()!==m)return;const k=iso(q),n=k<=T?tot(k):0;return{v:n,now:k===T,t:say(k)+': '+(k>T?'still to come':count(n,'thing')+' done')}};
  card('gYr','My year in squares',y+' at a glance',G.year('gYr',WW,Y,MON)+`<p class="scale"><span>Less</span>${[0,1,2,3,4].map(i=>`<i style="background:var(--h${i})"></i>`).join('')}<span>More</span></p>`,'One square for each day. Tap one to see it.','wide');
  const before=sumOf(range(s.was,plus(s.from,-1))),later=s.to<T;
  fill($('#pgh'),`<div class="ph on"><div><p class="eye">My 2027 in graphs</p><h1>My progress</h1></div></div><div class="seg on" role="group" aria-label="Time shown">${[['week','Week'],['month','Month'],['year','Year']].map(([k,n])=>B('rng','',k,n,'',`aria-pressed="${s.r===k}"`)).join('')}</div><div class="on pgm">${B('rmove','',-1,I.back,'sq','aria-label="Earlier"')}<b>${s.n}</b>${B('rmove','',1,I.next,'sq',`aria-label="Later" ${later?'':'disabled'}`)}</div>`);
  fill($('#pgs'),`<section class="card sumc"><p><b class="big">${num(now)}</b> ${now===1?'thing':'things'} done</p><p>${before?`The ${s.r} before: ${num(before)}`:now?'Every check counts here.':'Check something off and it shows up here.'}</p></section>`);
  fill($('#pgg'),out.join(''));
  fill($('#pgw'),wait.length?`<section class="card"><div class="hd"><div><p class="eye">Almost there</p><h2>Graphs waiting for you</h2></div></div><p class="empty" style="padding-top:0">Each one appears after your first entry.</p>${rows(wait.map(([t,d,b])=>`<li class="r"><p class="main"><span>${t}</span><small>${d}</small></p>${b}</li>`))}</section>`:'')
}
new ResizeObserver(()=>{const v=$('#view');if(page==='progress'&&v&&v.clientWidth!==progW)progPaint()}).observe(document.body);

/* ---------- my year: one little goal a day ----------
   Each day has a goal waiting (from plans.js). Only a goal that was done, swapped or rewritten is saved, as days[day].lg = {t: words, a: area, d: done, s: swaps}. */
const Y0='2027-01-01', dayNo=d=>Math.round((dt(d)-dt(Y0))/864e5), inYear=d=>d.slice(0,4)==='2027';
function lgOf(d,v=D(d).lg||{}){const n=Math.max(0,dayNo(d)),on=AREAS.map((a,i)=>i).filter(i=>!C('hide')[AREAS[i][1]]),s=v.s||0,a=v.a??(on.length?on[(n+s)%on.length]:4),l=PLANS.little[a];return{a,t:v.t||l[(Math.floor(n/Math.max(1,on.length))+s*7)%l.length],d:!!v.d,s}}
const lgAll=()=>Array.from({length:365},(_,i)=>{const d=plus(Y0,i),v=D(d).lg;return v?.d&&d<=T?lgOf(d).a:null});
const lgPut=(d,o)=>{const g=lgOf(d);return put('days',d,{lg:{t:g.t,a:g.a,...o}})};
let decAt=0,decRaf=0;
function yearPaint(){
  const all_=lgAll(),n=all_.filter(x=>x!=null).length,g=lgOf(T),on=inYear(T),c=$('#yc');
  YEAR.fit(c);YEAR.set({done:all_,now:on?dayNo(T):-1});if(!at.playing)$('#yn').innerHTML=`<b>${n}</b> of 365 done`;
  fill($('#yt'),on?`<section class="card lgc ${g.d?'yes':''}"><p class="eye"><i style="background:var(--c${g.a+1})"></i>Today · ${LONG[g.a]}</p><div>${ck('lg',T,'',g.d,'Done: '+g.t)}<h2>${esc(g.t)}</h2></div>${g.d?'<p class="empty">Done. That’s one more for your year.</p>':`<p>${B('lgswap','','','Swap it','link')}${B('lgday',T,'','Write my own','link')}</p>`}</section>`:'');
  const t=at.yt||'days';
  fill($('#yb'),`<section class="card"><div class="seg two3" role="group" aria-label="What to show">${[['days','My days'],['sum','It adds up']].map(([k,n])=>B('yt','',k,n,'',`aria-pressed="${t===k}"`)).join('')}</div>${t==='days'?`<div class="mos" tabindex="0" aria-label="Every month. Swipe sideways.">${Array.from({length:12},(_,m)=>{const f='2027-'+String(m+1).padStart(2,'0')+'-01',len=new Date(2027,m+1,0).getDate(),o=dayNo(f),k=all_.slice(o,o+len).filter(x=>x!=null).length;
    return `<div class="mo"><h3>${say(f,{month:'long'})}<small>${k||''}</small></h3><div>${['S','M','T','W','T','F','S'].map(x=>`<span>${x}</span>`).join('')}${Array.from({length:len},(_,i)=>{const d=plus(f,i),a=all_[o+i];return B('lgday',d,'',i+1,(a!=null?'c c'+(a+1):'')+(d===T?' now':'')+(d>T?' off':''),`${i?'':`style="grid-column:${dt(f).getDay()+1}"`} aria-label="${say(d,{month:'long',day:'numeric'})}, ${a!=null?'done':d>T?'still to come':'not done yet'}"`)}).join('')}</div></div>`}).join('')}</div>${G.key(AREAS.map((a,i)=>({n:LONG[i],c:`var(--c${i+1})`,t:all_.filter(x=>x===i).length||''})).filter((_,i)=>!C('hide')[AREAS[i][1]])).replace('class="ky"','class="ky three"')}<p class="hint">Tap any day to see its goal. Missed days stay open, so you can fill them in whenever.</p>`:`<div id="ysum">${sumHTML()}</div>${B('dec','','',decAt?'Back to today':'Show me December','btn wide')}`}</section>`);
  if(t==='days'&&!at.ms){const b=$('.mos'),q=b?.children[on?+T.slice(5,7)-1:0];if(q&&b.scrollWidth>b.clientWidth)b.scrollLeft=q.offsetLeft-b.offsetLeft;at.ms=1}
}
function sumHTML(){                                         // what is done so far, and where one a day from here would lead
  const W=Math.max(220,Math.min(1040,($('#yb')?.clientWidth||340)-34)),ti=Math.min(364,Math.max(0,inYear(T)?dayNo(T):0)),cut=Math.round(ti+(364-ti)*decAt),run=[0,0,0,0,0,0],cum=[];
  for(let i=0;i<=cut;i++){const d=plus(Y0,i),g=lgOf(d);if(i<=ti?g.d:true)run[g.a]++;if(i===ti&&decAt&&!g.d)run[g.a]++;cum.push(run.slice())}
  const n=run.reduce((a,b)=>a+b,0);return `<p class="sumc"><span><b class="big">${n}</b></span><span>${decAt?`little goals by ${say(plus(Y0,cut),{month:'long',day:'numeric'})}, if you do one a day from here`:`little ${n===1?'goal':'goals'} so far`}</span></p>${G.stack(W,cum,ti,AREAS.map((_,i)=>`var(--c${i+1})`))}`}
new ResizeObserver(()=>{if(page==='year'){YEAR.fit($('#yc'));if($('#ysum')&&!decRaf)$('#ysum').innerHTML=sumHTML()}}).observe(document.body);
function yearPlay(){if(at.playing)return;at.playing=1;const e=$('#yn');YEAR.play(n=>{e.innerHTML=`<b>${n}</b> little goals`},()=>{at.playing=0;if(page==='year')yearPaint()})}

/* the calendar */
const DOTK=i=>i.kind==='video'||i.kind==='brand'||i.kind==='pr'?'v':['asg','exam','study'].includes(i.kind)?'s':i.kind==='todo'?'t':'o';
function calPaint(){
  const d0=at.cal.slice(0,8)+'01',first=wk(d0),m=at.cal.slice(0,7),by={},h=C('hide');for(const i of Object.values(items)){const o=DAYK[i.kind]&&!h[folderOf(i)]&&onDay(i);if(o)(by[o]??=[]).push(i)}
  const n=Math.ceil((dt(d0).getDay()+new Date(+m.slice(0,4),+m.slice(5),0).getDate())/7)*7;
  fill($('#calh'),`<div class="ph on"><div><p class="eye">Today &amp; planning</p><h1>${say(d0,{month:'long',year:'numeric'})}</h1></div><div class="mv">${B('cmon','',-1,I.back,'sq','aria-label="Month before"')}${B('calday',T,'','Today','sq')}${B('cmon','',1,I.next,'sq','aria-label="Next month"')}</div></div>`);
  fill($('#calg'),`<section class="card"><div class="mon wd" aria-hidden="true">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(x=>`<span>${x}</span>`).join('')}</div><div class="mon">${Array.from({length:n},(_,x)=>{const d=plus(first,x),l=by[d]||[];return B('calday',d,'',`<b>${dt(d).getDate()}</b><span class="dots">${l.slice(0,3).map(i=>`<i class="${DOTK(i)}"></i>`).join('')}</span>${l.slice(0,2).map(i=>`<small>${esc(i.t)}</small>`).join('')}`,(d.slice(0,7)===m?'':'out ')+(d===T?'now':''),`aria-pressed="${d===at.cal}" aria-label="${say(d,{weekday:'long',month:'long',day:'numeric'})}, ${l.length?count(l.length,'thing'):'nothing'} planned"`)}).join('')}</div><p class="key"><span><i class="v"></i>Videos</span><span><i class="t"></i>To-dos</span><span><i class="s"></i>School</span><span><i class="o"></i>Other</span></p></section>`);
  const l=dayItems(at.cal),e=D(at.cal).m||{},ml=[['Breakfast',e.b],['Lunch',e.l],['Dinner',e.d]].filter(y=>y[1]);
  fill($('#cald'),`<section class="card">${head(at.cal===T?'Today':say(at.cal,{weekday:'long'}),say(at.cal,{month:'long',day:'numeric'}))}<div class="act addbar">${B('newon','todo',at.cal,'+ To-do','btn')}${h.channel?'':B('newon','video',at.cal,'+ Video','btn soft')}${h.school?'':B('newon','asg',at.cal,'+ School','btn soft')}</div>${l.length?rows(l.map(dayRow)):'<p class="empty">Nothing planned for this day yet.</p>'}${plansFor(at.cal)}${ml.length?`<h3 class="sec">Meals</h3>${rows(ml.map(y=>`<li class="r">${B('meal',at.cal,'',`<span>${esc(y[1])}</span><small>${y[0]}</small>`,'main')}</li>`))}`:''}</section>`)
}
function paint(){                                            // never touches a box being typed in
  if(!$('#view'))return;document.documentElement.dataset.mode=C('mode');try{localStorage.setItem('mode',C('mode'))}catch{}
  chrome();charts={};
  $('#classes').innerHTML=[...new Set([...all('course').map(i=>i.t),...['asg','exam','study','grade'].flatMap(k=>all(k).map(i=>i.cls))].filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join('');
  if(page==='home')for(const k in HOME)fill($('#'+k),HOME[k]());
  else if(page==='cal')calPaint();else if(page==='progress')progPaint();else if(page==='year')yearPaint();
  else{const el=$('#body');if(!el)return;const h=!ready&&!Object.keys(items).length?empty('Opening your planner…'):tb(cur).b();
   cur.tabs.forEach(t=>{const e=document.querySelector(`[data-n="${t.id}"]`),n=left(t);if(e)e.textContent=n||''});
   const j=$('#j');if(j&&j!==document.activeElement&&!jt)j.value=D(at.jour).j||'';
   if(el._h!==h){fill(el,h);draw()}}
  document.body.dataset.p=page
}
const toOpen=()=>scrollTo(0,0);
function go(id,x){if(id==='cal')at.cal=x||T;else if(id!=='home')tab[id]=x||undefined;const h=id==='home'?'':'#'+id;if(location.hash!==h){if(page==='home')homeY=scrollY;h?location.hash=h:history.pushState(null,'',location.pathname+location.search)}nav();toOpen()}
addEventListener('popstate',()=>{if(!location.hash&&page!=='home'&&ready){if(dlg.open)dlg.close();nav();scrollTo(0,homeY)}});
addEventListener('hashchange',()=>{if(incoming()||pageOf()===page)return;const y=homeY;if(dlg.open)dlg.close();nav();scrollTo(0,page==='home'?y:0)});

/* journal saves itself a moment after typing stops */
let jt=0;
function flushJ(){if(!jt)return;clearTimeout(jt);jt=0;const j=$('#j');if(j&&j.value!==(D(at.jour).j||'')&&put('days',at.jour,{j:j.value})&&$('#js'))$('#js').textContent='Saved'}

/* ---------- celebrations and messages ---------- */
function burst(e,n=10,far=70){if(!C('spark'))return;const r=e?.getBoundingClientRect?.(),x=r?.width?r.left+r.width/2:innerWidth/2,y=r?.width?r.top+r.height/2:innerHeight/2,c=['#1c1718','#cf9a4f','#eeb3c6','#5a1027','#d98a35'];
  $('#fx').insertAdjacentHTML('beforeend',Array.from({length:n},(_,i)=>{const a=Math.PI*2*i/n+Math.random()*.6,d=far*(.5+Math.random()*.7),s=12+Math.random()*(far>100?22:9);return `<svg viewBox="0 0 24 24" style="left:${x}px;top:${y}px;width:${s}px;fill:${c[i%5]};--x:${Math.cos(a)*d}px;--y:${Math.sin(a)*d}px;--r:${Math.random()*80-40}deg;--d:${far>100?1.5:.8}s"><use href="#${i%3?'heart':'star'}"/></svg>`}).join(''));
  setTimeout(()=>{const f=$('#fx');for(let i=0;i<n;i++)f.firstElementChild?.remove()},1700)}
const party=(e,t)=>{burst(null,30,Math.min(innerWidth,700)*.45);toast(t)};
let tt,undo;function toast(t,b,f){undo=f;$('#toast').innerHTML=`<span>${esc(t)}</span>${b?`<button type="button" data-a="undo">${b}</button>`:''}`;$('#toast').classList.add('on');clearTimeout(tt);tt=setTimeout(()=>$('#toast').classList.remove('on'),b?7000:3200)}
function note(t,b){$('#note').hidden=!t;$('#noteT').innerHTML=t?esc(t)+(b?' <button type="button" data-a="retry">try again</button>.':''):''}

/* ---------- edit sheet ---------- */
const dlg=$('#dlg');let sh=null;
const field=([k,l,t='text',o],v)=>{const id='f_'+k,h=typeof o==='string'?`<small>${o}</small>`:'';if(t==='check')return `<label class="cb"><input type="checkbox" id="${id}" ${v?'checked':''}>${l}</label>`;
  return `<label class="f">${l}${t==='area'?`<textarea id="${id}" maxlength="5000">${esc(v)}</textarea>`:t==='select'?`<select id="${id}">${o.map(x=>`<option ${x===v?'selected':''}>${x}</option>`).join('')}</select>`:`<input id="${id}" value="${esc(v)}" autocomplete="off" maxlength="600" ${t==='number'?'type="text" inputmode="decimal"':t==='date'?'type="date"':t==='class'?'list="classes"':t==='url'?'inputmode="url" placeholder="https://"':''}>`}${h}</label>`};
function sheet(s){                                           // s: {title, fields, vals, save(vals), del}
  sh=s;dlg.innerHTML=`<button type="button" class="x" data-a="close" aria-label="Close">${I.x}</button><form id="sf" novalidate><h2 id="dlgH">${esc(s.title)}</h2>${s.html||s.fields.map(f=>field(f,s.vals[f[0]])).join('')}<p class="err" id="er" role="alert" hidden></p><div class="act"><button class="btn">${s.go||'Save'}</button>${s.del?'<button type="button" class="btn soft" data-a="del">Delete</button>':''}</div></form>`;
  if(!dlg.open)dlg.showModal();dlg.scrollTop=0;if(!s.del&&s.fields&&matchMedia('(pointer:fine)').matches)dlg.querySelector('input,textarea')?.focus();else dlg.querySelector('h2').focus?.()
}
const readF=()=>{const o={};for(const[k,,t]of sh.fields){const v=$('#f_'+k).type==='checkbox'?$('#f_'+k).checked:$('#f_'+k).value.trim();if(t==='number'){const n=v.replace(/[$,%\s]/g,'');if(n===''){o[k]=null;continue}if(isNaN(n)||+n<0){fail('Please use a plain number for that.','f_'+k);return null}o[k]=+n}else o[k]=t==='url'&&v&&!/^https?:/i.test(v)?'https://'+v:v}return o};
const fail=(m,id)=>{$('#er').hidden=false;$('#er').textContent=m;$('#'+id)?.focus()};
function openItem(kind,id,from,on){const k=K[kind],i=id&&items[id];const src=from&&items[from],v=i||{...(START[kind]?.()||{}),...(on?{on}:{}),...(src?kind==='pr'?{t:src.t}:{t:'Study for '+src.t,cls:src.cls,on:T}:{})};
  sheet({kind,id,title:i?'Edit '+k.n:kind==='fol'?'Log followers':kind==='fet'?'Log Fetch points':'New '+k.n,fields:k.f,vals:v,del:!!i,save(o){
    const main=k.f[0][0];if(main==='t'?!o.t:o[main]==null)return fail(main==='t'?'Give it a name first.':'Add a number first.','f_'+main);
    if(kind==='grade'&&(o.got==null||!o.of))return fail('Add your score and what it was out of.','f_got');
    if(kind==='save'&&!o.to)return fail('Add the amount you want to save.','f_to');
    if(kind==='dare')o.on=o.on||T;if(['fol','fet','pr'].includes(kind))o.on=o.on||T;
    const was=folNow(),wp=all('pr').length;if(!(i?edit(id,o):add(kind,o)))return;dlg.close();
    if(kind==='fol'&&was<C('fol')&&folNow()>=C('fol'))party(0,'You hit '+num(C('fol'))+' followers!');
    else if(kind==='pr'&&!i)party(0,wp+1>=C('pr')&&wp<C('pr')?'That’s your PR goal reached!':'A package! That’s '+(wp+1)+'.');
    else if(kind==='save'&&o.now>=o.to&&!(i?.now>=i?.to))party(0,'Savings goal reached!');
    else if(!i&&cur?.id!==k.at[0]&&!(page==='cal'&&on))toast('Added to '+FO.find(f=>f.id===k.at[0]).n+'.','See it',()=>go(...k.at))
  }})}
function settings(){const n=[['fol','Follower goal','number'],['pr','PR package goal','number'],['fetch','Fetch points goal','number'],['mode','Colors','select',['Match my phone or computer','Light','Dark']],['spark','Little celebrations when I finish','check'],['pet','Kitten on my dashboard','check'],['verse','Bible verse on my dashboard','check'],['petn','Kitten’s name'],...FO.map(f=>['show_'+f.id,f.n,'check']),['name','Your first name']],ms=['auto','light','dark'],v={fol:C('fol'),pr:C('pr'),fetch:C('fetch')||'',mode:n[3][3][ms.indexOf(C('mode'))],spark:C('spark'),name:C('name'),pet:C('pet'),verse:C('verse'),petn:C('petn')};FO.forEach(f=>v['show_'+f.id]=!C('hide')[f.id]);
  sheet({kind:'_set',title:'Settings',fields:n,vals:v,html:`${field(n.at(-1),v.name)}<div class="two">${n.slice(0,2).map(f=>field(f,v[f[0]])).join('')}</div>${n.slice(2,8).map(f=>field(f,v[f[0]])).join('')}<div class="f">Folders to show<div class="two" style="gap:0 12px">${n.slice(8,-1).map(f=>field(f,v[f[0]])).join('')}</div><small>Hiding a folder keeps everything in it.</small></div>`,
   save(o){const hide={};FO.forEach(f=>hide[f.id]=!o['show_'+f.id]);if(put('cfg','main',{fol:o.fol||DEF.fol,pr:o.pr||DEF.pr,fetch:o.fetch||0,mode:ms[n[3][3].indexOf(o.mode)],spark:o.spark,name:o.name,pet:o.pet,verse:o.verse,petn:o.petn||DEF.petn,hide})){dlg.close();nav()}}})}
function search(){sh=null;dlg.innerHTML=`<button type="button" class="x" data-a="close" aria-label="Close">${I.x}</button><form id="sf"><h2 id="dlgH">Search</h2><input id="find" type="search" aria-label="Search your planner" placeholder="Search your planner" autocomplete="off"><div id="hits"></div></form>`;dlg.showModal();$('#find').focus()}
function hits(q){q=q.trim().toLowerCase();if(!q)return $('#hits').innerHTML='';const l=Object.entries(items).filter(([,d])=>K[d.kind]&&[d.t,d.note,d.cls,d.what,d.via].some(v=>String(v||'').toLowerCase().includes(q))).slice(0,30),j=Object.keys(days).filter(d=>days[d].j?.toLowerCase().includes(q)).slice(0,10);
  $('#hits').innerHTML=rows([...l.map(([id,d])=>`<li class="r">${B('hit',id,'',`<span>${esc(d.t||num(d.v))}</span><small>${esc(FO.find(f=>f.id===K[d.kind].at[0]).n)}</small>`,'main')}</li>`),...j.map(d=>`<li class="r">${B('jday',d,'',`<span>${say(d)}</span><small>Journal</small>`,'main')}</li>`)])||empty('Nothing found.')}

/* ---------- taps ---------- */
const MAPS={h:['habit',T=>'All your habits today. Lovely.'],n:['night',()=>'Night routine done. Sleep well.'],s:['stud',()=>'Ready to study. You’ve got this.'],r:['reset',()=>'Reset complete. Fresh week!']};
let pt=0;
const acts={
 go:(id,x)=>go(id,x), tab:(_,x)=>{tab[cur.id]=x;nav()}, menu:()=>{$('#menu').innerHTML=menuHTML()+B('shut','','',I.x,'x','aria-label="Close the menu"');$('#menu').showModal();$('#menu').scrollTop=0}, shut:()=>$('#menu').close(),
 quick(){sh=null;const h=C('hide');dlg.innerHTML=`<button type="button" class="x" data-a="close" aria-label="Close">${I.x}</button><form id="sf"><h2 id="dlgH">Quick add</h2><p class="empty" style="padding:0">What would you like to add?</p><div class="qa">${QUICK.filter(q=>!h[K[q[2]].at[0]]).map(q=>B('new',q[2],'',`<i aria-hidden="true">${q[0]}</i>${q[1]}`)).join('')}${h.care?'':B('jday',T,'','<i aria-hidden="true">📖</i>Journal')}</div></form>`;dlg.showModal();dlg.scrollTop=0},
 newon:(k,d)=>openItem(k,null,null,d), ag:d=>{at.ag=d;paint()}, calday(d){const m=at.cal.slice(0,7);at.cal=d;paint();if(m===d.slice(0,7)&&innerWidth<1000){const b=$('#cald').getBoundingClientRect();if(b.top>innerHeight-170)scrollBy({top:b.top-innerHeight+300,behavior:'smooth'})}},
 cmon(_,x){const d=dt(at.cal.slice(0,8)+'01');d.setMonth(d.getMonth()+ +x);const n=iso(d);at.cal=n.slice(0,7)===T.slice(0,7)?T:n;paint()},
 vtick(id,_,e){const i=items[id];if(i.st==='Posted')edit(id,{st:'Scheduled'});else acts.stage(id,'Posted',e)},
 cup(x,v,e){const c=cups(D(T)),was=c[0]+c[1],n=v==='full'?(c[x]===4?0:4):Math.max(0,Math.min(4,c[x]+ +v));c[x]=n;const w=c[0]+c[1];if(put('days',T,{water:w,cup:{a:c[0],b:c[1]}})&&w>was)w===8?party(e,'All 8 glasses!'):burst(e,6)},
 lg(d,_,e){const g=lgOf(d);if(!lgPut(d,{d:g.d?0:1})||g.d)return;const n=lgAll().filter(x=>x!=null).length;n===365?party(e,'365 little goals. One big year!'):[10,30,50,100,150,200,250,300].includes(n)?party(e,n+' little goals done!'):burst(e)},
 lgswap(){const s=lgOf(T).s+1,g=lgOf(T,{s});put('days',T,{lg:{s,t:g.t,a:g.a,d:0}})},
 lgday(d){const g=lgOf(d);if(d>T)return toast(say(d,{month:'long',day:'numeric'})+': '+g.t);sheet({kind:'_lg',title:say(d,{weekday:'long',month:'long',day:'numeric'}),fields:[['t','Little goal'],['d','I did it','check']],vals:g,save(o){if(lgPut(d,{t:o.t||g.t,d:o.d?1:0})){dlg.close();if(o.d&&!g.d)burst(null,12)}}})},
 yt(_,x){at.yt=x;at.ms=0;decAt=0;paint()}, yplay:yearPlay,
 dec(){cancelAnimationFrame(decRaf);decRaf=0;const el=$('#ysum');if(decAt){decAt=0;return paint()}const end=()=>{decRaf=0;decAt=1;paint()};if(matchMedia('(prefers-reduced-motion:reduce)').matches)return end();let t0=0;const go_=t=>{t0||=t;const p=Math.min(1,(t-t0)/1500);if(!el.isConnected)return void(decRaf=0);if(p===1)return end();decAt=Math.max(.001,1-(1-p)**3);el.innerHTML=sumHTML();decRaf=requestAnimationFrame(go_)};decRaf=requestAnimationFrame(go_)},
 gstep(id,x,e){if(!edit(id,{sd:{[x]:1}}))return;put('days',T,{gs:{[id+'-'+x]:1}});const l=stepsOf(items[id]);l.every((_,n)=>items[id].sd?.[n])?party(e,'Every step done!'):(burst(e),toast('Step done.','Undo',()=>{edit(id,{sd:{[x]:0}});put('days',T,{gs:{[id+'-'+x]:0}})}))},
 rng(_,x){at.rng=x;at.rd=T;paint()}, rmove(_,x){const r=at.rng||'week',d=dt(at.rd||T);if(r==='week')d.setDate(d.getDate()+7*x);else if(r==='month')d.setMonth(d.getMonth()+ +x,1);else d.setFullYear(d.getFullYear()+ +x,0,1);const n=iso(d);at.rd=n>T?T:n;paint()},
 petp(){put('cfg','main',{petp:!C('petp')})},
 pet(_,x){const s=$('.stage'),k=s.querySelector('.walk img'),t=s.querySelector('.toy'),n=C('petn')||'Coco';clearTimeout(pt);k.src='art/kit2.webp';s.classList.remove('hop','treat','play');void s.offsetWidth;s.classList.add('hop',x);t.textContent={treat:'🍪',play:'🧶'}[x]||'';$('#says').textContent={pet:n+' is purring.',play:n+' loves that yarn!',treat:'Yum! Thank you.'}[x];{const r=k.getBoundingClientRect(),q=s.getBoundingClientRect();$('#says').className=r.left+r.width/2<q.left+q.width/2?'r':'l'}burst(k,x==='pet'?10:6);pt=setTimeout(()=>{k.src='art/kit.webp';s.classList.remove('hop','treat','play');$('#says').textContent=''},2400)}, close:()=>dlg.close(), set:settings, search,
 undo:()=>{undo?.();$('#toast').classList.remove('on')}, retry:()=>{again(true);net()}, backup, restore:()=>$('#rf').click(),
 open:id=>items[id]&&openItem(items[id].kind,id), new:(k,from)=>openItem(k,null,from),
 idea:(k,t)=>add(k,{...(START[k]?.()||{}),t}),
 del:()=>{const id=sh.id;dlg.close();del([id])},
 done(id,_,e){const i=items[id],on=!i.done;if(!edit(id,{done:on?T:''})||!on)return;const h=i.kind;
   if(h==='goal')party(e,'You did it! Goal achieved.');else if(h==='buck')party(e,'A memory made.');else if(h==='dare')party(e,'Dare done. So brave.');else if(h==='course')party(e,'Class finished!');
   else if(h==='todo'&&!all('todo').some(t=>!t.done&&t.on&&t.on<=T))party(e,'Today’s list is done!');else burst(e)},
 tick(id,x,e){const[m,day]=x.split('|'),on=!D(day)[m]?.[id];if(!put('days',day,{[m]:{[id]:on?1:0}}))return;if(m==='r')put('days',T,{rs:{[id]:on?1:0}});if(!on)return;const z=MAPS[m];if(z&&(day===T||day[0]==='w')&&all(z[0]).every(i=>D(day)[m]?.[i.id])&&all(z[0]).length>1)party(e,z[1]());else burst(e)},
 chore(id,_,e){const on=!chorePer(items[id]);if(edit(id,on?{last:T,prev:items[id].last||''}:{last:items[id].prev||''})){put('days',T,{c:{[id]:on?1:0}});if(on)burst(e)}},
 cday(id,x,e){const on=!items[id].d?.[x];if(!edit(id,{d:{[x]:on?1:0},...(on?{last:T,ld:+x}:items[id].ld===+x?{last:''}:{})}))return;put('days',T,{ch:{[id+'-'+x]:on?1:0}});if(!on)return;ticked(items[id])===30?party(e,'30 days! Challenge complete.'):burst(e)},
 cstep(id,_,e){acts.cday(id,nextDay(items[id]),e)},
 start(id,_,e){const c=PLANS.challenges.find(c=>c.id===id);if(add('chal',{t:c.t,plan:id,on:T,d:{}})){burst(e);toast('Started. Day 1 is ready.');toOpen()}},
 allcls:(_,__,e)=>{PLANS.subjects.filter(u=>!all('course').some(c=>subj(c.t)===u)).forEach(u=>add('course',{t:u.n}));burst(e);toast('Classes added. Your study plan is ready.')},
 explan(id){const i=items[id];if(!i.on)return toast('Add the exam date first, then tap Make my plan.','Add date',()=>openItem('exam',id));const n=Math.round((dt(i.on)-dt(T))/864e5);if(n<1)return toast(n?'That exam date has passed.':'The exam is today. You’ve got this.');
  const l=PLANS.pick[Math.min(7,n)],ids=l.map((s,x)=>add('study',{t:subj(i.cls||i.t)?.exam?.[s]||PLANS.exam[s],cls:i.cls||'',ex:id,on:plus(T,l.length>1?Math.round(x*(n-1)/(l.length-1)):0)}));go('school','plan');toast(`Your plan is ready: ${l.length} ${l.length===1?'step':'steps'}.`,'Undo',()=>ids.forEach(x=>put('items',x,{},{del:true})))},
 stage(id,x,e){const i=items[id],o={st:x};if(x==='Posted'||x==='Emailed')o.on=x==='Posted'?T:i.on||T;if(!edit(id,o))return;x==='Posted'?party(e,'Posted! Proud of you.'):x==='Yes'?party(e,'They said yes!'):(burst(e),toast('Moved to '+x+'.','Undo',()=>edit(id,{st:i.st||'',on:i.on||''})))},
 bump(id,x,e){const i=items[id],v=(+i[x]||0)+1;if(edit(id,{[x]:v,...(x==='n'&&i.st===LVL[0]?{st:LVL[1]}:{})}))x==='now'&&v===+i.to?party(e,'You reached it!'):burst(e)},
 draw(_,__,e){const had=new Set(all('dare').map(i=>i.t)),l=DARES.filter(t=>!had.has(t)),p=l.length?l:DARES;if(add('dare',{t:p[Math.floor(Math.random()*p.length)],on:wk(T)}))burst(e)},
 pday:(_,x)=>{const d=plus(at.day,+x);if(d<=T){at.day=d;paint()}}, pweek:(_,x)=>{at.week=plus(at.week,7*x);paint()},
 pjour:(_,x)=>{const d=plus(at.jour,+x);if(d<=T){flushJ();at.jour=d;nav()}}, jday:d=>{flushJ();if(dlg.open)dlg.close();at.jour=d;go('care','journal')},
 mood:(_,x,e)=>{put('days',at.day,{mood:D(at.day).mood===+x?0:+x})&&burst(e,6)},
 water(_,x,e){const v=D(at.day).water||0,n=v===+x?x-1:+x;if(put('days',at.day,{water:n})&&n>v)n===8?party(e,'All 8 glasses!'):burst(e,6)},
 num:(k,x)=>{const v=+D(at.day)[k]||0;put('days',at.day,{[k]:k==='sleep'&&!v&&+x>0?7:Math.max(0,Math.min(k==='sleep'?24:600,v+ +x))})},
 move:()=>sheet({kind:'_move',title:'Movement',fields:[['mt','What did you do?'],['mv','Minutes','number']],vals:D(at.day),save(o){if(put('days',at.day,{mt:o.mt,mv:Math.min(o.mv||0,1440)}))dlg.close()}}),
 meal:d=>sheet({kind:'_meal',id:d,title:say(d,{weekday:'long',month:'long',day:'numeric'}),fields:[['b','Breakfast'],['l','Lunch'],['d','Dinner']],vals:D(d).m||{},save(o){if(put('days',d,{m:o}))dlg.close()}}),
 month:k=>sheet({kind:'_month',id:k,title:say(k+'-01',{month:'long'}),fields:[['t','My focus this month'],note_],vals:D('m'+k),save(o){if(put('days','m'+k,o))dlg.close()}}),
 cash:id=>sheet({kind:'_cash',id,title:'Add money',go:'Add',fields:[['a','How much did you save? ($)','number']],vals:{},save(o){if(!o.a)return fail('Add an amount first.','f_a');const i=items[id],v=Math.round(((+i.now||0)+o.a)*100)/100;if(edit(id,{now:v})){dlg.close();v>=i.to&&!(i.now>=i.to)?party(0,'Savings goal reached!'):toast(money(o.a)+' added.')}}}),
 clear:(_,m)=>put('days',T,{[m]:Object.fromEntries(Object.keys(D(T)[m]||{}).map(k=>[k,0]))}), clearb:()=>del(all('groc').filter(i=>i.done).map(i=>i.id)),
 hit:id=>{const i=items[id],[f,t]=K[i.kind].at;dlg.close();go(f,t);openItem(i.kind,id)}
};
document.addEventListener('click',e=>{const h=e.target.closest('[data-tip]');if(h){document.getElementById(h.dataset.tip+'t').textContent=h.dataset.t;return}if(e.target===dlg)return dlg.close();const b=e.target.closest('[data-a]'),mn=$('#menu');if(mn.open&&(e.target===mn||mn.contains(b)))mn.close();if(b)acts[b.dataset.a](b.dataset.id,b.dataset.x,b)});
document.addEventListener('pointerover',e=>{const h=e.target.closest?.('[data-tip]');if(h)document.getElementById(h.dataset.tip+'t').textContent=h.dataset.t});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;if(f.id==='sf'){if(sh){const o=readF();if(o)sh.save(o)}return}
  const q=f.querySelector('input'),t=q.value.trim();if(!t)return q.focus();if(add(f.dataset.k,{...(START[f.dataset.k]?.()||{}),t})){q.value='';q.focus()}});
document.addEventListener('input',e=>{if(e.target.id==='find')hits(e.target.value);if(e.target.id==='j'){$('#js').textContent='';clearTimeout(jt);jt=setTimeout(flushJ,900)}});
document.addEventListener('focusout',e=>{if(e.target.id==='j')flushJ()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushJ();else newDay()});
dlg.addEventListener('close',()=>{if(!dlg.open)sh=null});
function newDay(){const n=iso(new Date());if(n===T)return;flushJ();if(at.day===T)at.day=n;if(at.ag===T)at.ag=n;if(at.cal===T)at.cal=n;if(at.jour===T)at.jour=n;if(at.week===wk(T))at.week=wk(n);T=n;const q=$('#q')?.value;nav();if(q&&$('#q'))$('#q').value=q}
setInterval(newDay,30000);

/* ---------- backups ---------- */
const lastB=()=>{let d;try{d=localStorage.getItem('my2027-backup')}catch{}$('#lastb').textContent=d?'Last backup: '+say(d):'Not backed up yet. Your entries live only on this device.'};
function backup(){flushJ();const a=document.createElement('a'),u=URL.createObjectURL(new Blob([planner.backup()],{type:'application/json'}));a.href=u;a.download='My 2027 backup '+T+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);try{localStorage.setItem('my2027-backup',T)}catch{}lastB();toast('Backup saved to your downloads.')}
$('#rf').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const t=await f.text();
  sheet({kind:'_restore',title:'Restore this backup?',go:'Restore',fields:[],vals:{},html:'<p>Everything in the planner on this device will be replaced with what is in the backup.</p>',save(){dlg.close();try{const back=planner.restore(t);nav();toast('Backup restored.','Undo',()=>{back();nav()})}catch(x){toast(x?.code?'This device is out of space.':'That file isn’t a My 2027 backup.')}}})});
lastB();

/* ---------- adding a plan from a link ----------
   #add=270101s.Three-pink-finds~270109t.Film-day   Each part is the day, a letter (s: video ready to post, i: video idea, t: to-do, f: Instagram followers) and a name or number.
   The part after # is never sent to a server. Nothing is added until the button is tapped, and the same line is never added twice. */
function incoming(){
  if(!location.hash.startsWith('#add='))return false;if(!ready)return true;
  let raw='';try{raw=decodeURIComponent(location.hash.slice(5))}catch{}
  history.replaceState(null,'','#channel');nav();
  const l=raw.split('~').slice(0,60).map(x=>{const m=/^(\d\d)(\d\d)(\d\d)([sitf])\.(.{1,120})$/.exec(x);if(!m)return;const on='20'+m[1]+'-'+m[2]+'-'+m[3],t=m[5].replace(/-/g,' ').trim();if(!t||iso(dt(on))!==on)return;if(m[4]==='f')return /^\d{1,9}$/.test(t)?{id:'add'+m[1]+m[2]+m[3]+'f',d:{kind:'fol',v:+t,ap:'Instagram',on}}:undefined;
    return {id:'add'+m[1]+m[2]+m[3]+m[4]+m[5].toLowerCase().replace(/[^a-z0-9]/g,''),d:{kind:m[4]==='t'?'todo':'video',t,on,...(m[4]==='t'?{}:{st:m[4]==='s'?'Scheduled':'Idea'})}}}).filter(Boolean);
  const fresh=l.filter(x=>!items[x.id]);
  if(!fresh.length){toast(l.length?'Those are already in your planner.':'That link didn’t have a plan in it.');return true}
  if(dlg.open)dlg.close();
  sheet({kind:'_add',title:'Add these to your planner?',go:'Add them',fields:[],vals:{},html:`<p>Nothing you already have will change.</p>${rows(fresh.map(x=>`<li class="r"><p class="main" style="color:inherit"><span>${x.d.kind==='fol'?num(x.d.v)+' followers':esc(x.d.t)}</span><small>${dot([say(x.d.on),x.d.kind==='fol'?'Instagram':x.d.kind==='todo'?'To-do':x.d.st==='Idea'?'Video to film':'Video to post'])}</small></p></li>`))}`,
   save(){const c=Date.now();fresh.forEach((x,n)=>put('items',x.id,{...x.d,c:c+n},{whole:true}));dlg.close();fresh.every(x=>x.d.kind==='fol')?go('progress'):go('channel','videos');burst(null,12);toast(fresh.length+' added.','Undo',()=>fresh.forEach(x=>put('items',x.id,{},{del:true})))}});
  return true}

/* ---------- opening ---------- */
async function connect(){
  const slow=setTimeout(()=>{if(!ready)note('Your saved planner is taking a while to open. Check your connection; it will appear as soon as it answers.')},10000);
  let db;try{db=await window.planner?.use('db');me=await(await window.planner?.use('user'))?.id()}catch{}
  if(!db||!me){clearTimeout(slow);note('Your planner couldn’t open. Close the app and open it again.');return}
  const base='data/users/'+me,got={};
  refs=(g,id)=>g==='cfg'?db.doc(base+'/settings'):db.doc(base+'/lists/'+g+'/'+id);
  const on=(g,s,docs)=>{store[g]=Object.fromEntries(docs);if(!s.metadata.fromCache)got[g]=1;const first=!ready;ready=!!(got.items&&got.days&&got.cfg);rebuild();
    if(first&&ready){clearTimeout(slow);note('');unsent();const v=$('#q')?.value;if(!$('#j'))nav();else paint();if(v&&$('#q'))$('#q').value=v;incoming()}else paint()};
  // a dropped connection starts that listener again; anything else needs a fresh page
  const listen=sub=>sub(e=>{if(e?.code==='unavailable')setTimeout(()=>listen(sub),5000);else{clearTimeout(slow);note('Your planner lost its connection. Reload the page to carry on.')}});
  for(const g of ['items','days'])listen(err=>db.collection(base+'/lists/'+g).onSnapshot(s=>on(g,s,s.docs.map(d=>[d.id,d.data()])),err));
  listen(err=>db.doc(base+'/settings').onSnapshot(s=>on('cfg',s,s.exists?[['main',s.data()]]:[]),err));
}
try{document.documentElement.dataset.mode=localStorage.getItem('mode')||'auto'}catch{}
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({tab,at,q:$('#q')?.value||'',j:jt?$('#j')?.value:null,sh:sh&&sh.kind[0]!=='_'&&dlg.open?{kind:sh.kind,id:sh.id||null,v:Object.fromEntries(sh.fields.map(f=>[f[0],$('#f_'+f[0]).value]))}:null}));
const start=s=>{s=s||{};tab=s.tab||{};if(s.at)at={...at,...s.at};nav();if(s.q&&$('#q'))$('#q').value=s.q;connect();
  if(s.j!=null||s.sh){const w=setInterval(()=>{if(!ready)return;clearInterval(w);if(s.j!=null&&$('#j')){$('#j').value=s.j;jt=setTimeout(flushJ,300)}if(s.sh&&(!s.sh.id||items[s.sh.id])){openItem(s.sh.kind,s.sh.id);for(const k in s.sh.v)if($('#f_'+k))$('#f_'+k).value=s.sh.v[k]}},200)}};
hot?.ready?hot.ready(start):start(hot?.data);
}
