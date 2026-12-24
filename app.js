const $=s=>document.querySelector(s),app=$('#app');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const n0=v=>v==null?'–':Math.round(v).toLocaleString('en-US');
const pct=(v,d=0)=>v==null?'–':(v*100).toFixed(v>0&&v<.01&&!d?1:d)+'%';
const chg=(v,d=0)=>{if(v==null)return'–';const x=+(v*100).toFixed(d);return x===0?(d?'0.'+'0'.repeat(d)+'%':'0%'):(x>0?'+':'−')+Math.abs(x).toFixed(d)+'%'};
const usd=v=>v==null?'–':(v<0?'−':'')+(Math.abs(v)>=1e9?'$'+(Math.abs(v)/1e9).toFixed(1)+' billion':Math.abs(v)>=1e6?'$'+(Math.abs(v)/1e6).toFixed(Math.abs(v)<1e7?1:0)+' million':'$'+n0(Math.abs(v)));
const usdS=v=>v==null?'–':(v<0?'−':'')+(Math.abs(v)>=1e9?'$'+(Math.abs(v)/1e9).toFixed(1)+'B':Math.abs(v)>=1e6?'$'+(Math.abs(v)/1e6).toFixed(Math.abs(v)<1e7?1:0)+'M':'$'+n0(Math.abs(v)));
const nm=s=>s.name.replace(/-Main Campus$/,'').replace(/ Campus Immersion$/,'').replace('Pennsylvania State University-Penn','Penn');
const STATES={AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};
const CAT={
 both:['Elite both','Protected: top academics and a campus students want, with the finances and demand to back it up.'],
 academics:['Elite academics','Protected mainly by its academics, with solid finances and demand.'],
 campus:['Elite student life','Protected mainly by campus life, with solid finances and demand.'],
 solid:['Solid','Not elite on either measure, but its money, demand and size put it in decent shape for fewer students.'],
 watch:['Watch list','Some real weak spots. A few bad enrollment years would hurt.'],
 trouble:['Elevated risk','Scores low on the things that matter most when there are fewer students: money, demand and size. A warning sign, not a prediction that it will close.'],
 closing:['Closing or merged','Announced or completed closure or merger, or gone from the federal list.'],
 ungraded:['Limited data','Not enough data of its own for an overall grade.']};
const RACE=['White','Hispanic','Black','Asian','Two or more races','American Indian or Alaska Native','Pacific Islander','International','Not reported'];
let D,HS,MJ,TY,BT,CO,geo,F={q:'',cat:'',st:'',pub:'',sort:'ug',n:60};

// ---------- Scenario stress test ----------
let SC={domUg:0,intl:0,domGr:0,wiche:false,backfill:true},premium=1.5; // premium: what an international student pays, as a multiple of a U.S. student
const PREMIUMS=[1,1.25,1.5,1.75,2];
const PRESETS=[
 ['base','Baseline',{domUg:0,intl:0,domGr:0,wiche:false,backfill:true}],
 ['cliff','2035 cliff: fewer high school grads',{domUg:0,intl:0,domGr:0,wiche:true,backfill:true}],
 ['visa','Visa shock: −40% international',{domUg:0,intl:-40,domGr:0,wiche:false,backfill:true}],
 ['combo','Combined: 2035 cliff, −10% U.S. undergrad and grad, −40% international',{domUg:-10,intl:-40,domGr:-10,wiche:true,backfill:true}],
 ['ugcrash','Severe: 2035 cliff, −20% U.S. undergrad, −50% international',{domUg:-20,intl:-50,domGr:0,wiche:true,backfill:true}]
];
// A shared link carries the scenario as ?scenario=ug,intl,grad,cliff,backfill,premium. Ignore anything the controls can't show.
{
 const v=(new URLSearchParams(location.search).get('scenario')||'').split(',').map(Number),[a,b,c,d,e,p]=v,ok=(x,lo,hi,st)=>Number.isInteger(x)&&x>=lo&&x<=hi&&x%st===0;
 if(v.length===6&&ok(a,-30,10,1)&&ok(b,-75,20,5)&&ok(c,-30,20,5)&&[0,1].includes(d)&&[0,1].includes(e)&&PREMIUMS.includes(p)){SC={domUg:a,intl:b,domGr:c,wiche:!!d,backfill:!!e};premium=p}
}
function saveScenario(){
 const u=new URL(location.href);
 if(scOn()||premium!==1.5||!SC.backfill)u.searchParams.set('scenario',[SC.domUg,SC.intl,SC.domGr,+SC.wiche,+SC.backfill,premium].join());else u.searchParams.delete('scenario');
 history.replaceState(history.state,'',u.href.replace(/%2C/g,','));
}
const scOn=()=>SC.domUg!==0||SC.intl!==0||SC.domGr!==0||SC.wiche;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function scale(x,pts){
 if(x==null)return null;
 if(x<=pts[0][0])return pts[0][1];
 for(let i=0;i<pts.length-1;i++){const[x0,y0]=pts[i],[x1,y1]=pts[i+1];if(x<=x1)return y0+(y1-y0)*(x-x0)/(x1-x0)}
 return pts[pts.length-1][1];
}
function stress(s){
 const ug=s.ug||0,ugI=Math.min(ug,s.ugIntl||0),ugD=Math.max(0,ug-ugI);
 const gr=s.gradTot||0,grI=Math.min(gr,s.gradIntl||0),grD=Math.max(0,gr-grI);
 const tot=Math.max(1,ug+gr);
 const opM0=s.opRev&&s.opExp?(s.opRev-s.opExp)/s.opRev:null;
 if(!scOn()){
  return{ug1:ug,gr1:gr,tot1:ug+gr,ugPct:0,grPct:0,totPct:0,opRev1:s.opRev??null,opExp1:s.opExp??null,opM0,opM1:opM0,gap:s.opRev&&s.opExp?s.opRev-s.opExp:null,tuitChg:0,auxChg:0,runway:s.opRev&&s.opExp&&s.opRev<s.opExp&&s.endow?s.endow/(s.opExp-s.opRev):null,score:s.S.overall??null,delta:0,cat:s.cat};
 }
 const dUgDom=(SC.wiche&&s.outlook!=null?s.outlook:0)+SC.domUg/100;
 const dIntl=SC.intl/100,dGrDom=SC.domGr/100;
 const adm=s.admit!=null?s.admit:0.85;
 const ugPass=SC.backfill?clamp((adm-0.15)/0.55,0.08,1):1;
 const grIntlPass=SC.backfill?clamp(0.45+0.55*ugPass,0.45,1):1;
 const ugD1=ugD*(1+(dUgDom<0?dUgDom*ugPass:dUgDom));
 const ugI1=ugI*(1+dIntl);
 const backfilledUg=SC.backfill&&dIntl<0?(ugI-ugI1)*(1-ugPass):0;
 const grD1=grD*(1+(dGrDom<0?dGrDom*Math.max(0.35,ugPass):dGrDom));
 const grI1=grI*(1+(dIntl<0?dIntl*grIntlPass:dIntl));
 const ug1=Math.max(1,ugD1+backfilledUg+ugI1),gr1=Math.max(0,grD1+grI1),tot1=Math.max(1,ug1+gr1);
 const ugPct=ug?ug1/ug-1:0,grPct=gr?gr1/gr-1:0,totPct=tot1/tot-1;
 let opRev1=null,opExp1=null,opM1=null,gap=null,tuitChg=0,auxChg=0,runway=null;
 if(s.opRev&&s.opExp){
  const w0=ugD+premium*ugI+grD+premium*grI,w1=(ugD1+backfilledUg)+premium*ugI1+grD1+premium*grI1;
  tuitChg=(s.tuitRev||0)*(w0>0?w1/w0-1:0);
  auxChg=(s.auxRev||0)*ugPct;
  opRev1=Math.max(1,s.opRev+tuitChg+auxChg);
  const dr=s.debtRatio||0;
  const revChg=tuitChg+auxChg;
  const varFrac=revChg<0?Math.max(0.25,0.35-0.1*Math.min(1,dr/1.2)):0.55;
  opExp1=Math.max(1,s.opExp+varFrac*revChg);
  opM1=(opRev1-opExp1)/opRev1;
  gap=opRev1-opExp1;
  if(gap<0&&s.endow)runway=s.endow/(-gap);
 }
 let score=s.S.overall??null,delta=0,cat=s.cat;
 if(score!=null&&s.cat!=='closing'&&s.cat!=='ungraded'){
  const mPts=[[-.12,0],[0,45],[.05,70],[.15,100]];
  const dPts=[[-.35,0],[0,60],[.2,100]];
  const szPts=[[2.6,0],[3,30],[3.5,60],[4,88],[4.4,100]];
  let mDelta=0;
  if(s.S.money!=null&&opM0!=null&&opM1!=null){
   const dr=s.debtRatio||0;
   const debtPen=opM1<0&&dr>0.35?-Math.min(18,dr*Math.min(1,(-opM1)/0.08)*14):0;
   const basePen=opM0<0&&dr>0.35?-Math.min(18,dr*Math.min(1,(-opM0)/0.08)*14):0;
   mDelta=0.30*(scale(opM1,mPts)-scale(opM0,mPts))+(debtPen-basePen);
  }
  const u0=s.ugChange??0,u1=(1+u0)*(1+ugPct)-1;
  const dDelta=s.S.demand!=null?0.45*(scale(u1,dPts)-scale(u0,dPts)):0;
  const f0=s.fte||tot,f1=Math.max(10,f0*(1+totPct));
  const szDelta=s.S.size!=null?scale(Math.log10(f1),szPts)-scale(Math.log10(f0),szPts):0;
  const wM=s.S.money!=null?40:0,wD=s.S.demand!=null?30:0,wSz=s.S.size!=null?20:0,wSup=s.S.supply!=null?10:0;
  const wTot=wM+wD+wSz+wSup;
  delta=wTot?(wM*mDelta+wD*dDelta+wSz*szDelta)/wTot:0;
  score=clamp(Math.round(s.S.overall+delta),0,100);
  if(score>=55)cat=['both','academics','campus'].includes(s.cat)?s.cat:'solid';
  else if(score>=40)cat='watch';
  else cat='trouble';
 }
 return{ug1,gr1,tot1,ugPct,grPct,totPct,opRev1,opExp1,opM0,opM1,gap,tuitChg,auxChg,runway,score,delta:score!=null&&s.S.overall!=null?score-s.S.overall:0,cat};
}
function activePreset(){
 const m=PRESETS.find(([,,p])=>p.domUg===SC.domUg&&p.intl===SC.intl&&p.domGr===SC.domGr&&p.wiche===SC.wiche&&p.backfill===SC.backfill);
 return m?m[0]:'';
}
function scenSummary(){
 if(!scOn())return'';
 let graded=0,baseTr=0,newTr=0,pushedTr=0,lostEnr=0,downgraded=0;
 const rank={both:5,academics:5,campus:5,solid:4,watch:3,trouble:2,closing:1,ungraded:0};
 for(const s of D){
  if(s.cat==='closing'||s.cat==='ungraded')continue;
  graded++;
  const r=stress(s);
  if(s.cat==='trouble')baseTr++;
  if(r.cat==='trouble')newTr++;
  if(s.cat!=='trouble'&&r.cat==='trouble')pushedTr++;
  if(r.totPct<-0.01)lostEnr++;
  if(rank[r.cat]<rank[s.cat])downgraded++;
 }
 const diff=newTr-baseTr;
 return`<p class="scen-sum"><b>Scenario impact across ${n0(graded)} graded colleges:</b> <span class="${diff>0?'scen-hit':'scen-ok'}">${diff>=0?'+':''}${n0(diff)} at elevated risk</span> (${n0(newTr)} total vs. ${n0(baseTr)} baseline${pushedTr?`, ${n0(pushedTr)} newly pushed in`:''}) · ${n0(downgraded)} downgraded · ${n0(lostEnr)} lose enrollment.</p>`;
}
function scenBox(onChange,compact){
 const ap=activePreset();
 return`<section class="card scen" aria-label="Scenario stress test">
 <div class="scen-hd"><h2>Scenario stress test</h2>${scOn()?'<button type="button" id="sc-reset">Reset to baseline</button>':'<span class="note" style="margin:0">Adjust attendance shocks to see which campuses crack</span>'}</div>
 <div class="scen-presets" role="group" aria-label="Scenario presets">${PRESETS.map(([k,l])=>`<button type="button" data-p="${k}" aria-pressed="${ap===k}">${l}</button>`).join('')}</div>
 <select id="sc-pick" aria-label="Scenario"><option value="" disabled ${ap?'':'selected'}>Your own mix</option>${PRESETS.map(([k,l])=>`<option value="${k}" ${ap===k?'selected':''}>${l}</option>`).join('')}</select>
 <details class="scen-more" ${matchMedia('(max-width:760px)').matches?'':'open'}><summary>Set your own numbers</summary>
 <div class="scen-grid">
  <div class="scen-ctrl"><label for="sc-ug"><span>U.S. undergrad attendance</span><b id="sc-ug-v">${SC.domUg>0?'+':''}${SC.domUg}%</b></label><input id="sc-ug" type="range" min="-30" max="10" step="1" value="${SC.domUg}"></div>
  <div class="scen-ctrl"><label for="sc-intl"><span>International students (UG &amp; grad)</span><b id="sc-intl-v">${SC.intl>0?'+':''}${SC.intl}%</b></label><input id="sc-intl" type="range" min="-75" max="20" step="5" value="${SC.intl}"></div>
  <div class="scen-ctrl"><label for="sc-gr"><span>U.S. graduate students</span><b id="sc-gr-v">${SC.domGr>0?'+':''}${SC.domGr}%</b></label><input id="sc-gr" type="range" min="-30" max="20" step="5" value="${SC.domGr}"></div>
 </div>
 <div class="scen-opts">
  <label>International students pay <select id="sc-prem">${PREMIUMS.map(x=>`<option value="${x}" ${x===premium?'selected':''}>${x}×</option>`).join('')}</select> what U.S. students pay</label>
  <label><input type="checkbox" id="sc-wiche" ${SC.wiche?'checked':''}>Include 2025–2035 state high school drop (WICHE)</label>
  <label><input type="checkbox" id="sc-backfill" ${SC.backfill?'checked':''}>Selective schools backfill empty seats from waitlist</label>
 </div><p class="note">To share a scenario, copy the page’s web address.</p></details>
 ${compact?'':`<div id="sc-sum" aria-live="polite">${scenSummary()}</div>`}
 </section>`;
}
function bindScen(onChange){
 const box=$('.scen');if(!box)return;
 const sync=()=>{
  saveScenario();
  $('#sc-ug-v').textContent=(SC.domUg>0?'+':'')+SC.domUg+'%';
  $('#sc-intl-v').textContent=(SC.intl>0?'+':'')+SC.intl+'%';
  $('#sc-gr-v').textContent=(SC.domGr>0?'+':'')+SC.domGr+'%';
  const ap=activePreset();
  box.querySelectorAll('[data-p]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.p===ap));
  $('#sc-pick').value=ap;
  const sum=$('#sc-sum');if(sum)sum.innerHTML=scenSummary();
  const hd=$('.scen-hd');
  if(hd){const r=$('#sc-reset');if(scOn()&&!r){hd.innerHTML='<h2>Scenario stress test</h2><button type="button" id="sc-reset">Reset to baseline</button>';$('#sc-reset').onclick=reset}else if(!scOn()&&r){hd.innerHTML='<h2>Scenario stress test</h2><span class="note" style="margin:0">Adjust attendance shocks to see which campuses crack</span>'}}
  onChange();
 };
 const reset=()=>{premium=1.5;$('#sc-prem').value=premium;SC={domUg:0,intl:0,domGr:0,wiche:false,backfill:true};$('#sc-ug').value=0;$('#sc-intl').value=0;$('#sc-gr').value=0;$('#sc-wiche').checked=false;$('#sc-backfill').checked=true;sync()};
 const rb=$('#sc-reset');if(rb)rb.onclick=reset;
 const pick=k=>{if(k==='base')return reset();const p=PRESETS.find(x=>x[0]===k)[2];SC={...p};$('#sc-ug').value=SC.domUg;$('#sc-intl').value=SC.intl;$('#sc-gr').value=SC.domGr;$('#sc-wiche').checked=SC.wiche;$('#sc-backfill').checked=SC.backfill;sync()};
 box.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>pick(b.dataset.p));
 $('#sc-pick').onchange=e=>pick(e.target.value);
 $('#sc-prem').onchange=e=>{premium=+e.target.value;sync()};
 $('#sc-ug').oninput=e=>{SC.domUg=+e.target.value;sync()};
 $('#sc-intl').oninput=e=>{SC.intl=+e.target.value;sync()};
 $('#sc-gr').oninput=e=>{SC.domGr=+e.target.value;sync()};
 $('#sc-wiche').onchange=e=>{SC.wiche=e.target.checked;sync()};
 $('#sc-backfill').onchange=e=>{SC.backfill=e.target.checked;sync()};
}

