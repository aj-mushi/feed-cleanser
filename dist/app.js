const paths={
 match:'M12 2L15 9L22 12L15 15L12 22L9 15L2 12L9 9Z M20 2v5m-2.5-2.5h5',
 queue:'M4 5h16M4 12h10M4 19h10M18 10l4 4-4 4',
 Home:'M3 10L12 3l9 7v10H15v-7H9v7H3z',
 Clean:'M4 5h16M4 12h10M4 19h6 M14 18l2 2 5-6',
 Discover:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-3 5-5 3 3-5z',
 Insights:'M4 20V10m8 10V4m8 16v-7',
 Settings:'M3 6h5m4 0h9M3 18h10m4 0h4M8 3h4v6H8zM13 15h4v6h-4z',
 upload:'M12 16V3m-6 6 6-6 6 6M3 14v6h18v-6',user:'M20 21a8 7 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',chev:'M7 10l5 5 5-5',shield:'M12 2l8 4v6q0 6-8 10-8-4-8-10V6zM8 12l3 3 5-6',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'}
const svg=name=>`<svg viewBox="0 0 24 24" fill=none stroke=currentColor stroke-linecap=round stroke-linejoin=round stroke-width=1.9 aria-hidden=true><path d="${paths[name]}"/></svg>`
const tabs=['Home','Clean','Discover','Insights','Settings']
const $=id=>document.getElementById(id)
let page=0,timer,viewRows=[]
const validAccount=a=>a&&Number.isInteger(a.p)&&!!urls[a.p]&&/^[a-z0-9_][a-z0-9._]{0,29}$/i.test(a.h)
const formatDate=t=>t?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'No import yet'
function modal(t,html){if(data?.focus?.deadline&&swiping)suspendDeck();dt.textContent=t;body.innerHTML=html;err.textContent='';if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function fail(t){err.textContent=t}
function notify(t,ms=2800){notice.textContent=t;clearTimeout(timer);timer=setTimeout(()=>notice.textContent='',ms)}
function empty(t,n=''){return `<div class=empty><h3>${esc(t)}</h3><p>${esc(n)}</p></div>`}
function intro(title,action='',sub=''){return `<div class="spread intro"><div><h1>${title}</h1>${sub?'<p>'+sub+'</p>':''}</div>${action}</div>`}
const importBtn=`<button class=primary onclick="importer()">${svg('upload')} Import</button>`
const systemTheme=matchMedia('(prefers-color-scheme: dark)')
function theme(){document.documentElement.classList.toggle('dark',data.theme==='dark'||(data.theme==='auto'&&systemTheme.matches))}
systemTheme.onchange=()=>data&&theme()
function go(n){if(n!==1&&swiping){pauseFocus();swiping=false}page=n;dlg.close();chosen.clear();paint();if(n===0)syncProfiles();window.scrollTo(0,0)}
let connectionsReady=false
function connectionButton(label='Account sync'){
 return connectionsReady?`<button onclick="socialHub()">${label}</button>`:''
}
function paint(){
 document.body.classList.toggle("deckMode",page===1&&swiping)
 theme();dock.innerHTML=''
 bar.innerHTML=`<div class=brand><svg viewBox="0 0 32 32" aria-hidden=true><rect width="32" height="32" rx="10" fill="#6754dc"/><path fill="#fff" d="M5 9h22l-5 5H10zm5 7h12l-6 8z"/><circle cx="23" cy="22" r="3" fill="#ffbf99"/></svg>Feed Cleanser</div><nav>${tabs.map((t,i)=>`<button class="${i===page?'active':''}" ${page===i?'aria-current=page':''} onclick="go(${i})">${svg(t)}${t}</button>`).join('')}</nav><button class=profile onclick="accountCenter()"><i></i><span>${esc(data.demo?'Demo profile':data.label)}</span>${svg('chev')}</button>`
 ;[home,clean,discover,insights,settings][page]()
}
function avatar(a){
 const n=[...a.h].reduce((v,x)=>v+x.charCodeAt(0),0)%6
 const src=imageSource(data.photos?.[a.id])||(data.showRemote?imageSource(a.photo):'')
 const picture=src?`<img alt="" src="${esc(src)}" loading=lazy referrerpolicy=no-referrer onerror="this.remove()">`:''
 return `<span class=avatar style="background:${['#ccefe6','#ffdfd3','#dadffc','#fae9bb','#e8dbff','#cde8fb'][n]}">${esc(a.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())}${picture}<i>${icon(a.p)}</i></span>`
}
function badge(x){
 const s=x.status,style=x.protectedNow?'blue':s==='Off topic'?'danger':s.startsWith('Likely')||s==='Queued'||s==='Later'?'amber':s==='Kept'?'good':''
 return `<span class="pill ${style}">${s}</span>`
}
function accountRow(x,pick=false){
 const a=x.a,id=a.id
 return `<div class=row>${pick&&!x.blocked&&!x.queued?`<input type=checkbox class=choose aria-label="Select @${a.h}" ${chosen.has(id)?'checked':''} onchange="toggle('${id}',this.checked)">`:''}${avatar(a)}<button class="name grow" onclick="inspect('${id}')"><span class=clip>${esc(a.name)}</span><small class=clip>@${esc(a.h)} · ${platforms[a.p]}${x.mutual?' · Mutual':''}</small></button>${badge(x)}<button onclick="inspect('${id}')">${x.blocked?'View':'Review'}</button></div>`
}
function igNumbers(){
 const c=data.instagram||{},d=igChange(),before=c.start??igAccounts().length
 return {before,after:Math.max(0,c.end==null?before+d.net:c.end+d.net-(c.offset||0)),followers:c.fans,now:c.now,source:c.end!=null&&d.net===(c.offset||0)?c.source||'Saved':'Estimated'}
}
function snapshotCard(){
 const c=igNumbers()
 const box=(label,b,a)=>`<section><small>${label}</small><strong class=big>${fmt(a)}</strong><small>Before ${fmt(b)} ${b!=null&&a!=null?`<span class="pill good">${a>b?'+':''}${fmt(a-b)}</span>`:''}</small></section>`
 return `<div class=card><div class=spread><div class=line>${icon(0)}<h2>Instagram log</h2></div><button class=subtle onclick="editCounts()">Edit counts</button></div><div class=scoregrid>${box('Followers',c.followers,c.now)}${box('Following',c.before,c.after)}</div><small>${esc(c.source)} following · ${igChange().minus} unfollowed in your log</small></div>`
}
function mixCard(){
 const c=idx.counts,total=idx.total
 const parts=[['Matches your interests',c.yes,'#11b68c'],['Manually protected',c.manual,'#639af5'],['Off topic',c.no,'#fa798a'],['Likely match',c.likelyYes,'#58b9ce'],['Likely off topic',c.likelyNo,'#ed9359'],['Both lists',c.conflicts,'#9879cb'],['Other topics',c.neutral,'#e9ad46'],['Unclassified',c.unknown,'#a2b1c4']]
 return `<div class=card><div class=spread><h2>Following mix</h2><button class=subtle onclick="explain()">${alignmentText(idx)}</button></div>
 <div class="track mosaic">${parts.filter(x=>x[1]).map(([l,n,b])=>`<i style="background:${b};flex:${n}"></i>`).join('')}</div>
 ${parts.map(([l,n,b])=>`<div class="spread stat"><span><i class=dot style="background:${b}"></i>${l}</span><strong>${fmt(n)}</strong></div>`).join('')}
 <small class=hint>${percent(idx.coverage)} classified · ${fmt(total)} current accounts</small></div>`
}
function explain(){
 modal('How your mix is calculated',`<p>Alignment uses confirmed matches from saved topics and exact directory entries. Accounts matching both lists need review. Likely matches and manual protection count only toward coverage.</p><p>Coverage counts accounts with a topic or explicit protection. These numbers describe your list, not feed impressions.</p><p>${alignmentText(idx)}. Scoring needs at least 60% classified and a confirmed match.</p>`)
}
function ridge(){
 return `<svg class="horizon" viewBox="0 0 440 240" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
 <defs><linearGradient id="sky" x1="0" x2="1" y1=".35" y2=".65"><stop stop-color="#241d54"/><stop offset=".46" stop-color="#5145ac"/><stop offset=".79" stop-color="#a884ec"/><stop offset="1" stop-color="#f9a795"/></linearGradient>
 <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#fff7ce"/><stop offset="1" stop-color="#ffac73"/></linearGradient>
 <linearGradient id="veil"><stop stop-color="#201945" stop-opacity=".8"/><stop offset=".7" stop-color="#201945" stop-opacity="0"/></linearGradient>
 </defs>
 <path fill="url(#sky)" d="M0 0h440v240H0z"/>
 <g fill="none" stroke="#fff" opacity=".24">${[56,75,99,128].map(r=>`<circle cx="353" cy="96" r="${r}"/>`).join('')}</g>
 <circle cx="353" cy="96" r="44" fill="url(#sun)"/>
 <path d="M0 160Q120 84 209 142T380 119L440 87V240H0" fill="#c28bdf"/>
 <path d="M0 164Q94 114 190 121C275 123 333 179 440 117V240H0" fill="#8864d2"/>
 <path d="M0 216C145 183 225 104 325 152S410 187 440 152V240H0" fill="#5b44ab"/>
 <path d="M0 212Q125 146 213 187T380 181L440 151V240H0" fill="#392d83"/>
 <path d="M0 210C192 146 227 269 440 192V240H0" fill="#251f57"/>
 <g stroke="#fff" fill="none" stroke-width=".75" opacity=".24">${Array.from({length:11},(_,i)=>`<path d="M0 ${203+i*4} Q136 ${116+i*7} 241 ${179+i*4} T440 ${161+i*5}"/>`).join('')}</g>
 <path d="M0 0h440v240H0z" fill="url(#veil)"/>
 <g fill="#fff">${[[259,65],[385,28],[284,112],[420,65],[313,23]].map(([x,y])=>`<path transform="translate(${x} ${y})" d="M0-5Q0 0 4 0Q0 0 0 5Q0 0-4 0Q0 0 0-5"/>`).join('')}</g></svg>`
}
function home(){
 const c=idx.counts,left=idx.pending.length,done=c.done,total=data.mine.length
 const next=idx.pending.slice().sort((a,b)=>priority(a)-priority(b)).slice(0,3)
 const resume=!!data.focus?.ids?.length
 const action=resume?'resumeFocus()':left?'seeGroup("Pending")':c.queue?'queueDialog()':total?'go(2)':'importer()'
 const title=resume?'Resume focus':left?done?'Continue review':'Start review':c.queue?'Open queue':total?'Discover creators':'Import accounts'
 main.innerHTML=`<div class="spread intro homeTitle"><h1>Your feed</h1>${importBtn}</div>
 ${typeof reviewer!=='undefined'&&reviewer?'<div class="mini spread"><small>Reviewer mode · Changes reset on reload</small><button onclick="feedbackDialog()">Feedback</button></div>':''}
 <div class="homeGrid"><div class=homePrimary>
 <section class=landscape>${ridge()}<div class=landContent>
 <div class=eyebrow>${data.demo?'Demo · ':''}Cleanup progress</div>
 <h2>${total?`<strong>${fmt(left)}</strong> ${left?'to review':c.queue?'left to review':'pending'}`:'A fresh start'}</h2>
 <p>${total?fmt(done)+' of '+fmt(total)+' resolved':'Bring in your following list.'}</p>
 <button onclick='${action}'>${title} ${svg('chev')}</button></div></section>
 <div class=shortcuts>${[['Matched',c.yes,'match'],['Protected',c.manual,'shield'],['Queued',c.queue,'queue']].map(([label,n,k])=>`<button onclick="${k==='queue'?'queueDialog()':`seeGroup('${label}')`}"><i>${svg(k)}</i><strong>${n}</strong><small>${label}</small></button>`).join('')}</div>
 <section class="card upcoming"><div class=spread><h2>Up next</h2><button class=subtle onclick="seeGroup('Pending')">View all ${svg('chev')}</button></div>
 ${next.map(x=>`<button class=nextRow onclick="inspect('${x.a.id}')">${avatar(x.a)}<span class=grow><b class=clip>${esc(x.a.name)}</b><small class=clip>${esc(x.status)}${x.y.length||x.n.length?' · '+esc([...x.y,...x.n].join(' / ')):''}</small></span>${svg('chev')}</button>`).join('')||empty(total?'Review list clear':'Choose your topics',total?'Check your queue or discover creators.':'Start with what you want to see more of.')}
 </section></div><aside class=homeSide>
 <section class="card miniFeed"><div class=spread><h2>Feed health</h2><button class=subtle onclick="go(3)">Insights ${svg('chev')}</button></div>
 <b>${healthText(measure(data,idx))}</b><div class=track><i style="width:${idx.coverage||0}%"></i></div><small>${alignmentText(idx)===classifiedText(idx.total,idx.classified)?'Coverage · '+percent(idx.coverage):alignmentText(idx)}</small>
 <div class=pair><button onclick="batches()">Smart batches</button><button onclick="showFeedTimeline()">Timeline</button></div></section>
 <section class=card><div class=spread><h2>More of</h2><button class=subtle onclick="prefs()">Edit topics</button></div><div class=tagset>${chips(data.yes)}</div></section>
 <div class="pair util"><button onclick="scanPhoto()">Scan counts</button><button onclick="countEditor(0)">Manual counts</button></div>
 ${data.demo||!total?'<button class=wide onclick="startGuide()">Guided setup</button>':''}
 ${connectionButton('Connect accounts')}<button class="wide subtle" onclick="feedbackDialog()">Give feedback</button></aside></div>`
}


function scanPhoto(p=0){
 modal('Scan counts',`<p>Choose a screenshot cropped to the numbers and their labels. Your image stays on this device.</p>
 <div class=tabs>${platforms.map((n,i)=>`<button class="${p===i?'active':''}" aria-label="${n}" onclick="scanPhoto(${i})">${icon(i)}</button>`).join('')}</div>
 <label class=ocrDrop>Choose screenshot<input type=file accept="image/*" onchange="readScreen(this,${p})"></label>
 <small id=scanState role=status>Use exact numbers. Check the result before saving.</small>
 <button onclick="countEditor(${p})">Enter manually</button><button onclick="screenHelp()">iPhone shortcut</button>`)
}
let enginePromise
function loadReader(){
 if(!enginePromise)enginePromise=new Promise((resolve,reject)=>{
  const s=document.createElement('script');s.src='./tesseract.min.js';s.onload=resolve;s.onerror=()=>{enginePromise=null;reject(Error('Reader unavailable'))};document.head.append(s)
 })
 return enginePromise
}
async function readScreen(input,p){
 const f=input.files[0],state=$('scanState')
 if(!f)return
 if(f.size>15000000)return fail('Choose an image smaller than 15 MB.')
 input.disabled=true
 let worker,src=URL.createObjectURL(f)
 const current=()=>dlg.open&&state.isConnected
 try{
  const img=new Image();img.src=src;await img.decode()
  if(!current())return
  const scale=Math.min(3,1600/img.width,2100/img.height),canvas=document.createElement('canvas')
  canvas.width=Math.round(scale*img.width);canvas.height=Math.round(scale*img.height)
  const g=canvas.getContext('2d')
  g.drawImage(img,0,0,canvas.width,canvas.height)
  const pixels=g.getImageData(0,0,canvas.width,canvas.height),a=pixels.data
  let dark=0
  for(let i=0;i<a.length;i+=100)if(a[i+1]<120)dark++
  for(let i=0;i<a.length;i+=4){
   let l=.299*a[i]+.587*a[i+1]+.114*a[i+2]
   a[i]=a[i+1]=a[i+2]=((dark>a.length/200?255-l:l)-128)*1.4+128
  }
  g.putImageData(pixels,0,0)
  img.className='scanPreview';state.before(img);state.textContent='Loading the on-device reader…'
  await loadReader()
  const path=location.origin+'/'
  worker=await Tesseract.createWorker('eng',1,{workerPath:path+'worker.min.js',corePath:path+'tesseract-core-lstm.js',langPath:location.origin,workerBlobURL:false,logger:m=>{if(current()&&m.status==='recognizing text')state.textContent='Reading counts · '+Math.round(m.progress*100)+'%'}})
  if(!current())return
  await worker.setParameters({tessedit_pageseg_mode:'6'})
  const result=await worker.recognize(canvas)
  if(!current())return
  lastScan=scanNumbers(result.data.text)
  if(![lastScan.fans,lastScan.out].some(Number.isFinite)){
   state.textContent='Could not read exact counts. Crop the image to the two labels and numbers, then try again.'
   return
  }
  scanReview(p)
  $('countMessage').before(img)
  $('countMessage').textContent='Compare both numbers with this screenshot. Correct any errors before saving.'
 }catch{if(current())state.textContent='Could not read that image. Try a cropped PNG or JPEG with a network connection for the reader.'}
 finally{worker?.terminate();URL.revokeObjectURL(src);input.disabled=false;input.value=''}
}
let trendPeriod=7,trendNetwork=-1
function spark(values){
 const a=values.filter(Number.isFinite)
 if(a.length<2)return ''
 const low=Math.min(...a),high=Math.max(...a)
 const xy=a.map((v,i)=>[6+i*308/(a.length-1),high===low?50:88-(v-low)*76/(high-low)])
 return `<svg class=trendGraph viewBox="0 0 320 100" role=img aria-label="From ${a[0]} to ${a.at(-1)}"><path d="M6 15H314M6 50H314M6 85H314" stroke="var(--border)" stroke-dasharray="4 4"/><path d="M${xy.join(' L')} V99 H6Z" fill="var(--mint)" opacity=".7"/><polyline points="${xy.join(' ')}" fill="none" stroke="var(--green)" stroke-width="3" stroke-linejoin="round"/>${xy.filter((_,i)=>i===0||i===xy.length-1||xy.length<14).map(([x,y])=>`<circle cx="${x}" cy="${y}" r="4" fill="var(--green)"/>`).join('')}</svg>`
}
function batchSavings(events){
 const taps=events.reduce((n,e)=>n+(['Protect','Keep','Queue','Later','Tagged'].includes(e.label)?Math.max(0,(e.ids?.length||0)-1):0),0)
 return taps+' fewer individual decisions · ~'+Math.round(taps*3/60*10)/10+' min at 3 seconds each'
}
function trendPanel(){
 const p=trendNetwork<0?Math.max(0,platforms.findIndex((_,i)=>latest(i))):trendNetwork
 const since=Date.now()-trendPeriod*86400000
 const rows=countLog(p).filter(x=>x.at>=since),history=(data.points||[]).filter(x=>x.at>=since&&showHealth(x))
 const tags=new Set(idx.current.flatMap(x=>x.tags.map(keyOf)))
 return `<section class="card stack" id=trends><div class=spread><h2>Trends</h2><select aria-label="Trend platform" onchange="trendNetwork=this.selectedIndex;redrawTrend()">${opts(platforms,platforms[p])}</select></div>
 <div class=tabs>${[1,7,30].map((n,i)=>`<button class="${n===trendPeriod?'active':''}" onclick="trendPeriod=${n};redrawTrend()">${['24 hours','7 days','30 days'][i]}</button>`).join('')}</div>
 ${['fans','out','health'].map((k,i)=>{
  const a=(i===2?history:rows).map(r=>r[k]).filter(Number.isFinite)
  return `<div><div class=spread><b>${['Followers','Following','Workspace health'][i]}</b><span>${a.length>1?delta(a[0],a.at(-1)):'—'}</span></div>${spark(a)}<small>${a.length>1?fmt(a[0])+' to '+fmt(a.at(-1))+' · '+a.length+' readings':'Two readings needed in this period.'}</small></div>`
 }).join('')}
 <small>Changes are net totals between recorded readings. Health covers all active profiles.</small>
 <div class=spread><b>Topic diversity</b><span>${tags.size} distinct tags</span></div>
 <div><b>Batch actions</b><small class=hint>${batchSavings(data.events.filter(e=>e.ts>=since))}. Estimate excludes selection time.</small></div>
 <button onclick="monthlyReport()">Monthly review</button></section>`
}
function redrawTrend(){$('trends').outerHTML=trendPanel()}
function monthlyReport(){
 const month=dayKey().slice(0,7),events=data.events.filter(e=>dayKey(e.ts).startsWith(month))
 const count=t=>events.filter(e=>e.label===t).reduce((n,e)=>n+(e.ids?.length||0),0)
 const report=[new Date().toLocaleDateString('en',{month:'long',year:'numeric'})+' · Feed Cleanser',healthText(measure(data,idx)),batchSavings(events),...['Keep','Protect','Unfollowed'].map(t=>t+' · '+count(t)),...platforms.map((n,p)=>{
  const r=countLog(p).filter(x=>dayKey(x.at).startsWith(month))
  return r.length>1?n+' · Followers '+delta(r[0].fans,r.at(-1).fans)+' · Following '+delta(r[0].out,r.at(-1).out):''
 }).filter(Boolean),'Based on saved activity and available readings.'].join('\n')
 modal('Monthly review',`<p style="white-space:pre-line">${esc(report)}</p><button onclick="shareNote('monthlyNote')">Share report</button><textarea hidden id=monthlyNote>${esc(report)}</textarea>`)
}
async function shareNote(id){
 const text=$(id).value
 try{if(navigator.share)await navigator.share({text});else await navigator.clipboard.writeText(text).then(()=>notify('Copied'))}
 catch(e){if(e.name!=='AbortError')fail('Select the text to copy it manually.')}
}
function feedbackDialog(){
 modal('Review Feed Cleanser',`<small>Explore the app, then send your feedback to the person who shared it. No personal account details are included automatically.</small>
 <label>What are you reporting?<select id=reviewType><option>Design feedback</option><option>Bug report</option><option>Feature request</option></select></label>
 <label>Overall experience<select id=reviewScore>${opts(['Not rated','5 · Excellent','4 · Good','3 · Okay','2 · Difficult','1 · Unusable'],'Not rated')}</select></label>
 <label>Notes<textarea id=reviewText rows=4 placeholder="What worked? What slowed you down?"></textarea></label>
 <button class=primary onclick="prepareReview()">Preview feedback</button>`)
}
function prepareReview(){
 const text=['Feed Cleanser 8',reviewType.value,reviewScore.value,reviewText.value.trim()].join('\n')
 if(!$('reviewText').value.trim())return fail('Include a short note.')
 modal('Send feedback',`<textarea id=reviewNote rows=7>${esc(text)}</textarea><button class=primary onclick="shareNote('reviewNote')">Share or copy</button><small>Choose your recipient in Share, or paste the copied message into your preferred app.</small>`)
}
function weeklyReminder(){
 const d=new Date();d.setDate(d.getDate()+7);d.setHours(18,0,0,0)
 const iso=v=>v.toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const event=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Feed Cleanser//EN','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@feedcleanser','DTSTAMP:'+iso(new Date()),'DTSTART:'+iso(d),'DURATION:PT10M','RRULE:FREQ=WEEKLY','SUMMARY:Review my feed','URL:'+location.origin+'/','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:Review my feed','TRIGGER:PT0M','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n')
 download(new Blob([event],{type:'text/calendar'}),'Feed-Cleanser-weekly.ics')
}
function globalFind(){
 modal('Find an account','<input id=globalQuery type=search placeholder="Name, topic or handle" aria-label="Find accounts" oninput="findRows()"><div id=foundRows></div>')
 $('globalQuery').focus();findRows()
}
function findRows(){
 const q=$('globalQuery').value.trim().replace(/^@/,'').toLowerCase()
 const a=idx.current.filter(x=>x.search.includes(q))
 $('foundRows').innerHTML=`<small>${a.length} in active lists · first 25</small>${a.slice(0,25).map(x=>accountRow(x)).join('')}`
}


const chips=a=>a.map(t=>`<span class="chip good">${esc(t)}</span>`).join('')||'<small>No topics selected</small>'
function settings(){
 main.innerHTML=intro('Settings',importBtn)+`<div class=columns><div class=stack>
 <div class=card><div class=spread><h2>Feed preferences</h2><button class=subtle onclick="prefs()">Edit tags</button></div><p class=hint>More of</p><div class="tagset hint">${chips(data.yes)}</div><p class=hint>Less of</p><div class="tagset hint">${chips(data.no).replaceAll('chip good','chip danger')}</div><button class="wide hint" style="margin-top:18px" onclick="editTargets()">Set target mix</button></div>
 <button onclick="startGuide()">Guided setup</button><div class=card><h2>Appearance</h2><div class=tabs style="margin-top:16px">${['auto','light','dark'].map((t,i)=>`<button class="${data.theme===t?'active':''}" onclick="data.theme='${t}';save()">${['System','Light','Dark'][i]}</button>`).join('')}</div></div>
 <div class="card stack"><h2>Review routine</h2><small>Add a weekly 6 pm reminder to your calendar, starting next week.</small><button onclick="weeklyReminder()">Download reminder</button><button onclick="feedbackDialog()">Feedback and bug reports</button><button onclick="globalFind()">Search all active profiles</button></div><div class=card><h2>Install on iPhone</h2><p class=hint>In Safari, tap Share, then Add to Home Screen. Open once online before using offline. Export a backup before switching browsers.</p></div></div>
 <div class=stack><div class="card stack"><h2>Profiles &amp; privacy</h2><button onclick="accountCenter()">${svg('user')} ${esc(data.label)} · Account center</button><button onclick="backupDialog()">Backup &amp; restore</button>${connectionButton()}<small>Saved in this browser using ${db?'IndexedDB':'local storage'}. Clearing website data removes your lists. Each device has separate storage. Social actions happen manually on the platform.</small><button class=danger onclick="erase()">Delete this profile</button></div>
 <div class=card><h2>Feed Cleanser 8</h2><p class=hint>Your feed. Your rules. Your focus.</p><small class=hint>Local matching · Optional encrypted sync. Review unfollows manually on each platform.</small></div></div></div>`
}
if(typeof window!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendDeck()})
if(typeof window!=='undefined')window.addEventListener('pagehide',suspendDeck)
boot().then(()=>{if(data&&!reviewer)startConnections();if(!reviewer&&location.search==='?sync=1'&&data){history.replaceState(null,'','/');cloudDialog()}})
