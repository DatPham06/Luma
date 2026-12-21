const assert=require('node:assert/strict'),fs=require('node:fs');
const vm=require('node:vm');
const read=f=>fs.readFileSync('dist/'+f,'utf8');
const script=JSON.parse(read('Luma.scriptable')).script;
assert.equal(script,read('Luma.js'));
const live=read('Luma-update.json'),packet=JSON.parse(live);
const AsyncFunction=(async()=>{}).constructor;
const Data={fromString:s=>({getBytes:()=>Buffer.from(s)}),fromBase64String:s=>({getBytes:()=>Buffer.from(s,'base64')})};
const previous=script.replace("const bundledVersion='"+packet.version+"';","const bundledVersion='0.0.0';");
async function testAudio(enabled,support=true){
  const actions={},events={},audio={type:'auto'},session={setActionHandler(k,f){actions[k]=f}};
  const el=()=>({style:{},append(){},appendChild(){},setAttribute(){},removeAttribute(){}});
  const video={...el(),duration:120,volume:1,muted:false,paused:false,isConnected:true,currentTime:3,
    play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}};
  const player={isConnected:true,querySelector:()=>video,querySelectorAll:()=>[],matches:()=>false,
    getBoundingClientRect:()=>({height:0})};
  const doc={
    documentElement:el(),createElement:el,getElementById:()=>player,
    querySelector:()=>null,querySelectorAll:()=>[video],
    addEventListener(name,fn){(events[name]??=[]).push(fn)},
    removeEventListener(name,fn){events[name]=events[name].filter(f=>f!==fn)}
  };
  const env={document:doc,window:{addEventListener(){}},location:new URL('https://m.youtube.com/watch?v=abcdefghijk'),
    URL,performance,setTimeout(){},clearTimeout(){},cancelAnimationFrame(){},
    MutationObserver:class{observe(){}disconnect(){}},navigator:support?{audioSession:audio,mediaSession:session}:{}};
  const fire=name=>events[name]?.forEach(fn=>fn({type:name,target:video}));
  const install=vm.runInNewContext('('+read('Filter.js')+')',env);
  assert(install('abcdefghijk','2:00',enabled));
  assert.equal(audio.type,enabled&&support?'playback':'auto');
  if(enabled&&support){
    assert.equal(session.playbackState,'playing');
    doc.hidden=true;fire('visibilitychange');
    video.currentTime+=3;fire('timeupdate');
    assert(env.window.__lumaAudioReport().progress);
    actions.pause();fire('pause');
    assert(video.paused&&env.window.__lumaAudioReport().paused);
    doc.hidden=false;fire('visibilitychange');assert(video.paused);
    video.muted=true;await actions.play();assert(video.paused&&video.muted);
    video.muted=false;await actions.play();assert(!video.paused);
    actions.pause();player.matches=()=>true;
    await actions.play();assert(video.paused&&video.muted);
  }else assert.deepEqual(actions,{});
  env.window.__lumaClose();
  assert(video.paused&&video.muted);assert.equal(audio.type,'auto');
  if(enabled&&support){assert.equal(actions.play,null);assert.equal(session.playbackState,'none')}
}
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
  await testAudio(false);await testAudio(true,false);await testAudio(true);
  console.log('PASS · audio opt-in, unsupported APIs, remote controls, mute, ad guard and cleanup');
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
