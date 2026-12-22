function rules(d,p){return d.rules?.[p]||d}
function owner(p){return data.owners?.[p]||''}
function netStats(p){
 const rows=idx.current.filter(x=>x.a.p===p)
 return [rows.length,rows.filter(x=>x.status==='Matched').length,rows.filter(actionable).length,rows.filter(x=>x.queued).length]
}
function networks(){
 return `<div class="card networks"><div class=spread><h2>All platforms</h2><button class=subtle onclick="accountCenter()">Account center</button></div>
 <div class=nethead><span>Active accounts</span><span>Listed</span><span>Matched</span><span>Review</span></div>
 ${platforms.map((name,p)=>`<button class=net onclick="manageNet(${p})"><span class=logo>${icon(p)}</span><span class=grow>${name}<small class=clip>${owner(p)?'@'+esc(owner(p)):netStats(p)[0]?'Imported list':'Add account'}</small></span>${netStats(p).slice(0,3).map(v=>'<b>'+fmt(v)+'</b>').join('')}</button>`).join('')}
 <div class="spread hint"><button onclick="duplicates()">Creator matches</button><button onclick="photoDialog()">Photos</button></div></div>`
}
function accountCenter(){
 modal('Account center',`<div class="mini spread"><div><b>${esc(data.label)}</b><small>${data.demo?'Demo':'Local workspace'} · ${idx.total} following</small></div><button onclick="profileDialog()">Switch</button></div>
 ${platforms.map((n,p)=>`<button class=spread onclick="manageNet(${p})">${icon(p)} <span class=grow>${n}</span><small class=clip>${owner(p)?'@'+esc(owner(p)):netStats(p)[0]+' following'}</small> ›</button>`).join('')}
 ${connectionButton('Connect accounts')}<button onclick="profileDialog()">Manage workspaces</button><button onclick="topicIdeas()">Suggested topics</button>
 <button onclick="photoDialog()">Profile photos</button>
 <button class=primary onclick="cloudDialog()">${liveSync?"Manage automatic sync":"Sign-in &amp; encrypted sync"}</button>
 <small>Continue as a guest or sign in to transfer a workspace.</small>`)
}
function manageNet(p){
 const [total,held,left,q]=netStats(p)
 modal(platforms[p],`<div class="line wrap">${icon(p)} <strong>${total} following</strong><span class="pill good">${held} matched · ${idx.current.filter(x=>x.a.p===p&&data.locks[x.a.id]).length} protected</span><span class=pill>${q} queued</span></div>
 <button onclick="countEditor(${p})">Check profile counts</button><label>Your handle<input id=myHandle placeholder="@username" maxlength=31 value="${esc(owner(p))}" autocapitalize=none autocorrect=off></label>
 <small>Local label only. Switch accounts before importing another list.</small>
 <button onclick="nameNet(${p})">Save handle</button>
 <div class=pair><button class=primary onclick="importer(${p})">Import list</button><button onclick="reviewNet(${p})">Review (${left})</button></div>
 <button onclick="prefs(${p})">${rules(data,p)===data?'Use custom topics':'Edit custom topics'}</button>
 <button onclick="editTargets(${p})">Target mix · ${platforms[p]}</button>
 ${data.rules?.[p]?`<button onclick="remember('Preferences');delete data.rules[${p}];save()">Use workspace defaults</button>`:''}
 <h3>Other ${platforms[p]} accounts</h3>
 ${(data.spaces?.[p]||[]).map((s,i)=>`<button onclick="rotate(${p},${i})">Switch to @${esc(s.handle)} · ${s.mine.length} imported</button>`).join('')}
 <button onclick="addNet(${p})">+ Add another account</button>
 <small>Import files to update accounts. Live platform access is unavailable here.</small>`)
}
function reviewNet(p){resetFilters();data.filter.p=p;persist();go(1)}
function readHandle(p){
 const h=myHandle.value.trim().replace(/^@/,'')
 if(!validAccount({p,h})||p===3&&!/^\w{1,15}$/.test(h)||(data.spaces?.[p]||[]).some(s=>s.handle.toLowerCase()===h.toLowerCase()))return ''
 return h
}
function nameNet(p){
 const h=readHandle(p)
 if(!h)return fail('Use a unique valid handle.')
 if(data.demo)return fail('Choose Check profile counts to start without an import.') 
 if(owner(p)&&owner(p).toLowerCase()!==h.toLowerCase()&&countLog(p).length)return fail('Use Add another account to keep the recorded counts separate.')
 remember('Handle');(data.owners??={})[p]=h;save()
}
function addNet(p){
 if(!owner(p))return fail('Save the current account’s handle first.')
 modal('Another '+platforms[p]+' account',`<label>New handle<input id=myHandle maxlength=31 placeholder="@username" autocapitalize=none></label><p>Your current list stays saved under @${esc(owner(p))}. Only active accounts count on Home.</p><button class=primary onclick="rotate(${p},-1)">Save and switch</button>`)
}
function rotate(p,i){
 const h=i<0?readHandle(p):null
 if(i<0&&(!h||h.toLowerCase()===owner(p).toLowerCase()))return fail('Choose a different valid handle.')
 remember('Switch account')
 const slots=(data.spaces??={})[p]??=[],next=i<0?{handle:h,mine:[],history:{},locks:{},queue:[]}:slots.splice(i,1)[0]
 const mine=data.mine.filter(a=>a.p===p),previous={handle:owner(p),mine,rule:data.rules?.[p],queue:data.queue.filter(id=>id.startsWith(p+'-'))}
 for(const k of ['history','locks','photos','links']){
  previous[k]={};data[k]??={}
  for(const id of Object.keys(data[k]))if(id.startsWith(p+'-')){previous[k][id]=data[k][id];delete data[k][id]}
  Object.assign(data[k],next[k]||{})
 }
 if(p===0)for(const k of ['instagram','followers','interactions','requests']){previous[k]=data[k];data[k]=next[k]}
 previous.readings=countLog(p);(data.readings??={})[p]=next.readings||[]
 slots.push(previous);data.owners[p]=next.handle;(data.rules??={})[p]=next.rule
 data.mine=data.mine.filter(a=>a.p!==p).concat(next.mine)
 data.queue=data.queue.filter(id=>!id.startsWith(p+'-')).concat(next.queue)
 data.focus=null
 if(data.lastDiff?.p===p){previous.diff=data.lastDiff;data.lastDiff=next.diff||null}
 resetFilters();logEvent('Switched '+platforms[p]);save();manageNet(p)
}
let matchSets=[]
function duplicates(limit=24){
 const buckets=new Map()
 for(const {a} of idx.current){
  const key=data.links?.[a.id]||'suggest:'+String(byId.get(a.id)?.name||a.h).toLowerCase()
  if(!buckets.has(key))buckets.set(key,[])
  buckets.get(key).push(a)
 }
 matchSets=[...buckets.values()].filter(g=>new Set(g.map(a=>a.p)).size>1)
 modal('Creator matches',`<p>${matchSets.length} groups across active accounts. Verify before linking. Handles can belong to different people.</p>
 <button class=primary onclick="manualLink()">Match different handles</button>
 ${matchSets.slice(0,limit).map((g,i)=>`<button class=spread onclick="checkGroup(${i})"><span class=clip>${esc(g[0].name)}</span><span class=line>${g.map(a=>icon(a.p)).join('')}</span>${data.links?.[g[0].id]?'Linked':'Check'}</button>`).join('')}
 ${limit<matchSets.length?`<button onclick="duplicates(${limit+24})">Show more</button>`:''}`)
}
function manualLink(){
 modal('Find one creator',`<small>Enter at least two imported handles.</small>${platforms.map((n,i)=>`<label>${n}<input id="who${i}" autocapitalize=none placeholder="@username"></label>`).join('')}<button onclick="findGroup()">Check matches</button>`)
}
function findGroup(){
 const g=[]
 for(let p=0;p<4;p++){
  const h=$('who'+p).value.trim().replace(/^@/,'').toLowerCase()
  if(!h)continue
  const x=idx.map.get(p+'-'+h)
  if(!x?.active)return fail('No matching '+platforms[p]+' account in the active list.')
  g.push(x.a)
 }
 if(g.length<2)return fail('Enter two or more handles.')
 checkGroup(matchSets.push(g)-1)
}
function checkGroup(i){
 const g=matchSets[i],linked=g.every(a=>data.links?.[a.id]&&data.links[a.id]===data.links[g[0].id])
 const best=g.map(a=>({a,score:idx.map.get(a.id).y.length*10+Math.min(9,interactionCount(a))})).sort((a,b)=>b.score-a.score)
 modal('Same creator?',`${g.map((a,j)=>`<label class=line><input type=checkbox id="same${j}" checked>${icon(a.p)} @${esc(a.h)}</label>${profileLink(a)}`).join('')}
 <small>${best[0].score>best[1].score?'Strongest fit based on topics and available interactions · '+platforms[best[0].a.p]:'No clear preference. Keep the platforms where you enjoy this creator.'}</small>
 <button class=primary onclick="linkGroup(${i},true)">Confirm &amp; protect selected</button>
 <button onclick="linkGroup(${i},false)">Confirm match only</button>
 ${linked?`<button onclick="linkGroup(${i},null)">Unlink · keep protections</button>`:''}`)
}
function linkGroup(i,protect){
 const group=matchSets[i].filter((_,j)=>$('same'+j).checked)
 if(protect!==null&&new Set(group.map(a=>a.p)).size<2)return fail('Select at least two platforms.')
 remember('Creator links');data.links??={}
 const key=crypto.randomUUID()
 for(const a of group){
  if(protect===null)delete data.links[a.id];else data.links[a.id]=key
  if(protect)data.locks[a.id]=true
 }
 logEvent(protect?'Protect':protect===null?'Unlinked creator':'Matched creator',group.map(a=>a.id));save()
}
function imageSource(s){
 if(typeof s!=='string')return ''
 if(/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(s))return s
 try{
  const u=new URL(s)
  if(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&/(^|\.)(cdninstagram\.com|fbcdn\.net|twimg\.com|tiktokcdn\.com|tiktokcdn-us\.com)$/i.test(u.hostname))return u.href
 }catch{}
 return ''
}
function photoDialog(id=''){
 const x=idx.map.get(id)
 modal(x?'Photo for @'+x.a.h:'Profile photos',`${x?avatar(x.a):`<label>Platform<select id=picNet>${opts(platforms,platforms[0])}</select></label>`}
 <label>${x?'Choose a picture':'Choose pictures named @handle.jpg'}<input type=file id=picFiles ${x?'':'multiple'} accept="image/jpeg,image/png,image/webp"></label>
 <small>JPEG, PNG or WebP. Up to 100 pictures, 8 MB each. Only small thumbnails are saved.</small>
 <button class=primary onclick="addPhotos('${id}',this)">Save photos</button>
 ${x&&data.photos?.[id]?`<button onclick="remember('Photo');delete data.photos['${id}'];save()">Remove photo</button>`:''}
 <h3>Photos from exports</h3><small>${Object.keys(data.photos||{}).length} saved · ${data.mine.filter(a=>imageSource(a.photo)).length} supported links. Remote photos send a request to the platform when viewed. Links can expire.</small>
 <button onclick="data.showRemote=!data.showRemote;save()">${data.showRemote?'Disable':'Allow'} remote platform photos</button>`)
}
async function thumb(file){
 if(!file||file.size>8388608||!/^image\/(jpeg|png|webp)$/.test(file.type))return ''
 const url=URL.createObjectURL(file)
 try{
  const img=new Image();img.src=url;await img.decode()
  const c=document.createElement('canvas');c.width=c.height=108
  const w=img.naturalWidth,h=img.naturalHeight,s=Math.min(w,h)
  c.getContext('2d').drawImage(img,(w-s)/2,(h-s)/2,s,s,0,0,108,108)
  return c.toDataURL('image/jpeg',.8)
 }catch{return ''}finally{URL.revokeObjectURL(url)}
}
async function addPhotos(id,button){
 const files=[...picFiles.files],p=id?null:picNet.selectedIndex,out={}
 if(!files.length||files.length>100)return fail('Choose 1–100 images.')
 button.disabled=true
 for(const f of files){
  const key=id||p+'-'+f.name.replace(/^@/,'').replace(/\.(jpe?g|png|webp)$/i,'').toLowerCase()
  if(!idx.map.get(key)?.active)continue
  const src=await thumb(f);if(src)out[key]=src
  if(!button.isConnected||!dlg.open)return
 }
 button.disabled=false
 const n=Object.keys(out).length
 if(!n)return fail('No matching pictures. Check the platform, file names and image format.')
 remember('Photos');Object.assign(data.photos??={},out);save();notify(n+' saved · '+(files.length-n)+' skipped')
}
let proposals=[],pickedIdeas=new Set()
function topicIdeas(){
 const dictionary=new Map()
 for(const x of idx.current){
  if(!x.a.confirmedTopics)continue
  for(const token of new Set(words(x.a.h+' '+x.a.name).filter(w=>w.length>=4))){
   const votes=dictionary.get(token)||new Map()
   for(const t of x.tags)votes.set(t,(votes.get(t)||0)+1)
   dictionary.set(token,votes)
  }
 }
 proposals=[];pickedIdeas.clear()
 for(const x of idx.pending){
  if(x.a.dismissedIdeas||x.tags.length&&!x.status.startsWith("Likely")&&!x.conflict)continue
  const a=x.a,pref=rules(data,a.p),text=a.h+' '+a.name
  const tips=new Set([...x.y,...x.n,...classify(text,[...pref.yes,...pref.no])]),repeated=[]
  for(const token of new Set(words(text)))for(const [topic,votes] of dictionary.get(token)||[])if(votes>=2){tips.add(topic);repeated.push(token)}
  if(tips.size)proposals.push({a,tags:[...tips],why:repeated.length?'From your tags · '+repeated.join(', '):'Name and handle'})
 }
 ideaPage(0)
}
function ideaPage(page){
 const start=page*25,n=proposals.length
 modal('Suggested topics',`<p>Confirm only the topics you recognise. These suggestions are based on names, handles and your previous tags.</p>
 ${n?`<div class=spread><button onclick="selectIdeas(${page})">${pickedIdeas.size===n?'Clear all':'Select all'}</button><b id=ideaTotal>${pickedIdeas.size} of ${n} selected</b></div>
 ${n>25?`<div class=spread><button ${page?'':'disabled'} onclick="ideaPage(${page-1})">Previous</button><small>${start+1}–${Math.min(start+25,n)} of ${n}</small><button ${start+25>=n?'disabled':''} onclick="ideaPage(${page+1})">Next</button></div>`:''}
 ${proposals.slice(start,start+25).map(({a,tags,why},j)=>`<label class=line><input type=checkbox ${pickedIdeas.has(j+start)?'checked':''} onchange="pickIdea(${j+start},this)">${avatar(a)}<span class=grow>@${esc(a.h)} · ${platforms[a.p]}<small>${esc(idx.map.get(a.id).status)} · ${esc(why)}</small><b>${esc(tags.join(', '))}</b></span></label>`).join('')}
 <button class=primary onclick="acceptIdeas(true)">Apply selected topics</button><button onclick="acceptIdeas(false)">Dismiss selected</button>`:empty('No strong suggestions','You can edit topics in Clean.')}
 <button onclick="dlg.close()">Close suggestions</button>`)
}
function pickIdea(i,el){
 if(el.checked)pickedIdeas.add(i);else pickedIdeas.delete(i)
 $('ideaTotal').textContent=pickedIdeas.size+' of '+proposals.length+' selected'
 $('ideaTotal').previousElementSibling.textContent=pickedIdeas.size===proposals.length?'Clear all':'Select all'
}
function selectIdeas(page){
 pickedIdeas=pickedIdeas.size===proposals.length?new Set():new Set(proposals.keys())
 ideaPage(page)
}
function acceptIdeas(yes){
 const picked=proposals.filter((_,i)=>pickedIdeas.has(i))
 if(!picked.length)return fail('Select at least one suggestion.')
 remember('Suggestions')
 for(const {a,tags} of picked)if(yes){a.t=[...new Set([...split(a.t||''),...tags])].join(', ');a.confirmedTopics=true}else a.dismissedIdeas=true
 logEvent(yes?'Tagged':'Dismissed suggestions',picked.map(x=>x.a.id));save()
}
