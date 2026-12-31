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
const DEF={fol:2000,pr:10,fetch:0,mode:'auto',spark:true,name:'',hide:{}};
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
 goal:{n:'goal',at:['goals','list'],f:[['t','Goal'],['now','Where I am now','number'],['to','Number to reach','number','Optional. Leave both blank for a simple check-off goal.'],['on','By','date'],['note','Why it matters','area']]},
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

/* ---------- folders ---------- */
let at={day:T,week:wk(T),jour:T};
const FO=[
{id:'todos',n:'To-Dos',p:'leo',g:0,tabs:[
 {id:'list',n:'To-dos',q:'todo',ph:'Add a to-do for today',b(){const a=all('todo'),o=a.filter(i=>!i.done).sort(byDate),pl=[...(C('hide').school?[]:[...all('study').filter(i=>!i.done&&i.on&&i.on<=T).map(i=>row(i,{c:done(i),sub:dot([i.cls,items[i.ex]&&'For '+items[i.ex].t])})),...studyOf(dt(T).getDay()).map(planRow)]),...(C('hide').goals?[]:goingOn().map(chalStep))],g=[['Today',o.filter(i=>i.on&&i.on<=T)],['Coming up',o.filter(i=>i.on>T)],['Anytime',o.filter(i=>!i.on)]].filter(x=>x[1].length);
  return (a.length?g.map(([n,l])=>`<h2 class="sec">${n}</h2>${rows(l.map(taskRow))}`).join('')||empty('All clear. Enjoy it.'):empty('Nothing here yet. Type a to-do above. To plan it for another day, tap it after you add it.'))+(pl.length?`<h2 class="sec">From my plans today</h2>${rows(pl)}`:'')+doneList(a.filter(i=>i.done).sort((x,y)=>x.done.localeCompare(y.done)),taskRow)}},
 {id:'reset',n:'Weekly reset',q:'reset',ph:'Add a reset step',b(){return `<h2 class="sec">Week of ${say(wk(T),{month:'long',day:'numeric'})}</h2>`+checklist('reset','r','w'+wk(T),'Build your reset once. The checks clear themselves every Sunday.')}}]},
{id:'school',n:'School',p:'dot',g:0,tabs:[
 {id:'work',n:'Assignments',a:'asg',b(){const a=all('asg');return (a.length?rows(a.filter(i=>!i.done).sort(byDate).map(schoolRow))||empty('Everything is turned in. Nice.'):empty('No assignments yet. Add one with its due date and it will also show on your home page.'))+doneList(a.filter(i=>i.done),schoolRow,'Turned in')}},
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
 {id:'list',n:'2027 goals',a:'goal',b(){const a=all('goal'),card=i=>`<section class="panel card">${B('open',i.id,'',`<h3>${esc(i.t)}</h3>`,'h')}<p>${dot([i.on?'By '+say(i.on,{month:'short',day:'numeric',year:'numeric'}):'',i.note])}</p>${+i.to>0?`<div class="meter"><i style="width:${pct(i.now,i.to)}%"></i></div><p>${num(i.now)} of ${num(i.to)}</p>`:''}<div class="foot">${+i.to>0?B('bump',i.id,'now','+1','pill','aria-label="Add one"'):''}${B('done',i.id,'',i.done?'Reopen':'I did it','pill')}</div></section>`;
  return a.length?`<div class="grid">${a.filter(i=>!i.done).map(card).join('')}</div>`+(a.some(i=>i.done)?`<h2 class="sec">Achieved</h2><div class="grid">${a.filter(i=>i.done).map(card).join('')}</div>`:''):empty('No goals yet. Start with one that excites you. Followers and PR packages are already counted at the top of the page.')}},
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

/* ---------- folder prints ---------- */
const FP=(()=>{let n=7;const R=()=>(n=n*16807%2147483647)/2147483647,spots=(gx,gy,f)=>{let o='';for(let y=0,k=0;y<76+gy;y+=gy,k++)for(let x=k%2?-gx/2:0;x<104+gx;x+=gx)o+=f(x+(R()-.5)*gx*.35,y+(R()-.5)*gy*.35);return o};
  const ros=(x,y,s,a,b)=>`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(R()*360)|0}) scale(${(s*(.85+R()*.3)).toFixed(2)})"><ellipse rx="4.200" ry="3.400" fill="${a}"/><path d="M-5 1.500C-6-2-4-5-1-5.200M2-5C5-4.500 6-1.500 5 1M3.500 3.500C1.500 5.500-1.500 5.500-3 4" fill="none" stroke="${b}" stroke-width="2.700" stroke-linecap="round"/></g>`;
  const dots=(gx,gy,r,c,j=0)=>{let o='';for(let y=5,k=0;y<76;y+=gy,k++)for(let x=(k%2?gx/2:0)+2;x<104;x+=gx)o+=`<circle cx="${(x+(R()-.5)*j).toFixed(1)}" cy="${(y+(R()-.5)*j).toFixed(1)}" r="${(r*(j?.75+R()*.5:1)).toFixed(1)}" fill="${c}"/>`;return o};
  const bands=(c,g,w)=>{let o='';for(let x=-34;x<112;x+=g){const a=w*(.7+R()*.6),k=(R()-.5)*5;o+=`<path d="M${x+22} -2C${x+17+k} 22 ${x+12-k} 44 ${x} 75L${x+a} 75C${x+13+a-k} 46 ${x+18+a+k} 24 ${x+23+a*.5} -2Z" fill="${c}"/>`}return o};
  const lat=()=>{let o='';for(let x=-80;x<110;x+=17)o+=`<path d="M${x} -2L${x+78} 76M${x+78} -2L${x} 76"/>`;return `<g stroke="#fbeccb" stroke-width="1.500">${o}</g>`};
  const cow='<g fill="#1c1718"><path d="M4 6C10 1 19 3 20 10S13 21 7 19-2 11 4 6Z"/><path d="M33 20C41 15 50 21 48 30S38 41 31 36 27 24 33 20Z"/><path d="M66 13C73 10 82 14 80 22S69 31 63 27 60 16 66 13Z"/><path d="M12 39C19 36 26 42 23 50S11 57 6 52 5 42 12 39Z"/><path d="M56 43C65 38 74 44 71 53S57 63 50 58 48 47 56 43Z"/><path d="M87 36C94 32 104 36 103 46S91 56 85 51 81 40 87 36Z"/><path d="M27 62C34 59 41 63 40 74H22C21 68 22 64 27 62Z"/><path d="M78 65C84 61 93 65 93 75H74C73 70 74 67 78 65Z"/></g>';
  return {leo:['#cf9a4f',spots(19,15,(x,y)=>ros(x,y,1.05,'#8d5a22','#20140f'))],dot:['#1c1718',dots(13,8.500,2.200,'#fff')],wine:['#86203f',''],zeb:['#fffdfd',bands('#1c1718',12.500,6)],pink:['#eeb3c6',spots(21,17,(x,y)=>ros(x,y,1.100,'#b85a7c','#5a1027'))],dal:['#fffdfd',dots(14,10,2.900,'#1c1718',5)],tig:['#d98a35',bands('#20140f',12,3)],cow:['#fffdfd',cow],lat:['#c98f3e',lat()]}})();
const folder=p=>`<svg viewBox="0 0 100 72" aria-hidden="true"><g clip-path="url(#fc)"><rect width="100" height="72" fill="${FP[p][0]}"/>${FP[p][1]}<path d="M0 0H46V10H0Z" fill="#000" opacity=".1"/></g><path d="M7 .400H33C37 .400 38.800 1.700 40.200 5.200L41.200 7.700C42 9.600 43.300 10.400 45.500 10.400H93A6.600 6.600 0 0 1 99.600 17V65A6.600 6.600 0 0 1 93 71.600H7A6.600 6.600 0 0 1 .400 65V7A6.600 6.600 0 0 1 7 .400Z" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".800"/></svg>`;

/* ---------- the page: the top stays, the open folder changes below it ---------- */
let tab={},cur=null;
const shown=()=>FO.filter(f=>!C('hide')[f.id]),where=()=>FO.find(f=>f.id===location.hash.slice(1))||shown()[0]||FO[0],tb=f=>f.tabs.find(t=>t.id===tab[f.id])||f.tabs[0];
function fill(el,h){                                         // redraws a part only when it changed, and keeps the keyboard's place
  if(!el||el._h===h)return;el._h=h;const a=document.activeElement,k=el.contains(a)?[a.dataset.a,a.dataset.id,a.dataset.x]:null,op=[...el.querySelectorAll('details')].map(d=>d.open);
  el.innerHTML=h;el.querySelectorAll('details').forEach((d,i)=>d.open=!!op[i]);
  if(k)[...el.querySelectorAll('button')].find(b=>b.dataset.a===k[0]&&b.dataset.id===k[1]&&b.dataset.x===k[2])?.focus({preventScroll:true})}
function nav(){
  flushJ();const f=cur=where(),t=tb(f),k=K[t.a],k2=K[t.a2];charts={};
  if(!$('#open'))$('#frame').innerHTML=`<div class="wrap page"><div><div class="mast"><span>My 2027</span><span>${B('search','','','Search')}${B('set','','','Settings')}</span></div>
   <h1 id="hi"></h1><p class="date" id="dt"></p><div class="stats" id="stats"></div><p class="ban" id="ban" hidden></p><div id="ess"></div><div id="fold"></div></div><main class="card0" id="open"></main></div>`;
  $('#open').innerHTML=`<h2>${esc(f.n)}</h2>${f.tabs.length>1?`<div class="tabs" role="tablist">${f.tabs.map(x=>B('tab','',x.id,x.n,'',`role="tab" aria-selected="${x===t}"`)).join('')}</div>`:''}
   ${t.q?`<div class="addbar"><form class="quick" data-k="${t.q}"><input id="q" aria-label="${t.ph}" placeholder="${t.ph}" autocomplete="off" maxlength="300"><button>Add</button></form></div>`:''}${k?`<div class="addbar act" style="justify-content:start">${B('new',t.a,'',t.a==='fol'?'Log followers':t.a==='fet'?'Log points':'Add '+(/^[aeiou]/.test(k.n)?'an ':'a ')+k.n,'btn','style="flex:none"')}${k2?B('new',t.a2,'','Add a '+k2.n,'btn soft'):''}</div>`:''}
   ${t.id==='journal'?pager(rel(at.jour),'pjour')+`<textarea class="jr" id="j" aria-label="Journal entry" placeholder="How was today?" maxlength="20000"></textarea><p class="st" id="js"></p>`:''}<div class="body" id="body"${t.q||k||t.id==='journal'?'':' style="margin-top:16px"'}></div>`;
  if(t.id==='journal')$('#j').value=D(at.jour).j||'';
  const ts=$('.tabs'),on=ts?.querySelector('[aria-selected=true]');if(on)ts.scrollLeft=on.offsetLeft-ts.offsetLeft-(ts.clientWidth-on.offsetWidth)/2;
  paint()
}
function top0(){
  const h=new Date().getHours(),nm=C('name').trim(),hid=C('hide');
  $('#hi').textContent=(h>=4&&h<12?'Good morning':h>=12&&h<17?'Good afternoon':'Good evening')+(nm?', '+nm:'')+'.';
  $('#dt').textContent=say(T,{weekday:'long',month:'long',day:'numeric',year:'numeric'});
  const td=all('todo').filter(i=>!i.done&&i.on&&i.on<=T).length,up=nextUp().filter(i=>i.on>=T),n=up[0],days_=n?Math.round((dt(n.on)-dt(T))/864e5):0,s=(a,id,x,v,l)=>B(a,id,x,`<b>${v}</b><span>${l}</span>`);
  fill($('#stats'),(hid.channel?'':s('new','fol','',num(folNow()),`of ${num(C('fol'))} followers`)+s('new','pr','',num(all('pr').length),`of ${num(C('pr'))} PR packages`))+s('go','todos','list',td,td===1?'to-do left today':'to-dos left today')
   +(hid.school?s('go','goals','list',all('goal').filter(i=>i.done).length,'goals achieved'):n?s('go','school',n.kind==='exam'?'exams':'work',days_,`${days_===1?'day':'days'} to ${esc(n.t.length>34?n.t.slice(0,32)+'…':n.t)}`):s('go','school','work',0,'school due dates')));
  const m=D('m'+T.slice(0,7)).t,fu=all('brand').filter(i=>i.fu&&i.fu<=T&&i.st==='Emailed').length,b=[...(hid.school?[]:up.filter(i=>i.on<=plus(T,3)).slice(0,2).map(i=>`${i.t} is ${i.kind==='exam'?'':'due '}${rel(i.on).replace(/^To/,'to')}.`)),fu&&!hid.channel?`${fu} ${fu===1?'brand is':'brands are'} ready for a follow-up.`:'',m?say(T,{month:'long'})+' focus: '+m+(/[.!?]$/.test(m)?'':'.'):''].filter(Boolean).join(' ');
  $('#ban').hidden=!b;$('#ban').textContent=b;
  const hb=all('habit'),dn=hb.filter(i=>D(T).h?.[i.id]).length;
  fill($('#ess'),hid.habits?'':`<div class="lab"><span>Daily essentials</span><span>${hb.length?dn+' of '+hb.length+' done':''}</span></div><div class="ess">${hb.map((i,x)=>B('tick',i.id,'h|'+T,`<span>${String(x+1).padStart(2,'0')}</span><i>${esc(i.t)}</i>${box}`,'',`role="checkbox" aria-checked="${!!D(T).h?.[i.id]}" aria-label="${esc(i.t)}"`)).join('')||B('go','habits','habits','Choose your daily habits','more')}</div>`);
  fill($('#fold'),['My plans','My life'].map((l,g)=>[l,['todos','school','goals','channel','habits','care','house','money','fun'].map(x=>shown().find(f=>f.id===x)).filter(f=>f&&f.g===g)]).filter(x=>x[1].length).map(([l,a])=>`<div class="lab"><span>${l}</span></div><nav class="fold" aria-label="${l}">${a.map(f=>B('go',f.id,'',folder(f.p)+`<span>${esc(f.n)}</span>`,'',f===cur?'aria-current="true"':'')).join('')}</nav>`).join(''))
}
function paint(){                                            // never touches a box being typed in
  const el=$('#body');if(!el)return;document.documentElement.dataset.mode=C('mode');try{localStorage.setItem('mode',C('mode'))}catch{}
  top0();charts={};const h=!ready&&!Object.keys(items).length?empty('Opening your planner…'):tb(cur).b();
  $('#classes').innerHTML=[...new Set([...all('course').map(i=>i.t),...['asg','exam','study','grade'].flatMap(k=>all(k).map(i=>i.cls))].filter(Boolean))].map(c=>`<option value="${esc(c)}">`).join('');
  const j=$('#j');if(j&&j!==document.activeElement&&!jt)j.value=D(at.jour).j||'';
  if(el._h!==h){fill(el,h);draw()}
}
const toOpen=()=>{const o=$('#open');if(innerWidth<960||o.getBoundingClientRect().top<0)o.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth',block:'start'})};
function go(id,x){if(x)tab[id]=x;if(location.hash.slice(1)!==id)location.hash=id;nav();toOpen()}
addEventListener('hashchange',()=>{if(incoming()||where()===cur)return;if(dlg.open)dlg.close();nav()});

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
function openItem(kind,id,from){const k=K[kind],i=id&&items[id];const src=from&&items[from],v=i||{...(START[kind]?.()||{}),...(src?kind==='pr'?{t:src.t}:{t:'Study for '+src.t,cls:src.cls,on:T}:{})};
  sheet({kind,id,title:i?'Edit '+k.n:kind==='fol'?'Log followers':kind==='fet'?'Log Fetch points':'New '+k.n,fields:k.f,vals:v,del:!!i,save(o){
    const main=k.f[0][0];if(main==='t'?!o.t:o[main]==null)return fail(main==='t'?'Give it a name first.':'Add a number first.','f_'+main);
    if(kind==='grade'&&(o.got==null||!o.of))return fail('Add your score and what it was out of.','f_got');
    if(kind==='save'&&!o.to)return fail('Add the amount you want to save.','f_to');
    if(kind==='dare')o.on=o.on||T;if(['fol','fet','pr'].includes(kind))o.on=o.on||T;
    const was=folNow(),wp=all('pr').length;if(!(i?edit(id,o):add(kind,o)))return;dlg.close();
    if(kind==='fol'&&was<C('fol')&&folNow()>=C('fol'))party(0,'You hit '+num(C('fol'))+' followers!');
    else if(kind==='pr'&&!i)party(0,wp+1>=C('pr')&&wp<C('pr')?'That’s your PR goal reached!':'A package! That’s '+(wp+1)+'.');
    else if(kind==='save'&&o.now>=o.to&&!(i?.now>=i?.to))party(0,'Savings goal reached!')
  }})}
function settings(){const n=[['fol','Follower goal','number'],['pr','PR package goal','number'],['fetch','Fetch points goal','number'],['mode','Colors','select',['Match my phone or computer','Light','Dark']],['spark','Little celebrations when I finish','check'],...FO.map(f=>['show_'+f.id,f.n,'check']),['name','Your first name']],ms=['auto','light','dark'],v={fol:C('fol'),pr:C('pr'),fetch:C('fetch')||'',mode:n[3][3][ms.indexOf(C('mode'))],spark:C('spark'),name:C('name')};FO.forEach(f=>v['show_'+f.id]=!C('hide')[f.id]);
  sheet({kind:'_set',title:'Settings',fields:n,vals:v,html:`${field(n.at(-1),v.name)}<div class="two">${n.slice(0,2).map(f=>field(f,v[f[0]])).join('')}</div>${n.slice(2,5).map(f=>field(f,v[f[0]])).join('')}<div class="f">Folders to show<div class="two" style="gap:0 12px">${n.slice(5,-1).map(f=>field(f,v[f[0]])).join('')}</div><small>Hiding a folder keeps everything in it.</small></div>`,
   save(o){const hide={};FO.forEach(f=>hide[f.id]=!o['show_'+f.id]);if(put('cfg','main',{fol:o.fol||DEF.fol,pr:o.pr||DEF.pr,fetch:o.fetch||0,mode:ms[n[3][3].indexOf(o.mode)],spark:o.spark,name:o.name,hide})){dlg.close();nav()}}})}
function search(){sh=null;dlg.innerHTML=`<button type="button" class="x" data-a="close" aria-label="Close">${I.x}</button><form id="sf"><h2 id="dlgH">Search</h2><input id="find" type="search" aria-label="Search your planner" placeholder="Search your planner" autocomplete="off"><div id="hits"></div></form>`;dlg.showModal();$('#find').focus()}
function hits(q){q=q.trim().toLowerCase();if(!q)return $('#hits').innerHTML='';const l=Object.entries(items).filter(([,d])=>K[d.kind]&&[d.t,d.note,d.cls,d.what,d.via].some(v=>String(v||'').toLowerCase().includes(q))).slice(0,30),j=Object.keys(days).filter(d=>days[d].j?.toLowerCase().includes(q)).slice(0,10);
  $('#hits').innerHTML=rows([...l.map(([id,d])=>`<li class="r">${B('hit',id,'',`<span>${esc(d.t||num(d.v))}</span><small>${esc(FO.find(f=>f.id===K[d.kind].at[0]).n)}</small>`,'main')}</li>`),...j.map(d=>`<li class="r">${B('jday',d,'',`<span>${say(d)}</span><small>Journal</small>`,'main')}</li>`)])||empty('Nothing found.')}

/* ---------- taps ---------- */
const MAPS={h:['habit',T=>'All your habits today. Lovely.'],n:['night',()=>'Night routine done. Sleep well.'],s:['stud',()=>'Ready to study. You’ve got this.'],r:['reset',()=>'Reset complete. Fresh week!']};
const acts={
 go:(id,x)=>go(id,x), tab:(_,x)=>{tab[cur.id]=x;nav()}, close:()=>dlg.close(), set:settings, search,
 undo:()=>{undo?.();$('#toast').classList.remove('on')}, retry:()=>{again(true);net()}, backup, restore:()=>$('#rf').click(),
 open:id=>items[id]&&openItem(items[id].kind,id), new:(k,from)=>openItem(k,null,from),
 idea:(k,t)=>add(k,{...(START[k]?.()||{}),t}),
 del:()=>{const id=sh.id;dlg.close();del([id])},
 done(id,_,e){const i=items[id],on=!i.done;if(!edit(id,{done:on?T:''})||!on)return;const h=i.kind;
   if(h==='goal')party(e,'You did it! Goal achieved.');else if(h==='buck')party(e,'A memory made.');else if(h==='dare')party(e,'Dare done. So brave.');else if(h==='course')party(e,'Class finished!');
   else if(h==='todo'&&!all('todo').some(t=>!t.done&&t.on&&t.on<=T))party(e,'Today’s list is done!');else burst(e)},
 tick(id,x,e){const[m,day]=x.split('|'),on=!D(day)[m]?.[id];if(!put('days',day,{[m]:{[id]:on?1:0}})||!on)return;const z=MAPS[m];if(z&&(day===T||day[0]==='w')&&all(z[0]).every(i=>D(day)[m]?.[i.id])&&all(z[0]).length>1)party(e,z[1]());else burst(e)},
 chore(id,_,e){const on=!chorePer(items[id]);if(edit(id,on?{last:T,prev:items[id].last||''}:{last:items[id].prev||''})&&on)burst(e)},
 cday(id,x,e){const on=!items[id].d?.[x];if(!edit(id,{d:{[x]:on?1:0},...(on?{last:T,ld:+x}:items[id].ld===+x?{last:''}:{})})||!on)return;ticked(items[id])===30?party(e,'30 days! Challenge complete.'):burst(e)},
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
document.addEventListener('click',e=>{const h=e.target.closest('[data-tip]');if(h){document.getElementById(h.dataset.tip+'t').textContent=h.dataset.t;return}if(e.target===dlg)return dlg.close();const b=e.target.closest('[data-a]');if(b)acts[b.dataset.a](b.dataset.id,b.dataset.x,b)});
document.addEventListener('pointerover',e=>{const h=e.target.closest?.('[data-tip]');if(h)document.getElementById(h.dataset.tip+'t').textContent=h.dataset.t});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;if(f.id==='sf'){if(sh){const o=readF();if(o)sh.save(o)}return}
  const q=f.querySelector('input'),t=q.value.trim();if(!t)return q.focus();if(add(f.dataset.k,{...(START[f.dataset.k]?.()||{}),t})){q.value='';q.focus()}});
document.addEventListener('input',e=>{if(e.target.id==='find')hits(e.target.value);if(e.target.id==='j'){$('#js').textContent='';clearTimeout(jt);jt=setTimeout(flushJ,900)}});
document.addEventListener('focusout',e=>{if(e.target.id==='j')flushJ()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushJ();else newDay()});
dlg.addEventListener('close',()=>{if(!dlg.open)sh=null});
function newDay(){const n=iso(new Date());if(n===T)return;flushJ();if(at.day===T)at.day=n;if(at.jour===T)at.jour=n;if(at.week===wk(T))at.week=wk(n);T=n;const q=$('#q')?.value;nav();if(q&&$('#q'))$('#q').value=q}
setInterval(newDay,30000);

/* ---------- backups ---------- */
const lastB=()=>{let d;try{d=localStorage.getItem('my2027-backup')}catch{}$('#lastb').textContent=d?'Last backup: '+say(d):'Not backed up yet. Your entries live only on this device.'};
function backup(){flushJ();const a=document.createElement('a'),u=URL.createObjectURL(new Blob([planner.backup()],{type:'application/json'}));a.href=u;a.download='My 2027 backup '+T+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);try{localStorage.setItem('my2027-backup',T)}catch{}lastB();toast('Backup saved to your downloads.')}
$('#rf').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;const t=await f.text();
  sheet({kind:'_restore',title:'Restore this backup?',go:'Restore',fields:[],vals:{},html:'<p>Everything in the planner on this device will be replaced with what is in the backup.</p>',save(){dlg.close();try{const back=planner.restore(t);nav();toast('Backup restored.','Undo',()=>{back();nav()})}catch(x){toast(x?.code?'This device is out of space.':'That file isn’t a My 2027 backup.')}}})});
