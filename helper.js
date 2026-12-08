const tipHtml=t=>{const L=String(t).split('\n').filter(Boolean);return L.length<2?'💡 '+esc(t):'💡 '+esc(L[0])+'<ul class="tipl">'+L.slice(1).map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>'};
/* Shared engine for the leveling guides: sidebar + stop detail (same layout as the
   Claude guides), ForeverGuide addon sync, "right now" list, and the potions calculator.
   Each page defines T, STOPS and CFG before loading this file. */

/* ---------- storage ---------- */
const SKEY='fg-sync-'+String(CFG.cls||'any').toLowerCase(), TKEY=CFG.ovKey+'-trained', PKEY='fg-prices-v1';
const load=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){};if(typeof queuePublish==='function')queuePublish(k)};
let ov=load(CFG.ovKey,{});
let later=load(CFG.ovKey+'-later',{}); // quests you're saving for later: key -> stop id   // your own taps: key -> true/false
let C=load(SKEY,null);       // last synced character for THIS guide's class
if(!C){const old=load('fg-sync-v1',null);if(old&&(!CFG.cls||old.cls===CFG.cls)){C=old;store(SKEY,C)}} // carry over the old shared sync
let trainedLv=load(TKEY,0);  // highest level you've trained at
let prices=load(PKEY,{});    // your AH prices for the potions tab

