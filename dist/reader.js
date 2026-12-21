const followingFile=/^following(?:[_-]\d+)?\.(json|html?)$/i
const onlyFollowing='This is a followers list. Choose following.json or the Instagram ZIP to review accounts you follow.'
const fileLimit=16*1024*1024
function ensure(condition,message='Invalid or unsupported ZIP. Extract following.json in Files and select it directly.'){
 if(!condition)throw Error(message)
}
function igName(value){
 if(typeof value!=='string')return ''
 let n=value.trim().replace(/^@/,'')
 if(/^https?:/i.test(n)){
  const url=n.match(/^https?:\/\/(?:(?:www|m)\.)?instagram\.com\/(?:_u\/)?([a-z0-9._]+)\/?(?:[?#].*)?$/i)
  n=url?.[1]||''
 }
 return /^[a-z0-9_][a-z0-9_.]{0,29}$/i.test(n)&&!n.endsWith('.')&&!n.includes('..')?n:''
}
const pictureFiles=[],profileInfo=new Map()
function detailsFor(h,item){
 if(!h||!item)return
 const photo=item.profile_picture_url||item.profile_pic_url||item.profile_image_url||item.avatar_url||item.threads_profile_picture_url||item.photo_url
 const display=item.full_name||item.display_name||item.name
 const cat=item.category_name||item.business_category_name||item.category
 const category=typeof cat==='string'?cat.trim().slice(0,70):''
 if(photo||display||category)profileInfo.set(h.toLowerCase(),{category,photo:typeof photo==='string'?photo:'',display:typeof display==='string'?display.trim().slice(0,90):''})
}
let hasRequests=false,hasActivity=false;const dates=Object.create(null), interactions=Object.create(null), requests=new Set()
function instagramList(name,text){
 ensure(!/^followers?(?:[_-]\d+)?\./i.test(name),onlyFollowing)
 const handles=new Map()
 let skipped=0,duplicates=0
 function insert(n){
  if(!n){skipped++;return}
  if(handles.has(n.toLowerCase()))duplicates++
  else handles.set(n.toLowerCase(),n)
 }
 if(/\.html?$/i.test(name)){
  ensure(followingFile.test(name),'Select Instagram’s following.html file.')
  for(const a of text.matchAll(/<a\b[^>]*?\bhref\s*=\s*["'](https?:\/\/[^"']+)["']/gi)){
   const h=igName(a[1]);if(h)insert(h)
  }
 }else{
  let json
  try{json=JSON.parse(text.replace(/^\uFEFF/,''))}catch{throw Error('Cannot read this JSON. Select the original following.json from Instagram.')}
  const entries=json?.relationships_following??json?.following??(Array.isArray(json)&&followingFile.test(name)?json:null)
  ensure(Array.isArray(entries),json?.relationships_followers?onlyFollowing:'No following list found. Look for following.json inside followers_and_following.')
  for(const item of entries){
   const fields=Array.isArray(item?.string_list_data)?item.string_list_data:[]
   const handle=(fields.map(x=>igName(x?.href)).find(Boolean)||fields.map(x=>igName(x?.value)).find(Boolean)||igName(item?.username)||igName(item?.title)||igName(item?.href)||igName(item))
   insert(handle);if(!item.isFan)detailsFor(handle,item);const ts=Number(fields[0]?.timestamp);if(handle&&ts>0&&ts<1e11)dates[handle.toLowerCase()]=ts*1000
  }
 }
 return {names:[...handles.values()],duplicates,skipped}
}
// Read only the ZIP directory and relevant following entries, even for media-heavy exports.
async function instagramZip(file,mode='import'){
 const view=async(start,n)=>{
  ensure(start>=0&&start+n<=file.size)
  return new DataView(await file.slice(start,start+n).arrayBuffer())
 }
 const tailSize=Math.min(file.size,65557),tail=await view(file.size-tailSize,tailSize)
 let pos=tailSize-22
 while(pos>=0&&(tail.getUint32(pos,true)!==0x06054b50||pos+22+tail.getUint16(pos+20,true)!==tailSize))pos--
 ensure(pos>=0)
 const size=tail.getUint32(pos+12,true),offset=tail.getUint32(pos+16,true)
 ensure(size<=fileLimit&&offset+size<=file.size&&tail.getUint16(pos+10,true)!==65535)
 const dir=await view(offset,size),matches=[],decode=new TextDecoder()
 for(let i=0;i<size;){
  ensure(i+46<=size&&dir.getUint32(i,true)===0x02014b50)
  const len=dir.getUint16(i+28,true)
  ensure(i+46+len<=size)
  const path=decode.decode(new Uint8Array(dir.buffer,i+46,len)).replaceAll('\\','/')
  const name=path.split('/').pop()
  if(mode==='pics'?(/(?:^|\/)(avatars|profile_photos)\/@?[a-z0-9_.]+\.(jpg|jpeg|webp|png)$/i.test(path)&&!path.includes('..')):(mode==="extras"?extraFile:mode==="fans"?fanFile:followingFile).test(name)&&(mode==="extras"||!path.includes('/')||/\/followers_and_following\//i.test(path))&&!path.startsWith('__MACOSX/')){
   matches.push({name,start:dir.getUint32(i+42,true),bytes:dir.getUint32(i+20,true),raw:dir.getUint32(i+24,true),method:dir.getUint16(i+10,true),flags:dir.getUint16(i+8,true),crc:dir.getUint32(i+16,true)})
  }
  i+=46+len+dir.getUint16(i+30,true)+dir.getUint16(i+32,true)
 }
 if(mode!=="import"&&!matches.length)return null
 ensure(matches.length,'No following list in this ZIP. Choose the Instagram export containing followers_and_following/following.json or following.html.')
 const selected=matches.some(m=>/\.json$/i.test(m.name))?matches.filter(m=>/\.json$/i.test(m.name)):matches
 ensure(selected.length<=100&&selected.reduce((sum,m)=>sum+m.raw,0)<=fileLimit)
 const names=new Map()
 let duplicates=0,skipped=0
 for(const m of selected){
  ensure(!(m.flags&1)&&[0,8].includes(m.method)&&m.bytes<=fileLimit)
  const hdr=await view(m.start,30)
  ensure(hdr.getUint32(0,true)===0x04034b50)
  const start=m.start+30+hdr.getUint16(26,true)+hdr.getUint16(28,true)
  ensure(start+m.bytes<=offset)
  let stream=file.slice(start,start+m.bytes).stream()
  if(m.method===8){
   try{stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))}
   catch{throw Error('Open the ZIP in Files and select following.json directly on this device.')}
  }
  const reader=stream.getReader(),out=new Uint8Array(m.raw)
  let used=0,crc=-1
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   if(used+value.length>m.raw){await reader.cancel();ensure(false)}
   out.set(value,used);used+=value.length
  }
  for(const b of out){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  ensure(used===m.raw&&((~crc)>>>0)===m.crc)
  if(mode==='pics'){
   const ext=m.name.split('.').pop().toLowerCase()
   pictureFiles.push(new File([out],m.name,{type:'image/'+(ext==='jpg'?'jpeg':ext)}));continue
  }
  if(mode==="extras"){parseExtras(m.name,decode.decode(out));continue}
  const part=mode==="fans"?fanList(decode.decode(out)):instagramList(m.name,decode.decode(out))
  skipped+=part.skipped;duplicates+=part.duplicates
  for(const n of part.names){if(names.has(n.toLowerCase()))duplicates++;else names.set(n.toLowerCase(),n)}
 }
 return {names:[...names.values()],duplicates,skipped}
}
const fanFile=/^followers(?:[_-]\d+)?\.json$/i
function fanList(text){
 const parsed=JSON.parse(text.replace(/^\uFEFF/,''))
 const items=Array.isArray(parsed)?parsed:parsed?.relationships_followers
 ensure(Array.isArray(items),'Choose all followers_*.json files from Instagram.')
 const result=instagramList('following.json',JSON.stringify(items.map(it=>({...it,isFan:true,string_list_data:it.string_list_data?.map(x=>({...x,timestamp:0}))}))))
 ensure(!result.skipped,'Some followers could not be read. Enter the profile count instead.')
 return result
}

const extraFile=/^(pending_follow_requests|liked_posts|posts_you've_liked|post_comments)(?:[_-]\d+)?\.json$/i
function parseExtras(name,text){
 const doc=JSON.parse(text),pending=name.startsWith('pending')
 const list=Array.isArray(doc)?doc:doc.relationships_follow_requests_sent||doc.likes_media_likes||doc.comments_media_comments||[]
 if(pending)hasRequests=true;else hasActivity=true
 for(const v of list){
  const user=igName(pending?v.string_list_data?.[0]?.value||v.title:v.string_map_data?.['Media Owner']?.value||v.title).toLowerCase()
  if(!user)continue
  if(pending)requests.add(user)
  else interactions[user]=(Number(interactions[user])||0)+1
 }
}
onmessage=async({data:{files,text,p}})=>{
 try{
 const records=new Map(),fans=new Set(),warnings=[]
 let hasFans=false,duplicates=0,invalid=0,hasList=false
 function add(n,t=''){
  n=n.trim().replace(/^@/,'')
  if(!/^[a-z0-9_][\w.]{0,29}$/i.test(n)||p===3&&!/^[a-z0-9_]{1,15}$/i.test(n)){invalid++;return}
  const k=n.toLowerCase()
  if(records.has(k)){duplicates++;return}
  records.set(k,{h:n,t});hasList=true
 }
 function lines(s){
  for(const line of s.split(/\r?\n/)){
   if(!line.trim())continue
   const [h,...tags]=line.replaceAll('"','').split(',').map(x=>x.trim())
   if(!/^(handle|username)$/i.test(h)){
    const photo=tags.find(t=>/^https:\/\//i.test(t))
    if(photo)detailsFor(h.replace(/^@/,''),{photo_url:photo})
    add(h,tags.filter(t=>t&&t!==photo).join(', '))
   }
  }
 }
 function merge(r,f){
  if(r){r.names.forEach(n=>add(n));duplicates+=r.duplicates;invalid+=r.skipped}
  if(f){hasFans=true;f.names.forEach(n=>fans.add(n.toLowerCase()))}
 }
 if(text)lines(text)
 for(const file of files){
  const n=file.name
  if(/\.(jpe?g|png|webp)$/i.test(n)){pictureFiles.push(file);continue}
  if(/\.zip$/i.test(n)&&p===0){
   merge(await instagramZip(file,'following'),await instagramZip(file,'fans'))
   try{await instagramZip(file,'pics')}catch{warnings.push('Choose smaller photos separately.')}
   try{await instagramZip(file,'extras')}catch{warnings.push('Optional activity data could not be read.')}
   continue
  }
  ensure(file.size<=fileLimit,'Use a file smaller than 16 MB.')
  const s=await file.text()
  if(/\.(txt|csv)$/i.test(n))lines(s)
  else if(p===0&&fanFile.test(n))merge(null,fanList(s))
  else if(p===0&&extraFile.test(n))parseExtras(n,s)
  else if(p===0&&/\.(json|html?)$/i.test(n))merge(instagramList(n,s))
  else if(/\.json$/i.test(n)){
   const doc=JSON.parse(s),list=doc.Profile?.['Following List']?.Following||doc['Activity']?.['Following List']?.Following||doc['Following List']?.Following||doc.Following||doc.data||doc.following||(Array.isArray(doc)?doc:null)
   ensure(Array.isArray(list),'No following list found. Try a handle list instead.')
   list.forEach(x=>{const h=x.UserName||x.Username||x.username||x.handle||(typeof x==='string'?x:'')
    if(typeof h==='string'){add(h);detailsFor(h.replace(/^@/,''),x)}else invalid++})
  }else throw Error('Use CSV or TXT for this platform.')
 }
 ensure(hasList||hasFans||hasRequests||hasActivity||requests.size||Object.keys(interactions).length,'No accounts found. Select a following list or paste handles.')
 postMessage({pictureFiles,records:[...records.values()].map(x=>({...x,...profileInfo.get(x.h.toLowerCase())})),fans:hasFans?[...fans]:null,dates,interactions,requests:[...requests],hasRequests,hasActivity,duplicates,invalid,warnings})
 }catch(e){postMessage({error:e.message})}
}

