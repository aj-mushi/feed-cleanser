let data,db,profiles=[],active,idx,undoState,writing=Promise.resolve()
const fresh=(label='My profile',demo=false)=>({...structuredClone(defaults),demo,label,mine:demo?structuredClone([...samples,...seed.filter(a=>!samples.some(b=>b.id===a.id)).slice(0,12),account(0,'pop.example','Pop Weekly','Gossip'),account(0,'studio.example','Studio Notes','Photography')]):[],locks:{},history:{},queue:[],audits:{},events:[],targets:{},theme:'auto'})
function prepare(d,legacy=false){
 const p={...fresh(),...d}
 if(p.focus?.deadline){p.focus.remaining=p.focus.remaining??Math.min(300000,Math.max(0,p.focus.deadline-Date.now()));p.focus.deadline=0}
 if(d.demo&&!d.mine.length)p.mine=fresh('Demo',true).mine
 p.label=d.label||(p.demo?'Demo':'My profile')
 if(legacy)for(const [id,h] of Object.entries(p.history))if(h.decision==='Followed'&&!p.mine.some(a=>a.id===id))p.mine.push({...h})
 return p
}
let reviewer=false
async function boot(){
 reviewer=new URLSearchParams(location.search).get('review')==='1'
 if(reviewer){
  active='preview';data=fresh('Reviewer',true);profiles=[{id:active,label:'Reviewer'}]
  rebuild();recordPoint('Preview');paint();return
 }
 let old
 try{old=JSON.parse(localStorage.getItem('fc1')||'null')}catch{}
 try{
  db=await new Promise((resolve,reject)=>{
   const r=indexedDB.open('feed-cleanser',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('profiles')
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
  })
 }catch{db=null}
 try{
  const index=await readStore('index')
  if(index){profiles=index.profiles;active=index.active;data=prepare(await readStore(active))}
  else{
   active=crypto.randomUUID();data=old?prepare(old,true):fresh('Demo',true)
   profiles=[{id:active,label:data.label}];await persist()
  }
  rebuild();if(!data.points)recordPoint('Starting point');persist();paint()
  if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>notify('Online mode · offline storage unavailable'))
 }catch(e){main.textContent='Could not open local profiles. Try reopening the app in the same browser. '+e.message}
}
function readStore(k){
 if(!db)return JSON.parse(localStorage.getItem('fc4:'+k)||'null')
 return new Promise((resolve,reject)=>{let r=db.transaction('profiles').objectStore('profiles').get(k);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
}
function persist(remove=null){
 if(reviewer)return Promise.resolve()
 const id=active,p=data,index={profiles,active}
 writing=writing.then(()=>new Promise((resolve,reject)=>{
  if(!db){
   localStorage.setItem('fc4:'+id,JSON.stringify(p));localStorage.setItem('fc4:index',JSON.stringify(index))
   if(remove)localStorage.removeItem('fc4:'+remove)
   return resolve()
  }
  const tx=db.transaction('profiles','readwrite'),store=tx.objectStore('profiles')
  store.put(p,id);store.put(index,'index');if(remove)store.delete(remove)
  tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error)
 })).catch(()=>notify('Storage full or blocked. Export a backup before closing.',8000))
 return writing
}
function rebuild(){
 idx=makeIndex(data)
 data.queue=[...new Set(data.queue)].filter(id=>idx.map.get(id)?.queued)
 if(data.focus)data.focus.ids=data.focus.ids.filter(id=>{const x=idx.map.get(id);return x&&!x.blocked&&!x.queued})
 if(data.focus&&!data.focus.ids.length&&!swiping)delete data.focus
 if(!data.demo&&!data.instagram&&igAccounts().length)data.instagram={start:igAccounts().length}
 const month=dayKey().slice(0,7)
 if(!data.audits[month])data.audits[month]=snapshotData()
}
function snapshotData(){return {classified:idx.classified,score:idx.score,total:idx.total,kept:idx.counts.yes,less:idx.counts.no,other:idx.counts.neutral+idx.counts.unknown,locked:idx.counts.manual,yes:data.yes,no:data.no,coverage:idx.coverage,date:dayKey()}}
function save(){rebuild();recordPoint(changeLabel||'Update');changeLabel='';persist();changed();dlg.close();paint()}
let changeLabel=""
function remember(label){changeLabel=label;undoState={label,d:structuredClone(data)}}
function undo(){
 if(!undoState)return
 const prior=undoState.d
 if(!['Import','Setup','Profile counts'].includes(undoState.label))prior.label=data.label
 prior.theme=data.theme
 changeLabel='Undo';data=prior;profiles.find(x=>x.id===active).label=data.label;undoState=null;chosen.clear();save();notify('Restored the previous local state')
}
function logEvent(label,ids=[]){
 data.events.unshift({label,ids,ts:Date.now()})
 if(data.events.length>2000)data.events.length=2000
}
function profileDialog(){
 if(reviewer)return modal('Reviewer mode','<p>Try the sample accounts here. Open your regular workspace for imports, backups and account settings.</p><a class=primary href="/">Open app</a>')
 modal('Workspaces',`<p>Separate personal and creative work. Each workspace includes all four platforms and its own preferences.</p>${profiles.map((x,i)=>`<button class="${x.id===active?'good':''}" onclick="switchTo(${i})">${esc(x.label)}${x.id===active?' · Current':''}</button>`).join('')}<label>Workspace name<input id=profileName maxlength=48 placeholder="Personal or work"></label><div class=pair><button onclick="renameProfile()">Rename current</button><button class=primary onclick="newProfile()">New workspace</button></div>`)
}
function renameProfile(){
 let t=profileName.value.trim();if(!t)return fail('Type a name first.')
 data.label=t;profiles.find(x=>x.id===active).label=t;save()
}
async function switchTo(i){
 await writing
 const id=profiles[i].id,p=await readStore(id)
 if(!p)return fail('Profile unavailable.')
 active=id;data=prepare(p);resetView()
}
function newProfile(p){
 const label=p?p.label+' · Restored':profileName.value.trim()
 if(!label)return fail('Enter a name.')
 data=p||fresh(label);data.label=label;active=crypto.randomUUID();profiles.push({label,id:active});resetView()
}
function resetView(){endSync();changeLabel="";discovery={filter:"Top matches",p:-1,q:""};undoState=null;chosen.clear();page=0;selecting=swiping=false;save()}
function erase(){
 if(reviewer)return modal('Reviewer mode','<p>Try the sample accounts here. Open your regular workspace for imports, backups and account settings.</p><a class=primary href="/">Open app</a>')
 modal('Delete this profile?',`<p>Remove ${esc(data.label)} and its local lists, history and snapshots. Other profiles are unaffected. This cannot be undone.</p><button class=danger onclick="eraseNow()">Delete local profile</button>`)
}
async function eraseNow(){
 await writing
 const id=active;profiles=profiles.filter(p=>p.id!==id)
 if(profiles.length){active=profiles[0].id;data=prepare(await readStore(active))}
 else{active=crypto.randomUUID();data=fresh('Demo',true);profiles.push({id:active,label:data.label})}
 localStorage.removeItem('fc1');await persist(id);resetView()
}
function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.download=name;a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
function backupDialog(){
 if(reviewer)return modal('Reviewer mode','<p>Try the sample accounts here. Open your regular workspace for imports, backups and account settings.</p><a class=primary href="/">Open app</a>')
 modal('Encrypted backup',`<p>Save this profile as a password-protected file. Restore creates a separate profile. A lost passphrase cannot be recovered.</p><label>Passphrase<input type=password autocomplete=new-password id=phrase placeholder="At least 12 characters"></label><button class=primary onclick="backup(false)">Download backup</button><label>Restore a .feed file<input type=file id=restoreFile accept=".feed"></label><button onclick="backup(true)">Restore as new profile</button>`)
}
async function backup(restore,cloud=null){
 const field=phrase,pw=field.value,f=cloud||restoreFile.files[0],id=active
 if(pw.length<12)return fail('Use at least 12 characters.')
 if(restore&&(!f||f.size>64000000))return fail('Choose a backup under 64 MB.')
 try{
  const enc=new TextEncoder(),bytes=restore?new Uint8Array(await f.arrayBuffer()):null
  const salt=restore?bytes.slice(0,16):crypto.getRandomValues(new Uint8Array(16)),iv=restore?bytes.slice(16,28):crypto.getRandomValues(new Uint8Array(12))
  const raw=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey'])
  const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
  if(id!==active||!dlg.open||!field.isConnected)return
  if(!restore){
   const out=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(JSON.stringify({version:6,data})))
   const blob=new Blob([salt,iv,out],{type:'application/octet-stream'})
   if(cloud)return blob
   if(blob.size>64000000)return fail('Reduce stored photos before backing up.')
   download(blob,'Feed-Cleanser-'+dayKey()+'.feed');dlg.close()
  }else{
   const json=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv},key,bytes.slice(28))))
   if(![4,5,6].includes(json.version))throw Error()
   const p=validateWorkspace(json.data)
   if(!field.isConnected||!dlg.open)return
   makeIndex(p);newProfile(p);notify('Backup restored in a separate profile')
  }
 }catch{fail('Could not process the backup. Check the file and passphrase.')}
}

