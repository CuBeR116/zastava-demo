/* Движок магии «Имени, которого быть не должно».
   Чистые функции без интерфейса: узлы круга на входе — объект, явление, цена, урон на выходе.
   Источник канона — Заклинания/Конструктор.html в репозитории книги (v24).
   Вынесено из прототипа prototypes/Мастерская.html; меняя формулы здесь,
   держи их в согласии с конструктором. */
/* ===================== ФИЗИКА (конструктор v24) ===================== */
const ELEM={earth:1,water:1.5,air:2,fire:3};
const MAT_RU={earth:"земля",water:"вода",air:"воздух",fire:"огонь",ether:"этер"};
const FORM_MUL={native:1,sphere:1.2,sheet:1.3,stream:1.3,shell:1.5,spike:1.6};
const FORM_RU={native:"естественная",sphere:"сфера",sheet:"пластина",stream:"поток",shell:"оболочка",spike:"острие"};
const ACT_RU={create:"создать",hold:"удержать",move:"двигать",bind:"связать",split:"разделить"};
const THERMO={
  earth:{c:[0.84,1.00,1.00,1.00],T:[1200,2950,6000],L:[400,12000,30000]},
  water:{c:[2.10,4.19,2.00,2.00],T:[0,100,6000],L:[334,2257,60000]},
  air:  {c:[1.00,2.00,1.005,1.005],T:[-213,-194,6000],L:[25,200,50000]},
  fire: {c:[1.10,1.10,1.10,1.10],T:[-1e9,-1e9,6000],L:[0,0,50000]}
};
const RHO20={earth:1500,water:1000,air:1.2};
const COND={earth:1500,water:1000,air:870};
const ETA=0.10, RHO_FLOOR=50;
/* Этер держит форму не вечно. 100% нужного — около 10 с жизни формы (ПРЕДЛОЖЕНО,
   НЕ КАНОН). Больше этера — дольше живёт, меньше — быстрее рассыпается;
   ниже 30% форма распадается почти сразу. */
const HOLD_BASE_S=10, HOLD_MIN=30;
/* Ступень порядка — из конструктора: этер платится за неестественность расположения,
   а не за вещество. Множитель к удержанию формы.
   Живое — РЕЗУЛЬТАТ: вода + земля, удержанные этером со ступенью «живое» (3 — трава, мох;
   4 — лоза, дерево). Живёт, пока держит этер; кончился — оседает мёртвой массой.
   Окно температур живого и нормы ниже — ПРЕДЛОЖЕНО, НЕ КАНОН. */
const ORDER=[["аморфное",1],["обработанное",2],["сложное",4],["живое простое",8],["живое сложное",16],["разумное",32]];
const ordMul=o=>ORDER[Math.max(0,Math.min(5,o||0))][1];
const LIFE_T=[0,45];
function physPhase(th,T){let p=0;while(p<3&&T>th.T[p])p++;return p;}
function enthalpy(th,T){let h=0,t=-273.15;
  for(let p=0;p<4;p++){const top=p<3?th.T[p]:Infinity;
    if(T<=top) return h+th.c[p]*(T-t);
    if(top>t){h+=th.c[p]*(top-t);t=top;} h+=th.L[p];}
  return h;}
const H=(m,T)=>enthalpy(THERMO[m],T);
const heatKJ=(mat,kg,T)=>Math.abs(H(mat,T)-H(mat,20))*kg;
const gasRho=(k,T)=>k/(T+273.15);
function rhoAt(mat,T){const p=physPhase(THERMO[mat],T);
  if(mat==="water") return p===0?917:p===1?1000:gasRho(219,T);
  if(mat==="air")   return p===0?1000:p===1?870:gasRho(353,T);
  if(mat==="earth") return p<2?1500:gasRho(700,T);
  return gasRho(353,T);}
const priceL=(mat,kg,T)=>physPhase(THERMO[mat],T)>=2?kg/COND[mat]*1000:kg/RHO20[mat]*1000;
const stabKJ=(kg,rho)=>0.5*(kg*1000/100)*(1000/Math.max(rho,RHO_FLOOR));
const SLOTMUL=n=>Math.pow(1.2,n);
const RANKS=[["обыватель",600],["студент",1900],["выпускник",3625],["инструктор",6900],["Хранитель",105000],["Леонхард",150500]];
// общая температура смеси: тепло перетекает, энергия сохраняется
function mixT(parts){ if(parts.length===1) return parts[0].T;
  const f=T=>parts.reduce((s,p)=>s+p.kg*(H(p.m,T)-H(p.m,p.T)),0);
  let lo=-273, hi=8000; for(let i=0;i<70;i++){const mid=(lo+hi)/2; if(f(mid)>0) hi=mid; else lo=mid;}
  return Math.round((lo+hi)/2*10)/10; }