function gradSurvival(s){
 const ug=s.ug||0,gr=s.gradTot||0,tot=Math.max(1,ug+gr),grSh=gr/tot,grI=gr?(s.gradIntl||0)/gr:0;
 const dr=s.debtRatio||0,auxSh=s.auxRev&&s.opRev?s.auxRev/s.opRev:0;
 if(grSh<0.08)return gr?`Very unlikely. Only ${pct(grSh)} of its students are graduate students.`:'No. It has no graduate students.';
 if(grSh>=0.55){
  if(grI>=0.35)return`More plausible than at most colleges, because ${pct(grSh)} of its students are already graduate students. But ${pct(grI)} of those are international, so visa rules matter a lot.`;
  return`More plausible than at most colleges, because ${pct(grSh)} of its students are already graduate students (${pct(grI)} of those are international).`;
 }
 const fixed=[];
 if(dr>=0.45)fixed.push(`${usd(s.ltDebt)} in long-term debt`);
 if(auxSh>=0.08)fixed.push(`${pct(auxSh)} of its operating revenue comes from dorms, dining and similar services`);
 if(grI>=0.25)fixed.push(`${pct(grI)} of grad students are international`);
 return`Federal data can’t say. Graduate students are ${pct(grSh)} of its enrollment, and no one reports how much of its tuition they pay.${fixed.length?` What would make it harder: ${fixed.join('; ')}.`:''}`;
}

const SORT={
 ug:['Largest enrollment',s=>s.ug,s=>n0(s.ug)+' UG'],
 endow:['Largest endowment',s=>s.endow,s=>usdS(s.endow)+' endow'],
 endowPer:['Endowment per student',s=>s.endowPer,s=>usdS(s.endowPer)+'/student'],
 apps:['Most applicants',s=>s.apps,s=>n0(s.apps)+' apps'],
 overall:['Best outlook',s=>stress(s).score,s=>stress(s).score!=null?stress(s).score+'/100':'–'],
 low:['Worst outlook',s=>{const x=stress(s).score;return x==null?null:-x},s=>stress(s).score!=null?stress(s).score+'/100':'–'],
 hit:['Biggest hit in scenario',s=>scOn()?(s.S.overall!=null?-stress(s).delta:null):s.ugChange==null?null:-s.ugChange,s=>scOn()?(stress(s).delta?stress(s).delta+' pts':'0 pts'):chg(s.ugChange)],
 debt:['Highest debt-to-revenue',s=>s.debtRatio,s=>s.debtRatio!=null?s.debtRatio.toFixed(2)+'× debt/rev':'–'],
 gradShare:['Highest graduate share',s=>s.total?s.gradTot/s.total:null,s=>s.total?pct(s.gradTot/s.total)+' grad':'–'],
 drop:['Biggest enrollment drop',s=>s.ugChange==null?null:-s.ugChange,s=>chg(s.ugChange)+' since 2018'],
 rise:['Rising most since 2018',s=>s.trend,s=>s.trend==null?'–':`${DIR[s.dir][0]}, ${s.trend}/100`],
 fall:['Falling most since 2018',s=>s.trend==null?null:-s.trend,s=>s.trend==null?'–':`${DIR[s.dir][0]}, ${s.trend}/100`],
 academics:['Best academics',s=>s.S.academics,s=>s.G.academics||'–'],
 campus:['Best student life',s=>s.S.campus,s=>s.G.campus||'–'],
 intl:['Most international',s=>s.intl,s=>pct(s.intl)+' intl'],
 away:['Most out-of-state',s=>s.inState==null?null:1-s.inState,s=>s.inState==null?'–':pct(1-s.inState)+' out-of-state'],
 pell:['Most Pell students',s=>s.pell,s=>pct(s.pell)+' Pell']
};

function effCat(s){return scOn()?stress(s).cat:s.cat}
function found(skipCat){
 const q=F.q.toLowerCase().trim();
 return D.filter(s=>(!F.latest||s.newer)&&(skipCat||!F.cat||effCat(s)===F.cat)&&(!F.st||s.st===F.st)&&(F.pub===''||s.pub===+F.pub)&&(!q||s.hay.includes(q)));
}
function list(){
 app.innerHTML=`<h1>Which colleges are ready for fewer students?</h1>
 <p class="lede">The number of U.S. high school graduates is projected to peak around 2025 and fall about 13% by 2041. These report cards grade ${n0(D.length)} four-year colleges on how well they can take it — and let you stress-test U.S. and international attendance shocks.</p>
 ${scenBox(rows,false)}
 <div class="cats" role="group" aria-label="Filter by label"></div>
 <div class="filters"><input type="search" id="q" placeholder="Search a college or city" aria-label="Search a college or city" value="${esc(F.q)}">
 <select id="st" aria-label="State"><option value="">All states</option>${Object.entries(STATES).map(([k,v])=>`<option value="${k}" ${F.st===k?'selected':''}>${v}</option>`).join('')}</select>
 <select id="pub" aria-label="Public or private"><option value="">Public and private</option><option value="1" ${F.pub==='1'?'selected':''}>Public</option><option value="0" ${F.pub==='0'?'selected':''}>Private nonprofit</option></select>
 <select id="sort" aria-label="Sort">${Object.entries(SORT).map(([k,v])=>`<option value="${k}" ${F.sort===k?'selected':''}>${v[0]}</option>`).join('')}</select></div>
 <label class="latest"><input type="checkbox" id="latest" ${F.latest?'checked':''}>Only colleges with fall 2026 updates (${n0(D.filter(s=>s.newer).length)})</label>
 <div id="out"></div>`;
 bindScen(rows);
 $('#latest').onchange=e=>{F.latest=e.target.checked;F.n=60;rows()};
 $('#q').oninput=e=>{F.q=e.target.value;F.n=60;rows()};
 for(const k of['st','pub','sort'])$('#'+k).onchange=e=>{F[k]=e.target.value;F.n=60;rows()};
 rows();
}
function rowHTML(s){
 const r=stress(s),c=r.cat,active=scOn();
 const shifted=active&&c!==s.cat;
 const mob=SORT[F.sort]?.[2]?.(s);
 const outCell=active&&r.score!=null?(r.delta?`${r.score}<small style="display:block;font:.72rem 'Public Sans',sans-serif;color:${r.delta<0?'var(--bad)':'var(--good)'}">${r.delta>0?'+':''}${r.delta}</small>`:r.score):(s.G.overall||'–');
 return`<li><a class="row" href="#school/${s.id}"><span class="nm"><strong>${esc(nm(s))}</strong><small>${esc(s.city)}, ${s.st} · <span class="v ${c}">${CAT[c][0]}</span>${shifted?` (was ${CAT[s.cat][0]})`:''}${mob?`<span class="mob-stat"> · ${mob}</span>`:''}</small></span><span class="n">${n0(active?r.ug1:s.ug)}</span><span class="n">${n0(s.apps)}</span><span class="n">${usdS(s.endow)}</span><span class="g">${outCell}</span><span class="g">${s.G.academics||'–'}</span><span class="g">${s.G.campus||'–'}</span></a></li>`;
}
const headHTML=n=>`<div class="row hd"><span>${n0(n)} ${n===1?'college':'colleges'}</span><span class="n">${scOn()?'Stressed UG':'Under-graduates'}</span><span class="n">Applicants</span><span class="n">Endowment</span><span class="g">${scOn()?'Score':'Outlook'}</span><span class="g">Acad.</span><span class="g">Life</span></div>`;
function rows(){
 const base=found(true),all=found(),f=SORT[F.sort][1];
 const cats=['both','academics','campus','solid','watch','trouble','closing'];
 if(base.some(s=>effCat(s)==='ungraded'))cats.push('ungraded');
 $('.cats').innerHTML=cats.map(k=>`<button data-c="${k}" aria-pressed="${F.cat===k}"><b>${n0(base.filter(s=>effCat(s)===k).length)}</b>${CAT[k][0]}</button>`).join('');
 document.querySelectorAll('.cats button').forEach(b=>b.onclick=()=>{const c=b.dataset.c;F.cat=F.cat===c?'':c;F.n=60;rows();$(`.cats [data-c=${c}]`)?.focus()});
 all.sort((a,b)=>(f(b)??-1e15)-(f(a)??-1e15));
 $('#out').innerHTML=(F.cat?`<p>${CAT[F.cat][1]}</p>`:'')+(all.length?`${headHTML(all.length)}
 <ul class="rows">${all.slice(0,F.n).map(rowHTML).join('')}</ul>`:'<p>No colleges match. Clear the search or pick another state.</p>')+(all.length>F.n?`<button class="more">Show more</button>`:'');
 const m=$('.more');if(m)m.onclick=()=>{const prev=F.n;F.n+=120;rows();document.querySelectorAll('.rows a')[prev]?.focus()};
}

// ---------- Rising and falling since 2018 ----------
const DIR={'1':['Rising','▲','up'],'0':['Holding steady','■','st0'],'-1':['Falling','▼','dn']};
const dirTag=s=>s.trend==null?'':`<span class="dir ${DIR[s.dir][2]}"><span aria-hidden="true">${DIR[s.dir][1]}</span> ${DIR[s.dir][0]}</span>`;
const pts=v=>{const x=Math.round(v*100);return(x>0?'+':x<0?'−':'')+Math.abs(x)+(Math.abs(x)===1?' pt':' pts')};
const yChg=s=>s.yield!=null&&s.was?.yield!=null?s.yield-s.was.yield:null;
// key: [name, 2018 value, 2024 value, change, value format, change format]
const MOVES={
 ug:['Undergraduates',s=>s.hist[1],s=>s.ug,s=>s.ugChange,n0,chg],
 apps:['Applications',s=>s.was?.apps,s=>s.apps,s=>s.appsChange,n0,chg],
 yield:['Admitted who enroll',s=>s.was?.yield,s=>s.yield,yChg,v=>pct(v),v=>v==null?'–':pts(v)],
 tuit:['Tuition revenue*',s=>s.was?.tuit,s=>s.was?.tuit&&s.tuitChange!=null?s.was.tuit*(1+s.tuitChange):null,s=>s.tuitChange,usdS,chg]};
const sgn=(v,f)=>{const x=f(v);return`<td class="${x[0]==='+'?'up':x[0]==='−'?'dn':''}">${x}</td>`};
function trendCard(s){
 const rows=Object.entries(MOVES).filter(([,m])=>m[3](s)!=null).map(([k,m])=>`<tr><th scope="row">${m[0]}</th><td>${m[4](m[1](s))}</td><td>${m[4](m[2](s))}</td>${sgn(m[3](s),m[5])}<td>${m[5](TY[k])}</td></tr>`).join('');
 const why=s.shift&&s.trend==null?s.shift:!s.hist[1]?'It has no fall 2018 numbers to compare with.':Math.min(s.ug,s.hist[1])<300?'It is too small to judge: a few students can swing these numbers.':'Too few of these numbers are reported for both years to give it a trend.';
 return`<section class="card" id="since"><h2>Since 2018</h2><p>${s.trend==null?why:`${dirTag(s)} Trend score <b>${s.trend} of 100</b>, where 50 is about typical. ${s.dir===0&&s.trend>=65?'It scores high but isn’t enrolling more students, so it isn’t called rising.':s.dir===0&&s.trend<=35?'It scores low but hasn’t lost students, so it isn’t called falling.':''}`}</p>${rows?`<table class="st mv"><thead><tr><th><span class="sr">Measure</span></th><th>2018</th><th>2024</th><th>Change</th><th>Typical</th></tr></thead><tbody>${rows}</tbody></table>`:''}<p class="note">${s.trend!=null&&s.shift?s.shift+' ':''}${s.joined?`2018 includes ${s.joined.length>4?`${s.joined.length} campuses`:s.joined.map(esc).join(', ')}, now part of this college. `:''}Typical is the middle college here. ${rows.includes('revenue*')?'*After discounts, in 2024 dollars, for the school years ending in 2018 and 2024. ':''}The trend score is not part of any grade. <a href="#grades">How it works</a> · <a href="#trends">See who is rising and falling</a></p></section>`;
}
const TV={up:['Rising most first',s=>s.trend],down:['Falling most first',s=>-s.trend],strong:['Strong now, but falling',s=>-s.trend,s=>s.S.overall>=55&&s.dir===-1],weak:['Shaky now, but rising',s=>s.trend,s=>s.S.overall<55&&s.dir===1],
 ug:['Biggest undergraduate growth',s=>s.ugChange],apps:['Biggest application growth',s=>s.appsChange],yield:['Biggest gain in admitted who enroll',yChg],tuit:['Biggest tuition revenue growth',s=>s.tuitChange]};
