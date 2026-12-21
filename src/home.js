'use strict';
const $ = q=>document.querySelector(q);
const icons={
 search:'<circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/>',
 home:'<path d="m3 10 8-7q1-1 2 0l8 7v9q0 2-2 2h-4v-7H9v7H5q-2 0-2-2Z"/>',
 compass:'<circle cx="12" cy="12" r="9.6"/><path d="m16.5 7.5-2.8 6.2-6.2 2.8 2.8-6.2Z"/>',
 clock:'<path d="M3 10a9 9 0 1 1 2 8M3 5v5h5m4-3v5l3 2"/>',
 mark:'<path d="M5.2 5a2 2 0 0 1 2-2h9.6a2 2 0 0 1 2 2v16L12 16.4 5.2 21Z"/>',
 guard:'<path d="M12 2.4q3.4 2.2 8 2.8v6q0 6-8 10.4-8-4.4-8-10.4v-6q4.6-.6 8-2.8Z"/><path d="m8.6 11.8 2.3 2.4 4.5-4.8"/>',
 spark:'<path d="m10 4 2.3 6L19 12.5 12.3 15 10 21.5 7.6 15 1 12.5 7.6 10ZM19 1.5v6M16 4.5h6"/>',
 play:'<path fill="currentColor" stroke-width="1.5" d="M6.5 4.7q0-1.8 1.8-.9l12 7.2q1.3 1 0 2L8.3 20.2q-1.8.9-1.8-.9Z"/>',
 more:'<g fill="currentColor" stroke="none"><circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/></g>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 shuffle:'<path d="m17 3 4 4-4 4m4-4h-4c-7 0-5 10-12 10H3m0-10h2q2 0 4 2m5 6q1 2 4 2h3m-4-4 4 4-4 4"/>',
 trash:'<path d="M3 6h18M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7"/>',
 copy:'<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M5 16H4V3h11v2"/>',
 arrow:'<path d="M17 17 7 7m0 10V7h10"/>',
 back:'<path d="m14 5-7 7 7 7"/>',
 retry:'<path d="M20 10a8 8 0 1 0 0 5m0-11v6h-6"/>'
};
const icon=(name,n=22)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">'+icons[name]+'</svg>';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const valid=v=>v && typeof v.title==='string' && /^[\w-]{11}$/.test(v.id);
const topics=['Tất cả','Âm nhạc','Lofi','Du lịch','Trò chơi','Lập trình','Thể thao','Podcast'];
const prompts=['','Nhạc Việt Nam official MV','Lofi chill music for study','Du lịch Việt Nam 4K','Game sinh tồn Minecraft Việt Nam','Spring Boot Java tiếng Việt','Bóng đá Việt Nam highlights','Podcast tiếng Việt'];
const nav=[['home','Trang chủ'],['compass','Khám phá'],['mark','Đã lưu'],['clock','Gần đây']];
const main=$('main'), box=$('input'), sheet=$('dialog'), suggest=$('#suggest');
const all=new Map(picks.map(v=>[v.id,v]));
let db={saved:[],recent:[],queries:[],hidden:[],blocked:[],private:false,background:false}, page=0,topic=0,featured=0,sequence=0,
    q='',results=[],error='',busy=false,timer=0,waiting,queue=[],activeVideo=null;