/* ===================== ПАКЕТЫ (узлы канона) ===================== */
// P: вещество, количество {L|kg}, температура, форма, операция, скорость
const P=(m,amt,T,form,act,v=0)=>({pkg:true,m,amt,T,form,act,v});
const SERVICE=()=>P("earth",{kg:1},20,"native","split");
const LIFE=ord=>Object.assign(P("ether",{},20,"native","bind"),{ord});   // этер со ступенью порядка
const LIB=[
  {name:"Огненный шар",note:"боевой, школьный",nodes:[P("fire",{L:10},900,"sphere","create"),P("air",{},20,"native","move",15),P("ether",{},20,"native","bind"),SERVICE(),SERVICE()]},
  {name:"Водяной хлыст",note:"боевой",nodes:[P("water",{L:3},20,"stream","create"),P("air",{},20,"native","move",20),P("ether",{},20,"native","bind"),SERVICE(),P("water",{L:0.1},20,"native","split")]},
  {name:"Каменный шип",note:"боевой",nodes:[P("earth",{kg:2},20,"spike","create"),P("air",{},20,"native","move",30),P("ether",{},20,"native","bind"),SERVICE(),SERVICE()]},
  {name:"Иней",note:"бытовой, ледник",nodes:[P("water",{L:1},-20,"sheet","create"),P("ether",{},20,"native","bind"),SERVICE()]},
  {name:"Горн",note:"кузнечный: греет заготовку",nodes:[P("fire",{L:5},1300,"native","create"),P("earth",{kg:2},1100,"native","hold"),P("ether",{},20,"native","bind"),SERVICE(),SERVICE()]},
  {name:"Порыв",note:"бытовой, веялка",nodes:[P("air",{L:1000},20,"native","hold"),P("air",{},20,"native","move",25),SERVICE()]},
  {name:"Земляной вал",note:"строительный",nodes:[P("earth",{kg:50},20,"sheet","hold"),P("ether",{},20,"native","bind"),SERVICE(),SERVICE(),SERVICE()]},
  {name:"Чай",note:"бытовой",nodes:[P("water",{L:0.5},95,"native","create"),SERVICE(),SERVICE()]}
];
const roleOf=p=>p.m==="ether"?"stab":p.act==="move"?"impulse":p.act==="split"?"service":"substance";
const amtLabel=a=>a.L!==undefined?(a.L>=1000?fmt(a.L/1000,1)+" м³":fmt(a.L,2)+" л"):a.kg!==undefined?fmt(a.kg,2)+" кг":"";
function kgOf(p){ const a=p.amt;
  if(p.m==="fire") return (a.L!==undefined?a.L:10)*gasRho(353,p.T)/1000;
  return a.kg!==undefined?a.kg:(a.L!==undefined?a.L:1)*RHO20[p.m]/1000; }

