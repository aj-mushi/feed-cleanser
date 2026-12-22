// Deploy only behind the Sites gateway, which sets verified visitor identity headers.
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Type':'application/json'}
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers})
export async function api(request,env){
 const user=request.headers.get('oai-authenticated-user-id')
 const path=new URL(request.url).pathname
 if(path==='/api/social/status'&&!user)return json({rows:services.map((_,p)=>({ready:config(env,p).ready})),guest:true})
 if(!user)return json({signed:false},401)
 if(!env.BUCKET)return json({error:'Storage unavailable'},503)
 if(path.startsWith('/api/social/'))return social(request,env,user)
 const key='fc5/'+encodeURIComponent(user)+'/workspace'
 if(request.method==='GET'&&path==='/api/session'){
  const file=await env.BUCKET.head(key)
  return json({signed:true,email:request.headers.get('oai-authenticated-user-email')||'Signed in',etag:file?.etag||'',date:file?.uploaded||null})
 }
 if(path!=='/api/vault')return json({},404)
 if(request.method==='GET'){
  const f=await env.BUCKET.get(key)
  if(!f)return json({},404)
  return new Response(f.body,{headers:{...headers,'X-Revision':f.etag,'Content-Type':'application/octet-stream'}})
 }
 if(request.headers.get('Origin')!==new URL(request.url).origin||request.headers.get('X-Feed-Action')!=='workspace')return json({},403)
 const version=request.headers.get('X-Revision')
 if(!version)return json({},428)
 if(request.method==='DELETE'){
  const old=await env.BUCKET.head(key)
  if(!old||old.etag!==version)return json({},409)
  await env.BUCKET.delete(key)
  return json({deleted:true})
 }
 if(!['PUT','PATCH'].includes(request.method))return json({},405)
 const n=Number(request.headers.get('Content-Length'))
 if(!(n>44&&n<=16000000)||request.headers.get('Content-Type')!=='application/octet-stream')return json({},413)
 let body=request.body
 if(request.method==='PATCH'){
  const old=await env.BUCKET.get(key)
  if(!old||old.etag!==version||version==='new')return json({},409)
  if(old.size+n>16000000)return json({},413)
  const previous=await new Response(old.body).arrayBuffer()
  body=await new Blob([previous,await request.arrayBuffer()]).arrayBuffer()
 }
 const saved=await env.BUCKET.put(key,body,{onlyIf:version==='new'?{etagDoesNotMatch:'*'}:{etagMatches:version}})
 return saved?json({ok:true,etag:saved.etag}):json({},409)
}
export default {async scheduled(event,env,ctx){ctx.waitUntil(backgroundRefresh(env))},async fetch(request,env){
 const path=new URL(request.url).pathname
 if(path.startsWith('/api/')){
  try{return await api(request,env)}catch{return json({error:'Unavailable'},503)}
 }
 const file=assets[path==='/'?'/index.html':path]
 if(!file||!['GET','HEAD'].includes(request.method))return new Response('Not found',{status:404})
 return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(file[1]),s=>s.charCodeAt(0)),{headers:{'Content-Type':file[0],'Cache-Control':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; worker-src 'self'; object-src 'none'; base-uri 'none'"}})
}}

// Read-only social connections. Site sign-in remains the only identity boundary.
const origin='https://feed-cleanser-ajm-482.cherryredwood256.chatgpt.site'
const services=[
 ['instagram','https://www.instagram.com/oauth/authorize','https://api.instagram.com/oauth/access_token','instagram_business_basic','https://graph.instagram.com'],
 ['threads','https://www.threads.com/oauth/authorize','https://graph.threads.net/oauth/access_token','threads_basic,threads_manage_insights','https://graph.threads.net'],
 ['tiktok','https://www.tiktok.com/v2/auth/authorize/','https://open.tiktokapis.com/v2/oauth/token/','user.info.basic,user.info.profile,user.info.stats'],
 ['x','https://x.com/i/oauth2/authorize','https://api.x.com/2/oauth2/token','tweet.read users.read offline.access']
]
function config(env,p){
 const [name,auth,token,scope,graph]=services[p],prefix=name.toUpperCase()
 const id=env[prefix+'_CLIENT_ID'],secret=env[prefix+'_CLIENT_SECRET']
 return {p,id,secret,ready:!!(id&&secret),auth,token,scope,graph,redirect_uri:origin+'/api/social/'+name+'/return'}
}
const bytes=s=>new TextEncoder().encode(s)
const b64=a=>btoa(String.fromCharCode(...new Uint8Array(a))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
const nonce=()=>b64(crypto.getRandomValues(new Uint8Array(32)))
async function vault(secret,path){
 const master=await crypto.subtle.importKey('raw',bytes(secret),'HKDF',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:bytes('feed-social-v1'),info:bytes(path)},master,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 return {
 async seal(obj){
  const iv=crypto.getRandomValues(new Uint8Array(12))
  const msg=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,bytes(JSON.stringify(obj)))
  return new Blob([iv,msg]).arrayBuffer()
 },
 async open(file){
  const a=await file.arrayBuffer()
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(0,12)},key,a.slice(12))))
 }}
}
async function call(url,options={}){
 const r=await fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(10000)})
 if(!r.ok)throw Error(r.status===429?'limit':r.status===401?'auth':'provider')
 const obj=await r.json()
 if(obj.error&&obj.error.code!=='ok')throw Error('provider')
 return obj
}
async function tokens(c,code,verifier,old){
 const {p,id,secret,token,graph,redirect_uri}=c
 let obj
 if(old&&graph){
  obj=await call(graph+'/refresh_access_token?'+new URLSearchParams({grant_type:p?'th_refresh_token':'ig_refresh_token',access_token:old.access}))
 }else{
  const form=old?{grant_type:'refresh_token',refresh_token:old.refresh}:{grant_type:'authorization_code',code,redirect_uri}
  const headers={}
  if(p===3){
   headers.Authorization='Basic '+btoa(encodeURIComponent(id)+':'+encodeURIComponent(secret))
   if(!old)form.code_verifier=verifier
  }else{
   form[p===2?'client_key':'client_id']=id;form.client_secret=secret
  }
  const body=p===0?new FormData():new URLSearchParams()
  for(const [k,v] of Object.entries(form))body.set(k,v)
  obj=await call(token,{method:'POST',headers,body})
  if(graph&&obj.access_token)obj=await call(graph+'/access_token?'+new URLSearchParams({grant_type:p?'th_exchange_token':'ig_exchange_token',client_secret:secret,access_token:obj.access_token}))
 }
 if(!obj.access_token||!(obj.expires_in>0))throw Error('auth')
 return {access:obj.access_token,refresh:obj.refresh_token||old?.refresh,expires:Date.now()+obj.expires_in*1000}
}
async function pull(c,access){
 const get=url=>call(url,{headers:{Authorization:'Bearer '+access}})
 let u,fans,out
 if(c.p===0){
  u=await get(c.graph+'/me?fields=id,username,followers_count,follows_count')
  fans=u.followers_count;out=u.follows_count
 }else if(c.p===1){
  u=await get(c.graph+'/v1.0/me?fields=id,username')
  const insights=await get(c.graph+'/v1.0/me/threads_insights?metric=followers_count')
  const m=insights.data.find(x=>x.name==='followers_count')
  fans=m?.total_value?.value??m?.values?.at(-1)?.value;out=null
 }else if(c.p===2){
  u=(await get('https://open.tiktokapis.com/v2/user/info/?fields=open_id,username,follower_count,following_count')).data.user
  fans=u.follower_count;out=u.following_count
 }else{
  u=(await get('https://api.x.com/2/users/me?user.fields=public_metrics')).data
  fans=u.public_metrics.followers_count;out=u.public_metrics.following_count
 }
 const uid=u.open_id||u.id
 if(!uid||typeof u.username!=='string'||!/^[a-z0-9_][a-z0-9_.]{0,29}$/i.test(u.username)||![fans,...(c.p===1?[]:[out])].every(n=>Number.isSafeInteger(n)&&n>=0))throw Error('metrics')
 return {uid,h:u.username,fans,out,at:Date.now()}
}
const visibleStats=({h,fans,out,at,link,daily=[],background=false})=>({h,fans,out,at,link,daily,background})
function addDaily(a,stats){
 const daily=[...(a.daily||[])]
 const day=Math.floor(stats.at/86400000)
 const entry={fans:stats.fans,out:stats.out,at:stats.at}
 if(daily.length&&Math.floor(daily.at(-1).at/86400000)===day)daily.pop()
 daily.push(entry)
 return {...a,...stats,daily:daily.slice(-90)}
}
async function social(req,env,user){
 const url=new URL(req.url),db=env.BUCKET
 const [, , ,name,op]=url.pathname.split('/'),p=services.findIndex(s=>s[0]===name)
 const root='social/v1/'+encodeURIComponent(user)+'/'
 if(name==='status'&&req.method==='GET'){
  const rows=await Promise.all(services.map(async([n],i)=>{
   const c=config(env,i),file=await db.get(root+n)
   if(!file)return {ready:c.ready}
   try{return {ready:c.ready,...visibleStats(await (await vault(c.secret,root+n)).open(file))}}
   catch{return {ready:c.ready,reset:true}}
  }))
  return json({rows,scheduled:env.SOCIAL_CRON_ENABLED==='1'})
 }
 if(p<0||url.origin!==origin)return json({},404)
 const c=config(env,p),path=root+name,pending=path+'-pending'
 const back=msg=>new Response(null,{status:303,headers:{...headers,'Referrer-Policy':'no-referrer',Location:'/?connections='+msg}})
 const callback=op==='return'&&req.method==='GET'
 if(!callback&&(req.method!=='POST'||req.headers.get('Origin')!==origin||req.headers.get('X-Feed-Action')!=='social'))return json({},403)
 if(op==='remove'){await db.delete([path,pending]);return json({ok:true})}
 if(!c.ready)return json({error:'setup'},503)
 const box=await vault(c.secret,path)
 if(op==='start'){
  const state=nonce(),verifier=nonce()
  const params=new URLSearchParams({response_type:'code',redirect_uri:c.redirect_uri,scope:c.scope,state,[p===2?'client_key':'client_id']:c.id})
  if(p===3){params.set('code_challenge_method','S256');params.set('code_challenge',b64(await crypto.subtle.digest('SHA-256',bytes(verifier))))}
  await db.put(pending,await box.seal({state,verifier,until:Date.now()+600000}))
  return json({url:c.auth+'?'+params})
 }
 if(callback){
  try{
   const file=await db.get(pending)
   if(!file)return back('expired')
   const a=await box.open(file)
   if(!a.state||a.state!==url.searchParams.get('state')||Date.now()>a.until)return back('expired')
   const claim=await db.put(pending,await box.seal({used:true}),{onlyIf:{etagMatches:file.etag}})
   if(!claim)return back('expired')
   const code=url.searchParams.get('code')
   if(!code)return back('cancelled')
   const old=await db.get(path),t=await tokens(c,code,a.verifier),stats=await pull(c,t.access)
   if(old&&(await box.open(old)).uid!==stats.uid)return back('different')
   const link=old?(await box.open(old)).link:crypto.randomUUID()
   if((await db.head(pending))?.etag!==claim.etag)return back('expired')
   if(!await db.put(path,await box.seal(addDaily({...old&&await box.open(old),...t,link},stats)),{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}}))return back('expired')
   return back('linked')
  }catch{return back('failed')}
 }
 if(!['refresh','enable','disable'].includes(op))return json({},404)
 const f=await db.get(path)
 if(!f)return json({},404)
 let a=await box.open(f)
 if(req.headers.get('X-Connection')!==a.link)return json({},409)
 if(op!=='refresh'){
  if(op==='enable'&&env.SOCIAL_CRON_ENABLED!=='1')return json({},409)
  a.background=op==='enable'
  if(!await db.put(path,await box.seal(a),{onlyIf:{etagMatches:f.etag}}))return json({},409)
  return json(visibleStats(a))
 }
 return refreshRecord(db,path,box,f,a,c)
}
async function refreshRecord(db,path,box,f,a,c){
 if(Date.now()-a.at<60000)return json(visibleStats(a))
 const write=async(row,etag)=>db.put(path,await box.seal(row),{onlyIf:{etagMatches:etag}})
 let version=f.etag
 try{
  if(a.expires<Date.now()+(c.graph?604800000:300000)){
   if(!c.graph&&!a.refresh)return json({error:'auth'},401)
   a={...a,...await tokens(c,null,null,a)}
   const saved=await write(a,version)
   if(!saved)return json({},409)
   version=saved.etag
  }
  const stats=await pull(c,a.access)
  if(stats.uid!==a.uid)throw Error('auth')
  a=addDaily(a,stats)
  if(!await write(a,version))return json({},409)
  return json(visibleStats(a))
 }catch(e){return json({error:['limit','auth'].includes(e.message)?e.message:'provider'},502)}
}

// Trigger only via a trusted scheduler. No public batch route and no user lists.
export async function backgroundRefresh(env){
 if(env.SOCIAL_CRON_ENABLED!=='1')return
 const db=env.BUCKET
 let cursor,updated=0,failed=0
 do{
  const page=await db.list({prefix:'social/v1/',cursor,limit:100})
  for(const {key} of page.objects){
   const p=services.findIndex(([n])=>key.endsWith('/'+n))
   if(p<0)continue
   const c=config(env,p)
   if(!c.ready)continue
   try{
    const f=await db.get(key)
    if(!f)continue
    const box=await vault(c.secret,key),a=await box.open(f)
    if(!a.background||Date.now()-a.at<3600000)continue
    const r=await refreshRecord(db,key,box,f,a,c)
    if(r.ok)updated++;else failed++
   }catch{failed++}
  }
  cursor=page.truncated?page.cursor:undefined
 }while(cursor)
 return {updated,failed}
}
