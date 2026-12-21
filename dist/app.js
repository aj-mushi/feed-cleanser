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
// Keep matching local and deterministic. Never infer a negative verdict from a name.
const normalizeTopic=s=>s.normalize('NFKC').toLowerCase().trim().replace(/^[@#]/,'').replace(/[._\s-]+/g,' ').trim()
const compact=s=>normalizeTopic(s).replaceAll(' ','')
const synonyms=new Map()
for(const group of [
 ['AI','A.I.','artificial intelligence ai','ai artificial intelligence','Artificial intelligence','Artificial intelligence (AI)','AI (Artificial Intelligence)'],
 ['Football','Soccer'],['Technology','Tech'],['Data analytics','Data analysis'],
 ['Books','Reading'],['Gaming','Video games'],['EA FC','EA Sports FC','EAFC']
])for(const t of group)synonyms.set(normalizeTopic(t),normalizeTopic(group[0]))
const keyOf=s=>synonyms.get(normalizeTopic(s))||normalizeTopic(s)
const knownTopics=new Map()
function register(tags,handles){
 for(const h of handles.split(' '))knownTopics.set(h,split(tags).map(keyOf))
}
register('AI,ChatGPT,OpenAI','chatgpt chatgptapp chatgptopenai openai openaichatgpt openaiinc chatgptofficial openaiofficial')
register('AI,Claude,Anthropic','claude claudeai claudeapp claudeanthropic claudeaianthropic anthropic anthropicai anthropicclaude claudeofficial claudeaiapp claudeappai claudeaibyanthropic claudebyanthropic')
register('AI,Google Gemini,Gemini','googlegemini googlegeminiapp googlegeminiai geminiapp geminiai geminibygoogle geminigoogle')
register('AI,DeepMind','googledeepmind deepmind deepmindai')
register('AI','perplexityai perplexity mistralai huggingface metaai grok xai deepseek deepseekai midjourney cursorai stabilityai')
register('Data analytics,Excel','msexcel microsoftexcel excelisfun')
register('Data analytics,Power BI','powerbi microsoftpowerbi')
register('Football','manchesterunited manutd premierleague fifaworldcup fifacom championsleague uefa laliga')
register('Football,Gaming,EA FC','easportsfc easportsfifa')
const directory=new Map(seed.map(a=>[a.id,a.t]))
const memo=new WeakMap()
function evidence(a){
 const cached=memo.get(a)
 if(cached&&cached.original===a.t)return cached
 const tags=new Set(split(a.t).map(keyOf))
 const inferred=new Set(split(directory.get(a.id)||'').map(keyOf))
 for(const label of [a.h,a.name,...split(a.t)]){
  const id=compact(label)
  for(const t of knownTopics.get(id)||[])inferred.add(t)
  const words=normalizeTopic(label).split(' ')
  for(const word of words)if(word.length>=3||word==='ai')inferred.add(keyOf(word))
  if(words.some(word=>['openai','chatgpt','claudeai','anthropic','geminiapp','googlegemini'].includes(word)))inferred.add('ai')
  if(['machinelearning','generativeai','genai','aitools','deeplearning','largelanguagemodels','artificialintelligence'].includes(id))inferred.add('ai')
 }
 const record={tags,inferred,original:a.t,handle:compact(a.h),name:compact(a.name)}
 memo.set(a,record)
 return record
}
function match(a,terms,positive=terms===data.yes){
 const e=evidence(a)
 return terms.filter(t=>{
  const key=keyOf(t)
  if(!key)return false
  if(e.tags.has(key))return true
  if(!positive)return false
  const clean=compact(t)
  return e.inferred.has(key)||clean===e.handle||clean===e.name
 })
}
function verdict(a){
 if(data.locks[a.id])return 'Protected'
 if(match(a,data.yes).length)return 'Keep'
 return match(a,data.no).length?'Unfollow':'Review'
}
const safe=a=>!!data.locks[a.id]||match(a,data.yes).length>0
function persist(){try{localStorage.setItem('fc1',JSON.stringify(data))}catch{alert('Browser storage unavailable or full. Changes are temporary.')}}
function save(){cleanQueue();persist();dlg.close();render()}
function go(t){tab=t;filter=-1;render()}
function render(){
 if(!data.demo&&!data.instagram&&igAccounts().length){data.instagram={start:igAccounts().length};persist()}
 const oldLength=data.queue?.length||0;cleanQueue();if(oldLength!==data.queue.length)persist();selecting=false;picks.clear();multi.innerHTML=dock.innerHTML="" ;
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
resultFilter.innerHTML=(tab===0?['Cleanup','Review','Unfollow','Protected']:tab===1?['Matches','All topics']:['All decisions','Kept','Unfollowed','Followed','Skipped']).map(x=>'<option>'+x+'</option>').join('')
list()}
function list(){if(tab===3)return;
let f=following(),hist=data.history,q=query.value.trim().toLowerCase()
const pool=tab===2?Object.values(hist).reverse():tab?seed.filter(a=>!f.some(b=>b.id===a.id)).sort((a,b)=>rank(b)-rank(a)):f
visible=pool.filter(a=>{
 if(filter>=0&&filter!==a.p)return false
 if(q&&![a.name,'@'+a.h,a.t,...match(a,data.yes)].join(' ').toLowerCase().includes(q))return false
 if(tab===2)return !resultFilter.selectedIndex||resultFilter.value===a.decision
 if(tab===1)return !hist[a.id]&&(resultFilter.selectedIndex||verdict(a)==='Keep')
 if(hist[a.id]&&!(resultFilter.value==='Protected'&&hist[a.id].decision==='Kept'))return false
 return cleanupFilter(a)
})
toolbar()
count.textContent=visible.length+' account'+(visible.length===1?'':'s')
rows.innerHTML=visible.length?'<div class="row thead"><span>Account</span><span>Platform</span><span class=topic>Topic</span><span>'+['Suggestion','Relevance','Decision'][tab]+'</span><span>Action</span></div>'+visible.map((a,i)=>{
let v=!tab&&verdict(a)==='Keep'?'Auto-protected':tab===2?a.decision:tab?({Keep:'Match',Review:'Review',Unfollow:'Less of'}[verdict(a)]):verdict(a)
return '<div class=row><div class="flex who">'+picker(a,i)+'<span class=avatar style="background:'+['#f9dedb','#e5defa','#d3efe9','#dceafb','#ffeacc'][i%5]+'">'+esc(a.name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())+'</span><div><b>'+esc(a.name)+'</b><small>@'+esc(a.h)+'</small></div></div><div class="flex platform">'+icon(a.p)+platforms[a.p]+'</div><span class="topic muted" style="overflow-wrap:anywhere">'+esc(match(a,data.yes)[0]||split(a.t)[0]||'Unknown')+'</span><span class="tag '+(['Protected','Auto-protected'].includes(v)?'blue':['Match','Keep','Kept','Followed'].includes(v)?'green':['Less of','Unfollow','Unfollowed'].includes(v)?'red':'')+'">'+v+'</span><button class=action onclick="detail('+i+')">'+['Review','View profile','Details'][tab]+'</button></div>'}).join(''):'<div class=empty><b>No accounts in this view</b><p>'+(tab===1?'Try All topics or search on a platform below.':tab?'Your decisions will appear here.':'Adjust filters or import a following list.')+'</p></div>'
if(tab===1){let term=query.value.trim()||data.yes[0]||'';if(term)rows.innerHTML+='<div class="empty chips" style="justify-content:center">Search for “'+esc(term)+'” on '+['https://www.instagram.com/explore/search/keyword/?q=','https://www.threads.com/search?q=','https://www.tiktok.com/search/user?q=','https://x.com/search?f=user&q='].map((url,i)=>filter<0||filter===i?'<a target=_blank rel=noreferrer href="'+url+encodeURIComponent(term)+'">'+platforms[i]+'</a>':'').join('')+'</div>'}
}
function modal(t,html){dt.textContent=t;body.innerHTML=html;err.textContent='';dlg.showModal()}
let drafts
const suggestions=['AI','Data analytics','Football','Technology','Books','Gaming','EA FC','Travel','Photography','Entrepreneurship','Fitness','Music','Science','Gossip','Drama','Clickbait']
function prefs(){
 drafts=[...['yes','no'].map(k=>[...data[k]])]
 modal('Feed preferences','<div class=editor><p>Accounts matching More of stay protected, even when they also match Less of.</p>'+
 ['More of','Less of'].map((name,i)=>'<section><b>'+name+'</b><div class=tagset id="group'+i+'"></div><div class=compose><textarea rows=1 aria-label="'+name+'" id="entry'+i+'" placeholder="Type a topic" enterkeyhint="done" onkeydown="enterTag(event,'+i+')" oninput="resizeTag(this)"></textarea><button onclick="appendTags('+i+')">Add</button></div><div id="suggest'+i+'" class=tagset></div></section>').join('')+
 '<small>Press Return to add a tag or paste several separated by commas. Tap × to remove one.</small><div class=stickySave><small role=status id=impact></small><button class=primary onclick="applyTags()">Save preferences</button></div></div>')
 paintTags()
 dlg.scrollTop=0
}
function resizeTag(el){
 el.style.height='auto'
 el.style.height=Math.min(160,el.scrollHeight+2)+'px'
}
function enterTag(event,i){
 if(!event.isComposing&&['Enter',','].includes(event.key)){
  event.preventDefault();appendTags(i)
 }
}
function appendTags(i,extra='',refresh=true){
 const field=document.getElementById('entry'+i)
 for(const piece of (extra||field.value).split(/[,\n;]+/)){
  const t=piece.trim().replace(/\s+/g,' ')
  if(keyOf(t)&&!drafts[i].some(x=>keyOf(x)===keyOf(t)))drafts[i].push(t)
 }
 if(!extra){field.value='';resizeTag(field)}
 if(refresh){paintTags();if(!extra)field.focus()}
}
function removeTag(i,j){drafts[i].splice(j,1);paintTags()}
function paintTags(){
 drafts.forEach((items,i)=>{
  document.getElementById('group'+i).innerHTML=items.map((t,j)=>'<button aria-label="Remove '+esc(t)+'" onclick="removeTag('+i+','+j+')">'+esc(t)+' <span aria-hidden=true>×</span></button>').join('')
  document.getElementById('suggest'+i).innerHTML=suggestions.map((t,j)=>[t,j]).filter(([t])=>!drafts.flat().some(x=>keyOf(x)===keyOf(t))).sort((a,b)=>i?b[1]-a[1]:a[1]-b[1]).slice(0,4).map(([t,j])=>'<button onclick="appendTags('+i+',suggestions['+j+'])">+ '+t+'</button>').join('')
 })
 const conflict=drafts[1].some(t=>drafts[0].some(x=>keyOf(x)===keyOf(t)))
 const total=following().filter(a=>!data.locks[a.id]&&!data.history[a.id]&&match(a,drafts[0],true).length).length
 impact.textContent=total+' automatically protected by More of'+(conflict?' · Duplicate topics stay in More of.':'')
}
function applyTags(){
 appendTags(0,'',false);appendTags(1,'',false)
 data.yes=drafts[0]
 data.no=drafts[1].filter(t=>!data.yes.some(x=>keyOf(x)===keyOf(t)))
 save()
}
function cleanupFilter(a){
 const v=verdict(a)
 if(resultFilter.value==='Protected')return v==='Keep'||v==='Protected'
 if(resultFilter.value==='Cleanup')return !safe(a)
 return v===resultFilter.value
}
function detail(i){
let a=visible[i];if(tab===0)return inspect(i,a);let y=match(a,data.yes),n=match(a,data.no),fake=a.h.endsWith('example')&&samples.includes(a)
modal(a.name,'<p>'+platforms[a.p]+' · @'+esc(a.h)+'</p><b>'+esc(a.t||'No topics yet')+'</b><p>'+esc([y.length?'More of — '+y.join(', '):'',n.length?'Less of — '+n.join(', '):''].filter(Boolean).join(' / ')||'No matching topics. Check the profile before deciding.')+(y.length&&n.length?' Mixed match. Review manually.':'')+'</p>'+(tab===2?'<p>Recorded as '+a.decision+'. Undo only changes this log.</p><button class=primary onclick="delete data.history[visible['+i+'].id];save()">Undo decision</button>':(fake?'<p>Fictional demo profile</p>':'<a target=_blank rel=noreferrer href="'+urls[a.p]+a.h+'">Open on '+platforms[a.p]+'</a>')+(!tab?'<label>Account topics<input id=tags value="'+esc(a.t)+'"></label><button onclick="visible['+i+'].t=tags.value;save()">Update topics</button>':'')+'<p>'+(data.demo?'Demo decisions stay here. ':'')+'Follow or unfollow in the social app first. These buttons only record your decision.</p><div class=flex>'+ (tab?['Skipped','Followed']:['Kept','Unfollowed']).map(x=>'<button onclick="record('+i+',this.innerText)">'+x+'</button>').join('')+'</div>'))}
function record(i,decision){let a=visible[i];if(decision==='Unfollowed'&&safe(a))return;data.history[a.id]={...a,decision};save()}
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
  if((mode==="fans"?fanFile:followingFile).test(name)&&(!path.includes('/')||/\/followers_and_following\//i.test(path))&&!path.startsWith('__MACOSX/')){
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
  const part=mode==="fans"?fanList(decode.decode(out)):instagramList(m.name,decode.decode(out))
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
if(data.demo){delete data.instagram;data.queue=[];data.history={};data.locks={};data.audits={}}
data.demo=false;data.mine=[...m.values()];filter=-1;tab=0;save()}
function resetData(){modal('Manage data','<p>Clear imported handles, decisions and preferences from this browser and restore the demo?</p><button class=primary onclick="localStorage.removeItem(\'fc1\');location.reload()">Clear and restore demo</button>')}
function rank(a){
 const tags=match(a,data.yes)
 return tags.length*100+tags.reduce((v,t)=>v+Math.max(0,20-data.yes.indexOf(t)),0)-match(a,data.no).length*150
}
function inspect(i,a){
 const locked=!!data.locks[a.id],y=match(a,data.yes),n=match(a,data.no)
 let reason=locked?'Manually protected. This stays on until you remove it.':y.length?'Automatically protected by More of. This match takes priority over Less of.':n.length?'Matches topics you want to see less often.':'No matching tags. Add topics or analyze text below.'
 modal(a.name,'<p>'+platforms[a.p]+' · @'+esc(a.h)+'</p><b>'+verdict(a)+'</b> · '+reason+'<p>'+esc([y.length?'More of — '+y.join(', '):'',n.length?'Less of — '+n.join(', '):''].filter(Boolean).join(' / '))+'</p>'+
 (samples.includes(a)&&a.h.endsWith('example')?'<small>Fictional demo profile</small>':'<a target=_blank rel=noreferrer href="'+urls[a.p]+a.h+'">Open on '+platforms[a.p]+'</a>')+
 '<button style="width:100%" onclick="protect('+i+')">'+(locked?'Remove protection':'Protect account')+'</button><details style="margin-top:16px"><summary>Analyze bio or post text</summary><textarea id=copyText placeholder="Paste text you have permission to use"></textarea><small>English topic classifier. Text stays on this device and is discarded when you close this panel.</small><button onclick="analyze()">Suggest topics</button><p id=inferred aria-live=polite></p></details><label>Account topics<input id=tags value="'+esc(a.t)+'"></label><button onclick="visible['+i+'].t=tags.value;save()">Save topics</button>'+
 (locked||y.length?'':'<p>Make changes in the social app first. Record your decision here.</p><div class=flex><button onclick="record('+i+',this.innerText)">Kept</button><button onclick="record('+i+',this.innerText)">Unfollowed</button></div>'))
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
 summary.insertAdjacentHTML("afterbegin",igCard())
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
function explain(){modal('Following alignment','<p>Aligned accounts divided by aligned plus off-topic accounts. More of matches count as aligned. Unmatched and manually protected accounts stay out of the score.</p><p>This estimates your following mix from tags and recorded changes. It cannot measure which posts actually appeared in your feed.</p><button class=primary onclick="dlg.close();go(3)">See monthly audit</button>')}
const skin=document.createElement('style')
skin.textContent=`.editor section{margin:18px 0}.editor p{font-size:15px}.editor .tagset,.editor .compose{display:flex;gap:7px;flex-wrap:wrap;margin:9px 0}.editor button{margin:0;min-height:40px}.editor .tagset button{font-size:14px;max-width:100%;padding:7px 12px;border-radius:24px;white-space:normal;overflow-wrap:anywhere;text-align:left;background:#def6ed;color:#075a48;border-color:#b7e7d7;gap:7px}.editor .tagset button span{font-size:20px;line-height:1}.editor #group1 button{background:#fff0ee;border-color:#f6d2cb;color:#923c35}.editor [id^=suggest] button{color:#455c70;background:#f6f8fa;border-color:#dce3ea;font-weight:500;min-height:36px}.editor .compose textarea{flex:1;resize:none;min-height:46px;font:inherit;font-size:16px;line-height:1.4;min-width:0;padding:10px;scroll-margin-block:80px}.editor .compose button{background:#102c40;color:white;align-self:flex-end;min-height:46px}.editor .stickySave{background:white;position:sticky;bottom:-1px;padding:10px 0 2px;box-shadow:0 -7px 10px white}.editor .stickySave button{margin-top:7px}.editor .stickySave small{color:#08674f;font-weight:600}.panel .chip{white-space:normal;overflow-wrap:anywhere;max-width:100%}.editor textarea:focus{outline:2px solid #008466}

.igcard{margin:16px 0;border-radius:20px;background:radial-gradient(ellipse at 105% 0,#175d68,transparent 56%),#11293e;color:white;padding:17px 20px;font-variant-numeric:tabular-nums}
.igcard svg{stroke:#73ecc9}.igcard button{background:#ffffff14;border-color:#ffffff35;color:white;font-size:14px;padding:6px 12px;min-height:36px}
.igcard .numbers{display:grid;grid-template-columns:1.35fr 1fr 1fr .85fr;gap:4px 8px;text-align:right;align-items:center;margin:12px 0;font-size:clamp(14px,3.9vw,18px)}
.numbers>*:nth-child(4n+1){text-align:left;font-size:14px}.numbers span,.igcard small{color:#c2d7e4;font-size:13px}.numbers em{font-size:14px;color:#8ef0d6;font-style:normal}.igcard .progressline{height:5px;background:#ffffff25;border-radius:10px;margin:12px 0 8px;overflow:hidden}.progressline i{display:block;height:100%;background:#75e7c6}
#multi{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 16px;background:#eef6f5;font-size:14px}#multi:empty{display:none}#multi button{padding:8px 10px}#multi .primary{margin-left:auto}
.row .choose{width:22px;height:22px;accent-color:#08765f;flex:none;margin:0;cursor:pointer}.row:has(.choose:checked){background:#edf9f5}
#dock{position:fixed;z-index:5;bottom:16px;left:50%;transform:translateX(-50%);display:flex;align-items:center;justify-content:space-between;gap:8px;background:#102336;color:white;border-radius:16px;padding:10px 14px;width:min(450px,94%);box-shadow:0 5px 25px #132e4030;font-size:14px}#dock:empty{display:none}#dock button{color:#102336;padding:8px 12px;background:#88edd3;border:0}#dock .bare{background:none;color:white;padding:4px}body:has(#dock:not(:empty)) footer{margin-bottom:86px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:10px}.pair input{min-width:0;padding:9px}.pair label{min-width:0;font-size:14px}.queueNames{max-height:28vh;overflow:auto;padding:8px 0}.queueNames div{padding:5px 0;border-bottom:1px solid #edf0f3}
@media(max-width:800px){#dock{bottom:calc(72px + env(safe-area-inset-bottom))}.igcard{padding:14px}.igcard .flex{gap:7px;font-size:15px}.igcard .numbers{gap:6px 3px}.igcard button{padding:6px 9px}.who:has(.choose) .avatar{display:none}#multi{padding:10px}#multi button{font-size:14px}}
`
document.head.append(skin)
count.closest('.top').insertAdjacentHTML('afterend','<div id="multi"></div>')
document.body.insertAdjacentHTML('beforeend','<div id="dock"></div>')
let selecting=false,picks=new Set()
const igAccounts=()=>following().filter(a=>a.p===0)
const eligible=a=>a&&a.p===0&&!safe(a)&&!data.history[a.id]
function igChange(){
 let plus=0,minus=0
 for(const a of Object.values(data.history))if(a.p===0){
  if(a.decision==='Unfollowed')minus++
  if(a.decision==='Followed')plus++
 }
 return {plus,minus,net:plus-minus}
}
function igCard(){
 const accounts=igAccounts()
 if(!accounts.length||tab===1||tab===2||(tab===0&&filter>0))return ''
 const c=data.instagram||{},d=igChange(),start=c.start??accounts.length
 const end=Math.max(0,c.end==null?start+d.net:c.end+d.net-c.offset)
 const estimated=c.end==null||d.net!==c.offset
 const fmt=x=>x==null?'—':x.toLocaleString()
 function line(label,x,y){
  const diff=x==null||y==null?'—':(y>x?'+':'')+fmt(y-x)
  return '<strong>'+label+'</strong><b>'+fmt(x)+'</b><b>'+fmt(y)+'</b><em>'+diff+'</em>'
 }
 const reviewed=accounts.filter(a=>data.history[a.id]||safe(a)).length
 return '<section class=igcard><div class=flex>'+icon(0)+'<strong>Instagram · '+(data.demo?'Demo':'Cleanup')+'</strong><button class=end onclick="editCounts()">Edit counts</button></div>'+
 '<div class=numbers><span></span><span>Before</span><span>After</span><span>Change</span>'+line('Followers',c.fans,c.now)+line('Following',start,end)+'</div>'+
 '<small>'+(estimated?'Estimated following count based on your log.':'After shows your saved following count.')+((c.fans==null||c.now==null)?' Add missing counts in Edit counts.':'')+'</small>'+
 '<div class=progressline><i style="width:'+100*reviewed/accounts.length+'%"></i></div><small>'+reviewed+' of '+accounts.length+' reviewed · '+d.minus+' unfollowed · '+d.plus+' followed</small></section>'
}
function editCounts(){
 const c=data.instagram||{},d=igChange()
 const field=(key,label,value)=>'<label>'+label+'<input id="'+key+'" type=number min=0 max=9999999999 step=1 inputmode=numeric placeholder="—" value="'+(value??'')+'"></label>'
 modal('Instagram counts','<p>Enter the counts shown on your profile or load a complete export for each stage. Blank follower counts stay unknown.</p>'+
 ['Before','After'].map((label,i)=>'<h3 style="margin:14px 0 0">'+label+'</h3><div class=pair>'+
 field('fans'+i,'Followers',i?c.now:c.fans)+field('out'+i,'Following',i?(c.end==null?null:Math.max(0,c.end+d.net-c.offset)):c.start??igAccounts().length)+'</div><label style="margin:5px 0;font-size:14px">Load JSON files or ZIP<input type=file multiple accept=".json,.zip,application/json,application/zip" onchange="loadCounts(this,'+i+')"></label><small id="hint'+i+'"></small>').join('')+
 '<small>Include every followers_*.json part for an accurate total. Only counts are saved here. Leave After following blank to use your activity log.</small><button id=saveCountsBtn class=primary onclick="saveCounts()">Save counts</button>')
}
function saveCounts(){
 const nums=['fans0','fans1','out0','out1'].map(id=>document.getElementById(id))
 if(nums.some(n=>!n.checkValidity())){err.textContent='Use whole numbers from 0 to 9,999,999,999.';return}
 const [fans,now,start,end]=nums.map(n=>n.value===''?null:Number(n.value))
 data.instagram={fans,now,start:start??igAccounts().length,end,offset:igChange().net}
 save()
}
const fanFile=/^followers(?:[_-]\d+)?\.json$/i
function fanList(text){
 const parsed=JSON.parse(text.replace(/^\uFEFF/,''))
 const items=Array.isArray(parsed)?parsed:parsed?.relationships_followers
 ensure(Array.isArray(items),'Choose all followers_*.json files from Instagram.')
 const result=instagramList('following.json',JSON.stringify(items))
 ensure(!result.skipped,'Some followers could not be read. Enter the profile count instead.')
 return result
}
async function loadCounts(input,index){
 if(!input.files.length)return
 const hint=document.getElementById('hint'+index),button=document.getElementById('saveCountsBtn')
 const controls=[...body.querySelectorAll('input[type=file]'),button]
 controls.forEach(n=>n.disabled=true)
 hint.textContent='Counting on this device…'
 let fans=null,out=null
 function merge(group,part){
  ensure(!part.skipped,'Some names could not be read. Enter your counts manually.')
  const set=group||new Set()
  for(const n of part.names)set.add(n.toLowerCase())
  return set
 }
 try{
  for(const f of input.files){
   if(/\.zip$/i.test(f.name)){
    const a=await instagramZip(f,'fans'),b=await instagramZip(f,'following')
    ensure(a||b,'No Instagram count files found.')
    if(a)fans=merge(fans,a)
    if(b)out=merge(out,b)
   }else{
    ensure(f.size<=fileLimit,'Choose a smaller file or type the count.')
    if(fanFile.test(f.name))fans=merge(fans,fanList(await f.text()))
    else if(followingFile.test(f.name))out=merge(out,instagramList(f.name,await f.text()))
    else throw Error('Select followers_1.json, following.json or your ZIP.')
   }
  }
  if(!input.isConnected)return
  if(fans)document.getElementById('fans'+index).value=fans.size
  if(out)document.getElementById('out'+index).value=out.size
  hint.textContent=[fans&&fans.size+' followers',out&&out.size+' following'].filter(Boolean).join(' · ')+' loaded. Check totals before saving.'
 }catch(e){hint.textContent=e.message}
 finally{input.value='';controls.forEach(n=>n.disabled=false)}
}
function cleanQueue(){
 const valid=new Set(igAccounts().filter(eligible).map(a=>a.id))
 data.queue=(data.queue||[]).filter(id=>valid.has(id))
 picks=new Set([...picks].filter(id=>valid.has(id)&&!data.queue.includes(id)))
}
function picker(a,i){
 if(tab||!selecting||!eligible(a))return ''
 return '<input type=checkbox class=choose aria-label="Select @'+esc(a.h)+'" '+(data.queue.includes(a.id)?'checked disabled':picks.has(a.id)?'checked':'')+' onchange="togglePick('+i+',this.checked)">'
}
function togglePick(i,checked){
 const a=visible[i]
 if(!eligible(a))return
 if(checked)picks.add(a.id);else picks.delete(a.id)
 toolbar()
}
function toolbar(){
 multi.innerHTML=dock.innerHTML=''
 if(tab)return
 if(resultFilter.value==='Protected'){selecting=false;picks.clear();multi.innerHTML='<small>Auto-protected accounts match More of. Manual protection stays on until you remove it.</small>';return}
 const protectedCount=following().filter(a=>(filter<0||filter===a.p)&&safe(a)&&(!data.history[a.id]||data.history[a.id].decision==='Kept')).length
 if(protectedCount)multi.innerHTML='<button onclick="resultFilter.selectedIndex=3;query.value=String();list()">Protected ('+protectedCount+')</button>'
 if(filter>0||!igAccounts().length)return
 const n=data.queue.length
 multi.innerHTML+='<button onclick="selecting=!selecting;picks.clear();list()">'+(selecting?'Cancel':'Select accounts')+'</button>'+
 (selecting?'<button onclick="selectVisible()">Select visible</button>':'')+
 (n?'<button class=primary onclick="runQueue()">Queue ('+n+')</button>':'<small>Instagram only</small>')
 if(selecting)dock.innerHTML='<b>'+picks.size+' selected</b><button class=bare onclick="picks.clear();list()">Clear</button><button '+(picks.size?'':'disabled')+' onclick="confirmQueue()">Unfollow…</button>'
}
function selectVisible(){
 const allowed=visible.filter(a=>eligible(a)&&!data.queue.includes(a.id))
 picks=new Set(allowed.map(a=>a.id));list()
}
function confirmQueue(){
 cleanQueue()
 if(!picks.size)return
 const chosen=igAccounts().filter(a=>picks.has(a.id))
 modal('Unfollow on Instagram','<p>Queue '+chosen.length+' selected accounts? You’ll open each profile and unfollow manually. Adding to the queue does not change your counts.</p><div class=queueNames>'+chosen.map(a=>'<div>@'+esc(a.h)+'</div>').join('')+'</div><button class=primary onclick="enqueue()">Add to queue</button>')
}
function enqueue(){
 cleanQueue();data.queue.push(...picks);picks.clear();selecting=false
 save();runQueue()
}
function runQueue(){
 cleanQueue()
 const a=igAccounts().find(a=>a.id===data.queue[0])
 if(!a){modal('Queue complete','<p>Your Instagram snapshot now reflects your recorded changes.</p><button class=primary onclick="dlg.close()">View snapshot</button>');return}
 modal('Unfollow queue · '+data.queue.length+' left','<p><b>@'+esc(a.h)+'</b><br>'+esc(a.t||'No topics saved')+'</p><p>'+(data.demo?'Demo only. Record a practice decision below.':'Open the profile, tap Following, then Unfollow. Return here to record your decision.')+'</p>'+
 (data.demo?'':'<a target=_blank rel=noreferrer href="'+urls[0]+a.h+'">Open Instagram profile</a>')+
 '<button class=primary onclick="finishOne(true)">'+(data.demo?'Simulate unfollow':'I unfollowed this account')+'</button><button style="width:100%" onclick="finishOne(false)">Remove from queue</button><button style="width:100%" onclick="data.queue=[];save()">Clear remaining queue</button><small>Undo records in Activity. Changes on Instagram must be reversed there.</small>')
}
function finishOne(done){
 const id=data.queue.shift(),a=igAccounts().find(a=>a.id===id)
 if(done&&eligible(a))data.history[id]={...a,decision:'Unfollowed'}
 save();runQueue()
}

render()
dlg.addEventListener('close',()=>{if(!dlg.open)body.replaceChildren()})
