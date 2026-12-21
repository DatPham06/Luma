// Luma cho Scriptable. Trình khởi động cung cấp ota.
const html = '__HTML__';
const filter = '__FILTER__';
/*SEARCH*/
const fm=FileManager.local();
const path=fm.joinPath(fm.documentsDirectory(),'Luma-library-v1.json');
let data=null;
try { if(fm.fileExists(path))data=JSON.parse(fm.readString(path)); }catch{}
const home=new WebView();
await home.loadHTML(html);
const tell=(name,...params)=>home.evaluateJavaScript('window.Luma.'+name+'('+params.map(v=>JSON.stringify(v)).join(',')+');true');
await tell('start',data,ota.status());
ota.ready=true;
let running=true;
const validID=s=>typeof s==='string' && /^[\w-]{11}$/.test(s);
// Chỉ listen() được trả kết quả vào WebView. Không gọi evaluateJavaScript
// chồng lên một lệnh đang đợi completion từ cùng cửa sổ.
const pending=new Set(),replies=[];
let updatePending=false;
function checkUpdate(){
  if(updatePending)return;
  updatePending=true;
  ota.check().finally(()=>{
    updatePending=false;
    if(running)replies.push(null);
  });
}
async function lookup(query,seq){
  if(typeof query!=='string'||!Number.isSafeInteger(seq))return;
  pending.add(seq);
  let items=[],msg='';
  try {
    const req=new Request('https://www.youtube.com/results?hl=vi&gl=VN&search_query='+encodeURIComponent(query.slice(0,256)));
    req.timeoutInterval=seq<0?12:8;
    req.headers={'Accept-Language':'vi-VN,vi;q=0.9','Accept':'text/html'};
    const body=await req.loadString();
    if(!running||!pending.has(seq))return;
    if(req.response.statusCode===429)msg='YouTube đang giới hạn lượt tìm. Vui lòng thử lại sau.';
    else if(req.response.statusCode!==200)msg='YouTube chưa trả kết quả. Hãy thử lại.';
    else{
      try{items=readResults(body)}
      catch{msg='Không đọc được trang kết quả YouTube. Thử lại hoặc dán liên kết video.'}
    }
  }catch{msg='Kết nối YouTube bị gián đoạn. Hãy kiểm tra mạng và thử lại.'}
  if(running&&pending.delete(seq))replies.push([seq,items,msg]);
}
async function watch(id,duration,background,resume,track){
  const player=new WebView();
  let ready=false;
  player.shouldAllowRequest=req=>{
    const url=String(req.url||'');
    if(/^https:\/\/(?:[a-z0-9-]+\.)*(?:doubleclick\.net|googlesyndication\.com|googleadservices\.com|googletagservices\.com)\//i.test(url))return false;
    if(/^https:\/\/(?:m|www)\.youtube\.com\/(?:pagead|api\/stats\/ads|get_midroll_info|ptracking\/ads)[/?]/.test(url))return false;
    if(/^https:\/\/(?:m|www)\.youtube\.com\/watch\?/.test(url))return !ready && url.includes('v='+id);
    if(/^(about:blank|blob:|data:)/.test(url))return true;
    return /^https:\/\/(?:[\w-]+\.)*(?:youtube\.com|youtube-nocookie\.com|ytimg\.com|googlevideo\.com|googleusercontent\.com|ggpht\.com|gstatic\.com|googleapis\.com)\//i.test(url);
  };
  try{
    const req=new Request('https://m.youtube.com/watch?v='+id+'&hl=vi&autoplay=0');
    req.timeoutInterval=20;
    await player.loadRequest(req);
    if(!running)return;
    ready=true;
    const args=JSON.stringify([id,duration,background,resume,track]);
    const info=await player.evaluateJavaScript('('+filter+')(...'+args+') && JSON.stringify([document.title.replace(/ - YouTube$/,""),document.querySelector("link[itemprop=name]")?.content||""])');
    if(!info)throw new Error('Chưa kích hoạt được bộ lọc');
    const [title,channel]=JSON.parse(info);
    await tell('opened','',title,channel);
    await player.present(true);
  }catch(e){
    if(running)await tell('opened','Không mở được trình phát có bộ lọc. Hãy thử lại.');
  }finally{
    try{
      const result=await player.evaluateJavaScript('(()=>{const count=window.__lumaClose?.()??-1;document.querySelectorAll("video,audio").forEach(v=>{v.muted=true;v.pause()});return JSON.stringify([count,window.__lumaAudioReport?.(),window.__lumaProgress?.()])})()');
      const [count,report,progress]=JSON.parse(result);
      if(running&&Number.isSafeInteger(count)&&count>=0)await tell('filtered',count,report,id,track?progress:null)
    }catch{}
  }
}
async function listen(){
  let failures=0;
  while(running){
    let command;
    try{
      if(replies.length){
        if(replies[0]===null)await tell('updateStatus',ota.status());
        else await tell('found',...replies[0]);
        replies.shift();failures=0;continue;
      }
      command=JSON.parse(await home.evaluateJavaScript('window.Luma.next(completion,'+(pending.size>0||updatePending)+')',true));
      failures=0;
    }catch{
      if(!running||++failures>2)break;
      continue;
    }
    if(!running)break;
    try {
      switch(command.type){
        case 'update':
          checkUpdate();await tell('updateStatus',ota.status());break;
        case 'restore':
          ota.restore();await tell('updateStatus',ota.status());break;
        case 'save':
          fm.writeString(path,JSON.stringify(command.data));break;
        case 'copy':
          if(validID(command.id)){Pasteboard.copyString('https://youtu.be/'+command.id);await tell('toast','Đã sao chép liên kết')}break;
        case 'search':
          lookup(command.query,command.seq);break;
        case 'cancelSearch':
          pending.delete(command.seq);break;
        case 'cancelFeed':
          for(const id of command.ids)pending.delete(id);
          break;
        case 'play':
          if(validID(command.id))await watch(command.id,String(command.duration||''),command.background===true,command.resume,command.track===true);break;
      }
    }catch{if(running)await tell('toast','Thao tác chưa hoàn tất. Hãy thử lại.')}
  }
}
checkUpdate();
const loop=listen();
await home.present(true);
running=false;
try{await home.evaluateJavaScript('window.Luma.stop();true')}catch{}
