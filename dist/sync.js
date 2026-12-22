let vaultRev=''
async function cloudDialog(){
 if(reviewer)return modal('Reviewer mode','<p>Try the sample accounts here. Open your regular workspace for imports, backups and account settings.</p><a class=primary href="/">Open app</a>')
 if(liveSync)return modal('Automatic sync',`<b id=syncNote>${esc(liveSync.status)}</b><p>This workspace saves changes while this tab stays open. Return to Home to receive updates. Reopening the app requires unlocking sync again.</p><button onclick="endSync();dlg.close();notify('Automatic sync off')">Stop automatic sync</button>`)
 modal('Encrypted sync','<p id=sessionState>Checking sign-in…</p>')
 const marker=$('sessionState')
 try{
  const r=await fetch('/api/session',{cache:'no-store'})
  if(!marker.isConnected||!dlg.open)return
  if(r.status===401)return modal('Encrypted sync',`<p>Keep using this device as a guest or sign in with ChatGPT to move an encrypted workspace between devices.</p><a class=primary href="/signin-with-chatgpt?return_to=%2F%3Fsync%3D1" target="_top">Sign in with ChatGPT</a><button onclick="dlg.close()">Continue as guest</button><button onclick="backupDialog()">Use a backup file</button>`)
  if(!r.ok)throw Error()
  const s=await r.json()
  if(!s.signed||!marker.isConnected)throw Error()
  vaultRev=s.etag||'new'
  modal('Encrypted sync',`<small>Signed in · ${esc(s.email)}</small><div class=mini><b>${esc(data.label)}</b><small>Active device workspace</small></div>
  <p>${s.date?'Cloud copy from '+esc(new Date(s.date).toLocaleString()):'No cloud copy yet.'} Save one workspace at a time. Download creates a separate local copy.</p>
  <label>Sync passphrase<input type=password autocomplete=off id=phrase placeholder="At least 12 characters"></label>
  <small>Keep this passphrase safe. It cannot be recovered. </small><label class=line><input id=automatic type=checkbox>Sync changes while this tab is open</label><small>Enable on each device. Open Home to receive changes. A conflict pauses sync for review.</small>
  ${data.demo?'<small>Import your own list to enable saving.</small>':`<button class=primary onclick="transfer('PUT',this)">${s.date?'Replace cloud copy…':'Save encrypted copy'}</button>`}
  ${s.date?`<button onclick="transfer('GET',this)">Download to this device</button><button class=danger onclick="cloudRun('DELETE',this)">Delete cloud data…</button>`:''}
  <a href="/signout-with-chatgpt?return_to=%2F" target="_top">Sign out</a><small>Signing out leaves local workspaces on this device. Delete them separately in Settings.</small>`)
 }catch{if(marker.isConnected)modal('Device storage',`<p>Cloud sync is unavailable here. Use an encrypted file to move your workspace.</p><button onclick="backupDialog()">Backup &amp; restore</button>`)}
}
async function cloudRun(method,button){
 const pw=phrase.value,rev=vaultRev
 if(method!=='DELETE'&&pw.length<12)return fail('Use at least 12 characters.')
 if(method!=='GET'&&rev!=='new'&&!confirm(method==='DELETE'?'Permanently delete the encrypted cloud copy? Local lists stay on this device.':'Replace the previous cloud workspace with '+data.label+'? The old cloud copy will be lost.'))return
 const options={method,cache:'no-store',headers:{'X-Feed-Action':'workspace','X-Revision':rev}}
 const live=()=>dlg.open&&button.isConnected
 for(const b of body.querySelectorAll('button'))b.disabled=true
 try{
  if(method==='PUT'){
   options.body=await backup(false,true)
   if(!options.body)return
   if(options.body.size>16000000)return fail('Workspace exceeds 16 MB. Use an encrypted file backup.')
  }
  if(!live())return
  const res=await fetch('/api/vault',options)
  if(!live())return
  if(res.status===409)return fail('The cloud copy changed. Reopen Sync to check the latest version.')
  if(!res.ok)return fail('Sync unavailable. Check your connection and sign-in.')
  if(method==='GET'){
   const f=await res.blob()
   if(live())await backup(true,f)
   return
  }
  dlg.close();notify(method==='PUT'?'Encrypted workspace saved':'Cloud copy deleted')
 }catch{if(live())fail('Check your passphrase and connection. Local lists are unchanged.')}
 finally{if(live())for(const b of body.querySelectorAll('button'))b.disabled=false}
}