function validateWorkspace(input){
   if(![...input.mine,...Object.values(input.history)].every(a=>validAccount(a)&&a.id===a.p+'-'+a.h.toLowerCase()))throw Error()
   const p=prepare(input)
   const numeric=v=>v==null||Number.isFinite(v)
   if(![p.instagram?.start,p.instagram?.end,p.instagram?.fans,p.instagram?.now,p.focus?.done,p.focus?.deadline,p.focus?.remaining,...Object.values(p.audits).flatMap(a=>[a.score,a.total])].every(numeric)
      ||!p.events.every(e=>Array.isArray(e.ids))||![p.requests,p.followers,p.lastDiff?.added,p.lastDiff?.confirmed,p.lastDiff?.removed,p.focus?.ids].every(v=>v==null||Array.isArray(v))
      ||!p.mine.every(a=>typeof a.h==='string'&&typeof a.name==='string')||typeof p.label!=='string')throw Error()
   for(const s of Object.values(p.spaces||{}).flat()){
    for(const r of s.readings||[])if(![r.fans,r.out,r.at].every(numeric))throw Error()
    if(![...s.mine,...Object.values(s.history)].every(a=>validAccount(a)&&typeof a.name==='string'&&a.id===a.p+'-'+a.h.toLowerCase())||!Array.isArray(s.queue)||typeof s.handle!=='string'||![s.instagram?.start,s.instagram?.end,s.instagram?.fans,s.instagram?.now].every(numeric))throw Error()
   }

 for(const r of Object.values(p.readings||{}).flat())if(![r.fans,r.out,r.at].every(numeric))throw Error()
 if(p.points&&!p.points.every(x=>[x.at,x.health,x.n,x.review,x.protected,x.off].every(numeric)))throw Error()
 makeIndex(p);return p
}
