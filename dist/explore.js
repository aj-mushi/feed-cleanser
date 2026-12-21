const tzHandles=['bbcswahili','millardayo','cloudsfmtz','azamtvtz','yangasc']
const africaHandles=['cnnafrica','natgeoafrica','africacdc','worldbankafrica','bbcafrica']
const personalHandles=['mkbhd','chrisburkard','jamesclear','serenawilliams','billgates','andrewyng','paulg','zuck','ylecun','satyanadella','sama','karpathy','jack','millardayo']
function locationInfo(a){
 const h=a.h.toLowerCase(),tz=tzHandles.includes(h),africa=tz||africaHandles.includes(h)
 return {tz,africa,lang:tz?'Swahili':'English',person:personalHandles.includes(h)}
}
function weights(p=-1){
 const source=rules(data,p),rows=idx.current.filter(x=>(p<0?!data.rules?.[x.a.p]:x.a.p===p)&&x.y.length)
 const list=source.yes.map(t=>Number(source.targets[t])||0),sum=list.reduce((a,b)=>a+b,0)
 return source.yes.map((t,i)=>({t,w:sum?list[i]*100/sum:100/list.length,actual:100*rows.filter(x=>x.y[0]===t).length/(rows.length||1)}))
}
let weightP=-1
function editTargets(p=-1){
 weightP=p
 modal(p<0?'Workspace mix':platforms[p]+' mix',`<p>Set a relative weight for each topic. Weights scale to 100%. Your first matching topic counts toward your current mix.</p>${weights(p).map(({t,w,actual},i)=>`<label>${esc(t)} · ${Math.round(actual)}% currently<input type=number min=0 max=100 step=any id="target${i}" value="${Math.round(w*10)/10}"></label>`).join('')||'<small>Add More of topics first.</small>'}<button class=primary onclick="saveWeights()">Save target mix</button>`)
}
function saveWeights(){
 const source=rules(data,weightP),vals=source.yes.map((t,i)=>[t,+$('target'+i).value])
 if(vals.some(([,n])=>n<0||n>100)||!vals.some(([,n])=>n>0))return fail('Use values between 0 and 100 with at least one positive weight.')
 remember('Target mix')
 if(weightP<0)data.targets=Object.fromEntries(vals)
 else (data.rules??={})[weightP]={yes:[...source.yes],no:[...source.no],targets:Object.fromEntries(vals)};save()
}
let discovery={filter:'Top matches',p:-1,q:''}
const discoveryOptions=['Top matches','All topics','Tanzania','Africa','International','English','Swahili','Educational','Experts','Public figures','New to you']
function discover(){
 main.innerHTML=intro('Discover','<button onclick="editTargets(discovery.p)">Target mix</button>')+
 `<div class="line wrap tools"><input class=grow type=search aria-label="Search creators" placeholder="Topic or creator" value="${esc(discovery.q)}" oninput="discovery.q=this.value;recommend()"><select aria-label="Discovery filter" onchange="discovery.filter=this.value;recommend()">${opts(discoveryOptions,discovery.filter)}</select><select aria-label="Network" onchange="discovery.p=this.selectedIndex-1;recommend()">${opts(['All platforms',...platforms],platforms[discovery.p]||'All platforms')}</select></div>
 <p class=reduced>Ranked by your topics, gaps in your target mix and accounts you keep. Directory labels are approximate. Check the profile before following.</p>
 <div id=results class=hint></div>`
 recommend()
}
function recommend(){
 const mixes=platforms.map((_,p)=>weights(p)),q=discovery.q.trim().toLowerCase(),items=[]
 for(const a of seed){
  if(idx.map.has(a.id)||data.history[a.id]||discovery.p>=0&&a.p!==discovery.p)continue
  const w=mixes[a.p],pref=rules(data,a.p),loc=locationInfo(a),y=match(a,pref.yes,true),n=match(a,pref.no,false)
  if(![a.name,a.h,a.t,...y].join(' ').toLowerCase().includes(q.replace(/^@/,'')))continue
  if(!y.length&&n.length)continue
  const options=[y.length||q,true,loc.tz,loc.africa,!loc.africa,loc.lang==='English',loc.lang==='Swahili',/Education|Science|analytics|Research/.test(a.t),['andrewyng','karpathy','ylecun','paulg','chrisburkard','mkbhd','jamesclear'].includes(a.h.toLowerCase()),loc.person,!idx.pos.has(keyOf(split(a.t)[0]))]
  if(!options[discoveryOptions.indexOf(discovery.filter)])continue
  const gaps=w.filter(x=>y.includes(x.t)).sort((a,b)=>b.w-b.actual-a.w+a.actual)
  const boost=split(a.t).reduce((sum,t)=>sum+Math.min(5,idx.pos.get(keyOf(t))||0),0)
  const gap=gaps.find(x=>x.w>x.actual)
  items.push({a,score:y.length*10+(gap?gap.w-gap.actual:0)+boost,why:gap?'Below target · '+gap.t:y.length?'Matches '+y.join(', '):boost?'Similar to a topic you kept':a.t})
 }
 const term=discovery.q.trim()||weights(discovery.p).sort((a,b)=>b.w-b.actual-a.w+a.actual)[0]?.t||'Education'
 results.innerHTML=`<div class=discoverGrid>${items.sort((a,b)=>b.score-a.score).map(({a,why})=>`<div class=card><div class=line>${avatar(a)}<div class=grow><b class=clip>${esc(a.name)}</b><small class=clip>@${a.h}</small></div>${icon(a.p)}</div><small>${esc(why)}</small><button onclick="creator('${a.id}')">View profile</button></div>`).join('')}</div>${items.length?'':empty('No directory matches','Try All topics or search a platform below.')}
 <div class="card hint" style="margin-top:16px"><h3>Find emerging creators</h3><p class=hint>Search for “${esc(term)}” on a platform. This sends the query to the selected service.</p><div class="line wrap hint">${['https://www.instagram.com/explore/search/keyword/?q=','https://www.threads.com/search?q=','https://www.tiktok.com/search/user?q=','https://x.com/search?f=user&q='].map((url,p)=>`<a href="${url+encodeURIComponent(term)}" target=_blank rel=noreferrer>${icon(p)}${platforms[p]}</a>`).join('')}</div></div>`
}
function creator(id){
 const a=byId.get(id)
 modal(a.name,`<p>@${a.h} · ${esc(a.t)}</p>${profileLink(a)}<small>Follow on the platform first. Your choice here updates the local list.</small><div class=pair><button onclick="discoveryDecision('${id}',false)">Skip</button><button class=primary onclick="discoveryDecision('${id}',true)">I followed</button></div>`)
}
function discoveryDecision(id,yes){
 const a=byId.get(id);remember('Discovery')
 if(yes&&!idx.map.has(id)){if(a.p===0&&!data.instagram)data.instagram={start:igAccounts().length};data.mine.push({...a})}
 data.history[id]={...a,decision:yes?'Followed':'Skipped',at:Date.now()};logEvent(data.history[id].decision,[id]);save()
}
function weekly(){
 const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return {date:dayKey(d),label:d.toLocaleDateString('en',{weekday:'short'}),n:0}})
 for(const e of data.events){const d=days.find(x=>x.date===dayKey(e.ts));if(d&&['Keep','Protect','Unfollowed','Followed','Later'].includes(e.label))d.n+=e.ids.length}
 const max=Math.max(1,...days.map(d=>d.n))
 return `<div class=card><h2>Weekly activity</h2><div class=chart>${days.map(d=>`<div><small>${d.n}</small><i style="height:${Math.max(2,d.n/max*75)}px"></i><small>${d.label}</small></div>`).join('')}</div><small>Review decisions and recorded follows or unfollows by day.</small></div>`
}
function insights(){
 const last=data.lastDiff,months=Object.entries(data.audits).sort().reverse()
 main.innerHTML=intro('Insights','<button class=primary onclick="shareCard()">Share card</button>')+`<div class=columns><div class=stack>${snapshotCard()}${weekly()}
 <div class=card><div class=spread><h2>Monthly snapshots</h2><button class=subtle onclick="refreshMonth()">Update</button></div>${months.map(([m,s])=>`<div class="spread stat"><strong>${esc(m)}</strong><small>${fmt(s.total)} following · ${percent(s.score)} aligned</small></div>`).join('')}<small class=hint>Saved on your first visit each month. Update to capture this month’s latest totals.</small></div>
 <div class=card><div class=spread><h2>Activity</h2>${undoState?'<button onclick="undo()">Undo last change</button>':''}</div>
 ${data.events.slice(0,12).map(e=>`<div class="spread stat"><span>${esc(e.label)} ${e.ids.length||''}</span><small>${formatDate(e.ts)}</small></div>`).join('')||'<p class=hint>No recent activity.</p>'}
 <button class="wide hint" onclick="historyDialog()">Review decisions</button></div></div>
 <div class=stack>${mixCard()}
 <div class=card><div class=spread><h2>Current vs target</h2><button class=subtle onclick="editTargets()">Adjust</button></div>
 ${weights().map(({t,w,actual})=>`<div class="spread stat"><b>${esc(t)}</b><small>${Math.round(actual)}% / ${Math.round(w)}%</small></div><div class=track><i style="width:${actual}%;background:#13b58b"></i></div>`).join('')}<small class=hint>Workspace defaults only. Custom platforms have their own target mix. Feed impressions can vary.</small></div>
 <div class=card><h2>Instagram connections</h2><p class=hint>${data.followers?fmt(idx.counts.mutual)+' mutual · '+fmt(idx.current.filter(x=>x.a.p===0&&!x.mutual).length)+' following only · '+fmt(data.followers.length-idx.counts.mutual)+' followers only':'Import followers and following together to compare connections.'}</p>
 <details><summary>Pending requests (${data.requests?.length??'—'})</summary><small>${data.requests?.map(x=>'@'+esc(x)).join(', ')||'Include pending requests JSON in your export.'}</small></details><button onclick="connectionList()">Compare accounts</button></div>
 <div class=card><h2>Export changes</h2>${last?`<p class=hint>${platforms[last.p]} · ${last.full?'Complete comparison':'Merged list'} · ${last.added.length} added</p>${last.full?`<details><summary>${last.removed.length} absent · ${last.confirmed.length} match your log</summary><small>${last.removed.map(x=>'@'+esc(x)).join(', ')||'No missing accounts'}</small></details><small>Absence alone cannot establish why a handle disappeared.</small>`:'<small>Compare a full new export to identify missing accounts.</small>'}`:'<p class=hint>Import a new export to compare lists.</p>'}<div class=hint>${importBtn}</div></div></div></div>`
}
function connectionList(){
 if(!data.followers)return modal('Compare accounts','<p>Include the complete Instagram followers JSON in your import.</p>'+importBtn)
 const ids=new Set(idx.current.filter(x=>x.a.p===0).map(x=>x.a.h.toLowerCase()))
 modal('Instagram connections',`<button onclick="seeGroup('Mutual')">View mutuals</button><button onclick="seeGroup('Not mutual')">View following only</button><details><summary>Followers only</summary><small>${data.followers.filter(h=>!ids.has(h)).map(h=>'@'+esc(h)).join(', ')||'None'}</small></details>`)
}
function seeGroup(t){resetFilters();data.filter.type=t;data.filter.p=0;go(1)}
function historyDialog(limit=50){
 const items=Object.values(data.history).filter(validAccount).reverse()
 modal('Decisions',`<p>Clearing a decision affects this app only.</p>${items.slice(0,limit).map(a=>`<div class=spread><span class=clip>@${a.h}<small>${esc(a.decision)} · ${platforms[a.p]}</small></span><button onclick="undoDecision('${a.id}')">Clear</button></div>`).join('')||'No decisions yet.'}${items.length>limit?`<button onclick="historyDialog(${limit+50})">Load more</button>`:''}`)
}
function refreshMonth(){data.audits[dayKey().slice(0,7)]=snapshotData();save();notify('Monthly snapshot updated')}
function shareCard(){
 const c=igNumbers()
 modal('Share progress',`<canvas id=poster width=1000 height=710 style="width:100%;border-radius:17px"></canvas><small>Only these totals and the date are included. No handles or profile names.</small><button id=shareImage class=primary disabled>Share or save image</button>`)
 const g=poster.getContext('2d'),bg=g.createLinearGradient(0,0,1000,710)
 bg.addColorStop(0,'#102336');bg.addColorStop(1,'#076854');g.fillStyle=bg;g.fillRect(0,0,1000,710)
 const put=(s,x,y,n=35,col='white')=>{g.font='bold '+n+'px Arial';g.fillStyle=col;g.fillText(s,x,y,900-x+60)}
 put('FEED CLEANSER    /    '+dayKey(),60,80,28,'#93f1cb')
 put(data.demo?'Demo cleanup':'My Instagram cleanup',60,182,65)
 ;['','Before','Current'].forEach((s,i)=>put(s,60+i*315,273,29,'#93f1cb'))
 ;[['Followers',fmt(c.followers),fmt(c.now)],['Following',fmt(c.before),fmt(c.after)]].forEach((r,j)=>r.forEach((s,i)=>put(s,60+i*315,350+j*80,39)))
 put(c.source+' following · '+igChange().minus+' logged unfollows',60,525,32,'#aaf8d7')
 put('Your feed. Your rules. Your focus.',60,638,39)
 const btn=shareImage
 poster.toBlob(blob=>{if(!blob)return;btn.disabled=false;btn.onclick=async()=>{const file=new File([blob],'Feed-Cleanser.png',{type:'image/png'});try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});else download(blob,file.name)}catch(e){if(e.name!=='AbortError')download(blob,file.name)}}})
}
