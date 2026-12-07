/* Professions page (Alchemy / Tailoring / Cooking / Blacksmithing): recipes from data/<prof>.json, hourly AH prices from
   data/prices.json + data/history.json (written by the "AH prices" GitHub Action). */
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const load=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}};
const store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const money=c=>{if(c==null||isNaN(c))return '—';c=Math.round(c);const neg=c<0;c=Math.abs(c);const g=Math.floor(c/1e4),s=Math.floor(c/100)%100,cc=c%100;
 return (neg?'-':'')+(g?g+'g ':'')+(g||s?s+'s':'')+(!g&&cc?(s?' ':'')+cc+'c':'')||'0c'};
const AH_CUT=0.95;
// rough vendor prices, only used until the hourly job has read the real ones
const VENDOR_FALLBACK={};
const PROFS={
 alchemy:{name:'Alchemy',key:'alc',file:'data/alchemy.json',thing:'potion',things:'potions',raw:'herb',raws:'herbs',
  cats:['All','Potion','Elixir','Flask','Oil','Transmute','Other'],farm:'I farm my herbs',shop:[['Free Action Potion',5]],search:'potion or herb…',pvp:true,
  logo:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f6c9da" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3"/><path d="M7 15h10"/></svg>'},
 cooking:{name:'Cooking',key:'ckg',file:'data/cooking.json',thing:'dish',things:'dishes',raw:'fish',raws:'fish',
  cats:['All','Fish','Meat','Drink','Feast','Other'],farm:'I catch my own fish',shop:[['Smoked Desert Dumplings',10]],search:'dish or fish…',pvp:false,
  logo:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f6c9da" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 11h14a0 0 0 0 1 0 0 6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z"/><path d="M17 12h4"/><path d="M8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3"/></svg>'},
 blacksmithing:{name:'Blacksmithing',key:'bsm',file:'data/blacksmithing.json',thing:'item',things:'items',raw:'ore',raws:'ore & stone',
  cats:['All','Weapon','Armor','Stone','Bar','Other'],farm:'I mine my own ore',shop:[['Dense Sharpening Stone',10]],search:'item, ore or bar…',pvp:false,
  logo:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f6c9da" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h11l3-3h2v4a3 3 0 0 1-3 3h-3"/><path d="M8 13h6l1 4H7z"/><path d="M5 21h14"/></svg>'},
 leatherworking:{name:'Leatherworking',key:'lwk',file:'data/leatherworking.json',thing:'item',things:'items',raw:'leather',raws:'leather & hides',
  cats:['All','Armor','Kit','Bag','Leather','Other'],farm:'I skin my own leather',shop:[['Heavy Armor Kit',10]],search:'item, leather or hide…',pvp:false,
  logo:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f6c9da" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3c2 1 8 1 10 0l2 4c-1 2-1 4 0 6l-2 8c-3-1-7-1-10 0l-2-8c1-2 1-4 0-6z"/><path d="M9 9h6M9 13h6"/></svg>'},
 tailoring:{name:'Tailoring',key:'tlr',file:'data/tailoring.json',thing:'item',things:'items',raw:'cloth',raws:'cloth',
  cats:['All','Bolt','Bag','Shirt','Armor','Other'],farm:'I farm my cloth',shop:[['Bolt of Runecloth',10]],search:'item or cloth…',pvp:false,
  logo:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#f6c9da" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 19 19 5"/><circle cx="17.5" cy="6.5" r="1.6"/><path d="M4 12c3-3 5 3 8 0s5 3 8 0"/></svg>'}};
try{if(!localStorage.getItem('prof-setup-v2')){localStorage.setItem('prof-last','tailoring');localStorage.setItem('prof-setup-v2','1')}}catch(e){}
const PID=(new URLSearchParams(location.search).get('p')||(()=>{try{return localStorage.getItem('prof-last')}catch(e){return null}})()||'tailoring').toLowerCase();
const P=PROFS[PID]||PROFS.alchemy;try{localStorage.setItem('prof-last',PROFS[PID]?PID:'alchemy')}catch(e){}
const K=k=>P.key+'-'+k;
const cap=w=>w[0].toUpperCase()+w.slice(1);

let A=null,PR=null,H=null,SRC='';
const S={tab:load(K('tab'),'top'),skill:load(K('skill'),null),sort:'profit',dir:-1,filters:load(K('filters'),{can:true,profit:true}),cat:'All',q:'',farm:load(K('farm'),false),make:load(K('make'),false),
 open:null,topSort:'price',bags:load(K('bags'),{}),shop:load(K('shop'),P.shop),bought:load(K('bought'),{})};

/* ---------- prices ---------- */
function syncedPrices(){ // fallback: prices from the ForeverGuide addon sync, if any
 let best=null;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(!/^fg-sync-/.test(k))continue;
  const d=load(k,null);if(d&&d.pr&&d.pr.length&&(!best||d.t>best.t))best=d}
 if(!best)return null;const items={};best.pr.forEach(([n,v])=>items[n]={mkt:v,min:v,qty:null});
 return {updated:best.t,realm:best.r,items,vendor:{},synced:true};
}
const sell=n=>{const it=PR&&PR.items[n];return it?(it.mkt||it.min||null):null};
const qtyOf=n=>{const it=PR&&PR.items[n];return it?it.qty:null};
const perDay=n=>{const it=PR&&PR.items[n];return it&&it.perDay?Math.round(it.perDay):null};
const vendor=n=>(PR&&PR.vendor&&PR.vendor[n])||VENDOR_FALLBACK[n]||null;
const RECIPE={},PRODUCT={};
const O=r=>r.o||r.n; // what a recipe makes (transmutes are named differently from their bar)
// cheapest way to get a mat: vendor, AH, or crafting it yourself (e.g. Blackmouth Oil)
// "I farm my herbs / cloth / fish": set on any profession's page, it counts everywhere
// (herbs you farm are free in the potions tailoring needs too)
const farmed=n=>Object.entries(PROFS).some(([id,pf])=>{const on=id===PID?S.farm:load(pf.key+'-farm',false);return on&&(RAWS[id]||[]).includes(n)});
function matCost(n,depth=0){
 if(farmed(n))return {c:0,how:'farmed'};
 const v=vendor(n);if(v!=null)return {c:v,how:'vendor'};
 const ah=sell(n),r=PRODUCT[n];
 const cc=r&&depth<3?recipeCost(r,depth+1):null;const made=cc&&cc.c!=null?cc.c/(r.y||1):null;
 const who=r&&r.prof&&r.prof!==PID?PROFS[r.prof].name.toLowerCase():'';
 if(S.make&&made!=null)return {c:made,how:'you make it'+(who?' ('+who+')':'')};       // making components yourself
 if(ah!=null)return {c:ah,how:'AH'};
 if(made!=null)return {c:made,how:'craft it (none on AH)'+(who?' · '+who:'')};
 return {c:null,how:'no price'};
}
// profit both ways, for the breakdown
function calcBoth(r){const was=S.make;S.make=false;const buy=calc(r);S.make=true;const make=calc(r);S.make=was;return {buy,make}}
const RAWS={};
function recipeCost(r,depth=0){let c=0,known=true;const parts=r.m.map(([q,n])=>{const m=matCost(n,depth);if(m.c==null)known=false;else c+=q*m.c;return {q,n,...m}});
 return {c:known?c:null,parts}}
function calc(r){const y=r.y||1,one=sell(O(r)),s=one!=null?one*y:null,cost=recipeCost(r);const profit=s!=null&&cost.c!=null?s*AH_CUT-cost.c:null;
 return {s,cost:cost.c,parts:cost.parts,profit,margin:profit!=null&&cost.c?profit/cost.c*100:null,qty:qtyOf(O(r))}}
const skill=()=>S.skill??1;
const canMake=r=>r.sk<=skill();
const trained=r=>/^(Trainer|Auto)$/.test(r.src||'');

/* ---------- history helpers ---------- */
const hist=n=>{const h=(H&&H.p&&H.p[n])||[];if(h.filter(v=>v!=null).length>=6)return h;const it=PR&&PR.items[n];return it&&it.d?it.d.map(x=>x[1]):h};
function change(n,hours){const raw=(H&&H.p&&H.p[n])||[];if(raw.filter(v=>v!=null).length<hours/2){const it=PR&&PR.items[n];const d=it&&it.d||[];if(d.length>=2){const a=d[d.length-2][1],b=d[d.length-1][1];return a?(b-a)/a*100:null}return null}const h=raw.filter(v=>v!=null);if(h.length<2)return null;const now=h[h.length-1],then=h[Math.max(0,h.length-1-hours)];return then?(now-then)/then*100:null}
function spark(vals,col){vals=vals.filter(v=>v!=null);if(vals.length<2)return '<div class="note">trend shows after a few hourly updates</div>';
 const w=150,h=36,mx=Math.max(...vals),mn=Math.min(...vals);
 const pts=vals.map((v,i)=>`${(i*(w/(vals.length-1))).toFixed(1)},${(h-((v-mn)/((mx-mn)||1))*h).toFixed(1)}`).join(' ');
 return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="price trend"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`}
// "might jump": supply drying up, steady climb, or a weekday spike
function jumpSignals(n){
 const it=PR&&PR.items[n],why=[];
 if(it&&it.mkt){
  if(it.m30&&it.mkt<it.m30*0.8)why.push(`${Math.round((1-it.mkt/it.m30)*100)}% under its 30-day median (${money(it.m30)})`);
  if(it.perDay&&it.qty!=null&&it.perDay>=2&&it.qty<it.perDay*1.5)why.push(`Only ${it.qty} listed but ~${Math.round(it.perDay)} sell a day`);
  if(it.m7&&it.m30&&it.m7>it.m30*1.1)why.push('Price trending up this week');
 }
 if(!H||!H.t||H.t.length<24)return why.length?{why,high:it.hi30||it.mkt}:null;
 const p=hist(n),q=(H.q&&H.q[n])||[];
 const qs=q.filter(v=>v!=null),qNow=qs[qs.length-1],qAvg=qs.reduce((a,b)=>a+b,0)/(qs.length||1);
 if(qs.length>=24&&qAvg>=5&&qNow<qAvg*0.5)why.push(`Only ${qNow} on the AH (usually ~${Math.round(qAvg)})`);
 const days=[];for(let i=p.length;i>0;i-=24){const d=p.slice(Math.max(0,i-24),i).filter(v=>v!=null).sort((a,b)=>a-b);if(d.length)days.unshift(d[Math.floor(d.length/2)])}
 if(days.length>=3){const l=days.slice(-3);if(l[0]<l[1]&&l[1]<l[2])why.push('Price up 3 days in a row')}
 if(H.t.length>=24*6){const by={};H.t.forEach((t,i)=>{const v=p[i];if(v==null)return;const d=new Date(t*1000).getDay();(by[d]=by[d]||[]).push(v)});
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length,all=avg(p.filter(v=>v!=null));const tmr=(new Date().getDay()+1)%7;
  if(by[tmr]&&avg(by[tmr])>all*1.1)why.push(`Usually spikes on ${['Sundays','Mondays','Tuesdays','Wednesdays','Thursdays','Fridays','Saturdays'][tmr]}`)}
 if(!why.length)return null;
 const high=Math.max(it&&it.hi30||0,...p.filter(v=>v!=null));return {why,high};
}

/* ---------- 1. top sellers ---------- */
function renderTop(){
 const list=A.recipes.map(r=>({r,...calc(r)})).filter(x=>x.s!=null&&(!S.filters.topCan||canMake(x.r)));
 const key={price:x=>x.s,listed:x=>x.qty||0,jump:x=>change(O(x.r),24)??-1e9}[S.topSort];
 list.sort((a,b)=>key(b)-key(a));
 const cards=list.slice(0,8).map((x,i)=>{const ch=change(O(x.r),24);const col=ch==null?'#a7a0a5':ch>=0?'#7fd8a8':'#ff8f8f';
  return `<div class="card ${i===0?'first':''}"><div class="mrow"><span class="soft" style="font-weight:700">#${i+1}</span><span class="soft" style="font-size:11.5px">${x.r.pvp?'PvP':''}${x.qty!=null?` · ${x.qty} on AH`:''}</span></div>
  <div style="font-size:15.5px;font-weight:600">${esc(x.r.n)}</div>
  <div style="display:flex;align-items:baseline;gap:10px"><span class="big">${money(x.s)}</span>${ch!=null?`<span style="font-weight:700;font-size:13px;color:${col}">${ch>=0?'+':''}${ch.toFixed(0)}% 24h</span>`:''}</div>
  ${spark(hist(O(x.r)).slice(-24),col)}</div>`}).join('');
 const jumps=list.map(x=>({x,j:jumpSignals(O(x.r))})).filter(o=>o.j).slice(0,3);
 const jc=jumps.map(({x,j})=>`<div class="card jump"><div class="mrow"><span style="font-size:15.5px;font-weight:600">${esc(x.r.n)}</span><span class="badge lock">MIGHT JUMP</span></div>
  <div style="display:flex;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="big" style="font-size:22px">${money(x.s)}</span>${j.high>x.s*1.03?`<span class="soft" style="font-size:13px">recent high</span><span class="up" style="font:700 18px 'Space Grotesk',Inter,sans-serif">${money(j.high)}</span>`:''}</div>
  ${spark(hist(O(x.r)),'#ffb26b')}<div class="lbl" style="color:var(--soft)">WHY</div><ul style="margin:0;padding-left:18px;font-size:13px">${j.why.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>
  <div class="note" style="margin-top:2px">Tip: craft or buy now, list when it peaks.</div></div>`).join('');
 const enough=H&&H.t&&H.t.length>=24;
 $('[data-p=top]').innerHTML=`<h2>Top sellers</h2><p class="sub">The priciest ${P.things} on your AH right now, and which way they're heading.</p>
 <div class="chips">${chip('Price','topSort','price')}${chip('Most listed','topSort','listed')}${chip('Biggest jump (24h)','topSort','jump')}<span class="r">${fchip('Only ones I can make','topCan')}</span></div>
 ${list.length?`<div class="cards">${cards}</div>`:'<div class="callout">No prices yet.</div>'}
 <div class="sec"><div><h3 style="color:var(--warn)">Might jump soon</h3><div class="sub">Guesses, not promises: supply drying up, a price that keeps climbing, or one that spikes on certain days.</div></div><span class="soft" style="font-size:12px">from the last 7 days of hourly prices</span></div>
 ${jc?`<div class="cards three" style="margin-top:12px">${jc}</div>`:`<div class="callout">${enough?'Nothing looks ready to jump right now. Check back after the next few updates.':'Needs about a day of hourly prices before it can spot anything. It fills in on its own.'}</div>`}`;
 document.querySelectorAll('[data-k]').forEach(b=>b.onclick=()=>{S[b.dataset.k]=b.dataset.v;renderTop()});
 $('[data-p=top]').querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{S.filters[b.dataset.f]=!S.filters[b.dataset.f];store(K('filters'),S.filters);renderTop()});
}

/* ---------- 2. profit board ---------- */
const CATS=P.cats;
function renderProfit(){
 let rows=A.recipes.map(r=>({r,...calc(r)}));
 const f=S.filters,q=S.q.trim().toLowerCase();
 rows=rows.filter(x=>(!f.can||canMake(x.r))&&(!f.pvp||x.r.pvp)&&(!f.train||/^(Trainer|Auto)$/.test(x.r.src))&&(!f.profit||(x.profit!=null&&x.profit>0))&&(S.cat==='All'||x.r.c===S.cat)
  &&(!q||x.r.n.toLowerCase().includes(q)||x.r.m.some(([,m])=>m.toLowerCase().includes(q))));
 const key={name:x=>x.r.n,skill:x=>x.r.sk,sell:x=>x.s??-1e12,cost:x=>x.cost??1e12,profit:x=>x.profit??-1e12,margin:x=>x.margin??-1e12,qty:x=>x.qty??-1}[S.sort];
 rows.sort((a,b)=>{const ka=key(a),kb=key(b);return (ka>kb?1:ka<kb?-1:0)*S.dir});
 const th=(k,t,n)=>`<th class="${n?'n':''}" data-sort="${k}">${t}${S.sort===k?(S.dir<0?' ▾':' ▴'):''}</th>`;
 const body=rows.map(x=>{const r=x.r,open=S.open===r.n,pc=x.profit==null?'soft':x.profit>0?'up':'down';
  let h=`<tr class="row ${open?'open':''}" data-r="${esc(r.n)}"><td><div class="pname">${esc(r.n)}${!canMake(r)?`<span class="badge lock">NEEDS ${r.sk}</span>`:trained(r)?'<span class="badge ok">CAN MAKE</span>':'<span class="badge pvp">NEEDS RECIPE</span>'}</div><div class="psub">${r.mining?'Smelting · Mining '+r.mining:P.name+' '+r.sk+' · '+r.c}${r.new?' · new in Forever':''}${trained(r)?'':' · '+esc(r.src||'recipe source unknown')}${r.pvp?' · PvP':''}${perDay(O(r))?` · ~${perDay(O(r))} sell a day`:''}</div></td>
  <td class="n">${money(x.s)}</td><td class="n soft">${money(x.cost)}</td><td class="n ${pc}" style="font-weight:700">${money(x.profit)}</td><td class="n ${pc}">${x.margin!=null?x.margin.toFixed(0)+'%':'—'}</td><td class="n soft">${x.qty!=null?x.qty+' on AH':'—'}</td></tr>`;
  if(open){const mats=x.parts.map(p=>`<div class="mrow"><span>${p.q}× ${esc(p.n)}</span><span class="soft">${p.how}${p.c!=null?' · '+money(p.c)+' each':''}</span><span>${p.c!=null?money(p.c*p.q):'—'}</span></div>`).join('');
   h+=`<tr class="open"><td colspan="6" style="padding:0 10px 12px"><div class="detail"><div><div class="lbl">MATS (CHEAPEST WAY)</div>${mats}</div>
   <div><div class="lbl">THE MATH</div><div style="font-size:13px;line-height:1.7">Sells for <b>${money(x.s)}</b> − 5% AH cut = <b>${money(x.s!=null?x.s*AH_CUT:null)}</b><br>Mats cost <b>${money(x.cost)}</b><br>Profit each: <b class="${pc}">${money(x.profit)}</b>${x.profit!=null?` · a stack of 5 makes <b class="${pc}">${money(x.profit*5)}</b>`:''}</div>
   ${(()=>{if(!x.parts.some(p=>PRODUCT[p.n]))return '';const b=calcBoth(r);if(b.buy.profit==null&&b.make.profit==null)return '';
   return `<div class="note" style="margin-top:6px">Buying the components: <b class="${(b.buy.profit||0)>=0?'up':'down'}">${money(b.buy.profit)}</b> each · making them yourself: <b class="${(b.make.profit||0)>=0?'up':'down'}">${money(b.make.profit)}</b> each</div>`})()}
   ${r.y>1?`<div class="note">Makes ${r.y} per craft: the numbers are for one craft.</div>`:''}
   <div class="note">Recipe: ${esc(r.src||'unknown')}</div></div></div></td></tr>`}
  return h}).join('');
 $('[data-p=profit]').innerHTML=`<div style="display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap"><div><h2>Profit board</h2><p class="sub">Every ${P.name.toLowerCase()} recipe: sell price vs what the mats cost right now. Tap a row for the breakdown.</p></div>
 <label class="search"><span class="soft" style="font-size:13px">Search</span><input id="q" value="${esc(S.q)}" placeholder="${P.search}"></label></div>
 <div class="chips">${fchip('Can make now','can')}${P.pvp?fchip('PvP potions','pvp'):''}${fchip('Trainer recipes','train')}${fchip('Profitable only','profit')}
 <select id="cat" aria-label="Category">${CATS.map(c=>`<option ${c===S.cat?'selected':''}>${c}</option>`).join('')}</select>
 <span class="r">Raw mats: <button class="chip" data-farm="0" aria-pressed="${!S.farm}">Buy</button><button class="chip" data-farm="1" aria-pressed="${S.farm}">${P.farm}</button>
 · Components: <button class="chip" data-make="0" aria-pressed="${!S.make}">Buy on AH</button><button class="chip" data-make="1" aria-pressed="${S.make}">I make them</button></span></div>
 <div class="box" style="overflow-x:auto"><table><thead><tr>${th('name',P.thing.toUpperCase())}${th('sell','SELLS FOR',1)}${th('cost','MATS COST',1)}${th('profit','PROFIT EACH',1)}${th('margin','MARGIN',1)}${th('qty','ON THE AH',1)}</tr></thead><tbody>${body||'<tr><td colspan="6" class="soft">Nothing matches those filters.</td></tr>'}</tbody></table></div>
 <div class="note">Sell price = the lowest listing right now. Mat cost: vendor price, else the AH. With "I make them", anything you can craft (bolts, potions, Goblin Rocket Fuel…) is costed at its own mats instead. Red = you'd lose money. ${rows.length} recipes shown.</div>`;
 const qi=$('#q');qi.oninput=e=>{S.q=e.target.value;renderProfit();const n=$('#q');n.focus();n.setSelectionRange(n.value.length,n.value.length)};
 $('#cat').onchange=e=>{S.cat=e.target.value;renderProfit()};
 document.querySelectorAll('[data-farm]').forEach(b=>b.onclick=()=>{S.farm=b.dataset.farm==='1';store(K('farm'),S.farm);renderAll()});
 document.querySelectorAll('[data-make]').forEach(b=>b.onclick=()=>{S.make=b.dataset.make==='1';store(K('make'),S.make);renderAll()});
 document.querySelectorAll('th[data-sort]').forEach(t=>t.onclick=()=>{const k=t.dataset.sort;if(S.sort===k)S.dir*=-1;else{S.sort=k;S.dir=k==='name'||k==='skill'||k==='cost'?1:-1}renderProfit()});
 document.querySelectorAll('tr.row').forEach(t=>t.onclick=()=>{S.open=S.open===t.dataset.r?null:t.dataset.r;renderProfit()});
 $('[data-p=profit]').querySelectorAll('[data-f]').forEach(b=>b.onclick=()=>{S.filters[b.dataset.f]=!S.filters[b.dataset.f];store(K('filters'),S.filters);renderProfit()});
}
function fchip(t,k){return `<button class="chip" data-f="${k}" aria-pressed="${!!S.filters[k]}">${t}</button>`}
function chip(t,k,v){return `<button class="chip" data-k="${k}" data-v="${v}" aria-pressed="${S[k]===v}">${t}</button>`}

/* ---------- 3. craft or sell raw ---------- */
// does making n use raw h, directly or through something you craft first (cloth → bolt → shirt)?
function usesRaw(n,h,d=0){const r=d?PRODUCT[n]:(RECIPE[n]||PRODUCT[n]);return !!r&&d<3&&r.m.some(([,m])=>m===h||usesRaw(m,h,d+1))}
// split a recipe into: how many h it eats, and what everything else costs
function expand(r,h,d=0){let use=0,other=0,ok=true;
 r.m.forEach(([q,m])=>{if(m===h){use+=q;return}
  if(d<2&&usesRaw(m,h)){const sub=PRODUCT[m],y=sub.y||1,e=expand(sub,h,d+1);if(!e.ok)ok=false;use+=q*e.use/y;other+=q*e.other/y;return}
  const c=matCost(m);if(c.c==null)ok=false;else other+=q*c.c});
 return {use,other,ok}}
function rawBest(h){ // best recipe you can make from this raw mat, value per unit
 let best=null;
 A.recipes.forEach(r=>{if(!canMake(r)||!usesRaw(r.n,h))return;const one=sell(O(r));if(one==null)return;const s=one*(r.y||1);
  const e=expand(r,h);if(!e.ok||!e.use)return;
  const per=(s*AH_CUT-e.other)/e.use;if(!best||per>best.per)best={r,per,uses:e.use}});
 return best;
}
function renderRaw(){
 const RAW=cap(P.raw);
 const list=A.raw.map(h=>({h,raw:sell(h),best:rawBest(h)})).filter(x=>x.raw!=null||x.best);
 const rows=list.map(x=>{const craft=x.best&&(x.raw==null||x.best.per>x.raw*AH_CUT);
  return `<tr><td style="font-size:15px">${esc(x.h)}</td><td class="n">${money(x.raw)}</td><td class="soft">${x.best?esc(x.best.r.n)+(x.best.uses%1?'':` <span class="psub">(${x.best.uses} each)</span>`):'none you can make'}</td><td class="n" style="font-weight:700">${x.best?money(x.best.per):'—'}</td>
  <td class="n"><span class="verdict ${craft?'up':'pvp'}" style="border-color:currentColor">${craft?'CRAFT':'SELL RAW'}</span></td></tr>`}).join('');
 let plan=[],craftTotal=0,rawTotal=0;
 Object.entries(S.bags).forEach(([h,n])=>{n=+n||0;if(!n||!A.raw.includes(h))return;const raw=sell(h),b=rawBest(h);const rv=raw!=null?raw*AH_CUT*n:0;rawTotal+=rv;
  if(b&&(raw==null||b.per>raw*AH_CUT)){const k=Math.floor(n/b.uses);plan.push(`Craft <b>${k} ${esc(b.r.n)}</b> (uses ${k*b.uses} ${esc(h)})`);craftTotal+=k*b.uses*b.per+(n-k*b.uses)*(raw||0)*AH_CUT}
  else{plan.push(`Sell <b>${n} ${esc(h)}</b> raw`);craftTotal+=rv}});
 $('[data-p=raw]').innerHTML=`<h2>Craft or sell raw?</h2><p class="sub">For each ${P.raw}: is it worth more sold as-is, or turned into ${/^[aeiou]/.test(P.thing)?'an':'a'} ${P.thing} you can make? "Per ${P.raw} crafted" = the ${P.thing}'s profit after its other mats, split across the ${P.raws} it uses${PID==='tailoring'?' (counting the cloth inside any bolts)':''}.</p>
 <div class="grid2"><div class="box" style="overflow-x:auto"><table><thead><tr><th>${RAW.toUpperCase()}</th><th class="n">SELL RAW</th><th>BEST ${P.thing.toUpperCase()}</th><th class="n">PER ${P.raw.toUpperCase()} CRAFTED</th><th class="n">DO THIS</th></tr></thead><tbody>${rows||'<tr><td colspan="5" class="soft">No prices yet.</td></tr>'}</tbody></table></div>
 <div style="display:flex;flex-direction:column;gap:12px"><div class="side hl"><div class="lbl">MY BAGS</div><p class="sub" style="margin-bottom:8px">Type how many of each you're carrying.</p>
  <div class="bag">${A.raw.map(h=>`<label for="b-${esc(h)}">${esc(h)}</label><input id="b-${esc(h)}" data-bag="${esc(h)}" type="number" min="0" value="${S.bags[h]||''}" placeholder="0">`).join('')}</div></div>
  <div class="side" style="font-size:14px;line-height:1.7"><div class="lbl">BEST PLAN FOR THOSE</div>${plan.length?plan.join('<br>')+`<div style="margin-top:6px">Total: <b class="up">${money(craftTotal)}</b> vs <b>${money(rawTotal)}</b> selling everything raw</div>`:'<span class="soft">Fill in your bags above.</span>'}</div></div></div>`;
 document.querySelectorAll('[data-bag]').forEach(i=>i.onchange=()=>{const v=+i.value||0;if(v)S.bags[i.dataset.bag]=v;else delete S.bags[i.dataset.bag];store(K('bags'),S.bags);renderRaw()});
}

/* ---------- 5. caster food (cooking page) ----------
   15-minute Well Fed buffs with spell damage or healing. Buff values from buyboost.com's Forever food list
   (Spotted Yellowtail: metaforge, Sunrise Omelette: kingboost). Beta numbers, may change. */
const BUFFFOOD=[
 ['Baked Salmon','+28 spell damage','sd',28],['Spotted Yellowtail','+22 spell damage','sd',22],['Nightfin Soup','+22 spell damage','sd',22],
 ['Briny Seafood Stew','+14 spell damage','sd',14],['Sagefish Delight','+7 spell damage','sd',7],['Smoked Sagefish','+4 spell damage','sd',4],['Rainbow Fin Albacore','+1 spell damage','sd',1],
 ['Sunrise Omelette','+25 spell damage, +55 healing, +10 Stamina','both',25],
 ["Sage's Tea",'+44 healing','heal',44],['Sunny Tea','+33 healing','heal',33],['Lobster Stew','+28 healing','heal',28],['Triage Tea','+22 healing','heal',22],
 ['Root Tea','+11 healing','heal',11],['Royal Tea','+7 healing','heal',7],['Peace Tea','+2 healing','heal',2],
 // mana drinks: restore mana while you sit, then Well Fed with Spirit (numbers from the Forever item tooltips)
 ['Wicked Smoothie','restores 2,821 mana over 30s · +20 Spirit (Lv 45)','mana',20],['Spicy Smoothie','restores 1,915 mana over 30s · +15 Spirit (Lv 35)','mana',15],
 ['Calcified Smoothie','restores 1,344 mana · +10 Spirit (Lv 25)','mana',10],['Mrrggl Smrrthle','restores 835 mana · +5 Spirit (Lv 15)','mana',5],
 ['Slimy Smoothie','restores 436 mana · +3 Spirit (Lv 5)','mana',3],['Venomous Smoothie','restores 151 mana · +1 Spirit','mana',1],
 // bigger mana pool: Intellect Well Fed
 ['Bat Hachee','+20 Intellect (Lv 45)','int',20],['Soaring Pamplona','+20 Intellect (Lv 45)','int',20],['Prehistoric Pulled Raptor','+20 Intellect (Lv 45)','int',20],
 ['Runn Tum Tuber Surprise','+15 Intellect (Lv 35)','int',15],['Spiced Chili Crab','+10 Intellect (Lv 25)','int',10]];
const VENDOR_ONLY=n=>vendor(n)!=null;
// where an Alliance player learns each recipe (QuestieDB vendor spawns; newer Forever recipes from wow.gg / wow-professions)
const FOODSRC={
 'Baked Salmon':'Vendor: Vivianna, Feathermoon (Feralas) 31.3, 43.5','Lobster Stew':'Vendor: Vivianna, Feathermoon (Feralas) 31.3, 43.5',
 'Spotted Yellowtail':'Vendor: Gikkix, Steamwheedle Port (Tanaris) 66.6, 22.1','Nightfin Soup':'Vendor: Gikkix, Steamwheedle Port (Tanaris) 66.6, 22.1',
 'Sagefish Delight':'Vendor: Gloria Femmel, Lakeshire (Redridge) 21.6, 43.5 · or Kalsey Sanden, Three Corners (Redridge)',
 'Smoked Sagefish':'Vendor: Gloria Femmel, Lakeshire (Redridge) 21.6, 43.5 · or Erika Tate, Stormwind 78.5, 52.9',
 'Rainbow Fin Albacore':'Vendor: Catherine Leland, Stormwind 55.1, 69.8 · or Kriggon Talsone, Westfall 36.2, 90.2',
 'Briny Seafood Stew':'Cooking trainer at 200 (Stormwind: Stephen Ryback, Pig and Whistle ~78, 53)',
 'Sunny Tea':'Cooking trainer at 200 (Stormwind: Stephen Ryback, Pig and Whistle ~78, 53)',
 'Triage Tea':'Cooking trainer at 180 (Stormwind: Stephen Ryback, Pig and Whistle ~78, 53)',
 "Sage's Tea":'Cooking trainer at 250 (Stormwind: Stephen Ryback, Pig and Whistle ~78, 53)',
 'Root Tea':'Cooking trainer at 125 (Stormwind: Stephen Ryback, Pig and Whistle ~78, 53) · one site lists a drop from Torn Fin Oracles, Hillsbrad ~42, 69',
 'Royal Tea':'Drop: Windshear Geomancer, Stonetalon Mountains ~74, 59 (very rare, ~0.05%) · one site lists it at Kendor Kabonka, Stormwind 77.5, 52.7: check him first',
 'Peace Tea':'Drop: Frostmane Seer, Dun Morogh (troll camps ~42, 39)',
 'Sunrise Omelette':'No Forever source found yet, and none listed on the AH',
 'Venomous Smoothie':"Vendor: Kalsey Sanden, Three Corners (Redridge) · costs Merchant's Favor ×30",'Slimy Smoothie':"Vendor: Kalsey Sanden, Three Corners (Redridge) · costs Merchant's Favor ×30",'Mrrggl Smrrthle':"Vendor: Kalsey Sanden, Three Corners (Redridge) · costs Merchant's Favor ×30",
 'Calcified Smoothie':"Vendor: Kalsey Sanden, Three Corners (Redridge) · costs Merchant's Favor ×60",'Spicy Smoothie':"Vendor: Kalsey Sanden, Three Corners (Redridge) · costs Merchant's Favor ×60",'Wicked Smoothie':"Vendor: Kalsey Sanden, Three Corners (Redridge) · costs Merchant's Favor ×90"};
function foodCost(r,farm){let c=0,ok=true;const farmList=[];
 r.m.forEach(([q,n])=>{if(farm&&!VENDOR_ONLY(n)){farmList.push(q+'× '+n);return}
  const v=vendor(n),a=sell(n),one=v!=null?v:a;if(one==null)ok=false;else c+=q*one});
 const y=r.y||1;return {c:ok?c/y:null,farm:farmList}}


/* ---------- 5b. caster buffs (alchemy page) ----------
   Elixirs, flasks and potions for casters. Numbers are from the Forever item tooltips on Wowhead (pulled Nov 26). */
const BUFFALC=[
 ['Flask of Supreme Power','+150 spell damage · 2 hours, lasts through death','flask',150],['Flask of Distilled Wisdom','+2,000 max mana · 2 hours, lasts through death','flask',2000],
 ['Greater Arcane Elixir','+35 spell damage · 1 hour (Lv 47)','sd',35],['Arcane Elixir','+20 spell damage · 30 min (Lv 37)','sd',20],['Lesser Arcane Elixir','+15 spell damage · 30 min (Lv 25)','sd',15],['Minor Arcane Elixir','+5 spell damage · 30 min','sd',5],
 ['Elixir of Shadow Power','+40 shadow damage · 30 min (Lv 40)','school',40],['Elixir of Holy Power','+40 holy damage · 30 min (Lv 40)','school',40],['Elixir of Nature Power','+40 nature damage · 30 min (Lv 55)','school',40],
 ['Elixir of Frost Power','+15 frost damage · 30 min (Lv 28)','school',15],['Elixir of Fire Power','+10 fire damage · 30 min (Lv 18)','school',10],
 ["Greater Cleric's Elixir",'+40 healing · 30 min (Lv 55)','heal',40],["Cleric's Elixir",'+30 healing · 30 min (Lv 45)','heal',30],["Lesser Cleric's Elixir",'+20 healing · 30 min (Lv 25)','heal',20],["Minor Cleric's Elixir",'+10 healing · 30 min (Lv 5)','heal',10],
 ['Elixir of the Owl','+25 Intellect, +2% crit · 30 min (Lv 55)','int',25],['Elixir of Cunning','+25 Intellect, +25 Agility · 30 min (Lv 55)','int',25],['Elixir of Greater Intellect','+25 Intellect · 1 hour (Lv 37)','int',25],
 ['Elixir of the Sages','+18 Intellect, +18 Spirit · 1 hour (Lv 38)','int',18],['Elixir of Intellect','+10 Intellect · 30 min (Lv 45)','int',10],['Elixir of Lesser Intellect','+6 Intellect · 30 min (Lv 25)','int',6],['Elixir of Wisdom','+3 Intellect · 30 min (Lv 10)','int',3],
 ['Elixir of Sages','+25 Spirit, +2% crit · 30 min (Lv 55)','spi',25],['Elixir of the Whale','+25 Spirit, +2% crit · 30 min (Lv 55)','spi',25],['Elixir of Greater Spirit','+18 Spirit · 30 min (Lv 55)','spi',18],
 ['Elixir of Spirit','+10 Spirit · 30 min (Lv 45)','spi',10],['Elixir of Lesser Spirit','+6 Spirit · 30 min (Lv 25)','spi',6],['Elixir of Minor Spirit','+3 Spirit · 30 min (Lv 5)','spi',3],
 ['Greater Mageblood Elixir','20 mana per 5 sec · 30 min (Lv 55)','mp5',20],['Mageblood Elixir','12 mana per 5 sec · 1 hour (Lv 40)','mp5',12],['Elixir of Wicked Regeneration','10 mana + 9 health per 5 sec · 30 min (Lv 55)','mp5',10],
 ['Lesser Mageblood Elixir','6 mana per 5 sec · 30 min (Lv 25)','mp5',6],['Minor Mageblood Elixir','3 mana per 5 sec · 30 min (Lv 5)','mp5',3],
 ['Major Spellblasting Potion','+47 spell damage for 30 sec (Lv 55)','burst',47],['Superior Spellblasting Potion','+33 spell damage for 30 sec (Lv 45)','burst',33],['Greater Spellblasting Potion','+23 spell damage for 30 sec (Lv 35)','burst',23],
 ['Spellblasting Potion','+16 spell damage for 30 sec (Lv 25)','burst',16],['Lesser Spellblasting Potion','+11 spell damage for 30 sec (Lv 15)','burst',11],['Minor Spellblasting Potion','+7 spell damage for 30 sec (Lv 5)','burst',7],
 ["Major Mender's Potion",'+88 healing for 30 sec (Lv 55)','burst',88],["Superior Mender's Potion",'+62 healing for 30 sec (Lv 45)','burst',62],["Greater Mender's Potion",'+44 healing for 30 sec (Lv 35)','burst',44],
 ["Mender's Potion",'+31 healing for 30 sec (Lv 25)','burst',31],["Lesser Mender's Potion",'+20 healing for 30 sec (Lv 15)','burst',20],["Minor Mender's Potion",'+13 healing for 30 sec (Lv 5)','burst',13],
 ['Major Mana Potion','restores 1,350–2,250 mana (Lv 49)','mana',1800],['Superior Mana Potion','restores 900–1,500 mana (Lv 41)','mana',1200],['Greater Mana Potion','restores 700–900 mana (Lv 31)','mana',800],
 ['Mana Potion','restores 455–585 mana (Lv 22)','mana',520],['Lesser Mana Potion','restores 280–360 mana (Lv 14)','mana',320],['Minor Mana Potion','restores 140–180 mana (Lv 5)','mana',160],
 ['Greater Dreamless Sleep Potion','sleep 12 sec: restores 2,100 mana + health (Lv 55)','mana',2100],['Dreamless Sleep Potion','sleep 12 sec: restores 1,200 mana + health (Lv 35)','mana',1200],
 ['Major Rejuvenation Potion','restores 1,440–1,760 mana + health (Lv 50)','mana',1600],['Minor Rejuvenation Potion','restores 90–150 mana + health (Lv 5)','mana',120]];
const ALCID={"Flask of Supreme Power":13512,"Flask of Distilled Wisdom":13511,"Greater Arcane Elixir":13454,"Arcane Elixir":9155,"Lesser Arcane Elixir":250342,"Minor Arcane Elixir":247754,"Elixir of Shadow Power":9264,"Elixir of Holy Power":21546,"Elixir of Nature Power":250343,"Elixir of Frost Power":17708,"Elixir of Fire Power":6373,"Greater Cleric's Elixir":250333,"Cleric's Elixir":250332,"Lesser Cleric's Elixir":250331,"Minor Cleric's Elixir":250330,"Elixir of the Owl":250337,"Elixir of Cunning":250328,"Elixir of Greater Intellect":9179,"Elixir of the Sages":13447,"Elixir of Intellect":250354,"Elixir of Lesser Intellect":250353,"Elixir of Wisdom":3383,"Elixir of Sages":250338,"Elixir of the Whale":250348,"Elixir of Greater Spirit":250347,"Elixir of Spirit":250346,"Elixir of Lesser Spirit":250345,"Elixir of Minor Spirit":250344,"Greater Mageblood Elixir":250341,"Mageblood Elixir":20007,"Elixir of Wicked Regeneration":250336,"Lesser Mageblood Elixir":250340,"Minor Mageblood Elixir":250339,"Major Spellblasting Potion":250937,"Superior Spellblasting Potion":250936,"Greater Spellblasting Potion":250935,"Spellblasting Potion":250934,"Lesser Spellblasting Potion":250933,"Minor Spellblasting Potion":250932,"Major Mender's Potion":250949,"Superior Mender's Potion":250948,"Greater Mender's Potion":250947,"Mender's Potion":250946,"Lesser Mender's Potion":250945,"Minor Mender's Potion":250944,"Major Mana Potion":13444,"Superior Mana Potion":13443,"Greater Mana Potion":6149,"Mana Potion":3827,"Lesser Mana Potion":3385,"Minor Mana Potion":2455,"Greater Dreamless Sleep Potion":20002,"Dreamless Sleep Potion":12190,"Major Rejuvenation Potion":18253,"Minor Rejuvenation Potion":2456};
const HERBID={"Arthas' Tears":8836,"Black Lotus":13468,"Blindweed":8839,"Briarthorn":2450,"Bruiseweed":2453,"Crystal Vial":8925,"Dreamfoil":13463,"Earthroot":2449,"Empty Vial":3371,"Fadeleaf":3818,"Fire Oil":6371,"Firebloom":4625,"Ghost Mushroom":8845,"Golden Sansam":13464,"Goldthorn":3821,"Grave Moss":3369,"Gromsblood":8846,"Heart of the Wild":10286,"Icecap":13467,"Imbued Vial":18256,"Khadgar's Whisker":3358,"Kingsblood":3356,"Leaded Vial":3372,"Liferoot":3357,"Mageroyal":785,"Mountain Silversage":13465,"Peacebloom":2447,"Plaguebloom":13466,"Purple Lotus":8831,"Silverleaf":765,"Stranglekelp":3820,"Sungrass":8838,"Wild Steelbloom":3355,"Wintersbite":3819};
const HERBFARM={"Peacebloom":"Elwynn Forest, Dun Morogh, Westfall (starter zones)","Silverleaf":"Elwynn Forest, Dun Morogh, Westfall (starter zones)","Earthroot":"Elwynn, Dun Morogh, Loch Modan, Westfall (hill bases)",
 "Mageroyal":"Westfall, Loch Modan, Redridge, Darkshore","Briarthorn":"Redridge, Loch Modan, Darkshore, Wetlands","Bruiseweed":"Redridge, Wetlands, Hillsbrad, Ashenvale",
 "Stranglekelp":"Underwater along coasts: Westfall, Wetlands, Darkshore, Hillsbrad","Wild Steelbloom":"Arathi Highlands, Wetlands, Hillsbrad, Stonetalon (hills + mountains)",
 "Kingsblood":"Hillsbrad, Arathi, Duskwood, Wetlands, Ashenvale","Liferoot":"Along rivers + lakes: Wetlands, Arathi, Hillsbrad, Stranglethorn","Grave Moss":"Graveyards: Duskwood (Raven Hill), Desolace Kodo Graveyard",
 "Fadeleaf":"Arathi, Stranglethorn, Swamp of Sorrows, Dustwallow (shady spots)","Goldthorn":"Stranglethorn, Arathi, Dustwallow, Badlands (hillsides)","Khadgar's Whisker":"Arathi, Stranglethorn, Hinterlands, Swamp of Sorrows",
 "Wintersbite":"Alterac Mountains only (snowy hills near Strahnbrad + Ruins of Alterac)","Firebloom":"Searing Gorge, Badlands, Tanaris, Blasted Lands","Purple Lotus":"Tanaris, Feralas, Hinterlands, Azshara (near ruins)",
 "Arthas' Tears":"Western + Eastern Plaguelands, Felwood","Sungrass":"Hinterlands, Feralas, Azshara, Un'Goro, Felwood","Blindweed":"Swamp of Sorrows, Un'Goro Crater (swampy water edges)",
 "Ghost Mushroom":"Caves: Hinterlands (Jintha'Alor, Skulk Rock), Maraudon, Swamp of Sorrows","Gromsblood":"Desolace, Blasted Lands, Felwood, Ashenvale (Demon Fall Canyon)",
 "Golden Sansam":"Burning Steppes, Un'Goro, Felwood, Feralas, Azshara","Dreamfoil":"Un'Goro, Felwood, Azshara, Silithus","Mountain Silversage":"Winterspring, Un'Goro, Azshara, Burning Steppes (mountain sides)",
 "Plaguebloom":"Western + Eastern Plaguelands, Felwood","Icecap":"Winterspring only","Black Lotus":"Rare spawn in Burning Steppes, Eastern Plaguelands, Silithus, Winterspring",
 "Heart of the Wild":"Drops from wildkin, satyrs + Timbermaw furbolgs in Felwood/Winterspring","Fire Oil":"Make it: 2 Firefin Snapper (fishing, Stranglethorn/Hillsbrad coasts) + an Empty Vial"};
const VIALWHERE={'Empty Vial':'Alchemy supply vendor in any city or most trade goods sellers','Leaded Vial':'Alchemy supply vendor in any city or most trade goods sellers','Crystal Vial':'Alchemy supply vendor in any city or most trade goods sellers','Imbued Vial':'Alchemy supply vendor in Stormwind, Ironforge or Darnassus (needs Alchemy 275)'};
// item ids (Forever) for icons + hover tooltips, pulled live from Wowhead's tooltip service and cached in this browser
const FOODID={"Baked Salmon": 13935, "Spotted Yellowtail": 6887, "Nightfin Soup": 13931, "Briny Seafood Stew": 274971, "Sagefish Delight": 21217, "Smoked Sagefish": 21072, "Rainbow Fin Albacore": 5095, "Sunrise Omelette": 238639, "Sage's Tea": 249870, "Sunny Tea": 249869, "Lobster Stew": 13933, "Triage Tea": 249868, "Root Tea": 249867, "Royal Tea": 249866, "Peace Tea": 249865, "Wicked Smoothie": 249876, "Spicy Smoothie": 249875, "Calcified Smoothie": 249874, "Mrrggl Smrrthle": 249873, "Slimy Smoothie": 249872, "Venomous Smoothie": 249871, "Bat Hachee": 250067, "Soaring Pamplona": 250066, "Prehistoric Pulled Raptor": 250075, "Runn Tum Tuber Surprise": 18254, "Spiced Chili Crab": 12216};
const VENDWHERE={'Mild Spices':'Cooking supplies vendor (any city, e.g. Stormwind Trade District, Ironforge Great Forge) or general goods traders',
 'Hot Spices':'Cooking supplies vendor (any city) or general goods traders','Soothing Spices':'Cooking supplies vendor (any city) or general goods traders',
 'Refreshing Spring Water':'Any innkeeper or food & drink vendor','Ice Cold Milk':'Any innkeeper or food & drink vendor','Melon Juice':'Any innkeeper or food & drink vendor',
 'Moonberry Juice':'Innkeepers in Lv 30+ towns (e.g. Southshore, Theramore, Refuge Pointe)','Sweet Nectar':'Innkeepers in Lv 20+ towns (e.g. Darkshire, Menethil, Southshore)',
 'Morning Glory Dew':'Innkeepers in Lv 40+ towns (e.g. Gadgetzan, Feathermoon, Aerie Peak, Everlook)'};
const vendLine=m=>{const p=vendor(m);return `Vendor: ${p!=null?money(p)+' each · ':''}${VENDWHERE[m]||'any cooking supplies seller or innkeeper'}`};
const MATID={"Buzzard Wing": 3404, "Darkclaw Lobster": 13888, "Fadeleaf": 3818, "Giant Egg": 12207, "Holy Salts": 239016, "Hot Spices": 2692, "Ice Cold Milk": 1179, "Large Fang": 5637, "Liferoot": 3357, "Mageroyal": 785, "Meaty Bat Wing": 12223, "Melon Juice": 1205, "Mild Spices": 2678, "Moonberry Juice": 1645, "Morning Glory Dew": 8766, "Mountain Silversage": 13465, "Murloc Eye": 730, "Murloc Fin": 1468, "Peacebloom": 2447, "Raptor Flesh": 12184, "Raw Greater Sagefish": 21153, "Raw Nightfin Snapper": 13759, "Raw Rainbow Fin Albacore": 6361, "Raw Sagefish": 21071, "Raw Spotted Yellowtail": 4603, "Raw Whitescale Salmon": 13889, "Refreshing Spring Water": 159, "Runn Tum Tuber": 18255, "Small Flame Sac": 4402, "Small Venom Sac": 1475, "Soothing Spices": 3713, "Spider Ichor": 3174, "Sungrass": 8838, "Sweet Nectar": 1708, "Tender Crab Meat": 12206, "Wicked Claw": 8146};
const MATFARM={"Buzzard Wing": "Searing Rocs in Tanaris (44% drop) · also Dread Swoops/Flyers in Desolace", "Darkclaw Lobster": "Fishing in Azshara (about half your catches) · also the Feralas coast", "Fadeleaf": "Herb: Dustwallow Marsh · also Swamp of Sorrows, Stranglethorn, Arathi", "Giant Egg": "Ironbeak Screechers in Felwood (48% drop) · or the owls in Winterspring", "Large Fang": "Any beast Lv 27-40: Swamp Jaguars in Swamp of Sorrows (13%), Dustwallow, Stranglethorn", "Liferoot": "Herb along rivers and lakes: Stranglethorn, Wetlands, Arathi", "Mageroyal": "Herb: Silverpine Forest · also Westfall, Redridge, Wetlands", "Meaty Bat Wing": "Vile Bats in Shadowfang Keep (45% drop)", "Murloc Eye": "Murlocs Lv 12-25: Westfall coast, Wetlands (Bluegills), Redridge", "Murloc Fin": "Murloc Minor Oracles on the Westfall coast (77% drop) · or Bluegill murlocs in Wetlands", "Peacebloom": "Herb in every starting zone (Elwynn, Dun Morogh, Teldrassil)", "Raptor Flesh": "Bloodfen Scytheclaws in Dustwallow Marsh (53% drop)", "Raw Greater Sagefish": "Fishing in Alterac Mountains · also Arathi Highlands", "Raw Nightfin Snapper": "Fishing at night (6 pm to 6 am server time): Feralas, Felwood, Hinterlands, Eastern Plaguelands", "Raw Rainbow Fin Albacore": "Coastal fishing: Westfall, Darkshore, Wetlands", "Raw Sagefish": "Fishing in lakes: Silverpine, Redridge (Lakeshire), Loch Modan", "Raw Spotted Yellowtail": "Coastal fishing: Dustwallow Marsh (almost every catch), Tanaris, Feralas", "Raw Whitescale Salmon": "Fishing in Deadwind Pass, Stranglethorn rivers or Feralas", "Runn Tum Tuber": "Dire Maul East: Pusillin (9%) and the tuber patches inside", "Small Flame Sac": "Jade, the rare dragon in Swamp of Sorrows (16%) · Eldreth Darters in Dire Maul (15%) · easier to buy", "Small Venom Sac": "Scorpids and venomous spiders, best is Corrupted Scorpids in Durotar (11%) · easier to buy", "Spider Ichor": "Spiders Lv 15-25: Pygmy Venom Web Spiders in Duskwood, Deepmoss spiders in Stonetalon", "Sungrass": "Herb: Feralas · also Hinterlands, Azshara", "Tender Crab Meat": "Monstrous Crawlers in Swamp of Sorrows (38% drop)", "Wicked Claw": "Any beast Lv 37-59: Winterspring, Eastern Plaguelands, Tanaris", "Mountain Silversage": "Herb: Winterspring · also Felwood, Un'Goro", "Holy Salts": "No farm spot found yet"};
const FTT={};const QCOL=['#9d9d9d','#fff','#1eff00','#0070dd','#a335ee','#ff8000'];
function fttParse(html){const t=String(html).replace(/<br\s*\/?>/gi,'\n').replace(/<\/(tr|div|td|th|table|p)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
 return t.split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean).filter(x=>!/^Sell Price/.test(x)).slice(0,14)}
function fttPaint(id){const d=FTT[id];if(!d)return;document.querySelectorAll(`[data-fid="${id}"]`).forEach(el=>{
 el.querySelector('.fic').innerHTML=d.icon?`<img src="https://wow.zamimg.com/images/wow/icons/medium/${d.icon}.jpg" alt="" loading="lazy" onerror="this.remove()">`:'🍲';
 el.querySelector('.fic').style.borderColor=QCOL[d.q]||'#444';
 const fx=el.dataset.farm?`<div class="farm">📍 ${esc(el.dataset.farm)}</div>`:'';el.querySelector('.ftip').innerHTML=d.lines.map((l,i)=>`<div class="${i===0?'t':/^(Use|Equip):/.test(l)?'u':/^Requires/.test(l)?'r':''}" ${i===0?`style="color:${QCOL[d.q]||'#fff'}"`:''}>${esc(l)}</div>`).join('')+fx+`<a href="https://www.wowhead.com/forever/item=${id}" target="_blank" rel="noopener">wowhead ↗</a>`})}
function fttLoad(id){if(FTT[id]){fttPaint(id);return}
 try{const c=JSON.parse(localStorage.getItem('ftt-'+id)||'null');if(c&&Date.now()-c.at<7*864e5){FTT[id]=c;fttPaint(id);return}}catch(e){}
 fetch('https://nether.wowhead.com/forever/tooltip/item/'+id).then(r=>r.json()).then(j=>{if(!j||!j.tooltip)return;FTT[id]={icon:j.icon,q:j.quality,lines:fttParse(j.tooltip),at:Date.now()};try{localStorage.setItem('ftt-'+id,JSON.stringify(FTT[id]))}catch(e){};fttPaint(id)}).catch(()=>{})}
const itemChip=(n,id,label,extra)=>`<span class="fitem" data-fid="${id}" tabindex="0"><span class="fic">${PID==='alchemy'?'🌿':'🍲'}</span>${label}<span class="ftip"><div class="t">${esc(n)}</div><div class="r">loading…</div></span>${extra||''}</span>`;
const foodName=n=>{const id=FOODID[n];return id?`<span class="fitem" data-fid="${id}" tabindex="0"><span class="fic">🍲</span><span style="font-weight:700">${esc(n)}</span><span class="ftip"><div class="t">${esc(n)}</div><div class="r">loading…</div></span></span>`:`<span style="font-weight:700">${esc(n)}</span>`};
const ALCINTRO=`Every elixir, flask and potion that helps a caster: spell damage, healing, Intellect, Spirit, mana regen and mana refills, sorted however you like. You can have one Battle elixir (spell damage) and one Guardian elixir (Int/Spirit/mana regen) at once, or one flask instead. Compare buying one ready-made, brewing it with bought herbs, or brewing it with herbs you pick yourself (you only pay for vials and other vendor stuff). Costs are per potion.`;
const ALCNOTE=`Prices in green = you'd make money brewing it that way and selling it on the AH (after the 5% cut); red = you'd lose money. Recipe spots are for Alliance. Numbers are from the Forever tooltips, so hover a potion to double-check. Elixir of Sages and Elixir of the Whale show the same tooltip right now (+25 Spirit, +2% crit), which may be a Forever data mix-up. Burst potions share the 2-min potion cooldown with mana potions. Flasks need Alchemy 300 and a Black Lotus.`;
function renderFood(){
 const el=$('[data-p=food]');if(!el)return;const ALC=PID==='alchemy';
 const LIST=ALC?BUFFALC:BUFFFOOD,IDM=ALC?ALCID:FOODID,MID=ALC?HERBID:MATID,MF=ALC?HERBFARM:MATFARM,SRCM=ALC?{'Flask of Supreme Power':'Recipe: rare dungeon/raid drop (check the AH for the recipe)','Flask of Distilled Wisdom':'Recipe: rare dungeon/raid drop (check the AH for the recipe)'}:FOODSRC,PN=ALC?'Alchemy':'Cooking',VB=ALC?'brew':'cook';
 const vLine=m=>ALC?`Vendor: ${vendor(m)!=null?money(vendor(m))+' each · ':''}${VIALWHERE[m]||'alchemy supply vendor'}`:vendLine(m);
 const fName=n=>{const id=IDM[n];return id?`<span class="fitem" data-fid="${id}" tabindex="0"><span class="fic">${ALC?'🧪':'🍲'}</span><span style="font-weight:700">${esc(n)}</span><span class="ftip"><div class="t">${esc(n)}</div><div class="r">loading…</div></span></span>`:`<span style="font-weight:700">${esc(n)}</span>`};
 const groups=ALC?[['flask','Flasks: 2 hours, survive death'],['sd','Spell damage (all schools)'],['school','One school of spell damage'],['heal','Healing'],['int','Intellect: bigger mana pool'],['spi','Spirit: mana regen out of casting'],['mp5','Mana per 5: regen while casting'],['burst','30-second burst potions (no elixir slot, potion cooldown)'],['mana','Mana restore potions']]:[['sd','Spell damage'],['both','Spell damage + healing'],['heal','Healing (teas also restore mana while you drink)'],['mana','Mana drinks: restore mana + Well Fed Spirit'],['int','Intellect: bigger mana pool']];
 const FS=load(K(ALC?'buffsort':'foodsort'),{by:'buff',grp:'all',dir:-1});
 // numbers to sort by, per food
 const num=n=>{const r=RECIPE[n];if(!r)return {};const buy=foodCost(r,false),farm=foodCost(r,true),ah=sell(n);const f=LIST.find(x=>x[0]===n);
  const lv=+((/Lv (\d+)/.exec(f[1])||[])[1]||0);
  return {buff:f[3],ah,buy:buy.c,farm:farm.c,profit:ah!=null&&buy.c!=null?ah*AH_CUT-buy.c:null,profitf:ah!=null&&farm.c!=null?ah*AH_CUT-farm.c:null,skill:r.sk,lv,
   save:ah!=null&&farm.c!=null?ah-farm.c:null,name:n}};
 const SORTS=[['buff','Strongest buff'],['ah','Cheapest on the AH'],['buy',`Cheapest to ${VB} (buying mats)`],['farm',`Cheapest to ${VB} (farming mats)`],['profit',`Most profit: buy mats, ${VB}, sell`],['profitf',`Most profit: farm mats, ${VB}, sell`],['skill',PN+' skill needed'],['lv','Level to use'],['name','Name (A-Z)']];
 const LOWFIRST={ah:1,buy:1,farm:1,skill:1,lv:1,name:1};
 const order=list=>{const by=FS.by;const k=list.map(f=>[f,num(f[0])[by]]);const dir=(LOWFIRST[by]?1:-1)*(FS.dir===1?-1:1);
  k.sort((a,b)=>{const x=a[1],y=b[1];if(x==null&&y==null)return 0;if(x==null)return 1;if(y==null)return -1;return (typeof x==='string'?x.localeCompare(y):x-y)*dir});return k.map(z=>z[0])};
 const rows=g=>order(LIST.filter(f=>g==='*'||f[2]===g)).map(([n,buff])=>{const r=RECIPE[n];if(!r)return '';
  const buy=foodCost(r,false),farm=foodCost(r,true),ah=sell(n);
  const pr=ah!=null&&buy.c!=null?ah*AH_CUT-buy.c:null;const pc=pr==null?'':pr>=0?'up':'down';
  const pf=ah!=null&&farm.c!=null?ah*AH_CUT-farm.c:null;const fc=pf==null?'':pf>=0?'up':'down';
  return `<tr><td style="font-size:15px">${fName(n)}<div class="psub">${PN} ${r.sk}${canMake(r)?'':' · you need '+r.sk}</div><div class="psub">📍 ${esc(SRCM[n]||r.src||'Trainer')}</div>
   <div class="ingr">${r.m.map(([q,m])=>{const id=MID[m];const v=VENDOR_ONLY(m);const farm=v?vLine(m):(MF[m]||'');const vp=v?vendor(m):null;const lab=`<span class="mq">${q}×</span><span>${esc(m)}</span>${vp!=null?`<span class="vp">🛒 ${money(vp*q)}</span>`:''}`;
    return id?`<span class="mchip ${v?'v':''}" title="${esc(farm)}">${itemChip(m,id,lab).replace('data-fid=','data-farm="'+esc(farm)+'" data-fid=')}</span>`:`<span class="mchip ${v?'v':''}" title="${esc(farm)}">${lab}</span>`}).join('')}</div>
   ${r.m.map(([q,m])=>VENDOR_ONLY(m)?`<div class="psub farmln">🛒 <b>${esc(m)}:</b> ${esc(vLine(m))}${q>1?` (you need ${q}, ${money(vendor(m)*q)})`:''}</div>`:MF[m]?`<div class="psub farmln">🌿 <b>${esc(m)}:</b> ${esc(MF[m])}</div>`:'').join('')}
   ${pr!=null?`<div class="psub">Buy mats, ${VB} &amp; sell: <b class="${pc}">${pr>=0?'+':''}${money(pr)}</b> each</div>`:''}</td>
   <td>${esc(buff)}</td>
   <td class="n">${money(ah)}${qtyOf(n)!=null?`<div class="psub">${qtyOf(n)} on AH</div>`:''}</td>
   <td class="n ${pc}">${money(buy.c)}</td>
   <td class="n ${fc}" style="font-weight:700">${money(farm.c)}<div class="psub">${farm.farm.length?'farm: '+farm.farm.map(esc).join(', '):'all vendor'}</div></td></tr>`}).join('');
 el.innerHTML=`<h2>${ALC?'Caster buffs: elixirs, flasks &amp; mana potions':'Caster food: spell damage, healing &amp; mana'}</h2>
 <p class="sub">${ALC?ALCINTRO:`Every 15-minute Well Fed buff with spell damage, healing, Spirit or Intellect (any level), sorted however you like. The smoothies and teas are drinks: they refill your mana while you sit and then give Well Fed, so they replace water. Compare buying one ready-made, cooking it with bought mats, or cooking it with mats you fish/gather yourself (you only pay for the vendor stuff). Costs are per piece of food.`}</p>
 <div class="fsort"><label class="small">Sort by <select id="fsBy">${SORTS.map(([k,t])=>`<option value="${k}" ${FS.by===k?'selected':''}>${t}</option>`).join('')}</select></label>
  <button class="chip" id="fsDir" title="Flip the order">${FS.dir===1?'⇅ flipped':'⇅ best first'}</button>
  <span class="small" style="margin-left:6px">Show</span>${(ALC?[['all','All, by buff type'],['flat','All in one list'],['flask','Flasks'],['sd','Spell damage'],['school','One school'],['heal','Healing'],['int','Intellect'],['spi','Spirit'],['mp5','MP5'],['burst','Burst potions'],['mana','Mana potions']]:[['all','All, by buff type'],['flat','All in one list'],['sd','Spell damage'],['heal','Healing'],['mana','Mana'],['int','Intellect']]).map(([k,t])=>`<button class="chip" data-fg="${k}" aria-pressed="${FS.grp===k}">${t}</button>`).join('')}</div>
 ${(FS.grp==='flat'?[['*',ALC?'All caster buffs':'All caster food']]:groups.filter(([g])=>FS.grp==='all'||g===FS.grp||(FS.grp==='sd'&&g==='both')||(FS.grp==='heal'&&g==='both'))).map(([g,t])=>`<div class="lbl" style="margin:14px 0 6px">${t.toUpperCase()}</div><div class="box" style="overflow-x:auto"><table><thead><tr><th>${ALC?'POTION':'FOOD'}</th><th>${ALC?'BUFF':'BUFF (15 MIN)'}</th><th class="n">BUY IT ON AH</th><th class="n">${ALC?'BREW':'COOK'} · BUY MATS</th><th class="n">${ALC?'BREW':'COOK'} · FARM MATS</th></tr></thead><tbody>${rows(g)}</tbody></table></div>`).join('')}
 <div class="note">${ALC?ALCNOTE:`Prices in green = you'd make money cooking it that way and selling it on the AH (after the 5% cut); red = you'd lose money. Recipe spots are for Alliance. One food buff at a time: a new Well Fed replaces the old one. Buff numbers are from the Forever beta and may have changed, so check the tooltip. Sunrise Omelette's numbers come from one source only. In Forever, Nightfin Soup and the Sagefish foods give spell damage instead of the old mana regen. Smoothie recipes cost Merchant's Favor (from Waylaid Crates), not gold. Hover a food for its tooltip.`}</div>`;
 const sv=()=>{store(K(ALC?'buffsort':'foodsort'),FS);renderFood()};
 $('#fsBy').onchange=e=>{FS.by=e.target.value;FS.dir=-1;sv()};$('#fsDir').onclick=()=>{FS.dir=FS.dir===1?-1:1;sv()};
 el.querySelectorAll('[data-fg]').forEach(b=>b.onclick=()=>{FS.grp=b.dataset.fg;sv()});
 LIST.forEach(([n])=>{IDM[n]&&fttLoad(IDM[n]);const r=RECIPE[n];r&&r.m.forEach(([,m])=>MID[m]&&fttLoad(MID[m]))});
}

/* ---------- 4. shopping list ---------- */
function renderShop(){
 const picks=S.shop.filter(([n])=>RECIPE[n]);const need={};let cost=0,rev=0,ok=true;
 picks.forEach(([n,k])=>{const x=calc(RECIPE[n]);if(x.s!=null)rev+=x.s*AH_CUT*k;else ok=false;
  RECIPE[n].m.forEach(([q,m])=>{need[m]=(need[m]||0)+q*k})});
 const matRows=Object.entries(need).sort((a,b)=>a[0].localeCompare(b[0])).map(([m,q])=>{const c=matCost(m);if(c.c!=null)cost+=c.c*q;else ok=false;const done=S.bought[m];
  return `<div class="mats ${done?'done':''}"><input type="checkbox" data-bought="${esc(m)}" ${done?'checked':''} aria-label="Bought ${esc(m)}"><span>${esc(m)}</span><span class="n" style="text-align:right">×${q}</span><span class="soft" style="text-align:right">${c.c!=null?money(c.c)+(c.how==='vendor'?' (vendor)':''):'no price'}</span><span style="text-align:right">${c.c!=null?money(c.c*q):'—'}</span></div>`}).join('');
 const opts=A.recipes.filter(r=>!picks.some(([n])=>n===r.n)).map(r=>`<option>${esc(r.n)}</option>`).join('');
 $('[data-p=shop]').innerHTML=`<h2>Shopping list</h2><p class="sub">Pick what you want to craft and how many. It adds up the mats, what they cost right now, and what you'll make.</p>
 <div class="grid2b"><div class="side"><div class="lbl" style="padding-top:2px">I WANT TO CRAFT</div>
 ${picks.map(([n,k],i)=>{const x=calc(RECIPE[n]);return `<div class="pick"><div><div style="font-size:15px">${esc(n)}</div><div class="psub">profit ${money(x.profit)} each</div></div>
  <div class="step"><button data-dq="${i}" data-d="-1" aria-label="Fewer">−</button><span>${k}</span><button data-dq="${i}" data-d="1" aria-label="More">+</button></div><button class="ghostbtn" data-rm="${i}">Remove</button></div>`}).join('')}
 <label class="fld" style="margin-top:12px"><select id="add" style="flex:1"><option value="">+ Add ${/^[aeiou]/.test(P.thing)?'an':'a'} ${P.thing}…</option>${opts}</select></label>
 <div class="tot"><div><small>MATS COST</small><b>${money(cost)}</b></div><div><small>SELLS FOR</small><b>${money(rev)}</b></div><div class="hl"><small>PROFIT</small><b class="${rev-cost>=0?'up':'down'}">${money(rev-cost)}</b></div></div>
 ${ok?'':'<div class="note">Some prices are missing, so the totals are incomplete.</div>'}</div>
 <div class="side"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px"><span class="lbl">MATS TO BUY</span><button class="btn" id="copy">Copy list</button></div>
 <div class="mats h"><span></span><span>ITEM</span><span style="text-align:right">QTY</span><span style="text-align:right">EACH</span><span style="text-align:right">TOTAL</span></div>${matRows||`<div class="note">Add ${/^[aeiou]/.test(P.thing)?'an':'a'} ${P.thing} to see what to buy.</div>`}
 <div class="note">Tick things off as you buy them. "Copy list" copies it as text you can paste anywhere.</div></div></div>`;
 document.querySelectorAll('[data-dq]').forEach(b=>b.onclick=()=>{const p=S.shop[+b.dataset.dq];p[1]=Math.max(1,p[1]+ +b.dataset.d);store(K('shop'),S.shop);renderShop()});
 document.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{S.shop.splice(+b.dataset.rm,1);store(K('shop'),S.shop);renderShop()});
 $('#add').onchange=e=>{if(e.target.value){S.shop.push([e.target.value,1]);store(K('shop'),S.shop);renderShop()}};
 document.querySelectorAll('[data-bought]').forEach(c=>c.onchange=()=>{if(c.checked)S.bought[c.dataset.bought]=1;else delete S.bought[c.dataset.bought];store(K('bought'),S.bought);renderShop()});
 $('#copy').onclick=()=>{const txt=Object.entries(need).map(([m,q])=>`${m} x${q}`).join('\n');navigator.clipboard&&navigator.clipboard.writeText(txt).then(()=>{$('#copy').textContent='Copied!';setTimeout(()=>{const b=$('#copy');if(b)b.textContent='Copy list'},1200)})};
}

/* ---------- shell ---------- */
function ago(t){const m=Math.round((Date.now()/1000-t)/60);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' hr ago':Math.round(m/1440)+' days ago'}
function header(){
 const f=$('#freshness'),w=$('#waiting');
 if(!PR){f.innerHTML='<span class="dot none"></span>No prices yet';w.hidden=false;
  w.innerHTML='<b>Waiting for the first hourly price update.</b> Prices fill in every hour on their own. Recipes and mats already work below.';return}
 const age=(Date.now()/1000-PR.updated)/60;
 f.innerHTML=PR.synced?`<span class="dot ${age>130?'old':''}"></span>Prices from your addon sync ${ago(PR.updated)}`
  :`<span class="dot ${age>130?'old':''}"></span>Updated ${ago(PR.updated)} · every hour · ${esc(PR.realm||'')} · <a href="https://ahledger.com/" target="_blank" rel="noopener">Prices from AHledger</a>`;
 w.hidden=!PR.synced;if(PR.synced)w.innerHTML='<b>Using prices from your last addon sync</b> until the hourly prices are set up.';
}
function shell(){
 document.title=P.name+' · Workshop · Hearthbound';$('#plogo').innerHTML=P.logo;$('#skLbl').textContent='My '+P.name.toLowerCase();
 document.querySelectorAll('[data-prof]').forEach(b=>{b.setAttribute('aria-selected',b.dataset.prof===PID||(!PROFS[PID]&&b.dataset.prof==='alchemy'));b.onclick=()=>{location.search='?p='+b.dataset.prof}});
}
{const ft=document.querySelector('.tab[data-t=food]');if(ft){ft.hidden=!(PID==='cooking'||PID==='alchemy');ft.textContent=PID==='alchemy'?'Caster buffs':'Caster food'}}
shell();
function renderAll(){header();renderTop();renderProfit();renderRaw();renderShop();if(PID==='cooking'||PID==='alchemy')renderFood()}
function showTab(t){S.tab=t;store(K('tab'),t);document.querySelectorAll('.tab').forEach(b=>b.setAttribute('aria-selected',b.dataset.t===t));document.querySelectorAll('[data-p]').forEach(p=>p.hidden=p.dataset.p!==t)}
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>showTab(b.dataset.t));
const getJSON=u=>fetch(u+'?v='+Date.now()).then(r=>r.ok?r.json():null).catch(()=>null);

// ---- who makes what (main = Brownie, alt = lv 19) ----
const SETUP_NOTE={
 tailoring:"<b>Brownie levels this.</b> Runecloth drops all over the 50-60 zones, so turn it into bolts as you go. Goals: <b>Nethergeld Cuffs</b> (Holy BiS wrist, Tailoring 205) and <b>Truefaith Vestments</b> (Holy BiS chest, Tailoring 295 + the pattern from Balnazzar in Stratholme). Both bind on pickup, so only Brownie can make them. Mooncloth pieces and Swarmtender's Footpads bind on equip.",
 alchemy:"<b>Your alt makes these now.</b> At Lv 19 it can only pick low-level herbs, so buy the higher herbs on the AH until it levels up. Potions, elixirs and flasks can all be mailed to Brownie.",
 cooking:"<b>Brownie:</b> Cooking 256. Caster food for dungeons and raids is in the Caster food tab.",
};
function setupStrip(){
 if(document.getElementById('setup'))return;
 const d=document.createElement('div');d.id='setup';d.className='setup';
 d.innerHTML=`<div class="who"><span class="wl">BROWNIE · LV 50 PRIEST</span><span class="pf on">🧵 Tailoring</span><span class="pf on">✨ Enchanting</span><span class="pf">🍳 Cooking</span><span class="pf">🎣 Fishing</span></div>
 <div class="who"><span class="wl">YOUR ALT · LV 19</span><span class="pf on">🧪 Alchemy</span><span class="pf on">🌿 Herbalism</span></div>
 ${SETUP_NOTE[PID]?`<div class="sn">${SETUP_NOTE[PID]}</div>`:''}
 ${PID==='tailoring'?'<div class="sn"><b>Enchanting (Brownie):</b> disenchant the soulbound greens and blues from your own dungeon runs (they can\'t be mailed) and enchant your own gear. The <a href="disenchant.html">Disenchant</a> page shows what\'s worth breaking down.</div>':''}`;
 const top=document.querySelector('.app .top');top&&top.after(d);
}
setupStrip();
const OTHER=Object.keys(PROFS).filter(k=>k!==PID&&PROFS[k]);
Promise.all([getJSON(P.file),getJSON('data/prices.json'),getJSON('data/history.json'),getJSON('data/status.json'),...OTHER.map(k=>getJSON(PROFS[k].file))]).then(([a,p,h,st,...others])=>{
 A=a;A.raw=A.raw||A.herbs||[];RAWS[PID]=A.raw;A.recipes.forEach(r=>{r.prof=PID;RECIPE[r.n]=r;if(!PRODUCT[O(r)])PRODUCT[O(r)]=r});
 // other professions' recipes: so a potion or bolt used as a component can be "made yourself"
 others.forEach((d,i)=>{if(!d)return;const id=OTHER[i];RAWS[id]=d.raw||d.herbs||[];d.recipes.forEach(r=>{r.prof=id;if(!PRODUCT[O(r)])PRODUCT[O(r)]=r})});
 PR=p||syncedPrices();H=h;
 if(S.skill==null){const sync=[...Array(localStorage.length).keys()].map(i=>localStorage.key(i)).filter(k=>/^fg-sync-/.test(k)).map(k=>load(k,null)).filter(Boolean);
  if(!sync.length&&st&&st.sync)sync.push(st.sync); // nothing synced here: use the shared progress
  const al=sync.flatMap(d=>d.prof||[]).find(x=>new RegExp(P.name,'i').test(x.n));S.skill=al?al.r:(PID==='alchemy'?150:1)}
 const sk=$('#skill');sk.value=S.skill;sk.onchange=()=>{S.skill=+sk.value||1;store(K('skill'),S.skill);renderAll()};
 renderAll();showTab(S.tab);
});