let TF={view:'up',dir:'',st:'',pub:'',size:'1000',q:'',online:false,n:50};
function trendsPage(id){
 const conf=CO.find(c=>c.id===id)||null,name=conf?cTitle(conf).replace(/^The /,''):'';
 document.title=(conf?name+' ':'')+'Rising and falling – College Report Card';
 app.innerHTML=`<h1>${conf?`Who is rising and falling in the ${esc(name)}?`:'Who is rising, and who is falling?'}</h1><p class="lede">Each college’s fall 2024 numbers against fall 2018: undergraduates, applications, how many admitted students enroll, and tuition revenue after inflation. The trend score ranks those changes against every other college, so 50 is about typical.</p>
 <div class="cats tdir" role="group" aria-label="Filter by direction"></div>
 <div class="filters tf"><select id="tv" aria-label="Show">${Object.entries(TV).map(([k,v])=>`<option value="${k}" ${TF.view===k?'selected':''}>${v[0]}</option>`).join('')}</select>
 <select id="tz" aria-label="Size" ${conf?'hidden':''}>${[['0','Any size'],['1000','1,000+ undergraduates'],['5000','5,000+ undergraduates'],['15000','15,000+ undergraduates']].map(([k,l])=>`<option value="${k}" ${TF.size===k?'selected':''}>${l}</option>`).join('')}</select>
 <select id="ts" aria-label="State"><option value="">All states</option>${Object.entries(STATES).map(([k,v])=>`<option value="${k}" ${TF.st===k?'selected':''}>${v}</option>`).join('')}</select>
 <select id="tp" aria-label="Public or private"><option value="">Public and private</option><option value="1" ${TF.pub==='1'?'selected':''}>Public</option><option value="0" ${TF.pub==='0'?'selected':''}>Private nonprofit</option></select>
 ${confSelect('tc',conf)}<input type="search" id="tq" placeholder="Find a college" aria-label="Find a college" value="${esc(TF.q)}"></div>
 <label class="latest"><input type="checkbox" id="to" ${TF.online?'checked':''}>Include colleges that are mostly online</label>
 <div id="tout"></div><p class="note">*Tuition revenue is after discounts and inflation, for the school years ending in 2018 and 2024. The typical college lost ${pct(-TY.ug)} of its undergraduates and gained ${pct(TY.apps)} in applications, partly because students now apply to more colleges. Campuses that merged are added together in both years. Colleges with under 300 undergraduates are left out. The scenario sliders don’t change this page. <a href="#grades">How it works</a></p>`;
 const paint=()=>{
  const q=TF.q.toLowerCase().trim(),v=TV[TF.view],f=v[1];
  const base=D.filter(s=>s.trend!=null&&(!conf||s.conf===conf)&&(!TF.st||s.st===TF.st)&&(TF.pub===''||s.pub===+TF.pub)&&(q?s.hay.includes(q):conf||s.ug>=+TF.size&&(TF.online||!s.online))&&(!v[2]||v[2](s)));
  $('.tdir').innerHTML=['1','0','-1'].map(k=>`<button data-d="${k}" aria-pressed="${TF.dir===k}"><b>${n0(base.filter(s=>s.dir===+k).length)}</b>${DIR[k][1]} ${DIR[k][0]}</button>`).join('');
  app.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{const k=b.dataset.d;TF.dir=TF.dir===k?'':k;TF.n=50;paint();$(`[data-d="${k}"]`).focus()});
  const a=base.filter(s=>(TF.dir===''||s.dir===+TF.dir)&&f(s)!=null).sort((x,y)=>f(y)-f(x)||y.ug-x.ug);
  const cell=(s,k)=>{const x=MOVES[k][5](MOVES[k][3](s));return`<span class="n ${x[0]==='+'?'up':x[0]==='−'?'dn':''}">${x}</span>`};
  const phone=s=>{const k=['apps','yield','tuit'].includes(TF.view)?TF.view:'ug',l={ug:'students',apps:'applications',yield:'enroll rate',tuit:'tuition'}[k];return`<span class="mob-stat"> · ${MOVES[k][5](MOVES[k][3](s))} ${l}</span>`};
  $('#tout').innerHTML=a.length?`<div class="row tr hd"><span>${n0(a.length)} ${a.length===1?'college':'colleges'}</span><span class="n">Under-graduates</span><span class="n">Applications</span><span class="n">Admitted who enroll</span><span class="n">Tuition revenue*</span><span class="g">Trend score</span></div><ul class="rows">${a.slice(0,TF.n).map(s=>`<li><a class="row tr" href="#school/${s.id}"><span class="nm"><strong>${esc(nm(s))}</strong><small>${dirTag(s)} · ${s.st} · <span class="v ${s.cat}">${CAT[s.cat][0]}</span>${phone(s)}</small></span>${Object.keys(MOVES).map(k=>cell(s,k)).join('')}<span class="g">${s.trend}</span></a></li>`).join('')}</ul>${a.length>TF.n?'<button class="more">Show more</button>':''}`:'<p>No colleges match. Try another size or state.</p>';
  const m=$('.more');if(m)m.onclick=()=>{const p=TF.n;TF.n+=100;paint();document.querySelectorAll('.rows a')[p]?.focus()};
 };
 for(const[i,k]of[['tv','view'],['tz','size'],['ts','st'],['tp','pub']])$('#'+i).onchange=e=>{TF[k]=e.target.value;if(k==='view')TF.dir='';TF.n=50;paint()};
 $('#to').onchange=e=>{TF.online=e.target.checked;TF.n=50;paint()};
 $('#to').parentNode.hidden=!!conf;
 $('#tq').oninput=e=>{TF.q=e.target.value;TF.n=50;paint()};
 $('#tc').onchange=e=>location.hash='#trends'+(e.target.value?'/'+e.target.value:'');
 paint();
}
const confSelect=(id,on)=>`<select id="${id}" aria-label="Conference"><option value="">All conferences</option>${Object.entries(DIVS).map(([k,v])=>`<optgroup label="${v}">${CO.filter(c=>c.div===k).sort((a,b)=>cTitle(a)<cTitle(b)?-1:1).map(c=>`<option value="${c.id}" ${c===on?'selected':''}>${esc(cTitle(c))}</option>`).join('')}</optgroup>`).join('')}</select>`;

const bars=(rows,max)=>{max=max||Math.max(...rows.map(r=>r[1]),1e-9);return`<div class="bars">${rows.map(([l,v,t])=>`<span>${esc(l)}</span><span><i style="width:${100*v/max}%"></i></span><span>${t}</span>`).join('')}</div>`};
const tile=(l,v,s)=>`<div><dt>${l}</dt><dd>${v}${s?`<small>${s}</small>`:''}</dd></div>`;

// ---------- SWOT map ----------
// Inside the college: ranked against every college with that number. Outside forces: fixed cutoffs. Levels are 1 slight, 2 clear, 3 major.
const LEVEL=['','Slight','Clear','Major'];
const step=(v,a,b,c)=>v==null?0:v>=c?3:v>=b?2:v>=a?1:0;
const INSIDE=[
 // name (as a strength|as a weakness), value, 1 if more is better or -1 if less is better, wording
 ['Endowment',s=>s.endowPer,1,s=>`${usd(s.endowPer)} per student`],
 ['Money left over',s=>s.margin,1,s=>Math.abs(s.margin)<.005?'About broke even over two years':s.margin<0?`Spent ${pct(-s.margin)} more than it took in over two years`:`Kept ${pct(s.margin)} of its revenue over two years, counting investment gains`],
 ['Low reliance on tuition|Heavy reliance on tuition',s=>s.tuitionDep,-1,s=>`Tuition covers ${pct(s.tuitionDep)} of spending`],
 ['Low debt|High debt',s=>s.debtRatio,-1,s=>s.debtRatio?`${usd(s.ltDebt)} long-term, ${s.debtRatio.toFixed(2)}× a year’s revenue`:'No long-term debt reported'],
 ['Large size|Small size',s=>s.fte,1,s=>`About ${n0(s.fte)} full-time students`],
 ['Enrollment trend',s=>s.ugChange,1,s=>`Undergraduates ${chg(s.ugChange)} since 2018`],
 ['Graduation rate',s=>s.grad,1,s=>`${pct(s.grad)} finish within 6 years`],
 ['Pay after college',s=>s.earn5,1,s=>`${usd(s.earn5)} typical pay 5 years after graduating`],
 ['Admitted students who enroll',s=>s.yield,1,s=>`${pct(s.yield)} say yes`],
 ['Student life',s=>s.online?null:s.S.campus,1,s=>`Graded ${s.G.campus}`]
];
let RANKS;
const miles=(a,b)=>{const r=Math.PI/180,x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 7918*Math.asin(Math.sqrt(x))};
function comboDrop(s){
 const a=SC,b=premium;SC=PRESETS.find(p=>p[0]==='combo')[2];premium=1.5;
 const r=stress(s);SC=a;premium=b;
 return s.S.overall==null?null:-r.delta;
}
function swot(s){
 RANKS=RANKS||INSIDE.map(([,f])=>D.map(f).filter(v=>v!=null).sort((a,b)=>a-b));
 const S=[],W=[],O=[],T=[],put=(box,lv,name,text)=>{if(lv)box.push([lv,name,text])};
 INSIDE.forEach(([name,f,dir,text],i)=>{
  const v=f(s);if(v==null)return;
  const a=RANKS[i];let lo=0,eq=0;for(const x of a){if(x<v)lo++;else if(x===v)eq++;else break}
  const [good,poor=good]=name.split('|');
  let p=(lo+eq/2)/a.length;if(dir<0)p=1-p;
  put(S,step(p,.6,.75,.9),good,text(s));
  // Public colleges' endowments are often held by a separate state system, so a low one isn't counted against them.
  if(!(name==='Endowment'&&s.pub))put(W,step(1-p,.6,.75,.9),poor,text(s));
 });
 if(s.margin>=0&&s.opMargin!=null)put(W,step(-s.opMargin,.02,.05,.1),'Leans on investment gains',`Without them, it would have run ${pct(-s.opMargin)} short`);
 put(W,step(s.admit,.85,.92,.97),'Little room to admit more',`Already admits ${pct(s.admit)} of applicants`);
 if(s.gone){put(T,3,'Closing or merged',esc(s.gone.note));return{S,W,O,T}}
 if(s.outlook!=null){
  put(O,step(s.outlook,.005,.03,.08),'More high school graduates',`${chg(s.outlook)} by 2035 in its students’ home states`);
  put(T,step(-s.outlook,.02,.06,.12),'Fewer high school graduates',`${chg(s.outlook)} by 2035 in its students’ home states`);
 }
 if(s.appsYoy!=null){
  put(O,step(s.appsYoy,.05,.1,.2),'Growing interest',`Applications up ${pct(s.appsYoy)} a year since 2021`);
  put(T,step(-s.appsYoy,.02,.05,.1),'Fading interest',`Applications down ${pct(-s.appsYoy)} a year since 2021`);
 }
 if(s.admit!=null)put(O,step(1-s.admit,.6,.7,.85),'Room to admit more',`Turns away ${pct(1-s.admit)} of applicants`);
 if(!s.online){
  put(O,step(s.beyond,.15,.25,.4),'Wide reach',`${pct(s.beyond)} of U.S. freshmen come from outside the ${s.region}`);
  // Only confirmed closures; students at merging colleges mostly stay put.
  const near=D.filter(x=>x!==s&&x.gone&&x.gone.url&&!/merg/i.test(x.gone.note)&&!x.online&&miles(s,x)<=50),n=near.reduce((a,x)=>a+(x.ug||0),0);
  if(near.length)put(O,step(n/Math.max(1,s.ug),0,.1,.25),'Colleges closing nearby',`${near.map(x=>esc(nm(x))).join(', ')} had ${n0(n)} undergraduates within 50 miles`);
 }
 put(T,step(s.intl,.05,.1,.2),'Exposed to visa changes',`${pct(s.intl)} of all students are international`);
 const drop=comboDrop(s);
 put(T,step(drop,8,13,18),'Hit by a combined downturn',`Outlook falls ${drop} points in the “Combined” scenario`);
 if(!s.pub&&s.total>=3000)put(T,s.endowPer>2e6?3:s.endowPer>7.5e5?2:0,'Federal endowment tax','Rich enough that it may owe the higher 4%–8% rates starting in 2026 (my estimate)');
 return{S,W,O,T};
}
function swotCard(s){
 const m=swot(s),li=([l,n,t])=>`<li><div><b>${n}</b><span class="lv"><i class="l${l}" aria-hidden="true"><u></u><u></u><u></u></i>${LEVEL[l]}</span></div><small>${t}</small></li>`;
 const box=(k,h,sub)=>{
  const a=m[k].sort((x,y)=>y[0]-x[0]),more=a.slice(5);
  return`<section class="sw ${k}"><h3>${h}</h3><p class="note">${sub}</p>${a.length?`<ul>${a.slice(0,5).map(li).join('')}</ul>`:'<p>Nothing stands out in this data.</p>'}${more.length?`<details><summary>Show ${more.length} more</summary><ul>${more.map(li).join('')}</ul></details>`:''}</section>`;
 };
 return`<section class="card" id="swot"><h2>SWOT map</h2><div class="swot">${box('S','Strengths','Inside the college, helping')}${box('W','Weaknesses','Inside the college, hurting')}${box('O','Opportunities','Outside forces that could help')}${box('T','Threats','Outside forces that could hurt')}</div><p class="note">Strengths and weaknesses compare it with every other college here. Opportunities and threats use set cutoffs, which are my judgment calls. This map stays the same when you move the sliders. <a href="#grades">How levels work</a></p></section>`;
}
const mil=v=>v>=1e6?'$'+(v/1e6).toFixed(v<1e7?1:0)+' million':usd(v);
// ---------- Pay by major ----------
function majorCard(s){
 const a=s.majors||[],kUsd=v=>'$'+Math.round(v/1e3)+'k',row=([c,p])=>{const[n,nat]=MJ[c],g=Math.round((p/nat-1)*100);return`<tr><td>${esc(n)}</td><td>${kUsd(p)}</td><td>${kUsd(nat)}</td><td class="${g>0?'up':g<0?'dn':''}">${g>0?'+':g<0?'−':''}${Math.abs(g)}%</td></tr>`};
 const head='<thead><tr><th>Major</th><th>Here</th><th>Nationally</th><th>Gap</th></tr></thead>',tb=r=>`<table class="st mj">${head}<tbody>${r.map(row).join('')}</tbody></table>`;
 if(!a.length)return`<section class="card"><h2>Pay by major</h2><p>${s.branch||s.online?'Not reported separately for this campus.':s.nofed?'Not available. These figures cover only students who got federal aid, and none is reported here.':'No major here has enough graduates for the government to publish its pay, or this campus is counted with a main campus.'}</p></section>`;
 return`<section class="card"><h2>Pay by major</h2>${s.payVs!=null?`<p>Overall, graduates earn <b>${Math.abs(s.payVs-1)<.005?'about the same as':`${pct(Math.abs(s.payVs-1))} ${s.payVs>1?'more':'less'} than`}</b> people with the same majors nationally.</p>`:'<p>Too few majors are reported to compare the whole college fairly, so its grade uses overall pay only.</p>'}${tb(a.slice(0,6))}${a.length>6?`<details class="mjm"><summary>Show ${a.length-6} more</summary>${tb(a.slice(6))}</details>`:''}<p class="note">Typical (median) pay five years after a bachelor’s degree, biggest majors first. Covers only students who got federal aid and were working. The government hides small groups: pay is published for ${s.majorsKnown} of the ${s.majorsOf} majors with recent graduates here${s.majorsKnown>a.length?`, and the ${a.length} biggest of those are listed`:''}. Living costs are not taken into account.</p></section>`;
}
// ---------- Similar schools ----------
let SIM=null; // {faith, near}, loaded with the first college page. Match rules are in scripts/similar.py
const MATCH=['','Strong match','Good match','Loose match'];
const FAITH=x=>SIM.faith[x.id];
const than=(a,b,k,hi,lo)=>b[k]>a[k]?hi:lo;
const ALIKE={
 admit:()=>'admit rate',sat:()=>'test scores',grad:()=>'graduation rate',size:()=>'size',gradShare:()=>'share of graduate students',
 pub:a=>a.pub?'both public':'both private',faith:a=>'both '+FAITH(a),majors:()=>'majors',dorm:()=>'dorm space',reach:()=>'in-state share',price:()=>'real price',
 sports:(a,b)=>{const n=[a,b].filter(x=>(x.fbRev||0)+(x.bbRev||0)>=15e6).length;return n===2?'big-time sports':n?'sports money':'no big-time sports'},miles:(a,b)=>{const m=miles(a,b);return m<1?'same town':`${n0(m)} ${Math.round(m)===1?'mile':'miles'} away`}};
