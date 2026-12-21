// Dữ liệu xem chỉ nằm trên bản ghi lịch sử, không sao chép sang Đã lưu.
function channelKey(v){
  return String(v.channel||'').normalize('NFC').trim().toLowerCase();
}
function sameChannel(a,b){
  if(a.channelId&&b.channelId)return a.channelId===b.channelId;
  const key=channelKey(a);
  return !!key&&key!=='youtube'&&key===channelKey(b);
}
function hiddenVideo(v){
  return db.hidden.some(item=>item.id===v.id)||db.blocked.some(item=>sameChannel(item,v));
}
function mergeWatch(old,report){
  if(!report||!Number.isFinite(report.length)||report.length<=0||
     !Number.isFinite(report.position)||report.position<=0||report.position>report.length+1||
     !Number.isFinite(report.seconds)||report.seconds<0.5||!Array.isArray(report.ranges)||report.ranges.length>100)return old;
  const length=report.length;
  const segments=[...(old?.ranges||[]),...report.ranges].filter(r=>
    Array.isArray(r)&&Number.isFinite(r[0])&&Number.isFinite(r[1])&&r[0]>=0&&r[1]>r[0]&&r[1]<=length+1
  ).sort((a,b)=>a[0]-b[0]);
  const ranges=[];
  for(const [start,end] of segments){
    const last=ranges[ranges.length-1];
    if(last&&start<=last[1])last[1]=Math.max(last[1],end);
    else ranges.push([start,end]);
  }
  if(!ranges.length)return old;
  // Xem lại làm tăng thời gian xem nhưng không tăng độ phủ nội dung.
  const coverage=Math.min(1,ranges.reduce((n,r)=>n+r[1]-r[0],0)/length);
  const seconds=(old?.seconds||0)+report.seconds;
  const skipped=seconds<5&&coverage<0.15&&!report.ended;
  return {seconds,coverage,skipped,length,position:report.position,ranges:ranges.slice(-100),
    finished:report.ended===true||report.position>=length-Math.min(5,length*0.05)};
}
function resumePoint(v){
  const w=v?.watch;
  return !db.private&&w&&!w.finished&&w.position>=3&&(w.seconds>=5||w.coverage>=0.15)
    ?Math.floor(w.position):0;
}
function watchScore(v){
  const w=v.watch;
  if(!w)return 0;
  if(w.skipped)return -4;
  return 2+Math.min(8,Math.log2(1+w.seconds/10))+w.coverage*10;
}
function mixRecommendations(buckets,cap=30){
  // Mỗi nhóm mười vị trí có 7 yêu thích, 2 liên quan và 1 khám phá.
  const pattern=[0,0,1,0,0,2,0,1,0,0],out=[],index=[0,0,0];
  const total=buckets.reduce((n,b)=>n+b.length,0);
  const full=Math.min(Math.floor(buckets[0].length/7),Math.floor(buckets[1].length/2),buckets[2].length);
  const limit=Math.min(cap,full?10*full:total);
  while(out.length<limit){
    const preferred=pattern[out.length%10];
    const slot=[preferred,0,1,2].find(i=>index[i]<buckets[i].length);
    if(slot===undefined)break;
    out.push(buckets[slot][index[slot]++]);
  }
  return out;
}
