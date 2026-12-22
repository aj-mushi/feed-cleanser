// Health describes active follows, never impressions or account quality.
function measure(d,index){
 const c=index.counts,n=index.total
 const known=n-c.unknown,scored=c.yes+c.no
 return {n,classified:known,health:scored&&sufficient(n,known)?Math.round(70*c.yes/scored+30*known/n):null,coverage:index.coverage,aligned:index.score,off:c.no,unknown:c.unknown,matched:c.yes,protected:c.manual,review:index.pending.length,queue:c.queue}
}
function recordPoint(label){
 const m=measure(data,idx),points=data.points??=[]
 if(!m.n&&!points.length)return
 const last=points.at(-1)
 const metrics=JSON.stringify(m)
 if(last&&last.metrics===metrics&&label!=='Checkpoint'&&label!=='Import')return
 points.push({...m,label,metrics,at:Date.now()})
 if(points.length>181)points.splice(1,1)
}
function showHealth(m){return m?.health!=null&&sufficient(m.n,m.classified)}
function healthText(m){return showHealth(m)?fmt(m.health)+' / 100':classifiedText(m.n,m.n-m.unknown)}
function healthPanel(){
 const m=measure(data,idx),start=data.points?.[0],change=showHealth(m)&&showHealth(start)?m.health-start.health:null
 return `<section class="card pulse"><div class=spread><h2>Feed health</h2><button class=subtle onclick="healthInfo()">How it works</button></div>
 ${showHealth(m)?`<div class="line metric"><strong>${m.health??'—'}</strong><span>/ 100</span>${change?`<span class="pill ${change>0?'good':'amber'}">${change>0?'+':''}${change} since start</span>`:''}</div>
 <div class=track><i style="width:${m.health||0}%;background:var(--green)"></i></div>
 <div class=tri>${[['Aligned',percent(m.aligned)],['Classified',percent(m.coverage)],['Off topic',m.off]].map(([k,v])=>`<div><b>${v}</b><small>${k}</small></div>`).join('')}</div>
`:`<h3>${healthText(m)}</h3><small>${sufficient(m.n,m.classified)?'Confirm a preference match to see health and alignment.':'Classify at least 60% of accounts to see health and alignment.'}</small>`}
 <small>${!m.n?'Import a following list to begin.':m.unknown?fmt(m.unknown)+' accounts still need topics.':!m.health&&m.health!==0?'Add preferences to see your score.':'Based on active following lists.'}</small>
 <div class="pair hint"><button class=primary onclick="batches()">Smart batches</button><button onclick="showFeedTimeline()">Timeline</button></div></section>`
}
function healthInfo(){
 const c=idx.counts
 modal('How feed health works',`<p>This score describes your following list. We cannot see which posts reach your feed.</p>
 <div class=mini><b>70% · Alignment</b><p>${c.yes} of ${c.yes+c.no} topic matches fit More of. Only confirmed, one-sided matches count.</p></div>
 <div class=mini><b>30% · Coverage</b><p>${idx.total-c.unknown} of ${idx.total} accounts have a topic, a preference match or manual protection.</p></div>
 <small>Manual protection counts toward coverage only. Scoring requires at least 60% classified and one confirmed preference match. Likely and conflicting matches count toward coverage only.</small>
 <button onclick="topicIdeas()">Check suggested topics</button><button onclick="prefs()">Edit workspace topics</button>`)
}
function showFeedTimeline(){
 const points=data.points||[],first=points[0],last=measure(data,idx)
 const rows=[['Following','n'],['Health','health'],['Matched','matched'],['Protected','protected'],['Off topic','off'],['To review','review']]
 modal('Your timeline',first?`<small>Active accounts in this workspace since ${formatDate(first.at)}. Importing, switching accounts or editing topics can change these numbers.</small>
 <div class=mini><div class=compare><b>Measure</b><b>Start</b><b>Now</b></div>${rows.map(([label,k])=>`<div class=compare><span>${label}</span><b>${k==='health'?healthText(first):k==='protected'&&first.matched==null?'—':fmt(first[k])}</b><b>${k==='health'?healthText(last):fmt(last[k])}</b></div>`).join('')}</div>
 <div class=pair><button onclick="recordPoint('Checkpoint');persist();showFeedTimeline()">Save point</button><button class=primary onclick="shareCard()">Share card</button></div>
 <h3>Recent changes</h3>${points.slice(-25).reverse().map(x=>`<div class=spread><div class=grow><b>${esc(x.label)}</b><small>${esc(new Date(x.at).toLocaleString())} · ${fmt(x.n)} following</small></div><strong>${healthText(x)}</strong></div>`).join('')}`:'<p>Import a list to record your starting point.</p>'+importBtn)
}
const setupTopics=['AI','Data analytics','Technology','Football','Gaming','Books','EA FC','Fitness','Science','Travel','Photography','Music','Business','Education','Fashion','News','Gossip','Drama','Clickbait']
let setup
function startGuide(){
 setup={p:0,yes:[...data.yes],no:[...data.no],label:data.demo?'Personal':data.label,step:0}
 guideStep(0)
}
function guideStep(step){
 setup.step=step
 const choices=step===1?setup.yes:setup.no,items=[...new Set([...setupTopics,...setup.yes,...setup.no])]
 modal(['Make it yours','What inspires you?','What would you like less of?'][step],`<div class=steps>${[0,1,2].map(n=>`<i class="${n<=step?'on':''}"></i>`).join('')}</div>
 ${step===0?`<p>Start with one platform. You can add others in Account center.</p><label>Workspace name<input id=setupName maxlength=42 value="${esc(setup.label)}"></label>
 <div class=pair>${platforms.map((n,p)=>`<button class="${p===setup.p?'good':''}" aria-pressed="${p===setup.p}" onclick="setup.label=setupName.value;setup.p=${p};guideStep(0)">${icon(p)} ${n}</button>`).join('')}</div>
 <small>Use your export without a social password. Data stays on this device unless you choose cloud sync.</small>
 <button class=primary onclick="setup.label=setupName.value.trim()||'Personal';guideStep(1)">Choose interests</button><button onclick="dlg.close()">${data.demo?'Explore demo':'Cancel'}</button>`:
 `<small>${step===1?'Confirmed matches stay out of cleanup unless they also match Less of.':'We’ll group these accounts for your review. Nothing is unfollowed automatically.'} Tap to toggle.</small>
 <div class="tagset interests">${items.map((t,i)=>`<button class="${choices.includes(t)?step===1?'good':'danger':''}" aria-pressed="${choices.includes(t)}" onclick="chooseInterest(${i})">${choices.includes(t)?'✓ ':''}${esc(t)}</button>`).join('')}</div>
 <label>Custom topics<input id=customSetup placeholder="Separate with commas" onkeydown="if(event.key==='Enter')extrasSetup()"></label>
 <div class=pair><button onclick="guideStep(${step-1})">Back</button><button class=primary onclick="guideNext()">${step===1?'Next':'Save & import'}</button></div>`}`)
}
function chooseInterest(i){
 const t=[...new Set([...setupTopics,...setup.yes,...setup.no])][i],list=setup.step===1?setup.yes:setup.no
 const was=list.includes(t)
 for(const a of [setup.yes,setup.no])if(a.includes(t))a.splice(a.indexOf(t),1)
 if(!was)list.push(t)
 extrasSetup()
}
function extrasSetup(){
 const k=setup.step===1?'yes':'no',other=k==='yes'?'no':'yes'
 for(const t of split(customSetup.value)){
  setup[other]=setup[other].filter(v=>keyOf(v)!==keyOf(t))
  if(!setup[k].some(v=>keyOf(v)===keyOf(t)))setup[k].push(t)
 }
 guideStep(setup.step)
}
function guideNext(){
 extrasSetup()
 if(!setup.yes.length){guideStep(1);return fail('Choose at least one interest.')}
 if(setup.step===1)return guideStep(2)
 remember('Setup')
 data.yes=setup.yes;data.no=setup.no;data.label=setup.label;data.setupDone=true
 profiles.find(x=>x.id===active).label=data.label
 save();importer(setup.p)
}
let groups=[]
function buildGroups(index,network=-1){
 const pool=new Map()
 for(const x of index.pending){
  if(network>=0&&network!==x.a.p)continue
  const title=x.conflict?'Review both preferences':x.n.length?'Less of · '+x.n[0]:x.status==='Later'?'Saved for later':x.tags.length?'Topic · '+x.tags[0]:x.mutual?'Mutuals without topics':interactionCount(x.a)?'Past interactions':'Needs a topic'
  if(!pool.has(title))pool.set(title,[])
  pool.get(title).push(x)
 }
 return [...pool].sort(([a],[b])=>Number(b.startsWith('Less of'))-Number(a.startsWith('Less of')))
}
function batches(p=-1){
 groups=buildGroups(idx,p)
 modal('Smart batches',`<small>Grouped by topic and connection. Matched, protected, kept and queued accounts stay out.</small>
 <label>Platform<select onchange="batches(this.selectedIndex-1)">${opts(['All platforms',...platforms],platforms[p]||'All platforms')}</select></label>
 ${groups.map(([t,g],i)=>`<button class=spread onclick="batchView(${i})"><span class="grow clip">${esc(t)}</span><b>${g.length} ›</b></button>`).join('')||'<p>No pending accounts here.</p>'}
 <button class=good onclick="topicIdeas()">Suggested topics</button>`)
}
function batchView(i,start=0){
 const [name,g]=groups[i],slice=g.slice(start,start+25)
 modal(name,`<div class=spread><small>${start+1}–${start+slice.length} of ${g.length}</small><button onclick="body.querySelectorAll('.pick').forEach(el=>el.checked=true)">Select page</button></div>
 <div class=batchlist>${slice.map(({a,reason},j)=>`<label class=line><input type=checkbox class=pick value="${start+j}">${avatar(a)}<span class=grow><b class=clip>@${esc(a.h)}</b><small>${platforms[a.p]} · ${esc(reason)}</small></span></label>`).join('')}</div>
 <div class=pair>${['Keep','Protect','Tag','Queue'].map(t=>`<button class="${t==='Queue'?'primary':''}" onclick="batchDo(${i},'${t}')">${t}</button>`).join('')}</div>
 <div class=pair><button onclick="${start?'batchView('+i+','+(start-25)+')':'batches()'}">Back</button>${start+25<g.length?`<button onclick="batchView(${i},${start+25})">Next page</button>`:''}</div>`)
}
function batchDo(i,t){
 const ids=[...body.querySelectorAll('.pick:checked')].map(e=>groups[i][1][+e.value].a.id).filter(id=>actionable(idx.map.get(id)))
 if(!ids.length)return fail('Select at least one account.')
 resetFilters();chosen=new Set(ids);page=1
 if(t==='Tag')tagDialog(ids);else bulk(t)
 paint()
}