const DIFFER={
 admit:(a,b)=>than(a,b,'admit','easier to get into','harder to get into'),sat:(a,b)=>than(a,b,'sat','higher test scores','lower test scores'),
 grad:(a,b)=>than(a,b,'grad','higher graduation rate','lower graduation rate'),size:(a,b)=>than(a,b,'ug','bigger','smaller'),
 gradShare:(a,b)=>b.gradTot/b.total>a.gradTot/a.total?'more graduate students':'fewer graduate students',pub:(a,b)=>b.pub?'public':'private',
 faith:(a,b)=>FAITH(b)||'no religious affiliation',majors:()=>'different majors',dorm:(a,b)=>than(a,b,'dorm','more dorm space','less dorm space'),
 reach:(a,b)=>than(a,b,'inState','more in-state students','more from out of state'),price:(a,b)=>than(a,b,'net','costs more','costs less'),
 sports:(a,b)=>(b.fbRev||0)+(b.bbRev||0)>(a.fbRev||0)+(a.bbRev||0)?'bigger sports':'smaller sports',miles:(a,b)=>`${n0(miles(a,b))} miles away`};
function similarHTML(s){
 const near=(SIM.near[s.id]||[]).map(([i,lv,al,df])=>({s:D.find(x=>x.id===i),lv,al,df})).filter(x=>x.s);
 if(!near.length)return'<h2>Similar schools</h2><p>No matches found.</p>';
 const row=({s:b,lv,al,df})=>{const r=stress(b);return`<li><a href="#school/${b.id}"><img alt="" src="${logo(b)}" loading="lazy" onerror="this.style.visibility='hidden'"><span><strong>${esc(nm(b))}</strong><small>${esc(b.city)}, ${b.st} · ${MATCH[lv]}</small>${al.length?`<small><b>Alike:</b> ${esc(al.map(k=>ALIKE[k](s,b)).join(', '))}</small>`:''}${df.length?`<small><b>Different:</b> ${esc(df.map(k=>DIFFER[k](s,b)).join(', '))}</small>`:''}<small class="v ${r.cat}">${CAT[r.cat][0]}${r.score!=null?` · outlook ${r.score}`:''}</small></span></a></li>`};
 const me=stress(s).score,all=near.map(x=>stress(x.s).score).filter(x=>x!=null),above=all.filter(x=>x>me).length,tie=all.filter(x=>x===me).length;
 const rank=me!=null&&all.length>=4?`<p>${above===0?(tie?`Its outlook score of <b>${me}</b> ties for the best in this group.`:`Its outlook score of <b>${me}</b> is better than all ${all.length} of these${all.length<near.length?' with a score':''}.`):above===all.length?`Its outlook score of <b>${me}</b> is lower than all ${all.length} of these${all.length<near.length?' with a score':''}.`:`Its outlook score is <b>${me}</b>. ${above} of the ${all.length} below${all.length<near.length?' with a score':''} ${above===1?'is':'are'} higher.`}</p>`:'';
 const loose=near[0].lv===3?'<p>This college is unusual, so nothing here is a close match. These are the nearest.</p>':'';
 return`<h2>Similar schools</h2>${loose}${rank}<ul class="sim">${near.slice(0,4).map(row).join('')}</ul><details class="mjm"><summary>Show ${near.length-4} more</summary><ul class="sim">${near.slice(4).map(row).join('')}</ul></details><p><a class="btn" href="#compare/${[s,...near.slice(0,3).map(x=>x.s)].map(x=>x.id).join(',')}">Compare with the top three</a></p><p class="note">Matched on selectivity, size, majors, location, sports and cost, not on money or outlook. The weights are my judgment calls. <a href="#grades">How it works</a></p>`;
}
async function similar(s){
 try{SIM=SIM||await fetch('data/similar.json?v=12').then(r=>{if(!r.ok)throw 0;return r.json()})}catch(e){const el=$('#similar');if(el)el.innerHTML='<h2>Similar schools</h2><p>The matches could not load. Refresh the page to try again.</p>';return}
 const el=$('#similar');if(el&&+el.dataset.id===s.id){const open=el.querySelector('details')?.open;el.innerHTML=similarHTML(s);if(open)el.querySelector('details').open=true}
}
function lifeCard(s){
 if(s.online)return'';
 const a=(s.appHist||[]).map((v,i)=>[2018+i,v]).filter(x=>x[1]!=null),m=a.length?Math.max(...a.map(x=>x[1])):1,r=(l,v)=>`<tr><th scope="row">${l}</th><td>${v}</td></tr>`;
 return`<section class="card"><h2>Student life</h2><div class="two" style="margin:0"><div><table>${r('Football revenue',s.fbRev?mil(s.fbRev):'None reported')}${s.crowd?r('Average home football crowd',n0(s.crowd)):''}${r("Men's basketball revenue",s.bbRev?mil(s.bbRev):'None reported')}${r('In a fraternity or sorority',s.greek!=null?(s.greek?pct(s.greek):'No Greek life'):'Not known')}${r('Dorm beds, as share of undergraduates',pct(s.dorm))}${r(`Freshmen from outside the ${s.region}`,s.beyond!=null?pct(s.beyond):'Too few reported')}</table><p class="note">Sports revenue is what the college reported for 2024–25 and can include its own support. Outside the ${s.region} is a share of U.S. freshmen, because no one publishes applicants by home state.</p></div>
 <div><h3>Applicants each fall</h3>${a.length?`<div class="cols" style="gap:.4rem">${a.map(([y,v])=>`<div><b>${v>=1e4?Math.round(v/1e3)+'k':v>=1e3?(v/1e3).toFixed(1)+'k':v}</b><i style="height:${Math.max(1,105*v/m)}px"></i>${y}</div>`).join('')}</div>${s.appsYoy!=null?`<p>${s.appsYoy>=0?'Up':'Down'} ${(Math.abs(s.appsYoy)*100).toFixed(1)}% a year since 2021.</p>`:''}`:'<p>Not reported.</p>'}</div></div></section>`;
}
function subjects(s){
 const g=s.G,miss=k=>g[k]||'–';
 return[
 ['academics','Academics',s.S.academics==null?'Not enough data to grade.':[s.grad!=null&&`${pct(s.grad)} graduate within 6 years`,s.sat&&`median SAT ${n0(s.sat)}`,s.admit!=null&&`${pct(s.admit)} admitted`,s.yield!=null&&`${pct(s.yield)} of those enroll`,s.earn5!=null?`${usd(s.earn5)} typical pay 5 years after graduating`:'no federal job data',s.payVs!=null&&`${chg(s.payVs-1)} against the same majors nationally`].filter(Boolean).join(', ')],
 ['campus','Student life',s.online?'Mostly online, so not graded.':s.S.campus==null?'Not enough data to grade.':[Math.max(s.fbRev||0,s.bbRev||0)>=15e6&&`${mil((s.fbRev||0)+(s.bbRev||0))} a year from football and men's basketball`,s.greek!=null?(s.greek?`${pct(s.greek)} in fraternities or sororities`:'no Greek life'):'Greek life not known',s.dorm!=null&&`dorm beds for ${pct(s.dorm)} of undergraduates`].filter(Boolean).join(', ')],
 ['money','Money',s.branch?'Reported with its main campus, so not graded here.':s.partial?'Shares its books with a parent school, so not graded.':s.federal?'Paid for by Congress, so not graded.':s.S.money==null?'Not enough data to grade.':`${usd(s.endowPer)} in endowment per student, tuition covers ${pct(s.tuitionDep)} of spending`],
 ['demand','Demand',s.S.demand==null?'Not enough data to grade.':[s.ugChange!=null&&`undergraduates ${chg(s.ugChange)} since 2018`,s.appsChange!=null&&`applications ${chg(s.appsChange)}`].filter(Boolean).join(', ')||'Based on admit rate.'],
 ['supply','Future students',`High school graduates in its students' home states: ${chg(s.outlook)} from 2025 to 2035`],
 ['size','Size',`About ${n0(s.fte)} full-time-equivalent students`]].map(([k,t,d])=>`<div class="subj"><span class="g">${miss(k)}</span><div><b>${t}</b><span>${d}</span></div></div>`).join('');
}
function newerLine(s){
 const w=s.newer;if(!w)return '';
 const g=w.apps&&s.apps&&!w.note?w.apps/s.apps-1:null;
 const since=g==null?'':Math.abs(g)<.005?' (about the same as 2024)':` (${w.about?'about ':''}${chg(g)} since 2024)`;
 const parts=[w.apps?`${w.about?w.about+' ':''}${n0(w.apps)} applicants${since}`:'',w.admits?`${n0(w.admits)} students admitted`:'',w.admit?`${pct(w.admit,w.admit<.2&&Math.abs(w.admit*100-Math.round(w.admit*100))>1e-6?1:0)} admitted`:''].filter(Boolean).join(', ');
 return `<p><b>Newer, from the college:</b> fall ${w.fall}: ${parts}. ${w.note?esc(w.note)+' ':''}<a href="${esc(w.url)}" rel="noopener">Source</a></p><p class="note">The boxes above and the grades use fall 2024 admissions, so every college is compared on the same year. Colleges may count applications a little differently from the federal figures, so treat the change as approximate.</p>`;
}
function schoolStressHTML(s){
 const r=stress(s),ug=s.ug||0,ugI=Math.min(ug,s.ugIntl||0),ugD=Math.max(0,ug-ugI),gr=s.gradTot||0,grI=Math.min(gr,s.gradIntl||0),grD=Math.max(0,gr-grI),tot=Math.max(1,ug+gr);
 const row=(l,v)=>`<tr><th scope="row">${l}</th><td>${v}</td></tr>`;
 const mixRows=[['U.S. undergrads',ugD,`${n0(ugD)} (${pct(ugD/tot)})`],['Intl undergrads',ugI,`${n0(ugI)} (${pct(ugI/tot)})`],['U.S. grad students',grD,`${n0(grD)} (${pct(grD/tot)})`],['Intl grad students',grI,`${n0(grI)} (${pct(grI/tot)})`]].filter(x=>x[1]>0);
 const finRows=s.opRev&&s.opExp?`<table>
  ${row('Normalized operating margin',`${chg(r.opM0,1)}${scOn()&&r.opM1!=null?` → <b class="${r.opM1<0?'scen-hit':'scen-ok'}">${chg(r.opM1,1)}</b>`:''}`)}
  ${row('Net tuition revenue (FY24)',`${usd(s.tuitRev)}${scOn()&&r.tuitChg?` (${r.tuitChg>=0?'+':'−'}${usd(Math.abs(r.tuitChg))})`:''}`)}
  ${row('Dorms, dining & auxiliaries',`${usd(s.auxRev)}${scOn()&&r.auxChg?` (${r.auxChg>=0?'+':'−'}${usd(Math.abs(r.auxChg))})`:''}`)}
  ${row('Long-term PP&E / bond debt',s.ltDebt!=null?`${usd(s.ltDebt)}${s.debtRatio!=null?` (${s.debtRatio.toFixed(2)}× op. rev.)`:''}`:'Not reported separately')}
  ${scOn()&&r.gap!=null?row('Stressed operating surplus / deficit',`<b class="${r.gap<0?'scen-hit':'scen-ok'}">${usd(r.gap)}/yr</b>${r.runway!=null?` (${r.runway>50?'small next to its endowment':r.runway<1?'more than its whole endowment':`its whole endowment would cover about ${n0(r.runway)} ${Math.round(r.runway)===1?'year':'years'}`})`:''}`):''}
 </table>`:'<p class="note">Operating budget and debt aren’t fully reported for this campus on its own.</p>';
 const outcome=scOn()?`<p class="scen-sum"><b>Under this scenario:</b> Undergrads ${chg(r.ugPct)} (${n0(ug)} → ${n0(r.ug1)})${gr?`, grad ${chg(r.grPct)} (${n0(gr)} → ${n0(r.gr1)})`:''}. ${r.score!=null?`Outlook score: <b>${s.S.overall} → ${r.score}</b> (<span class="v ${r.cat}">${CAT[r.cat][0]}</span>).`:''}</p>`:'';
 return`<div class="two" style="margin:0"><div><h3>Undergrad vs. graduate mix</h3>${bars(mixRows,tot)}<p style="margin:.7rem 0 0"><b>Could it survive grad-only?</b> ${gradSurvival(s)}</p></div>
 <div><h3>Operating budget &amp; debt exposure</h3>${finRows}<p class="note">Normalized operating margin strips stock-market swings and credits a steady 4.5% endowment draw. Stress test assumes international students pay ${premium}× what U.S. students pay and 65%–75% of campus costs (including debt) are fixed short-term.</p></div></div>${outcome}`;
}
function school(id){
 const s=D.find(x=>x.id===+id);
 if(!s){app.innerHTML='<h1>College not found</h1><p><a href="#list">See all colleges</a></p>';return}
 const homes=s.homes||[],k=s.homeKnown||0,raceT=s.race.reduce((a,b)=>a+b,0);
 const hist=[2013,2018,2023,2024].map((y,i)=>[y,s.hist[i]]).filter(x=>x[1]!=null),hm=Math.max(...hist.map(x=>x[1]));
 const other=homes.filter(h=>h[0]!==s.st),shown=other.slice(0,10);
 document.title=nm(s)+' – College Report Card';
 app.innerHTML=`<a class="back" href="#list">← All colleges</a>
 <section class="card"><div class="head"><img alt="" src="${logo(s)}" onerror="this.remove()"><div><h1>${esc(nm(s))}</h1><p>${esc(s.city)}, <a href="#state/${s.st}">${STATES[s.st]}</a> · ${s.pub?'Public':'Private nonprofit'}${s.hbcu?' · HBCU':''}${s.conf?` · <a href="#conf/${s.conf.id}">${esc(cTitle(s.conf))}</a>`:''} · <a href="https://${esc(s.web)}" rel="noopener">${esc(s.web.split('/')[0])}</a></p></div></div>
 <p class="verdict" id="verdict"></p>${s.branch?'<p class="note">This is a branch campus. Its money is counted with the main campus, so it gets no overall grade.</p>':s.partial?'<p class="note">This campus reports only part of its money and shares the rest with a parent school or system, so it gets no overall grade.</p>':''}<p><button id="cmp"></button></p></section>
 <section class="card"><dl>${tile('Endowment',usd(s.endow),s.endowPer!=null?usd(s.endowPer)+' per student':s.branch?'Held by the main campus':s.federal?'Federally funded':'Not reported')}${tile('Undergraduates',n0(s.ug),`${n0(s.total)} with graduate students`)}${tile('Applicants',n0(s.apps),s.apps!=null?`${chg(s.appsChange)} since 2018`:'Open admission or not reported')}${tile('Admitted',pct(s.admit),s.yield!=null?`${pct(s.yield)} of those enroll`:'')}${tile('Graduate in 6 years',pct(s.grad),s.pellGrad!=null?`${pct(s.pellGrad)} of Pell students`:'')}${tile('Typical earnings',usd(s.earn),'10 years after starting')}</dl>${newerLine(s)}</section>
 ${trendCard(s)}
 <section class="card" id="similar" data-id="${s.id}"><h2>Similar schools</h2><p>Loading…</p></section>
 ${swotCard(s)}
 ${scenBox(()=>{},true)}
 <section class="card"><h2>Undergrad vs. grad, debt &amp; stress test</h2><div id="sc-detail"></div></section>
 <div class="two"><section class="card"><h2>Grades</h2>${subjects(s)}<p class="note">Graded on a curve against every college here. <a href="#grades">How grading works</a></p></section>
 <section class="card"><h2>Undergraduates each fall</h2><div class="cols">${hist.map(([y,v])=>`<div><b>${n0(v)}</b><i style="height:${Math.max(1,105*v/hm)}px"></i>${y}</div>`).join('')}</div></section></div>
 ${majorCard(s)}
 ${lifeCard(s)}
 <section class="card"><h2>Where freshmen come from</h2>${k>=10?`<div class="two" style="margin:0"><div class="map"><div id="map"></div><p class="pick" id="pick" aria-live="polite">Tap a state for its count.</p><div class="key" id="key"></div></div>
 <div>${bars([['In state',s.inState,pct(s.inState)],['Other states',Math.max(0,1-s.inState-s.foreign),pct(Math.max(0,1-s.inState-s.foreign))],['International',s.foreign,pct(s.foreign)]],1)}<h3>Top other states</h3>${shown.length?bars(shown.map(([a,v])=>[STATES[a],v,n0(v)])):'<p>None reported.</p>'}</div></div><p class="note">First-time undergraduates in fall 2024 whose home was reported (${n0(k)}). U.S. territories count with other states.</p>`:'<p>Too few students reported to show.</p>'}</section>
 <div class="two"><section class="card"><h2>Race and ethnicity</h2>${bars(s.race.map((v,i)=>[RACE[i],v/raceT,pct(v/raceT)]).filter(r=>r[1]>0).sort((a,b)=>b[1]-a[1]))}<p class="note">Undergraduates, fall 2024. The government counts international students as their own group.${noRace(s)?' This college does not report it.':` Of all students, including graduate students, ${pct(s.intl)} are international.`}</p></section>
 <section class="card"><h2>Need and price</h2>${bars([...(s.nofed?[]:[['Pell Grant (low income)',s.pell||0,pct(s.pell)]]),['Any grant or scholarship',s.grant||0,pct(s.grant)],...(s.nofed?[]:[['Federal loans',s.loans||0,pct(s.loans)]])],1)}${s.nofed?'<p>No Pell Grants or federal loans reported. Colleges like this usually don’t take federal student aid, so this doesn’t show how many students have need.</p>':''}<h3>What a year costs</h3><table><tr><th scope="row">Published tuition and fees${s.tuitOut!==s.tuitIn?', in state':''}</th><td>${usd(s.tuitIn)}</td></tr>${s.tuitOut!==s.tuitIn?`<tr><th scope="row">Published, out of state</th><td>${usd(s.tuitOut)}</td></tr>`:''}<tr><th scope="row">Average real price after grants, with living costs</th><td>${usd(s.net)}</td></tr><tr><th scope="row">Same, family income up to $30,000</th><td>${usd(s.netLow)}</td></tr><tr><th scope="row">Same, family income over $110,000</th><td>${usd(s.netHigh)}</td></tr></table><p class="note">Undergraduate aid, 2023–24${s.pub?'; real prices are for in-state students':''}. The federal data doesn't split need-based from merit aid${s.nofed?'':', so Pell share is the best measure of need'}.</p></section></div>`;
 const paintSchool=()=>{
  const r=stress(s),c=r.cat;
  $('#verdict').innerHTML=`<span class="v ${c}">${CAT[c][0]}${scOn()&&c!==s.cat?` (baseline: ${CAT[s.cat][0]})`:''}</span>${s.gone?esc(s.gone.note)+(s.gone.url?` <a href="${esc(s.gone.url)}" rel="noopener">Source</a>`:''):CAT[c][1]}${s.S.overall!=null?` Outlook score: <b>${scOn()?`${r.score} of 100</b> (baseline ${s.S.overall})`:`${s.S.overall} of 100</b> (${s.G.overall})`}.`:''}`;
  $('#sc-detail').innerHTML=schoolStressHTML(s);
  similar(s);
 };
 paintSchool();
 bindScen(paintSchool);
 if(k>=10)map(s);
 const cb=$('#cmp'),paint=()=>{cb.textContent=CMP.includes(s.id)?`Go to comparison (${CMP.length})`:CMP.length>=4?'Comparison is full (4). Open it':'Add to comparison'};paint();
 cb.onclick=()=>{if(CMP.includes(s.id)||CMP.length>=4)location.hash='#compare/'+CMP.join(',');else{CMP.push(s.id);paint()}};
}
async function map(s){
 try{geo=geo||await fetch('https://cdn.jsdelivr.net/npm/us-atlas@3/states-albers-10m.json').then(r=>r.json())}catch(e){const m=$('#map');if(m)m.textContent='The map could not load. The list still has the numbers.';return}
 if(!$('#map')||location.hash!=='#school/'+s.id)return;
 const h=Object.fromEntries(s.homes||[]),code=Object.fromEntries(Object.entries(STATES).map(([a,b])=>[b,a])),k=s.homeKnown;
 const bin=v=>!v?0:v/k<.01?1:v/k<.05?2:v/k<.2?3:4;
 const path=g=>(g.type==='Polygon'?[g.coordinates]:g.coordinates).map(p=>p.map(r=>'M'+r.map(c=>c[0].toFixed(1)+','+c[1].toFixed(1)).join('L')+'Z').join('')).join('');
 const fs=topojson.feature(geo,geo.objects.states).features.filter(f=>code[f.properties.name]).sort((a,b)=>(code[a.properties.name]===s.st)-(code[b.properties.name]===s.st));
 $('#map').innerHTML=`<svg viewBox="0 0 975 610" role="img" aria-label="Map of freshmen by home state; the list beside it has the top states">${fs.map(f=>{const c=code[f.properties.name];return`<path data-s="${c}" class="${c===s.st?'home':''}" style="fill:var(--h${bin(h[c])})" d="${path(f.geometry)}"/>`}).join('')}</svg>`;
 $('#key').innerHTML=['None','Under 1%','1–5%','5–20%','20% or more'].map((t,i)=>`<span><i style="background:var(--h${i})"></i>${t}</span>`).join('');
 const show=e=>{const p=e.target.closest('path');if(!p)return;const c=p.dataset.s,v=h[c]||0,x=HS[c];document.querySelectorAll('.map .on').forEach(o=>o.classList.remove('on'));p.classList.add('on');$('#pick').textContent=`${STATES[c]}: ${n0(v)} freshmen (${pct(v/k)}). Its high school graduates: ${chg(x[3]/x[1]-1)} by 2035.`};
 $('#map').onclick=show;$('#map').onmouseover=show;
}
function grades(){
 const b=BT.private.map(r=>`<tr><td>${r[0]===0?'Under 40 (elevated risk)':r[1]>100?'55 or more (solid or elite)':'40 to 54 (watch list)'}</td><td>${n0(r[2])}</td><td>${n0(r[3])} (${pct(r[3]/r[2])})</td></tr>`).join('');
 app.innerHTML=`<div class="prose"><h1>How grading works</h1><p>Every college gets six grades. Four of them make up its <b>outlook</b>: how well it can take a drop in students. The other two decide whether it is elite. The weights are my judgment calls, so here they are.</p>
 <section class="card"><h2>Outlook (0 to 100)</h2><table><tr><th scope="row">Money, 40%</th><td>Endowment per student, revenue against spending over two years, and how much of its spending tuition has to cover.</td></tr><tr><th scope="row">Demand, 30%</th><td>Change in undergraduates and applications since 2018, and how selective it is.</td></tr><tr><th scope="row">Size, 20%</th><td>Small colleges close far more often.</td></tr><tr><th scope="row">Future students, 10%</th><td>Projected change in high school graduates by 2035 in the states its freshmen actually come from.</td></tr></table></section>
 <section class="card"><h2>Scenario stress test</h2><p>The scenario sliders split each college's enrollment into four federal buckets: U.S. undergrads, international undergrads, U.S. graduate students, and international graduate students (IPEDS fall 2024).</p><table><tr><th scope="row">Operating margin</th><td>Strips volatile investment gains out of FY24 revenue and credits a steady 4.5% endowment draw, so bull-market gains don't mask a tight operating budget.</td></tr><tr><th scope="row">Tuition &amp; dorms</th><td>International students are assumed to pay 1.5× what U.S. students pay (they receive less aid). You can change that from 1× to 2×. Auxiliary/dorm revenue scales with undergraduate enrollment, not grad enrollment.</td></tr><tr><th scope="row">Fixed costs &amp; debt</th><td>When enrollment drops, 65% of expenses are treated as fixed in the short run — rising to 75% for colleges carrying heavy long-term PP&amp;E/bond debt relative to operating revenue.</td></tr><tr><th scope="row">Selectivity backfill</th><td>When enabled, highly selective colleges (under 15% admit rate) backfill up to 92% of lost domestic undergrad seats from their waitlist; open-admission schools absorb the full drop. International grad programs backfill far less easily.</td></tr></table><p class="note">Limits: Federal IPEDS files do not separate undergrad from graduate tuition revenue, nor do they separate funded PhD students (who receive stipends) from full-pay professional or master's students. Treat scenario scores as directional stress tests, not audited forecasts.</p></section>
 <section class="card"><h2>SWOT map</h2><p>Each college page sorts its numbers into strengths, weaknesses, opportunities and threats. Every item gets a level: slight, clear or major.</p><table><tr><th scope="row">Strengths and weaknesses</th><td>Compared with every college here. Better than 60% is slight, 75% is clear and 90% is major; weaknesses work the same way in reverse. Two are set cutoffs instead: admitting 85%, 92% or 97% of applicants, and running 2%, 5% or 10% short without investment gains.</td></tr><tr><th scope="row">Opportunities</th><td>High school graduates growing 0.5%, 3% or 8% by 2035. Applications growing 5%, 10% or 20% a year. Turning away 60%, 70% or 85% of applicants. 15%, 25% or 40% of freshmen from outside its region. Confirmed closures within 50 miles, by how many undergraduates they had: any, 10% or 25% of this college's own.</td></tr><tr><th scope="row">Threats</th><td>High school graduates falling 2%, 6% or 12% by 2035. Applications falling 2%, 5% or 10% a year. 5%, 10% or 20% international students. Losing 8, 13 or 18 outlook points in the “Combined” scenario. A possible higher endowment tax is clear, or major above $2 million per student.</td></tr></table><p class="note">The cutoffs are my judgment calls. The map does not change any grade. A missing number is left out, so a short list can mean little data. Public colleges are not marked down for a small endowment, because a separate state system often holds the money.</p></section>
 <section class="card"><h2>Elite or not</h2><table><tr><th scope="row">Academics</th><td>Test scores and admit rate 35%, pay five years after graduating 25% (half overall pay, half pay against the same majors nationally), graduation rate 20%, admitted students who enroll (yield) 10%, freshmen who return 10%. Full marks sit near the best in the country, such as a median SAT of 1,570 or typical pay of $150,000. Elite is 78 or more.</td></tr><tr><th scope="row">Student life</th><td>A college's best two of three tests, 65%: big-time men's football or basketball, Greek life, and living on campus. The rest is freshmen from outside its region 12%, yearly growth in applicants since 2021 12%, and number of applicants 11%. Elite is 78 or more, and a college without big-time sports also needs at least 25% of students in Greek life.</td></tr></table><p class="note">Pay depends a lot on major, so half the pay score compares graduates with people who had the same major anywhere in the country. That needs published pay for at least 50 graduates and a third of the degrees; elsewhere, mostly small colleges, overall pay counts alone, which still favors engineering and business. Pay covers only students who got federal aid. The share of graduates working is not graded, because small gaps in it swung the top scores too much. Where a number is missing, the other measures count for more. Reputation is not graded, because there is no free data on it for every college.</p><p class="note">Sports counts only men's football and men's basketball, by the money they bring in and average football crowds, so Ivy League teams score zero. One strength alone is not enough: Harvard houses nearly everyone but has no Greek life or big-time sports. Greek numbers cover about 330 colleges. Where they are missing, the grade uses the other two tests, so a college with strong Greek life we can't see may be graded too low.</p><p class="note">Elite labels also need an outlook of 55 or more.</p></section>
 <section class="card"><h2>Conference report cards</h2><p>A conference’s score is the plain average of its members, with every college counting the same. Its letter is the one a single college would get with that average score. At least half the members need a grade, or it is left blank. Membership follows men’s basketball.</p></section>
 <section class="card"><h2>Rising and falling</h2><p>The trend score asks who has gained or lost ground since fall 2018. Each change is ranked against every college here, from 0 to 100, then averaged.</p><table><tr><th scope="row">Undergraduates, 40%</th><td>Growth or loss from fall 2018 to fall 2024.</td></tr><tr><th scope="row">Applications, 20%</th><td>Growth or loss over the same years. Ranking helps here, because students everywhere now apply to more colleges.</td></tr><tr><th scope="row">Admitted who enroll, 20%</th><td>Change in the share of admitted students who say yes.</td></tr><tr><th scope="row">Tuition revenue, 20%</th><td>After discounts and inflation, for the school years ending in 2018 and 2024.</td></tr></table><p>A college is <b>rising</b> at 65 or more if it also has more undergraduates than in 2018, and <b>falling</b> at 35 or less if it has fewer. Everything else is holding steady.</p><p class="note">The weights and cutoffs are my judgment calls, and the score is not part of any grade. When a number is missing, the others count for more; under 60% of the weight, or under 300 undergraduates, gets no score. Merged campuses are added together in 2018, here and in the grades. A full college that chooses not to grow, such as Harvard, will usually show as steady. Endowments are left out because many public colleges changed how they report them. 2018 to 2024 includes the pandemic, so some of these moves may be fading.</p></section>
 <section class="card"><h2>Similar schools</h2><p>Each college is measured against every other one, and the eight closest are listed. The question is what a college is like, not how it is doing, so endowment, enrollment change and the outlook score are left out. That makes it fair to compare outlooks within the list.</p><table><tr><th scope="row">Selectivity and results, 30%</th><td>Admit rate 11, test scores 11, graduation rate 8.</td></tr><tr><th scope="row">Size and type, 29%</th><td>Undergraduates 12, public or private 8, religious affiliation 5, share of graduate students 4.</td></tr><tr><th scope="row">Majors, 12%</th><td>How much the mix of recent bachelor’s degrees overlaps.</td></tr><tr><th scope="row">Place and students, 14%</th><td>Distance 9, share of freshmen from in state 5.</td></tr><tr><th scope="row">Campus and cost, 15%</th><td>Football and men’s basketball revenue 7, dorm space 5, average real price 3.</td></tr></table><p class="note">The weights and cutoffs are my judgment calls. A gap is added when only one of two colleges is an HBCU, a women’s or men’s college, a federal academy, mostly online, or a specialist school such as an art school or seminary. When only one college reports a number, that counts as a moderate gap. About a fifth of matches are loose; unusual colleges may have no close match. Similar does not mean equal in quality, and it does not change any grade.</p></section>
 <section class="card"><h2>Does it work?</h2><p>I scored private colleges using only 2018 enrollment and finances, then checked which had closed, merged or announced it by December 2026.</p><table><tr><th>2018 score</th><th>Colleges</th><th>Closed or merged</th></tr>${b}</table><p class="note">A college that closed had scored lower than one that survived ${pct(BT.auc)} of the time (a coin flip would be 50%). I knew about some of these closures when I set the weights, and the student projections are from 2024, so real forecasts will be less accurate. Most colleges with low scores are still open.</p></section>
 <section class="card"><h2>What's missing</h2><ul class="pm"><li>An overall grade for branch campuses and others that share their books with a parent school. They are marked “Limited data.”</li><li>Mostly two-year colleges, for-profits, U.S. territories, and colleges with under 100 undergraduates.</li><li>Need-based aid on its own. Pell share stands in for it.</li><li>Money raised by separate state university systems, which can make a public campus look poorer than it is.</li><li>Changes after fall 2024, except announced closures I found. That list is not complete.</li><li>When a college closes and another takes in its students without a formal merger, that still looks like growth.</li></ul></section>
 <section class="card"><h2>Sources</h2><ul class="pm"><li><a href="https://nces.ed.gov/ipeds/">IPEDS</a>, U.S. Department of Education: enrollment, religious affiliation, admissions, home states, aid, finances (provisional 2024 files)</li><li><a href="https://collegescorecard.ed.gov/data/">College Scorecard</a>: earnings, pay by major, the mix of majors and share of graduates working</li><li><a href="https://ope.ed.gov/athletics/">Equity in Athletics</a>, U.S. Department of Education: football and men's basketball revenue, 2024–25</li><li><a href="https://www.collegetransitions.com/dataverse/greek-life">College Transitions</a>: fraternity and sorority membership, from Common Data Set forms</li><li><a href="https://zachzc3.github.io/cfb-cross-era-sim/">CFB Cross-Era Sim</a>, from CollegeFootballData and Wikipedia: home football crowds, 2025 and 2026</li><li><a href="https://www.espn.com/mens-college-basketball/standings">ESPN</a>: Division I conference members for 2026–27, and conference logos. Other divisions come from IPEDS, 2025–26</li><li><a href="https://www.wiche.edu/knocking/">WICHE, Knocking at the College Door (2024)</a>: high school graduates by state</li><li><a href="https://www.bestcolleges.com/research/closed-colleges-list-statistics-major-closures/">BestColleges</a>, Higher Ed Dive, Bryan Alexander and the colleges themselves: closures</li><li><a href="https://data.bls.gov/timeseries/CUUR0000SA0">Bureau of Labor Statistics</a>: consumer prices, used to put 2018 tuition revenue in 2024 dollars</li></ul></section></div>`;
}

