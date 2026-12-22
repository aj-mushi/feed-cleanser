let chosen=new Set(),selecting=false,listRows=[],swiping=false,gesture,searchTimer,clockTimer
function resetFilters(){if(data?.focus?.deadline)pauseFocus();selecting=false;swiping=false;chosen.clear();data.filter={q:'',p:-1,type:'Pending',topic:'',scroll:0}}
const modes=['Pending','Off topic','Likely off topic','Likely match','Review','Unknown','Later','Matched','Protected','Kept','Queued','Mutual','Not mutual','New','Recent','Oldest','Interactions','No recorded interactions','All']
function setFilter(k,v){
 data.filter[k]=v;data.filter.scroll=0;chosen.clear()
 if(k==='q'){clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(page===1){filterList();persist()}},130)}
 else{persist();clean()}
}
function opts(items,value){return items.map((t,i)=>`<option ${t===value?'selected':''}>${esc(t)}</option>`).join('')}
function clean(){
 document.body.classList.toggle("deckMode",swiping)
 clearInterval(clockTimer)
 data.filter??={q:'',p:-1,type:'Pending',topic:'',scroll:0}
 const f=data.filter
 const topics=[...new Set([...data.yes,...data.no,...Object.values(data.rules||{}).flatMap(r=>r?[...r.yes,...r.no]:[]),...idx.current.flatMap(x=>x.tags)])].sort()
 main.innerHTML=intro('Clean',`<div class=line>${undoState?'<button onclick="undo()">Undo</button>':''}<button class=primary onclick="queueDialog()">Queue (${data.queue.length})</button></div>`)+
 `<div class=tabs>${['Quick','Swipe','Focus','Batches'].map((m,i)=>`<button class="${(swiping?data.focus?2:1:0)===i?'active':''}" onclick="cleanMode(${i})">${m}</button>`).join('')}</div>
 ${swiping?'':`<div class="line tools"><input class=grow type=search placeholder="Search accounts" aria-label="Search accounts" value="${esc(f.q)}" oninput="setFilter('q',this.value)"><select aria-label="Platform" onchange="setFilter('p',this.selectedIndex-1)">${opts(['All platforms',...platforms],platforms[f.p]||'All platforms')}</select></div>
 <div class="line tools"><select aria-label="Status" onchange="setFilter('type',this.value)">${opts(modes,f.type)}</select><select aria-label="Topic" onchange="setFilter('topic',this.selectedIndex?this.value:'')">${opts(['All topics',...topics],f.topic)}</select><button onclick="resetFilters();persist();clean()">Reset</button></div>`}
 <div id=surface></div>`
 filterList()
}
function cleanMode(i){
 if(i!==1&&data.focus&&swiping)suspendDeck()
 if(i===3)return batches(data.filter?.p??-1)
 if(i===2){focusOptions();return}
 if(i===1&&data.focus){focusOptions();return}
 swiping=i===1;selecting=false;chosen.clear();clean()
}
function matchesFilter(x,f){
 if(f.p>=0&&f.p!==x.a.p||f.q&&!x.search.includes(f.q.trim().replace(/^@/,'').toLowerCase()))return false
 if(f.topic&&![...x.y,...x.n,...x.tags].includes(f.topic))return false
 switch(f.type){
 case 'Pending':return !x.blocked&&!x.queued
 case 'All':return true
 case 'Protected':return !!data.locks[x.a.id]
 case 'Mutual':return x.mutual
 case 'Not mutual':return !!data.followers&&x.a.p===0&&!x.mutual
 case 'New':return x.fresh
 case 'Recent':return x.a.since>Date.now()-30*86400000
 case 'Oldest':return !!x.a.since
 case 'No recorded interactions':return x.a.p===0&&haveActivity&&!interactionCount(x.a)&&actionable(x)
 case 'Interactions':return !!interactionCount(x.a)
 default:return x.status===f.type
 }
}
function interactionCount(a){return a.p===0?Number(data.interactions?.[a.h.toLowerCase()])||0:0}
const actionable=x=>x&&!x.blocked&&!x.queued
let haveActivity=false
function filterList(){
 const f=data.filter
 haveActivity=!!data.interactions&&Object.keys(data.interactions).length>0
 listRows=idx.current.filter(x=>matchesFilter(x,f))
 if(f.type==='Oldest')listRows.sort((a,b)=>a.a.since-b.a.since)
 if(f.type==='Recent')listRows.sort((a,b)=>b.a.since-a.a.since)
 if(f.type==='Interactions')listRows.sort((a,b)=>interactionCount(b.a)-interactionCount(a.a))
 if(f.type==='Pending')listRows.sort((a,b)=>priority(a)-priority(b))
 dock.innerHTML=''
 if(swiping)return showDeck()
 const context=['Mutual','Not mutual'].includes(f.type)&&!data.followers?'Include your full Instagram followers export.':['Interactions','No recorded interactions'].includes(f.type)?'Include supported Instagram likes or comments files.':f.type==='Recent'||f.type==='Oldest'?'A following JSON with timestamps is required.':'Change the filters or import a list.'
 surface.innerHTML=`<div class="card compact"><div class=spread><b>${fmt(listRows.length)} accounts</b><div class=line>${selecting?'<button class=subtle onclick="selectFiltered()">Select all</button>':''}<button onclick="selecting=!selecting;chosen.clear();filterList()">${selecting?'Cancel':'Select'}</button></div></div>
 ${f.type==='No recorded interactions'?'<small>No likes or comments found in the Instagram data you imported. The account may still be active.</small>':''}
 ${listRows.length?'<div class=virtual id=viewport tabindex=0 aria-label="Filtered accounts"><div id=spacer></div></div>':empty('No accounts here',context)}</div>`
 if(listRows.length){
  const el=$('viewport')
  $('spacer').style.height=listRows.length*78+'px'
  el.scrollTop=f.scroll||0
  el.onscroll=()=>{f.scroll=el.scrollTop;drawWindow();savePosition()}
  drawWindow()
 }
 updateDock()
}
function priority(x){return x.status==='Off topic'?0:x.status==='Later'?3:x.status==='Unknown'?2:1}
let positionTimer
function savePosition(){clearTimeout(positionTimer);positionTimer=setTimeout(()=>persist(),300)}
function drawWindow(){
 const el=$('viewport'),start=Math.max(0,Math.floor(el.scrollTop/78)-4),end=start+Math.ceil(el.clientHeight/78)+9
 $('spacer').innerHTML=`<div style="transform:translateY(${start*78}px)">${listRows.slice(start,end).map(x=>accountRow(x,selecting)).join('')}</div>`
}
function toggle(id,yes){if(yes&&actionable(idx.map.get(id)))chosen.add(id);else chosen.delete(id);updateDock()}
function selectFiltered(){chosen=new Set(listRows.filter(actionable).map(x=>x.a.id));drawWindow();updateDock()}
function updateDock(){
 dock.innerHTML=chosen.size?`<div class=line><b>${chosen.size}</b><button onclick="bulk('Keep')">Keep</button><button onclick="bulk('Protect')">Protect</button><button onclick="tagDialog([...chosen])">Tag</button><button class=primary onclick="bulk('Queue')">Queue</button></div>`:''
}
function bulk(type){
 const ids=[...chosen].filter(id=>actionable(idx.map.get(id)))
 modal(type+' '+ids.length+' accounts?',`<p>${type==='Queue'?'Review each profile on its platform before recording an unfollow.':type==='Protect'?'Exclude these accounts from cleanup until you remove protection.':'Mark these accounts as reviewed.'}</p><small>${ids.slice(0,12).map(id=>'@'+esc(idx.map.get(id).a.h)).join(', ')}${ids.length>12?' …':''}</small><button class=primary onclick="decide([...chosen],'${type}')">Confirm ${type.toLowerCase()}</button>`)
}
function decide(ids,mode){
 const good=ids.filter(id=>actionable(idx.map.get(id)))
 if(!good.length)return fail('These accounts are no longer available for cleanup.')
 remember(mode)
 const drop=new Set(good)
 for(const id of good){
  const a=idx.map.get(id).a
  if(mode==='Queue')data.queue.push(id)
  else if(mode==='Protect')data.locks[id]=true
  else data.history[id]={...a,decision:mode==='Keep'?'Kept':'Later',at:Date.now()}
 }
 if(data.focus){const before=data.focus.ids.length;data.focus.ids=data.focus.ids.filter(id=>!drop.has(id));data.focus.done+=before-data.focus.ids.length}
 if(mode==='Later')data.deferred=good[0]
 logEvent(mode,good);chosen.clear();selecting=false;save()
 if(swiping&&data.focus&&!data.focus.ids.length)endFocus()
}
function profileLink(a){
 if(!validAccount(a)||data.demo&&a.h.endsWith('example'))return '<small>Example profile · practice mode</small>'
 return `<a href="${urls[a.p]}${a.h}" target=_blank rel=noreferrer>${icon(a.p)} Open on ${platforms[a.p]}</a>`
}
function inspect(id){
 const x=idx.map.get(id);if(!x)return
 const {a}=x
 modal(a.name,`<div class="line wrap">${avatar(a)}<b>@${a.h}</b>${badge(x)}</div><p>${esc(x.reason)}</p><small>Evidence · ${esc(x.strength)}${a.since?' · Following since '+formatDate(a.since)+' ('+Math.max(0,Math.floor((Date.now()-a.since)/86400000))+' days)':''}${a.p===0&&data.followers?x.mutual?' · Mutual':' · Not in follower list':''}${interactionCount(a)?' · '+interactionCount(a)+' exported interactions':''}</small>
 ${a.category?'<small>Imported category · '+esc(a.category)+'</small>':''}
 ${byId.has(a.id)?'<small>Directory match by handle. Verify the profile before acting.</small>':''}
 ${profileLink(a)}
 ${actionable(x)&&x.status.startsWith('Likely')?`<button class=primary onclick="confirmGuess('${id}')">Confirm ${esc([...x.y,...x.n].join(', '))}</button>`:''}
 <button onclick="photoDialog('${id}')">Manage photo</button>
 <div class=tagset>${chips(x.tags)}</div><button onclick="tagDialog(['${id}'])">Edit topics or analyze text</button>
 ${actionable(x)?`<div class=pair><button class=good onclick="decide(['${id}'],'Keep')">Keep</button><button class=danger onclick="decide(['${id}'],'Queue')">Queue unfollow</button><button onclick="decide(['${id}'],'Protect')">Protect</button><button onclick="decide(['${id}'],'Later')">Later</button></div>`:''}
 ${data.locks[id]?`<button onclick="unlock('${id}')">Remove manual protection</button>`:x.protectedNow?`<button onclick="pin('${id}')">Keep protected if preferences change</button>`:''}
 ${x.queued?`<button onclick="queueDialog('${id}')">Review queued account</button>`:''}
 ${data.history[id]?`<button onclick="undoDecision('${id}')">Clear local decision</button>`:''}`)
}
function pin(id){remember('Protect');data.locks[id]=true;save()}
function unlock(id){remember('Unlock');delete data.locks[id];save()}
function undoDecision(id){remember('Decision');if(data.history[id]?.decision==='Followed')data.mine=data.mine.filter(a=>a.id!==id);delete data.history[id];save()}
let tagIds
function tagDialog(ids){
 tagIds=ids
 const single=ids.length===1
 modal(single?'Account topics':'Tag '+ids.length+' accounts',`<label>${single?'Topics':'Add topics to every selection'}<textarea id=tagText rows=2 placeholder="AI, Data analytics">${single?esc(idx.map.get(ids[0]).a.t):''}</textarea></label>
 ${single?'<label>Bio or captions<textarea id=bio rows=4 placeholder="Paste text you have permission to analyze"></textarea></label><button onclick="suggestText()">Suggest topics on device</button><small id=analysisResult>English classifier. Only saved tags are retained.</small>':''}
 <button class=primary onclick="saveTags()">Save topics</button>`)
}
function suggestText(){
 const pref=rules(data,idx.map.get(tagIds[0]).a.p),tags=classify(bio.value,[...pref.yes,...pref.no])
 tagText.value=split([tagText.value,...tags].join(',')).join(', ')
 analysisResult.textContent=tags.length?'Suggested '+tags.join(', ')+'. Review before saving.':'Insufficient evidence. Add topics manually.'
}
function saveTags(){
 remember('Tags')
 for(const id of tagIds){const a=idx.map.get(id).a;a.confirmedTopics=true;a.t=split((tagIds.length>1?a.t+',':'')+tagText.value).join(', ')}
 logEvent('Tagged',tagIds);chosen.clear();selecting=false;save()
}
function advanceQueue(id,open){
 const next=data.queue[(data.queue.indexOf(id)+1)%data.queue.length]
 const x=idx.map.get(next)
 if(!x?.queued)return queueDialog()
 queueDialog(next)
 if(open&&!data.demo&&validAccount(x.a))window.open(urls[x.a.p]+x.a.h,'_blank','noopener,noreferrer')
}
function queueDialog(id=data.queue[0]){
 const x=idx.map.get(id)
 if(!x?.queued){modal('Queue empty','<p>Select accounts in Clean or swipe left to queue them. Protected accounts stay out of this list.</p>');return}
 const a=x.a
 modal('Unfollow queue · '+data.queue.length,`<small>${data.queue.indexOf(id)+1} of ${data.queue.length} · ${platforms[a.p]}</small><b>@${a.h}</b><p>${esc(x.reason)}</p>${profileLink(a)}
 ${data.queue.length>1?`<div class=pair><button onclick="advanceQueue('${id}',false)">Skip</button><button onclick="advanceQueue('${id}',true)">${data.demo?'Preview next':'Open next'}</button></div>`:''}<p>${data.demo?'Practice with demo data.':'Unfollow manually on '+platforms[a.p]+', then record the change here.'}</p>
 <button class=primary onclick="finishQueue('${id}',true)">${data.demo?'Simulate unfollow':'I unfollowed this account'}</button>
 <button onclick="finishQueue('${id}',false)">Remove from queue</button><button onclick="remember('Queue');data.queue=[];save()">Clear queue</button>
 <small>Undo affects this app only.</small>`)
}
function finishQueue(id,yes){
 const x=idx.map.get(id)
 if(!x?.queued||safe(x.a))return
 const position=data.queue.indexOf(id);remember('Queue');data.queue=data.queue.filter(k=>k!==id)
 if(yes)data.history[id]={...x.a,decision:'Unfollowed',at:Date.now()}
 logEvent(yes?'Unfollowed':'Dequeued',[id]);save()
 if(data.queue.length)queueDialog(data.queue[position%data.queue.length])
 else {notify('Queue complete');if(yes&&countLog(x.a.p).some(r=>r.link))syncProfiles(true,x.a.p)}
}
function focusOptions(){
 const s=data.focus
 modal('Focus session',`${s?`<p>${s.done} reviewed · ${s.ids.length} left in your saved session. ${s.remaining!=null?Math.ceil(s.remaining/1000)+' seconds remaining.':''}</p><button class=primary onclick="resumeFocus()">Resume session</button><button onclick="endFocus()">Finish session</button>`:`<p>Review eligible accounts from your current filters. Stop anytime and pick up where you left off.</p><div class=pair>${[10,25,50,0].map(n=>`<button onclick="startFocus(${n})">${n?n+' accounts':'5 minutes'}</button>`).join('')}</div>`}`)
}
function startFocus(n){
 const ids=listRows.filter(actionable).slice(0,n||Infinity).map(x=>x.a.id)
 if(!ids.length)return fail('No eligible accounts. Change the filters first.')
 data.focus={ids,total:ids.length,done:0,remaining:n?null:300000,deadline:0}
 resumeFocus()
}
function pauseFocus(){
 const s=data?.focus
 clearInterval(clockTimer)
 if(!s?.deadline)return
 s.remaining=Math.max(0,s.deadline-Date.now());s.deadline=0;persist()
}
function resumeFocus(){
 const s=data.focus
 if(!s)return
 if(s.remaining!=null){
  if(s.remaining<=0)return endFocus()
  s.deadline=Date.now()+s.remaining
 }
 swiping=true;go(1);persist()
}
function suspendDeck(){
 if(!data?.focus||!swiping)return
 pauseFocus();swiping=false
 if(page===1)clean()
}