function pkgSolve(nodes,size){
  const rows=[], waste=new Set(), warn=[];
  const subs=[]; let speed=0, form="native";
  nodes.forEach((p,i)=>{ if(!p) return; const r=roleOf(p);
    if(r==="substance"){ subs.push({i,m:p.m,kg:kgOf(p),T:p.T,form:p.form,act:p.act,L:p.amt.L});
      if(form==="native"&&p.form!=="native") form=p.form; }
    if(r==="impulse"&&!speed) speed=p.v; });
  const R={rows,waste,warn,mult:SLOTMUL(size),size};
  if(!subs.length){ R.empty=true; }
  const T=subs.length?mixT(subs.map(s=>({m:s.m,kg:s.kg,T:s.T}))):20;
  const massTot=subs.reduce((s,x)=>s+x.kg,0);
  const volTot=subs.reduce((s,x)=>s+(x.m==="fire"?(x.L||10):x.kg/rhoAt(x.m,T)*1000),0);
  const rhoObj=volTot>0?massTot/volTot*1000:1000;
  let impulseSeen=false;
  nodes.forEach((p,i)=>{
    if(!p){ rows.push({i,e:0,t:"пустой узел",s:"круг всё равно его оплачивает"}); return; }
    const r=roleOf(p); let e=0,t="",s="";
    if(r==="substance"){
      const kg=kgOf(p), fm=FORM_MUL[p.form]||1;
      const base=p.m==="fire"?ELEM.fire*2*(p.amt.L||10):ELEM[p.m]*(p.act==="create"?2:1)*priceL(p.m,kg,p.T);
      const q=heatKJ(p.m,kg,p.T); e=base*fm+q;
      t=`${MAT_RU[p.m]} · ${amtLabel(p.amt)}`; s=`вещество ${fmtKJ(base)}${fm>1?` × форма ${fmt(fm,1)}`:""}${q>0.5?` + тепло ${fmtKJ(q)}`:""}`;
    } else if(r==="impulse"){
      if(impulseSeen){ waste.add(i); }
      e=ELEM.air*0.5*massTot*p.v*p.v/1000/ETA; impulseSeen=true;
      t=`воздух · разгон ${p.v} м/с`; s=massTot?`2 (воздух) × ½·${fmtKg(massTot)}·v² / КПД 10%`:"двигать нечего";
    } else if(r==="stab"){
      e=massTot?stabKJ(massTot,rhoObj)*ordMul(p.ord):0; t="этер · держать форму"+(p.ord?` · ${ORDER[p.ord][0]}`:"");
      s=massTot?(rhoObj<RHO_FLOOR?"газ держится по объёму":`ρ объекта ${fmt(rhoObj,0)}`)+(p.ord?` · порядок ×${ordMul(p.ord)}`:""):"держать нечего";
    } else { waste.add(i); t="служебный узел"; s="заполнен по привычке, ничего не делает"; }
    rows.push({i,e,t,s,m:p.m,waste:waste.has(i)});
  });
  for(let i=nodes.length;i<size;i++) rows.push({i,e:0,t:"пустой узел",s:"круг всё равно его оплачивает"});
  R.sum=rows.reduce((s,r)=>s+r.e,0); R.total=R.sum*R.mult;
  const mats=[...new Set(subs.map(s=>s.m))];
  R.obj={mats,subs:mats.filter(m=>m!=="fire"),hasFire:mats.includes("fire"),T,form,v:speed,massTot,volTot,rhoObj,
    parts:subs.filter(x=>x.m!=="fire").map(x=>({m:x.m,kg:x.kg})),flameL:subs.filter(x=>x.m==="fire").reduce((a,x)=>a+(x.L||10),0),
    ether:nodes.some(p=>p&&roleOf(p)==="stab")}; R.obj.pct=R.obj.ether?100:0; R.obj.hold=R.obj.ether?HOLD_BASE_S:0;
  R.obj.ord=nodes.reduce((a,p)=>p&&roleOf(p)==="stab"?Math.max(a,p.ord||0):a,0);
  if(!R.empty){
    if(form!=="native"&&!R.obj.ether) warn.push("Без этера форма не держится: через миг всё распадётся в естественную форму.");
    if(subs.length>1) warn.push(`Узлы-вещества сложились в один объект: тепло перетекло, общая температура ${fmt(T,0)}°.`);
    lifeWarn(R.obj,warn);
    R.name=nameOf(R.obj);
  }
  return R;
}
/* ===================== ПАРАМЕТРЫ (после расшифровки) ===================== */
const PAR=(kind,o)=>Object.assign({par:true,kind},o);
function parLabel(n){ switch(n.kind){
  case "mat": return n.amt?`${MAT_RU[n.v]} ${amtLabel(n.amt)}`:MAT_RU[n.v]; case "amt": return amtLabel(n);
  case "temp": return `${n.v<0?"−"+(-n.v):n.v}°`; case "form": return FORM_RU[n.v];
  case "speed": return `воздух → ${n.v} м/с`; case "ether": return (n.ord?`этер · ${ORDER[n.ord][0]}`:"этер")+(n.pct&&n.pct!==100?` ${n.pct}%`:""); case "env": return "взять готовое"; } }
