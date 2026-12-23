const $=s=>document.querySelector(s),app=$('#app');
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const n0=v=>v==null?'–':Math.round(v).toLocaleString('en-US');
const pct=(v,d=0)=>v==null?'–':(v*100).toFixed(v>0&&v<.01&&!d?1:d)+'%';
const chg=v=>v==null?'–':(v>=0?'+':'−')+Math.abs(v*100).toFixed(0)+'%';
const usd=v=>v==null?'–':v>=1e9?'$'+(v/1e9).toFixed(1)+' billion':v>=1e6?'$'+(v/1e6).toFixed(v<1e7?1:0)+' million':'$'+n0(v);
const usdS=v=>v==null?'–':v>=1e9?'$'+(v/1e9).toFixed(1)+'B':v>=1e6?'$'+(v/1e6).toFixed(v<1e7?1:0)+'M':'$'+n0(v);
const nm=s=>s.name.replace(/-Main Campus$/,'').replace(/ Campus Immersion$/,'').replace('Pennsylvania State University-Penn','Penn');
const STATES={AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',DC:'District of Columbia',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'};
const CAT={
 both:['Elite both','Protected: top academics and a campus students want, with the finances and demand to back it up.'],
 academics:['Elite academics','Protected mainly by its academics, with solid finances and demand.'],
 campus:['Elite student life','Protected mainly by campus life, with solid finances and demand.'],
 solid:['Solid','Not elite on either measure, but its money, demand and size put it in decent shape for fewer students.'],
 watch:['Watch list','Some real weak spots. A few bad enrollment years would hurt.'],
 trouble:['Serious trouble','Scores low on the things that matter most when there are fewer students: money, demand and size. A warning sign, not a prediction that it will close.'],
 closing:['Closing or merged','Announced or completed closure or merger, or gone from the federal list.'],
 ungraded:['Not graded','Too little data to grade.']};
const RACE=['White','Hispanic','Black','Asian','Two or more races','American Indian or Alaska Native','Pacific Islander','International','Not reported'];
let D,HS,BT,geo,F={q:'',cat:'',st:'',pub:'',sort:'ug',n:60};

const SORT={ug:['Largest enrollment',s=>s.ug],endow:['Largest endowment',s=>s.endow],endowPer:['Endowment per student',s=>s.endowPer],apps:['Most applicants',s=>s.apps],overall:['Best outlook',s=>s.S.overall],low:['Worst outlook',s=>s.S.overall==null?null:-s.S.overall],drop:['Biggest enrollment drop',s=>s.ugChange==null?null:-s.ugChange],academics:['Best academics',s=>s.S.academics],campus:['Best student life',s=>s.S.campus],intl:['Most international',s=>s.intl],away:['Most out-of-state',s=>s.away],pell:['Most Pell students',s=>s.pell]};

function found(skipCat){
 const q=F.q.toLowerCase().trim();
 return D.filter(s=>(skipCat||!F.cat||s.cat===F.cat)&&(!F.st||s.st===F.st)&&(F.pub===''||s.pub===+F.pub)&&(!q||s.hay.includes(q)));
}
function list(){
 app.innerHTML=`<h1>Which colleges are ready for fewer students?</h1>
 <p class="lede">The number of U.S. high school graduates is projected to peak around 2025 and fall about 13% by 2041. These report cards grade ${n0(D.length)} four-year colleges on how well they can take it. Pick one to see its money, applicants and where its students come from.</p>
 <div class="cats" role="group" aria-label="Filter by label"></div>
 <div class="filters"><input type="search" id="q" placeholder="Search a college or city" aria-label="Search a college or city" value="${esc(F.q)}">
 <select id="st" aria-label="State"><option value="">All states</option>${Object.entries(STATES).map(([k,v])=>`<option value="${k}" ${F.st===k?'selected':''}>${v}</option>`).join('')}</select>
 <select id="pub" aria-label="Public or private"><option value="">Public and private</option><option value="1" ${F.pub==='1'?'selected':''}>Public</option><option value="0" ${F.pub==='0'?'selected':''}>Private nonprofit</option></select>
 <select id="sort" aria-label="Sort">${Object.entries(SORT).map(([k,v])=>`<option value="${k}" ${F.sort===k?'selected':''}>${v[0]}</option>`).join('')}</select></div>
 <div id="out"></div>`;
 $('#q').oninput=e=>{F.q=e.target.value;F.n=60;rows()};
 for(const k of['st','pub','sort'])$('#'+k).onchange=e=>{F[k]=e.target.value;F.n=60;rows()};
 rows();
}
const rowHTML=s=>`<li><a class="row" href="#school/${s.id}"><span class="nm"><strong>${esc(nm(s))}</strong><small>${esc(s.city)}, ${s.st} · <span class="v ${s.cat}">${CAT[s.cat][0]}</span></small></span><span class="n">${n0(s.ug)}</span><span class="n">${n0(s.apps)}</span><span class="n">${usdS(s.endow)}</span><span class="g">${s.G.overall||'–'}</span><span class="g">${s.G.academics||'–'}</span><span class="g">${s.G.campus||'–'}</span></a></li>`;
const headHTML=n=>`<div class="row hd"><span>${n0(n)} colleges</span><span class="n">Under-graduates</span><span class="n">Applicants</span><span class="n">Endowment</span><span class="g">Outlook</span><span class="g">Acad.</span><span class="g">Life</span></div>`;
function rows(){
 const base=found(true),all=found(),f=SORT[F.sort][1];
 $('.cats').innerHTML=['both','academics','campus','solid','watch','trouble','closing'].map(k=>`<button data-c="${k}" aria-pressed="${F.cat===k}"><b>${n0(base.filter(s=>s.cat===k).length)}</b>${CAT[k][0]}</button>`).join('');
 document.querySelectorAll('.cats button').forEach(b=>b.onclick=()=>{const c=b.dataset.c;F.cat=F.cat===c?'':c;F.n=60;rows();$(`.cats [data-c=${c}]`).focus()});
 all.sort((a,b)=>(f(b)??-1e15)-(f(a)??-1e15));
 $('#out').innerHTML=(F.cat?`<p>${CAT[F.cat][1]}</p>`:'')+(all.length?`${headHTML(all.length)}
 <ul class="rows">${all.slice(0,F.n).map(rowHTML).join('')}</ul>`:'<p>No colleges match. Clear the search or pick another state.</p>')+(all.length>F.n?`<button class="more">Show more</button>`:'');
 const m=$('.more');if(m)m.onclick=()=>{F.n+=120;rows()};
}

