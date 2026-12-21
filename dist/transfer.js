// Sync is explicitly enabled for this open tab. One encrypted base plus bounded changes.
const encodeJSON=o=>new TextEncoder().encode(JSON.stringify(o))
function changes(before,after){
 const delta={}
 for(const k of new Set([...Object.keys(before),...Object.keys(after)])){
  if(['__proto__','prototype','constructor'].includes(k))continue
  if(!(k in after))delta[k]=[0]
  else if(JSON.stringify(before[k])!==JSON.stringify(after[k])){
   if(['mine','history','locks','photos'].includes(k)&&before[k]&&after[k]){
    const prev=before[k],next=after[k]
    const edits=Object.keys(next).filter(i=>JSON.stringify(prev[i])!==JSON.stringify(next[i])).map(i=>[i,next[i]])
    delta[k]=[2,edits,Array.isArray(next)?next.length:Object.keys(prev).filter(i=>!(i in next))]
   }else delta[k]=[1,after[k]]
  }
 }
 return delta
}
function applyChanges(obj,delta){
 for(const [key,[op,value,removed]] of Object.entries(delta)){
  if(!op)delete obj[key]
  else if(op===1)Object.defineProperty(obj,key,{value,enumerable:true,writable:true,configurable:true})
  else{
   if(!['mine','history','locks','photos'].includes(key))throw Error()
   const target=obj[key]
   if(Array.isArray(target))target.length=removed
   else for(const k of removed)delete target[k]
   for(const [k,v] of value)Object.defineProperty(target,k,{value:v,enumerable:true,writable:true,configurable:true})
  }
 }
 return obj
}
async function sessionKey(pass,salt){
 const raw=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey'])
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},raw,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
async function block(key,n,value){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encodeJSON(n)},key,encodeJSON(value))
 const header=new Uint8Array(4);new DataView(header.buffer).setUint32(0,12+bytes.byteLength)
 return new Blob([header,iv,bytes],{type:'application/octet-stream'})
}
async function baseBlock(key,salt,value){
 return new Blob(['FC6!',salt,await block(key,0,value)],{type:'application/octet-stream'})
}
async function unpack(file,pw,existing){
 const buf=new Uint8Array(await file.arrayBuffer()),salt=buf.slice(4,20),view=new DataView(buf.buffer)
 if(new TextDecoder().decode(buf.slice(0,4))!=='FC6!')return null
 const key=existing||await sessionKey(pw,salt)
 let n=0,out
 for(let i=20;i<buf.length;){
  const len=view.getUint32(i);i+=4
  if(len<28||len+i>buf.length||n>25)throw Error()
  const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(i,i+12),additionalData:encodeJSON(n)},key,buf.slice(i+12,i+len))
  const json=JSON.parse(new TextDecoder().decode(raw))
  out=n?applyChanges(out,json):json;n++;i+=len
 }
 validateWorkspace(out)
 return {key,salt,n,base:out,size:file.size}
}
let liveSync=null,syncDelay
function endSync(message=''){
 liveSync=null;clearTimeout(syncDelay)
 if(message)notify(message,7500)
 if($('syncNote'))$('syncNote').textContent='Sync off'
}
function announce(s,message){
 s.status=message
 if($('syncNote'))$('syncNote').textContent=message
}
function changed(){
 const s=liveSync
 if(!s)return
 if(s.id!==active||data.demo){endSync('Sync stopped after workspace change.');return}
 s.dirty=true;announce(s,'Changes pending');clearTimeout(syncDelay)
 syncDelay=setTimeout(()=>cycle(s),1800)
}
async function cycle(s){
 if(!s||s!==liveSync||s.busy||s.id!==active||!navigator.onLine)return
 s.busy=true
 try{
  if(s.dirty){
   const current=JSON.parse(JSON.stringify(data)),delta=changes(s.base,current)
   s.dirty=false
   if(!Object.keys(delta).length){announce(s,'Up to date');return}
   let bytes=await block(s.key,s.n,delta)
   const full=s.n>=20||bytes.size+s.size>15500000||bytes.size>1000000
   if(full)bytes=await baseBlock(s.key,s.salt,current)
   if(bytes.size>16000000)return endSync('Cloud limit reached. Export an encrypted backup.')
   if(s!==liveSync)return
   const res=await fetch('/api/vault',{method:full?'PUT':'PATCH',headers:{'X-Revision':s.rev,'X-Feed-Action':'workspace'},body:bytes})
   if(res.status===409)return endSync('Sync paused. Another device changed the cloud copy. Download it separately to compare.')
   if(!res.ok)throw Error()
   const reply=await res.json()
   if(!reply.etag)throw Error()
   s.rev=reply.etag;s.n=full?1:s.n+1;s.size=full?bytes.size:s.size+bytes.size;s.base=current
   announce(s,s.dirty?'Changes pending':'Up to date')
  }else if(!dlg.open&&!chosen.size&&!document.hidden&&!data.focus&&page===0){
   const res=await fetch('/api/session',{cache:'no-store'})
   if(!res.ok)throw Error()
   const meta=await res.json()
   if(meta.etag===s.rev)return
   if(!meta.etag)return endSync('Cloud copy unavailable. Local work is safe.')
   const r=await fetch('/api/vault',{cache:'no-store'})
   if(!r.ok)throw Error()
   const f=await r.blob()
   const buf=new Uint8Array(await f.arrayBuffer())
   if(!s.salt.every((x,i)=>x===buf[i+4]))return endSync('Cloud workspace replaced. Download it as a new copy.')
   const remote=await unpack(f,null,s.key)
   if(!remote||s!==liveSync||s.id!==active||s.dirty||dlg.open||page!==0||data.focus)return
   const priorFilter=data.filter
   data=prepare(structuredClone(remote.base));data.filter=priorFilter;undoState=null
   profiles.find(p=>p.id===active).label=data.label
   Object.assign(s,remote,{rev:r.headers.get('X-Revision')||meta.etag})
   rebuild();persist();paint();notify('Updated from your other device')
  }
 }catch{if(s===liveSync)endSync('Sync paused. Check your connection and reopen Sync. Your local copy is unchanged.')}
 finally{s.busy=false}
}
if(typeof window!=='undefined'){
 setInterval(()=>cycle(liveSync),25000)
 window.addEventListener('online',()=>cycle(liveSync))
}
async function transfer(method,button){
 const pw=phrase.value,auto=!!$('automatic')?.checked,rev=vaultRev,id=active
 if(pw.length<12)return fail('Use at least 12 characters.')
 if(method==='PUT'&&rev!=='new'&&!confirm('Replace the encrypted workspace in the cloud? Keep a backup of your previous one first.'))return
 const valid=()=>dlg.open&&button.isConnected&&id===active
 for(const b of body.querySelectorAll('button'))b.disabled=true
 try{
  let state,etag
  if(method==='PUT'){
   const salt=crypto.getRandomValues(new Uint8Array(16)),key=await sessionKey(pw,salt),base=JSON.parse(JSON.stringify(data)),file=await baseBlock(key,salt,base)
   if(file.size>16000000)return fail('Workspace exceeds 16 MB. Use a local backup.')
   if(!valid())return
   const r=await fetch('/api/vault',{method,body:file,headers:{'X-Feed-Action':'workspace','X-Revision':rev}})
   if(r.status===409)return fail('Cloud data changed. Reopen Sync and download it first.')
   if(!r.ok)throw Error()
   etag=(await r.json()).etag;state={key,salt,base,n:1,size:file.size}
  }else{
   const r=await fetch('/api/vault',{cache:'no-store'})
   if(!r.ok)throw Error()
   const f=await r.blob()
   etag=r.headers.get('X-Revision')||rev
   state=await unpack(f,pw)
   if(!valid())return
   if(!state){await backup(true,f);return}
   newProfile(prepare(structuredClone(state.base)))
  }
  if(method==='PUT'&&!valid())return
  dlg.close()
  if(auto&&etag){liveSync={...state,id:active,rev:etag,status:'Up to date'};notify('Automatic sync on for this session')}
  else notify(method==='PUT'?'Encrypted copy saved':'Downloaded to a separate workspace')
 }catch{if(valid())fail('Check your connection and passphrase. Local changes remain on this device.')}
 finally{if(valid())for(const b of body.querySelectorAll('button'))b.disabled=false}
}
