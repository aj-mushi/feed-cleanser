const paths={
 Home:'M3 10L12 3l9 7v10H15v-7H9v7H3z',
 Clean:'M4 5h16M4 12h10M4 19h6 M14 18l2 2 5-6',
 Discover:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-3 5-5 3 3-5z',
 Insights:'M4 20V10m8 10V4m8 16v-7',
 Settings:'M3 6h5m4 0h9M3 18h10m4 0h4M8 3h4v6H8zM13 15h4v6h-4z',
 upload:'M12 16V3m-6 6 6-6 6 6M3 14v6h18v-6',user:'M20 21a8 7 0 0 0-16 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',chev:'M7 10l5 5 5-5',shield:'M12 2l8 4v6q0 6-8 10-8-4-8-10V6zM8 12l3 3 5-6',clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2'}
const svg=name=>`<svg viewBox="0 0 24 24" fill=none stroke=currentColor stroke-linecap=round stroke-linejoin=round stroke-width=1.9 aria-hidden=true><path d="${paths[name]}"/></svg>`
const tabs=['Home','Clean','Discover','Insights','Settings']
const $=id=>document.getElementById(id)
let page=0,timer,viewRows=[]
const validAccount=a=>a&&Number.isInteger(a.p)&&!!urls[a.p]&&/^[a-z0-9_][a-z0-9._]{0,29}$/i.test(a.h)
const formatDate=t=>t?new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'No import yet'
function modal(t,html){dt.textContent=t;body.innerHTML=html;err.textContent='';if(!dlg.open)dlg.showModal();dlg.scrollTop=0}
function fail(t){err.textContent=t}
function notify(t,ms=2800){notice.textContent=t;clearTimeout(timer);timer=setTimeout(()=>notice.textContent='',ms)}
function empty(t,n=''){return `<div class=empty><h3>${esc(t)}</h3><p>${esc(n)}</p></div>`}
function intro(title,action='',sub=''){return `<div class="spread intro"><div><h1>${title}</h1>${sub?'<p>'+sub+'</p>':''}</div>${action}</div>`}
const importBtn=`<button class=primary onclick="importer()">${svg('upload')} Import</button>`
const systemTheme=matchMedia('(prefers-color-scheme: dark)')
function theme(){document.documentElement.classList.toggle('dark',data.theme==='dark'||(data.theme==='auto'&&systemTheme.matches))}
systemTheme.onchange=()=>data&&theme()
function go(n){page=n;dlg.close();chosen.clear();paint();if(n===0)syncProfiles();window.scrollTo(0,0)}
function paint(){
 theme();dock.innerHTML=''
 bar.innerHTML=`<div class=brand><img src=icon.png alt="">Feed Cleanser</div><nav>${tabs.map((t,i)=>`<button class="${i===page?'active':''}" ${page===i?'aria-current=page':''} onclick="go(${i})">${svg(t)}${t}</button>`).join('')}</nav><button class=profile onclick="accountCenter()"><i></i><span>${esc(data.demo?'Demo profile':data.label)}</span>${svg('chev')}</button>`
 ;[home,clean,discover,insights,settings][page]()
}
function avatar(a){
 const n=[...a.h].reduce((v,x)=>v+x.charCodeAt(0),0)%6
 const src=imageSource(data.photos?.[a.id])||(data.showRemote?imageSource(a.photo):'')
 const picture=src?`<img alt="" src="${esc(src)}" loading=lazy referrerpolicy=no-referrer onerror="this.remove()">`:''
 return `<span class=avatar style="background:${['#ccefe6','#ffdfd3','#dadffc','#fae9bb','#e8dbff','#cde8fb'][n]}">${esc(a.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())}${picture}<i>${icon(a.p)}</i></span>`
}
function badge(x){
 const s=x.status,style=x.protectedNow?'blue':s==='Off topic'?'danger':s==='Queued'||s==='Later'?'amber':s==='Kept'?'good':''
 return `<span class="pill ${style}">${s}</span>`
}
function accountRow(x,pick=false){
 const a=x.a,id=a.id
 return `<div class=row>${pick&&!x.blocked&&!x.queued?`<input type=checkbox class=choose aria-label="Select @${a.h}" ${chosen.has(id)?'checked':''} onchange="toggle('${id}',this.checked)">`:''}${avatar(a)}<button class="name grow" onclick="inspect('${id}')"><span class=clip>${esc(a.name)}</span><small class=clip>@${esc(a.h)} · ${platforms[a.p]}${x.mutual?' · Mutual':''}</small></button>${badge(x)}<button onclick="inspect('${id}')">${x.blocked?'View':'Review'}</button></div>`
}
function igNumbers(){
 const c=data.instagram||{},d=igChange(),before=c.start??igAccounts().length
 return {before,after:Math.max(0,c.end==null?before+d.net:c.end+d.net-(c.offset||0)),followers:c.fans,now:c.now,source:c.end!=null&&d.net===(c.offset||0)?c.source||'Saved':'Estimated'}
}
function snapshotCard(){
 const c=igNumbers()
 const box=(label,b,a)=>`<section><small>${label}</small><strong class=big>${fmt(a)}</strong><small>Before ${fmt(b)} ${b!=null&&a!=null?`<span class="pill good">${a>b?'+':''}${fmt(a-b)}</span>`:''}</small></section>`
 return `<div class=card><div class=spread><div class=line>${icon(0)}<h2>Instagram log</h2></div><button class=subtle onclick="editCounts()">Edit counts</button></div><div class=scoregrid>${box('Followers',c.followers,c.now)}${box('Following',c.before,c.after)}</div><small>${esc(c.source)} following · ${igChange().minus} unfollowed in your log</small></div>`
}
function mixCard(){
 const c=idx.counts,total=idx.total
 const parts=[['Matches your interests',c.yes,'#11b68c'],['Manually protected',c.manual,'#639af5'],['Off topic',c.no,'#fa798a'],['Other topics',c.neutral,'#e9ad46'],['Unclassified',c.unknown,'#a2b1c4']]
 return `<div class=card><div class=spread><h2>Following mix</h2><button class=subtle onclick="explain()">${percent(idx.score)} aligned</button></div>
 <div class="track mosaic">${parts.filter(x=>x[1]).map(([l,n,b])=>`<i style="background:${b};flex:${n}"></i>`).join('')}</div>
 ${parts.map(([l,n,b])=>`<div class="spread stat"><span><i class=dot style="background:${b}"></i>${l}</span><strong>${fmt(n)}</strong></div>`).join('')}
 <small class=hint>${percent(idx.coverage)} classified · ${fmt(total)} current accounts</small></div>`
}
function explain(){
 modal('How your mix is calculated',`<p>Alignment is the share of matches among accounts with a positive or negative match. An account matching both stays protected. Manually protected and unknown accounts are excluded from alignment.</p><p>Coverage counts accounts with a topic or explicit protection. These numbers describe your list, not feed impressions.</p><p>${idx.counts.yes} aligned out of ${idx.counts.yes+idx.counts.no} scored. A dash means there is no evidence yet.</p>`)
}
function home(){
 const c=idx.counts,done=pct(c.done,data.mine.length)||0,left=idx.pending.length
 const lines=Array.from({length:20},(_,i)=>`<path d="M-40 ${210+i*6} C220 345 290 ${20+i*6} 480 ${140+i*6} S710 215 780 0"/>`).join('')
 const next=idx.pending.slice().sort((a,b)=>Number(b.status==='Off topic')-Number(a.status==='Off topic')).slice(0,4)
 main.innerHTML=intro('Your feed',importBtn,data.demo?'Sample feed · Explore or start your own.':!data.mine.length?'Count tracking · No list imported':fmt(idx.total)+' listed across '+new Set(idx.current.map(x=>x.a.p)).size+(new Set(idx.current.map(x=>x.a.p)).size===1?' platform':' platforms'))+
 `<div class=columns>${data.demo||!data.mine.length?`<section class="hero welcome"><div><span class=label>${data.demo?'Get started':'Your workspace'}</span><h2>${data.demo?'Make your feed yours':'Ready to review?'}</h2><p>${data.demo?'Pick your topics or track profile counts without a file.':'Import a following list to unlock cleanup. Profile counts work on their own.'}</p><div class="line wrap"><button onclick="startGuide()">Set up feed</button><button onclick="socialHub()">Connect accounts</button></div></div></section>`:''}
 ${countsPanel()}${data.mine.length?`<div class=hero><svg class=wave viewBox="0 0 720 280" preserveAspectRatio="none" stroke="#7ff1ca" stroke-opacity=".17" fill=none>${lines}</svg><div><span class=label>Cleanup progress</span><h2>${left?fmt(left)+' to review':c.queue?'Queue ready':'All caught up'}</h2>
 <p>${fmt(c.done)} of ${fmt(data.mine.length)} resolved${c.queue?' · '+c.queue+' queued':''}</p>
 <button onclick="${data.focus?.ids?.length?'resumeFocus()':left?'go(1)':c.queue?'queueDialog()':'go(2)'}">${data.focus?.ids?.length?'Resume focus':left?c.done?'Continue cleaning':'Start cleaning':c.queue?'Open queue':'Discover creators'}</button></div>
 <div class=ring><svg viewBox="0 0 120 120"><circle cx=60 cy=60 r=52 fill=none stroke="#ffffff26" stroke-width=10 /><circle cx=60 cy=60 r=52 fill=none stroke="#8ff4cb" stroke-width=10 stroke-linecap=round pathLength=100 stroke-dasharray="${done} 100"/></svg><div><strong>${done}%</strong><small>resolved</small></div></div></div>
 ${healthPanel()}`:''}
 ${networks()}
 <div class=stack><div class=card><div class=spread><h2>Up next</h2><button class=subtle onclick="go(1)">View all</button></div>${next.map(x=>accountRow(x)).join('')||empty('Review complete','Check your queue or discover new accounts.')}${c.queue?`<button class="wide good hint" onclick="queueDialog()">Review queue (${c.queue})</button>`:''}</div>
 <div class=card><div class=spread><h2>More of</h2><button class=subtle onclick="prefs()">Edit topics</button></div><div class=tagset>${chips(data.yes)}</div></div></div>
 <div class=stack>${data.instagram?snapshotCard():""}${mixCard()}<div class=card><div class=spread><h3>Last import</h3><small>${formatDate(data.lastImport)}</small></div><button class="wide hint" style="margin-top:15px" onclick="go(3)">View insights</button></div></div></div>`
}
const chips=a=>a.map(t=>`<span class="chip good">${esc(t)}</span>`).join('')||'<small>No topics selected</small>'
function settings(){
 main.innerHTML=intro('Settings',importBtn)+`<div class=columns><div class=stack>
 <div class=card><div class=spread><h2>Feed preferences</h2><button class=subtle onclick="prefs()">Edit tags</button></div><p class=hint>More of</p><div class="tagset hint">${chips(data.yes)}</div><p class=hint>Less of</p><div class="tagset hint">${chips(data.no).replaceAll('chip good','chip danger')}</div><button class="wide hint" style="margin-top:18px" onclick="editTargets()">Set target mix</button></div>
 <button onclick="startGuide()">Guided setup</button><div class=card><h2>Appearance</h2><div class=tabs style="margin-top:16px">${['auto','light','dark'].map((t,i)=>`<button class="${data.theme===t?'active':''}" onclick="data.theme='${t}';save()">${['System','Light','Dark'][i]}</button>`).join('')}</div></div>
 <div class=card><h2>Install on iPhone</h2><p class=hint>In Safari, tap Share, then Add to Home Screen. Open once online before using offline. Export a backup before switching browsers.</p></div></div>
 <div class=stack><div class="card stack"><h2>Profiles &amp; privacy</h2><button onclick="accountCenter()">${svg('user')} ${esc(data.label)} · Account center</button><button onclick="backupDialog()">Backup &amp; restore</button><button onclick="socialHub()">Account sync</button><small>Saved in this browser using ${db?'IndexedDB':'local storage'}. Clearing website data removes your lists. Each device has separate storage. Social actions happen manually on the platform.</small><button class=danger onclick="erase()">Delete this profile</button></div>
 <div class=card><h2>Feed Cleanser 7</h2><p class=hint>Your feed. Your rules. Your focus.</p><small class=hint>Local matching · Optional encrypted sync. Review unfollows manually on each platform.</small></div></div></div>`
}
boot().then(()=>{if(data)startConnections();if(location.search==='?sync=1'&&data){history.replaceState(null,'','/');cloudDialog()}})