/* ---------- matching synced quests to route rows ---------- */
const norm=s=>String(s).toLowerCase().replace(/[’'`]/g,'').replace(/…|\.\.\./g,'').replace(/\(.*?\)/g,'').replace(/[^a-z0-9: ]+/g,' ').replace(/\s+/g,' ').trim();
// "WANTED posters", "... chain" etc. aren't real quest names, so they don't block auto-checking
const partsOf=nm=>({chain:nm.includes(' → '),list:nm.split(/ → | · /).map(norm).filter(p=>p&&!/posters|chain$|quests$/.test(p))});
const HUBS=['Lakeshire','Darkshire','Menethil','Thelsamar','Stormwind','Ironforge','Astranaar','Auberdine','Booty Bay','Southshore','Nijel','Theramore','Gadgetzan','Feathermoon','Aerie Peak','Thorium Point','Morgan','Chillwind','Marshal','Everlook','Light\'s Hope','Talonbranch','Nethergarde'];
const nums=s=>(String(s).match(/\d+(\.\d+)?/g)||[]).map(Number);
let IX={log:new Map(),done:new Set()};
function buildIndex(){
 IX={log:new Map(),done:new Set()};
 if(!C)return;
 (C.log||[]).forEach(q=>IX.log.set(norm(q.t),q));
 (C.done||[]).forEach(d=>IX.done.add(norm(d[1])));
}
const ROUTE=new Set();STOPS.forEach(s=>s.q.forEach(x=>partsOf(x[1]).list.forEach(p=>ROUTE.add(p))));

function auto(s,i){
 const [t,nm,wh]=s.q[i];const r={done:false,badge:'',partial:''};
 if(!C)return r;
 if(t==='hearth'){const hub=HUBS.find(h=>(nm+' '+wh).includes(h));if(hub&&String(C.hs).toLowerCase().includes(hub.toLowerCase()))r.done=true;return r}
 if(t==='train'){const n=nums(nm);if(n.length){if(trainedLv>=Math.max(...n))r.done=true;else if(C.lv>=Math.min(...n))r.badge='lv'}return r}
 if(t==='book'||t==='bag')return r;
 const {chain,list}=partsOf(nm);
 if(!list.length)return r;
 const isDone=p=>IX.done.has(p),inLog=p=>IX.log.has(p),ready=p=>IX.log.get(p)?.c===1;
 if(t==='hold')r.done=list.every(p=>isDone(p)||inLog(p));
 else if(t==='turn'&&chain)r.done=list.slice(0,-1).every(isDone);
 else r.done=list.every(isDone);
 if(!r.done){if(list.some(ready))r.badge='ready';else if(list.some(inLog))r.badge='log';
  const n=list.filter(isDone).length;if(list.length>1&&n)r.partial=`${n}/${list.length} done`}
 return r;
}
const qid=(s,i)=>s.id+'-'+i;
const isDoneRow=(s,i)=>{const k=qid(s,i);return k in ov?ov[k]:auto(s,i).done};
const doneCount=s=>s.q.filter((x,i)=>isDoneRow(s,i)).length;
function openRows(s){return s.q.filter((x,i)=>x[0]!=='skip'&&!isDoneRow(s,i)&&!later[qid(s,i)]).length}
/* where you left off: the furthest stop you've really started (30%+ checked), not the first one with a straggler */
function hereIdx(){let far=-1;STOPS.forEach((s,i)=>{const r=s.q.filter(x=>x[0]!=='skip').length;const d=s.q.filter((x,j)=>x[0]!=='skip'&&isDoneRow(s,j)).length;if(r&&d/r>=.3)far=i});
 if(far<0){const i=STOPS.findIndex(s=>openRows(s)>0);return i<0?STOPS.length-1:i}
 if(openRows(STOPS[far])>0)return far;
 for(let i=far+1;i<STOPS.length;i++)if(openRows(STOPS[i])>0)return i;return STOPS.length-1}

/* ---------- helpers ---------- */
let cur=null;
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const money=m=>{m=Math.round(+m||0);const neg=m<0;m=Math.abs(m);const g=Math.floor(m/1e4),s=Math.floor(m/100)%100,c=m%100;return (neg?'-':'')+((g?g+'g ':'')+(g||s?s+'s ':'')+(c||(!g&&!s)?c+'c':'')).trim()};
const cap=s=>String(s||'').toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
function ago(t){if(!t)return'';const m=Math.max(0,Math.round((Date.now()/1000-t)/60));return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' hr ago':(n=>n+(n===1?' day ago':' days ago'))(Math.round(m/1440))}
const wearing=n=>C&&(C.gear||[]).some(g=>norm(g.n)===norm(n));
const STOPWORDS=new Set(['part','return','east','west','north','south','coast','between','dungeon','inside','road','city','your','first','mount','dual','spec','sleeping','training','heal','with']);

/* ---------- character card ---------- */
function charCard(){
 const el=$('charcard');if(!el)return;
 if(!C){el.innerHTML='<div class="char empty">Not synced yet. Type <b>/fg</b> in game and paste the code in the <b>🔌 Addon + sync</b> tab to see your live next steps.</div>';return}
 const pct=C.xpm?Math.min(100,C.xp/C.xpm*100):0,rpct=C.xpm?Math.min(100-pct,(C.rest||0)/C.xpm*100):0;
 const where=esc(C.zone)+(C.sub&&C.sub!==C.zone?' · '+esc(C.sub):'')+(C.x?` (${C.x}, ${C.y})`:'');
 const other=CFG.cls&&C.cls&&C.cls!==CFG.cls?`<div class="ago" style="color:var(--orange)">Synced character is a ${esc(cap(C.cls))}, this guide is for a ${esc(cap(CFG.cls))}${CFG.otherPage?`. <a href="${CFG.otherPage}" style="color:var(--frost)">Open the ${esc(cap(C.cls))} guide</a>`:''}</div>`:'';
 el.innerHTML=`<div class="char"><div class="cn">${esc(C.n)}</div><div class="cl">Lv ${C.lv} ${esc(cap(C.race))} ${esc(cap(C.cls))}${C.r?' · '+esc(C.r):''}</div>
  <div class="xpbar"><i class="xf" style="width:${pct}%"></i><i class="xr" style="left:${pct}%;width:${rpct}%"></i></div>
  <div class="cl">${Math.round(pct)}% to ${C.lv+1}${C.rest?` · ${Math.round(C.rest/(C.xpm||1)*100)}% rested`:' · no rested'}</div>
  <div class="row"><span>📍</span><span>${where}</span></div>
  <div class="row"><span>⌂</span><span>Hearth: ${esc(C.hs||'?')}</span></div>
  <div class="row"><span>💰</span><span>${money(C.money)}</span></div>
  ${C.bag>=0?`<div class="row"><span>🎒</span><span>${C.bag} bag slots free</span></div>`:''}
  <div class="row"><span>📜</span><span>${(C.log||[]).length} quests in log</span></div>
  <div class="ago">synced ${ago(C.t)}</div>${other}</div>`;
}

/* ---------- right now ---------- */
function rightNow(s){
 if(!C)return `<div class="now"><div class="now-h">▶ RIGHT NOW</div><div class="ni"><span>🔌</span><span>Sync your character to get a live to-do list here: type <span class="kbd">/fg</span> in game, copy the code, then hit <b>🔄 Sync</b> up top.</span></div></div>`;
 const first=[],next=[];
 const L=nums(s.lv),lo=Math.min(...L),hi=Math.max(...L);
 if(C.tp>0)first.push(['🌑',`Spend <b>${C.tp}</b> talent point${C.tp>1?'s':''}. Check the 🌑 Talents tab for the order.`]);
 if(C.lv>=10&&C.lv%2===0&&C.lv>trainedLv)first.push(['✦',`You're <b>Lv ${C.lv}</b>, so you have new ranks to train. ${CFG.trainer} <span class="w">Check off a TRAIN row after, so this goes away.</span>`]);
 (C.log||[]).filter(q=>q.c===1).forEach(q=>{let w='';STOPS.some(st=>st.q.some(x=>{if(partsOf(x[1]).list.includes(norm(q.t))){w=x[2];return true}}));first.push(['?',`Turn in <b>${esc(q.t)}</b>${w?` <span class="w">· ${esc(w)}</span>`:''}`])});
 const hub=HUBS.find(h=>s.hearth.includes(h));
 if(hub&&!String(C.hs).toLowerCase().includes(hub.toLowerCase()))first.push(['⌂',`Your hearth is set to <b>${esc(C.hs||'?')}</b>. This stop wants it at <b>${esc(hub)}</b>.`]);
 const words=(s.zone+' '+s.nm).toLowerCase().replace(/[^a-z' ]+/g,' ').split(' ').filter(w=>w.length>=5&&!STOPWORDS.has(w));
 const zNow=(C.zone+' '+C.sub).toLowerCase();
 if(C.zone&&words.length&&!words.some(z=>zNow.includes(z)))first.push(['🧭',`You're in <b>${esc(C.zone)}</b>. This stop is in <b>${esc(s.zone)}</b>. How to get there:${goBox(s,true)}`]);
 if(C.lv<lo-1)first.push(['⚠️',`You're Lv ${C.lv}, and this stop is ${esc(s.lv)}. Mobs will hit hard, so grind a bit or do the easy quests first.`]);
 if(C.lv>Math.ceil(hi)+1)first.push(['⏩',`You're Lv ${C.lv}, ahead of this stop (${esc(s.lv)}). Grab the gear/dungeon quests and skip the rest.`]);
 if(C.bag>=0&&C.bag<=2)first.push(['🎒',`Only <b>${C.bag}</b> bag slots left. Vendor your grays next time you're in town.`]);
 if((C.log||[]).length>=18)first.push(['📜',`Quest log is <b>${C.log.length}/20</b>. Drop something from the "not on this route" list below.`]);
 if(!C.rest)first.push(['💤',`No rested XP. ${esc(s.rest)}`]);
 const st=STOPS.indexOf(s);
 for(let k=st;k<STOPS.length&&next.length<4;k++){const S=STOPS[k];S.q.forEach((x,i)=>{if(next.length<4&&x[0]!=='skip'&&!isDoneRow(S,i)){const tg=T[x[0]]||T.do;const a=auto(S,i);
  next.push([`<span class="${tg[2]}">${tg[0]}</span>`,`<b>${esc(x[1])}</b>${a.badge==='ready'?'<span class="st st-ready">READY</span>':a.badge==='log'?'<span class="st st-log">IN LOG</span>':''} <span class="w">· ${esc(x[2])}${k!==st?` (stop ${k+1})`:''}</span>`])}})}
 const off=(C.log||[]).filter(q=>!ROUTE.has(norm(q.t)));
 const li=a=>a.map(([i,h])=>`<div class="ni"><span>${i}</span><span>${h}</span></div>`).join('');
 return `<div class="now"><div class="now-h">▶ RIGHT NOW <small>from your sync ${ago(C.t)}</small></div>
  ${first.length?`<div class="nsub">DO THESE FIRST</div>${li(first)}`:''}
  ${next.length?`<div class="nsub">NEXT UP</div>${li(next)}`:'<div class="ni"><span>🎉</span><span>Route done!</span></div>'}
  ${off.length?`<div class="nsub">IN YOUR LOG BUT NOT ON THIS ROUTE</div><div class="ni"><span>×</span><span>${off.map(q=>esc(q.t)+(q.c?' <span class="st st-ready">READY</span>':'')).join(' · ')} <span class="w">· finish them if they're on the way, or abandon them to free up log space.</span></span></div>`:''}
 </div>`;
}

/* ---------- getting there ---------- */
const GOICON={tp:'🌀',hs:'⌂',fly:'🪶',boat:'⛵',ride:'🐎',walk:'🚶',fp:'📍'};
function goBox(s,compact){
 if(!s.go||!s.go.length)return '';
 const li=s.go.map(([k,t])=>`<li><span class="gi">${GOICON[k]||'→'}</span><span>${esc(t)}</span></li>`).join('');
 return compact?`<ol class="go go-c">${li}</ol>`:`<div class="gobox"><div class="go-h">🧭 GETTING HERE</div><ol class="go">${li}</ol></div>`;
}

/* ---------- sidebar + detail ---------- */
function sidebar(){
 const h=hereIdx();
 const row=(s,i,cls)=>{const left=i<h?openRows(s):0;return `<button class="srow ${cls} ${s.id===cur?'on':''}" data-s="${s.id}"><span class="nm"><span>${i<h?(left?'◐':'✓'):s.ic}</span>${esc(s.nm)}${left?`<span class="dn" title="${left} not checked off yet">+${left}</span>`:''}${(()=>{const n=s.q.filter(x=>x[4]).length+s.gear.filter(g=>g[3]).length;return n?`<span class="dn">❄${n}</span>`:''})()}</span><span class="lv">${s.lv}</span></button>`};
 let out=`<div class="grp">▾ DONE</div><button class="srow done" disabled><span class="nm"><span>✓</span>${esc(CFG.doneStub[0])}</span><span class="lv">${CFG.doneStub[1]}</span></button>`;
 STOPS.slice(0,h).forEach((s,i)=>out+=row(s,i,'done'));
 {const L=[];for(const k in later){const s=STOPS.find(x=>x.id===later[k]);if(!s)continue;const i=s.q.findIndex((x,ii)=>qid(s,ii)===k);if(i<0||isDoneRow(s,i))continue;L.push([s,s.q[i][1]])}
  if(L.length){out+='<div class="grp">▾ SAVED FOR LATER</div>';L.forEach(([s,n])=>out+=`<button class="srow later ${s.id===cur?'on':''}" data-s="${s.id}"><span class="nm"><span>⏭</span>${esc(n.length>34?n.slice(0,33)+'…':n)}</span><span class="lv">${s.lv}</span></button>`)}}
 out+='<div class="grp">▾ YOU\'RE HERE</div>'+row(STOPS[h],h,'');
 if(h<STOPS.length-1){out+='<div class="grp">▾ COMING UP</div>';let br='';STOPS.slice(h+1).forEach((s,j)=>{if(CFG.decades){const lv=parseInt(s.lv);const b=lv<30?'20s':lv<40?'30s':lv<50?'40s':'50s';if(b!==br){br=b;out+=`<div class="sub2">${b}</div>`}}out+=row(s,h+1+j,'')})}
 if(CFG.nextStub)out+=`<div class="grp">▾ NEXT PART</div><button class="srow done" disabled><span class="nm"><span>🔒</span>${esc(CFG.nextStub[0])}</span><span class="lv">${CFG.nextStub[1]}</span></button>`;
 $('sidebar').innerHTML=out;
 document.querySelectorAll('.srow[data-s]').forEach(b=>b.onclick=()=>{cur=b.dataset.s;render();setTimeout(()=>{const any=document.querySelector('#detail .q[data-q].chk');if(any)jumpToOpen();else if(innerWidth<860)$('detail').scrollIntoView({behavior:'smooth'})},50)});
}
let Q='';
const VERDICT={do:['TAKE IT','v-take'],dng:['TAKE IT · DUNGEON','v-take'],turn:['TURN IN','v-take'],hold:['GRAB + HOLD','v-hold'],train:['DO IT','v-take'],hearth:['DO IT','v-take'],book:['GRAB IT','v-take'],bag:['DO IT','v-take'],skip:['SKIP','v-skip'],mage:['TELL YOUR MAGE FRIEND','v-take']};
function searchView(){
 const q=norm(Q);const hits=[];
 STOPS.forEach((s,si)=>{s.q.forEach((x,i)=>{if(norm(x[1]).includes(q)||norm(x[2]).includes(q))hits.push({s,si,i,x})});
  s.gear.forEach(g=>g[2].forEach(it=>{if(norm(it[1]).includes(q))hits.push({s,si,gear:g,it})}))});
 const inLog=C&&(C.log||[]).filter(l=>norm(l.t).includes(q));
 let h=`<div class="sec">SEARCH: “${esc(Q)}” <small>${hits.length} on your route · tap one to open its stop</small></div>`;
 hits.forEach(r=>{
  if(r.gear){h+=`<div class="sres" data-s="${r.s.id}"><div><div class="n">${esc(r.it[1])}</div><div class="s">Reward from ${esc(r.gear[0])} · stop ${r.si+1}: ${esc(r.s.nm)} (Lv ${esc(r.s.lv)})</div><div class="tip">${r.it[4]?'★ The guide says take this one.':'Not the pick: the guide takes another reward from this quest.'} ${esc(r.it[3])}</div></div><span class="verdict ${r.it[4]?'v-take':'v-skip'}">${r.it[4]?'★ PICK':'NOT THE PICK'}</span></div>`;return}
  const [t,nm,wh,tip]=r.x;const done=isDoneRow(r.s,r.i);const a=auto(r.s,r.i);
  const v=done?['ALREADY DONE','v-done']:(VERDICT[t]||VERDICT.do);
  const extra=!done&&a.badge==='ready'?' <span class="st st-ready">READY TO TURN IN</span>':!done&&a.badge==='log'?' <span class="st st-log">IN YOUR LOG</span>':'';
  h+=`<div class="sres" data-s="${r.s.id}"><div><div class="n">${esc(nm)}${extra}</div><div class="s">${esc(wh)} · stop ${r.si+1}: ${esc(r.s.nm)} (Lv ${esc(r.s.lv)})</div>${tip?`<div class="tip">${tipHtml(tip)}</div>`:''}</div><span class="verdict ${v[1]}">${v[0]}</span></div>`});
 if(!hits.length)h+=`<div class="nores"><b>Not on your route.</b> You don't need it. Skip it, unless it's right on your way and quick.${inLog&&inLog.length?`<br><br>It's in your quest log though (${inLog.map(l=>esc(l.t)).join(', ')}). Finish it if it's easy, or abandon it to free up space.`:''}</div>`;
 return h;
}

/* prerequisite not done yet (anywhere in the guide, or per your synced quest log) */
let GN=null;
function guideNames(){if(GN)return GN;GN=new Map();(typeof STOPS!=='undefined'?STOPS:[]).forEach(s=>s.q.forEach((y,j)=>{if(y[0]==='turn')return;const b=norm(String(y[1]).replace(/^Hand in: /,'').replace(/,? part \d+/i,''));if(!GN.has(b))GN.set(b,[]);GN.get(b).push([s,j])}));return GN}
function preMissing(nm,s0,i0){const me=norm(String(nm).replace(/^Hand in: /,'').replace(/,? part \d+/i,''));const pb=PRE[me]||[];const G=guideNames();
 for(const p of pb){if(p===me)continue;const rows=G.get(p);if(!rows)continue;if(s0&&rows.some(([s,j])=>s===s0&&j<i0))continue;if(C&&IX.done.has(p))continue;if(rows.some(([s,j])=>isDoneRow(s,j)))continue;return rows[0][0].q[rows[0][1]][1]}return null}

// ---- quest level colour + XP (Wowhead Forever data, classic colour/XP rules) ----
var QX={};
fetch('data/qxp.json?v=2').then(r=>r.json()).then(j=>{QX=j;try{render()}catch(e){}}).catch(()=>{});
const grayLv=L=>L<=5?0:L<=39?L-Math.floor(L/10)-5:L-Math.floor(L/5)-1;
const qColor=(q,L)=>{const d=q-L;return d>=5?'red':d>=3?'orange':d>=-2?'yellow':q>grayLv(L)?'green':'gray'};
const qXpAt=(xp,q,L)=>{const d=L-q;const f=d<=5?1:d===6?.8:d===7?.6:d===8?.4:d===9?.2:.1;return Math.round(xp*f/5)*5};
const grayAt=q=>{for(let L=q;L<=60;L++)if(grayLv(L)>=q)return L;return 0};
const grayTxt=q=>{const g=grayAt(q);return g?`gray at ${g}`:'never gray before 60'};
function qxChip(nm){
 const key=String(nm).replace(/^Hand in: /,'');const d=QX[key];if(!d)return '';
 const [q,req,xp]=d;const L=C&&C.lv?C.lv:0;const col=L?qColor(q,L):'none';
 const fmt=n=>n.toLocaleString('en-US');let x=xp?`${fmt(xp)} xp`:'';let note='';
 if(L&&xp){const now=qXpAt(xp,q,L);if(now<xp)x=`<s>${fmt(xp)}</s> ${fmt(now)} xp`}
 if(L){if(col==='red'||col==='orange'||col==='yellow')note=` · green at ${q+3}, ${grayTxt(q)}`;else if(col==='green')note=` · ${grayTxt(q)}`;else if(col==='gray')note=' · gray for you'}
 const title=`Quest level ${q}${req?` (needs ${req})`:''}. Colour is for your Lv ${L||'?'}: XP drops once you're 6+ levels above the quest. XP from Wowhead.`;
 return `<span class="qx qx-${col}" title="${esc(title)}"><i></i>Lv ${q}${x?' · '+x:''}${note}</span>`;
}
function rowHtml(s,i){const x=s.q[i];const[t,nm,wh,tip,df]=x;const tg=T[t]||T.do;const k=qid(s,i);const a=auto(s,i);const c=isDoneRow(s,i);let h='';
  const badge=c?(a.done&&!(k in ov)?'<span class="st st-sync">✓ SYNCED</span>':''):a.badge==='ready'?'<span class="st st-ready">READY TO TURN IN</span>':a.badge==='log'?'<span class="st st-log">IN LOG</span>':a.badge==='lv'?'<span class="st st-lv">LEVEL READY</span>':'';
  const part=!c&&a.partial?`<span class="st st-part">${a.partial}</span>`:'';
  const pb=PRE[norm(String(nm).replace(/,? part \d+/i,''))]||[];const lock=!c&&t!=='turn'?s.q.findIndex((y,j)=>j<i&&pb.includes(norm(String(y[1]).replace(/,? part \d+/i,'')))&&!isDoneRow(s,j)):-1;
  const pm=!c&&t!=='turn'&&lock<0?preMissing(nm,s,i):null;const lockH=lock>=0?`<span class="st st-lock">🔒 after ${esc(s.q[lock][1])}</span>`:pm?`<span class="st st-lock" title="The quest giver won't offer this until that one is turned in">🔒 needs ${esc(pm)} first</span>`:'';
  const lt=!c&&later[k];const lbtn=c?'':`<button class="lbtn${lt?' on':''}" data-lk="${k}" data-ls="${s.id}" title="${lt?'Put it back in the route':'Skip it for now. It stays on your Saved for later list and stops holding up your progress'}">${lt?'↩ back in':'⏭ later'}</button>`;
  h+=`<div class="q ${t==='bag'?'bag':''} ${t==='mage'?'mageq':''} ${df?'diff':''} ${c?'chk':''}" data-q="${k}" data-s="${s.id}" data-i="${i}"><span class="box">${c?'✓':''}</span><span class="bang ${tg[2]}">${tg[0]}</span><div><div class="n">${esc(nm)}${df?'<span class="mg">❄ MAGE</span>':''}${t==='train'||t==='bag'?'':qxChip(nm)}${badge}${part}${lockH}${lt?'<span class="st st-later">SAVED FOR LATER</span>':''}${lbtn}</div><div class="s">${esc(wh)}</div>${npcLine(s,i)}${tip?`<div class="tip">${tipHtml(tip)}</div>${bisChips(tip)}`:''}</div><span class="tag ${tg[2]}">${tg[1]}</span></div>`;
 return h}


/* ---------- quest givers + coordinates (questnpc.js, from QuestieDB) ---------- */
const QDB=(typeof QNPC!=='undefined')?QNPC:{};
const midLv=s=>{const n=nums(s.lv);return n.length?(Math.min(...n)+Math.max(...n))/2:0};
function qrec(name,lv,mode,ctx){const k=norm(String(name).replace(/,? part \d+/i,''));const r=QDB[k];if(!r)return null;
 if(ctx&&r.length>1&&mode!=='end'||ctx&&r.length>1&&!/ → /.test(name)){ // pick the step whose giver is the row's NPC and whose hand-in matches the tip
  const W=String(ctx.where||''),T=String(ctx.tip||'');const hm=T.match(/Hand in: ([^,(]+)/);const hi=hm?hm[1].trim():'';
  let bs=0;const sc=r.map(x=>{let v=0;if(x[0]&&W.includes(x[0][0]))v+=2;if(x[1]&&hi&&hi.startsWith(x[1][0]))v+=3;else if(x[1]&&T.includes(x[1][0]))v+=1;bs=Math.max(bs,v);return v});
  const top=r.filter((x,j)=>sc[j]===bs);if(bs>=2&&top.length===1)return top[0];
  const pm0=String(name).match(/,? part (\d+)/i);if(bs>=2&&pm0){const ord=r.map((x,j)=>[x,j]).sort((a,b)=>(a[0][2]||0)-(b[0][2]||0)||a[1]-b[1]).map(x=>x[0]);const c=ord[+pm0[1]-1];if(c&&top.includes(c))return c}
  if(bs>=2&&!pm0)return top[0]}
 const pm=String(name).match(/,? part (\d+)/i);if(pm){const n=+pm[1];const ord=r.map((x,i)=>[x,i]).sort((a,b)=>(a[0][2]||0)-(b[0][2]||0)||a[1]-b[1]).map(x=>x[0]);if(ord.length>=n&&ord.length>1)return ord[n-1]} // "part N" = Nth step of the chain
 // a chain shares one name: "start" = where the chain begins (earliest step), "end" = its last hand-in
 const near=r.filter(x=>Math.abs((x[2]||0)-lv)<=12);const pool=near.length?near:r;
 if(mode==='start'){const c=pool.filter(x=>x[0]).sort((a,b)=>(a[2]||0)-(b[2]||0));if(c.length)return c[0]}
 if(mode==='end'){const self=x=>x[0]&&x[1]&&x[0][0]===x[1][0]?1:0;const c=pool.filter(x=>x[1]).sort((a,b)=>(b[2]||0)-(a[2]||0)||self(a)-self(b));if(c.length)return c[0]}
 return r.slice().sort((a,b)=>Math.abs((a[2]||0)-lv)-Math.abs((b[2]||0)-lv))[0]}
const zshort=z=>String(z||'').replace(/ (Forest|Mountains|Highlands|Vale|City|Marsh|Crater|Mountain)$/,'');
function npcTxt(n,withZone=true){if(!n)return '';const c=n[2]!=null&&n[2]>=0?` <span class="xy">${withZone&&n[1]?esc(zshort(n[1]))+' ':''}${(+n[2]).toFixed(1)}, ${(+n[3]).toFixed(1)}</span>`:'';return `<b>${esc(n[0])}</b>${c}`}
const sameNpc=(a,b)=>a&&b&&a[0]===b[0];
// when do you hand it in? a later TURN IN row wins; same zone = right away; otherwise next time you're there
function turnWhen(s,i,parts,st,en){
 if(!en)return '';const k0=norm(parts[parts.length-1].replace(/,? part \d+/i,'')),k1=norm(parts[0].replace(/,? part \d+/i,''));
 const si=STOPS.indexOf(s);
 for(let a=si;a<STOPS.length;a++){const S=STOPS[a];for(let b=(a===si?i+1:0);b<S.q.length;b++){const q=S.q[b];if(q[0]!=='turn')continue;
  const kn=norm(q[1].replace(/,? part \d+/i,''));if(kn&&(kn===k0||kn===k1||kn.startsWith(k0)||k0.startsWith(kn))&&(!en[0]||String(q[2]).includes(en[0])))
   return a===si?' <span class="tw later">· later this stop, keep going</span>':` <span class="tw later">· later, at "${esc(S.nm)}". Don't fly back for it</span>`}}
 const ez=en[1]||'',sz=st&&st[1]||'';const zk0=zshort(ez).replace(/^The /,'').split(' ')[0];const inStop=ez&&(ez===sz||(zk0.length>3&&((s.zone||'').includes(zk0)||(s.nm||'').includes(zk0))));
 if(inStop)return ' <span class="tw now">· turn in when done</span>';
 const zs=zshort(ez),zk=zs.replace(/^The /,'').split(' ')[0];for(let a=si+1;a<STOPS.length;a++){const S=STOPS[a];if(zk&&zk.length>3&&((S.zone||'').includes(zk)||(S.nm||'').includes(zk)))return ` <span class="tw later">· hand in at "${esc(S.nm)}". Don't fly there just for this</span>`}
 return zs?` <span class="tw far">· next time you're in ${esc(zs)}</span>`:''}
// giver / turn-in / when, for the town view
function rowNpcs(s,i){const [t,nm]=s.q[i];if(['hearth','train','book','bag','skip'].includes(t)||nm.includes(' · '))return null;
 const lv=midLv(s);const parts=nm.split(/ → /).map(x=>x.trim()).filter(Boolean);
 const ctx=parts.length===1?{where:s.q[i][2],tip:s.q[i][3]}:null;const recs=parts.map(p=>[p,qrec(p,lv,t==='turn'?'end':'start',ctx),qrec(p,lv,'end',ctx)]).filter(x=>x[1]);if(!recs.length)return null;
 const st=recs[0][1][0],en=(recs[recs.length-1][2]||recs[recs.length-1][1])[1];
 const w=t==='turn'?'':turnWhen(s,i,parts,st,en);const cat=/tw now/.test(w)?'now':/tw later/.test(w)?'later':/tw far/.test(w)?'far':'';
 return {st,en,w,cat}}
// one line under a quest row: who starts it, who you turn it in to
function npcLine(s,i){
 const [t,nm]=s.q[i];if(['hearth','train','book','bag','skip'].includes(t))return '';
 const lv=midLv(s);const chain=nm.includes(' → ');const parts=nm.split(/ → | · /).map(x=>x.trim()).filter(Boolean);
 const ctx=parts.length===1?{where:s.q[i][2],tip:s.q[i][3]}:null;const recs=parts.map(p=>[p,qrec(p,lv,t==='turn'?'end':'start',ctx),qrec(p,lv,'end',ctx)]).filter(x=>x[1]);if(!recs.length)return '';
 let h='';
 if(chain||recs.length===1){const st=recs[0][1][0],en=(recs[recs.length-1][2]||recs[recs.length-1][1])[1];
  if(t==='turn'){h=en?`↩ Turn in: ${npcTxt(en)}`:''}
  else{const w=turnWhen(s,i,parts,st,en);
   if(sameNpc(st,en))h=`📍 From + turn in: ${npcTxt(st)}${w}`;
   else h=[st?`📍 From: ${npcTxt(st)}`:'',en?`↩ Turn in: ${npcTxt(en)}${w}`:''].filter(Boolean).join(' · ');}
 }else{
  h=recs.map(([p,r])=>{const n=t==='turn'?r[1]:r[0];return n?`${esc(p)}: ${npcTxt(n)}`:''}).filter(Boolean).join(' · ');
  h=(t==='turn'?'↩ ':'📍 ')+h;
 }
 return h?`<div class="npcl">${h}</div>`:'';
}
// a grab / turn-in line: swap in the real NPC; keep lowercase notes like "(skip if…)"
function lineNpc(s,kind,text){
 const m=String(text).match(/^(.*?)(?: \((.*)\))?$/);const name=m[1],paren=m[2]||'';const note=paren&&/^[a-z]/.test(paren)?paren:'';
 const r=(kind==='grab'||kind==='turn')?qrec(name,midLv(s),kind==='turn'?'end':'start'):null;const n=r?(kind==='turn'?r[1]:r[0]):null;
 const who=n?npcTxt(n):(paren&&!note?esc(paren):'');
 return {name,html:(who?`<span class="npc">${kind==='turn'?'↩ ':'📍 '}${who}</span>`:'')+(note?`<span class="npc">· ${esc(note)}</span>`:'')};
}

// grouped view (plan.js): town → grab → do → turn in → hold
const PICON={town:'🏠',grab:'📥',do:'⚔️',turn:'↩',hold:'🎒',dng:'◆',skip:'×',mage:'✦'};
const lineKey=(s,si,i)=>`${s.id}-L${si}-${i}`;
function lineAuto(kind,text){if(!C)return false;const n=norm(String(text).split(' (')[0]);if(!n)return false;
 if(kind==='grab')return IX.log.has(n)||IX.done.has(n);if(kind==='turn')return IX.done.has(n);return false}
const lineDone=(s,si,i,kind,text)=>{const k=lineKey(s,si,i);return k in ov?ov[k]:lineAuto(kind,text)};
let VIEW=load('fg-view','town');
function townSec(s,p){
 const base=n=>norm(String(n).replace(/,? part \d+/i,''));const R={};const rows=[];const notes=[];const rnd={};
 p.items.forEach(it=>{if(it.row===undefined){notes.push(it);return}const i=it.row,x=s.q[i];const b=base(x[1]);let r=(R[b]||0)+1;(PRE[b]||[]).forEach(pb=>{if(R[pb])r=Math.max(r,R[pb]+1)});R[b]=r;rnd[i]=x[0]==='turn'?0:r;rows.push(i)});
 const maxR=Math.max(1,...rows.map(i=>rnd[i]));let h='';
 notes.forEach((it,n)=>{const c=lineDone(s,p.si,it.ii,p.k,it.text);const k=lineKey(s,p.si,it.ii);const ln=lineNpc(s,p.k,it.text);
  h+=`<div class="q pl ${c?'chk':''}" data-l="${k}" data-kind="${p.k}" data-t="${esc(it.text)}"><span class="box">${c?'✓':''}</span><span class="pnum">🧭</span><div><div class="n">${esc(ln.name)}${ln.html}</div></div><span></span></div>`});
 const li=(i,who,extra='')=>{const x=s.q[i];const c=isDoneRow(s,i);return `<li class="${c?'done':''}"><span class="tb">${c?'✓':'○'}</span><b>${esc(x[1])}</b>${qxChip(x[1])}${who?' · '+npcTxt(who):''}${extra}</li>`};
 const turns=rows.filter(i=>rnd[i]===0);
 if(turns.length){h+=`<div class="tphase"><div class="tph">↩ Turn in first <small>stuff you've been carrying</small></div>`;turns.forEach(i=>h+=rowHtml(s,i));h+='</div>'}
 for(let r=1;r<=maxR;r++){const rr=rows.filter(i=>rnd[i]===r);if(!rr.length)continue;
  const info={};rr.forEach(i=>info[i]=rowNpcs(s,i));
  const quests=rr.filter(i=>['do','dng','mage','hold'].includes(s.q[i][0]));const other=rr.filter(i=>!quests.includes(i));
  const pick=quests.filter(i=>info[i]&&info[i].st);const doing=quests.filter(i=>s.q[i][0]!=='hold');const hold=quests.filter(i=>s.q[i][0]==='hold');
  const here=i=>info[i]&&info[i].en&&info[i].st&&info[i].en[1]===info[i].st[1];const tin=doing.filter(i=>here(i)),keep=doing.filter(i=>info[i]&&info[i].en&&!here(i));
  if(maxR>1)h+=`<div class="tround">${r===1?'Round 1':'Round '+r+' <small>the follow-ups you get from those turn-ins</small>'}</div>`;
  if(pick.length)h+=`<div class="tphase"><div class="tph">📜 ${r===1?'Pick up':'Pick up the new ones'}</div><ul class="tl">${pick.map(i=>{const pm=isDoneRow(s,i)?null:preMissing(s.q[i][1],s,i);return li(i,info[i].st,(s.q[i][0]==='hold'?' <span class="tw later">· hold it</span>':'')+(pm?` <span class="st st-lock">🔒 needs ${esc(pm)} first</span>`:''))}).join('')}</ul></div>`;
  if(doing.length||other.length){h+=`<div class="tphase"><div class="tph">⚔️ Go do</div>`;doing.concat(other).forEach(i=>h+=rowHtml(s,i));h+='</div>'}
  if(hold.length){h+=`<div class="tphase"><div class="tph">🎒 Grab and hold <small>do these later</small></div>`;hold.forEach(i=>h+=rowHtml(s,i));h+='</div>'}
  if(tin.length)h+=`<div class="tphase"><div class="tph">↩ Turn in</div><ul class="tl">${tin.map(i=>li(i,info[i].en)).join('')}</ul></div>`;
  if(keep.length)h+=`<div class="tphase"><div class="tph">🎒 Keep in your bags <small>turned in somewhere else</small></div><ul class="tl">${keep.map(i=>li(i,info[i].en,info[i].cat==='now'?' <span class="tw later">· later this stop</span>':info[i].w)).join('')}</ul></div>`}
 return h}
function questsHtml(s){
 const plan=(typeof PLAN!=='undefined')&&PLAN[s.id];
 if(!plan){let h=`<div class="sec">QUESTS <small>in order · tap to check off</small></div>`;s.q.forEach((x,i)=>h+=rowHtml(s,i));return h}
 const used=new Set();
 const find=ref=>{for(const alt of ref.slice(1).split('|')){const i=s.q.findIndex((x,ix)=>!used.has(ix)&&x[1].startsWith(alt.trim()));if(i>=0){used.add(i);return i}}return -1};
 const secs=plan.map((p,si)=>{const items=p.i.map((it,ii)=>it.startsWith('@')?{row:find(it)}:{text:it,ii}).filter(x=>x.row===undefined||x.row>=0);return {...p,si,items}});
 const left=s.q.map((x,i)=>i).filter(i=>!used.has(i));
 if(left.length)secs.push({k:'do',h:'Also on this stop',si:99,items:left.map(i=>({row:i}))});
 let h=`<div class="sec">THE PLAN <small>top to bottom · tap to check off</small><span class="vtog"><button data-v="town" class="${VIEW==='town'?'on':''}">🏘️ By town</button><button data-v="steps" class="${VIEW!=='town'?'on':''}">🔢 Step by step</button></span></div>`+`<div class="tlegend"><b>DO NOW</b> = pick it up, do it, and hand it in when the line says. <span class="tw now">turn in when done</span> = the turn-in is in this area. <span class="tw later">later</span> = keep carrying it, the guide has a TURN IN step for it further down. <span class="tw far">next time you're in…</span> = no need to fly there, just hand it in when your route takes you there. <b>HOLD</b> = grab it now, do it later. <b>TURN IN</b> = hand in something you've been carrying.</div>`;
 secs.forEach(p=>{if(!p.items.length)return;
  const done=p.items.filter(it=>it.row!==undefined?isDoneRow(s,it.row):lineDone(s,p.si,it.ii,p.k,it.text)).length;
  h+=`<div class="psec psec-${p.k}"><div class="psec-h"><span>${PICON[p.k]||'•'} ${esc(p.h)}</span><small>${done}/${p.items.length}</small></div>`;
  if(VIEW==='town'){h+=townSec(s,p)+'</div>';return}
  p.items.forEach((it,n)=>{
   if(it.row!==undefined){h+=rowHtml(s,it.row);return}
   const c=lineDone(s,p.si,it.ii,p.k,it.text);const k=lineKey(s,p.si,it.ii);const syn=c&&!(k in ov);
   const ln=lineNpc(s,p.k,it.text);
   h+=`<div class="q pl ${c?'chk':''}" data-l="${k}" data-kind="${p.k}" data-t="${esc(it.text)}"><span class="box">${c?'✓':''}</span><span class="pnum">${n+1}.</span><div><div class="n">${esc(ln.name)}${ln.html}${syn?'<span class="st st-sync">✓ SYNCED</span>':''}</div></div><span></span></div>`});
  h+='</div>'});
 return h;
}
function detail(){
 if(Q.trim()){const d=$('detail');d.innerHTML=searchView();d.querySelectorAll('.sres').forEach(r=>r.onclick=()=>{cur=r.dataset.s;Q='';$('qsearch').value='';render()});return}
 const s=STOPS.find(x=>x.id===cur);const n=STOPS.indexOf(s)+1;
 const bk=s.q.filter(x=>x[0]==='book'&&!x[1].includes('Turn in')).length,bag=s.q.filter(x=>x[0]==='bag').length,dng=s.q.filter(x=>x[0]==='dng').length,gearN=s.gear.length;
 let h=`<div class="head"><div><h2>${n}. ${esc(s.nm)}</h2><div class="zone">${esc(s.zone)} · <b>Level ${s.lv}</b></div></div>
  <div class="stats"><span>❗ <b>${doneCount(s)}/${s.q.length}</b> Quests</span>${gearN?`<span>🎁 <b>${gearN}</b> Gear</span>`:''}${dng?`<span>◆ <b>${dng}</b> Dungeon</span>`:''}${bag?`<span>🛏 <b>${bag}</b> Bag</span>`:''}${bk?`<span>📚 <b>${bk}</b> Book</span>`:''}</div></div>
  <div class="hearth"><span class="chip">⌂ Hearth: <b>${esc(s.hearth)}</b></span><span class="chip ${s.rdiff?'diff':''}">💤 ${esc(s.rest)}</span>${s.hdiff?`<span class="chip diff">❄ ${esc(s.hdiff)}</span>`:''}</div>`;
 h+=goBox(s);
 if(n-1===hereIdx())h+=rightNow(s);
 
 h+=questsHtml(s);
 if(s.gear.length){h+=`<div class="sec">GEAR FROM THIS STOP <small>★ = take this one</small></div><div class="cards">`;
  s.gear.forEach((g,i)=>{h+=`<div class="card ${g[3]?'diff':''}"><h3><span class="num">${i+1}</span>${esc(g[0])}${g[3]?'<span class="mg">❄ MAGE</span>':''}<span class="lvq">Lv ${g[1]}</span></h3>`;
   g[2].forEach(it=>{const w=wearing(it[1]);const v=w?null:verdict(it[1]);const gi=gearInfo(it[1]);h+=`<div class="it${gi?' hasTT':''}" title="${v?esc(v.why):''}"><div class="icon">${iconImg(it[1],it[0])}</div><div><div class="nm ${it[2]}">${esc(it[1])}${gi?' <span class="ttgl">stats ▾</span>':''}</div><div class="ty">${esc(it[3])}</div>${v?`<div class="vwhy">${esc(v.why)}</div>`:''}</div><span class="pick ${w?'wear':''}">${w?'✓ WEARING':it[4]?'★ PICK':''}${v?`<span class="vtag ${v.c}">${v.t}</span>`:''}</span>${gi?ttHtml(it[1]):''}</div>`});
   h+='</div>'});h+='</div><div class="cnote">Pictures + stats are from the Classic Era item database, and Forever can differ a bit, so hover the reward before picking. Tap an item to see its stats. ▲/▼ compares it to what you had on at your last sync, using healer weights (+healing > mp5 > Intellect > Spirit > Stamina).</div>'}
 if(s.note)h+=`<div class="box2"><b>Heads up:</b> ${esc(s.note)}</div>`;
 const d=$('detail');d.innerHTML=h;bindMap(s);
 d.querySelectorAll('.it.hasTT').forEach(r=>r.onclick=e=>{if(r.classList.contains('bisit'))e.stopPropagation();if(e.target.closest('a'))return;r.classList.toggle('open')});
 d.querySelectorAll('.q.pl').forEach(r=>r.onclick=()=>{const k=r.dataset.l;const cur2=k in ov?ov[k]:lineAuto(r.dataset.kind,r.dataset.t);const now=!cur2;
  if(now===lineAuto(r.dataset.kind,r.dataset.t))delete ov[k];else ov[k]=now;store(CFG.ovKey,ov);render()});
 d.querySelectorAll('.vtog button').forEach(b=>b.onclick=()=>{VIEW=b.dataset.v;store('fg-view',VIEW);render()});
 d.querySelectorAll('.lbtn').forEach(b=>b.onclick=e=>{e.stopPropagation();const k=b.dataset.lk;if(later[k])delete later[k];else later[k]=b.dataset.ls;store(CFG.ovKey+'-later',later);render()});
 d.querySelectorAll('.q[data-q]').forEach(r=>r.onclick=()=>{const S=STOPS.find(x=>x.id===r.dataset.s),i=+r.dataset.i,k=r.dataset.q;
  const now=!isDoneRow(S,i);
  if(now===auto(S,i).done)delete ov[k];else ov[k]=now;
  if(now&&S.q[i][0]==='train'){const n=nums(S.q[i][1]);const lv=C?C.lv:(n.length?Math.max(...n):0);if(lv>trainedLv){trainedLv=lv;store(TKEY,trainedLv)}}
  store(CFG.ovKey,ov);render()});
}

/* ---------- potions tab ---------- */
// skill = alchemy needed. pvp = shows up in PvP. src = where the recipe comes from.
const POTS=[
 {n:'Free Action Potion',sk:150,pvp:1,ef:'Immune to stuns + slows for 30 sec. The #1 PvP potion: drink it before a rogue, warrior or hunter fight.',mats:[[2,'Blackmouth Oil'],[1,'Stranglekelp'],[1,'Leaded Vial']],src:'Recipe: Soolie Berryfizz, Ironforge (limited stock, ~18s, so check every time you\'re in IF). Blackmouth Oil comes from Oily Blackmouth you fish off the Menethil coast.'},
 {n:'Swiftness Potion',sk:60,pvp:1,ef:'Big run-speed boost for 15 sec. Escaping, catching runners, flag carrying in battlegrounds.',mats:[[1,'Swiftthistle'],[1,'Briarthorn'],[1,'Empty Vial']],src:'Recipe: world drop from Lv 5-25 mobs. Check the AH too.'},
 {n:'Spellblasting Potion',sk:135,pvp:1,ef:'+14 spell damage for 30 sec (2 min cooldown). New in Forever. Burst potion for casters, so mages + shadow priests buy it.',mats:[[1,'Wild Steelbloom'],[1,'Grave Moss'],[1,'Empty Vial']],src:'Recipe: Nina Surefire at Three Corners, Redridge (trading camp, costs Merchant\'s Favor). That\'s right on your Redridge stops.'},
 {n:'Frenzy Potion',sk:140,pvp:1,ef:'+14 attack power for 30 sec (2 min cooldown). New in Forever. Burst potion for warriors, rogues, hunters.',mats:[[2,'Fadeleaf'],[1,'Briarthorn'],[1,'Leaded Vial']],src:'Recipe: Nina Surefire, Three Corners (Merchant\'s Favor).'},
 {n:'Lesser Invisibility Potion',sk:165,pvp:1,ef:'Go invisible for 15 sec. Reset fights, sneak past camps, escape gankers on a PvP realm.',mats:[[1,'Fadeleaf'],[1,'Wild Steelbloom'],[1,'Leaded Vial']],src:'Recipe: alchemy trainer. You need 15 more skill.'},
 {n:'Disorienting Smog Potion',sk:180,pvp:1,ef:'New throwable in Forever. Disorients enemies in an area. Check the tooltip for exact numbers.',mats:[],src:'Recipe: Nina Surefire, Three Corners (Merchant\'s Favor ×120). Ingredients are on the recipe.'},
 {n:'Greater Spellblasting Potion',sk:185,pvp:1,ef:'Bigger version of Spellblasting.',mats:[[2,'Kingsblood'],[1,'Fadeleaf'],[1,'Leaded Vial']],src:'Recipe: Gorhak in Desolace (you pass through on the Desolace stop).'},
 {n:'Greater Frenzy Potion',sk:190,pvp:1,ef:'Bigger version of Frenzy.',mats:[[3,'Firebloom'],[2,'Fadeleaf'],[1,'Leaded Vial']],src:'Recipe: Gorhak in Desolace.'},
 {n:'Invisibility Potion',sk:235,pvp:1,ef:'Full invisibility. Expensive and rare, so it sells high.',mats:[[1,'Ghost Mushroom'],[1,'Sungrass'],[1,'Crystal Vial']],src:'Recipe: rare drop (Lord Sakrasis in STV, Magister Hawkhelm in Azshara). Check the AH.'},
 {n:'Limited Invulnerability Potion',sk:250,pvp:1,ef:'Immune to physical damage for 6 sec. Huge vs melee, and always in demand.',mats:[[2,'Blindweed'],[1,'Ghost Mushroom'],[1,'Crystal Vial']],src:'Recipe: rare drop (Witherheart in the Hinterlands, Ravasaur Matriarch in Un\'Goro).'},
 {n:'Caustic Smog Potion',sk:265,pvp:1,ef:'New throwable in Forever. Damage cloud. Check the tooltip.',mats:[[2,'Ghost Mushroom'],[2,'Grave Moss'],[1,'Crystal Vial']],src:'Recipe: Nina Surefire, Three Corners (Merchant\'s Favor ×180).'}
];
const VENDOR={'Empty Vial':4,'Leaded Vial':40,'Crystal Vial':400}; // copper, vendor price
function parseMoney(v){v=String(v||'').trim().toLowerCase();if(!v)return null;
 if(/[gsc]/.test(v)){let t=0;const g=v.match(/(\d+(\.\d+)?)\s*g/),s=v.match(/(\d+(\.\d+)?)\s*s/),c=v.match(/(\d+)\s*c/);if(g)t+=+g[1]*1e4;if(s)t+=+s[1]*100;if(c)t+=+c[1];return Math.round(t)}
 const n=parseFloat(v);return isNaN(n)?null:Math.round(n*100)} // bare number = silver
const ahMap=()=>{const m={};((C&&C.pr)||[]).forEach(([n,v])=>{if(+v>0)m[n]=+v});return m};
// your typed price wins, then the AH price from your last sync, then the vendor price
function priceOf(item){if(item in prices)return parseMoney(prices[item]);const ah=ahMap();if(item in ah)return ah[item];return VENDOR[item]??null}
function potions(){
 const el=$('potCalc');if(!el)return;
 const skill=(()=>{const a=C&&(C.prof||[]).find(p=>/alchemy/i.test(p.n));return a?a.r:CFG.alchemy||150})();
 const groups=[['MAKE NOW',p=>p.sk<=skill],['NEXT UP AS YOU SKILL UP',p=>p.sk>skill&&p.sk<=200],['LATER (225+)',p=>p.sk>200]];
 let h='';
 groups.forEach(([title,f])=>{const list=POTS.filter(f);if(!list.length)return;
  h+=`<div class="sec">${title}</div><div class="potgrid">`;
  list.forEach(p=>{
   let cost=0,known=p.mats.length>0;p.mats.forEach(([q,m])=>{const v=priceOf(m);if(v==null)known=false;else cost+=q*v});
   const AH=ahMap();const sell='▸'+p.n in prices?parseMoney(prices['▸'+p.n]):(AH[p.n]??null);
   const profit=known&&sell!=null?Math.round(sell*0.95-cost):null;
   h+=`<div class="pot ${p.pvp?'pvp':''}"><h3>🧪 ${esc(p.n)} <span class="lock ${p.sk<=skill?'ok':'no'}">${p.sk<=skill?'YOU CAN MAKE IT':'NEEDS '+p.sk}</span><span class="sk">Alchemy ${p.sk}</span></h3>
    <div class="ef">${esc(p.ef)}</div>
    <div class="mats">${p.mats.length?p.mats.map(([q,m])=>`<span class="mat">${q}× ${esc(m)}</span>`).join(''):'<span class="mat">see recipe tooltip</span>'}</div>
    <div class="src">📜 ${esc(p.src)}</div>
    <div class="math"><label>Sells for <input class="pin" data-p="▸${esc(p.n)}" value="${esc(prices['▸'+p.n]||'')}" placeholder="${AH[p.n]?'AH '+money(AH[p.n]):'e.g. 45s'}"></label>
     <span>Mats: <b>${known?money(cost):'—'}</b></span>
     <span>Profit each: <b class="prof ${profit==null?'':profit>0?'up':'down'}">${profit==null?'add prices':money(profit)}</b></span></div></div>`});
  h+='</div>'});
 el.innerHTML=h;
 const AH0=ahMap();
 const mats=[...new Set(POTS.flatMap(p=>p.mats.map(m=>m[1])))].sort();
 $('matPrices').innerHTML=mats.map(m=>`<label>${esc(m)} <input class="pin" data-p="${esc(m)}" value="${esc(prices[m]??'')}" placeholder="${AH0[m]?'AH '+money(AH0[m]):VENDOR[m]!=null?money(VENDOR[m])+' vendor':'price'}"></label>`).join('');
 document.querySelectorAll('.pin').forEach(inp=>inp.onchange=()=>{const k=inp.dataset.p;if(inp.value.trim())prices[k]=inp.value.trim();else delete prices[k];store(PKEY,prices);potions()});
 $('alchSkill').textContent=skill;
 const n=Object.keys(AH0).length,el2=$('ahNote');
 if(el2)el2.innerHTML=n?`<b>AH prices:</b> ${n} items from ${esc(C.prs||'your AH addon')}, synced ${ago(C.t)}. Grey numbers in the boxes are those prices. Type in a box to override one.`:`<b>AH prices:</b> none synced yet. Open the auction house so Auctioneer (or Auctionator/TSM) scans, then do <span class="kbd">/fg</span> and sync. Or type prices in yourself.`;
}

/* ---------- professions (synced) ---------- */
function profSync(){
 const el=$('profSync');if(!el)return;
 if(!C||!(C.prof||[]).length){el.innerHTML='';return}
 const keep=/herbalism|alchemy|cooking|fishing|first aid|mining|skinning|tailoring|enchanting|engineering|blacksmithing|leatherworking|jewelcrafting|inscription/i;
 const p=C.prof.filter(x=>keep.test(x.n));
 el.innerHTML=p.length?`<div class="box2 frost" style="margin:0 0 10px"><b>Your skills (synced):</b> ${p.map(x=>`${esc(x.n)} ${x.r}/${x.m}`).join(' · ')}</div>`:'';
}
function syncLabel(){$('syncAgo').textContent=C?`${C.n} · Lv ${C.lv} · ${ago(C.t)}`:'not synced yet'}

/* ---------- item pictures, stats + upgrade check ---------- */
var ITEMS={},GTT={},PRE={};
fetch('data/qprereq.json?v=1795459758').then(r=>r.json()).then(j=>{PRE=j;try{render()}catch(e){}}).catch(()=>{});
fetch('data/items.json?v=3').then(r=>r.json()).then(j=>{ITEMS=j;try{render()}catch(e){}}).catch(()=>{});
fetch('data/gear_tt.json?v=3').then(r=>r.json()).then(j=>{GTT=j;try{render()}catch(e){}}).catch(()=>{});
var W8={sp:1,int:.6,spi:.5,sta:.4,mp5:1.6,cr:.5,arm:.01};
var SUF={Owl:['int','spi'],Eagle:['sta','int'],Prophet:['int','spi','sp'],Sorcerer:['sta','int','sp'],Elder:['sta','int','spi'],Whale:['sta','spi'],Wizardry:['int'],Intellect:['int'],Spirit:['spi'],Stamina:['sta'],Healing:['sp'],Sorcery:['sp'],Bear:['sta'],Monkey:['sta']};
var SLOTW={1:1,5:1,7:1,16:1,3:.75,6:.75,8:.75,10:.75,9:.55,2:.55,15:.55,11:.55,12:.55,17:.55,13:.55,14:.55,18:.4};
function iscore(s){let t=0;for(const k in s)t+=(W8[k]||0)*s[k];return t}
function eqStats(g){ // stats of an equipped item: addon stats > item db (+random suffix estimate)
 if(g.st)return {s:g.st,est:false};
 const it=ITEMS[g.id];if(!it)return null;
 const s=Object.assign({},it[6]);let est=false;
 const m=/ of (?:the )?(\w+)$/.exec(g.n||'');
 if(m&&SUF[m[1]]&&!(it[6].int||it[6].spi||it[6].sp)){const ks=SUF[m[1]];const tot=Math.round(it[4]*.45*(SLOTW[g.s]||.6));const each=Math.max(1,Math.round(tot/ks.length));ks.forEach(k=>s[k]=(s[k]||0)+(k==='sp'?Math.round(each*1.2):each));est=true}
 return {s,est};
}
function bisChips(tip){ // BiS items named after 🛡️ in a tip -> icon + stats + verdict
 const i=String(tip).indexOf('🛡️');if(i<0||!GTT)return '';const seg=tip.slice(i);
 let ns=Object.keys(GTT).filter(n=>n.length>4&&seg.includes(n));ns=ns.filter(n=>!ns.some(o=>o!==n&&o.includes(n)));if(!ns.length)return '';
 ns.sort((a,b)=>seg.indexOf(a)-seg.indexOf(b));
 return '<div class="bisits">'+ns.map(n=>{const w=wearing(n);const v=w?null:verdict(n);const gi=gearInfo(n);const q={uncommon:'green',rare:'blue',epic:'purple'}[gi&&gi.it?gi.it[2]:'rare']||'blue';
  return `<div class="it hasTT bisit" title="${v?esc(v.why):''}"><div class="icon">${iconImg(n,'🛡️')}</div><div><div class="nm ${q}">${esc(n)} <span class="ttgl">stats ▾</span></div>${v?`<div class="vwhy">${esc(v.why)}</div>`:''}</div><span class="pick ${w?'wear':''}">${w?'✓ WEARING':''}${v?`<span class="vtag ${v.c}">${v.t}</span>`:''}</span>${ttHtml(n)}</div>`}).join('')+'</div>'}
function gearInfo(name){const t=GTT[name];if(!t)return null;const it=ITEMS[t[0]];return {id:t[0],tt:t[1],it}}
function verdict(name){
 const gi=gearInfo(name);if(!gi||!gi.it)return {c:'v-unk',t:'? new Forever item',why:"Not in the item database yet, so hover it in game."};
 const it=gi.it;if(!it[7])return {c:'v-no',t:"✗ CAN'T WEAR",why:'Priests can only wear cloth and use staves, maces, daggers and wands.'};
 if(!C||!C.gear)return {c:'v-unk',t:'sync to compare',why:'Sync with the addon and this will say if it beats what you wear.'};
 const slot=it[3],eq=s=>C.gear.find(g=>g.s===s);let cur=null,label='';
 const pick=ss=>{let best=null;ss.forEach(s=>{const g=eq(s);const e=g?eqStats(g):{s:{},est:false};if(!g)e.empty=true;if(e&&(!best||iscore(e.s)<iscore(best.e.s)))best={g,e}});return best};
 let b;
 if(slot===11)b=pick([11,12]);else if(slot===13)b=pick([13,14]);
 else if(it[8]){const mh=eq(16),oh=eq(17);const a=mh?eqStats(mh):{s:{}},o=oh?eqStats(oh):{s:{}};if(!a||!o)b={g:mh||oh,e:null};else{const s={};[a.s,o.s].forEach(x=>{for(const k in x)s[k]=(s[k]||0)+x[k]});b={g:mh,e:{s,est:a.est||o.est}}}}
 else{const g=eq(slot);b={g,e:g?eqStats(g):{s:{},est:false}};if(!g)b.e.empty=true}
 if(!b||!b.e)return {c:'v-unk',t:"? can't compare",why:`Your ${b&&b.g?b.g.n:'current item'} is a new Forever item, so the addon needs to send its stats. Update the addon to 1.3 and sync again.`};
 const d=iscore(it[6])-iscore(b.e.s);const lvl=it[5]>(C.lv||0)?` Needs Lv ${it[5]}.`:'';
 const vs=b.e.empty?'an empty slot':(b.g?b.g.n:'nothing');const est=b.e.est?' (your item has a random "of the…" bonus, so that part is estimated)':'';
 if(d>1.5)return {c:'v-up',t:`▲ UPGRADE +${Math.round(d)}`,why:`Better than ${vs}${est}.${lvl}`};
 if(d<-1.5)return {c:'v-down',t:'▼ NOT AN UPGRADE',why:`Worse than ${vs}${est}.${lvl}`};
 return {c:'v-same',t:'≈ ABOUT THE SAME',why:`About even with ${vs}${est}.${lvl}`};
}
function ttHtml(name){const gi=gearInfo(name);if(!gi)return '';return `<div class="itt">${gi.tt.map(([l,f])=>`<div class="f-${f}">${esc(l)}</div>`).join('')}<a href="https://www.wowhead.com/${gi.id>=200000?'forever':'classic'}/item=${gi.id}" target="_blank" rel="noopener">wowhead ↗</a></div>`}
function iconImg(name,fallback){const gi=gearInfo(name);return gi&&gi.it?`<img src="https://wow.zamimg.com/images/wow/icons/large/${gi.it[1]}.jpg" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${fallback}'))">`:fallback}
let jumped=false;
function jumpToOpen(instant){const el=[...document.querySelectorAll('#detail .q[data-q]:not(.chk)')].find(e=>!later[e.dataset.q]&&e.offsetParent);if(!el)return;el.scrollIntoView({block:'center',behavior:instant?'auto':'smooth'});el.classList.add('jumped');setTimeout(()=>el.classList.remove('jumped'),2200)}
function render(){buildIndex();if(!cur){const h=(location.hash.match(/stop=([sd]\d+)/)||[])[1];if(h&&STOPS.find(s=>s.id===h)){cur=h;try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}}}if(!cur||!STOPS.find(s=>s.id===cur))cur=STOPS[hereIdx()].id;charCard();sidebar();detail();profSync();potions();syncLabel();const od=$('onlyDiff');$('detail').classList.toggle('hideSame',!!(od&&od.checked));if(!jumped){jumped=true;let user=false;const st=()=>user=true;['wheel','touchmove','keydown'].forEach(e=>addEventListener(e,st,{once:true,passive:true}));[400,1500,3000].forEach(t=>setTimeout(()=>{if(!user)jumpToOpen(t>400)},t))}}

/* ---------- tabs + sync ---------- */
function showTab(name){document.querySelectorAll('.mtab').forEach(x=>x.setAttribute('aria-selected',x.dataset.tab===name));document.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==name)}
document.querySelectorAll('.mtab').forEach(t=>t.onclick=()=>showTab(t.dataset.tab));
document.querySelectorAll('.stab').forEach(t=>t.onclick=()=>{document.querySelectorAll('.stab').forEach(x=>x.setAttribute('aria-selected',x===t));document.querySelectorAll('[data-sp]').forEach(p=>p.hidden=p.dataset.sp!==t.dataset.st)});
$('syncTop').onclick=()=>{showTab('sync');$('codeIn').focus()};
function decode(code){
 code=code.replace(/\s+/g,'');
 const at=code.indexOf('FG1:');if(at<0)throw new Error('That doesn\'t look like a ForeverGuide code. It should start with FG1:');
 const bin=atob(code.slice(at+4));const bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));
 const d=JSON.parse(new TextDecoder().decode(bytes));
 if(!d||d.v!==1||typeof d.lv!=='number')throw new Error('Code is from a different addon version.');
 return d;
}
$('codeGo').onclick=()=>{
 const m=$('codeMsg');
 try{const d=decode($('codeIn').value);
  // keep turned-in quests from older syncs too, in case the addon got reset
  if(!(CFG.cls&&d.cls&&d.cls!==CFG.cls)){const old=new Map((((C&&C.n===d.n)?C.done:null)||[]).map(x=>[x[0],x]));(d.done||[]).forEach(x=>old.set(x[0],x));d.done=[...old.values()]}
  if(CFG.cls&&d.cls&&d.cls!==CFG.cls){
   // wrong guide: save it for that class's guide and leave this one alone
   const k='fg-sync-'+String(d.cls).toLowerCase();const prev=load(k,null);
   const keep=new Map((((prev&&prev.n===d.n)?prev.done:null)||[]).map(x=>[x[0],x]));(d.done||[]).forEach(x=>keep.set(x[0],x));d.done=[...keep.values()];
   store(k,d);$('codeIn').value='';m.className='msg err';
   m.innerHTML=`That code is from <b>${esc(d.n)}</b>, your ${esc(cap(d.cls))}. This is the ${esc(cap(CFG.cls))} guide, so it wasn't synced here. It's saved for your ${esc(cap(d.cls))} guide${CFG.otherPage?` · <a href="${CFG.otherPage}">open it</a>`:''}.`;
   return;
  }
  if(viewing){viewing=false;ov=load(CFG.ovKey,{});trainedLv=load(TKEY,0);pubNote()}
  C=d;store(SKEY,C);cur=null;$('codeIn').value='';
  m.className='msg ok';m.textContent=`Synced ${d.n}, Lv ${d.lv}, in ${d.zone}. Taking you to your next steps…`;
  render();setTimeout(()=>{showTab('walk');m.textContent=''},900);
 }catch(e){m.className='msg err';m.textContent=e.message.includes('JSON')||e.name==='InvalidCharacterError'?'Code got cut off. Copy the whole thing again with Ctrl+A, Ctrl+C in the addon box.':e.message}
};
$('codeClear').onclick=()=>{C=null;try{localStorage.removeItem(SKEY)}catch(e){};cur=null;render();const m=$('codeMsg');m.className='msg ok';m.textContent='Synced data cleared.'};
if($('onlyDiff'))$('onlyDiff').onchange=render;
if($('qsearch')){$('qsearch').oninput=e=>{Q=e.target.value;showTab('walk');detail()};$('qsearch').onkeydown=e=>{if(e.key==='Escape'){Q='';e.target.value='';detail()}}}
$('reset').onclick=()=>{ov={};store(CFG.ovKey,ov);trainedLv=0;store(TKEY,0);cur=null;render()};

/* ---------- route map ----------
   Pins come from: coordinates written in a row, quest givers / turn-ins (questnpc.js) and the
   densest mob / drop area for each objective (qobj.js). Drawn over maps/<zone>.jpg, a screenshot
   of the in-game world map; zones without one get a plain parchment grid. */
var QO=(typeof QOBJ!=='undefined')?QOBJ:{};
var zslug=z=>String(z||'').toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
var ZALIAS={elwynn:'elwynn_forest',redridge:'redridge_mountains',stormwind:'stormwind_city',barrens:'the_barrens','the barrens':'the_barrens',stv:'stranglethorn_vale',stranglethorn:'stranglethorn_vale',hillsbrad:'hillsbrad_foothills',alterac:'alterac_mountains',arathi:'arathi_highlands',stonetalon:'stonetalon_mountains',dustwallow:'dustwallow_marsh',hinterlands:'the_hinterlands','the hinterlands':'the_hinterlands',wpl:'western_plaguelands',epl:'eastern_plaguelands',"un'goro":'un_goro_crater',ungoro:'un_goro_crater','un goro':'un_goro_crater',riverglades:'riverglades','the riverglades':'riverglades',swamp:'swamp_of_sorrows','swamp of sorrows':'swamp_of_sorrows',loch:'loch_modan'};
var ZNAME=z=>z.split('_').map(w=>w==='of'||w==='the'&&0?w:w[0].toUpperCase()+w.slice(1)).join(' ').replace('Un Goro',"Un'Goro");
function zoneOf(where){const z=String(where||'').split(' · ')[0].trim().toLowerCase();if(!z)return null;
 if(ZALIAS[z])return ZALIAS[z];const sl=zslug(z);
 const known=['wetlands','duskwood','westfall','ashenvale','darkshore','desolace','tanaris','feralas','badlands','felwood','azshara','winterspring','ironforge','teldrassil','darnassus','loch_modan','dun_morogh','thousand_needles','searing_gorge','blasted_lands','burning_steppes','silithus','moonglade','western_plaguelands','eastern_plaguelands','stranglethorn_vale','redridge_mountains','elwynn_forest','dustwallow_marsh','hillsbrad_foothills','arathi_highlands','alterac_mountains','stonetalon_mountains','the_hinterlands','the_barrens','un_goro_crater','swamp_of_sorrows','stormwind_city','riverglades'];
 return known.includes(sl)?sl:(known.find(k=>k.startsWith(sl+'_'))||null)}
var XY=/\((\d{1,2}(?:\.\d+)?), ?(\d{1,2}(?:\.\d+)?)\)/;
function planItems(s){ // same order as the plan view: [{row}|{kind,text}]
 const plan=(typeof PLAN!=='undefined')&&PLAN[s.id];if(!plan)return s.q.map((x,i)=>({row:i}));
 const used=new Set(),out=[];
 const find=ref=>{for(const alt of ref.slice(1).split('|')){const i=s.q.findIndex((x,ix)=>!used.has(ix)&&x[1].startsWith(alt.trim()));if(i>=0){used.add(i);return i}}return -1};
 plan.forEach(p=>p.i.forEach(it=>{if(it.startsWith('@')){const r=find(it);if(r>=0)out.push({row:r})}else out.push({kind:p.k,text:it})}));
 s.q.forEach((x,i)=>{if(!used.has(i))out.push({row:i})});return out;
}
function stopPins(s){
 const lv=midLv(s),raw=[];
 const add=(zone,x,y,kind,label,done)=>{if(zone&&x!=null&&y!=null&&+x>=0&&+y>=0)raw.push({zone,x:+x,y:+y,kind,label,done})};
 const npcPin=(n,kind,label,done)=>{if(n&&n[2]!=null)add(zslug(n[1]),n[2],n[3],kind,label,done)};
 const objPins=(name,done)=>{const k=norm(String(name).replace(/,? part \d+/i,''));(QO[k]||[]).filter(o=>!o[4]||Math.abs(o[4]-lv)<=7).forEach(o=>add(o[1],o[2],o[3],'do',o[0],done))};
 planItems(s).forEach(it=>{
  if(it.row===undefined){const name=String(it.text).split(' (')[0];const r=(it.kind==='grab'||it.kind==='turn')?qrec(name,lv,it.kind==='turn'?'end':'start'):null;
   const m=String(it.text).match(XY);
   if(r)npcPin(it.kind==='turn'?r[1]:r[0],it.kind,(it.kind==='turn'?'Turn in: ':'Grab: ')+name,false);
   else if(m)add(zoneOf(it.text)||null,m[1],m[2],it.kind,name,false);return}
  const i=it.row,x=s.q[i],[t,nm,wh,tip]=x,done=isDoneRow(s,i);
  if(['skip','bag','train'].includes(t))return;
  const m=(wh+' '+(tip||'')).match(XY);
  if(m){add(zoneOf(wh),m[1],m[2],t,nm,done);if(t!=='do')return}
  const parts=nm.split(/ → | · /).map(p=>p.trim()).filter(Boolean);
  parts.forEach(p=>{const r=qrec(p,lv,t==='turn'?'end':'start');
   if(t==='turn'){if(r)npcPin(r[1],'turn','Turn in: '+p,done);return}
   if(t==='hold'||t==='dng'){if(r)npcPin(r[0],'grab','Grab: '+p,done);return}
   if(t==='do'){objPins(p,done)}});
 });
 // a row with coords but no zone in its text: use the stop's busiest zone
 const cnt={};raw.forEach(p=>{if(p.zone)cnt[p.zone]=(cnt[p.zone]||0)+1});const main=Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a])[0]||zoneOf(s.zone)||'';
 raw.forEach(p=>{if(!p.zone)p.zone=main});
 const pins=[];raw.forEach(p=>{const same=pins.find(q=>q.zone===p.zone&&Math.hypot(q.x-p.x,(q.y-p.y)*0.67)<2.2);
  if(same){if(!same.labels.includes(p.label))same.labels.push(p.label);same.done=same.done&&p.done;if(same.kind!==p.kind&&same.kind!=='turn')same.kind=p.kind==='turn'?'turn':same.kind}
  else pins.push({...p,labels:[p.label]})});
 pins.forEach((p,i)=>p.n=i+1);return pins;
}
var mapZone={};
function mapHtml(s){
 const pins=stopPins(s);if(!pins.length)return '';
 const zones=[...new Set(pins.map(p=>p.zone))];const top=zones.slice().sort((a,b)=>pins.filter(p=>p.zone===b).length-pins.filter(p=>p.zone===a).length)[0];
 const z=zones.includes(mapZone[s.id])?mapZone[s.id]:top;
 const zp=pins.filter(p=>p.zone===z);
 const todo=zp.filter(p=>!p.done);const path=(todo.length>1?todo:zp).map(p=>`${p.x},${p.y}`).join(' '); // route only through what's left
 const ic={grab:'!',hold:'!',turn:'?',do:'⚔',dng:'◆',town:'⌂',hearth:'⌂',book:'📚'};
 let h=`<div class="sec">MAP <small>numbered in the order of the plan · tap a pin</small></div>`;
 if(zones.length>1)h+=`<div class="mzones">${zones.map(q=>`<button class="mz" data-mz="${q}" aria-pressed="${q===z}">${esc(ZNAME(q))} <small>${pins.filter(p=>p.zone===q).length}</small></button>`).join('')}</div>`;
 h+=`<div class="rmap" data-zone="${z}"><img src="maps/${z}.jpg" alt="${esc(ZNAME(z))} map" onerror="this.parentNode.classList.add('nomap');this.remove()">
  <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${path}" /></svg>
  ${zp.map(p=>`<button class="pin p-${p.kind} ${p.done?'pdone':''}" style="left:${p.x}%;top:${p.y}%" data-pin="${p.n}" title="${esc(p.labels.join(' · '))}"><b>${p.n}</b><span>${esc(ic[p.kind]||'•')} ${esc(p.labels[0].length>26?p.labels[0].slice(0,25)+'…':p.labels[0])}${p.labels.length>1?` +${p.labels.length-1}`:''}</span></button>`).join('')}
  <div class="nomsg">No ${esc(ZNAME(z))} map picture yet: pins are placed on the zone's coordinate grid.</div></div>
 <ol class="mleg">${zp.map(p=>`<li class="${p.done?'pdone':''}" data-leg="${p.n}" value="${p.n}"><b>${p.x.toFixed(0)}, ${p.y.toFixed(0)}</b> ${p.labels.map(esc).join(' · ')}</li>`).join('')}</ol>`;
 return h;
}
function bindMap(s){const d=$('detail');
 d.querySelectorAll('[data-mz]').forEach(b=>b.onclick=()=>{mapZone[s.id]=b.dataset.mz;detail()});
 d.querySelectorAll('[data-pin]').forEach(b=>b.onclick=()=>{d.querySelectorAll('[data-leg]').forEach(l=>l.classList.toggle('hl',l.dataset.leg===b.dataset.pin));d.querySelectorAll('.pin').forEach(x=>x.classList.toggle('on',x===b))});
}


