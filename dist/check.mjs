import assert from 'node:assert/strict'
import fs from 'node:fs'
import {api,backgroundRefresh} from './server.mjs'
import {fileURLToPath} from 'node:url'
const base=fs.existsSync('web/index.html')?'web/':fileURLToPath(new URL('.',import.meta.url))
const read=f=>fs.readFileSync(base+f+'.js','utf8')
const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor
await new AsyncFunction('assert',['model','topics','storage','center','explore','imports','clean','studio','counts','transfer'].map(read).join('\n')+`
const validAccount=a=>Number.isInteger(a.p)&&!!a.h,dlg={open:true},phrase={value:crypto.randomUUID(),isConnected:true}
const fail=m=>{throw Error(m)}
notify=()=>{};save=()=>{rebuild()};manageNet=()=>{}
data=fresh('Check')
data.mine=[account(0,'openai','OpenAI','AI'),account(3,'openai','OpenAI','AI'),account(0,'test','Test','Drama')]
data.rules={0:{yes:['AI'],no:['Drama'],targets:{}}}
data.yes=['Travel'];data.queue=['0-openai','3-openai'];data.owners={0:'one'}
rebuild()
assert.deepEqual(data.queue,['3-openai'])
assert.equal(idx.map.get('0-openai').protectedNow,true)
assert.equal(idx.map.get('3-openai').protectedNow,false)
assert.equal(weights(0)[0].actual,100)
const myHandle={value:'two'}
rotate(0,-1);assert.equal(data.mine.length,1)
rotate(0,0);assert.equal(data.mine.length,3);assert.equal(owner(0),'one')
assert.equal(imageSource('https://fake.invalid/foo'),'')
assert.ok(imageSource('https://pbs.twimg.com/profile_images/example.jpg'))
assert.deepEqual(parseProfile('1,200 followers 340 following'),{fans:1200,out:340})
assert.deepEqual(parseProfile('301 Following 12.3K Followers'),{out:301})
assert.equal(profileHandle('https://www.instagram.com/sample/?abc=1',0),'sample')
assert.equal(profileHandle('https://example.com/sample',0),'')
assert.equal(buildGroups(idx).flatMap(g=>g[1]).some(x=>x.protectedNow),false)
assert.equal(measure(data,idx).n,3)
const initial=JSON.parse(JSON.stringify(data))
const salt=crypto.getRandomValues(new Uint8Array(16)),key=await sessionKey(phrase.value,salt)
const baseFile=await baseBlock(key,salt,initial)
const current=structuredClone(initial)
current.mine.pop();current.locks['3-openai']=true;current.history={'0-test':current.mine[0]}
const patch=await block(key,1,changes(initial,current))
const full=new Blob([baseFile,patch])
assert.deepEqual((await unpack(full,phrase.value)).base,current)
await assert.rejects(unpack(full,'incorrect'))
const blob=await backup(false,true)
let restored
newProfile=d=>{restored=d}
await backup(true,blob)
assert.equal(restored.mine.length,3)
assert.equal(restored.spaces[0][0].handle,'two')
phrase.value=crypto.randomUUID()
await assert.rejects(backup(true,blob))
`)(assert)
let result
await new AsyncFunction('postMessage','let onmessage;'+read('reader')+`
await onmessage({data:{p:0,text:'',files:[new File([JSON.stringify({relationships_following:[{title:'sample',profile_pic_url:'https://example.com'}]})],'following.json')]}})
`)(v=>result=v)
assert.equal(result.records[0].photo,'https://example.com')
const store=new Map()
const env={BUCKET:{head:k=>store.get(k),get:k=>store.get(k),delete:k=>store.delete(k),put:async(k,b,{onlyIf:o})=>{
 if(o.etagDoesNotMatch&&store.has(k)||o.etagMatches&&store.get(k)?.etag!==o.etagMatches)return null
 const obj={body:await new Response(b).arrayBuffer(),etag:'v1',uploaded:new Date()};store.set(k,obj);return obj
}}}
const request=(user,method='GET',rev='new')=>api(new Request('https://example.com/api/vault',{method,headers:{...(user?{'oai-authenticated-user-id':user}:{}),'Origin':'https://example.com','X-Feed-Action':'workspace','X-Revision':rev,'Content-Type':'application/octet-stream','Content-Length':'55'},body:['PUT','PATCH'].includes(method)?new Uint8Array(55):undefined}),env)
assert.equal((await request('')).status,401)
assert.equal((await request('a','PUT')).status,200)
assert.equal((await request('a','PUT')).status,409)
assert.equal((await request('b')).status,404)
assert.equal((await request('a')).status,200)
assert.equal((await request('a','PATCH','wrong')).status,409)
assert.equal((await request('a','PATCH','v1')).status,200)
assert.equal((await (await request('a')).arrayBuffer()).byteLength,110)
assert.equal((await request('a','DELETE','v1')).status,200)
assert.equal((await request('a')).status,404)
console.log('Account isolation, preferences, photo parsing, encrypted round trip and mock vault checks passed')