const feed=createFeed();
const stats={started:0,load:0,signals:null};
const searchCache=new Map();
let searchTimer=0;
function cancelSearch(){
 clearTimeout(searchTimer);
 if(!busy)return;
 busy=false;
 queue=queue.filter(c=>c.type!=='search'||c.seq!==sequence);
 send('cancelSearch',{seq:sequence});
}
function send(type,args={}) {
 const value={type,...args};
 if(window.webkit?.messageHandlers?.luma){window.webkit.messageHandlers.luma.postMessage(value);return}
 if(waiting){const f=waiting;waiting=null;f(JSON.stringify(value))}
 else queue.push(value);
}
function persist(){send('save',{data:db})}
function toast(message){
 const status=$('#status');status.textContent=message;status.hidden=false;
 clearTimeout(timer);timer=setTimeout(()=>status.hidden=true,2700);
}
function setBusy(on){$('#loading').hidden=!on}
const isSaved=id=>db.saved.some(v=>v.id===id);
function toggle(id) {
 const v=all.get(id);if(!valid(v))return;
 let remove=isSaved(id);
 db.saved=remove?db.saved.filter(x=>x.id!==id):[v,...db.saved];
 if(!db.private)feed.changed();
 persist();toast(remove?'Đã bỏ lưu':'Đã lưu vào thư viện');
 if(page===2)render();
 document.querySelectorAll('[data-save]').forEach(el=>{
  if(el.dataset.save===id){el.classList.toggle('saved',!remove);el.setAttribute('aria-label',remove?'Lưu video':'Bỏ lưu')}
 });
}
function pic(v,big=false){
 const src='https://i.ytimg.com/vi/'+v.id+'/';
 return '<img decoding="async" '+(big?'fetchpriority="high"':'loading="lazy"')+' src="'+src+(big?'maxresdefault':'sddefault')+'.jpg" data-fallback="'+src+'hqdefault.jpg" alt="">'
}
document.addEventListener('error',e=>{
 const img=e.target;if(img.tagName!=='IMG')return;
 if(img.dataset.fallback){img.src=img.dataset.fallback;delete img.dataset.fallback}
 else img.remove();
},true);
function count(n){
 if(!n)return '';
 if(typeof n==='string')return n.replace(/ views$/,' lượt xem').replace(/(\d[\d.,]*\s*(N|Tr|T))$/,'$1 lượt xem');
 const f=x=>Number(x.toFixed(1)).toLocaleString('vi-VN');
 return (n>=1e9?f(n/1e9)+' T':n>=1e6?f(n/1e6)+' Tr':n>=1000?f(n/1000)+' N':n)+' lượt xem';
}
function card(v) {
 const avatar=/^https:\/\/yt3\.(ggpht\.com|googleusercontent\.com)\//.test(v.avatar)?'<img decoding="async" loading="lazy" alt="" src="'+esc(v.avatar)+'">':'';
 const summary=[v.channel,count(v.views),v.date].filter(Boolean).join(' · ');
 const btn=' data-play="'+v.id+'" aria-label="Phát '+esc(v.title)+'"';
 return '<article class="card"><button class="thumb"'+btn+'>'+pic(v)+(v.duration?'<small>'+esc(v.duration)+'</small>':'')+'</button>'+
 '<div class="info"><span class="avatar">'+esc(Array.from(v.channel||'Y')[0])+avatar+'</span><button class="details"'+btn+'><span class="title">'+esc(v.title)+'</span><span class="meta">'+esc(summary)+'</span></button>'+
 '<button data-menu="'+v.id+'" class="more" aria-label="Tùy chọn video">'+icon('more',21)+'</button></div></article>';
}
function hero(v,i) {
 const saved=isSaved(v.id);
 return '<article class="feature"><button data-play="'+v.id+'" aria-label="Phát '+esc(v.title)+'" class="cover">'+pic(v,i===0)+'<span class="badge">'+icon('spark',15)+'Nổi bật</span>'+
 '<span class="caption"><span><span class="title">'+esc(v.title)+'</span><small>'+esc(v.channel)+' &nbsp;·&nbsp; '+esc(v.duration)+'</small></span><span class="play">'+icon('play',22)+'</span></span></button>'+
 '<button class="save feature-menu" aria-label="Tùy chọn video" data-menu="'+v.id+'">'+icon('more',19)+'</button>'+
 '<button class="save '+(saved?'saved':'')+'" aria-label="'+(saved?'Bỏ lưu':'Lưu video')+'" data-save="'+v.id+'">'+icon('mark',19)+'</button></article>';
}
const grid=list=>'<div class="grid">'+list.map(card).join('')+'</div>';
const act=(id,name,label,style='')=>'<button class="'+style+'" data-action="'+id+'">'+(name?icon(name,18):'')+label+'</button>';
const heading=(title,action='')=>'<div class="heading"><h2>'+esc(title)+'</h2>'+action+'</div>';
const empty=(name,title,sub,btn)=>'<div class="empty">'+icon(name,42)+'<h2>'+esc(title)+'</h2><p>'+esc(sub)+'</p>'+btn+'</div>';
function clockLabel(seconds){
 const n=Math.floor(seconds),pad=n=>String(n).padStart(2,'0');
 return (n>=3600?Math.floor(n/3600)+':'+pad(Math.floor(n/60)%60):Math.floor(n/60))+':'+pad(n%60);
}
function continueShelf(){
 const list=db.recent.filter(v=>resumePoint(v)&&!hiddenVideo(v)).slice(0,12);
 if(!list.length)return '';
 return '<section class="continue">'+heading('Tiếp tục xem','<button data-page="3">Gần đây '+icon('arrow',16)+'</button>')+
  '<div class="resume-row">'+list.map(v=>{
   const at=resumePoint(v);
   return '<div class="resume-item"><button data-play="'+v.id+'" aria-label="Tiếp tục '+esc(v.title)+' từ '+clockLabel(at)+'">'+
    '<span class="thumb">'+pic(v)+'<small>'+clockLabel(at)+' / '+clockLabel(v.watch.length)+'</small>'+
    '<i style="width:'+Math.min(100,100*at/v.watch.length)+'%"></i></span><span class="title">'+esc(v.title)+'</span></button>'+
    '<button data-menu="'+v.id+'" aria-label="Tùy chọn video">'+icon('more',18)+'</button></div>';
  }).join('')+'</div></section>';
}
// Khi tải thêm, giữ nguyên các thẻ và ảnh đang hiển thị.
function feedTitle(){
 const action=feed.loading(topic)?'<span class="waiting"><span class="spinner"></span> Đang tải</span>':act('refresh','retry','Làm mới');
 return heading(topic?topics[topic]:'Gợi ý cho bạn',action)+'<small role="status">'+esc(feed.status(topic))+'</small>';
}
function updateFeed(additions=[]){
 const title=main.querySelector('.feedtitle'),gridEl=main.querySelector('.grid'),foot=main.querySelector('.morefeed');
 if(page!==0||!title||!gridEl||!foot)return;
 title.innerHTML=feedTitle();
 foot.outerHTML=feed.footer(topic);
 if(additions.length)gridEl.insertAdjacentHTML('beforeend',additions.map(card).join(''));
}
function render(){
 $('nav').innerHTML=nav.map(([name,label],i)=>'<button data-page="'+i+'" class="'+(i===page?'selected':'')+'">'+icon(name,23)+label+'</button>').join('');
 let out='';
 if(page===0) {
  out='<div class="chips">'+topics.map((name,i)=>'<button data-topic="'+i+'" class="'+(topic===i?'selected':'')+'">'+name+'</button>').join('')+'</div>';
  const list=feed.rows(topic);
  const top=topic||list.length<2?[]:list.slice(0,Math.min(4,list.length-1));
  featured=Math.min(featured,Math.max(0,top.length-1));
  if(top.length){
   out+='<div class="slides">'+top.map(hero).join('')+'</div><div class="dots">'+top.map((_,i)=>'<button data-dot="'+i+'" aria-label="Video nổi bật '+(i+1)+'" class="'+(featured===i?'active':'')+'"></button>').join('')+'</div>';
  }
  if(!topic)out+=continueShelf();
  out+='<div class="feedtitle">'+feedTitle()+'</div>';
  out+=grid(list.slice(top.length))+feed.footer(topic);
 }else if(page===1){
  out=heading('Khám phá')+'<div class="topics">'+topics.slice(1).map((t,i)=>'<button data-query="'+esc(prompts[i+1])+'">'+pic(picks.find(v=>v.topic===i+1))+t+'</button>').join('')+'<button data-query="Công nghệ review điện thoại">'+pic(picks[8])+'Công nghệ</button></div>';
 }else if(page===2||page===3) {
  const saved=page===2,list=saved?db.saved:db.recent;
  out=heading(saved?'Đã lưu':'Mở gần đây',!saved&&list.length?act('clear','trash','Xóa lịch sử'):'');
  out+=list.length?grid(list):empty(saved?'mark':'clock',saved?'Chưa có video đã lưu':'Chưa có video gần đây',saved?'Chạm vào dấu ba chấm cạnh video rồi chọn “Lưu video” để xem lại sau.':db.private?'Bạn đang tắt lưu lịch sử trong phần Bộ lọc.':'Video bạn mở trong Luma sẽ xuất hiện ở đây.',act('home','home','Trang chủ','pill primary'));
 }else{
  out=heading('Kết quả trên YouTube',act('home','back','Quay lại'));
  if(busy)out+='<div class="empty" role="status"><div class="spinner"></div>Đang tìm video…</div>';
  else if(error)out+=empty('retry','Chưa thể tải video',error,act('retry','retry','Thử lại','pill primary'));
  else if(!results.length)out+=empty('search','Không có video phù hợp','Thử từ khóa khác hoặc dán liên kết trực tiếp đến một video đã đăng.',act('edit','search','Tìm lại','pill primary'));
  else out+=grid(results);
 }
 main.innerHTML=out;
 const slider=$('.slides');
 if(slider){
  if(featured)slider.scrollLeft=(slider.clientWidth+14)*featured;
  slider.onscroll=()=>{
   const slide=Math.max(0,Math.min(slider.childElementCount-1,Math.round(slider.scrollLeft/(slider.clientWidth+14))));
   if(slide===featured)return;
   featured=slide;
   document.querySelectorAll('[data-dot]').forEach((d,i)=>d.classList.toggle('active',i===featured))
  }
 }
 const current=$('.chips .selected');
 if(current&&topic)current.parentElement.scrollLeft=Math.max(0,current.offsetLeft-80);
}
function closeSuggestions(){box.blur();suggest.hidden=true}
function go(i,n=0){
 cancelSearch();
 closeSuggestions();page=i;topic=n;sequence++;featured=0;q='';box.value='';$('#reset').hidden=true;render();window.scrollTo(0,0);
 if(page===0)feed.enter();
}
function parseLink(raw) {
 if(!/^(https?:\/\/|(?:www\.|m\.|music\.)?youtube\.com\/|youtu\.be\/)/i.test(raw))return null;
 try{
  const u=new URL(/^https?:/.test(raw)?raw:'https://'+raw);
  const host=u.hostname.toLowerCase().replace(/^(www|m|music)\./,'');
  let id=host==='youtu.be'?u.pathname.split('/')[1]:host==='youtube.com'?(u.pathname==='/watch'?u.searchParams.get('v'):/^\/(shorts|embed|live)\//.test(u.pathname)?u.pathname.split('/')[2]:''):'';
  return /^[\w-]{11}$/.test(id)?id:false;
 }catch{return false}
}
function search(raw){
 const term=raw.trim().normalize('NFC');closeSuggestions();
 if(!term){go(0);return}
 const id=parseLink(term);
 if(id===false){toast('Hãy dán liên kết video YouTube hợp lệ.');return}
 if(id){
  if(!all.has(id))all.set(id,{id,title:'Video YouTube · '+id,channel:'YouTube',duration:''});
  box.value=q;$('#reset').hidden=!q;play(id);return
 }
 if(busy&&q===term)return;
 cancelSearch();feed.cancel();
 q=term;page=4;box.value=q;$('#reset').hidden=false;busy=true;error='';results=[];
 const seq=++sequence;
 const cached=searchCache.get(q.toLowerCase());
 if(cached&&Date.now()-cached.at<5*60000){
  busy=false;results=cached.items;
 }else{
  // timeoutInterval của Scriptable chỉ giới hạn thời gian mạng im lặng.
  // Đặt hạn riêng ở giao diện kể cả khi mất phản hồi từ Scriptable.
  searchTimer=setTimeout(()=>{
   if(seq!==sequence||page!==4||!busy)return;
   cancelSearch();
   error='YouTube chưa trả kết quả sau 10 giây. Thử lại hoặc dán liên kết video.';
   render();
  },10000);
  send('search',{query:q,seq});
 }
 if(!db.private){db.queries=[q,...db.queries.filter(s=>s!==q)].slice(0,8);feed.changed();persist()}
 render();window.scrollTo(0,0);
}
function play(id,restart=false){
 if(activeVideo||!valid(all.get(id)))return;
 activeVideo=all.get(id);stats.started=performance.now();setBusy(true);
 const resume=restart?0:resumePoint(db.recent.find(v=>v.id===id));
 send('play',{id,duration:activeVideo.duration||'',background:db.background,track:!db.private,resume})
}
function options(title,html) {
 $('#sheet').innerHTML=heading(title,'<button data-action="close" aria-label="Đóng">'+icon('close')+'</button>')+html;
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;
}
function menu(v){
 let items=act('play','play','Phát video','action')+act('save','mark',isSaved(v.id)?'Bỏ lưu':'Lưu video','action')+act('copy','copy','Sao chép liên kết','action');
 if(resumePoint(db.recent.find(x=>x.id===v.id)))items+=act('restart','retry','Xem từ đầu','action');
 if(!db.hidden.some(x=>x.id===v.id))items+=act('hide','close','Không quan tâm','action');
 if(channelKey(v)&&channelKey(v)!=='youtube'&&!db.blocked.some(x=>sameChannel(x,v)))
  items+=act('block','guard','Không đề xuất kênh này','action');
 if(page===3)items+=act('remove','trash','Xóa khỏi lịch sử','action danger');
 sheet.dataset.id=v.id;options(v.title,items)
}
function preferenceChanged(){
 feed.cancel();feed.changed();delete db.home;
 persist();render();
 if(page===0)feed.enter();
}
function hiddenItems(){
 const rows=(list,kind)=>list.map((v,i)=>'<button class="action unhide" data-action="unhide" data-kind="'+kind+'" data-index="'+i+'"><span>'+
   esc(kind==='blocked'?v.channel:v.title)+'</span><b>Bỏ ẩn</b></button>').join('');
 options('Quản lý đề xuất','<p>Các mục đã ẩn vẫn có thể tìm kiếm, mở từ lịch sử hoặc danh sách đã lưu.</p>'+
  (db.blocked.length?'<h3>Kênh đã ẩn</h3>'+rows(db.blocked,'blocked'):'')+
  (db.hidden.length?'<h3>Video không quan tâm</h3>'+rows(db.hidden,'hidden'):'')+
  (!db.hidden.length&&!db.blocked.length?'<p>Chưa có mục nào bị ẩn.</p>':''));
}
let release=null;
function updatePanel(){
 if(!release)return '';
 return '<p><b>Luma '+esc(release.version)+'</b><br>'+esc(release.message)+'</p>'+
  (release.checking?'':act('update','retry','Kiểm tra cập nhật','action')+
   (release.canRestore?act('restore','back','Dùng bản dự phòng','action'):''));
}
function audioPanel(){
 if(!release)return '';
 const hint=db.background?'Phát video có tiếng, rồi chuyển ứng dụng hoặc khóa màn hình. Nếu âm thanh dừng, thử nhấn Phát trên màn hình khóa. Nút Xong sẽ dừng video.':'Cho phép Luma yêu cầu nghe tiếp khi khóa màn hình. iOS hoặc YouTube có thể tạm dừng video.';
 return '<section class="audio-panel"><button role="switch" aria-checked="'+db.background+'" data-action="audio" aria-describedby="audio-help">Nghe nền <small>Thử nghiệm</small><i aria-hidden="true"></i></button>'+
  '<p id="audio-help">'+hint+'</p>'+(db.background&&stats.audio?'<p role="status">'+esc(stats.audio)+'</p>':'')+'</section>';
}
function settings(){
 const last=stats.load?'<p>Lần mở trình phát gần nhất mất '+(stats.load/1000).toFixed(1).replace(".",",")+' giây.'+(stats.signals===null?'':' Bộ lọc nhận diện '+stats.signals+' đợt có dấu hiệu quảng cáo.')+'</p>':'';
 options('Bộ lọc & quyền riêng tư',audioPanel()+'<div id="updates">'+updatePanel()+'</div>'+last+'<p>Luma lọc quảng cáo trên trang và che hình, tắt tiếng khi phát hiện quảng cáo trong trình phát. Một số đoạn có thể cần chờ. Bộ lọc có thể bỏ sót quảng cáo và không cắt tài trợ trong nội dung.</p><p>Từ khóa, ảnh thu nhỏ và video tải từ YouTube. Danh sách đã lưu và lịch sử của Luma nằm trên thiết bị này.</p>'+
 act('manage','guard','Quản lý đề xuất','action')+
 '<p>Luma dùng thời gian xem, kênh, video đã lưu và từ khóa để chọn đề xuất. Khi tắt lưu lịch sử, Luma ngừng ghi tiến độ, ẩn mục Tiếp tục xem và vẫn áp dụng các lựa chọn ẩn của bạn.</p>'+
 act('private','clock',db.private?'Bật lưu lịch sử':'Tắt lưu lịch sử','action')+act('clear','trash','Xóa lịch sử tìm kiếm và mở video','action danger'));
}
function suggestions(){
 suggest.hidden=false;window.scrollTo(0,0);
 const val=box.value.trim().toLowerCase();
 const labels=[...new Set([...(db.private?[]:db.queries),...['Nhạc chill Việt Nam','Hà Giang 4K','Minecraft sinh tồn','Spring Boot tiếng Việt','Podcast Việt Nam','Lofi học bài']])].filter(t=>t.toLowerCase().includes(val)).slice(0,8);
 suggest.innerHTML=heading(val?'Gợi ý tìm kiếm':'Tìm kiếm',act('cancel',null,'Hủy'))+(labels.length?labels.map(t=>'<button data-query="'+esc(t)+'">'+icon(db.queries.includes(t)?'clock':'search',19)+'<span>'+esc(t)+'</span>'+icon('arrow',18)+'</button>').join(''):'<button data-query="'+esc(box.value)+'">'+icon('search',19)+'<span>'+esc(box.value)+'</span></button>');
 $('#reset').hidden=!box.value;
}
$('#shield').innerHTML=icon('guard',17)+'Bộ lọc bật';
$('#shield').onclick=()=>{closeSuggestions();settings()};
$('#brand').onclick=()=>go(0);
$('#search button').innerHTML=icon('search',21);
$('#reset').innerHTML=icon('close',19);
$('#reset').onclick=()=>{if(page===4)go(0);box.value='';box.focus();suggestions()};
box.onfocus=box.oninput=suggestions;
$('#search').onsubmit=e=>{e.preventDefault();search(box.value)};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSuggestions()});
document.addEventListener('click',e=>{
 if(e.target===sheet){sheet.close();return}
 const btn=e.target.closest('button');if(!btn)return;
 const d=btn.dataset;
 if(d.page!==undefined)return go(+d.page);
 if(d.topic!==undefined)return go(0,+d.topic);
 if(d.query)return search(d.query);
 if(d.dot!==undefined){const s=$('.slides');s.scrollTo({left:+d.dot*(s.offsetWidth+14),behavior:'smooth'});return}
 if(d.play)return play(d.play);
 if(d.save)return toggle(d.save);
 if(d.menu)return menu(all.get(d.menu));
 if(!d.action)return;
 if(d.action==='audio'){
  db.background=!db.background;stats.audio='';persist();
  btn.closest('.audio-panel').outerHTML=audioPanel();
  $('#sheet [data-action=audio]').focus({preventScroll:true});return;
 }
 if(d.action==='update'||d.action==='restore'){send(d.action);return}
 const id=sheet.dataset.id;
 if(sheet.open)sheet.close();
 switch(d.action){
 case 'home':go(0);break;
 case 'refresh':feed.refresh(false,true);break;
 case 'more':feed.refresh(true,true);break;
 case 'edit':box.focus();box.select();break;
 case 'cancel':box.value=q;$('#reset').hidden=!q;closeSuggestions();break;
 case 'retry':search(q);break;
 case 'play':play(id);break;
 case 'restart':play(id,true);break;
 case 'hide':{
  const v=all.get(id);if(!v)break;
  db.hidden.unshift({id,title:v.title});preferenceChanged();toast('Đã ẩn video khỏi đề xuất');break;
 }
 case 'block':{
  const v=all.get(id);if(!v)break;
  db.blocked.unshift({channel:v.channel,channelId:v.channelId||''});
  preferenceChanged();toast('Đã ẩn đề xuất từ '+v.channel);break;
 }
 case 'manage':hiddenItems();break;
 case 'unhide':{
  const list=d.kind==='blocked'?db.blocked:db.hidden;
  list.splice(+d.index,1);preferenceChanged();hiddenItems();break;
 }
 case 'save':toggle(id);break;
 case 'copy':send('copy',{id});break;
 case 'remove':db.recent=db.recent.filter(v=>v.id!==id);feed.reset();persist();render();break;
 case 'private':searchCache.clear();db.private=!db.private;feed.reset();persist();render();toast(db.private?'Đã tắt lưu lịch sử':'Đã bật lưu lịch sử');break;
 case 'clear':options('Xóa toàn bộ lịch sử?','<p>Xóa từ khóa, lịch sử, thời gian xem và tiến độ. Giữ lại video đã lưu và các mục đã ẩn.</p>'+act('confirm','trash','Xóa lịch sử','action danger')+act('close',null,'Hủy','action'));break;
 case 'confirm':searchCache.clear();db.queries=[];db.recent=[];feed.reset();persist();render();toast('Đã xóa lịch sử');break;
 }
});
window.Luma={
 next(cb,poll=false){
   if(queue.length){cb(JSON.stringify(queue.shift()));return}
   let wake;
   waiting=value=>{clearTimeout(wake);cb(value)};
   // Chỉ đánh thức Scriptable khi đang đợi mạng. Mỗi lượt chỉ gọi completion một lần.
   if(poll)wake=setTimeout(()=>{const f=waiting;waiting=null;f('{"type":"tick"}')},90);
 },
 stop(){clearTimeout(searchTimer);feed.cancel();if(waiting){const cb=waiting;waiting=null;cb('{"type":"stop"}')}},
 updateStatus(value){
   release=value;
   const panel=$('#updates');
   if(panel)panel.innerHTML=updatePanel();
   if(!sheet.open&&value.message.startsWith('Đã tải '))toast(value.message);
 },
 start(data,status){
   release=status||null;
   if(data){
    for(const key of ['saved','recent'])if(Array.isArray(data[key]))db[key]=data[key].filter(valid);
    if(Array.isArray(data.queries))db.queries=data.queries.filter(s=>typeof s==='string').slice(0,8);
    db.private=!!data.private;
    db.background=data.background===true;
    if(Array.isArray(data.hidden))db.hidden=data.hidden.filter(valid);
    if(Array.isArray(data.blocked))db.blocked=data.blocked.filter(v=>typeof v?.channel==='string'&&channelKey(v));
    [...db.saved,...db.recent].forEach(({watch,...v})=>all.set(v.id,v))
   }
   feed.start(data?.home);
 },
 found(seq,items,msg){
   if(seq<0){feed.found(seq,items);return}
   if(seq!==sequence||page!==4||!busy)return;
   clearTimeout(searchTimer);busy=false;
   results=items.filter(valid);results.forEach(v=>all.set(v.id,v));error=msg||'';
   if(!db.private&&!error&&results.length){
    const key=q.toLowerCase();
    searchCache.delete(key);
    searchCache.set(key,{at:Date.now(),items:results});
    if(searchCache.size>8)searchCache.delete(searchCache.keys().next().value);
   }
   render()
 },
 html(seq,html){try{this.found(seq,readResults(html),'')}catch(e){this.found(seq,[],e.message)}},
 filtered(count,report,id,progress){
   if(!db.private&&progress&&db.recent[0]?.id===id){
     const item=db.recent[0];
     item.watch=mergeWatch(item.watch,progress);
     if(item.watch){
       if(!item.duration)item.duration=clockLabel(item.watch.length);
       feed.changed();persist();
       if(page===0){
         const before=window.scrollY;render();
         if(before<100&&!topic)feed.enter();
       }
     }
   }
   if(Number.isSafeInteger(count)&&count>=0)stats.signals=count;
   if(!db.background||!report)return;
   if(report.paused)stats.audio='Lần trước, video đã tạm dừng khi ở nền.';
   else if(report.progress)stats.audio='Lần trước, thời gian phát vẫn tăng khi Luma ở nền.';
   else if(!report.playback&&!report.controls)stats.audio='Trình phát này không hỗ trợ các điều khiển nghe nền của Luma.';
   else stats.audio='Chưa ghi nhận video phát tiếp khi ở nền.';
 },
 opened(msg,title,channel){
   const v=activeVideo;activeVideo=null;setBusy(false);
   if(msg){toast(msg);return}
   if(!v)return;
   stats.load=performance.now()-stats.started;stats.signals=null;stats.audio='';
   if(!v.duration&&title){v.title=title;v.channel=channel||'YouTube'}
   if(!db.private){
    const previous=db.recent.find(x=>x.id===v.id);
    db.recent=[{...v,watch:previous?.watch},...db.recent.filter(x=>x.id!==v.id)].slice(0,80);
    persist();if(page===3)render();
   }
 },
 toast
};
