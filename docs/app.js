'use strict';
const $ = id => document.getElementById(id);
const svg = {
  calendar:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2M7 3v4m10-4v4M3 10h18',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.3',
  share:'M12 15V3m-5 5 5-5 5 5M5 11H3v9a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-9h-2',
  external:'M14 3h7v7M21 3 10 14m0-10H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-5',
  download:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  close:'M5 5l14 14M19 5 5 19',next:'M9 5l7 7-7 7',arrow:'M12 20V4m-6 6 6-6 6 6',
  movie:'M3 5h18v15H3zM3 10h18M7 5l3 5m3-5 3 5m-5 3 3 2-3 2z',
  fire:'M13 2c.7 5-4 6-2 10 2-1 3-3 4-5 9 7 4 15-3 15C4 22 1 14 6 9c0 1 1 2 1 2s0-6 6-9Z',
  ai:'M5 3h11l4 4v13H5zM5 15l5-5 10 10M14 4v5h6M2 7v15h14',
  trend:'M3 4v16h18M7 15l5-5 3 3 6-7m-5 0h5v5'
};
function icon(key){
  return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+svg[key]+'"/></svg>';
}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const board='https://www.duanjugongcheng.com/cn/bangdan/douyin';
const isFile=location.protocol==='file:';
const esc=v=>String(v).replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const pct=(x,y)=>(100*x/y).toFixed(1)+'%';
const num=Number.isFinite;
const wan=n=>num(n)?Number((n/10000).toFixed(2)).toLocaleString('zh-CN')+'万':'—';
const isAI=r=>r.format==='ai_comic';
const label=r=>isAI(r)?'AI 漫剧':r.format==='comic'?'漫剧':'未标注体裁';
const palette=[['#384876','#99a9d9'],['#934637','#e6a284'],['#31665a','#83b4aa'],['#695397','#cca1dc'],['#9f6132','#efbf73'],['#2b526c','#88c2d0'],['#703b4f','#d89494']];
let data, shown=[], sort='rank', direction=1;
function link(url, text){
  if(!/^https:\/\/(www\.newrank\.cn|sichuan\.scol\.com\.cn|www\.duanjugongcheng\.com)\//.test(url))return '';
  return '<a href="'+esc(url)+'" rel="noopener noreferrer" target="_blank">'+text+icon('external')+'</a>';
}
function displaySummary(d){
  $('date').textContent='榜期 '+d.date;
  const checked=new Date(d.checked);
  $('checked').textContent='最近采集 '+checked.toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})+'（北京时间）';
  const today=new Date(Date.now()+8*3600e3).toISOString().slice(0,10);
  $('late').hidden=d.date>=today;
  $('late').textContent='历史榜期';
  if(isFile){
    $('policy').textContent='离线快照 · 第三方榜单，非抖音官方统计';
    $('share').hidden=true;
  }
  const champion=d.items.find(r=>r.rank===1);
  const stats=[
    ['movie','','日榜监测',d.total,'部','前 3 名 · 漫剧 · 排名变化',''],
    ['fire','orange','榜首热度值',wan(champion.heat).replace('万',''),num(champion.heat)?'万':'',esc(champion.title),''],
    ['ai','violet','已核实 AI 漫剧',d.ai,'部','漫剧共 '+d.comics+' 部','#ai-comic'],
    ['trend','green','排名升降',d.up+d.down,'部','<span class="up">↑ '+d.up+' 上升</span>　<span class="down">↓ '+d.down+' 下降</span>','#changes']
  ];
  $('stats').innerHTML=stats.map(([ic,cls,name,val,unit,sub,url])=>{
    const tag=url?'a':'div';
    return '<'+tag+(url?' href="'+url+'"':'')+' class="metric"><div class="ico '+cls+'">'+icon(ic)+'</div><div class="content"><div class="desc">'+name+
      '</div><div class="value">'+val+'<small>'+unit+'</small></div><div class="small">'+sub+'</div></div>'+
      (url?'<span class="chev">'+icon('next')+'</span>':'')+'</'+tag+'>';
  }).join('');
  const peak=Math.max(1,...d.bands.map(b=>b.avg||0));
  $('bars').innerHTML=d.bands.map(b=>'<div class="figure"><span>'+b.start+'–'+b.end+' 名</span><div class="track"><i style="width:'+pct(b.avg||0,peak)+'"></i></div><b>'+wan(b.avg)+'</b></div>').join('');
  const ring=$('donut');
  ring.style.setProperty('--ai',pct(d.ai,d.total));
  ring.style.setProperty('--comics',pct(d.comics,d.total));
  ring.innerHTML='<div><b>'+pct(d.comics,d.total)+'</b>漫剧占比</div>';
  $('breakdown').innerHTML=[['AI 漫剧',d.ai],['其余漫剧',d.comics-d.ai],['其他或未标注',d.total-d.comics]].map(([name,count])=>'<p><i></i>'+name+'<b>'+count+' 部</b></p>').join('');
}
function movement(change){
  if(!num(change))return '—';
  return change?'<span class="'+(change>0?'up':'down')+'">'+(change>0?'↑ ':'↓ ')+Math.abs(change)+'</span>':'持平';
}
function render(){
  if(!data)return;
  const mode=['#ai-comic','#changes'].includes(location.hash)?location.hash:'#overview';
  document.querySelectorAll('nav a').forEach(el=>el.hash===mode?el.setAttribute('aria-current','page'):el.removeAttribute('aria-current'));
  const ai=mode==='#ai-comic', moves=mode==='#changes';
  $('topic').textContent=ai?'AI 漫剧':moves?'榜单变化':'重点剧目';
  $('scope').textContent=ai?'列出有明确依据的代表作，点击剧名查看原文与出品方。':moves?
    '共 '+data.comparable+' 部可对比，列出升降幅度最大的代表作。':'精选前三名、已核实的 AI 漫剧和升降代表作，沿用原榜名次。';
  const keyword=$('query').value.trim().toLowerCase();
  shown=data.items.filter(r=>(ai?isAI(r):moves?!!r.change:true)&&r.title.toLowerCase().includes(keyword));
  shown.sort((a,b)=>num(a[sort])&&num(b[sort])?(a[sort]-b[sort])*direction||a.rank-b.rank:Number(num(b[sort]))-Number(num(a[sort])));
  document.querySelectorAll('[data-sort]').forEach(el=>{
    const th=el.closest('th');
    if(el.dataset.sort===sort)th.setAttribute('aria-sort',direction===1?'ascending':'descending');
    else th.removeAttribute('aria-sort');
  });
  $('count').textContent=shown.length+' 部';
  const peak=Math.max(...data.items.map(r=>r.heat||0),1);
  $('rows').innerHTML=shown.map(r=>{
    const [a,b]=palette[data.items.indexOf(r)%palette.length];
    return '<tr><td><span class="rank r'+r.rank+'">'+r.rank+'</span></td>'+
      '<th scope="row"><button class="drama" data-open="'+r.rank+'"><span aria-hidden="true" class="art" style="--a:'+a+';--b:'+b+'">'+esc(Array.from(r.title)[0])+'</span>'+
      '<span><b>'+esc(r.title)+'</b><small class="'+(isAI(r)?'ai':'')+'">'+label(r)+'</small></span></button></th>'+
      '<td data-label="热度值" class="heat">'+wan(r.heat)+(num(r.heat)?'<div class="bar"><i style="width:'+pct(r.heat,peak)+'"></i></div>':'')+'</td>'+
      '<td data-label="变化" class="movement">'+movement(r.change)+'</td>'+
      '<td><button class="details" data-open="'+r.rank+'" aria-label="查看第 '+r.rank+' 名详情">'+icon('next')+'</button></td></tr>';
  }).join('');
  $('empty').hidden=shown.length>0;
  $('empty').querySelector('p').textContent=keyword?'没有匹配的剧名':ai?'本期暂无可核实的 AI 漫剧':'本期暂无有据可查的排名升降';
  $('export').disabled=!shown.length;
}
function show(title,html){
  $('dialogTitle').textContent=title;
  $('body').innerHTML=html;
  $('detail').showModal();
}
$('rows').onclick=e=>{
  const trigger=e.target.closest('[data-open]');
  if(!trigger)return;
  const r=data.items.find(item=>item.rank===Number(trigger.dataset.open));
  const note=r.note||(r.format==='comic'?'来源仅标注漫剧，制作方式尚未核实。':'本期没有明确的漫剧体裁标注。');
  show(r.title,'<p><strong>'+esc(data.date)+'　日榜第 '+r.rank+' 名</strong></p>'+
    '<p>热度值　'+wan(r.heat)+'　　 排名变化　'+movement(r.change)+'</p>'+
    '<p>体裁　'+label(r)+(r.publisher?'<br>出品方　'+esc(r.publisher):'')+'</p><p>'+esc(note)+'</p>'+
    '<p>来源未提供这部剧的播放量。</p>'+link(r.proof,'查看核实原文')+link(board,'查看来源日榜'));
};
$('about').onclick=()=>show('数据说明',
  '<p><strong>监测范围</strong><br>统计短剧工程抖音日榜前 30 名。公开页列出前三名、两部以内的 AI 漫剧代表作，以及上升和下降幅度最大的作品。同一剧目只列一次。</p>'+
  '<p><strong>指标口径</strong><br>热度值沿用来源单位，分组图为每五部作品的平均值。来源缺少热度时该组留空。仅对有上期排名的剧目计算升降。</p>'+
  '<p><strong>AI 漫剧</strong><br>须有明确标签或能核对作品和出品方的公开证据。其余漫剧的制作方式待核实。首字图为占位图。</p>'+
  '<p><strong>更新方式</strong><br>'+(isFile?'当前文件保留生成时的榜期。':'每天检查一次日榜，来源异常时保留最近成功的榜期。')+'来源链接指向最新公布的榜单，可能和此处榜期不同。</p>'+
  link(board,'短剧工程日榜')+link('https://www.duanjugongcheng.com/cn/data-disclaimer','来源声明'));