const bars=(rows,max)=>{max=max||Math.max(...rows.map(r=>r[1]),1e-9);return`<div class="bars">${rows.map(([l,v,t])=>`<span>${esc(l)}</span><span><i style="width:${100*v/max}%"></i></span><span>${t}</span>`).join('')}</div>`};
const tile=(l,v,s)=>`<div><dt>${l}</dt><dd>${v}${s?`<small>${s}</small>`:''}</dd></div>`;

function signs(s){
 const up=[],dn=[];
 if(s.endowPer>=1e5)up.push(`${usd(s.endowPer)} in endowment per student, a deep cushion`);
 else if(s.endowPer!=null&&s.endowPer<15000&&!s.pub)dn.push(`Only ${usd(s.endowPer)} in endowment per student`);
 if(s.margin!=null){if(s.margin<-.02)dn.push(`Spent more than it took in over the last two years (${pct(-s.margin)} of revenue)`);else if(s.margin>.06)up.push(`Kept ${pct(s.margin)} of its revenue as surplus over two years, counting investment gains`)}
 if(s.tuitionDep>.7)dn.push(`Tuition covers ${pct(s.tuitionDep)} of spending, so losing students hits hard`);else if(s.tuitionDep<.3)up.push(`Tuition covers only ${pct(s.tuitionDep)} of spending`);
 if(s.ugChange<=-.12)dn.push(`Undergraduates down ${pct(-s.ugChange)} since 2018`);else if(s.ugChange>=.08)up.push(`Undergraduates up ${pct(s.ugChange)} since 2018`);
 if(s.appsChange<=-.15)dn.push(`Applications down ${pct(-s.appsChange)} since 2018`);else if(s.appsChange>=.3)up.push(`Applications up ${pct(s.appsChange)} since 2018`);
 if(s.admit<.3)up.push(`Turns away ${pct(1-s.admit)} of applicants, so it has room to admit more`);else if(s.admit>.85)dn.push(`Already admits ${pct(s.admit)} of applicants`);
 if(s.outlook<-.09)dn.push(`Its students' home states are projected to have ${pct(-s.outlook)} fewer high school graduates by 2035`);else if(s.outlook>-.01)up.push(`Its students' home states should hold steady or grow by 2035 (${chg(s.outlook)})`);
 if(s.fte<1000)dn.push(`Small: about ${n0(s.fte)} full-time students, so there is little room for error`);
 if(s.intl>.15)dn.push(`${pct(s.intl)} of all students are international, which leaves it exposed to visa changes`);
 if(!s.pub&&s.total>=3000&&s.endowPer>5e5)dn.push('Rich enough that it may owe the higher federal endowment tax that started in 2026 (our estimate)');
 return[up,dn];
}
const mil=v=>v>=1e6?'$'+(v/1e6).toFixed(v<1e7?1:0)+' million':usd(v);
function lifeCard(s){
 if(s.online)return'';
 const a=(s.appHist||[]).map((v,i)=>[2018+i,v]).filter(x=>x[1]!=null),m=Math.max(...a.map(x=>x[1])),r=(l,v)=>`<tr><td>${l}</td><td>${v}</td></tr>`;
 return`<section class="card"><h2>Student life</h2><div class="two" style="margin:0"><div><table>${r('Football revenue',s.fbRev?mil(s.fbRev):'None reported')}${s.crowd?r('Average home football crowd',n0(s.crowd)):''}${r("Men's basketball revenue",s.bbRev?mil(s.bbRev):'None reported')}${r('In a fraternity or sorority',s.greek!=null?(s.greek?pct(s.greek):'No Greek life'):'Not known')}${r('Dorm beds, as share of undergraduates',pct(s.dorm))}${r(`Freshmen from outside the ${s.region}`,s.beyond!=null?pct(s.beyond):'Too few reported')}</table><p class="note">Sports revenue is what the college reported for 2024–25 and can include its own support. Outside the ${s.region} is a share of U.S. freshmen, because no one publishes applicants by home state.</p></div>
 <div><h3>Applicants each fall</h3>${a.length>1?`<div class="cols" style="gap:.4rem">${a.map(([y,v])=>`<div><b>${v>=1e4?Math.round(v/1e3)+'k':v>=1e3?(v/1e3).toFixed(1)+'k':v}</b><i style="height:${Math.max(1,105*v/m)}px"></i>${y}</div>`).join('')}</div>${s.appsYoy!=null?`<p>${s.appsYoy>=0?'Up':'Down'} ${(Math.abs(s.appsYoy)*100).toFixed(1)}% a year since 2021.</p>`:''}`:'<p>Not reported.</p>'}</div></div></section>`;
}
function subjects(s){
 const g=s.G,miss=k=>g[k]||'–';
 return[
 ['academics','Academics',s.S.academics==null?'Not enough data to grade.':[s.grad!=null&&`${pct(s.grad)} graduate within 6 years`,s.sat&&`median SAT ${n0(s.sat)}`,s.admit!=null&&`${pct(s.admit)} admitted`,s.yield!=null&&`${pct(s.yield)} of those enroll`,s.earn5!=null?`${usd(s.earn5)} typical pay 5 years after graduating`:'no federal job data'].filter(Boolean).join(', ')],
 ['campus','Student life',s.online?'Mostly online, so not graded.':s.S.campus==null?'Not enough data to grade.':[Math.max(s.fbRev||0,s.bbRev||0)>=15e6&&`${mil((s.fbRev||0)+(s.bbRev||0))} a year from football and men's basketball`,s.greek!=null?(s.greek?`${pct(s.greek)} in fraternities or sororities`:'no Greek life'):'Greek life not known',s.dorm!=null&&`dorm beds for ${pct(s.dorm)} of undergraduates`].filter(Boolean).join(', ')],
 ['money','Money',s.branch?'Reported with its main campus, so not graded here.':s.federal?'Paid for by Congress, so not graded.':s.S.money==null?'Not enough data to grade.':`${usd(s.endowPer)} in endowment per student, tuition covers ${pct(s.tuitionDep)} of spending`],
 ['demand','Demand',s.S.demand==null?'Not enough data to grade.':[s.ugChange!=null&&`undergraduates ${chg(s.ugChange)} since 2018`,s.appsChange!=null&&`applications ${chg(s.appsChange)}`].filter(Boolean).join(', ')||'Based on admit rate.'],
 ['supply','Future students',`High school graduates in its students' home states: ${chg(s.outlook)} from 2025 to 2035`],
 ['size','Size',`About ${n0(s.fte)} full-time-equivalent students`]].map(([k,t,d])=>`<div class="subj"><span class="g">${miss(k)}</span><div><b>${t}</b><span>${d}</span></div></div>`).join('');
}
// Figures a college announced itself. Some give only a rounded count, or no admit rate.
function newerLine(s){
  const w=s.newer;if(!w)return '';
  const g=w.apps&&s.apps&&!w.note?w.apps/s.apps-1:null;
  const since=g==null?'':Math.abs(g)<.005?' (about the same as 2024)':` (${w.about?'about ':''}${chg(g)} since 2024)`;
  const parts=[w.apps?`${w.about?w.about+' ':''}${n0(w.apps)} applicants${since}`:'',w.admit?`${pct(w.admit)} admitted`:''].filter(Boolean).join(', ');
  return `<p><b>Newer, from the college:</b> fall ${w.fall}: ${parts}. ${w.note?esc(w.note)+' ':''}<a href="${esc(w.url)}" rel="noopener">Source</a></p><p class="note">The boxes above and the grades use fall 2024 admissions, so every college is compared on the same year. Colleges may count applications a little differently from the federal figures, so treat the change as approximate.</p>`;
}
function school(id){
 const s=D.find(x=>x.id===+id);
 if(!s){app.innerHTML='<h1>College not found</h1><p><a href="#list">See all colleges</a></p>';return}
 const [up,dn]=signs(s),homes=s.homes||[],k=s.homeKnown||0,raceT=s.race.reduce((a,b)=>a+b,0);
 const hist=[2013,2018,2023,2024].map((y,i)=>[y,s.hist[i]]).filter(x=>x[1]!=null),hm=Math.max(...hist.map(x=>x[1]));
 const other=homes.filter(h=>h[0]!==s.st),shown=other.slice(0,10);
 document.title=nm(s)+' – College Report Card';
 app.innerHTML=`<a class="back" href="#list">← All colleges</a>
 <section class="card"><div class="head"><img alt="" src="https://www.google.com/s2/favicons?sz=64&domain=${encodeURIComponent(s.web.split('/')[0])}" onerror="this.remove()"><div><h1>${esc(nm(s))}</h1><p>${esc(s.city)}, <a href="#state/${s.st}">${STATES[s.st]}</a> · ${s.pub?'Public':'Private nonprofit'}${s.hbcu?' · HBCU':''} · <a href="https://${esc(s.web)}" rel="noopener">${esc(s.web.split('/')[0])}</a></p></div></div>
 <p class="verdict"><span class="v ${s.cat}">${CAT[s.cat][0]}</span>${s.gone?esc(s.gone.note)+(s.gone.url?` <a href="${esc(s.gone.url)}" rel="noopener">Source</a>`:''):CAT[s.cat][1]}${s.S.overall!=null?` Outlook score: <b>${s.S.overall} of 100</b> (${s.G.overall}).`:''}</p>${s.branch?'<p class="note">This is a branch campus. Its money is counted with the main campus, so its outlook uses only demand, future students and size.</p>':''}<p><button id="cmp"></button></p></section>
 <section class="card"><dl>${tile('Endowment',usd(s.endow),s.endowPer!=null?usd(s.endowPer)+' per student':s.branch?'Held by the main campus':s.federal?'Federally funded':'Not reported')}${tile('Undergraduates',n0(s.ug),`${n0(s.total)} with graduate students`)}${tile('Applicants',n0(s.apps),s.apps!=null?`${chg(s.appsChange)} since 2018`:'Open admission or not reported')}${tile('Admitted',pct(s.admit),s.yield!=null?`${pct(s.yield)} of those enroll`:'')}${tile('Graduate in 6 years',pct(s.grad),s.pellGrad!=null?`${pct(s.pellGrad)} of Pell students`:'')}${tile('Typical earnings',usd(s.earn),'10 years after starting')}</dl>${newerLine(s)}</section>
 <div class="two"><section class="card"><h2>Grades</h2>${subjects(s)}<p class="note">Graded on a curve against every college here. <a href="#grades">How grading works</a></p></section>
 <section class="card"><h2>What helps and what hurts</h2><h3>Helps</h3>${up.length?`<ul class="pm">${up.map(x=>`<li>${x}</li>`).join('')}</ul>`:'<p>Nothing stands out.</p>'}<h3>Hurts</h3>${dn.length?`<ul class="pm">${dn.map(x=>`<li>${x}</li>`).join('')}</ul>`:'<p>Nothing stands out.</p>'}
 <h3>Undergraduates each fall</h3><div class="cols">${hist.map(([y,v])=>`<div><b>${n0(v)}</b><i style="height:${Math.max(1,105*v/hm)}px"></i>${y}</div>`).join('')}</div></section></div>
 ${lifeCard(s)}
 <section class="card"><h2>Where freshmen come from</h2>${k>=10?`<div class="two" style="margin:0"><div class="map"><div id="map"></div><p class="pick" id="pick" aria-live="polite">Tap a state for its count.</p><div class="key" id="key"></div></div>
 <div>${bars([['In state',s.inState,pct(s.inState)],['Other states',Math.max(0,1-s.inState-s.foreign),pct(Math.max(0,1-s.inState-s.foreign))],['International',s.foreign,pct(s.foreign)]],1)}<h3>Top other states</h3>${shown.length?bars(shown.map(([a,v])=>[STATES[a],v,n0(v)])):'<p>None reported.</p>'}</div></div><p class="note">First-time undergraduates in fall 2024 whose home was reported (${n0(k)}). U.S. territories count with other states.</p>`:'<p>Too few students reported to show.</p>'}</section>
 <div class="two"><section class="card"><h2>Race and ethnicity</h2>${bars(s.race.map((v,i)=>[RACE[i],v/raceT,pct(v/raceT)]).filter(r=>r[1]>0).sort((a,b)=>b[1]-a[1]))}<p class="note">Undergraduates, fall 2024. The government counts international students as their own group.${noRace(s)?' This college does not report it.':` Of all students, including graduate students, ${pct(s.intl)} are international.`}</p></section>
 <section class="card"><h2>Need and price</h2>${bars([...(s.nofed?[]:[['Pell Grant (low income)',s.pell||0,pct(s.pell)]]),['Any grant or scholarship',s.grant||0,pct(s.grant)],...(s.nofed?[]:[['Federal loans',s.loans||0,pct(s.loans)]])],1)}${s.nofed?'<p>No Pell Grants or federal loans reported. Colleges like this usually don’t take federal student aid, so this doesn’t show how many students have need.</p>':''}<h3>What a year costs</h3><table><tr><td>Published tuition and fees${s.tuitOut!==s.tuitIn?', in state':''}</td><td>${usd(s.tuitIn)}</td></tr>${s.tuitOut!==s.tuitIn?`<tr><td>Published, out of state</td><td>${usd(s.tuitOut)}</td></tr>`:''}<tr><td>Average real price after grants, with living costs</td><td>${usd(s.net)}</td></tr><tr><td>Same, family income up to $30,000</td><td>${usd(s.netLow)}</td></tr><tr><td>Same, family income over $110,000</td><td>${usd(s.netHigh)}</td></tr></table><p class="note">Undergraduate aid, 2023–24${s.pub?'; real prices are for in-state students':''}. The federal data doesn't split need-based from merit aid${s.nofed?'':', so Pell share is the best measure of need'}.</p></section></div>`;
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
 const b=BT.private.map(r=>`<tr><td>${r[0]===0?'Under 40 (serious trouble)':r[1]>100?'55 or more (solid or elite)':'40 to 54 (watch list)'}</td><td>${n0(r[2])}</td><td>${n0(r[3])} (${pct(r[3]/r[2])})</td></tr>`).join('');
 app.innerHTML=`<div class="prose"><h1>How grading works</h1><p>Every college gets six grades. Four of them make up its <b>outlook</b>: how well it can take a drop in students. The other two decide whether it is elite. The weights are my judgment calls, so here they are.</p>
 <section class="card"><h2>Outlook (0 to 100)</h2><table><tr><th>Money, 40%</th><td>Endowment per student, revenue against spending over two years, and how much of its spending tuition has to cover.</td></tr><tr><th>Demand, 30%</th><td>Change in undergraduates and applications since 2018, and how selective it is.</td></tr><tr><th>Size, 20%</th><td>Small colleges close far more often.</td></tr><tr><th>Future students, 10%</th><td>Projected change in high school graduates by 2035 in the states its freshmen actually come from.</td></tr></table></section>
 <section class="card"><h2>Elite or not</h2><table><tr><th>Academics</th><td>Test scores and admit rate 25%, pay five years after graduating 25%, graduation rate 20%, admitted students who enroll (yield) 10%, freshmen who return 10%, share of graduates working 10%. Elite is 78 or more.</td></tr><tr><th>Student life</th><td>A college's best two of three tests, 65%: big-time men's football or basketball, Greek life, and living on campus. The rest is freshmen from outside its region 12%, yearly growth in applicants since 2021 12%, and number of applicants 11%. Elite is 78 or more, and a college without big-time sports also needs at least 25% of students in Greek life.</td></tr></table><p class="note">Pay depends a lot on major, so this favors engineering and business schools over arts and liberal arts colleges. Job numbers cover only students who got federal aid; where they are missing, the other measures count for more. Reputation is not graded, because there is no free data on it for every college.</p><p class="note">Sports counts only men's football and men's basketball, by the money they bring in and average football crowds, so Ivy League teams score zero. One strength alone is not enough: Harvard houses nearly everyone but has no Greek life or big-time sports. Greek numbers cover about 330 colleges. Where they are missing, the grade uses the other two tests, so a college with strong Greek life we can't see may be graded too low.</p><p class="note">Elite labels also need an outlook of 55 or more.</p></section>
 <section class="card"><h2>Does it work?</h2><p>I scored private colleges using only 2018 enrollment and finances, then checked which had closed, merged or announced it by December 2026.</p><table><tr><th>2018 score</th><th>Colleges</th><th>Closed or merged</th></tr>${b}</table><p class="note">A college that closed had scored lower than one that survived ${pct(BT.auc)} of the time (a coin flip would be 50%). I knew about some of these closures when I set the weights, and the student projections are from 2024, so real forecasts will be less accurate. Most colleges with low scores are still open.</p></section>
 <section class="card"><h2>What's missing</h2><ul class="pm"><li>Mostly two-year colleges, for-profits, U.S. territories, and colleges with under 100 undergraduates.</li><li>Need-based aid on its own. Pell share stands in for it.</li><li>Money raised by separate state university systems, which can make a public campus look poorer than it is.</li><li>Changes after fall 2024, except announced closures I found. That list is not complete.</li><li>Mergers can look like enrollment growth.</li></ul></section>
 <section class="card"><h2>Sources</h2><ul class="pm"><li><a href="https://nces.ed.gov/ipeds/">IPEDS</a>, U.S. Department of Education: enrollment, admissions, home states, aid, finances (provisional 2024 files)</li><li><a href="https://collegescorecard.ed.gov/data/">College Scorecard</a>: earnings and share of graduates working</li><li><a href="https://ope.ed.gov/athletics/">Equity in Athletics</a>, U.S. Department of Education: football and men's basketball revenue, 2024–25</li><li><a href="https://www.collegetransitions.com/dataverse/greek-life">College Transitions</a>: fraternity and sorority membership, from Common Data Set forms</li><li><a href="https://zachzc3.github.io/cfb-cross-era-sim/">CFB Cross-Era Sim</a>, from CollegeFootballData and Wikipedia: home football crowds, 2025 and 2026</li><li><a href="https://www.wiche.edu/knocking/">WICHE, Knocking at the College Door (2024)</a>: high school graduates by state</li><li><a href="https://www.bestcolleges.com/research/closed-colleges-list-statistics-major-closures/">BestColleges</a>, Higher Ed Dive, Bryan Alexander and the colleges themselves: closures</li></ul></section></div>`;
}

