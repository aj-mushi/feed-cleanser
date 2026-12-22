let drafts
const suggestions=['AI','Data analytics','Football','Technology','Books','Gaming','EA FC','Travel','Photography','Entrepreneurship','Fitness','Music','Science','Gossip','Drama','Clickbait']
let prefP=-1
function prefs(p=-1){
 prefP=p
 drafts=[...['yes','no'].map(k=>[...rules(data,p)[k]])]
 modal(p<0?'Workspace topics':platforms[p]+' topics','<div class=editor><p>Overlapping matches go to review. '+(p<0?'Platforms with custom topics keep their own preferences.':'These topics replace workspace defaults on this platform.')+'</p>'+
 ['More of','Less of'].map((name,i)=>'<section><b>'+name+'</b><div class=tagset id="group'+i+'"></div><div class=compose><textarea rows=1 aria-label="'+name+'" id="entry'+i+'" placeholder="Type a topic" enterkeyhint="done" onkeydown="enterTag(event,'+i+')" oninput="resizeTag(this)"></textarea><button onclick="appendTags('+i+')">Add</button></div><div id="suggest'+i+'" class=tagset></div></section>').join('')+
 '<small>Add with Return or commas. Tap × to remove.</small><div class=stickySave><small role=status id=impact></small><button class=primary onclick="applyTags()">Save preferences</button></div></div>')
 paintTags()
 dlg.scrollTop=0
}
function resizeTag(el){
 el.style.height='auto'
 el.style.height=Math.min(160,el.scrollHeight+2)+'px'
}
function enterTag(event,i){
 if(!event.isComposing&&['Enter',','].includes(event.key)){
  event.preventDefault();appendTags(i)
 }
}
function appendTags(i,extra='',refresh=true){
 const field=document.getElementById('entry'+i)
 for(const piece of (extra||field.value).split(/[,\n;]+/)){
  const t=piece.trim().replace(/\s+/g,' ')
  if(keyOf(t)&&!drafts[i].some(x=>keyOf(x)===keyOf(t)))drafts[i].push(t)
 }
 if(!extra){field.value='';resizeTag(field)}
 if(refresh){paintTags();if(!extra)field.focus()}
}
function removeTag(i,j){drafts[i].splice(j,1);paintTags()}
function paintTags(){
 drafts.forEach((items,i)=>{
  document.getElementById('group'+i).innerHTML=items.map((t,j)=>'<button aria-label="Remove '+esc(t)+'" onclick="removeTag('+i+','+j+')">'+esc(t)+' <span aria-hidden=true>×</span></button>').join('')
  document.getElementById('suggest'+i).innerHTML=suggestions.map((t,j)=>[t,j]).filter(([t])=>!drafts.flat().some(x=>keyOf(x)===keyOf(t))).sort((a,b)=>i?b[1]-a[1]:a[1]-b[1]).slice(0,3).map(([t,j])=>'<button onclick="appendTags('+i+',suggestions['+j+'])">+ '+t+'</button>').join('')
 })
 const conflict=drafts[1].some(t=>drafts[0].some(x=>keyOf(x)===keyOf(t)))
 const total=following().filter(a=>(prefP<0?!data.rules?.[a.p]:a.p===prefP)&&data.history[a.id]?.decision!=="Unfollowed"&&!data.locks[a.id]&&assess(a,{yes:drafts[0],no:drafts[1]}).auto).length
 impact.textContent=total+' automatically protected by More of'+(conflict?' · Duplicate topics go to review.':'')
}
function applyTags(){
 appendTags(0,'',false);appendTags(1,'',false)
 remember('Preferences')
 const target=prefP<0?data:((data.rules??={})[prefP]??={targets:{...data.targets}})
 target.yes=drafts[0]
 target.no=drafts[1]
 save()
}
function igChange(){
 let plus=0,minus=0
 for(const a of Object.values(data.history))if(a.p===0){
  if(a.decision==='Unfollowed')minus++
  if(a.decision==='Followed')plus++
 }
 return {plus,minus,net:plus-minus}
}
function editCounts(){
 const c=data.instagram||{},d=igChange()
 const field=(key,label,value)=>'<label>'+label+'<input id="'+key+'" type=number min=0 max=9999999999 step=1 inputmode=numeric placeholder="—" value="'+(value??'')+'"></label>'
 modal('Instagram counts','<p>Enter the counts shown on your profile or load a complete export for each stage. Blank follower counts stay unknown.</p>'+
 ['Before','After'].map((label,i)=>'<h3 style="margin:14px 0 0">'+label+'</h3><div class=pair>'+
 field('fans'+i,'Followers',i?c.now:c.fans)+field('out'+i,'Following',i?(c.end==null?null:Math.max(0,c.end+d.net-c.offset)):c.start??igAccounts().length)+'</div><label style="margin:5px 0;font-size:14px">Load JSON files or ZIP<input type=file multiple accept=".json,.zip,application/json,application/zip" onchange="loadCounts(this,'+i+')"></label><small id="hint'+i+'"></small>').join('')+
 '<small>Include every followers_*.json part for an accurate total. Only counts are saved here. Leave After following blank to use your activity log.</small><button id=saveCountsBtn class=primary onclick="saveCounts()">Save counts</button>')
}
function saveCounts(){
 const nums=['fans0','fans1','out0','out1'].map(id=>document.getElementById(id))
 if(nums.some(n=>!n.checkValidity())){err.textContent='Use whole numbers from 0 to 9,999,999,999.';return}
 const [fans,now,start,end]=nums.map(n=>n.value===''?null:Number(n.value))
 remember('Counts');data.instagram={fans,now,start:start??igAccounts().length,end,offset:igChange().net}
 save()
}
let preview,reader
function parseFiles(files,text,p){
 if(reader)reader.terminate()
 return new Promise((resolve,reject)=>{
  reader=new Worker('reader.js')
  reader.onmessage=e=>{reader.terminate();reader=null;e.data.error?reject(Error(e.data.error)):resolve(e.data)}
  reader.onerror=()=>{reader.terminate();reader=null;reject(Error('Could not open the local reader. Reload and try again.'))}
  reader.postMessage({files:[...files],text,p})
 })
}
async function loadCounts(input,i){
 const btn=saveCountsBtn
 btn.disabled=true
 try{
  const r=await parseFiles(input.files,'',0)
  if(!input.isConnected)return
  if(r.fans)document.getElementById('fans'+i).value=r.fans.length
  if(r.records.length)document.getElementById('out'+i).value=r.records.length
  document.getElementById('hint'+i).textContent='Check counts before saving.'
 }catch(e){fail(e.message)}finally{btn.disabled=false}
}
function importer(platform=0){
 if(reviewer)return modal('Reviewer mode','<p>Try the sample accounts here. Open your regular workspace for imports, backups and account settings.</p><a class=primary href="/">Open app</a>')
 modal('Import accounts',`<p>Import into <b>${esc(data.label)}</b>. Read locally. Cloud backup is optional. ${data.demo?'Your first following list replaces the sample accounts.':''}</p>
 <label>Platform<select id=network onchange="fileGuide()">${platforms.map(x=>'<option>'+x+'</option>').join('')}</select></label>
 <details id=igGuide><summary>How to get your Instagram export</summary><ol><li>In Instagram, open your profile menu and choose Accounts Center.</li><li>Go to Your information and permissions, then Export your information.</li><li>Choose Create export, your Instagram profile and Export to device.</li><li>Choose Followers and following only, All time and JSON. Start the export.</li><li>When it’s ready, download the ZIP to Files. Select it below without unzipping.</li></ol><small>Menu wording may vary. Keep your ZIP private.</small></details><small id=guide></small><input id=filesPick type=file multiple aria-label="Select export files">
 <details><summary>Paste a list instead</summary><textarea id=handles rows=4 aria-label="Handles" placeholder="@username, Football&#10;@anothername, AI"></textarea><small>One handle per line. Include optional topics after commas.</small></details>
 <button class=primary id=previewBtn onclick="previewImport()">Preview import</button>`)
 network.selectedIndex=platform;fileGuide()
}
function fileGuide(){
 $('igGuide').hidden=network.selectedIndex!==0;filesPick.value=''
 const p=network.selectedIndex
 filesPick.accept=(p===0?'.zip,.html,.htm,':'')+'.json,.csv,.txt,.jpg,.jpeg,.png,.webp'
 guide.textContent=p===0?'Select the Instagram ZIP or following.json, following.html and all followers_*.json files. Include pending requests and likes for extra context. CSV and TXT also work.':p===2?'Select TikTok following JSON or a CSV or TXT handle list.':'Select a username JSON, CSV or TXT handle list.'
 guide.textContent+=' Include optional photos named @handle.jpg or a photo URL after CSV topics.'
}
async function previewImport(){
 const p=network.selectedIndex,btn=previewBtn,source=active
 btn.disabled=true;btn.textContent='Reading locally…'
 try{
  const r=await parseFiles(filesPick.files,handles.value,p)
  if(!btn.isConnected||active!==source||!dlg.open)return
  const names=new Set(r.records.map(a=>a.h.toLowerCase()))
  r.pics=Object.create(null)
  for(const file of r.pictureFiles.slice(0,100)){
   const k=file.name.toLowerCase().replace(/^@/,'').replace(/\.(jpg|jpeg|webp|png)$/,'')
   if(!names.has(k))continue
   const src=await thumb(file)
   if(src)r.pics[k]=src
   if(!btn.isConnected||active!==source||!dlg.open)return
  }
  if(r.pictureFiles.length>100)r.warnings.push('First 100 photos processed. Add more in Photos.')
  if(data.demo&&!r.records.length)throw Error('Start with your following list to replace the demo. Include followers in the same import if available.')
  const previous=data.demo?[]:data.mine.filter(a=>a.p===p)
  const incoming=new Set(r.records.map(a=>p+'-'+a.h.toLowerCase()))
  const known=new Set(previous.map(a=>a.id))
  const added=[...incoming].filter(id=>!known.has(id)),gone=previous.filter(a=>!incoming.has(a.id))
  const confirmed=gone.filter(a=>data.history[a.id]?.decision==='Unfollowed')
  preview={r,p,added,gone,confirmed}
  const compare=previous.length&&r.records.length
  modal('Check your import',`<div class=pair><div class=mini><small>Following in file</small><b class=big>${r.records.length||'—'}</b></div><div class=mini><small>Followers in file</small><b class=big>${fmt(r.fans?.length)}</b></div></div>
  <p>${added.length} new · ${r.duplicates} duplicate · ${r.invalid} skipped</p>
  <small>${esc(r.records.slice(0,4).map(a=>'@'+a.h).join(' · '))}</small>
  ${r.fans?'<small>This replaces the follower list. Include all follower files for accurate mutual connections.</small>':''}
  <small>Local photos · ${Object.keys(r.pics).length} · Supported links · ${r.records.filter(a=>imageSource(a.photo)).length}</small>
  ${r.warnings.map(esc).join(' ')}
  ${compare?`<details><summary>${gone.length} missing from this file</summary><p>${confirmed.length} match recorded unfollows. Other absences can reflect name changes or an incomplete export.</p><small>${esc(gone.slice(0,100).map(a=>'@'+a.h).join(', '))}${gone.length>100?' …':''}</small></details>
  <label>How should we update ${platforms[p]}?<select id=mergeMode onchange="replaceHint.hidden=!this.selectedIndex"><option>Merge · keep existing accounts</option>${!r.invalid?'<option>Compare and replace · complete list</option>':''}</select></label><p hidden id=replaceHint>Use only a newer, complete following export. Missing accounts leave this list. Recorded removals that reappear are restored.</p>`:''}
  <button class=primary onclick="commitImport()">Import list</button><button onclick="importer()">Choose other files</button>`)
 }catch(e){fail(e.message)}finally{btn.disabled=false;btn.textContent='Preview import'}
}
function commitImport(){
 const {p,r,added,gone,confirmed}=preview,full=!!document.getElementById('mergeMode')?.selectedIndex
 remember('Import')
 if(data.demo){const {yes,no,theme,label,targets,rules,showRemote,setupDone}=data;data={...fresh(label==='Demo'?'My profile':label),yes,no,theme,targets,rules,showRemote,setupDone};profiles.find(x=>x.id===active).label=data.label}
 const pool=new Map(data.mine.map(a=>[a.id,a])),first=!igAccounts().length
 if(full)for(const a of gone){pool.delete(a.id);if(data.photos)delete data.photos[a.id];if(data.links)delete data.links[a.id]}
 for(const {h,t,photo,display,category} of r.records){
  const a=account(p,h,h,t),prior=pool.get(a.id),known=byId.get(a.id)
  a.confirmedTopics=prior?.confirmedTopics||false;a.category=category||prior?.category||'';a.photo=imageSource(photo)||prior?.photo||"";a.name=display||prior?.name||known?.name||h;a.t=prior?.confirmedTopics?prior.t:(t||prior?.t||known?.t||'')
  a.since=r.dates[h.toLowerCase()]||prior?.since
  if(full&&data.history[a.id]?.decision==='Unfollowed')delete data.history[a.id]
  pool.set(a.id,a)
  if(r.pics?.[h.toLowerCase()])(data.photos??={})[a.id]=r.pics[h.toLowerCase()]
 }
 data.mine=[...pool.values()]
 if(p===0){
  if(r.fans)data.followers=r.fans
  if(r.hasRequests)data.requests=r.requests
  if(r.hasActivity)data.interactions=r.interactions
  const c=data.instagram||{}
  if(first&&r.records.length)c.start??=r.records.length
  if(r.fans){c.fans??=r.fans.length;c.now=r.fans.length}
  if(full&&r.records.length){c.end=r.records.length;c.offset=igChange().net;c.source='Export'}
  if(!full&&r.records.length&&!first&&added.length){c.end=igAccounts().filter(a=>data.history[a.id]?.decision!=='Unfollowed').length;c.offset=igChange().net;c.source="Estimated"}
  data.instagram=c
 }
 data.lastImport=Date.now()
 if(r.records.length)data.lastDiff={p,added,removed:full?gone.map(a=>a.h):[],confirmed:full?confirmed.map(a=>a.h):[],full}
 logEvent('Imported '+platforms[p]+' · '+added.length+' new'+(full?' · '+gone.length+' absent':''))
 resetFilters();page=0;chosen.clear();preview=null;save()
 if(!data.audits[dayKey().slice(0,7)]?.total)data.audits[dayKey().slice(0,7)]=snapshotData();persist();notify('Import saved · '+added.length+' new accounts')
 if(r.records.length)topicIdeas()
}

