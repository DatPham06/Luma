// Chung cho Scriptable và WebKit. Truy vấn Trang chủ có seq âm để
// không ghi vào lịch sử và không thể thay kết quả người dùng đang tìm.
function createFeed() {
  const ttl = 30 * 60 * 1000;
  const variants = [
    ['Công nghệ Việt Nam', 'Khám phá khoa học tiếng Việt', 'Ẩm thực đường phố Việt Nam'],
    ['Vpop MV mới nhất', 'nhạc Việt live acoustic', 'nhạc Việt thịnh hành'],
    ['Lofi chill học bài', 'Lofi Việt Nam thư giãn', 'lofi focus music'],
    ['Du lịch Việt Nam 4K', 'Vlog du lịch khám phá', 'Phim ngắn du lịch Việt Nam'],
    ['Gaming Việt Nam', 'Minecraft sinh tồn Việt Nam', 'Roblox Việt Nam'],
    ['Lập trình Java Spring Boot tiếng Việt', 'Backend developer Việt Nam', 'Lập trình web tiếng Việt'],
    ['Bóng đá Việt Nam highlights', 'Thể thao Việt Nam hôm nay', 'Bóng đá quốc tế highlights'],
    ['Podcast Việt Nam', 'Podcast phát triển bản thân', 'Podcast phỏng vấn Việt Nam']
  ];
  // Chỉ dùng nội dung tự do để phân loại trên máy. Không gửi lại từ khóa cá nhân.
  const rules = [
    [5,/\b(java|spring|docker|kafka|redis|backend|sql|python|javascript|lap trinh|coding|programming|api|devops)\b/],
    [4,/\b(roblox|game|gaming|mixigaming|do mixi|minecraft|lien quan|valorant|free fire|genshin|lien minh|pubg|esports?)\b/],
    [2,/\b(lofi|lo fi|chill|study beats|synthwave)\b/],
    [3,/\b(du lich|travel|phuot|vlog|ha giang|kham pha viet nam)\b/],
    [6,/\b(bong da|football|soccer|the thao|highlights?|cau long|bong ro|tennis)\b/],
    [7,/\b(podcast|have a sip|phong van|vietcetera)\b/],
    [1,/\b(nhac|music|vpop|kpop|ca si|mv|son tung|rap|remix|acoustic|live concert)\b/],
    [0,/\b(cong nghe|dien thoai|iphone|khoa hoc|am thuc|mon an|android)\b/]
  ];
  const specialties=[
    [4,/\b(do mixi|mixigaming)\b/,'MixiGaming'],
    [4,/\broblox\b/,'Roblox Việt Nam'],[4,/\bminecraft\b/,'Minecraft sinh tồn Việt Nam'],
    [5,/\bspring\b/,'Spring Boot tiếng Việt'],[5,/\bjava\b/,'Java lập trình tiếng Việt'],
    [5,/\bpython\b/,'Lập trình Python tiếng Việt'],[5,/\bdocker\b/,'Docker tiếng Việt'],
    [0,/\b(iphone|dien thoai)\b/,'Đánh giá điện thoại Việt Nam'],[0,/\b(am thuc|mon an)\b/,'Ẩm thực Việt Nam'],
    [1,/\bson tung\b/,'Sơn Tùng M-TP official'],[1,/\bkpop\b/,'Kpop official MV']
  ];
  const normalize=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  const classify=s=>rules.find(r=>r[1].test(normalize(s)))?.[0];
  const known=t=>Number.isInteger(t)&&t>=0&&t<variants.length;
  const groups=new Map();
  let serial=0, pending=null, revision=0, autoCount=0;
  function group(t){
    if(!groups.has(t))groups.set(t,{list:[],at:0,round:0,used:[],failed:false,revision:-1});
    return groups.get(t);
  }
  function rows(t){
    const list=group(t).list;
    const pool=list.length?list:t?picks.filter(v=>v.topic===t):picks;
    return pool.filter(v=>!hiddenVideo(v)&&!(!db.private&&db.recent.some(r=>r.id===v.id&&r.watch)));
  }
  function profile(){
    const scores=new Map(), priority=[], channels=new Map(),skips=new Map(),avoided=new Map();
    function add(text,t,points,channel){
      const s=normalize(text);
      const spec=specialties.find(r=>r[1].test(s));
      const key=spec?.[0]??(known(t)?t:classify(s+' '+(channel||'')));
      if(points<0){
        if(known(key))skips.set(key,(skips.get(key)||0)+1);
        if(channel)avoided.set(channel,(avoided.get(channel)||0)+1);
      }
      if(known(key))scores.set(key,(scores.get(key)||0)+points);
      if(spec&&points>0)priority.push({t:key,q:spec[2],points});
      if(channel&&channel!=='YouTube'&&channel.length<=70&&!/https?:|@|www\./i.test(channel)){
        const c=channels.get(channel)||{q:channel,t:key,points:0};
        c.points+=points;channels.set(channel,c);
      }
    }
    if(!db.private){
      db.recent.slice(0,40).forEach((v,i)=>{
        if(hiddenVideo(v))return;
        const score=watchScore(v);
        if(score)add(v.title,v.topic,score/(1+i/12),v.channel);
      });
      db.queries.slice(0,6).forEach((s,i)=>add(s,null,7/(i+1)));
      db.saved.filter(v=>!hiddenVideo(v)).slice(0,8).forEach((v,i)=>add(v.title,v.topic,4/(i+1),v.channel));
    }
    return {skips,avoided,topics:[...scores.keys()].filter(t=>scores.get(t)>0).sort((a,b)=>scores.get(b)-scores.get(a)),
      special:priority.filter(x=>scores.get(x.t)>0).sort((a,b)=>b.points-a.points),
      channels:[...channels.values()].filter(c=>c.points>0).sort((a,b)=>b.points-a.points)};
  }
  function plan(t,g,more,p){
    const batch=[], used=new Set(more?g.used:[]);
    const add=(k,s)=>{
      if(!s||used.has(s))return;
      used.add(s);batch.push({t:k,q:s});
    };
    const round=g.round++;
    const turn=Math.floor(Date.now()/ttl)+round;
    function topicQuery(k,offset=0){
      const options=variants[k];
      add(k,options[(turn+offset)%options.length]);
    }
    if(t){
      for(let i=0;i<3;i++)topicQuery(t,i);
      add(t,prompts[t]);add(t,topics[t]+' mới nhất tuần này');
      add(t,topics[t]+' Việt Nam '+new Date().getFullYear());
      p.channels.filter(c=>c.t===t).forEach(c=>add(t,c.q));
    }else{
      const favorite=p.channels.find(c=>!used.has(c.q))||p.special.find(x=>!used.has(x.q));
      if(favorite)add(favorite.t,favorite.q);
      for(const k of p.topics)for(let i=0;i<3&&batch.length<2;i++)topicQuery(k,i);
      if(batch.length<2)for(const c of p.channels){
        if(batch.length>=2)break;
        add(c.t,c.q+' video mới');
      }
      for(const k of p.topics){
        if(batch.length>=2)break;
        add(k,prompts[k]||variants[k][0]+' mới nhất');
        if(batch.length<2)add(k,variants[k][0]+' hay nhất');
      }
      if(batch.length===1&&favorite)add(favorite.t,favorite.q+' video liên quan');
      if(batch.length){
        batch[0].bucket=0;
        if(batch[1])batch[1].bucket=1;
      }
      const mix=[1,3,4,0,7,2,5,6].filter(k=>!p.topics.slice(0,2).includes(k));
      const ordered=mix.map((_,i)=>mix[(turn+i)%mix.length])
        .sort((a,b)=>(p.skips.get(a)||0)-(p.skips.get(b)||0));
      for(let j=0;j<3;j++)for(const k of ordered)topicQuery(k,j);
      if(batch[0]?.bucket===0){
        for(const item of batch.slice(2))item.bucket=2;
        return batch.slice(0,3);
      }
    }
    return batch.slice(0,more?2:t?1:3);
  }
  function rank(job){
    const seen=new Set(db.private?[]:db.recent.filter(v=>v.watch).map(v=>v.id));
    const old=new Set(job.before.map(v=>v.id));
    const chosen=new Set(job.more?old:[]);
    const p=job.profile;
    const piles=job.batches.map(({videos,bucket})=>videos.map((v,i)=>{
      const fresh=/giờ|phút|ngày|hour|minute|day/i.test(v.date||'');
      const penalty=12*(p.avoided.get(v.channel)||0)+4*(p.skips.get(v.topic)||0);
      const boost=p.channels.find(c=>c.q===v.channel)?.points||0;
      return {v,bucket,weight:i+(old.has(v.id)?50:0)+(fresh?0:4)+Math.random()*3+penalty-Math.min(12,boost)};
    }).sort((a,b)=>a.weight-b.weight));
    const output=[],channels=new Map(),overflow=[],bins=[[],[],[]],deferred=[[],[],[]];
    // Trộn xen kẽ các nguồn, ưu tiên video chưa mở và nhiều kênh khác nhau.
    for(let i=0;i<32;i++)for(const pile of piles){
      const item=pile[i],v=item?.v;
      if(!v||chosen.has(v.id)||seen.has(v.id)||hiddenVideo(v))continue;
      chosen.add(v.id);
      const n=channels.get(v.channel)||0;
      channels.set(v.channel,n+1);
      if(item.bucket!==undefined){
        const bucket=p.channels.some(c=>c.q===v.channel)?0:item.bucket;
        (n<3?bins:deferred)[bucket].push(v);
      }else (n<3?output:overflow).push(v);
    }
    if(!job.t&&job.personal)return mixRecommendations(bins.map((bin,i)=>bin.concat(deferred[i])));
    return output.concat(overflow);
  }
  function repaint(job,list){
    if(page!==0||topic!==job.t)return;
    if(!list.length){updateFeed();return}
    if(job.more&&(topic||job.before.length>=5)){
      updateFeed(list);return;
    }
    featured=0;
    render();
  }
  function next(job){
    if(job!==pending)return;
    // Tối đa hai truy vấn đề xuất cùng lúc, tách riêng phần tìm kiếm.
    while(job.todo.length&&job.active.size<2){
      const source=job.todo.shift(),id=--serial;
      source.timeout=setTimeout(()=>found(id,[]),18500);
      job.active.set(id,source);
      send('search',{seq:id,query:source.q});
    }
    if(!job.active.size)finish(job);
  }
  function found(seq,items){
    const job=pending;
    const source=job?.active.get(seq);
    if(!source)return;
    clearTimeout(source.timeout);
    job.active.delete(seq);
    const list=items.filter(valid).map(v=>({...v,topic:classify(v.title+' '+v.channel)??source.t}));
    if(list.length){
      job.batches[source.index]={videos:list,bucket:source.bucket};
      job.g.used.push(source.q);
    }
    next(job);
  }
  function finish(job){
    job.batches=job.batches.filter(Boolean);
    const g=job.g;
    // Khi người dùng đã cuộn khỏi đầu trang, giữ lại đúng các thẻ đang xem.
    if(!job.more&&job.t===topic&&page===0&&scrollY>180&&(!job.t||job.before.length)){
      job.more=true;job.before=rows(job.t);
    }
    const list=rank(job);
    pending=null;
    g.attempt=Date.now();
    if(list.length){
      g.list=job.more?job.before.concat(list):list;
      g.failed=false;g.at=Date.now();g.revision=job.revision;
      for(const v of list)all.set(v.id,v);
      if(!job.t&&!db.private&&(!job.more||job.before.length<56)){
        db.home={at:g.at,list:g.list.slice(0,56)};persist();
      }
    }else{
      g.failed=true;
      if(page===0&&job.t===topic)toast(job.more?'Chưa có thêm video. Hãy làm mới sau.':'Chưa tải được đề xuất mới.');
    }
    repaint(job,list);
  }
  function cancel(){
    if(pending){
      const ids=new Set(pending.active.keys());
      for(const source of pending.active.values())clearTimeout(source.timeout);
      queue=queue.filter(v=>v.type!=='search'||!ids.has(v.seq));
      if(ids.size)send('cancelFeed',{ids:[...ids]});
    }
    pending=null;
  }
  function refresh(more=false,manual=false){
    if(page!==0||pending?.t===topic)return;
    cancel();
    const t=topic,g=group(t);
    if(!more){
      g.used=[];autoCount=0;
      if(manual)window.scrollTo(0,0);
    }
    const preferences=profile(),todo=plan(t,g,more,preferences);
    if(!todo.length){
      g.exhausted=true;updateFeed();return;
    }
    g.exhausted=false;
    const job={t,g,more,revision,profile:preferences,personal:todo[0].bucket===0,
      todo:todo.map((s,index)=>({...s,index})),batches:[],active:new Map(),before:g.list};
    pending=job;
    if(main.querySelector('.feedtitle'))updateFeed();else render();
    next(job);
  }
  function enter(){
    if(page!==0)return;
    const g=group(topic);
    if(pending&&pending.t!==topic)cancel();
    if(g.failed&&Date.now()-g.attempt<60000)return;
    if(!g.at||Date.now()-g.at>=ttl||(!topic&&revision!==g.revision))refresh();
  }
  function start(cache){
    cancel();groups.clear();
    if(!db.private&&cache&&Array.isArray(cache.list)&&Number.isFinite(cache.at)){
      const g=group(0);
      g.list=cache.list.filter(v=>valid(v)&&!hiddenVideo(v)).slice(0,56);g.at=cache.at;
      db.home={list:g.list,at:g.at};
      for(const v of g.list)all.set(v.id,v);
    }
    refresh();
  }
  function reset(){
    cancel();groups.clear();delete db.home;revision++;autoCount=0;
    if(page===0)refresh();
  }
  function status(t){
    const g=group(t),job=pending?.t===t?pending:null;
    if(job)return job.more?'Đang tải thêm…':'Đang cập nhật…';
    if(g.failed)return g.list.length?'Đang hiển thị đề xuất trước đó':'Đang hiển thị danh sách dự phòng';
    if(!g.at)return 'Đề xuất từ YouTube';
    return 'Cập nhật lúc '+new Date(g.at).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'});
  }
  function footer(t){
    const g=group(t);
    if(pending?.t===t)return '<div class="morefeed" role="status"><span class="spinner"></span></div>';
    if(g.exhausted||!g.list.length)return '<div class="morefeed">'+act('refresh','retry','Làm mới đề xuất','pill')+'</div>';
    return '<div class="morefeed">'+act('more','retry',g.failed?'Thử tải thêm':'Tải thêm video','pill')+'</div>';
  }
  let scrollFrame=0;
  function nearEnd(){
    scrollFrame=0;
    if(page!==0||pending||autoCount>=2||window.scrollY<100||!suggest.hidden||activeVideo||sheet.open)return;
    const g=group(topic);
    if(!g.list.length||g.failed||g.exhausted)return;
    if(window.scrollY+innerHeight>=document.documentElement.scrollHeight-Math.max(640,innerHeight*1.8)){autoCount++;refresh(true)}
  }
  window.addEventListener('scroll',()=>{
    if(page===0&&!scrollFrame&&!pending&&autoCount<2)scrollFrame=requestAnimationFrame(nearEnd);
  },{passive:true});
  function checkTime(){
    if(!document.hidden&&page===0&&!pending&&!activeVideo&&window.scrollY<100&&suggest.hidden&&!sheet.open)enter();
  }
  document.addEventListener('visibilitychange',checkTime);
  window.addEventListener('online',()=>{if(page===0&&group(topic).failed)refresh()});
  setInterval(checkTime,60000);
  return {rows,start,found,refresh,enter,reset,status,footer,cancel,changed(){revision++},loading:t=>pending?.t===t};
}