let CMP=[];
const noRace=s=>s.race[8]>=.99*s.race.reduce((a,b)=>a+b,0);
const GROUPS=[['elite','Elite',['both','academics','campus']],['solid','Solid',['solid']],['watch','Watch list',['watch']],['trouble','Elevated risk or closing',['trouble','closing']]];
const grp=s=>(GROUPS.find(g=>g[2].includes(effCat(s)))||[''])[0];
const shape=(g,x,y,r)=>g==='elite'?`M${x-r},${y-r}h${2*r}v${2*r}h${-2*r}z`:g==='watch'?`M${x},${y-1.25*r}L${x+1.2*r},${y+r}H${x-1.2*r}z`:g==='trouble'?`M${x},${y-1.4*r}L${x+1.4*r},${y}L${x},${y+1.4*r}L${x-1.4*r},${y}z`:`M${x-r},${y}a${r},${r} 0 1,0 ${2*r},0a${r},${r} 0 1,0 ${-2*r},0`;
const icon=g=>`<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path class="d ${g}" d="${shape(g,8,8,4.6)}"/></svg>`;
let showG=new Set(GROUPS.map(g=>g[0]));

async function dots(el,schools,st){
 try{geo=geo||await fetch('https://cdn.jsdelivr.net/npm/us-atlas@3/states-albers-10m.json').then(r=>r.json())}catch(e){el.textContent='The map could not load. The lists below still have everything.';return}
 if(!el.isConnected)return;
 const proj=d3.geoAlbersUsa().scale(1300).translate([487.5,305]),path=d3.geoPath(),code=Object.fromEntries(Object.entries(STATES).map(([a,b])=>[b,a]));
 const fs=topojson.feature(geo,geo.objects.states).features.filter(f=>code[f.properties.name]);
 let box=[0,0,975,610];
 if(st){const [[a,b],[c,d]]=path.bounds(fs.find(f=>code[f.properties.name]===st)),m=Math.max(c-a,d-b)*.06+1;box=[a-m,b-m,c-a+2*m,d-b+2*m]}
 const u=Math.max(box[2]/Math.min(975,el.clientWidth||600),box[3]/520),R=st?6:innerWidth<760?2.6:4;
 const pts=schools.map(s=>{const p=proj([s.lon,s.lat]);return p&&grp(s)&&{s,g:grp(s),x:p[0],y:p[1]}}).filter(Boolean);
 const draw=()=>{const vis=pts.filter(p=>showG.has(p.g));
  el.innerHTML=`<svg viewBox="${box.map(v=>v.toFixed(2)).join(' ')}" style="max-height:520px" role="img" aria-label="Map of colleges by label. Use the Colleges tab or state links below for a full table.">${fs.map(f=>`<path class="land ${code[f.properties.name]===st?'in':''}" style="stroke-width:${u}" d="${path(f)}"/>`).join('')}${[1,2,3,0].map(i=>GROUPS[i]).map(g=>vis.filter(p=>p.g===g[0]).map(p=>`<path class="d ${p.g}" style="stroke-width:${.8*u}" d="${shape(p.g,+p.x.toFixed(1),+p.y.toFixed(1),+(R*u).toFixed(2))}"/>`).join('')).join('')}<path class="ring" d=""/></svg>`;
  const svg=el.firstChild,near=e=>{const m=svg.getScreenCTM().inverse(),q=new DOMPoint(e.clientX,e.clientY).matrixTransform(m);let b=null,bd=(24*u)**2;for(const p of vis){const d=(p.x-q.x)**2+(p.y-q.y)**2;if(d<bd){bd=d;b=p}}return b};
  const show=e=>{const p=near(e);if(!p)return;const c=effCat(p.s);svg.querySelector('.ring').setAttribute('d',shape('solid',p.x,p.y,R*u*2));svg.querySelector('.ring').style.strokeWidth=2*u;$('#pick').innerHTML=`<a href="#school/${p.s.id}">${esc(nm(p.s))}</a>, ${esc(p.s.city)}, ${p.s.st}: ${CAT[c][0].toLowerCase()}`};
  svg.onclick=show;svg.onmousemove=show};
 draw();
 $('#groups').innerHTML=GROUPS.map(g=>`<button data-g="${g[0]}" aria-pressed="${showG.has(g[0])}">${icon(g[0])} ${g[1]} (${n0(pts.filter(p=>p.g===g[0]).length)})</button>`).join('');
 $('#groups').onclick=e=>{const b=e.target.closest('button');if(!b)return;const g=b.dataset.g;showG.has(g)?showG.delete(g):showG.add(g);b.setAttribute('aria-pressed',showG.has(g));draw();$('#pick').textContent='Tap near a mark to see the college.'};
}
const mapBox=`<div class="groups" id="groups" role="group" aria-label="Show or hide labels"></div><div id="dots" class="dots"></div><p class="pick" id="pick" aria-live="polite">Tap near a mark to see the college.</p>`;