function splitPkg(p){
  const r=roleOf(p);
  if(r==="stab") return [PAR("ether",p.ord?{ord:p.ord}:{})];
  if(r==="service") return [];
  if(r==="impulse") return [PAR("speed",{v:p.v})];
  // of — из какого вещества вышел параметр (жар, форма, «взять готовое»): по нему понимание стихий
  const out=[PAR("mat",{v:p.m,amt:{...p.amt}})];
  if(p.T!==20) out.push(PAR("temp",{v:p.T,of:p.m}));
  if(p.form!=="native") out.push(PAR("form",{v:p.form,of:p.m}));
  if(p.act==="hold"&&(p.m==="earth"||p.m==="air")) out.push(PAR("env",{of:p.m}));
  return out;
}
/* Смешанный круг: часть узлов — пакеты, часть — параметры (понимание у стихий разное).
   Физика — по параметрам: пакеты раскладываются, но место в круге занимает сам узел,
   так что множитель 1,2ⁿ — по настоящим узлам. Лишнее подсвечивается на исходных узлах. */
function mixSolve(nodes,size){
  const flat=[], from=[];
  nodes.forEach((n,i)=>{ if(!n) return; (n.pkg?splitPkg(n):[n]).forEach(p=>{ flat.push(p); from.push(i); }); });
  const R=parSolve(flat,size), waste=new Set();
  nodes.forEach((n,i)=>{ if(!n) return;
    const mine=from.map((f,k)=>f===i?k:-1).filter(k=>k>=0);
    if(!mine.length||mine.every(k=>R.waste.has(k))) waste.add(i); });
  R.rows.forEach(r=>{ if(r.i>=0&&r.i<from.length) r.i=from[r.i]; });
  R.waste=waste; R.mixed=true;
  return R;
}
function parSolve(nodes,size){
  const rows=[], waste=new Set(), warn=[], pick={}, usedMat={};
  nodes.forEach((n,i)=>{ if(!n) return;
    if(n.kind==="mat"){ if(usedMat[n.v]) waste.add(i); else usedMat[n.v]=1; return; }
    if(pick[n.kind]!==undefined) waste.add(i); else pick[n.kind]=i; });
  const get=k=>pick[k]!==undefined?nodes[pick[k]]:null;
  const matNode=m=>nodes.find((n,i)=>n&&n.kind==="mat"&&n.v===m&&!waste.has(i));
  const amtOf=m=>{const n=matNode(m);return n&&n.amt?n.amt:{};};
  const mats=Object.keys(usedMat), tN=get("temp"), fN=get("form"), sN=get("speed"), eN=get("ether"), envN=get("env");
  const hasFire=mats.includes("fire"), subs=mats.filter(m=>m!=="fire"), form=fN?fN.v:"native", v=sN?sN.v:0;
  const R={rows,waste,warn,mult:SLOTMUL(size),size};
  if(!mats.length){ R.empty=true; R.sum=0; R.total=0; nodes.forEach((n,i)=>rows.push({i,e:0,t:n?parLabel(n):"пустой узел",s:n?"без вещества делать нечего":""})); return R; }
  let T, parts=[], flame=null;
  const fireL=()=>{const a=amtOf("fire");return a.L!==undefined?a.L:a.kg!==undefined?a.kg/gasRho(353,T)*1000:10;};
  if(!subs.length){ T=tN?tN.v:800; const L=fireL(); flame={L,kg:L*gasRho(353,T)/1000}; }
  else { T=tN?tN.v:(hasFire?600:20);
    subs.forEach(m=>{ const a=amtOf(m); const kg=a.kg!==undefined?a.kg:(a.L!==undefined?a.L:1)*RHO20[m]/1000; parts.push({m,kg}); });
    if(hasFire){ const L=fireL(); flame={L,kg:L*gasRho(353,T)/1000,envelope:true}; } }
  const massTot=parts.reduce((s,p)=>s+p.kg,0)+(flame&&!flame.envelope?flame.kg:0);
  const volTot=parts.reduce((s,p)=>s+p.kg/rhoAt(p.m,T)*1000,0)+(flame&&!flame.envelope?flame.L:0);
  const rhoObj=volTot>0?massTot/volTot*1000:1000;
  const envOK=m=>envN&&(m==="earth"||m==="air");
  let base=0; const pending=[];
  nodes.forEach((n,i)=>{
    if(!n){ rows.push({i,e:0,t:"пустой узел",s:"круг всё равно его оплачивает"}); return; }
    if(waste.has(i)){ rows.push({i,e:0,t:parLabel(n),s:n.kind==="mat"?"это вещество уже есть":"параметр уже задан — узел лишний",waste:true}); return; }
    if(n.kind==="mat"){
      if(n.v==="fire"){ const e=ELEM.fire*2*flame.L; base+=e; rows.push({i,e,t:`огонь · ${flame.envelope?"оболочка":"пламя"} ${fmt(flame.L,1)} л`,s:"3 × 2 × литры пламени"}); return; }
      const p=parts.find(x=>x.m===n.v), L=priceL(n.v,p.kg,T), k=envOK(n.v)?1:2, e=ELEM[n.v]*k*L; base+=e;
      rows.push({i,e,t:`${MAT_RU[n.v]} · ${fmtKg(p.kg)}`,s:`${ELEM[n.v]} × ${k===1?"1 (готовое)":"2 (создать)"} × ${fmt(L,2)} л`});
      if(envN&&n.v==="water") warn.push("Воды во дворе нет — «взять готовое» её не удешевило.");
      return; }
    const row={i,node:n}; rows.push(row); pending.push(row);
  });
  pending.forEach(r=>{ const n=r.node; r.e=0;
    if(n.kind==="amt"){ r.t=`количество ${parLabel(n)}`; r.s="задаёт, сколько вещества"; }
    if(n.kind==="env"){ r.t="взять готовое"; r.s=subs.some(m=>m!=="water")?"земля и воздух уже есть: ×1 вместо ×2":"здесь нечего взять"; }
    if(n.kind==="form"){ const fm=FORM_MUL[n.v]; r.t=`форма · ${FORM_RU[n.v]}`; r.s=`вещество × ${fmt(fm,1)}`; r.e=base*(fm-1); }
    if(n.kind==="temp"){ r.t=`${T>=20?"жар":"холод"} · ${parLabel(n)}`; r.s="m·c·ΔT + плавление, кипение";
      r.e=parts.reduce((s,p)=>s+heatKJ(p.m,p.kg,T),0)+(flame?heatKJ("fire",flame.kg,T):0); }
    if(n.kind==="speed"){ r.t=`воздух · разгон ${n.v} м/с`; r.s=`2 (воздух) × ½·${fmtKg(massTot)}·v² / КПД 10%`; r.e=ELEM.air*0.5*massTot*v*v/1000/ETA; }
    if(n.kind==="ether"){ const pct=n.pct||100; r.t=`этер · держать форму${pct!==100?" · "+pct+"%":""}`;
      r.s=(rhoObj<RHO_FLOOR?"газ держится по объёму":`ρ объекта ${fmt(rhoObj,0)}`)+(pct!==100?` · ${pct}% от нужного`:"");
      if(n.ord){ r.t+=` · ${ORDER[n.ord][0]}`; r.s+=` · порядок ×${ordMul(n.ord)}`; }
      r.e=stabKJ(massTot,rhoObj)*pct/100*ordMul(n.ord); }
  });
  if(!tN&&T!==20){ rows.push({i:-1,e:parts.reduce((s,p)=>s+heatKJ(p.m,p.kg,T),0)+(flame?heatKJ("fire",flame.kg,T):0),t:`огонь греет до ${T}°`,s:"узла жара нет — огонь задаёт его сам"}); }
  for(let i=nodes.length;i<size;i++) rows.push({i,e:0,t:"пустой узел",s:"круг всё равно его оплачивает"});
  R.sum=rows.reduce((s,r)=>s+(r.e||0),0); R.total=R.sum*R.mult;
  const pct=eN?(eN.pct||100):0;
  R.obj={mats,subs,hasFire,T,form,v,massTot,volTot,rhoObj,ether:!!eN,pct,parts,flameL:flame?flame.L:0,hold:eN?(pct<HOLD_MIN?0:HOLD_BASE_S*pct/100):0,ord:eN?(eN.ord||0):0};
  if(form!=="native"&&!eN) warn.push("Без этера форма не держится: через миг всё распадётся в естественную форму.");
  if(eN&&pct<HOLD_MIN) warn.push(`Этера ${pct}% — меньше трети нужного: форма рассыпается почти сразу.`);
  if(waste.size) warn.push("Лишние узлы платят 1,2× за место, но ничего не делают.");
  lifeWarn(R.obj,warn);
  R.name=nameOf(R.obj);
  return R;
}
/* ===================== УРОН ===================== */
/* Урон по человеку, 100 = смерть. Шкала как в дуэльном зале:
   0,1 за джоуль удара, 0,4 за килоджоуль тепла по телу. ПРЕДЛОЖЕНО, НЕ КАНОН.
   Удар: ½·m·v² × твёрдость × форма. Жидкость и грязь разбрызгиваются.
   Жар: пламя отдаёт оплаченное тепло (6 кДж/л при 900°), вещество — долю
   своего тепла при касании. Горячее поджигает одежду: дальше горит чужое. */