let CMP=[];
const noRace=s=>s.race[8]>=.99*s.race.reduce((a,b)=>a+b,0);
const GROUPS=[['elite','Elite',['both','academics','campus']],['solid','Solid',['solid']],['watch','Watch list',['watch']],['trouble','Serious trouble or closing',['trouble','closing']]];
const grp=s=>(GROUPS.find(g=>g[2].includes(s.cat))||[''])[0];
// Each group has its own shape as well as color, so the map works for color-blind readers
const shape=(g,x,y,r)=>g==='elite'?`M${x-r},${y-r}h${2*r}v${2*r}h${-2*r}z`:g==='watch'?`M${x},${y-1.25*r}L${x+1.2*r},${y+r}H${x-1.2*r}z`:g==='trouble'?`M${x},${y-1.4*r}L${x+1.4*r},${y}L${x},${y+1.4*r}L${x-1.4*r},${y}z`:`M${x-r},${y}a${r},${r} 0 1,0 ${2*r},0a${r},${r} 0 1,0 ${-2*r},0`;
const icon=g=>`<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path class="d ${g}" d="${shape(g,8,8,4.6)}"/></svg>`;
let showG=new Set(GROUPS.map(g=>g[0]));

// Dots on the U.S. map, or zoomed to one state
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
  el.innerHTML=`<svg viewBox="${box.map(v=>v.toFixed(2)).join(' ')}" style="max-height:520px" role="img" aria-label="Map of colleges by label. The lists below have the same colleges.">${fs.map(f=>`<path class="land ${code[f.properties.name]===st?'in':''}" style="stroke-width:${u}" d="${path(f)}"/>`).join('')}${[1,2,3,0].map(i=>GROUPS[i]).map(g=>vis.filter(p=>p.g===g[0]).map(p=>`<path class="d ${p.g}" style="stroke-width:${.8*u}" d="${shape(p.g,+p.x.toFixed(1),+p.y.toFixed(1),+(R*u).toFixed(2))}"/>`).join('')).join('')}<path class="ring" d=""/></svg>`;
  const svg=el.firstChild,near=e=>{const m=svg.getScreenCTM().inverse(),q=new DOMPoint(e.clientX,e.clientY).matrixTransform(m);let b=null,bd=(24*u)**2;for(const p of vis){const d=(p.x-q.x)**2+(p.y-q.y)**2;if(d<bd){bd=d;b=p}}return b};
  const show=e=>{const p=near(e);if(!p)return;svg.querySelector('.ring').setAttribute('d',shape('solid',p.x,p.y,R*u*2));svg.querySelector('.ring').style.strokeWidth=2*u;$('#pick').innerHTML=`<a href="#school/${p.s.id}">${esc(nm(p.s))}</a>, ${esc(p.s.city)}, ${p.s.st}: ${CAT[p.s.cat][0].toLowerCase()}`};
  svg.onclick=show;svg.onmousemove=show};
 draw();
 $('#groups').innerHTML=GROUPS.map(g=>`<button data-g="${g[0]}" aria-pressed="${showG.has(g[0])}">${icon(g[0])} ${g[1]} (${n0(pts.filter(p=>p.g===g[0]).length)})</button>`).join('');
 $('#groups').onclick=e=>{const b=e.target.closest('button');if(!b)return;const g=b.dataset.g;showG.has(g)?showG.delete(g):showG.add(g);b.setAttribute('aria-pressed',showG.has(g));draw();$('#pick').textContent='Tap near a mark to see the college.'};
}
const mapBox=`<div class="groups" id="groups" role="group" aria-label="Show or hide labels"></div><div id="dots" class="dots"></div><p class="pick" id="pick" aria-live="polite">Tap near a mark to see the college.</p>`;

