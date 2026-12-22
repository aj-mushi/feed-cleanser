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
 return `<section class="card counts"><div class=spread><h2>Profile counts</h2><button class=subtle onclick="countEditor(0)">Manual</button></div>
 <div class="compare muted"><span>Account</span><span>Followers</span><span>Following</span></div>
 ${platforms.map((n,p)=>{
 const r=latest(p)
 return `<button class=compare onclick="countHistory(${p})"><span class="line clip">${icon(p)} <span>${n}${r?`<small>${esc(new Date(r.at).toLocaleDateString('en-GB',{day:'numeric',month:'short'}))}</small>`:''}</span></span><b>${fmt(r?.fans)}</b><b>${fmt(r?.out)}</b></button>`
 }).join('')}
 <small class=hint>Enter exact counts manually or use a screenshot. Dashes mean unavailable.</small>${connectionButton()}<button class="primary wide hint" onclick="scanPhoto()">Scan screenshot</button><button class="wide hint" onclick="screenHelp()">iPhone screenshot shortcut</button><small id="syncFeedback" role=status></small>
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
function recordCounts(p,screenSource=false){
 const h=profileHandle(profileInput.value,p),fans=readNumber(followersNow.value),out=readNumber(followingNow.value)
 if(!h)return fail('Enter a valid '+platforms[p]+' handle or profile link.')
 if(owner(p)&&owner(p).toLowerCase()!==h.toLowerCase()||(data.spaces?.[p]||[]).some(s=>s.handle.toLowerCase()===h.toLowerCase()))return fail('Switch accounts in Account center before recording a different profile.')
 if(fans===null&&out===null||Number.isNaN(fans)||Number.isNaN(out))return fail('Enter at least one exact whole number. Leave unknown values blank.')
 remember('Profile counts')
 storeReading(p,h,fans,out,Date.now(),screenSource?'Screenshot':'Manual')
 save();countHistory(p)
}
function storeReading(p,h,fans,out,at,source,link){
 if(data.demo){
  const {yes,no,theme,rules,targets,setupDone}=data
  data={...fresh(setupDone?data.label:'Personal'),yes,no,theme,rules,targets,setupDone}
  profiles.find(x=>x.id===active).label=data.label;resetFilters()
 }
 ;(data.owners??={})[p]=h
 const readings=(data.readings??={})[p]??=[]
 readings.push({fans,out,at,source,link})
 if(readings.length>366)readings.splice(1,1)
 if(p===0){
  const c=data.instagram??={}
  if(fans!=null){c.fans??=fans;c.now=fans}
  if(out!=null){if(readings.length===1||c.start==null)c.start=out;c.end=out;c.offset=igChange().net;c.source=source}
 }
 logEvent('Recorded '+platforms[p]+' totals')
}
function delta(a,b){return a==null||b==null?'—':(b>a?'+':'')+fmt(b-a)}
function countHistory(p=platforms.findIndex((n,i)=>latest(i))){
 if(p<0)return countEditor(0)
 const rows=countLog(p),first=rows[0],r=rows.at(-1)
 modal('Before & after',`<label>Active profile<select onchange="countHistory(this.selectedIndex)">${opts(platforms,platforms[p])}</select></label>
 ${r?`<b>@${esc(owner(p))}</b><small>${sourceName(r)} · ${stamp(r.at)}</small>
 <div class=mini><div class=compare><span></span><b>Followers</b><b>Following</b></div>
 <div class=compare><span>Start</span><b>${fmt(first.fans)}</b><b>${fmt(first.out)}</b></div>
 <div class=compare><span>Latest</span><b>${fmt(r.fans)}</b><b>${fmt(r.out)}</b></div>
 <div class=compare><span>Change</span><b>${delta(first.fans,r.fans)}</b><b>${delta(first.out,r.out)}</b></div></div>
 ${rows.length===1?'<small>Only the starting point is recorded. Check again after cleanup.</small>':''}
 <button onclick="shareCard(${p})">Preview share card</button>`:'<p>No reading yet for this account.</p>'}
 ${connectionButton()}<button onclick="countEditor(${p})">Enter counts manually</button>
 <button onclick="countEditor(${(p+1)%4})">Next · ${platforms[(p+1)%4]}</button>
 ${rows.length?`<details><summary>History · ${rows.length}</summary>${rows.slice().reverse().map(v=>`<p>${sourceName(v)} · ${stamp(v.at)}<small>${fmt(v.fans)} followers · ${fmt(v.out)} following</small></p>`).join('')}</details>`:''}`)
}
function shareCard(p=-1){
 const r=latest(p),first=countLog(p)[0],start=data.points?.[0],now=measure(data,idx)
 if(p<0&&!start)return countHistory()
 const rows=r?[['Followers',first.fans,r.fans],['Following',first.out,r.out]]:[['Following',start.n,now.n],['Protected',start.protected,now.protected],showHealth(start)&&showHealth(now)?['Feed health',start.health,now.health]:['Classified',classifiedText(start.n,start.n-start.unknown),classifiedText(now.n,now.n-now.unknown)]]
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
  put(name,85,y,43);put(fmt(a),665,y,typeof a==='string'?31:48,'right','#fff',290);put(fmt(b),995,y,typeof b==='string'?31:48,'right','#99f8d6',310)
 })
 put(r?'Recorded profile counts':showHealth(start)&&showHealth(now)?'Active lists · Health out of 100':'Active lists · Classification coverage',70,972,32,'left','#a6f1db')
 const btn=shareImage
 poster.toBlob(blob=>{if(!blob)return;btn.disabled=false;btn.onclick=async()=>{const file=new File([blob],'Feed-Cleanser.png',{type:'image/png'});try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});else download(blob,file.name)}catch(e){if(e.name!=='AbortError')download(blob,file.name)}}})
}

const sourceName=r=>r.source==='API'?'Connected profile':r.source==='Screenshot'?'Screenshot':'Manual'
let linksView=[],socialBusy=false,lastPoll=0
const connectionPath=p=>'/api/social/'+platforms[p].toLowerCase()+'/'
async function socialRequest(path,link){
 if(reviewer)throw Error('Review only')
 const res=await fetch('/api/social/'+path,{cache:'no-store',signal:AbortSignal.timeout(22000),...(path==='status'?{}:{method:'POST',headers:{'X-Feed-Action':'social','X-Connection':link||''}})})
 const body=await res.json()
 if(!res.ok)throw Error(body.error||'offline')
 return body
}
const socialCall=(p,op,link)=>socialRequest(platforms[p].toLowerCase()+'/'+op,link)
const attached=(p,r)=>r?.link&&owner(p).toLowerCase()===r.h.toLowerCase()&&countLog(p).some(a=>a.link===r.link)
async function socialHub(note=''){
 if(reviewer)return modal('Reviewer mode','<p>Open your regular workspace to manage live connections.</p><button onclick="scanPhoto()">Try the scanner</button>')
 modal('Account sync','<p id=linkLoading>Checking connections…</p>')
 const marker=$('linkLoading')
 let result
 try{result=await socialRequest('status')}catch{}
 if(!dlg.open||!marker.isConnected)return
 linksView=result?.rows?.map(r=>({...r,guest:result.guest,scheduled:result.scheduled}))||[]
 const available=linksView.some(r=>r.ready)
 const help=!result?'Offline. Saved totals are still available.':!available?'Automatic refresh needs developer setup. Use an iPhone shortcut to read a screenshot in the meantime.':'Connect one profile per platform. Refresh runs every 15 minutes while Home is open and checks again when you return.'
 modal('Account sync',`${note?'<b role=status>'+esc(note)+'</b>':''}<small>${help}</small>
 ${result?.guest&&available?'<a class=primary target=_top href="/signin-with-chatgpt?return_to=%2F%3Fconnections%3Dopen">Sign in with ChatGPT</a>':''}
 ${platforms.map((n,p)=>{
 const r=linksView[p],state=r?.reset?'Reconnect required':r?.h?'@'+esc(r.h)+' · '+stamp(r.at):p===0?'Personal or professional':!result?'Offline':!r?.ready?'Setup required':result.guest?'Sign in first':'Ready to connect'
 return `<button class=spread onclick="${p===0&&!r?.h&&!r?.reset?'instagramKind()':'linkDetails('+p+')'}">${icon(p)}<span class=grow>${n}<small>${state}</small></span>${attached(p,r)?'<span class="chip good">Linked</span>':''}</button>`
 }).join('')}
 ${linksView.some((r,p)=>attached(p,r))?'<button class=primary onclick="syncProfiles(true)">Refresh connected profiles</button>':''}
 <button onclick="screenHelp()">iPhone screenshot shortcut</button><button onclick="countHistory()">Compare &amp; share</button>`)
}
function linkDetails(p){
 const r=linksView[p],n=platforms[p]
 const detail=['Requires a Business or Creator profile. Reads your username, followers and following.','Reads your username and follower insights. Following is unavailable.','Reads your username and follower and following counts.','Reads your username and public profile counts. The app owner may incur API fees.'][p]
 modal(n+' sync',`<p>${detail}</p>
 ${r?.h?`<div class=mini><b>@${esc(r.h)}</b><p>${fmt(r.fans)} followers · ${fmt(r.out)} following</p><small>Last checked ${stamp(r.at)}</small></div>
 ${attached(p,r)?`<button class=primary onclick="syncProfiles(true,${p})">Refresh now</button>`:`<small>${data.demo?'Using this profile replaces demo data.':'Save these counts to '+esc(data.label)+' and enable refresh here.'}</small><button class=primary onclick="attachProfile(${p})">Use this profile</button>`}`:''}
 ${!r?'<small>Try again when online.</small>':!r.ready?`<div class=mini><b>Setup required</b><p>The app owner needs to register ${n} access and configure credentials.</p><small style="overflow-wrap:anywhere">Callback URL<br>${location.origin+connectionPath(p)}return</small></div>`:
 r.reset?'<p>Disconnect the old connection before trying again.</p>':
 `<small>Feed Cleanser stores encrypted access tokens and the latest totals on its server until disconnected. No posting or unfollowing permissions. Changes to your following list still happen on ${n}.</small>${r.guest?'<a class=primary target=_top href="/signin-with-chatgpt?return_to=%2F%3Fconnections%3Dopen">Sign in first</a>':`<button class=primary onclick="beginSocial(${p})">${r.h?'Reconnect':'Connect'} ${n}</button>`}`}
 ${r?.scheduled&&r?.link?`<small>Background refresh checks counts hourly and saves up to 90 daily readings encrypted on the server. Your following list stays local.</small><button onclick="setBackground(${p})">${r.background?'Stop':'Enable'} background refresh</button>`:''}
 ${r?.h||r?.reset?`<button class=danger onclick="removeSocial(${p})">Disconnect</button>`:''}
 <button onclick="countEditor(${p})">Enter counts manually</button><button onclick="connectionsReady?socialHub():dlg.close()">${connectionsReady?'All connections':'Close setup'}</button>`)
}
async function beginSocial(p){
 try{const a=await socialCall(p,'start');location.assign(a.url)}catch{fail('Sign in first or try again later.')}
}
function removeSocial(p){
 modal('Disconnect '+platforms[p]+'?',`<p>Delete the stored tokens and latest server reading. Local history stays on this device. You can also revoke access in ${platforms[p]} settings.</p><button class=danger onclick="dropLink(${p})">Disconnect account</button><button onclick="socialHub()">Cancel</button>`)
}
async function dropLink(p){
 try{await socialCall(p,'remove');await socialHub('Disconnected.')}catch{fail('Unable to disconnect. Please retry.')}
}
function matchesProfile(p,r){
 return (!owner(p)||owner(p).toLowerCase()===r.h.toLowerCase())&&!(data.spaces?.[p]||[]).some(s=>s.handle.toLowerCase()===r.h.toLowerCase())
}
function attachProfile(p){
 const r=linksView[p]
 if(!matchesProfile(p,r))return fail('Switch to @'+r.h+' in Account center first. Your current history is unchanged.')
 if(!data.demo&&!owner(p)&&data.mine.some(a=>a.p===p))return fail('Set the handle for your imported list in Account center first.')
 if(latest(p)?.at>r.at)return socialCall(p,'refresh',r.link).then(x=>{linksView[p]=x;if(x.at<latest(p).at)return fail('Wait one minute before refreshing this profile.');linkDetails(p)}).catch(()=>fail('Refresh failed.'))
 remember('Profile counts')
 storeReading(p,r.h,r.fans,r.out,r.at,'API',r.link)
 save();countHistory(p)
}
async function syncProfiles(force=false,only=-1){
 if(socialBusy||!data||(!force&&(page!==0||dlg.open||document.hidden||Date.now()-lastPoll<60000||!platforms.some((_,i)=>countLog(i).some(v=>v.link)))))return
 const current=data,workspace=active
 socialBusy=true;lastPoll=Date.now()
 let ok=0,bad=0,reason='',count=0
 if(force)modal('Account sync','<p id=refreshWait>Checking profile totals…</p>')
 try{
  const {rows}=await socialRequest('status')
  if(current!==data||active!==workspace)return
  for(const [p,r] of rows.entries()){
   if(only>=0&&p!==only)continue
   if(!attached(p,r)){if(countLog(p).some(v=>v.link))bad++;continue}
   count++
   if(!force&&Date.now()-r.at<900000&&latest(p).at>=r.at)continue
   try{
    const v=force||Date.now()-r.at>=900000?await socialCall(p,'refresh',r.link):r
    if(current!==data||active!==workspace||!attached(p,v))return
    for(const row of v.daily||[])if(row.at>latest(p).at&&row.at<v.at)storeReading(p,v.h,row.fans,row.out,row.at,'API',v.link)
    if(v.at>latest(p).at){
     storeReading(p,v.h,v.fans,v.out,v.at,'API',v.link)
     persist();changed()
    }
    ok++
   }catch(e){bad++;reason=e.message}
  }
 }catch{bad++}finally{socialBusy=false}
 if(current!==data||active!==workspace)return
 if(page===0&&ok)home()
 const msg=bad?(reason==='auth'?'Reconnect your account.':reason==='limit'?'Rate limit reached. Try later.':'Some profiles could not refresh. Check sign-in and connections.')+' Saved counts kept.':count?'Profiles checked. Results are cached for one minute.':'No linked profile in this workspace.'
 if(force&&dlg.open&&$('refreshWait'))socialHub(msg)
 else if($('syncFeedback')&&bad)$('syncFeedback').textContent=msg
}
function startConnections(){
 socialRequest('status').then(({rows})=>{
  connectionsReady=rows.some(r=>r.ready)
  if(connectionsReady&&!dlg.open&&[0,3,4].includes(page))paint()
 }).catch(()=>{})
 const status=new URLSearchParams(location.search).get('connections')
 if(status==='personal'){personalInstagram()}else if(status){
  history.replaceState(null,'','/')
  socialHub(({linked:'Connected. Choose the profile and tap Use this profile to start tracking.',expired:'Connection expired. Please retry.',failed:'Could not read counts. Check permissions and account type.',different:'Disconnect the previous account before changing profiles.',cancelled:'Connection cancelled.'})[status]||'')
 }else if(location.hash.startsWith('#scan='))receiveScan()
 else syncProfiles()
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncProfiles()})
 window.addEventListener('hashchange',receiveScan)
 setInterval(()=>syncProfiles(),60000)
}

function screenHelp(personal=false){
 modal('iPhone shortcut',`<p>Read the numbers from a cropped profile screenshot. Set this up once in Shortcuts.</p>
 <ol style="padding-left:20px;line-height:1.55"><li>Make a new shortcut called Feed counts. Enable Show in Share Sheet for images.</li>
 <li>Add <b>Extract Text from Image</b> with Shortcut Input, then <b>URL Encode</b> the extracted text.</li>
 <li>Add a <b>Text</b> action. Copy this prefix, then insert the URL Encoded Text variable immediately after the equals sign.</li></ol>
 <input readonly aria-label="Shortcut prefix" onclick="this.select()" value="${location.origin}/#scan=">
 <button onclick="copyScanPrefix()">Copy prefix</button>
 <p>Add <b>Open URLs</b> with that Text. Share a screenshot cropped to just the totals and labels to Feed counts. Review before saving.</p>
 <small>Use Safari with your usual workspace. The text is read locally from the URL fragment, which may appear in browser history. Avoid including private details.</small><button onclick="${personal?'personalInstagram()':connectionsReady?'socialHub()':'dlg.close()'}">Back</button>`)
}
async function copyScanPrefix(){
 try{await navigator.clipboard.writeText(location.origin+'/#scan=');notify('Prefix copied')}catch{fail('Select and copy the prefix above.')}
}
function scanNumbers(s){
 const a=s.trim().replace(/\s+/g,' ')
 const parts=a.match(/^([\d.,]+) ([\d.,]+) ([\d.,]+) (posts followers following|following followers likes)$/i)
 if(parts){
  const ig=parts[4].toLowerCase().startsWith('posts')
  return {fans:readNumber(parts[2]),out:readNumber(parts[ig?3:1])}
 }
 const duo=a.match(/^([\d.,]+) ([\d.,]+) (followers following|following followers)$/i)
 if(duo){const first=duo[3].toLowerCase().startsWith('followers');return {fans:readNumber(duo[first?1:2]),out:readNumber(duo[first?2:1])}}
 if(/\d\s*[kmb]\b/i.test(a))return {}
 return parseProfile(a)
}
let lastScan={}
function receiveScan(){
 if(!location.hash.startsWith('#scan='))return
 const raw=location.hash.slice(6,6006)
 history.replaceState(null,'',location.pathname)
 try{lastScan=scanNumbers(decodeURIComponent(raw.replaceAll('+',' ')))}catch{lastScan={}}
 if(![lastScan.fans,lastScan.out].some(Number.isFinite))return modal('Check screenshot','<p>No exact totals found. Crop to the numbers and their labels, then try again. Rounded values are skipped.</p><button onclick="screenHelp()">Shortcut instructions</button>')
 scanReview(0)
}
function scanReview(p){
 countEditor(p)
 dt.textContent='Review screenshot'
 body.querySelectorAll('.tabs button').forEach((b,i)=>b.onclick=()=>scanReview(i))
 $('countText').closest('label').remove()
 $('countMessage').textContent='Check the platform, username and counts before saving.'
 $('followersNow').value=Number.isFinite(lastScan.fans)?lastScan.fans:''
 $('followingNow').value=Number.isFinite(lastScan.out)?lastScan.out:''
 body.querySelector('button.primary').onclick=()=>recordCounts(p,true)
}

function personalInstagram(){
 const r=latest(0)
 modal('Personal Instagram',`<div class="mini spread"><span class=line>${icon(0)} <b>${owner(0)?'@'+esc(owner(0)):'Instagram'}</b></span><span class="chip good">Personal</span></div>
 <p>Instagram does not offer automatic count updates for personal profiles. You can keep this account and track changes without typing the numbers.</p>
 ${r?`<div class=mini><small>Last saved · ${stamp(r.at)}</small><b>${fmt(r.fans)} followers · ${fmt(r.out)} following</b></div>`:''}
 <button class=primary onclick="scanPhoto()">Scan screenshot</button><button onclick="screenHelp(true)">Set up the iPhone shortcut</button>
 <ol style="padding-left:20px;line-height:1.55"><li>Before cleanup, screenshot your profile. Crop to the counts and labels.</li><li>Share to <b>Feed counts</b>. Verify the handle and both totals, then save.</li><li>Repeat after cleanup to compare the two readings.</li></ol>
 ${r?'<button onclick="countHistory(0)">Compare &amp; share</button>':''}
 <button onclick="importer()">Import a list for cleanup</button>
 <button onclick="countEditor(0)">Enter counts manually</button>
 <button onclick="connectionsReady?socialHub():dlg.close()">${connectionsReady?'All connections':'Close setup'}</button>`)
}
function instagramKind(){
 modal('Instagram account type',`<button class=primary onclick="personalInstagram()">Personal account</button><small>Use a screenshot to track counts on iPhone.</small><button onclick="linkDetails(0)">Creator or Business account</button><small>Check availability for automatic updates.</small><button onclick="connectionsReady?socialHub():dlg.close()">${connectionsReady?'All connections':'Close setup'}</button>`)
}

async function setBackground(p){
 const r=linksView[p]
 try{await socialCall(p,r.background?'disable':'enable',r.link);socialHub(r.background?'Background refresh stopped.':'Background refresh enabled.')}
 catch{fail('Check your connection and try again.')}
}