$('query').oninput=render;
document.querySelectorAll('[data-sort]').forEach(el=>el.onclick=()=>{
  const key=el.dataset.sort;
  direction=sort===key?-direction:key==='rank'?1:-1;
  sort=key;
  render();
});
function reset(){
  $('query').value='';
  sort='rank';direction=1;
  render();
}
window.addEventListener('hashchange',reset);
document.querySelectorAll('a[href^="#"]').forEach(el=>el.addEventListener('click',()=>{if(!location.hash||el.hash===location.hash)reset()}));
$('reset').onclick=()=>{location.hash='overview';reset()};
$('export').onclick=()=>{
  const rows=[['榜期','排名','剧名','热度值','排名变化','体裁','出品方','核实来源','数据来源'],
    ...shown.map(r=>[data.date,r.rank,r.title,r.heat,r.change,label(r),r.publisher,r.proof,board])];
  const csv=rows.map(row=>row.map(val=>{
    let s=String(val??'');
    if(typeof val==='string'&&/^\s*[=+@\-]/.test(s))s="'"+s;
    return '"'+s.replace(/"/g,'""')+'"';
  }).join(',')).join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
  a.download='剧潮-'+$('topic').textContent+'-'+data.date+'.csv';
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);
};
$('share').onclick=async()=>{
  try{
    if(navigator.share&&matchMedia('(pointer:coarse)').matches){
      await navigator.share({url:location.href,title:document.title});
      return;
    }
    await navigator.clipboard.writeText(location.href);
    const msg=document.querySelector('.toast');
    msg.textContent='当前页面链接已复制';msg.hidden=false;
    setTimeout(()=>msg.hidden=true,2500);
  }catch(error){
    if(error.name==='AbortError')return;
    show('复制链接','<input readonly aria-label="页面链接" value="'+esc(location.href)+'">');
    $('body').querySelector('input').select();
  }
};
async function load(){
  try{
    const offline=$('brief');
    const response=offline?null:await fetch('./brief.json',{cache:'no-cache'});
    if(!offline&&!response.ok)throw Error();
    const next=offline?JSON.parse(offline.textContent):await response.json();
    if(next.total!==30||next.bands.length!==6||!next.items.length||next.items.length>7||
        !next.items.some(r=>r.rank===1)||!/^\d{4}-\d{2}-\d{2}$/.test(next.date)||
        !['total','ai','comics','up','down','comparable'].every(key=>Number.isInteger(next[key]))||
        next.bands.some(b=>![b.start,b.end].every(Number.isInteger))||
        next.items.some(r=>!Number.isInteger(r.rank)||typeof r.title!=='string'))throw Error();
    data=next;
    displaySummary(data);render();
    $('error').hidden=true;$('report').hidden=false;
  }catch{
    $('error').hidden=false;
    $('error').textContent=data?'刷新失败，保留最近成功的日榜。':'日榜加载失败，请稍后刷新或查看来源榜单。';
    if(!data)$('date').textContent='榜期待确认';
  }
}
load();
if(!isFile)setInterval(()=>{if(!document.hidden&&!$('detail').open)load()},60000);
