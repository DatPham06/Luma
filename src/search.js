// YouTube có thể gửi JSON trực tiếp hoặc một chuỗi JS trên bản di động.
// Chỉ giải mã dữ liệu của ytInitialData, không thực thi mã trên trang.
function searchData(html) {
  const marker = /(?:\bytInitialData|window\["ytInitialData"\])\s*=\s*(?=[{'"])/.exec(html);
  if (!marker) throw new Error('Không đọc được kết quả từ YouTube. Hãy thử lại sau.');
  const start = marker.index + marker[0].length;
  const end = html.indexOf('<\/script>',start);
  if (end < 0) throw new Error('Trang kết quả tải chưa đầy đủ.');
  const raw = html.slice(start,end).trim().replace(/;\s*$/,'').trim();
  if (raw.startsWith('{')) return JSON.parse(raw);
  if (raw[raw.length-1] !== raw[0]) throw new Error('Dữ liệu tìm kiếm không hợp lệ.');
  const escapes = {n:'\n', r:'\r', t:'\t', b:'\b', f:'\f'};
  const decoded = raw.slice(1,-1).replace(/\\(x[\da-fA-F]{2}|u[\da-fA-F]{4}|[\\/'"nrtbf])/g,
    (_,s)=>s.length>1?String.fromCharCode(parseInt(s.slice(1),16)):(escapes[s]||s));
  return JSON.parse(decoded);
}
function readResults(html) {
  const data = searchData(html);
  const rows = data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents
    || data.contents?.sectionListRenderer?.contents;
  if (!rows) throw new Error('YouTube đang yêu cầu xác nhận hoặc đã thay đổi trang tìm kiếm.');
  const value = x => (x?.simpleText || x?.runs?.map(t=>t.text).join('') || x?.content || '').trim();
  const list = [], ids = new Set();
  for (const group of rows) {
    for (const item of group.itemSectionRenderer?.contents || []) {
      const v = item.videoRenderer || item.videoWithContextRenderer || item.compactVideoRenderer;
      if (!v || v.upcomingEventData || v.promotedMetadata || !/^[\w-]{11}$/.test(v.videoId) || ids.has(v.videoId)) continue;
      const title = value(v.title) || value(v.headline);
      const duration = value(v.lengthText) || value(v.thumbnailOverlays?.find(x=>x.thumbnailOverlayTimeStatusRenderer)?.thumbnailOverlayTimeStatusRenderer?.text);
      if (!title || !/^(?:\d+:)?\d{1,3}:\d\d$/.test(duration)) continue;
      const avatar = v.channelThumbnailSupportedRenderers?.channelThumbnailWithLinkRenderer?.thumbnail?.thumbnails?.[0]?.url
        || v.channelThumbnail?.thumbnails?.[0]?.url || '';
      const owner=[v.ownerText,v.longBylineText,v.shortBylineText].find(x=>x?.runs?.[0]?.navigationEndpoint?.browseEndpoint);
      const channelId=owner?.runs[0].navigationEndpoint.browseEndpoint.browseId;
      ids.add(v.videoId);
      list.push({id:v.videoId,title:title.slice(0,220),channel:(value(v.ownerText)||value(v.longBylineText)||value(v.shortBylineText)||'YouTube').slice(0,110),
        channelId:/^UC[\w-]{22}$/.test(channelId)?channelId:'',
        duration,avatar:/^https:\/\/yt3\.(?:ggpht\.com|googleusercontent\.com)\//.test(avatar)?avatar:'',
        views:value(v.shortViewCountText) || value(v.viewCountText),date:value(v.publishedTimeText)});
    }
  }
  return list.slice(0,32);
}