/* ---------- shared progress ----------
   Your browser (with a GitHub token saved) writes data/status.json every time you sync or tick
   something. Everyone else, with no sync of their own, sees that published progress. */
const REPO='chiggiechonga/wow-forever',SPATH='data/status.json',TOKK='fg-owner-token';
const token=()=>{try{return localStorage.getItem(TOKK)||''}catch(e){return ''}};
let viewing=false,pubTimer=null,pubSha=null;
const gh=(path,opt={})=>fetch('https://api.github.com/repos/'+REPO+'/contents/'+path,{...opt,headers:{Accept:'application/vnd.github+json',...(opt.headers||{})}});
function pubNote(){const el=$('pubState');if(!el)return;
 el.innerHTML=token()?'✅ Auto-share is <b>on</b> in this browser: every sync and check-off is published for everyone.'
  :viewing?'👀 You\'re viewing the shared progress. Syncing here would switch this browser to your own.':'Auto-share is off in this browser.'}
function queuePublish(k){if(!token()||![SKEY,CFG.ovKey,TKEY].includes(k))return;clearTimeout(pubTimer);pubTimer=setTimeout(publish,2500)}
async function publish(){const m=$('pubMsg');
 const body={updated:new Date().toISOString(),cls:CFG.cls,sync:C,ov,trained:trainedLv};
 const json=JSON.stringify(body);const content=btoa(String.fromCharCode(...new TextEncoder().encode(json)));
 const auth={Authorization:'Bearer '+token()};
 for(let tries=0;tries<2;tries++){
  try{if(!pubSha){const r=await gh(SPATH+'?ref=main',{headers:auth});pubSha=r.ok?(await r.json()).sha:null}
   const r=await gh(SPATH,{method:'PUT',headers:{...auth,'Content-Type':'application/json'},body:JSON.stringify({message:'Update shared progress',content,branch:'main',...(pubSha?{sha:pubSha}:{})})});
   if(r.ok){pubSha=(await r.json()).content.sha;if(m){m.className='msg ok';m.textContent='Shared ✓ '+new Date().toLocaleTimeString()}return}
   if(r.status===409||r.status===422){pubSha=null;continue}
   if(r.status===401||r.status===403)throw new Error('GitHub said no. Check the token has Contents: Read and write on wow-forever.');
   throw new Error('Couldn\'t share (GitHub '+r.status+').');
  }catch(e){if(m){m.className='msg err';m.textContent=e.message}return}}
}
async function loadShared(){
 if(token()||C)return; // your own browser: use your own data
 let d=null;
 try{const r=await gh(SPATH+'?ref=main',{headers:{Accept:'application/vnd.github.raw'}});if(r.ok)d=await r.json()}catch(e){}
 if(!d)try{const r=await fetch(SPATH+'?t='+Date.now());if(r.ok)d=await r.json()}catch(e){}
 if(!d||!d.sync||(CFG.cls&&d.cls&&d.cls!==CFG.cls))return;
 viewing=true;C=d.sync;ov=d.ov||{};trainedLv=d.trained||0;cur=null;render();pubNote();
}
if($('pubSave'))$('pubSave').onclick=async()=>{const t=$('pubTok').value.trim(),m=$('pubMsg');if(!t)return;
 try{localStorage.setItem(TOKK,t)}catch(e){}$('pubTok').value='';
 if(viewing){C=load(SKEY,null);ov=load(CFG.ovKey,{});trainedLv=load(TKEY,0);viewing=false;cur=null;render()}
 pubNote();m.className='msg ok';m.textContent='Turned on. Sharing now…';
 if(C)publish();else m.textContent='Turned on. Sync your addon code above and it\'ll share right away.'};
if($('pubOff'))$('pubOff').onclick=()=>{try{localStorage.removeItem(TOKK)}catch(e){}pubNote();const m=$('pubMsg');m.className='msg ok';m.textContent='Auto-share is off in this browser. The last shared progress stays up.'};
render();pubNote();loadShared();
