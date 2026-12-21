import assert from 'node:assert/strict'
import fs from 'node:fs'
import {api} from './server.mjs'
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
