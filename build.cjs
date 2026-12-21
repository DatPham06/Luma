const fs=require('node:fs'),crypto=require('node:crypto'),assert=require('node:assert/strict');
process.chdir(__dirname);
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const src=f=>read('src/'+f);
const version=read('version.txt').trim();
assert.match(version,/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/);
if(process.env.GITHUB_REF_TYPE==='tag')assert.equal(process.env.GITHUB_REF_NAME,'v'+version);
const publicKey=crypto.createPublicKey({key:{kty:'OKP',crv:'Ed25519',x:read('key.txt').trim()},format:'jwk'});
const inject=(s,t,v)=>{assert(s.includes(t),t);return s.replace(t,()=>v)};
let home=inject(src('home.html'),'/*CSS*/',src('style.css'));
home=inject(home,'/*PICKS*/[]',JSON.stringify(JSON.parse(src('picks.json'))).replace(/</g,'\\u003c'));
home=inject(home,'/*APP*/',['search.js','preferences.js','feed.js','home.js'].map(src).join('\n'));
const filter=src('filter.js').trim();
let source=inject(src('runner.js'),"'__HTML__'",JSON.stringify(home));
source=inject(source,"'__FILTER__'",JSON.stringify(filter));
source=inject(source,'/*SEARCH*/',src('search.js'));
let script=inject(src('loader.js'),'__VERSION__',version);
script=inject(script,'__KEY__',Buffer.from(read('key.txt').trim(),'base64url').toString('base64'));
script=inject(script,'/*NACL*/',read('vendor/nacl-fast.min.js'));
script=inject(script,'/*BUILTIN*/',source);
const AsyncFunction=(async()=>{}).constructor;
new AsyncFunction('ota',source);
new AsyncFunction(script);
const message=Buffer.from('Luma/v1\n'+version+'\n'+source);
if(process.argv.includes('--sign')){
  const key=crypto.createPrivateKey({key:Buffer.from(fs.readFileSync(0,'utf8').trim(),'base64'),format:'der',type:'pkcs8'});
  const signature=crypto.sign(null,message,key);
  assert(crypto.verify(null,message,publicKey,signature),'Wrong signing key');
  fs.writeFileSync('release.sig',signature.toString('base64')+'\n');
}
const signature=read('release.sig').trim();
assert(crypto.verify(null,message,publicKey,Buffer.from(signature,'base64')),'Invalid release signature');
const config={always_run_in_app:true,icon:{color:'deep-purple',glyph:'play'},name:'Luma',script,share_sheet_inputs:[]};
fs.mkdirSync('dist',{recursive:true});
for(const [name,body] of Object.entries({
  'Luma.js':script,'Luma.scriptable':JSON.stringify(config,null,2),
  'Luma-update.json':JSON.stringify({version,source,signature}),
  'Home.html':home,'Filter.js':filter
}))fs.writeFileSync('dist/'+name,body);
console.log('Verified Luma',version,'·',Buffer.byteLength(script),'bytes');
