const countLog=p=>data.readings?.[p]||[]
const latest=p=>countLog(p).at(-1)
function profileHandle(value,p){
 let h=value.trim()
 if(/^https?:\/\//i.test(h)){
  let u
  try{u=new URL(h)}catch{return ''}
  const hosts=[['instagram.com'],['threads.net','threads.com'],['tiktok.com'],['x.com','twitter.com']]
  if(!hosts[p].includes(u.hostname.replace(/^(www|m)\./,'')))return ''
  h=u.pathname.replace(/^\/(?:_u\/)?/,'').replace(/\/$/,'')
 }
 h=h.replace(/^@/,'')
 return validAccount({p,h})&&(p!==3||/^\w{1,15}$/.test(h))&&!h.includes('..')&&!h.endsWith('.')?h:''
}
function readNumber(v){
 v=v.trim().replace(/[\u00a0\u202f]/g,' ')
 if(!v)return null
 if(!/^(?:\d{1,12}|\d{1,3}(?:,\d{3}){1,3}|\d{1,3}(?: \d{3}){1,3}|\d{1,3}(?:\.\d{3}){1,3})$/.test(v))return NaN
 return Number(v.replace(/[, .]/g,''))
}
function parseProfile(text){
 const result={},s=text.toLowerCase().trim().replace(/\s+/g,' ')
 const re=/(?:^|[^\w.,])(\d[\d,.]*(?: \d{3})*)\s*(followers?|following|wafuasi|wanaomfuata|anaowafuata)\b/g
 const reverse=/\b(followers?|following|wafuasi|wanaomfuata|anaowafuata)\s*[:·-]?\s*(\d[\d,.]*(?: \d{3})*)(?![\d,.]|\s*[kmb]\b)/g
 const hits=/^(followers?|following|wafuasi|wanaomfuata|anaowafuata)\b/.test(s)?[]:[...s.matchAll(re)]
 for(const m of hits.length?hits:s.matchAll(reverse)){
  const label=m[hits.length?2:1],n=readNumber(m[hits.length?1:2])
  if(Number.isFinite(n))result[/^(following|anaowafuata)$/.test(label)?'out':'fans']=n
 }
 return result
}
function countsPanel(){
 return `<section class="card counts"><div class=spread><h2>Profile counts</h2><button class=subtle onclick="countEditor(0)">Update</button></div>
 <div class="compare muted"><span>Account</span><span>Followers</span><span>Following</span></div>
 ${platforms.map((n,p)=>{
 const r=latest(p)
 return `<button class=compare onclick="countEditor(${p})"><span class="line clip">${icon(p)} <span>${n}${r?`<small>${esc(new Date(r.at).toLocaleDateString('en-GB',{day:'numeric',month:'short'}))}</small>`:''}</span></span><b>${fmt(r?.fans)}</b><b>${fmt(r?.out)}</b></button>`
 }).join('')}
 <small class=hint>Open a profile and record its totals. Dashes mean unrecorded.</small>
 <button class="wide hint" onclick="countHistory()">Compare &amp; share</button></section>`
}
function countEditor(p){
 const r=latest(p),h=owner(p)
 modal('Check your profile',`<div class=tabs>${platforms.map((n,i)=>`<button aria-label="${n}" class="${i===p?'active':''}" onclick="countEditor(${i})">${icon(i)}</button>`).join('')}</div>
 <label>${platforms[p]} handle or profile link<input autocapitalize=none autocorrect=off id=profileInput value="${esc(h)}" placeholder="@username" oninput="profileAnchor(${p})"></label>
 <div id=profileButton></div>
 ${r?`<small>Last recorded · ${stamp(r.at)}<br>${fmt(r.fans)} followers · ${fmt(r.out)} following</small>`:''}
 <label>Paste profile text or type totals below<textarea rows=2 id=countText placeholder="1,240 followers   386 following" oninput="fillCounts()"></textarea></label>
 <small id=countMessage>Use exact numbers. Rounded values like 1.2K are skipped.</small>
 <div class=pair><label>Followers<input inputmode=numeric id=followersNow placeholder="—"></label><label>Following<input inputmode=numeric id=followingNow placeholder="—"></label></div>
 <small>${r?'Save another reading after cleaning.':'This first reading sets your baseline.'} ${data.demo?'Saving replaces sample data with a personal workspace.':''} Leave hidden counts blank.</small>
 <button class=primary onclick="recordCounts(${p})">${r?'Save current counts':'Save starting counts'}</button>`)
 profileAnchor(p)
}
function profileAnchor(p){
 const h=profileHandle(profileInput.value,p)
 profileButton.innerHTML=h?`<a href="${urls[p]+esc(h)}" target=_blank rel=noreferrer>${icon(p)} Open @${esc(h)} ↗</a>`:'<small>Enter a profile to open it on '+platforms[p]+'.</small>'
}
function fillCounts(){
 const {fans,out}=parseProfile(countText.value)
 followersNow.value=fans??'';followingNow.value=out??''
 countMessage.textContent=fans!=null&&out!=null?'Check both numbers before saving.':'Some totals are missing or rounded. Enter the exact numbers below.'
}
function stamp(at){return new Date(at).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}
function recordCounts(p){
 const h=profileHandle(profileInput.value,p),fans=readNumber(followersNow.value),out=readNumber(followingNow.value)
 if(!h)return fail('Enter a valid '+platforms[p]+' handle or profile link.')
 if(owner(p)&&owner(p).toLowerCase()!==h.toLowerCase()||(data.spaces?.[p]||[]).some(s=>s.handle.toLowerCase()===h.toLowerCase()))return fail('Switch accounts in Account center before recording a different profile.')
 if(fans===null&&out===null||Number.isNaN(fans)||Number.isNaN(out))return fail('Enter at least one exact whole number. Leave unknown values blank.')
 remember('Profile counts')
 if(data.demo){
  const {yes,no,theme,rules,targets,setupDone}=data
  data={...fresh(setupDone?data.label:'Personal'),yes,no,theme,rules,targets,setupDone}
  profiles.find(x=>x.id===active).label=data.label;resetFilters()
 }
 ;(data.owners??={})[p]=h
 const readings=(data.readings??={})[p]??=[]
 readings.push({fans,out,at:Date.now()})
 if(readings.length>366)readings.splice(1,1)
 if(p===0){
  const c=data.instagram??={}
  if(fans!=null){c.fans??=fans;c.now=fans}
  if(out!=null){if(readings.length===1||c.start==null)c.start=out;c.end=out;c.offset=igChange().net;c.source='Recorded'}
 }
 logEvent('Recorded '+platforms[p]+' totals');save();countHistory(p)
}
function delta(a,b){return a==null||b==null?'—':(b>a?'+':'')+fmt(b-a)}
function countHistory(p=platforms.findIndex((n,i)=>latest(i))){
 if(p<0)return countEditor(0)
 const rows=countLog(p),first=rows[0],r=rows.at(-1)
 modal('Before & after',`<label>Active profile<select onchange="countHistory(this.selectedIndex)">${opts(platforms,platforms[p])}</select></label>
 ${r?`<b>@${esc(owner(p))}</b><small>Recorded manually · ${stamp(r.at)}</small>
 <div class=mini><div class=compare><span></span><b>Followers</b><b>Following</b></div>
 <div class=compare><span>Start</span><b>${fmt(first.fans)}</b><b>${fmt(first.out)}</b></div>
 <div class=compare><span>Latest</span><b>${fmt(r.fans)}</b><b>${fmt(r.out)}</b></div>
 <div class=compare><span>Change</span><b>${delta(first.fans,r.fans)}</b><b>${delta(first.out,r.out)}</b></div></div>
 ${rows.length===1?'<small>Only the starting point is recorded. Check again after cleanup.</small>':''}
 <button onclick="shareCard(${p})">Preview share card</button>`:'<p>No reading yet for this account.</p>'}
 <button class=primary onclick="countEditor(${p})">Check ${platforms[p]} again</button>
 <button onclick="countEditor(${(p+1)%4})">Next · ${platforms[(p+1)%4]}</button>
 ${rows.length?`<details><summary>History · ${rows.length}</summary>${rows.slice().reverse().map(v=>`<p>${stamp(v.at)}<small>${fmt(v.fans)} followers · ${fmt(v.out)} following</small></p>`).join('')}</details>`:''}`)
}
function shareCard(p=-1){
 const r=latest(p),first=countLog(p)[0],start=data.points?.[0],now=measure(data,idx)
 if(p<0&&!start)return countHistory()
 const rows=r?[['Followers',first.fans,r.fans],['Following',first.out,r.out]]:[['Following',start.n,now.n],['Protected',start.protected,now.protected],['Feed health',start.health,now.health]]
 modal('Share progress',`<canvas id=poster width=1080 height=1080 style="width:100%;border-radius:18px"></canvas>
 <small>Only the totals and dates shown here will be shared. No handles or photos.</small><button class=primary id=shareImage disabled>Share or save image</button>
 <button onclick="countHistory()">Other profiles</button>`)
 const g=poster.getContext('2d'),bg=g.createLinearGradient(0,0,900,1080)
 bg.addColorStop(0,'#0b1d31');bg.addColorStop(1,'#086653');g.fillStyle=bg;g.fillRect(0,0,1080,1080)
 for(let i=0;i<24;i++){g.beginPath();g.moveTo(0,160+i*7);g.bezierCurveTo(440,470+i*4,715,20+i*8,1080,45+i*9);g.strokeStyle='#81edc423';g.lineWidth=2;g.stroke()}
 const put=(txt,x,y,size,align='left',color='#fff',max=920)=>{g.fillStyle=color;g.font='bold '+size+'px Arial';g.textAlign=align;g.fillText(txt,x,y,max)}
 put('FEED CLEANSER     /     '+(data.demo?'DEMO':'PROGRESS'),70,93,29,'left','#99f8d6')
 put(r?platforms[p]+' snapshot':'My feed reset',70,255,84)
 put(formatDate((first||start).at)+'   →   '+formatDate(r?.at||Date.now()),70,330,31)
 ;['Before','Latest'].forEach((s,i)=>put(s,665+i*330,464,34,'right','#abf5df'))
 rows.forEach(([name,a,b],i)=>{
  const y=575+i*132
  g.fillStyle='#ffffff18';g.fillRect(60,y-78,960,110)
  put(name,85,y,43);put(fmt(a),665,y,48,'right','#fff',270);put(fmt(b),995,y,48,'right','#99f8d6',290)
 })
 put(r?'Recorded profile counts':'Active lists · Health out of 100',70,972,32,'left','#a6f1db')
 const btn=shareImage
 poster.toBlob(blob=>{if(!blob)return;btn.disabled=false;btn.onclick=async()=>{const file=new File([blob],'Feed-Cleanser.png',{type:'image/png'});try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});else download(blob,file.name)}catch(e){if(e.name!=='AbortError')download(blob,file.name)}}})
}
