const platforms=['Instagram','Threads','TikTok','X'],urls=['https://www.instagram.com/','https://www.threads.com/@','https://www.tiktok.com/@','https://x.com/']
const icons=['<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/>','<path d="M20 8C18 -1 2 0 3 13S22 24 21 14C20 9 9 9 9 14S17 17 16 10Q15 4 9 8"/>','<path stroke-width="3.7" d="M19 8Q14 8 14 2V15A5 5 0 1 1 10 10"/>','<path d="M3 3h5l13 18h-5zM3 21l7-8M14 10l6-7"/>']
const icon=i=>'<svg viewBox="0 0 24 24" fill="none" stroke="'+['#df3979','currentColor','currentColor','currentColor'][i]+'" stroke-width="2">'+icons[i]+'</svg>'
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const split=s=>[...new Set(s.split(',').map(x=>x.trim()).filter(Boolean))]
const defaults={yes:['Data analytics','Football','Technology','Books'],no:['Gossip','Clickbait','Drama'],mine:[],history:{},demo:true}
function account(p,h,name,t){return {p,h,name,t,id:p+'-'+h.toLowerCase()}}
const seed=[
[0,'manchesterunited','Manchester United','Football'],[3,'mkbhd','Marques Brownlee','Technology'],[2,'espn','ESPN','Sports, Football'],[1,'natgeo','National Geographic','Nature, Travel'],[0,'penguinbooks','Penguin Books','Books'],[2,'netflix','Netflix','Entertainment'],[1,'zuck','Mark Zuckerberg','Technology'],[3,'OurWorldInData','Our World in Data','Data analytics, Research'],[0,'natgeo','National Geographic','Travel, Nature'],[2,'manutd','Manchester United','Football'],[1,'instagram','Instagram','Social media, Technology'],[0,'mkbhd','Marques Brownlee','Technology'],[3,'ManUtd','Manchester United','Football'],[2,'mkbhd','Marques Brownlee','Technology'],[1,'mkbhd','Marques Brownlee','Technology'],[3,'PenguinBooks','Penguin Books','Books'],[0,'fifaworldcup','FIFA World Cup','Football'],[3,'kaggle','Kaggle','Data analytics, AI'],[0,'ted','TED','Education, Technology'],[2,'penguinbooks','Penguin Books','Books'],[1,'manchesterunited','Manchester United','Football'],[3,'EASPORTSFC','EA SPORTS FC','Gaming, Football'],[0,'easportsfc','EA SPORTS FC','Gaming, Football'],[3,'AndrewYNg','Andrew Ng','AI, Technology, Data analytics'],[2,'nba','NBA','Basketball, Sports'],[0,'nasa','NASA','Science, Space'],[1,'nasa','NASA','Science, Space']
,[3,'github','GitHub','Technology, Programming'],[3,'Microsoft','Microsoft','Technology, AI'],[3,'NASA','NASA','Science, Space'],[0,'natgeotravel','National Geographic Travel','Travel, Nature'],[3,'TEDTalks','TED','Education, Technology'],[0,'nba','NBA','Sports, Basketball'],[1,'nba','NBA','Sports, Basketball'],[3,'BillGates','Bill Gates','Technology, Books'],[3,'MIT','MIT','Science, Technology, Education'],[0,'harvard','Harvard University','Education, Science'],[3,'paulg','Paul Graham','Entrepreneurship, Technology'],[3,'GoogleDeepMind','Google DeepMind','AI, Research'],[2,'duolingo','Duolingo','Education, Languages'],[3,'PlayStation','PlayStation','Gaming'],[0,'xbox','Xbox','Gaming'],[1,'xbox','Xbox','Gaming'],[2,'xbox','Xbox','Gaming'],[3,'premierleague','Premier League','Football'],[3,'FIFAcom','FIFA','Football'],[0,'premierleague','Premier League','Football'],[2,'premierleague','Premier League','Football'],[3,'DataCamp','DataCamp','Data analytics, Education'],[3,'Tableau','Tableau','Data analytics, Technology']
].map(a=>account(...a))
const samples=structuredClone([seed[0],account(2,'buzz.example','Buzz Daily','Gossip, Drama'),seed[7],seed[2],account(3,'trend_example','Trending Now','Clickbait'),seed[5],seed[8],seed[3]])
// Keep matching local and deterministic. Never infer a negative verdict from a name.
const normalizeTopic=s=>s.normalize('NFKC').toLowerCase().trim().replace(/^[@#]/,'').replace(/[._\s-]+/g,' ').trim()
const compact=s=>normalizeTopic(s).replaceAll(' ','')
const synonyms=new Map()
for(const group of [
 ['AI','A.I.','artificial intelligence ai','ai artificial intelligence','Artificial intelligence','Artificial intelligence (AI)','AI (Artificial Intelligence)'],
 ['Football','Soccer','Mpira wa miguu','Soka'],['Gossip','Udaku'],['Sports','Michezo'],['News','Habari'],['Music','Muziki'],['Books','Reading','Vitabu'],['Technology','Tech','Teknolojia'],['Technology','Tech'],['Data analytics','Data analysis'],
 ['Books','Reading'],['Gaming','Video games'],['EA FC','EA Sports FC','EAFC']
])for(const t of group)synonyms.set(normalizeTopic(t),normalizeTopic(group[0]))
const keyOf=s=>synonyms.get(normalizeTopic(s))||normalizeTopic(s)
const knownTopics=new Map()
function register(tags,handles){
 for(const h of handles.split(' '))knownTopics.set(h,split(tags).map(keyOf))
}
register('Gossip','udakuspecial')
register('Football,Sports','simbasctanzania')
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
 if(cached&&cached.original===a.t&&cached.h===a.h&&cached.name===a.name&&cached.category===a.category)return cached
 const tags=new Set([...split(a.t||''),...split(directory.get(a.id)||'')].map(keyOf)),phrases=[]
 const inferred=new Set(split(directory.get(a.id)||'').map(keyOf))
 for(const label of [a.h,a.name,a.category||""]){
  const id=compact(label)
  const phrase=' '+words(label).join(' ')+' ';phrases.push(phrase)
  for(const [term,topic] of phrasesToMatch)if(phrase.includes(term))inferred.add(topic)
  for(const t of knownTopics.get(id)||[])inferred.add(t)
  const tokens=phrase.trim().split(" ")
  for(const word of tokens)if(word.length>=3||word==='ai')inferred.add(keyOf(word))
  if(tokens.some(word=>['openai','chatgpt','claudeai','anthropic','geminiapp','googlegemini'].includes(word)))inferred.add('ai')
  if(['machinelearning','generativeai','genai','aitools','deeplearning','largelanguagemodels','artificialintelligence'].includes(id))inferred.add('ai')
 }
 for(const t of [...inferred,a.h,a.name])for(const parent of parents.get(compact(t))||[])inferred.add(parent)
 const record={tags,inferred,original:a.t,h:a.h,name:a.name,category:a.category,phrases}
 memo.set(a,record)
 return record
}
function match(a,terms){
 const e=evidence(a)
 return terms.filter(t=>{
  const [key,clean,phrase]=prefInfo(t)
  return key&&(e.tags.has(key)||e.inferred.has(key)||clean===compact(a.h)||clean===compact(a.name)||phrase&&e.phrases.some(s=>s.includes(phrase)))
 })
}
function assess(a,pref){
 const tags=evidence(a).tags,y=match(a,pref.yes),n=match(a,pref.no)
 const both=!!(y.length&&n.length),direct=t=>tags.has(keyOf(t))
 const auto=!both&&y.some(direct),off=!both&&n.some(direct)
 const label=both?'Review':auto?'Matched':off?'Off topic':y.length?'Likely match':n.length?'Likely off topic':tags.size?'Review':'Unknown'
 const describe=t=>t+(direct(t)?' (confirmed)':' (likely)')
 const reason=[y.length?'More of · '+y.map(describe).join(', '):'',n.length?'Less of · '+n.map(describe).join(', '):''].filter(Boolean).join(' · ')
 return {y,n,both,auto,off,label,reason}
}
function verdict(a){
 if(data.locks[a.id])return 'Protected'
 const m=assess(a,rules(data,a.p))
 return m.auto?'Keep':m.off?'Unfollow':'Review'
}
const safe=a=>!!data.locks[a.id]||assess(a,rules(data,a.p)).auto
function classifiedText(n,k){return fmt(k)+' of '+fmt(n)+' classified'}
function sufficient(n,k){return n>0&&k*5>=n*3}
function alignmentText(s){
 const n=s.total,k=s.classified??(s.coverage==null?null:Math.round(n*s.coverage/100))
 return sufficient(n,s.classified)&&s.score!=null?percent(s.score)+' aligned':k==null?'Classification unavailable':classifiedText(n,k)
}

// Topic directory revision 4.1. Only positive preferences expand to related concepts.
const relationships={
 'AI':['llm','deep learning','machine learning','generative ai','neural networks','robotics','nlp','computer vision','genai','tensorflow','pytorch'],
 'Data analytics':['sql','excel','power bi','tableau','python','statistics','data science','data visualization','power query','pandas'],
 'Football':['soccer','premier league','uefa','fifa','laliga','champions league','manchester united','football tactics'],
 'Gaming':['xbox','playstation','esports','ea fc','easportsfc','gameplay'],
 'Technology':['programming','coding','software development','apple','google','microsoft','github','gadgets','iphone','android'],
 'Books':['authors','literature','book reviews','fiction','novels','bookstagram','booktok','publishing'],
 'Entrepreneurship':['startups','startup','marketing','leadership','founders','business','business strategy'],
 'Fitness':['workouts','running','yoga','sport training'], 'Photography':['street photography','photographer','portraits']
}
const extra=[
 [0,'simbasctanzania','Simba Sports Club','Football, Sports'],[0,'rayvanny','Rayvanny','Music'],[0,'diamondplatnumz','Diamond Platnumz','Music'],[0,'wasafifm','Wasafi FM','Music, Entertainment'],
 [0,'openai','OpenAI','AI, Technology'],[3,'AnthropicAI','Anthropic','AI, Research'],[3,'GoogleAI','Google AI','AI, Research'],[3,'huggingface','Hugging Face','AI, Technology'],
 [0,'bbcnews','BBC News','News'],[0,'bbcswahili','BBC Swahili','News, Education'],[0,'millardayo','Millard Ayo','News, Entertainment'],[0,'cloudsfmtz','Clouds FM','Music, Entertainment'],[0,'azamtvtz','Azam TV','Football, Sports'],[0,'simsc','Simba SC','Football'],[0,'yangasc','Young Africans SC','Football'],[0,'n.tanzania','Tanzania','Travel'],[0,'cnnafrica','CNN Africa','News'],[0,'natgeoafrica','National Geographic Africa','Nature, Photography'],[3,'AfricaCDC','Africa CDC','Health, Science'],[3,'WorldBankAfrica','World Bank Africa','Data analytics, Research'],[3,'BBCAfrica','BBC Africa','News'],[3,'MicrosoftPowerBI','Microsoft Power BI','Data analytics, Technology'],[3,'freeCodeCamp','freeCodeCamp','Programming, Education'],[0,'marquesbrownlee','Marques Brownlee','Technology'],[0,'chrisburkard','Chris Burkard','Photography, Travel'],[0,'jamesclear','James Clear','Books, Personal development'],[0,'serenawilliams','Serena Williams','Sports, Fitness'],[3,'satyanadella','Satya Nadella','Leadership, Technology'],[3,'sama','Sam Altman','AI, Entrepreneurship'],[3,'ylecun','Yann LeCun','AI, Research'],[3,'karpathy','Andrej Karpathy','AI, Education'],[3,'jack','Jack Dorsey','Entrepreneurship, Technology'],[0,'duolingo','Duolingo','Education'],[2,'natgeo','National Geographic','Travel, Photography'],[1,'natgeotravel','National Geographic Travel','Travel']
]
for(const a of extra.filter(x=>!['simsc','n.tanzania','marquesbrownlee'].includes(x[1]))){
 const c=account(...a)
 if(!directory.has(c.id)){directory.set(c.id,c.t);seed.push(c)}
}
for(const [h,name,t] of [
 ['chatgpt','ChatGPT','AI, Technology'],['claudeai','Claude','AI'],['googlegemini','Google Gemini','AI'],['googledeepmind','Google DeepMind','AI, Science'],['microsoftcopilot','Microsoft Copilot','AI'],['anthropicai','Anthropic','AI'],['datacamp','DataCamp','Data analytics, Education'],['tableau','Tableau','Data analytics'],['microsoft','Microsoft','Technology'],['google','Google','Technology'],['github','GitHub','Technology, Programming'],['freecodecamp','freeCodeCamp','Programming, Education'],['premierleague','Premier League','Football'],['skysportsfootball','Sky Sports Football','Football'],['championsleague','Champions League','Football'],['fabriziorom','Fabrizio Romano','Football'],['easportsfc','EA Sports FC','Football, Gaming'],['playstation','PlayStation','Gaming'],['goodreads','Goodreads','Books']
 ]){
 const a=account(0,h,name,t)
 if(!directory.has(a.id))directory.set(a.id,t)
}
const byId=new Map(seed.map(x=>[x.id,x]))
for(const [id,t] of directory)if(id.startsWith('0-')&&!byId.has(id)){
 const h=id.slice(2);byId.set(id,account(0,h,({chatgpt:'ChatGPT',claudeai:'Claude',googlegemini:'Google Gemini',googledeepmind:'Google DeepMind'})[h]||h,t))
}
const phrasesToMatch=Object.entries(relationships).flatMap(([topic,terms])=>terms.filter(t=>t.includes(' ')).map(t=>[' '+t+' ',keyOf(topic)]))
const parents=new Map()
for(const [topic,terms] of Object.entries(relationships))for(const term of terms){
 const k=compact(term)
 if(!parents.has(k))parents.set(k,[])
 parents.get(k).push(keyOf(topic))
}
const normCache=new Map()
function prefInfo(t){
 if(!normCache.has(t))normCache.set(t,[keyOf(t),compact(t),words(t).length?' '+words(t).join(' ')+' ':''])
 return normCache.get(t)
}
const fmt=n=>n==null?'—':n.toLocaleString()
const following=()=>data.mine
const igAccounts=()=>data.mine.filter(x=>x.p===0)
const dayKey=(time=Date.now())=>{const d=new Date(time);return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
const pct=(n,total)=>total?Math.round(n*100/total):null
const percent=n=>n==null?'—':n+'%'
function makeIndex(d){
 const map=new Map(),queue=new Set(d.queue),fans=new Set(d.followers||[]),pos=new Map(),prior=new Set(d.lastDiff?.added||[])
 const counts={yes:0,no:0,likelyYes:0,likelyNo:0,conflicts:0,unknown:0,neutral:0,manual:0,kept:0,later:0,queue:0,done:0,mutual:0},topics=new Map(),pending=[],current=[]
 for(const a of d.mine){
  const pref=d.rules?.[a.p]||d,m=assess(a,pref),{y,n,auto}=m,h=d.history[a.id]?.decision
  const manual=!!d.locks[a.id],protectedNow=manual||auto
  const active=h!=='Unfollowed',blocked=protectedNow||h==='Kept'||!active
  const queued=!blocked&&queue.has(a.id),mutual=a.p===0&&fans.has(a.h.toLowerCase())
  const tags=split(a.t||directory.get(a.id)||a.category||'')
  const status=!active?'Removed':manual?'Protected':auto?'Matched':h==='Kept'?'Kept':queued?'Queued':h==='Later'?'Later':m.label
  const reason=manual?'You protected this account.':m.reason+(m.both?' · Review both preferences.':!auto&&!m.off&&m.reason?' · Confirm the suggested topic before deciding.':'')||(tags.length?'No preference matches these topics.':'No reliable topic yet. Check the profile before deciding.')
  const strength=manual?'Manual':m.both?'Overlapping preferences':auto||m.off?'Saved topic or exact directory entry':m.reason?'Name, handle or category':tags.length?'Tagged':'Insufficient evidence'
  const x={a,y,n,conflict:m.both,active,blocked,queued,mutual,status,reason,strength,tags,protectedNow,fresh:prior.has(a.id),search:[a.name,a.h,a.category||"",...tags,...y,...n].join(' ').toLowerCase()}
  map.set(a.id,x)
  if(!active)continue
  current.push(x)
  if(mutual)counts.mutual++
  if(manual)counts.manual++
  else if(auto)counts.yes++
  else if(m.both)counts.conflicts++
  else if(m.off)counts.no++
  else if(y.length)counts.likelyYes++
  else if(n.length)counts.likelyNo++
  else if(evidence(a).tags.size)counts.neutral++
  else counts.unknown++
  if(h==='Kept'&&!protectedNow)counts.kept++
  if(queued)counts.queue++
  else if(!blocked){pending.push(x);if(h==='Later')counts.later++}
  if(auto&&!manual){const t=y[0];topics.set(t,(topics.get(t)||0)+1)}
  if(h==='Kept'||h==='Followed')for(const t of tags)pos.set(keyOf(t),(pos.get(keyOf(t))||0)+1)
 }
 counts.done=d.mine.filter(a=>d.locks[a.id]||['Kept','Unfollowed'].includes(d.history[a.id]?.decision)).length
 const total=current.length,classified=total-counts.unknown,score=sufficient(total,classified)?pct(counts.yes,counts.yes+counts.no):null,coverage=pct(classified,total)
 return {map,counts,current,pending,topics,pos,total,classified,score,coverage}
}