function endFocus(){
 const n=data.focus?.done||0
 delete data.focus;swiping=false;clearInterval(clockTimer);save()
 modal('Session complete',`<h2>${n} reviewed</h2><p>${data.queue.length} in the unfollow queue. No platform actions were automated.</p><button class=primary onclick="dlg.close()">Done</button>`)
}
function showDeck(){
 const s=data.focus
 const x=s?idx.map.get(s.ids[0]):listRows.find(y=>actionable(y)&&y.status!=='Later')||listRows.filter(actionable).sort((a,b)=>(data.history[a.a.id]?.at||0)-(data.history[b.a.id]?.at||0))[0]
 if(!x){surface.innerHTML=empty('No eligible accounts','Change filters or switch to Quick.');return}
 const a=x.a
 surface.innerHTML=`<div class="card deck" id=swipeCard><small>${s?'Focus · '+s.done+' reviewed · '+s.ids.length+' left':platforms[a.p]+' · '+listRows.filter(actionable).length+' available'} <span id=clock></span></small>${avatar(a)}<h2>${esc(a.name)}</h2><small>@${a.h}</small>${badge(x)}<p>${esc(x.reason)}</p><button class=subtle onclick="inspect('${a.id}')">View details</button></div>
 <div class=pair>${[['Queue','Left · Queue','danger'],['Keep','Right · Keep','good'],['Protect','Up · Protect','blue'],['Later','Down · Later','']].map(([k,t,c])=>`<button class="${c}" onclick="decide(['${a.id}'],'${k}')">${t}</button>`).join('')}</div>`
 const card=$('swipeCard')
 if(card.scrollHeight<=card.clientHeight)card.style.touchAction='none'
 card.onpointerdown=e=>{if(e.target.closest('button')||!e.isPrimary)return;gesture=[e.clientX,e.clientY];card.setPointerCapture(e.pointerId)}
 card.onpointermove=e=>{if(gesture&&card.hasPointerCapture(e.pointerId))card.style.transform=`translate(${(e.clientX-gesture[0])*.35}px,${(e.clientY-gesture[1])*.35}px)`}
 card.onpointercancel=()=>{gesture=null;card.style.transform=''}
 card.onpointerup=e=>{
  if(!gesture||!card.hasPointerCapture(e.pointerId))return
  const dx=e.clientX-gesture[0],dy=e.clientY-gesture[1];card.onpointercancel()
  if(Math.max(Math.abs(dx),Math.abs(dy))>=70)decide([a.id],Math.abs(dx)>Math.abs(dy)?dx<0?'Queue':'Keep':dy<0?'Protect':'Later')
 }
 if(s?.deadline){
  clearInterval(clockTimer)
  const tick=()=>{if(!document.getElementById('clock')||data.focus!==s){clearInterval(clockTimer);return}
   s.remaining=Math.max(0,s.deadline-Date.now());let t=Math.ceil(s.remaining/1000);if(t%10===0)persist()
   if(t<=0){endFocus();return}
   $('clock').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
  }
  clockTimer=setInterval(tick,1000);tick()
 }
}

function confirmGuess(id){
 const x=idx.map.get(id)
 if(!actionable(x)||!x.status.startsWith('Likely'))return
 remember('Suggestions')
 x.a.t=[...new Set([...x.tags,...x.y,...x.n])].join(', ')
 x.a.confirmedTopics=true
 logEvent('Tagged',[id]);save()
}
