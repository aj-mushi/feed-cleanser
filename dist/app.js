const platforms=['Instagram','Threads','TikTok','X'],urls=['https://www.instagram.com/','https://www.threads.com/@','https://www.tiktok.com/@','https://x.com/']
const icons=['<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/>','<path d="M20 8C18 -1 2 0 3 13S22 24 21 14C20 9 9 9 9 14S17 17 16 10Q15 4 9 8"/>','<path stroke-width="3.7" d="M19 8Q14 8 14 2V15A5 5 0 1 1 10 10"/>','<path d="M3 3h5l13 18h-5zM3 21l7-8M14 10l6-7"/>']
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="'+['#df3979','currentColor','currentColor','currentColor'][i]+'" stroke-width="2">'+icons[i]+'</svg>'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const split=s=>[...new Set(s.split(',').map(x=>x.trim()).filter(Boolean))]
const defaults={yes:['Data analytics','Football','Technology','Books'],no:['Gossip','Clickbait','Drama'],mine:[],history:{},demo:true}
let data=JSON.parse(localStorage.getItem('fc1')||'null')||structuredClone(defaults),tab=0,filter=-1,visible=[]
function account(p,h,name,t){return {p,h,name,t,id:p+'-'+h.toLowerCase()}}
const seed=[
[0,'manchesterunited','Manchester United','Football'],[3,'mkbhd','Marques Brownlee','Technology'],[2,'espn','ESPN','Sports, Football'],[1,'natgeo','National Geographic','Nature, Travel'],[0,'penguinbooks','Penguin Books','Books'],[2,'netflix','Netflix','Entertainment'],[1,'zuck','Mark Zuckerberg','Technology'],[3,'OurWorldInData','Our World in Data','Data analytics, Research'],[0,'natgeo','National Geographic','Travel, Nature'],[2,'manutd','Manchester United','Football'],[1,'instagram','Instagram','Social media, Technology'],[0,'mkbhd','Marques Brownlee','Technology'],[3,'ManUtd','Manchester United','Football'],[2,'mkbhd','Marques Brownlee','Technology'],[1,'mkbhd','Marques Brownlee','Technology'],[3,'PenguinBooks','Penguin Books','Books'],[0,'fifaworldcup','FIFA World Cup','Football'],[3,'kaggle','Kaggle','Data analytics, AI'],[0,'ted','TED','Education, Technology'],[2,'penguinbooks','Penguin Books','Books'],[1,'manchesterunited','Manchester United','Football'],[3,'EASPORTSFC','EA SPORTS FC','Gaming, Football'],[0,'easportsfc','EA SPORTS FC','Gaming, Football'],[3,'AndrewYNg','Andrew Ng','AI, Technology, Data analytics'],[2,'nba','NBA','Basketball, Sports'],[0,'nasa','NASA','Science, Space'],[1,'nasa','NASA','Science, Space']
,[3,'github','GitHub','Technology, Programming'],[3,'Microsoft','Microsoft','Technology, AI'],[3,'NASA','NASA','Science, Space'],[0,'natgeotravel','National Geographic Travel','Travel, Nature'],[3,'TEDTalks','TED','Education, Technology'],[0,'nba','NBA','Sports, Basketball'],[1,'nba','NBA','Sports, Basketball'],[3,'BillGates','Bill Gates','Technology, Books'],[3,'MIT','MIT','Science, Technology, Education'],[0,'harvard','Harvard University','Education, Science'],[3,'paulg','Paul Graham','Entrepreneurship, Technology'],[3,'GoogleDeepMind','Google DeepMind','AI, Research'],[2,'duolingo','Duolingo','Education, Languages'],[3,'PlayStation','PlayStation','Gaming'],[0,'xbox','Xbox','Gaming'],[1,'xbox','Xbox','Gaming'],[2,'xbox','Xbox','Gaming'],[3,'premierleague','Premier League','Football'],[3,'FIFAcom','FIFA','Football'],[0,'premierleague','Premier League','Football'],[2,'premierleague','Premier League','Football'],[3,'DataCamp','DataCamp','Data analytics, Education'],[3,'Tableau','Tableau','Data analytics, Technology']
].map(a=>account(...a))
const samples=structuredClone([seed[0],account(2,'buzz.example','Buzz Daily','Gossip, Drama'),seed[7],seed[2],account(3,'trend_example','Trending Now','Clickbait'),seed[5],seed[8],seed[3]])
data.locks??={};data.audits??={}
const following=()=>data.demo?samples:data.mine
const glyphs=['M4 6h16M4 12h16M4 18h10','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-3 5-5 3 3-5z','M3 12h4l3-8 4 16 3-8h4','M4 20V10m8 10V4m8 16v-7']
function glyph(i){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+glyphs[i]+'"/></svg>'}
const match=(a,terms)=>terms.filter(x=>split(a.t).some(y=>y.toLowerCase()===x.toLowerCase()))
function verdict(a){if(data.locks[a.id])return "Protected";let y=match(a,data.yes),n=match(a,data.no);return y.length&&!n.length?'Keep':n.length&&!y.length?'Unfollow':'Review'}
function persist(){try{localStorage.setItem('fc1',JSON.stringify(data))}catch{alert('Browser storage unavailable or full. Changes are temporary.')}}
function save(){persist();dlg.close();render()}
function go(t){tab=t;filter=-1;render()}
function render(){
nav.innerHTML=['Review','Discover','Activity','Audit'].map((x,i)=>'<button class="'+(i===tab?'on':'')+'" onclick="go('+i+')">'+glyph(i)+x+'</button>').join('')
mode.textContent=data.demo?'Demo data':'My accounts'
title.textContent=['Following review','Discover','Activity','Monthly audit'][tab]
sub.textContent=['Review who you follow based on what you want to see.','Explore topic matches from a handpicked directory.','Your recorded decisions on this device.','Compare snapshots of your following list in this browser.'][tab]
topics.innerHTML=[data.yes,data.no].map((a,i)=>'<div class=chips><span class=label><svg viewBox="0 0 20 20" stroke="'+(i?'#b84553':'#08765f')+'" fill="none" stroke-width="1.6"><circle cx="10" cy="10" r="8"/><path d="M6 10h8'+(i?'':'M10 6v8')+'"/></svg>'+(i?'Less of':'More of')+'</span>'+a.map(x=>'<span class=chip>'+esc(x)+'</span>').join('')+(a.length?'':'No topics')+'</div>').join('')
filters.classList.toggle('hide',tab===3)
resultFilter.classList.toggle('hide',tab===3)
dashboard()
if(tab===3)return
filters.innerHTML=['All platforms',...platforms].map((x,i)=>'<button class="'+(filter===i-1?'active':'')+'" onclick="filter='+(i-1)+';render()">'+(i?icon(i-1):glyph(0))+(i?x:'All')+'</button>').join('')+'<input type=search class="search end" id=query placeholder="Search accounts" aria-label="Search accounts" oninput="list()">'
resultFilter.innerHTML=(tab===0?['All suggestions','Keep','Review','Unfollow','Protected']:tab===1?['Matches','All topics']:['All decisions','Kept','Unfollowed','Followed','Skipped']).map(x=>'<option>'+x+'</option>').join('')
list()}
function list(){if(tab===3)return;
let f=following(),hist=data.history,q=query.value.trim().toLowerCase()
visible=(tab===2?Object.values(hist).reverse():tab?seed.filter(a=>!f.some(b=>b.id===a.id)).sort((a,b)=>rank(b)-rank(a)):f).filter(a=>(filter<0||filter===a.p)&&(!q||[a.name,'@'+a.h,a.t].join(' ').toLowerCase().includes(q))&&(tab===2||!hist[a.id]||(!tab&&data.locks[a.id]))&&(tab===1?resultFilter.selectedIndex||verdict(a)==='Keep':!resultFilter.selectedIndex||resultFilter.value===(tab===2?a.decision:verdict(a))))
count.textContent=visible.length+' account'+(visible.length===1?'':'s')
rows.innerHTML=visible.length?'<div class="row thead"><span>Account</span><span>Platform</span><span class=topic>Topic</span><span>'+['Suggestion','Relevance','Decision'][tab]+'</span><span>Action</span></div>'+visible.map((a,i)=>{
let v=tab===2?a.decision:tab?({Keep:'Match',Review:'Review',Unfollow:'Less of'}[verdict(a)]):verdict(a)
return '<div class=row><div class="flex who"><span class=avatar style="background:'+['#f9dedb','#e5defa','#d3efe9','#dceafb','#ffeacc'][i%5]+'">'+esc(a.name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())+'</span><div><b>'+esc(a.name)+'</b><small>@'+esc(a.h)+'</small></div></div><div class="flex platform">'+icon(a.p)+platforms[a.p]+'</div><span class="topic muted" style="overflow-wrap:anywhere">'+esc(split(a.t)[0]||'Unknown')+'</span><span class="tag '+(v==='Protected'?'blue':['Match','Keep','Kept','Followed'].includes(v)?'green':['Less of','Unfollow','Unfollowed'].includes(v)?'red':'')+'">'+v+'</span><button class=action onclick="detail('+i+')">'+['Review','View profile','Details'][tab]+'</button></div>'}).join(''):'<div class=empty><b>No accounts in this view</b><p>'+(tab===1?'Try All topics or search on a platform below.':tab?'Your decisions will appear here.':'Adjust filters or import a following list.')+'</p></div>'
if(tab===1){let term=query.value.trim()||data.yes[0]||'';if(term)rows.innerHTML+='<div class="empty chips" style="justify-content:center">Search for “'+esc(term)+'” on '+['https://www.instagram.com/explore/search/keyword/?q=','https://www.threads.com/search?q=','https://www.tiktok.com/search/user?q=','https://x.com/search?f=user&q='].map((url,i)=>filter<0||filter===i?'<a target=_blank rel=noreferrer href="'+url+encodeURIComponent(term)+'">'+platforms[i]+'</a>':'').join('')+'</div>'}
}
function modal(t,html){dt.textContent=t;body.innerHTML=html;err.textContent='';dlg.showModal()}
function prefs(){modal('Feed preferences','<p>Separate topics with commas. Each topic matches a complete tag, ignoring capitalization.</p><label>More of<input id=yes value="'+esc(data.yes.join(', '))+'"></label><label>Less of<input id=no value="'+esc(data.no.join(', '))+'"></label><button class=primary onclick="data.yes=split(yes.value);data.no=split(no.value);save()">Save preferences</button>')}
function detail(i){
let a=visible[i];if(tab===0)return inspect(i,a);let y=match(a,data.yes),n=match(a,data.no),fake=a.h.endsWith('example')&&samples.includes(a)
modal(a.name,'<p>'+platforms[a.p]+' · @'+esc(a.h)+'</p><b>'+esc(a.t||'No topics yet')+'</b><p>'+esc([y.length?'More of — '+y.join(', '):'',n.length?'Less of — '+n.join(', '):''].filter(Boolean).join(' / ')||'No matching topics. Check the profile before deciding.')+(y.length&&n.length?' Mixed match. Review manually.':'')+'</p>'+(tab===2?'<p>Recorded as '+a.decision+'. Undo only changes this log.</p><button class=primary onclick="delete data.history[visible['+i+'].id];save()">Undo decision</button>':(fake?'<p>Fictional demo profile</p>':'<a target=_blank rel=noreferrer href="'+urls[a.p]+a.h+'">Open on '+platforms[a.p]+'</a>')+(!tab?'<label>Account topics<input id=tags value="'+esc(a.t)+'"></label><button onclick="visible['+i+'].t=tags.value;save()">Update topics</button>':'')+'<p>'+(data.demo?'Demo decisions stay here. ':'')+'Follow or unfollow in the social app first. These buttons only record your decision.</p><div class=flex>'+ (tab?['Skipped','Followed']:['Kept','Unfollowed']).map(x=>'<button onclick="record('+i+',this.innerText)">'+x+'</button>').join('')+'</div>'))}
function record(i,decision){let a=visible[i];data.history[a.id]={...a,decision};save()}
function importer(){
 modal('Import accounts','<label>Platform<select id=platform onchange="importerMode()">'+platforms.map(x=>'<option>'+x+'</option>').join('')+'</select></label><p id=guide></p><input id=pick type=file aria-label="Choose following list" onchange="readFile(this)"><p id=feedback role=status></p><small>Files are read on this device. '+(data.demo?'Importing replaces demo accounts and activity.':'New accounts merge into your list. Existing tags and protection are kept for Instagram exports.')+'</small><details id=manual style="margin-top:16px"><summary>Paste or edit handles</summary><label>One account per line<textarea id=lines rows=5 placeholder="@username, Football, Gaming&#10;@anothername, Books" oninput="feedback.textContent=err.textContent=\'\'"></textarea></label></details><button id=bring class=primary onclick="add()">Import list</button>')
 importerMode()
}
function importerMode(){
 const ig=platform.selectedIndex===0
 guide.textContent=ig?'Choose following.json, following.html or the original Instagram ZIP. CSV and TXT also work.':'Choose a CSV or TXT file, or paste one handle per line.'
 pick.accept=ig?'.json,.zip,.html,.htm,.txt,.csv,application/json,application/zip,text/html,text/plain,text/csv':'.txt,.csv,text/plain,text/csv'
 pick.value=lines.value=feedback.textContent=err.textContent=''
 manual.open=false
}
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
   insert(fields.map(x=>igName(x?.href)).find(Boolean)||fields.map(x=>igName(x?.value)).find(Boolean)||igName(item?.username)||igName(item?.title)||igName(item?.href)||igName(item))
  }
 }
 return {names:[...handles.values()],duplicates,skipped}
}
// Read only the ZIP directory and relevant following entries, even for media-heavy exports.
async function instagramZip(file){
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
  if(followingFile.test(name)&&(!path.includes('/')||/\/followers_and_following\//i.test(path))&&!path.startsWith('__MACOSX/')){
   matches.push({name,start:dir.getUint32(i+42,true),bytes:dir.getUint32(i+20,true),raw:dir.getUint32(i+24,true),method:dir.getUint16(i+10,true),flags:dir.getUint16(i+8,true),crc:dir.getUint32(i+16,true)})
  }
  i+=46+len+dir.getUint16(i+30,true)+dir.getUint16(i+32,true)
 }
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
  const part=instagramList(m.name,decode.decode(out))
  skipped+=part.skipped;duplicates+=part.duplicates
  for(const n of part.names){if(names.has(n.toLowerCase()))duplicates++;else names.set(n.toLowerCase(),n)}
 }
 return {names:[...names.values()],duplicates,skipped}
}
async function readFile(el){
 const file=el.files[0]
 if(!file)return
 const p=platform.selectedIndex
 lines.value=err.textContent=''
 manual.open=false
 feedback.textContent='Reading on this device…'
 platform.disabled=bring.disabled=el.disabled=lines.disabled=true
 try{
  const zip=/\.zip$/i.test(file.name)
  ensure(zip||file.size<=fileLimit,'This list exceeds 16 MB. Choose a smaller following file.')
  if(/\.(txt|csv)$/i.test(file.name)){
   const text=await file.text()
   if(!el.isConnected)return
   lines.value=text;manual.open=true;feedback.textContent='Review your list before importing.'
  }else{
   ensure(p===0&&/\.(zip|json|html?)$/i.test(file.name),'Select Instagram for JSON, ZIP or HTML. Other platforms accept CSV and TXT.')
   const r=zip?await instagramZip(file):instagramList(file.name,await file.text())
   if(!el.isConnected)return
   ensure(r.names.length,'No valid accounts found. Check your Instagram following export.')
   const known=new Set(data.mine.map(a=>a.id))
   const added=r.names.filter(n=>!known.has('0-'+n.toLowerCase())).length
   lines.value=r.names.map(n=>'@'+n).join('\n')
   feedback.textContent=r.names.length+' unique · '+added+' new · '+(r.names.length-added)+' already listed · '+r.duplicates+' duplicates · '+r.skipped+' invalid. Preview: '+r.names.slice(0,3).map(n=>'@'+n).join(', ')+(r.names.length>3?'…':'')
  }
 }catch(e){if(el.isConnected){feedback.textContent='';err.textContent=e.message||'Could not read this file.'}}
 finally{if(el.isConnected){platform.disabled=bring.disabled=el.disabled=lines.disabled=false;el.value=''}}
}
function add(){
let p=platform.selectedIndex,m=new Map(data.mine.map(a=>[a.id,a])),added=0,bad=0
for(let line of lines.value.split(/\r?\n/)){
if(!line.trim())continue
let [h,...tags]=line.replaceAll('"','').split(',').map(s=>s.trim());h=h.replace(/^@/,'')
if(!line.trim().startsWith("@")&&/^(username|handle)$/i.test(h))continue
if(!(/^[a-z0-9_][a-z0-9_.]{0,29}$/i.test(h))||p===3&&!/^[a-z0-9_]{1,15}$/i.test(h)){bad++;continue}
let a=account(p,h,h,''),b=m.get(a.id)||seed.find(x=>x.id===a.id)
a.name=b?.name||h;a.t=tags.join(', ')||b?.t||'';m.set(a.id,a);added++}
if(bad||!added){err.textContent=bad?bad+' invalid line(s). Correct them before importing.':'Enter at least one handle.';return}
if(data.demo){data.history={};data.locks={};data.audits={}}
data.demo=false;data.mine=[...m.values()];filter=-1;tab=0;save()}
function resetData(){modal('Manage data','<p>Clear imported handles, decisions and preferences from this browser and restore the demo?</p><button class=primary onclick="localStorage.removeItem(\'fc1\');location.reload()">Clear and restore demo</button>')}
function rank(a){
 const tags=match(a,data.yes)
 return tags.length*100+tags.reduce((v,t)=>v+Math.max(0,20-data.yes.indexOf(t)),0)-match(a,data.no).length*150
}
function inspect(i,a){
 const locked=!!data.locks[a.id],y=match(a,data.yes),n=match(a,data.no)
 let reason=locked?'Protected accounts are excluded from cleanup suggestions.':y.length&&n.length?'Mixed match. Decide which topics matter more.':y.length?'Matches your interests.':n.length?'Matches topics you want to see less often.':'No matching tags. Add topics or analyze text below.'
 modal(a.name,'<p>'+platforms[a.p]+' · @'+esc(a.h)+'</p><b>'+verdict(a)+'</b> · '+reason+'<p>'+esc([y.length?'More of — '+y.join(', '):'',n.length?'Less of — '+n.join(', '):''].filter(Boolean).join(' / '))+'</p>'+
 (samples.includes(a)&&a.h.endsWith('example')?'<small>Fictional demo profile</small>':'<a target=_blank rel=noreferrer href="'+urls[a.p]+a.h+'">Open on '+platforms[a.p]+'</a>')+
 '<button style="width:100%" onclick="protect('+i+')">'+(locked?'Remove protection':'Protect account')+'</button><details style="margin-top:16px"><summary>Analyze bio or post text</summary><textarea id=copyText placeholder="Paste text you have permission to use"></textarea><small>English topic classifier. Text stays on this device and is discarded when you close this panel.</small><button onclick="analyze()">Suggest topics</button><p id=inferred aria-live=polite></p></details><label>Account topics<input id=tags value="'+esc(a.t)+'"></label><button onclick="visible['+i+'].t=tags.value;save()">Save topics</button>'+
 (locked?'':'<p>Make changes in the social app first. Record your decision here.</p><div class=flex><button onclick="record('+i+',this.innerText)">Kept</button><button onclick="record('+i+',this.innerText)">Unfollowed</button></div>'))
}
function analyze(){
 const guesses=classify(copyText.value,[...data.yes,...data.no])
 inferred.textContent=guesses.length?'Added to draft — '+guesses.join(', ')+'. Review before saving.':'Insufficient evidence. Enter topics manually.'
 if(guesses.length)tags.value=split([tags.value,...guesses].join(',')).join(', ')
}
function protect(i){
 const a=visible[i]
 if(data.locks[a.id])delete data.locks[a.id]
 else data.locks[a.id]=true
 save()
}
function stats(){
 const pool=new Map(following().map(a=>[a.id,a]))
 for(const a of Object.values(data.history)){
 if(a.decision==='Unfollowed')pool.delete(a.id)
 if(a.decision==='Followed')pool.set(a.id,a)
 }
 const total=pool.size,all=[...pool.values()].map(verdict),kept=all.filter(v=>v==='Keep').length,less=all.filter(v=>v==='Unfollow').length,locked=all.filter(v=>v==='Protected').length
 return {total,kept,less,locked,other:total-kept-less-locked,score:kept+less?Math.round(100*kept/(kept+less)):null,yes:data.yes,no:data.no}
}
function dashboard(){
 const a=stats(),now=new Date(),month=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')
 if(!data.demo&&!data.audits[month]){data.audits[month]=a;persist()}
 summary.innerHTML=tab===1||tab===2?'':'<div class=metric><div class=ring style="--fill:'+(a.score||0)+'%"><b>'+(a.score===null?'—':a.score+'%')+'</b></div><div><strong>Following alignment</strong><p>'+a.kept+' aligned · '+a.less+' off topic · '+a.other+' unclear · '+a.locked+' protected</p></div><button onclick="explain()">Details</button></div>'
 if(tab!==3)return
 count.textContent='Monthly snapshots'
 const items=Object.entries(data.audits).sort().reverse()
 rows.innerHTML='<div class=audit><p>Each month, the first visit with your own list saves a snapshot. Refresh this month after reviewing changes. Previous months stay fixed.</p>'+(data.demo?'Import your list to start tracking.':'<button onclick="snapshot()">Update this month</button>')+'</div>'+items.map(([m,s],i)=>{
 const prev=items[i+1]?.[1],delta=prev&&prev.score!==null&&s.score!==null?s.score-prev.score:null
 return '<div class=audit><strong>'+m+' · '+(s.score===null?'Unscored':s.score+'%')+'</strong> '+(delta===null?'':(delta>0?'+':'')+delta+' points since previous snapshot')+'<p>'+s.total+' accounts · '+s.kept+' aligned · '+s.less+' off topic · '+s.other+' unclear · '+s.locked+' protected</p><small>More of — '+esc(s.yes.join(', '))+'<br>Less of — '+esc(s.no.join(', '))+'</small></div>'
 }).join('')
}
function snapshot(){
 const d=new Date();data.audits[d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')]=stats();save()
}
function explain(){modal('Following alignment','<p>Aligned accounts divided by aligned plus off-topic accounts. Mixed, untagged, unmatched and protected accounts stay out of the score.</p><p>This estimates your following mix from tags and recorded changes. It cannot measure which posts actually appeared in your feed.</p><button class=primary onclick="dlg.close();go(3)">See monthly audit</button>')}
render()
dlg.addEventListener('close',()=>{if(!dlg.open)body.replaceChildren()})