await new AsyncFunction('assert',read('counts')+`
assert.deepEqual(scanNumbers('10 posts 1,245 followers 311 following'),{fans:1245,out:311})
assert.deepEqual(scanNumbers('10 1,245 311 posts followers following'),{fans:1245,out:311})
assert.deepEqual(scanNumbers('311 1245 Following Followers'),{fans:1245,out:311})
assert.deepEqual(scanNumbers('1.2K followers 311 following'),{})
`)(assert)
const origin='https://feed-cleanser-ajm-482.cherryredwood256.chatgpt.site'
const mock=new Map(),e={BUCKET:{
 list:async()=>({objects:[...mock.keys()].map(key=>({key}))}),head:k=>mock.get(k),get:k=>mock.get(k),delete:keys=>keys.forEach(k=>mock.delete(k)),
 put(k,b,{onlyIf:o}={}){
 if(o?.etagDoesNotMatch&&mock.has(k)||o?.etagMatches&&mock.get(k)?.etag!==o.etagMatches)return null
 const f={arrayBuffer:()=>b,etag:crypto.randomUUID()};mock.set(k,f);return f
 }}}
const req=(path,user='test',link='',from=origin)=>api(new Request(origin+'/api/social/'+path,{method:path==='status'||path.includes('return?')?'GET':'POST',headers:{Origin:from,'X-Connection':link,'X-Feed-Action':'social',...(user?{'oai-authenticated-user-id':user}:{})}}),e)
assert.equal((await req('status','')).status,200)
assert.equal((await req('instagram/start','')).status,401)
assert.equal((await req('instagram/start')).status,503)
assert.equal((await req('instagram/start','test','','https://other.example')).status,403)
const oldFetch=globalThis.fetch,oldNow=Date.now
let clock=oldNow(),up=false,failed=false,refreshes=0
Date.now=()=>clock
globalThis.fetch=async(url,opts)=>{
 if(failed)return new Response('',{status:429})
 if(url.includes('token')){
 if(opts.body?.get('grant_type')==='refresh_token'||url.includes('refresh_access_token'))refreshes++
 return Response.json({access_token:'dummy-access',refresh_token:'dummy-refresh',expires_in:7200})
 }
 assert.equal(opts.headers.Authorization,'Bearer dummy-access')
 const u={id:'123',username:'example',followers_count:up?105:100,follows_count:25}
 if(url.includes('threads_insights'))return Response.json({data:[{name:'followers_count',total_value:{value:u.followers_count}}]})
 if(url.includes('tiktok'))return Response.json({data:{user:{open_id:u.id,username:u.username,follower_count:u.followers_count,following_count:25}}})
 if(url.includes('api.x.com'))return Response.json({data:{...u,public_metrics:{...u,following_count:25}}})
 return Response.json(u)
}
for(const [i,n] of ['instagram','threads','tiktok','x'].entries()){
 up=false
 e[n.toUpperCase()+'_CLIENT_ID']='sample';e[n.toUpperCase()+'_CLIENT_SECRET']=crypto.randomUUID()
 const auth=new URL((await (await req(n+'/start')).json()).url)
 if(i===3)assert.equal(auth.searchParams.get('code_challenge_method'),'S256')
 const back=n+'/return?code=test&state='+auth.searchParams.get('state')
 assert.equal((await req(back,'other')).headers.get('Location'),'/?connections=expired')
 assert.equal((await req(back)).headers.get('Location'),'/?connections=linked')
 assert.equal((await req(back)).headers.get('Location'),'/?connections=expired')
 const readRow=async(user)=>(await (await req('status',user)).json()).rows[i]
 const r=await readRow()
 assert.equal(r.fans,100);assert.equal(r.out,i===1?null:25);assert.equal(r.access,undefined)
 assert.equal((await readRow('other')).h,undefined)
 assert.equal((await req(n+'/refresh','test','wrong')).status,409)
 for(const v of mock.values())assert(!Buffer.from(v.arrayBuffer()).includes('dummy-access'))
 clock+=7300000;up=true
 assert.equal((await (await req(n+'/refresh','test',r.link)).json()).fans,105)
 clock+=70000;failed=true
 assert.equal((await req(n+'/refresh','test',r.link)).status,502)
 assert.equal((await readRow()).fans,105);failed=false
 assert.equal((await req(n+'/enable','test',r.link)).status,409)
 e.SOCIAL_CRON_ENABLED='1'
 clock+=86400000
 assert.equal((await backgroundRefresh(e)).updated,0)
 assert.equal((await req(n+'/enable','test',r.link)).status,200)
 assert.deepEqual(await backgroundRefresh(e),{updated:1,failed:0})
 assert.ok((await readRow()).daily.length>=2)
 assert.equal((await backgroundRefresh(e)).updated,0)
 assert.equal((await req(n+'/disable','test',r.link)).status,200)
 clock+=86400000
 assert.equal((await backgroundRefresh(e)).updated,0)
 delete e.SOCIAL_CRON_ENABLED
 assert.equal((await req(n+'/remove')).status,200)
 assert.equal((await readRow()).link,undefined)
}
assert.equal(refreshes,8)
globalThis.fetch=oldFetch;Date.now=oldNow
console.log('Mock authorization, access renewal, isolation, retry safety, disconnect and screenshot tests passed')

