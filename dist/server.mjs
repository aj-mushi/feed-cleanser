// Deploy only behind the Sites gateway, which sets verified visitor identity headers.
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Type':'application/json'}
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers})
export async function api(request,env){
 const user=request.headers.get('oai-authenticated-user-id')
 const path=new URL(request.url).pathname
 if(!user)return json({signed:false},401)
 if(!env.BUCKET)return json({error:'Storage unavailable'},503)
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
export default {async fetch(request,env){
 const path=new URL(request.url).pathname
 if(path.startsWith('/api/')){
  try{return await api(request,env)}catch{return json({error:'Unavailable'},503)}
 }
 const file=assets[path==='/'?'/index.html':path]
 if(!file||!['GET','HEAD'].includes(request.method))return new Response('Not found',{status:404})
 return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(file[1]),s=>s.charCodeAt(0)),{headers:{'Content-Type':file[0],'Cache-Control':'no-cache','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; connect-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; worker-src 'self'; object-src 'none'; base-uri 'none'"}})
}}
