// Run with node priority1.cjs. Simulates rendering, without touching browser storage.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const read=k=>fs.readFileSync((fs.existsSync('web/topics.js')?'web/':__dirname+'/')+k+'.js','utf8')
const text=`celebrity.gossip.example
drama.daily.example
clickbait.central.example
gossip.queen.example
football.example
fiction.gossip.example
apple.pie.example
mariam.example
juma.example
neema.example
baraka.example
asha.example`
async function test(){
 let rows
 const worker=vm.createContext({postMessage:r=>rows=r})
 vm.runInContext(read('reader'),worker)
 await worker.onmessage({data:{files:[],text,p:0}})
 assert.equal(rows.records.length,12)
 const context=vm.createContext({assert,rows,console,structuredClone,crypto,clearInterval,matchMedia:()=>({}),document:{getElementById:()=>null},main:{},body:{},dt:{},err:{},dlg:{open:true,showModal(){},close(){}},shareImage:{},poster:{getContext:()=>new Proxy({createLinearGradient:()=>({addColorStop(){}}),fillText:t=>context.drawn.push(t)},{get:(o,k)=>o[k]||(()=>{})}),toBlob(){}},drawn:[]})
 const src=['model','topics','storage','imports','clean','explore','center','sync','studio','counts','transfer','app'].map(read).join('\n').split('\nboot().then')[0]
 vm.runInContext(src+`
 persist=notify=paint=()=>{}
 active='qa';profiles=[{id:active,label:'Acceptance'}];data=fresh('Acceptance')
 data.yes=['Data analytics','Football','Technology','Books']
 data.no=['Gossip','Clickbait','Drama']
 rebuild()
 preview={p:0,r:rows,added:rows.records.map(a=>a.h),gone:[],confirmed:[]}
 commitImport()
 assert.equal(dt.textContent,'Suggested topics')
 assert.equal(pickedIdeas.size,0)
 const expected=[...Array(4).fill('Likely off topic'),'Likely match','Review','Likely match',...Array(5).fill('Unknown')]
 for(const [i,x] of idx.current.entries()){
  console.log(x.a.h,x.status,x.reason)
  assert.equal(x.status,expected[i]);assert(!x.protectedNow&&!x.queued&&!x.blocked)
 }
 assert.match(idx.current[5].reason,/Books.*Gossip/)
 assert.equal(idx.pending.length,12);assert.equal(data.queue.length,0)
 const m=measure(data,idx)
 assert.equal(m.health,null);assert.equal(idx.score,null)
 const check=t=>{assert.match(t,/7 of 12 classified/);assert.doesNotMatch(t,/\\d+% aligned|\\/ 100|Health out of 100/i)}
 home();check(main.innerHTML);assert.doesNotMatch(main.innerHTML,/Account sync|Connect accounts/);assert.match(main.innerHTML,/Manual/)
 insights();check(main.innerHTML)
 showFeedTimeline();check(body.innerHTML)
 shareCard();check(drawn.join(' '))
 console.log('PASS 12 handles, reasons, queue, protection, home, insights, timeline, share card. Resolved:',idx.counts.done)
 confirmGuess('0-football.example');assert(idx.map.get('0-football.example').protectedNow)
 undo();assert(!idx.map.get('0-football.example').protectedNow)
 data.mine=Array.from({length:56},(_,i)=>account(0,'football.'+i,'Football',''));rebuild();topicIdeas()
 assert.equal(proposals.length,56);selectIdeas(0);ideaPage(2);assert.equal(pickedIdeas.size,56);assert.match(body.innerHTML,/51–56 of 56/)
 acceptIdeas(true);assert.equal(idx.counts.yes,56)
 undo();assert.equal(idx.counts.yes,0)
 data.mine=['Fiona Apple','Excel Gym','Fiction Gossip Daily','CLICKBAIT Daily','Gossip'].map((name,i)=>account(0,'test'+i,name,''))
 rebuild();assert.equal(idx.counts.yes,0);assert.equal(idx.counts.likelyYes,2);assert.equal(idx.counts.conflicts,1);assert.equal(idx.counts.likelyNo,2)
 data.mine[2].t='Books';rebuild();assert.equal(idx.current[2].status,'Review')
 data.locks[data.mine[2].id]=true;rebuild();assert.equal(idx.current[2].status,'Protected')
 data.mine=[account(0,'goodreads','Goodreads',''),account(0,'testoff','Test','Gossip'),account(0,'sport','football',''),account(0,'u','U',''),account(0,'v','V','')]
 rebuild();assert.equal(idx.score,50);assert.equal(idx.classified,3);assert.equal(measure(data,idx).health,53)
 data.mine[2].name='Test';rebuild();assert.equal(idx.score,null)
 assert(!sufficient(1000,599));assert(sufficient(1000,600))
 assert(!showHealth({n:12,unknown:9,health:78}))
 go=()=>{};seeGroup('Pending');assert.equal(data.filter.p,-1);seeGroup('Mutual');assert.equal(data.filter.p,0)
 console.log('PASS confirmation, undo, 56 suggestions, ambiguous names, overrides, directory, 59.9% and 60% boundary, confirmed-only alignment')
 `,context)
}
test().catch(e=>{console.error(e);process.exitCode=1})