const KIN_BY={solid:1,liquid:0.3,mud:0.15,gas:0.02,flame:0};
const FORM_HIT={spike:1.5,sphere:1,native:1,stream:0.8,sheet:0.4,shell:0.3};
const CONTACT={solid:0.1,liquid:0.3,mud:0.3,gas:0.2,living:0.1};
/* Живое бьёт как гибкое твёрдое: лоза — крепко (0,6), трава и мох — мягко (0,2). ПРЕДЛОЖЕНО. */
const KIN_LIVING=o=>o.ord>=4?0.6:0.2;
function isLiving(o){
  return (o.ord||0)>=3&&o.hold>0&&o.subs.includes("water")&&o.subs.includes("earth")&&o.T>=LIFE_T[0]&&o.T<=LIFE_T[1];
}
/* Живая ткань — лечебный круг: живое сложное (ступень 4), неподвижное, без формы (принимает форму раны),
   при температуре тела. Врастает в рану, пока держит этер. ПРЕДЛОЖЕНО — в конструкторе лечения нет. */
const HEAL_T=[30,42];
function isHealing(o){ return isLiving(o)&&o.ord>=4&&!o.v&&o.form==="native"&&o.T>=HEAL_T[0]&&o.T<=HEAL_T[1]; }
/* Во что осядет живое, когда этер кончится. */
function deadOf(o){ return isLiving(o)?(o.ord>=4?"Мёртвое дерево":"Сухая трава"):null; }
function lifeWarn(o,warn){
  if((o.ord||0)<3) return;
  if(isHealing(o)){ warn.push(`Живая ткань: при температуре тела врастает в рану за ${fmt(o.hold,0)} с — лечит.`); return; }
  if(isLiving(o)){ warn.push(`Живое: живёт, пока держит этер (${fmt(o.hold,0)} с), потом осядет — «${deadOf(o)}».`); return; }
  if(!(o.subs.includes("water")&&o.subs.includes("earth"))) warn.push("Живое собирается из воды и земли — их нет вместе: ступень порядка оплачена впустую.");
  else if(o.T<LIFE_T[0]||o.T>LIFE_T[1]) warn.push(`При ${fmt(o.T,0)}° живое не живёт — порядок оплачен впустую.`);
  else warn.push("Этера слишком мало — живое не держится.");
}
const BURN_HP=15;
function stateOf(o){
  if(!o.subs.length) return "flame";
  if(isLiving(o)) return "living";
  const has=m=>o.subs.includes(m);
  if(has("water")&&has("earth")) return o.T<0?"solid":"mud";
  if(o.subs.length>1) return "gas";
  const p=physPhase(THERMO[o.subs[0]],o.T); return p===0?"solid":p===1?"liquid":"gas";
}
function damageOf(o){
  if(!o.v) return {hp:0,still:true};
  const st=stateOf(o), ke=0.5*o.massTot*o.v*o.v;
  const ff=st==="solid"||st==="living"?(FORM_HIT[o.form]??1):(o.form==="sheet"?0.5:o.form==="stream"?0.8:1);
  const keEff=ke*(st==="living"?KIN_LIVING(o):KIN_BY[st])*ff;
  const flameQ=o.flameL?6*o.flameL*Math.max(0,(o.T-37)/863):0;
  const c=CONTACT[st]||0.2;
  let hot=0,cold=0;
  // обжигает выше 50°, обмораживает ниже нуля; комнатная вода не ранит
  (o.parts||[]).forEach(p=>{ const d=H(p.m,o.T)-H(p.m,37);
    if(o.T>50) hot+=p.kg*d*c; else if(o.T<0) cold+=p.kg*(-d)*c*0.5; });
  const burn=(o.flameL>0||o.T>=300)?BURN_HP:0;
  const hp=keEff*0.1+(flameQ+hot+cold)*0.4+burn;
  return {hp,ke,keEff,st,ff,flameQ,hot,cold,burn};
}
function hurtWord(hp){ return hp<1?"безвредно":hp<10?"ушиб, царапина":hp<35?"ранит":hp<70?"тяжело ранит":hp<100?"калечит":"убьёт"; }
/* ===================== НАЗВАНИЯ ЯВЛЕНИЙ ===================== */
const SUB={
  stone:["камень","камня","Каменный","Каменная","Каменное"], hotstone:["горячий камень","горячего камня"],
  redstone:["раскалённый камень","раскалённого камня"], lava:["лава","лавы"], rockvapor:["каменный пар","каменного пара"],
  ice:["лёд","льда","Ледяной","Ледяная","Ледяное"], coldwater:["ледяная вода","ледяной воды"], water:["вода","воды","Водяной","Водяная","Водяное"],
  hotwater:["горячая вода","горячей воды"], boiling:["кипяток","кипятка"], steam:["пар","пара"],
  air:["воздух","воздуха"], hotair:["раскалённый воздух","раскалённого воздуха"], liquidair:["жидкий воздух","жидкого воздуха"], wind:["ветер","ветра"],
  flame:["пламя","пламени","Огненный","Огненная","Огненное"], whiteflame:["белое пламя","белого пламени"],
  mud:["грязь","грязи"], boilmud:["кипящая грязь","кипящей грязи"], frozenmud:["мёрзлая грязь","мёрзлой грязи"],
  fog:["туман","тумана"], dust:["пыль","пыли"], firewhirl:["огненный вихрь","огненного вихря"], sparkwind:["ветер с искрами","ветра с искрами"], dustwhirl:["пыльный вихрь","пыльного вихря"],
  vine:["лоза","лозы"], moss:["мох","мха"]
};
/* Живое по форме: лоза (ступень 4) и трава, мох (ступень 3). */
const LIVING_N={
  vine:{native:"Поросль",stream:"Лоза",spike:"Терновый шип",sheet:"Стена лоз",sphere:"Клубок лоз",shell:"Кокон из лоз"},
  moss:{native:"Трава",stream:"Травяной жгут",spike:"Осока",sheet:"Моховой ковёр",sphere:"Ком мха",shell:"Моховой кокон"}
};
const FORM_N={sphere:["Шар","м"],stream:["Струя","ж"],spike:["Копьё","с"],sheet:["Стена","ж"],shell:["Панцирь","м"]};
function subKey(o){
  const {subs,hasFire,T,v}=o, has=m=>subs.includes(m);
  if(isLiving(o)) return o.ord>=4?"vine":"moss";
  if(has("water")&&has("earth")) return T>=100?"boilmud":T<0?"frozenmud":"mud";
  if(has("water")&&has("air")) return "fog";
  if(has("earth")&&has("air")) return v>0?"dustwhirl":"dust";
  if(hasFire&&has("air")) return T>=300?"firewhirl":"sparkwind";
  if(!subs.length) return T>=1500?"whiteflame":"flame";
  const m=subs[0], p=physPhase(THERMO[m],T);
  if(m==="earth") return p===0?(T<60?"stone":T<500?"hotstone":"redstone"):p===1?"lava":"rockvapor";
  if(m==="water") return p===0?"ice":p===1?(T<5?"coldwater":T<60?"water":T<90?"hotwater":"boiling"):"steam";
  if(m==="air") return p<2?"liquidair":T>300?"hotair":(v>0?"wind":"air");
  return "flame";
}
function nameOf(o){
  const k=subKey(o), s=SUB[k], f=o.form; let name;
  // движущаяся оболочка с этером — элементаль: тело, которое бьёт, пока держит этер
  if(f==="shell"&&o.v>0&&o.ether){
    if(LIVING_N[k]) return k==="vine"?"Древесный элементаль":"Моховой элементаль";
    return s[2]?`${s[2]} элементаль`:`Элементаль ${s[1]}`;
  }
  if(isHealing(o)) return "Живая ткань";
  if(LIVING_N[k]) return LIVING_N[k][f]||LIVING_N[k].native;
  if(k==="wind"&&(f==="stream"||f==="native")) name=f==="stream"?"Порыв ветра":"Ветер";
  else if(f==="native"||k==="firewhirl"||k==="sparkwind"||k==="dustwhirl"||k==="fog") name=s[0][0].toUpperCase()+s[0].slice(1);
  else if(s[2]){ const fn=FORM_N[f], adj=fn[1]==="м"?s[2]:fn[1]==="ж"?s[3]:s[4]; name=`${adj} ${fn[0].toLowerCase()}`;
    if(k==="flame"&&f==="sheet") name="Стена огня"; if(k==="stone"&&f==="spike") name="Каменный шип"; }
  else name=`${FORM_N[f][0]} ${s[1]}`;
  if(o.hasFire&&o.subs.length&&k!=="firewhirl"&&k!=="sparkwind") name+=" в пламени";
  return name;
}
/* ===================== ФОРМАТ ===================== */
function fmt(v,d=1){return Number(v).toLocaleString("ru-RU",{maximumFractionDigits:d});}
function fmtKg(kg){return kg<1?fmt(kg*1000,kg<0.01?2:0)+" г":fmt(kg,kg<10?2:0)+" кг";}
/* Цена в единицах этера: 1 Э = 1 кДж (курс по физике). Большие числа — с разрядами. */
function fmtE(v){return fmt(v,Math.abs(v)<10?1:0)+" Э";}
const fmtKJ=fmtE;

