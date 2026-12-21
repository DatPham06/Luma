// Chỉ hoạt động bên trong cửa sổ xem. Không đọc tài khoản, cookie hay URL luồng video.
function enableFilter(selectedID, listedDuration, background=false, resume=0, track=false) {
  // WebKit có thể chạy script trước khi tạo phần tử HTML đầu tiên.
  if(!document.documentElement){
    const start=new MutationObserver(()=>{
      if(!document.documentElement)return;
      start.disconnect();
      enableFilter(selectedID,listedDuration,background,resume,track);
    });
    start.observe(document,{childList:true});
    return false;
  }
  if (!/^(m|www)\.youtube\.com$/.test(location.hostname) || location.pathname!=='/watch'
    || new URL(location.href).searchParams.get('v')!==selectedID) return false;
  if (window.__lumaInstalled) return true;
  const root=document.documentElement;
  const css=document.createElement('style');
  css.textContent=[
    'ytm-ad-slot-renderer','ytm-companion-ad-renderer','ytm-promoted-sparkles-web-renderer',
    'ytm-promoted-video-renderer','ytm-display-ad-renderer','ytm-promoted-sparkles-text-search-renderer',
    'ytm-action-companion-ad-renderer','ytm-banner-promo-renderer',
    'ytm-promoted-item-renderer','ytm-player-legacy-desktop-watch-ads-renderer',
    'ytm-mealbar-promo-renderer','ytm-statement-banner-renderer','ytm-primetime-promo-renderer',
    'ytd-ad-slot-renderer','ytd-banner-promo-renderer','ytd-display-ad-renderer','ytd-promoted-video-renderer',
    '#masthead-ad','#player-ads','#panels ytd-engagement-panel-section-list-renderer[target-id*="ads"]',
    '.ytp-ad-overlay-container','.ytp-ad-image-overlay',
    'ytm-open-app-button-renderer','ytm-open-app-button','ytm-topbar-logo-renderer + .open-app-button',
    'a[href^="vnd.youtube:"]','a[href^="youtube:"]','ytm-button-renderer.icon-avatar_logged_out',
    'ytm-bottom-sheet-renderer[is-promo]','.ytp-autonav-endscreen-upnext-container',
    'ytm-pivot-bar-renderer','ytm-compact-autoplay-renderer','ytm-item-section-renderer[section-identifier="related-items"]',
    'ytm-mobile-topbar-renderer button[aria-label="Mở ứng dụng"]','button[aria-label="Open App"]'
  ].join(',')+'{display:none!important}'+
   '.ad-showing video,.ad-interrupting video,html[data-luma-block] video{opacity:0!important;visibility:hidden!important}'+
   'html[data-luma-block] .ytp-ad-player-overlay,html[data-luma-block] .video-ads{opacity:0!important;pointer-events:none!important}'+
   'html[data-luma-block] #movie_player{background:#0e0d16!important}';
  root.appendChild(css);
  const cover=document.createElement('div');
  cover.id='luma-cover';
  cover.setAttribute('role','status');
  cover.style.cssText='display:none;position:fixed;z-index:2147483647;inset:0;background:#0d0d13;color:#eeeafc;font:600 15px -apple-system,system-ui,sans-serif;align-items:center;justify-content:center;flex-direction:column;gap:16px;text-align:center;box-sizing:border-box;padding:12px';
  const label=document.createElement('span');
  const btn=document.createElement('button');
  btn.textContent='Tiếp tục phát';
  btn.style.cssText='display:none;font:600 15px -apple-system,system-ui,sans-serif;border:0;background:#c3acff;color:#241833;padding:12px 20px;border-radius:30px';
  cover.append(label,btn);
  root.appendChild(cover);
  const muted=new Map();
  let closed=false, currentPlayer=null, inAd=false, frame=0, filterCount=0;
  const markers='.ytp-ad-preview-container,.ytp-ad-text.ytp-ad-preview-text,.ytp-ad-player-overlay-layout,.ytp-ad-skip-button-container,.ytp-skip-ad-button,.ytp-ad-simple-ad-badge';
  const flags='.ad-showing,.ad-interrupting,[data-ad-showing="true"]';
  function schedule(){
    if(frame)return;
    frame=requestAnimationFrame(()=>{frame=0;check()});
  }
  // Kiểm tra ngay các tín hiệu phát và quảng cáo. Gộp thay đổi của bộ điều khiển
  // vào một lần kiểm tra mỗi khung hình, không theo dõi phần bình luận.
  const watch=new MutationObserver(changes=>{
    if(!currentPlayer?.isConnected||currentPlayer.matches(flags))return check();
    for(const change of changes){
      const el=change.target;
      if(el===currentPlayer||el.tagName==='VIDEO'||el.matches?.(markers)){
        check();return
      }
      if(change.type==='childList'||el.closest?.('.video-ads,.ytp-ad-module'))schedule();
    }
  });
  function locate(){
    if(currentPlayer?.isConnected)return currentPlayer;
    watch.disconnect();
    currentPlayer=document.getElementById('movie_player')||document.querySelector('.html5-video-player');
    if(currentPlayer){
      watch.observe(currentPlayer,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-ad-showing','src','hidden']});
      if(currentPlayer.parentElement)watch.observe(currentPlayer.parentElement,{childList:true});
    }else{
      watch.observe(root,{subtree:true,childList:true});
    }
    return currentPlayer;
  }
  let knownDuration=0;
  let locked=false,goodSince=0,prev=null,stamp=0,lastSkip=0,lastVideo='',transition=false;
  const wanted=listedDuration?listedDuration.split(':').reduce((a,u)=>a*60+Number(u),0):0;
  function duration() {
    if(knownDuration)return knownDuration;
    const meta=document.querySelector('meta[itemprop="duration"]')?.content || '';
    const m=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(meta);
    const sec=m?Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0):0;
    if(sec)knownDuration=sec;
    return knownDuration||wanted;
  }
  function zone(){
    const frame=document.getElementById('player-container-id')||document.getElementById('movie_player');
    const r=frame?.getBoundingClientRect();
    if(!r||r.height<50||r.width<100||r.bottom<1||r.top>=innerHeight||document.fullscreenElement){
      cover.style.inset='0';cover.style.width='auto';cover.style.height='auto';
    }else{
      cover.style.inset='auto';cover.style.top=r.top+'px';cover.style.left=r.left+'px';
      cover.style.width=r.width+'px';cover.style.height=r.height+'px'
    }
  }
  function setLabel(text){if(label.textContent!==text)label.textContent=text}
  function hide(videos,problem){
    if(!locked){
      locked=true;root.setAttribute('data-luma-block','');cover.style.display='flex';zone();
      if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
    }
    for(const v of videos){
      if(!muted.has(v))muted.set(v,v.muted);
      if(!v.muted)v.muted=true;
      if(v.webkitDisplayingFullscreen)try{v.webkitExitFullscreen()}catch{}
    }
    setLabel(problem);
    const paused=videos.length&&videos[0].paused;
    btn.style.display=paused&&!transition?'inline-block':'none';
  }
  function show(){
    if(!locked)return;
    locked=false;root.removeAttribute('data-luma-block');cover.style.display='none';
    for(const [v,was] of muted){if(v.isConnected && v.muted!==was)v.muted=was}
    muted.clear();
  }
  // Lưu các đoạn phát liên tục. Tua và quảng cáo làm gián đoạn mẫu đo.
  const progress={seconds:0,position:0,length:0,ranges:[],ended:false};
  let sample=null,seekTo=track&&Number.isFinite(resume)&&resume>0?resume:0;
  function measure(v,now){
    if(!track)return;
    if(!v||locked||transition||inAd||v.seeking||v.readyState<1||!duration()||
       !Number.isFinite(v.duration)||v.duration<=0||Math.abs(v.duration-duration())>1.9){
      sample=null;return;
    }
    if(seekTo&&v.readyState>=1){
      const target=seekTo;seekTo=0;
      if(target<v.duration-1&&Math.abs(v.currentTime-target)>0.5){
        try{v.currentTime=target;sample=null;return}catch{if(v.readyState<3)seekTo=target}
      }
    }
    const pos=v.currentTime,rate=v.playbackRate||1;
    if(sample&&sample.video===v&&sample.src===v.currentSrc){
      const delta=pos-sample.position,elapsed=(now-sample.at)/1000;
      if(delta>0&&elapsed>0&&sample.rate>0&&delta<=elapsed*sample.rate+0.35){
        progress.seconds+=Math.min(elapsed,delta/sample.rate);
        const last=progress.ranges[progress.ranges.length-1];
        if(last&&Math.abs(last[1]-sample.position)<0.05)last[1]=pos;
        else progress.ranges.push([sample.position,pos]);
        if(progress.ranges.length>100)progress.ranges.shift();
        progress.position=pos;progress.length=v.duration;
        progress.ended=v.ended||pos>=v.duration-0.5;
      }
    }
    sample=v.paused||v.ended?null:{video:v,src:v.currentSrc,position:pos,at:now,rate};
  }
  if(track){
    window.__lumaProgress=()=>progress;
    for(const name of ['timeupdate','pause','ended','seeked','ratechange'])
      document.addEventListener(name,e=>{if(e.target===prev)check()},true);
  }
  function check(){
    if(closed)return;
    const p=locate();
    const video=p?.querySelector('video.html5-main-video,video')||document.querySelector('video');
    if(!video&&!p){sample=null;return}
    const now=performance.now();
    if(video!==prev){
      prev=video;goodSince=0;
      if(video){video.playsInline=true;video.setAttribute('webkit-playsinline','');}
    }
    const current=new URL(location.href).searchParams.get('v');
    transition=current!==selectedID;
    if(transition){
      sample=null;
      const videos=Array.from(document.querySelectorAll('video'));
      for(const v of videos)if(!v.paused)v.pause();
      hide(videos,'Hãy quay lại Luma để chọn video khác.');return;
    }
    const ad=!!p?.matches(flags)||Array.from((p||document).querySelectorAll(markers))
      .some(el=>el.getClientRects().length&&el.offsetHeight>0);
    if(ad&&!inAd)filterCount++;
    inAd=ad;
    const expected=duration();
    const name=video?.currentSrc||'';
    if(name!==lastVideo){lastVideo=name;goodSince=0}
    const hasLength=video&&Number.isFinite(video.duration)&&video.duration>0;
    const differs=hasLength&&expected>0&&Math.abs(video.duration-expected)>1.9;
    const unknown=video&&!video.paused&&(!hasLength||!expected);
    if(ad||differs||unknown){
      const videos=Array.from(document.querySelectorAll('video'));
      goodSince=0;
      hide(videos,ad?'Đang lọc quảng cáo…':differs?'Đang kiểm tra thời lượng video…':!expected&&video?.duration===Infinity?'Luma chưa hỗ trợ phát trực tiếp.':'Đang xác nhận video…');
      if(ad&&now-lastSkip>650){
        const skip=Array.from(document.querySelectorAll('button.ytp-skip-ad-button,button.ytp-ad-skip-button,button.ytp-ad-skip-button-modern,.ytp-ad-skip-button-container button'))
          .find(b=>b.offsetWidth&&b.offsetHeight&&!b.disabled&&b.getAttribute('aria-disabled')!=='true');
        if(skip){lastSkip=now;skip.click()}
      }
    }else if(locked){
      if(!goodSince){goodSince=now;setTimeout(check,290)}
      if(now-goodSince>=280&&(hasLength||video?.paused||p?.classList.contains('ytp-error')))show();
    }
    measure(video,now);
    if(locked&&now-stamp>300){stamp=now;zone()}
  }
  btn.onclick=()=>{const v=document.querySelector('#movie_player video,video');if(v){v.muted=true;v.play().catch(()=>setLabel('Không phát được video này.'))}};
  for(const ev of ['play','playing','durationchange','loadedmetadata','emptied','volumechange','seeking','webkitbeginfullscreen'])document.addEventListener(ev,check,true);
  window.addEventListener('resize',()=>{if(locked)zone()});
  window.addEventListener('scroll',()=>{if(locked)zone()},{passive:true});
  // Kiểm tra dự phòng cho trường hợp trang web thay cả trình phát.
  let timer;
  function tick(){
    check();
    timer=setTimeout(tick,locked?150:600);
  }
  // Giữ cửa sổ này ở đúng video, không chuyển sang ứng dụng bên ngoài.
  document.addEventListener('click',event=>{
    const a=event.target.closest?.('a[href]');
    if(a && !a.getAttribute('href').startsWith('#')){
      event.preventDefault();event.stopImmediatePropagation();
    }
  },true);
  // Scriptable chỉ cung cấp WebView. iOS quyết định có duy trì phát khi khóa máy.
  function listenInBackground(){
    const report={playback:false,controls:false,progress:false,paused:false};
    window.__lumaAudioReport=()=>({...report});
    let audio,session,originalType,tracking=null;
    try{audio=navigator.audioSession;originalType=audio?.type}catch{}
    try{session=navigator.mediaSession}catch{}
    function requestPlayback(){
      if(!audio||closed)return;
      try{
        if(audio.type!=='playback')audio.type='playback';
        report.playback=audio.type==='playback';
      }catch{}
    }
    function current(){
      if(closed||transition||!prev?.isConnected||prev.ended)return null;
      return new URL(location.href).searchParams.get('v')===selectedID?prev:null;
    }
    function state(){
      const v=current();
      if(!session)return;
      try{session.playbackState=!v?'none':v.paused?'paused':'playing'}catch{}
    }
    // Dùng đúng phần tử video đang được lọc. Chỉ tiếp tục video đã dừng
    // khi có lệnh Phát rõ ràng, kể cả sau cuộc gọi hoặc tháo tai nghe.
    async function resume(){
      check();
      const v=current();
      if(!v||!v.paused||locked||inAd||v.muted||v.volume===0)return;
      requestPlayback();
      try{await v.play()}catch{}
      state();
    }
    function pause(){current()?.pause();state()}
    const actions={play:resume,pause,stop:pause};
    function bind(){
      if(!session)return;
      for(const [name,handler] of Object.entries(actions)){
        try{
          session.setActionHandler(name,handler);
          if(name==='play')report.controls=true;
        }catch{}
      }
    }
    function mediaEvent(event){
      if(closed||event.target!==prev)return;
      const v=current();
      if(event.type==='playing'&&v&&!locked){requestPlayback();bind()}
      if(document.hidden&&tracking?.video===v){
        if(event.type==='pause')report.paused=true;
        if(event.type==='playing'){report.paused=false;tracking.time=v.currentTime}
      }
      if(event.type==='seeking'||event.type==='emptied')tracking=null;
      state();
    }
    function visibility(){
      if(closed)return;
      check();
      const v=current();
      tracking=null;
      if(document.hidden&&v&&!v.paused&&!v.muted&&v.volume>0&&!locked){
        requestPlayback();bind();
        report.progress=false;report.paused=false;
        tracking={video:v,time:v.currentTime};
      }
      state();
    }
    function progress(event){
      if(!tracking||!document.hidden||locked||event.target!==tracking.video)return;
      const v=current();
      if(v===tracking.video&&!v.paused&&!v.seeking&&!v.muted&&v.volume>0&&v.currentTime-tracking.time>=2){
        report.progress=true;
      }
    }
    const events=['playing','pause','ended','emptied','seeking'];
    for(const name of events)document.addEventListener(name,mediaEvent,true);
    document.addEventListener('visibilitychange',visibility,true);
    document.addEventListener('timeupdate',progress,true);
    requestPlayback();bind();state();
    return ()=>{
      for(const name of events)document.removeEventListener(name,mediaEvent,true);
      document.removeEventListener('visibilitychange',visibility,true);
      document.removeEventListener('timeupdate',progress,true);
      for(const name of Object.keys(actions))try{session?.setActionHandler(name,null)}catch{}
      state();
      try{if(audio&&originalType&&audio.type==='playback')audio.type=originalType}catch{}
    };
  }
  let releaseAudio;
  function closePlayer(){
    if(closed)return filterCount;
    if(track)check();
    closed=true;clearTimeout(timer);cancelAnimationFrame(frame);watch.disconnect();
    releaseAudio?.();
    for(const v of document.querySelectorAll('video,audio')){v.pause();v.muted=true}
    return filterCount;
  }
  window.addEventListener('pagehide',closePlayer,{once:true});
  window.__lumaClose=closePlayer;
  tick();
  if(background)releaseAudio=listenInBackground();
  window.__lumaInstalled=true;
  return true;
}