lastB();

/* ---------- adding a plan from a link ----------
   #add=270101s.Three-pink-finds~270109t.Film-day   Each part is the day, a letter (s: video ready to post, i: video idea, t: to-do) and a name.
   The part after # is never sent to a server. Nothing is added until the button is tapped, and the same line is never added twice. */
function incoming(){
  if(!location.hash.startsWith('#add='))return false;if(!ready)return true;
  let raw='';try{raw=decodeURIComponent(location.hash.slice(5))}catch{}
  history.replaceState(null,'','#channel');nav();
  const l=raw.split('~').slice(0,60).map(x=>{const m=/^(\d\d)(\d\d)(\d\d)([sit])\.(.{1,120})$/.exec(x);if(!m)return;const on='20'+m[1]+'-'+m[2]+'-'+m[3],t=m[5].replace(/-/g,' ').trim();if(!t||iso(dt(on))!==on)return;
    return {id:'add'+m[1]+m[2]+m[3]+m[4]+m[5].toLowerCase().replace(/[^a-z0-9]/g,''),d:{kind:m[4]==='t'?'todo':'video',t,on,...(m[4]==='t'?{}:{st:m[4]==='s'?'Scheduled':'Idea'})}}}).filter(Boolean);
  const fresh=l.filter(x=>!items[x.id]);
  if(!fresh.length){toast(l.length?'Those are already in your planner.':'That link didn’t have a plan in it.');return true}
  if(dlg.open)dlg.close();
  sheet({kind:'_add',title:'Add these to your planner?',go:'Add them',fields:[],vals:{},html:`<p>Nothing you already have will change.</p>${rows(fresh.map(x=>`<li class="r"><p class="main" style="color:inherit"><span>${esc(x.d.t)}</span><small>${dot([say(x.d.on),x.d.kind==='todo'?'To-do':x.d.st==='Idea'?'Video to film':'Video to post'])}</small></p></li>`))}`,
   save(){const c=Date.now();fresh.forEach((x,n)=>put('items',x.id,{...x.d,c:c+n},{whole:true}));dlg.close();go('channel','videos');burst(null,12);toast(fresh.length+' added.','Undo',()=>fresh.forEach(x=>put('items',x.id,{},{del:true})))}});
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
