import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
const types={wasm:'application/wasm',gz:'application/octet-stream',txt:'text/plain',html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',png:'image/png',webmanifest:'application/manifest+json'}
const assets={}
const base=fs.existsSync('web/index.html')?'web':fileURLToPath(new URL('.',import.meta.url))
for(const f of fs.readdirSync(base)){
 const type=types[f.split('.').pop()]
 if(type&&f!=='phone.html')assets['/'+f]=[type,fs.readFileSync(base+'/'+f).toString('base64')]
}
fs.writeFileSync(process.argv[2]||'worker-bundle.mjs','const assets='+JSON.stringify(assets)+'\n'+fs.readFileSync(new URL('server.mjs',import.meta.url),'utf8'))
