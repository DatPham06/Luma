const assert=require('node:assert/strict'),fs=require('node:fs');
const read=f=>fs.readFileSync('dist/'+f,'utf8');
const script=JSON.parse(read('Luma.scriptable')).script;
assert.equal(script,read('Luma.js'));
const live=read('Luma-update.json'),packet=JSON.parse(live);
const AsyncFunction=(async()=>{}).constructor;
const Data={fromString:s=>({getBytes:()=>Buffer.from(s)}),fromBase64String:s=>({getBytes:()=>Buffer.from(s,'base64')})};
const previous=script.replace("const bundledVersion='"+packet.version+"';","const bundledVersion='0.0.0';");
const files=new Map([['Luma-library-v1.json','{"saved":[],"queries":["test"]}']]);
const FileManager={local:()=>({
  libraryDirectory:()=>'',documentsDirectory:()=>'',joinPath:(_,s)=>s,fileExists:p=>files.has(p),
  readString:p=>files.get(p),writeString:(p,s)=>files.set(p,s)
})};
async function session(code,body,commands=[]){
  let finish,events=[],closed=new Promise(r=>finish=r),done=false,ticks=0;
  class Request{
    constructor(url){assert.equal(url,'https://github.com/DatPham06/Luma/releases/latest/download/Luma-update.json')}
    async loadString(){if(!body)throw Error('offline');this.response={statusCode:200};return body}
  }
  class WebView{
    async loadHTML(html){assert(html.includes('Kiểm tra cập nhật'))}
    async evaluateJavaScript(js,cb){
      if(cb){
        await new Promise(r=>setImmediate(r));
        if(++ticks===1)return '{"type":"tick"}';
        if(commands.length)return JSON.stringify({type:commands.shift()});
        finish();return '{"type":"stop"}';
      }
      const m=js.match(/^window\.Luma\.(start|updateStatus)\((.*)\);true$/s);
      if(m)events.push(JSON.parse('['+m[2]+']').at(-1));
    }
    present(){return closed}
  }
  const run=new AsyncFunction('Data','WebView','Request','FileManager','Pasteboard','Script',code);
  await run(Data,WebView,Request,FileManager,{}, {complete(){done=true}});
  assert(done);return events;
}
(async()=>{
  const slot='Luma-ota-a.json';
  const tamper=JSON.stringify({...packet,source:packet.source+'\n// edited'});
  assert.match((await session(previous,tamper)).at(-1).message,/Không xác minh/);
  assert(!files.has(slot));
  await session(previous,JSON.stringify({...packet,version:'99.0.0'}));
  assert(!files.has(slot));
  const downloaded=await session(previous,live);
  assert.equal(downloaded[0].version,'0.0.0');assert.equal(files.get(slot),live);
  assert.match(downloaded.at(-1).message,/Đã tải/);
  assert.equal((await session(previous,null))[0].version,packet.version);
  assert.equal((await session(previous,tamper))[0].version,packet.version);
  assert.equal(files.get(slot),live);
  files.set(slot,tamper);
  assert.equal((await session(previous,null))[0].version,'0.0.0');
  files.set(slot,live);
  await session(previous,null,['restore']);
  assert.equal((await session(previous,live))[0].version,'0.0.0');
  assert.equal((await session(script,live,['update']))[0].version,packet.version);
  assert.equal(files.get('Luma-library-v1.json'),'{"saved":[],"queries":["test"]}');
  console.log('PASS · signed update, offline launch, tampering, rollback, manual check and library');
})().catch(e=>{console.error(e.message.slice(0,120),e.stack.split('\n').slice(-4));process.exitCode=1});