/* ===================== МАГИ: РЕЗЕРВЫ И ВОССТАНОВЛЕНИЕ ===================== */
/* Этер — жидкость в третьем сосуде. Объём ∝ d² × длина сети, проток ∝ d⁴,
   густота растёт с тренировкой до ~35 кДж/мл (плотность жира).
   Восстановление — из еды; густой этер синтезируется хуже.
   Перерасход сверх резерва — жир тела, КПД 50%, не больше половины резерва. */
const FAT_KJ_KG=37000, FAT_ETA=0.5, OVERDRAW_MAX=0.5;
//  id, имя, мл, мл/с, кДж/мл, еда сверху ккал/сут
const CASTERS=[
  {id:"plain",  name:"обыватель",            ml:40,   flow:1,   G:15, kcal:1000},
  {id:"student",name:"студент",              ml:95,   flow:5,   G:20, kcal:1500},
  {id:"grad",   name:"выпускник",            ml:145,  flow:11,  G:25, kcal:2000},
  {id:"instr",  name:"инструктор",           ml:230,  flow:28,  G:30, kcal:2500},
  {id:"keeper", name:"Хранитель (Кайрен)",   ml:3000, flow:660, G:35, kcal:5000},
  {id:"top",    name:"Хранитель (Леонхард)", ml:4300, flow:950, G:35, kcal:5000}
];
const synthEta=G=>Math.max(0.1,0.45-0.01*(G-15));
const reserveKJ=c=>c.ml*c.G;
const powerKW=c=>c.flow*c.G;
const recoveryHours=(c,kj=reserveKJ(c))=>kj/(c.kcal*4.184*synthEta(c.G))*24;
const fatKgFor=kj=>kj/(FAT_KJ_KG*FAT_ETA);

export {
  ELEM, MAT_RU, FORM_MUL, FORM_RU, ACT_RU, THERMO, RHO20, COND, ETA, RHO_FLOOR, HOLD_BASE_S, HOLD_MIN, ORDER, ordMul, LIFE_T,
  physPhase, enthalpy, H, heatKJ, gasRho, rhoAt, priceL, stabKJ, SLOTMUL, RANKS, mixT,
  P, SERVICE, LIFE, LIB, roleOf, amtLabel, kgOf, pkgSolve,
  PAR, parLabel, splitPkg, parSolve, mixSolve,
  KIN_BY, FORM_HIT, CONTACT, BURN_HP, stateOf, damageOf, hurtWord, isLiving, deadOf, isHealing, HEAL_T,
  SUB, FORM_N, subKey, nameOf,
  fmt, fmtKg, fmtKJ, fmtE,
  FAT_KJ_KG, FAT_ETA, OVERDRAW_MAX, CASTERS, synthEta, reserveKJ, powerKW, recoveryHours, fatKgFor
};