let stSort='low';
function mapPage(){
 app.innerHTML=`<h1>Where the strong and shaky colleges are</h1><p class="lede">Every graded college by its label. Tap the labels to show or hide them.</p><section class="card">${mapBox}</section>
 <section class="card"><h2>State by state</h2><div class="filters"><select id="ss" aria-label="Sort states"><option value="low">Biggest drop in graduates first</option><option value="high">Biggest growth first</option><option value="bad">Highest share in serious trouble or closing</option><option value="az">A to Z</option></select></div><div id="stt"></div><p class="note">Change in high school graduates from the class of 2025, projected by WICHE. Shares are based on few colleges in small states.</p></section>`;
 dots($('#dots'),D);
 const t=()=>{const r=Object.keys(STATES).map(k=>{const c=D.filter(s=>s.st===k),b=c.filter(s=>grp(s)==='trouble').length;return{k,n:c.length,b,p:c.length?b/c.length:0,a:HS[k][3]/HS[k][1]-1,z:HS[k][4]/HS[k][1]-1}});
  r.sort({low:(a,b)=>a.z-b.z,high:(a,b)=>b.z-a.z,bad:(a,b)=>b.p-a.p,az:(a,b)=>STATES[a.k]<STATES[b.k]?-1:1}[stSort]);
  $('#stt').innerHTML=`<table class="st"><thead><tr><th>State</th><th>Grads by 2035</th><th>Grads by 2041</th><th>In trouble or closing</th></tr></thead><tbody>${r.map(x=>`<tr><td><a href="#state/${x.k}">${STATES[x.k]}</a></td><td>${chg(x.a)}</td><td>${chg(x.z)}</td><td>${x.b} of ${x.n}</td></tr>`).join('')}</tbody></table>`};
 $('#ss').value=stSort;$('#ss').onchange=e=>{stSort=e.target.value;t()};t();
}
function statePage(st){
 if(!STATES[st]){app.innerHTML='<h1>State not found</h1><p><a href="#map">See the map</a></p>';return}
 const c=D.filter(s=>s.st===st).sort((a,b)=>b.ug-a.ug),x=HS[st],S=STATES[st];document.title=S+' – College Report Card';
 const go=D.map(s=>[s,((s.homes||[]).find(h=>h[0]===st)||[0,0])[1]]).filter(r=>r[1]).sort((a,b)=>b[1]-a[1]);
 const left=go.reduce((a,r)=>a+r[1],0),stay=go.filter(r=>r[0].st===st).reduce((a,r)=>a+r[1],0);
 const come=c.reduce((a,s)=>a+(s.homes||[]).filter(h=>h[0]!==st).reduce((p,h)=>p+h[1],0),0),out=go.filter(r=>r[0].st!==st);
 const both=c.filter(s=>s.hist[1]&&s.hist[3]),u18=both.reduce((a,s)=>a+s.hist[1],0),u24=both.reduce((a,s)=>a+s.hist[3],0),hm=Math.max(...x);
 const by=k=>c.filter(s=>grp(s)===k).length,link=r=>`<a href="#school/${r[0].id}">${esc(nm(r[0]))}</a>`;
 const lb=rs=>`<div class="bars">${rs.map(r=>`<span>${link(r)}</span><span><i style="width:${100*r[1]/rs[0][1]}%"></i></span><span>${n0(r[1])}</span>`).join('')}</div>`;
 app.innerHTML=`<a class="back" href="#map">← All states</a><h1>${S}</h1><p class="lede">${c.length} ${c.length===1?'college':'colleges'} here: ${by('elite')} elite, ${by('solid')} solid, ${by('watch')} on the watch list, ${by('trouble')} in serious trouble or closing.</p>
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
 const c=CMP.map(i=>D.find(s=>s.id===i)),set=()=>{location.hash='#compare'+(CMP.length?'/'+CMP.join(','):'');if(!CMP.length)compare()};
 const sec=(t,rows)=>`<h2 class="ch">${t}</h2>${rows.map(([l,f])=>`<div class="cr"><span class="cl">${l}</span>${c.map(s=>`<span>${f(s)}</span>`).join('')}</div>`).join('')}`,G=k=>s=>`<span class="g">${s.G[k]||'–'}</span>`;
 app.innerHTML=`<h1>Compare colleges</h1><p class="lede">Put up to four side by side. The page link keeps your picks, so you can share it.</p>
 ${c.length<4?`<div class="add"><input type="search" id="cq" placeholder="Add a college" aria-label="Add a college" autocomplete="off"><div id="hits"></div></div>`:'<p>Four is the limit. Remove one to add another.</p>'}
 ${c.length?`<section class="card cmp" style="--n:${c.length}"><div class="cr top4"><span class="cl"></span>${c.map(s=>`<span><a href="#school/${s.id}">${esc(nm(s))}</a><small class="v ${s.cat}">${CAT[s.cat][0]}</small><button data-x="${s.id}" aria-label="Remove ${esc(nm(s))}">Remove</button></span>`).join('')}</div>
 ${sec('Grades',[['Outlook',s=>`<span class="g">${s.G.overall||'–'}</span>${s.S.overall!=null?` <small>${s.S.overall}</small>`:''}`],['Academics',G('academics')],['Student life',G('campus')],['Money',G('money')],['Demand',G('demand')],['Future students',G('supply')],['Size',G('size')]])}
 ${sec('Money and demand',[['Endowment',s=>usdS(s.endow)],['Endowment per student',s=>usdS(s.endowPer)],['Tuition as share of spending',s=>pct(s.tuitionDep)],['Undergraduates',s=>n0(s.ug)],['Change since 2018',s=>chg(s.ugChange)],['Applicants',s=>n0(s.apps)],['Change since 2018',s=>chg(s.appsChange)],['Admitted',s=>pct(s.admit)],['Admitted who enroll',s=>pct(s.yield)]])}
 ${sec('Student life',[['Football revenue',s=>s.fbRev?usdS(s.fbRev):'–'],['Average football crowd',s=>n0(s.crowd)],['Men’s basketball revenue',s=>s.bbRev?usdS(s.bbRev):'–'],['In Greek life',s=>s.greek===0?'None':pct(s.greek)],['Dorm beds per undergraduate',s=>pct(s.dorm)],['Freshmen from outside its region',s=>pct(s.beyond)],['Applicant growth a year since 2021',s=>chg(s.appsYoy)]])}
 ${sec('Students',[['In state',s=>pct(s.inState)],['International freshmen',s=>pct(s.foreign)],['Top other states',s=>(s.homes||[]).filter(h=>h[0]!==s.st).slice(0,3).map(h=>h[0]).join(', ')||'–'],['Home-state graduates by 2035',s=>chg(s.outlook)],...[0,1,2,3].map(i=>[RACE[i],s=>noRace(s)?'–':pct(s.race[i]/s.race.reduce((a,b)=>a+b,0))])])}
 ${sec('Need, price and results',[['Pell Grant share',s=>pct(s.pell)],['Real price after grants',s=>usdS(s.net)],['Real price, income to $30,000',s=>usdS(s.netLow)],['Graduate in 6 years',s=>pct(s.grad)],['Pay 5 years after graduating',s=>usdS(s.earn5)],['Graduates working',s=>pct(s.work)]])}<p class="note">Real prices include living costs, and are for in-state students at public colleges.</p></section>`:'<p>Nothing picked yet. Search above, or use “Add to comparison” on a college’s page.</p>'}`;
 app.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{CMP=CMP.filter(i=>i!==+b.dataset.x);set()});
 const q=$('#cq');if(q){q.oninput=()=>{const v=q.value.toLowerCase().trim();$('#hits').innerHTML=v.length<2?'':D.filter(s=>s.hay.includes(v)&&!CMP.includes(s.id)).sort((a,b)=>b.ug-a.ug).slice(0,7).map(s=>`<button data-a="${s.id}">${esc(nm(s))} <small>${s.st}</small></button>`).join('')||'<p>No match.</p>'};
  q.onkeydown=e=>{if(e.key==='Enter')$('#hits button')?.click()};
  $('#hits').onclick=e=>{const b=e.target.closest('button');if(b){CMP.push(+b.dataset.a);set()}}}
}
let listY=0,last='';
function route(){
 const [v,id]=(location.hash.slice(1)||'list').split('/');
 document.title='College Report Card';
 if(last==='list')listY=window.lastY||0;
 v==='school'?school(id):v==='grades'?grades():v==='map'?mapPage():v==='state'?statePage(id):v==='compare'?compare(id):list();
 scrollTo(0,v==='list'&&last==='school'?listY:0);last=['school','grades','map','state','compare'].includes(v)?v:'list';
}
addEventListener('scroll',()=>{if(last==='list'&&/^(#list.*)?$/.test(location.hash))window.lastY=scrollY},{passive:true});
Promise.all(['data/colleges.json','data/backtest.json'].map(u=>fetch(u).then(r=>{if(!r.ok)throw 0;return r.json()}))).then(([d,b])=>{
 D=d.schools;HS=d.hs;BT=b;D.forEach(s=>{s.G=s.G||{};s.hay=[s.name,nm(s),...(s.alias||[]),s.city].join(' ').toLowerCase()});
 addEventListener('hashchange',route);route();
}).catch(()=>app.innerHTML='<p>The college data could not load. Refresh the page to try again.</p>');