let stSort='low';
function mapPage(){
 app.innerHTML=`<h1>Where the strong and shaky colleges are</h1><p class="lede">Every graded college by its label. Tap the labels to show or hide them, or drag the scenario sliders to watch states shift.</p>${scenBox(()=>{},false)}<section class="card">${mapBox}</section>
 <section class="card"><h2>State by state</h2><div class="filters"><select id="ss" aria-label="Sort states"><option value="low">Biggest drop in graduates first</option><option value="high">Biggest growth first</option><option value="bad">Highest share at elevated risk or closing</option><option value="az">A to Z</option></select></div><div id="stt"></div><p class="note">Change in high school graduates from the class of 2025, projected by WICHE. Shares are based on few colleges in small states.</p></section>`;
 const t=()=>{const r=Object.keys(STATES).map(k=>{const c=D.filter(s=>s.st===k),b=c.filter(s=>grp(s)==='trouble').length;return{k,n:c.length,b,p:c.length?b/c.length:0,a:HS[k][3]/HS[k][1]-1,z:HS[k][4]/HS[k][1]-1}});
  r.sort({low:(a,b)=>a.z-b.z,high:(a,b)=>b.z-a.z,bad:(a,b)=>b.p-a.p,az:(a,b)=>STATES[a.k]<STATES[b.k]?-1:1}[stSort]);
  $('#stt').innerHTML=`<table class="st"><thead><tr><th>State</th><th>Grads by 2035</th><th>Grads by 2041</th><th>In trouble or closing</th></tr></thead><tbody>${r.map(x=>`<tr><td><a href="#state/${x.k}">${STATES[x.k]}</a></td><td>${chg(x.a)}</td><td>${chg(x.z)}</td><td>${x.b} of ${x.n}</td></tr>`).join('')}</tbody></table>`};
 const redraw=()=>{dots($('#dots'),D);t()};
 bindScen(redraw);
 $('#ss').value=stSort;$('#ss').onchange=e=>{stSort=e.target.value;t()};
 redraw();
}
function statePage(st){
 st=(st||'').toUpperCase();
 if(!STATES[st]){app.innerHTML='<h1>State not found</h1><p><a href="#map">See the map</a></p>';return}
 const c=D.filter(s=>s.st===st).sort((a,b)=>b.ug-a.ug),x=HS[st],S=STATES[st];document.title=S+' – College Report Card';
 const go=D.map(s=>[s,((s.homes||[]).find(h=>h[0]===st)||[0,0])[1]]).filter(r=>r[1]).sort((a,b)=>b[1]-a[1]);
 const left=go.reduce((a,r)=>a+r[1],0),stay=go.filter(r=>r[0].st===st).reduce((a,r)=>a+r[1],0);
 const come=c.reduce((a,s)=>a+(s.homes||[]).filter(h=>h[0]!==st).reduce((p,h)=>p+h[1],0),0),out=go.filter(r=>r[0].st!==st);
 const both=c.filter(s=>s.hist[1]&&s.hist[3]),u18=both.reduce((a,s)=>a+s.hist[1],0),u24=both.reduce((a,s)=>a+s.hist[3],0),hm=Math.max(...x);
 const by=k=>c.filter(s=>grp(s)===k).length,link=r=>`<a href="#school/${r[0].id}">${esc(nm(r[0]))}</a>`;
 const lb=rs=>`<div class="bars">${rs.map(r=>`<span>${link(r)}</span><span><i style="width:${100*r[1]/rs[0][1]}%"></i></span><span>${n0(r[1])}</span>`).join('')}</div>`;
 const ungr=c.filter(s=>effCat(s)==='ungraded').length;
 app.innerHTML=`<a class="back" href="#map">← All states</a><h1>${S}</h1><p class="lede">${c.length} ${c.length===1?'college':'colleges'} here: ${by('elite')} elite, ${by('solid')} solid, ${by('watch')} on the watch list, ${by('trouble')} at elevated risk or closing${ungr?`, ${ungr} with limited data`:''}${scOn()?' (under active scenario)':''}.</p>
 <section class="card"><dl>${tile('High school graduates by 2035',chg(x[3]/x[1]-1),'compared with 2025')}${tile('By 2041',chg(x[4]/x[1]-1),'compared with 2025')}${tile('Undergraduates since 2018',u18?chg(u24/u18-1):'–',`at the ${both.length} colleges with both years`)}${tile('Freshmen who stay in state',left?pct(stay/left):'–',`of ${n0(left)} from ${S}`)}${tile('Freshmen gained or lost',(come-(left-stay)>=0?'+':'−')+n0(Math.abs(come-(left-stay))),`${n0(come)} came in, ${n0(left-stay)} left`)}</dl><p class="note">Freshmen counts cover only the four-year colleges on this site, so students at community colleges and for-profits are not included.</p></section>
 ${c.length?`<section class="card"><h2>Colleges in ${S}</h2>${mapBox}</section>`:''}
 <div class="two"><section class="card"><h2>High school graduates</h2><div class="cols">${[2023,2025,2030,2035,2041].map((y,i)=>`<div><b>${n0(x[i])}</b><i style="height:${105*x[i]/hm}px"></i>${y}</div>`).join('')}</div><p class="note">2023 is actual, the rest are WICHE projections.</p></section>
 <section class="card"><h2>Where ${S} students go out of state</h2>${out.length?lb(out.slice(0,8)):'<p>None reported.</p>'}<p class="note">Freshmen, fall 2024.</p></section></div>
 ${c.length?headHTML(c.length)+`<ul class="rows">${c.map(rowHTML).join('')}</ul>`:''}`;
 if(c.length)dots($('#dots'),c,st);
}
function compare(ids){
 if(ids!=null)CMP=[...new Set(ids.split(',').map(Number))].filter(i=>D.some(s=>s.id===i)).slice(0,4);
 else if(CMP.length){history.replaceState(null,'','#compare/'+CMP.join(','))}
 const c=CMP.map(i=>D.find(s=>s.id===i)),set=()=>{const target='#compare'+(CMP.length?'/'+CMP.join(','):'');if(location.hash===target)compare();else location.hash=target};
 const sec=(t,rows)=>`<h2 class="ch">${t}</h2>${rows.map(([l,f])=>`<div class="cr"><span class="cl">${l}</span>${c.map(s=>`<span>${f(s)}</span>`).join('')}</div>`).join('')}`,G=k=>s=>`<span class="g">${s.G[k]||'–'}</span>`;
 app.innerHTML=`<h1>Compare colleges</h1><p class="lede">Put up to four side by side. The page link keeps your picks, so you can share it.</p>
 ${c.length<4?`<div class="add"><input type="search" id="cq" placeholder="Add a college" aria-label="Add a college" autocomplete="off"><div id="hits" aria-live="polite"></div></div>`:'<p>Four is the limit. Remove one to add another.</p>'}
 ${c.length?`<section class="card cmp" style="--n:${c.length}"><div class="cr top4"><span class="cl"></span>${c.map(s=>`<span><a href="#school/${s.id}">${esc(nm(s))}</a><small class="v ${s.cat}">${CAT[s.cat][0]}</small><button data-x="${s.id}" aria-label="Remove ${esc(nm(s))}">Remove</button></span>`).join('')}</div>
 ${sec('Grades',[['Outlook',s=>`<span class="g">${s.G.overall||'–'}</span>${s.S.overall!=null?` <small>${s.S.overall}</small>`:''}`],['Academics',G('academics')],['Student life',G('campus')],['Money',G('money')],['Demand',G('demand')],['Future students',G('supply')],['Size',G('size')]])}
 ${sec('Money, debt and demand',[['Endowment',s=>usdS(s.endow)],['Endowment per student',s=>usdS(s.endowPer)],['Normalized op. margin',s=>chg(s.opMargin,1)],['Long-term debt / op. rev.',s=>s.debtRatio!=null?s.debtRatio.toFixed(2)+'×':'–'],['Tuition as share of spending',s=>pct(s.tuitionDep)],['Undergraduates',s=>n0(s.ug)],['Graduate students',s=>n0(s.gradTot)],['Change since 2018',s=>chg(s.ugChange)],['Applicants',s=>n0(s.apps)],['Change since 2018',s=>chg(s.appsChange)],['Trend since 2018',s=>s.trend==null?'–':`${dirTag(s)} ${s.trend}`],['Admitted',s=>pct(s.admit)],['Admitted who enroll',s=>pct(s.yield)]])}
 ${sec('Student life',[['Football revenue',s=>s.fbRev?usdS(s.fbRev):'–'],['Average football crowd',s=>n0(s.crowd)],['Men’s basketball revenue',s=>s.bbRev?usdS(s.bbRev):'–'],['In Greek life',s=>s.greek===0?'No Greek life':s.greek==null?'Not known':pct(s.greek)],['Dorm beds per undergraduate',s=>pct(s.dorm)],['Freshmen from outside its region',s=>pct(s.beyond)],['Applicant growth a year since 2021',s=>chg(s.appsYoy)]])}
 ${sec('Students',[['In state',s=>pct(s.inState)],['International undergrads',s=>s.ug?pct((s.ugIntl||0)/s.ug):'–'],['International grad students',s=>s.gradTot?pct((s.gradIntl||0)/s.gradTot):'–'],['Top other states',s=>(s.homes||[]).filter(h=>h[0]!==s.st).slice(0,3).map(h=>h[0]).join(', ')||'–'],['Home-state graduates by 2035',s=>chg(s.outlook)],...[0,1,2,3].map(i=>[RACE[i],s=>noRace(s)?'–':pct(s.race[i]/s.race.reduce((a,b)=>a+b,0))])])}
 ${sec('Need, price and results',[['Pell Grant share',s=>pct(s.pell)],['Real price after grants',s=>usdS(s.net)],['Real price, income to $30,000',s=>usdS(s.netLow)],['Graduate in 6 years',s=>pct(s.grad)],['Pay 5 years after graduating',s=>usdS(s.earn5)],['Pay against the same majors',s=>s.payVs==null?'–':chg(s.payVs-1)],['Graduates working',s=>pct(s.work)]])}<p class="note">Real prices include living costs, and are for in-state students at public colleges.</p></section>`:'<p>Nothing picked yet. Search above, or use “Add to comparison” on a college’s page.</p>'}`;
 app.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{CMP=CMP.filter(i=>i!==+b.dataset.x);set()});
 const q=$('#cq');if(q){q.oninput=()=>{const v=q.value.toLowerCase().trim();$('#hits').innerHTML=v.length<2?'':D.filter(s=>s.hay.includes(v)&&!CMP.includes(s.id)).sort((a,b)=>b.ug-a.ug).slice(0,7).map(s=>`<button data-a="${s.id}">${esc(nm(s))} <small>${s.st}</small></button>`).join('')||'<p>No match.</p>'};
  q.onkeydown=e=>{if(e.key==='Enter')$('#hits button')?.click();else if(e.key==='Escape')$('#hits').innerHTML=''};
  $('#hits').onclick=e=>{const b=e.target.closest('button');if(b){CMP.push(+b.dataset.a);set()}}}
}
// ---------- Conference report cards ----------
const DIVS={I:'Division I',II:'Division II',III:'Division III',NAIA:'NAIA'};
const SUBJ=[['overall','Outlook'],['academics','Academics'],['campus','Student life'],['money','Money'],['demand','Demand'],['supply','Future students'],['size','Size']];
const CUTS=[[.97,'A+'],[.9,'A'],[.85,'A-'],[.77,'B+'],[.67,'B'],[.58,'B-'],[.48,'C+'],[.36,'C'],[.26,'C-'],[.18,'D+'],[.1,'D'],[.05,'D-'],[-1,'F']]; // same curve as build.py
let CF={div:'I',sort:'overall',q:''},curve={};
// Where a score would rank among every college here, 0 to 1
const place=(k,v)=>{const a=curve[k]||(curve[k]=D.map(s=>s.S[k]).filter(x=>x!=null).sort((a,b)=>a-b));return(d3.bisectLeft(a,v)+d3.bisectRight(a,v))/2/a.length};
const letter=(k,v)=>v==null?'–':CUTS.find(c=>place(k,v)>=c[0])[1];
const cTitle=c=>/^[A-Z]{3,}|^SoCon$/.test(c.short)?c.short:c.name;
const cLogo=c=>c.logo?`<img alt="" src="https://a.espncdn.com/i/teamlogos/ncaa_conf/500/${c.logo}.png" loading="lazy" onerror="this.remove()">`:'';
const sc=(s,k)=>k==='overall'?stress(s).score:s.S[k];
function confStat(c){
 const m=c.m,n=m.length,by=Object.fromEntries(GROUPS.map(g=>[g[0],m.filter(s=>grp(s)===g[0]).length]));
 const avg=k=>{const v=m.map(s=>sc(s,k)).filter(x=>x!=null);return v.length>=n/2?v.reduce((a,b)=>a+b,0)/v.length:null};
 return{c,n,by,limited:n-Object.values(by).reduce((a,b)=>a+b,0),A:Object.fromEntries(SUBJ.map(([k])=>[k,avg(k)])),ug:m.reduce((a,s)=>a+s.ug,0)};
}
const confBar=x=>`<span class="cbar" aria-hidden="true">${GROUPS.map(g=>x.by[g[0]]?`<i class="${g[0]}" style="flex:${x.by[g[0]]}"></i>`:'').join('')}${x.limited?`<i style="flex:${x.limited}"></i>`:''}</span>`;
const CSORT={overall:['Best outlook',x=>x.A.overall],low:['Worst outlook',x=>x.A.overall==null?null:-x.A.overall],academics:['Best academics',x=>x.A.academics],campus:['Best student life',x=>x.A.campus],elite:['Most elite colleges',x=>x.by.elite+x.by.elite/x.n/10],risk:['Highest share at risk or closing',x=>x.by.trouble/x.n],ug:['Most undergraduates',x=>x.ug]};
const confNote=c=>c.div==='I'?'Members are for 2026–27, from ESPN, grouped by men’s basketball. Football can differ: Notre Dame, for example, is independent in football.':'Members are what each college told the government for 2025–26, so moves since then are not shown.';
function conferences(){
 document.title='Conferences – College Report Card';
 app.innerHTML=`<h1>Conference report cards</h1><p class="lede">Which conferences are ready for fewer students? Each grade is the average of the member colleges, with every college counting the same. The letter is what one college would get with that average.</p>
 ${scenBox(()=>{},true)}
 <div class="filters"><select id="cd" aria-label="Division">${Object.entries(DIVS).map(([k,v])=>`<option value="${k}" ${CF.div===k?'selected':''}>${v} (${CO.filter(c=>c.div===k).length})</option>`).join('')}<option value="" ${CF.div===''?'selected':''}>All divisions (${CO.length})</option></select>
 <select id="cs" aria-label="Sort">${Object.entries(CSORT).map(([k,v])=>`<option value="${k}" ${CF.sort===k?'selected':''}>${v[0]}</option>`).join('')}</select>
 <input type="search" id="cqf" placeholder="Find a conference or college" aria-label="Find a conference or college" value="${esc(CF.q)}"></div>
 <p class="key">${GROUPS.map(g=>`<span><i class="cb ${g[0]}"></i>${g[1]}</span>`).join('')}<span><i class="cb"></i>Limited data</span></p><div id="cout"></div>`;
 const paint=()=>{
  const q=CF.q.toLowerCase().trim(),f=CSORT[CF.sort][1],on=scOn();
  const a=CO.filter(c=>q?(c.name+' '+c.short).toLowerCase().includes(q)||c.m.some(s=>s.hay.includes(q)):!CF.div||c.div===CF.div).map(confStat).sort((x,y)=>(f(y)??-1e9)-(f(x)??-1e9)||(y.A.overall??0)-(x.A.overall??0));
  $('#cout').innerHTML=a.length?`<div class="row hd"><span>${a.length} ${a.length===1?'conference':'conferences'}</span><span class="n">Under-graduates</span><span class="n">Elite</span><span class="n">Risk or closing</span><span class="g">${on?'Score':'Outlook'}</span><span class="g">Acad.</span><span class="g">Life</span></div><ul class="rows">${a.map(x=>{const c=x.c,t=cTitle(c);return`<li><a class="row cf" href="#conf/${c.id}"><span class="nm"><span class="cl2">${c.logo?`<span class="clogo">${cLogo(c)}</span>`:''}<span><strong>${esc(t)}</strong><small>${t!==c.name?esc(c.name)+' · ':''}${c.div!==CF.div?DIVS[c.div]+' · ':''}${x.n} colleges<span class="mob-stat"> · ${x.by.elite} elite, ${x.by.trouble} at risk</span></small></span></span>${confBar(x)}</span><span class="n">${n0(x.ug)}</span><span class="n">${x.by.elite}</span><span class="n">${x.by.trouble}</span><span class="g">${on?(x.A.overall==null?'–':Math.round(x.A.overall)):letter('overall',x.A.overall)}</span><span class="g">${letter('academics',x.A.academics)}</span><span class="g">${letter('campus',x.A.campus)}</span></a></li>`}).join('')}</ul>`:'<p>No conference matches. Try a shorter name.</p>';
 };
 app.insertAdjacentHTML('beforeend',`<p class="note">Averages hide a lot, so open a conference to see every member. Division I members are for 2026–27. Division II, III and NAIA members are for 2025–26, as reported to the government. Conferences with fewer than five colleges on this site are left out.</p>`);
 bindScen(paint);
 $('#cd').onchange=e=>{CF.div=e.target.value;CF.q=$('#cqf').value='';paint()};
 $('#cs').onchange=e=>{CF.sort=e.target.value;paint()};
 $('#cqf').oninput=e=>{CF.q=e.target.value;paint()};
 paint();
}
function confPage(id){
 const c=CO.find(c=>c.id===id);
 if(!c){app.innerHTML='<h1>Conference not found</h1><p><a href="#conferences">See all conferences</a></p>';return}
 const t=cTitle(c),m=c.m,med=k=>d3.median(m,s=>s[k]),two=(f,g)=>{const a=m.filter(s=>f(s)&&g(s));return a.length>=m.length/2?[a.reduce((p,s)=>p+g(s),0)/a.reduce((p,s)=>p+f(s),0)-1,a.length]:null};
 const ug=two(s=>s.hist[1],s=>s.hist[3]),ap=two(s=>s.appHist?.[0],s=>s.appHist?.[6]),sp=m.map(s=>(s.fbRev||0)+(s.bbRev||0)).filter(Boolean);
 const grew=r=>r?`${chg(r[0])} since 2018${r[1]<m.length?`, at ${r[1]} with both years`:''}`:'';
 document.title=t+' – College Report Card';
 app.innerHTML=`<a class="back" href="#conferences">← All conferences</a>
 <section class="card"><div class="head">${c.logo?`<span class="clogo big">${cLogo(c)}</span>`:''}<div><h1>${esc(t)}</h1><p>${t!==c.name?esc(c.name)+' · ':''}${DIVS[c.div]} · ${m.length+c.off.length} members${c.off.length?`, ${m.length} graded here`:''}</p></div></div><div id="cv"></div><p><a class="btn" href="#chart/${c.id}">See its logos on the elite chart</a> <a class="btn" href="#trends/${c.id}">See who is rising and falling</a></p></section>
 <div class="two"><section class="card"><h2>Average grades</h2><div id="cg"></div><p class="note">Each college counts the same. The letter is what one college would get with this average. <a href="#grades">How grading works</a></p></section>
 <section class="card"><h2>By the numbers</h2><dl>${tile('Undergraduates',n0(m.reduce((a,s)=>a+s.ug,0)),grew(ug))}${tile('Applications',n0(m.reduce((a,s)=>a+(s.apps||0),0)),grew(ap))}${tile('Admitted',pct(med('admit')),'middle college')}${tile('Graduate in 6 years',pct(med('grad')),'middle college')}${tile('Pay 5 years out',usd(med('earn5')),'middle college')}${tile('Endowment per student',usd(med('endowPer')),'middle college')}${sp.length>=m.length/2?tile('Football and men’s basketball',usd(d3.median(sp)),'a year, middle college'):''}${tile('International',pct(med('intl')),'of students, middle college')}${tile('Rising / falling',`${m.filter(s=>s.dir===1).length} / ${m.filter(s=>s.dir===-1).length}`,'colleges since 2018')}</dl></section></div>
 ${scenBox(()=>{},true)}
 <section class="card"><h2>Where they are</h2>${mapBox}</section>
 <div id="cr"></div><p class="note">${confNote(c)}${c.off.length?` Not graded here: ${esc(c.off.join(', '))}. This site covers public and private nonprofit colleges that mostly award bachelor’s degrees or higher.`:''}</p>`;
 const paint=()=>{
  const x=confStat(c),on=scOn(),g=SUBJ.filter(([k])=>x.A[k]!=null).map(([k,l])=>[k,l,place(k,x.A[k])]).filter(r=>r[0]!=='overall').sort((a,b)=>b[2]-a[2]);
  const peers=CO.filter(o=>o.div===c.div).map(confStat).filter(o=>o.A.overall!=null),rk=1+peers.filter(o=>o.A.overall>x.A.overall).length;
  $('#cv').innerHTML=`<p class="verdict"><span class="v">${x.A.overall==null?'Not enough data for an outlook':`Outlook ${on?'':letter('overall',x.A.overall)+', '}${Math.round(x.A.overall)} of 100`}</span>${x.A.overall==null?'':`#${rk} of ${peers.length} ${DIVS[c.div]} conferences${on?' in this scenario':''}. `}${g.length>1?`Strongest in ${g[0][1].toLowerCase()}, weakest in ${g.at(-1)[1].toLowerCase()}.`:''}</p>${confBar(x)}<p class="key">${GROUPS.map(q=>`<span><i class="cb ${q[0]}"></i>${q[1]}: <b>${x.by[q[0]]}</b></span>`).join('')}${x.limited?`<span><i class="cb"></i>Limited data: <b>${x.limited}</b></span>`:''}</p>`;
  $('#cg').innerHTML=SUBJ.map(([k,l])=>{const v=x.A[k],a=m.filter(s=>sc(s,k)!=null).sort((p,q)=>sc(q,k)-sc(p,k)),lk=s=>`<a href="#school/${s.id}">${esc(nm(s))}</a> ${sc(s,k)}`;return`<div class="subj"><span class="g">${on&&k==='overall'?(v==null?'–':Math.round(v)):letter(k,v)}</span><div><b>${l}${v==null?'':` <small>${Math.round(v)} average</small>`}</b><span>${v==null?'Too few members have this grade.':`High: ${lk(a[0])}. Low: ${lk(a.at(-1))}.${a.length<m.length?` ${a.length} of ${m.length} graded.`:''}`}</span></div></div>`}).join('');
  $('#cr').innerHTML=headHTML(m.length)+`<ul class="rows">${[...m].sort((a,b)=>(sc(b,'overall')??-1)-(sc(a,'overall')??-1)).map(rowHTML).join('')}</ul>`;
  dots($('#dots'),m);
 };
 bindScen(paint);paint();
}
let listY=0,last='';
// ---------- Four-part logo chart: student life across, academics up, crossing at the elite cutoff ----------
const QUAD={academics:['Elite academics',0,1],both:['Elite both',1,1],neither:['Neither',0,0],campus:['Elite student life',1,0]};
const quadOf=s=>QUAD[s.cat]?s.cat:'neither';
// The scale is squeezed below 45, where there are few logos, and 78 always sits in the middle.
const QX=[[0,0],[30,.05],[45,.14],[78,.5],[94,1]],QY=[[0,0],[30,.05],[45,.14],[78,.5],[100,1]];
// These have no reliable icon at their listed address.
const ICON={'www.miami.edu':'miamihurricanes.com','www.usna.edu':'navysports.com','new.trinity.edu':'trinity.edu','www.duq.edu':'goduquesne.com','www.washcoll.edu':'washingtoncollegesports.com'};
const logo=s=>{const d=s.web.split('/')[0];return`https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(ICON[d]||d)}`};
let qConf=null,qW=0,qZoom='',qPick=null,qAll,qRank;
const edgeCase=s=>s.S.campus>=78&&!QUAD[quadOf(s)][1]||s.S.academics>=78&&!QUAD[quadOf(s)][2];
function chartPage(id){
 if(!qAll){
  qAll=D.filter(s=>s.S.academics!=null&&s.S.campus!=null&&!s.gone);
  const rk=k=>{const a=D.map(s=>s.S[k]).filter(v=>v!=null);return v=>`#${n0(1+a.filter(x=>x>v).length)} of ${n0(a.length)}`};
  qRank={a:rk('academics'),c:rk('campus')};
 }
 qConf=CO.find(c=>c.id===id)||null;qZoom='';
 const qs=qConf?qAll.filter(s=>s.conf===qConf):qAll,all=qConf?qConf.m:D;
 const by=k=>qs.filter(s=>quadOf(s)===k),sum=s=>s.S.academics+s.S.campus,edge=qs.filter(edgeCase);
 const order={both:sum,academics:s=>s.S.academics,campus:s=>s.S.campus,neither:sum};
 const list=k=>{const a=by(k).sort((x,y)=>order[k](y)-order[k](x)||sum(y)-sum(x)),n=k==='neither'&&!qConf?25:a.length;if(!a.length)return'';
  return`<details class="card qlist"><summary><b>${QUAD[k][0]}</b> <span>${k==='neither'&&!qConf?`closest ${n} of ${n0(a.length)}`:n}</span></summary><table class="st"><thead><tr><th>College</th><th>Academics</th><th>Student life</th></tr></thead><tbody>${a.slice(0,n).map(s=>`<tr><td><a href="#school/${s.id}">${esc(nm(s))}</a></td><td>${s.S.academics}</td><td>${s.S.campus}</td></tr>`).join('')}</tbody></table></details>`};
 const btn=k=>`<button type="button" data-z="${k}" aria-pressed="false"><b>${QUAD[k][0]}</b> <span>${n0(by(k).length)}</span></button>`;
 document.title=(qConf?cTitle(qConf)+' ':'')+'Elite chart – College Report Card';
 app.innerHTML=`<h1>${qConf?`Who is elite in the ${esc(cTitle(qConf).replace(/^The /,''))}?`:'Who is elite, and at what?'}</h1><p class="lede">Higher means stronger academics. Farther right means stronger student life. The lines cross at 78, the elite cutoff. Tap a section’s name to zoom in, or a logo for its scores.</p>
 <section class="card qcard"><div class="qfind"><input id="qf" list="qn" placeholder="Find a college" aria-label="Find a college on the chart"><datalist id="qn">${qs.map(s=>`<option value="${esc(nm(s))}">`).join('')}</datalist>${confSelect('qc',qConf)}<button type="button" id="qback" hidden>Show all</button></div>
 <div class="qh">${btn('academics')}${btn('both')}</div><div id="quad"></div><div class="qh">${btn('neither')}${btn('campus')}</div>
 <p class="note" id="qnote"></p>${qConf?`<p class="note"><a href="#conf/${qConf.id}">Open the ${esc(cTitle(qConf).replace(/^The /,''))} report card</a></p>`:''}${edge.length?`<p class="note">${edge.length} ${edge.length===1?'college reaches':'colleges reach'} 78 on an axis but ${edge.length===1?'misses':'miss'} another elite rule, usually 25% in Greek life when there are no big-time sports. A dashed outline marks ${edge.length===1?'it':'them'}, just inside the line.</p>`:''}<p class="note">Logos are nudged apart so they don’t cover each other, so use the scores for exact places. Each half of an axis has its own scale. ${all.length>qs.length?`${n0(all.length-qs.length)} ${all.length-qs.length===1?'college is':'colleges are'} left out because of closing or a missing score.`:''} The scenario sliders don’t change this chart. <a href="#grades">How grading works</a></p></section>
 <h2>The same colleges as lists</h2>${['both','academics','campus','neither'].map(list).join('')}`;
 app.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{qZoom=qZoom===b.dataset.z?'':b.dataset.z;qPick=null;drawQuad()});
 $('#qback').onclick=()=>{qZoom='';qPick=null;drawQuad()};
 $('#qc').onchange=e=>location.hash='#chart'+(e.target.value?'/'+e.target.value:'');
 $('#qf').onchange=e=>{const v=e.target.value.trim().toLowerCase();if(!v)return;const s=qs.find(s=>nm(s).toLowerCase()===v)||qs.filter(s=>s.hay.includes(v)).sort((a,b)=>b.ug-a.ug)[0];if(!s){$('#qtip').hidden=true;$('#qnote').textContent='No college on this chart matches that name.';return}if(qZoom)qZoom=quadOf(s);qPick=s.id;drawQuad()};
 qPick=null;drawQuad();
}
function drawQuad(){
 const el=$('#quad');if(!el)return;
 const W=el.clientWidth,small=W<650,L=30,B=36,H=small?(qZoom?460:640):Math.round(Math.min(W*.72,780)),w=W-L-2,h=H-B-2,z=qZoom&&QUAD[qZoom];
 const px=v=>{const f=scale(v,QX);return L+w*(z?f*2-z[1]:f)},py=v=>{const f=scale(v,QY);return 2+h*(1-(z?f*2-z[2]:f))};
 const qs=qConf?qAll.filter(s=>s.conf===qConf):qAll,pool=z?qs.filter(s=>quadOf(s)===qZoom):qs,near=pool.filter(s=>quadOf(s)==='neither').sort((a,b)=>b.S.academics+b.S.campus-a.S.academics-a.S.campus).slice(0,qConf?99:z?(small?40:80):(small?8:25));
 const show=new Set([...pool.filter(s=>quadOf(s)!=='neither'),...near]),pk=qAll.find(s=>s.id===qPick);if(pk)show.add(pk);
 const R=(small?(z?28:17):(z?38:30))/2;
 const box=(s,r)=>{const q=QUAD[quadOf(s)],mx=L+w/2,my=2+h/2;return[(z?L:q[1]?mx:L)+r,(z?L+w:q[1]?L+w:mx)-r,(z?2:q[2]?2:my)+r,(z?2+h:q[2]?my:2+h)-r]};
 const fit=(s,x,y,r)=>{const b=box(s,r);return[clamp(x,b[0],b[1]),clamp(y,b[2],b[3])]};
 const N=[...show].map(s=>{const[x,y]=fit(s,px(s.S.campus),py(s.S.academics),R+2);return{s,x,y,tx:x,ty:y}});
 // Pull each logo toward its true place, then push overlapping ones apart.
 const gap=2*R+(small?1:3);
 for(let t=0;t<400;t++){
  const k=t<300?.04:0;for(const a of N){a.x+=(a.tx-a.x)*k;a.y+=(a.ty-a.y)*k}
  for(let i=0;i<N.length;i++)for(let j=i+1;j<N.length;j++){const a=N[i],b=N[j];let dx=b.x-a.x,dy=b.y-a.y;if(Math.abs(dx)>=gap||Math.abs(dy)>=gap)continue;let d=Math.hypot(dx,dy);if(d>=gap)continue;if(d<.01){dx=Math.cos(i*2.4+j);dy=Math.sin(i*2.4+j);d=1}const m=(gap-Math.min(d,gap-.1))/2/d;a.x-=dx*m;a.y-=dy*m;b.x+=dx*m;b.y+=dy*m}
  for(const a of N)[a.x,a.y]=fit(a.s,a.x,a.y,R+2);
 }
 const dots=pool.filter(s=>!show.has(s)).map(s=>{const[x,y]=fit(s,px(s.S.campus),py(s.S.academics),3);return`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${small?1.6:2.4}"/>`}).join('');
 const inX=v=>!z||(z[1]?v>=78:v<=78),inY=v=>!z||(z[2]?v>=78:v<=78),mx=L+w/2,my=2+h/2;
 const tk=[30,45,60,70,78,85,94].filter(inX).map(v=>`<line x1="${px(v)}" x2="${px(v)}" y1="2" y2="${2+h}" class="${v===78?'cut':''}"/><text x="${clamp(px(v),L+8,W-10)}" y="${h+17}" text-anchor="middle">${v}</text>`).join('')+[30,45,60,70,78,85,90,95,100].filter(inY).map(v=>`<line y1="${py(v)}" y2="${py(v)}" x1="${L}" x2="${L+w}" class="${v===78?'cut':''}"/><text x="${L-5}" y="${clamp(py(v)+4,12,2+h)}" text-anchor="end">${v}</text>`).join('');
 qW=W;el.style.height=H+'px';
 el.innerHTML=`<svg width="${W}" height="${H}" aria-hidden="true">${z?`<rect x="${L}" y="2" width="${w}" height="${h}" class="q-${qZoom}"/>`:Object.entries(QUAD).map(([k,q])=>`<rect x="${q[1]?mx:L}" y="${q[2]?2:my}" width="${w/2}" height="${h/2}" class="q-${k}"/>`).join('')}${tk}<g class="qd">${dots}</g><text x="${L+w/2}" y="${H-2}" text-anchor="middle" class="ax">Student life score →</text><text transform="translate(9 ${2+h/2}) rotate(-90)" text-anchor="middle" class="ax">Academics score →</text></svg>${N.sort((a,b)=>b.s.S.academics-a.s.S.academics).map(({s,x,y})=>`<button type="button" class="ql${edgeCase(s)?' edge':''}${s.id===qPick?' on':''}" data-id="${s.id}" style="left:${(x-R).toFixed(1)}px;top:${(y-R).toFixed(1)}px;width:${2*R}px;height:${2*R}px" aria-label="${esc(nm(s))}: academics ${s.S.academics}, student life ${s.S.campus}"><img alt="" src="${logo(s)}" onerror="this.replaceWith('${esc(nm(s)).replace(/^(The )?(University|College) of (the )?/,'').replace(/&.*?;/g,'')[0]}')"></button>`).join('')}<div id="qtip" hidden></div>`;
 $('#qback').hidden=!z;
 app.querySelectorAll('[data-z]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.z===qZoom));
 $('#qnote').textContent=qConf?(pool.length?`Showing ${pool.length} ${pool.length===1?'college':'colleges'}.`:'No college in this section.'):!z?`Every elite college has a logo, and so do the ${near.length} others that come closest. Small dots are the rest: search to see any of them.`:qZoom==='neither'?`Logos show the ${near.length} colleges that come closest to elite. Small dots are the rest: search to see any of them.`:`All ${n0(pool.length)} colleges in this section have a logo.`;
 const tip=$('#qtip');
 const open=n=>{const s=n.s,q=quadOf(s);tip.innerHTML=`<b>${esc(nm(s))}</b><span class="v ${q==='neither'?'ungraded':q}">${QUAD[q][0]}</span>Academics <b>${s.S.academics}</b> · ${qRank.a(s.S.academics)}<br>Student life <b>${s.S.campus}</b> · ${qRank.c(s.S.campus)}<br><a href="#school/${s.id}">Open report card</a>`;tip.hidden=false;
  const tw=tip.offsetWidth,th=tip.offsetHeight;tip.style.left=clamp(n.x-tw/2,0,W-tw)+'px';tip.style.top=(n.y-R-th-4>=0?n.y-R-th-4:n.y+R+4)+'px';
  el.querySelectorAll('.ql.on').forEach(b=>b.classList.remove('on'));el.querySelector(`[data-id="${s.id}"]`).classList.add('on')};
 el.querySelectorAll('.ql').forEach(b=>{const n=N.find(x=>x.s.id===+b.dataset.id);b.onclick=()=>open(n);b.onpointerenter=e=>{if(e.pointerType==='mouse')open(n)}});
 el.onclick=e=>{if(!e.target.closest('.ql,#qtip')){tip.hidden=true;el.querySelectorAll('.ql.on').forEach(b=>b.classList.remove('on'))}};
 el.onkeydown=e=>{if(e.key==='Escape')tip.hidden=true};
 if(pk){const n=N.find(x=>x.s===pk);if(n)open(n)}
}
addEventListener('resize',()=>{const el=$('#quad');if(el&&el.clientWidth!==qW)drawQuad()});
function route(){
 const [v,id]=(location.hash.slice(1)||'list').split('/');
 const cur=['school','grades','map','state','compare','chart','conferences','conf','trends'].includes(v)?v:'list';
 document.title='College Report Card';
 if(last==='list')listY=window.lastY||0;
 document.querySelectorAll('nav a').forEach(a=>{const h=a.getAttribute('href').slice(1);a.setAttribute('aria-current',h===cur||(cur==='state'&&h==='map')||(cur==='conf'&&h==='conferences')?'page':'false')});
 cur==='school'?school(id):cur==='grades'?grades():cur==='map'?mapPage():cur==='state'?statePage(id):cur==='compare'?compare(id):cur==='chart'?chartPage(id):cur==='conferences'?conferences():cur==='conf'?confPage(id):cur==='trends'?trendsPage(id):list();
 scrollTo(0,cur==='list'&&last==='school'?listY:0);
 if(last)app.focus({preventScroll:true});
 last=cur;
}
addEventListener('scroll',()=>{if(last==='list'&&/^(#list.*)?$/.test(location.hash))window.lastY=scrollY},{passive:true});
Promise.all(['data/colleges.json?v=12','data/backtest.json?v=12','data/conferences.json?v=12'].map(u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()}))).then(([d,b,cf])=>{
 D=d.schools;HS=d.hs;MJ=d.majors;TY=d.typical;BT=b;D.forEach(s=>{s.G=s.G||{};s.hay=[s.name,nm(s),...(s.alias||[]),s.name.startsWith('Pennsylvania State University-Main')?'Penn State':'',s.city].join(' ').toLowerCase()});
 const ids=new Map(D.map(s=>[s.id,s]));CO=cf;CO.forEach(c=>{c.m=c.ids.map(i=>ids.get(i)).filter(Boolean);c.m.forEach(s=>s.conf=c)});
 addEventListener('hashchange',route);route();
}).catch(()=>app.innerHTML='<p>The college data could not load. Refresh the page to try again.</p>');
