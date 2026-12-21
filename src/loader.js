// Variables used by Scriptable.
// icon-color: deep-purple; icon-glyph: play;
// Luma · bản gốc luôn có sẵn. Chỉ chạy bản tải về sau khi xác minh Ed25519.
const bundledVersion='__VERSION__';
const publicKey='__KEY__';
const endpoint='https://github.com/DatPham06/Luma/releases/latest/download/Luma-update.json';
async function bundled(ota){
/*BUILTIN*/
}
function verifier(){
  const module={exports:{}};
  /*NACL*/
  return module.exports.sign.detached.verify;
}
const verify=verifier();
function compare(a,b){
  const x=a.split('.'),y=b.split('.');
  for(let i=0;i<3;i++)if(+x[i]!==+y[i])return +x[i]-y[i];
  return 0;
}
function validate(raw){
  if(typeof raw!=='string'||raw.length>1500000)throw Error('size');
  const {version,source,signature}=JSON.parse(raw);
  if(typeof version!=='string'||!/^(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}$/.test(version)
     ||typeof source!=='string'||!source||typeof signature!=='string'||!/^[\w+/]{86}==$/.test(signature))throw Error('format');
  const bytes=d=>new Uint8Array(d.getBytes());
  const message=Data.fromString('Luma/v1\n'+version+'\n'+source);
  if(!verify(bytes(message),bytes(Data.fromBase64String(signature)),bytes(Data.fromBase64String(publicKey))))throw Error('signature');
  return {version,source};
}
const files=FileManager.local();
const storage=files.libraryDirectory();
const locationOf=name=>files.joinPath(storage,'Luma-ota-'+name);
function read(name){
  try{const path=locationOf(name);return files.fileExists(path)?files.readString(path):''}catch{return ''}
}
const write=(name,value)=>files.writeString(locationOf(name),value);
const slots=['a.json','b.json'];
let rejected=read('skip');
let active={version:bundledVersion},newest=bundledVersion;
let message='Đang kiểm tra phiên bản…',checking=false;
const candidates=[];
for(const slot of slots){
  try{
    const packet=validate(read(slot));
    if(compare(packet.version,bundledVersion)>0&&packet.version!==rejected)candidates.push({...packet,slot});
  }catch{}
}
candidates.sort((a,b)=>compare(b.version,a.version));
const otherSlot=()=>active.slot===slots[0]?slots[1]:slots[0];
const ota={
  status(){return {version:active.version,message,checking,canRestore:!!active.slot}},
  async check(){
    if(checking)return;
    checking=true;
    message='Đang kiểm tra phiên bản…';
    try{
      const request=new Request(endpoint);
      request.timeoutInterval=8;
      request.headers={'Accept':'application/octet-stream','Cache-Control':'no-cache'};
      const raw=await request.loadString();
      if(request.response?.statusCode!==200)throw Error('network');
      let packet;
      try{packet=validate(raw)}catch{
        message='Không xác minh được bản cập nhật. Đã giữ bản đang dùng.';return;
      }
      if(packet.version===rejected){message='Đã bỏ qua bản '+rejected+' sau khi khôi phục.';return}
      if(compare(packet.version,newest)>0){
        const slot=otherSlot();
        write(slot,raw);
        if(read(slot)!==raw)throw Error('storage');
        newest=packet.version;
      }
      message=compare(newest,active.version)>0
        ?'Đã tải '+newest+'. Đóng rồi mở lại Luma để cập nhật.'
        :'Chưa có phiên bản mới hơn.';
    }catch{message='Chưa kiểm tra được cập nhật. Luma vẫn dùng bản hiện tại.'}
    finally{checking=false}
  },
  restore(){
    if(checking||!active.slot)return;
    write('skip',active.version);rejected=active.version;
    message='Đóng rồi mở lại Luma để dùng bản dự phòng.';
  },
  ready:false
};
async function launch(){
  for(const item of candidates){
    active=item;newest=item.version;
    try{
      // Chỉ biên dịch chính chuỗi đã kiểm tra chữ ký, không đọc lại từ đĩa.
      const AsyncFunction=Object.getPrototypeOf(async function(){}).constructor;
      const main=new AsyncFunction('ota','WebView','Request','FileManager','Pasteboard','Script',item.source);
      await main(ota,WebView,Request,FileManager,Pasteboard,Script);
      return;
    }catch(e){
      if(ota.ready)throw e;
      rejected=item.version;
      try{write('skip',rejected)}catch{}
    }
  }
  active={version:bundledVersion};newest=bundledVersion;
  await bundled(ota);
}
await launch();
Script.complete();
