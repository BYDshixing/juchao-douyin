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
  fire:'M13 2c.7 5-4 6-2 10 2-1 3-3 4-5 9 7 4 15-3 15C4 22 1 14 6 9c0 1 1 2 1 2s0-6 6-9Z',
  crown:'M2 6l5 4 5-7 5 7 5-4-3 11H5L2 6ZM6 21h12'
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
const label=r=>r.format==='comic'?'漫剧':'未标注体裁';
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const behavior=()=>reduce.matches?'instant':'smooth';
const mode=()=>['#comics','#changes'].includes(location.hash)?location.hash:'#overview';
const size=10;
let data,shown=[],sort='rank',direction=1,limit=50,page=1,loading=false,selected=null;
function link(url, text){
  if(!/^https:\/\/(www\.newrank\.cn|sichuan\.scol\.com\.cn|www\.duanjugongcheng\.com)\//.test(url))return '';
  return '<a href="'+esc(url)+'" rel="noopener noreferrer" target="_blank">'+text+icon('external')+'</a>';
}
function poster(r){
  const format=r.format==='comic'?'<span class="kind">漫剧</span>':'';
  return '<button class="poster" data-open="'+r.rank+'" title="'+esc(r.title)+'">'+
    '<span class="place" aria-hidden="true">0'+r.rank+'</span>'+
    '<span class="pos">'+icon('crown')+'<strong>TOP '+r.rank+'</strong>'+format+'</span>'+
    '<b class="cardTitle">'+esc(r.title)+'</b>'+
    '<span class="cardHeat">'+icon('fire')+'热度值 <strong>'+wan(r.heat)+'</strong></span>'+
    '<span class="open">'+icon('next')+'</span></button>';
}
function updateDate(d){
  $('date').textContent=d.date.replace(/-/g,'.')+'　周'+'日一二三四五六'[new Date(d.date+'T12:00:00Z').getUTCDay()];
  $('checked').textContent='采集于 '+new Date(d.checked).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false})+'（北京时间）';
  $('late').hidden=d.date>=new Date(Date.now()+8*3600e3).toISOString().slice(0,10);
  $('edition').textContent=d.date.replace(/-/g,'.');
  const sync=$('syncLine');
  const stamp=t=>new Date(t).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false});
  const stale=Date.now()-Date.parse(d.checked)>3*3600e3;
  const reason={robots:'来源访问规则待确认',rate_limit:'来源限流',timeout:'访问超时',network:'暂时无法连接',http_error:'来源暂不可用',invalid_data:'榜单校验未通过'};
  const msg=isFile?'离线快照':d.failure?
    stamp(d.failure.at)+' 检查失败，'+(reason[d.failure.reason]||'已保留上期数据'):
    stale?'同步延迟，显示最近成功数据':!$('late').hidden?'等待新一期日榜':'每小时检查日榜';
  const status=msg+'　·　最近采集 '+stamp(d.checked)+'（北京时间）';
  if(sync.textContent!==status)sync.textContent=status;
  sync.classList.toggle('warn',!isFile&&(stale||!!d.failure));
  sync.hidden=false;
  if(isFile){
    $('policy').textContent='离线快照 · 第三方日榜';
    $('share').hidden=true;
  }
}
function displaySummary(d){
  updateDate(d);
  $('posters').innerHTML=d.items.slice(0,3).map(poster).join('');
  $('posters').scrollLeft=0;
  $('pager').innerHTML=[1,2,3].map(i=>'<button aria-label="查看第 '+i+' 名" aria-pressed="'+(i===1)+'"></button>').join('');
  $('stats').innerHTML=[['上榜剧目',d.total,'#overview'],['漫剧',d.comics,'#comics'],['排名升降',d.up+d.down,'#changes']].map(([k,v,href])=>
    '<a href="'+href+'"><span>'+k+'</span><strong>'+v+'</strong><small>部</small></a>').join('');
  $('splits').innerHTML='<span class="up">↑ 上升 '+d.up+'</span><span class="down">↓ 下降 '+d.down+'</span><span>可对比 '+d.comparable+' 部</span>';
  const peak=Math.max(1,...d.bands.map(b=>b.avg||0));
  $('bars').innerHTML=d.bands.map(b=>'<div class="figure"><span>'+b.start+'–'+b.end+' 名</span><div class="track"><i style="width:'+pct(b.avg||0,peak)+'"></i></div><b>'+wan(b.avg)+'</b></div>').join('');
  const top=d.bands[0],end=d.bands.at(-1);
  $('compare').textContent=top.avg&&end.avg&&end.end-end.start===4&&top.avg>end.avg?
    '前 5 名的平均热度值为本期末 5 名的 '+(top.avg/end.avg).toFixed(1)+' 倍。':'按原榜每 5 名分组，热度值缺失的组留空。';
  $('donut').style.setProperty('--comics',pct(d.comics,d.total));
  $('donut').innerHTML='<div><b>'+pct(d.comics,d.total)+'</b>漫剧占比</div>';
  $('breakdown').innerHTML=[['漫剧',d.comics],['其他或未标注',d.total-d.comics]].map(([name,count])=>'<p><i></i>'+name+'<b>'+count+' 部</b></p>').join('');
}
function movement(change){
  if(!num(change))return '—';
  return change?'<span class="'+(change>0?'up':'down')+'">'+(change>0?'↑ ':'↓ ')+Math.abs(change)+'</span>':'持平';
}
function titles(r){
  return '<button class="drama" data-open="'+r.rank+'"><span><b>'+esc(r.title)+'</b>'+
         (r.format?'<small>漫剧</small>':'')+'</span></button>';
}
function render(){
  if(!data)return;
  const current=mode(),comics=current==='#comics',changes=current==='#changes',home=!changes&&!comics;
  document.querySelectorAll('nav a').forEach(el=>el.hash===current?el.setAttribute('aria-current','page'):el.removeAttribute('aria-current'));
  $('posters').hidden=$('pager').hidden=!home;
  document.querySelector('main h1').textContent=comics?'抖音漫剧热播榜':changes?'抖音短剧排名变化':'抖音爆款短剧日榜';
  $('topic').textContent=comics?'在榜漫剧':changes?'名次升降':'热播榜单';
  const keyword=$('query').value.trim().toLowerCase();
  shown=data.items.filter(r=>r.rank<=limit&&(comics?!!r.format:changes?!!r.change:true)&&r.title.toLowerCase().includes(keyword));
  shown.sort((a,b)=>num(a[sort])&&num(b[sort])?(a[sort]-b[sort])*direction||a.rank-b.rank:Number(num(b[sort]))-Number(num(a[sort])));
  document.querySelectorAll('[data-sort]').forEach(el=>{
    const th=el.closest('th');
    if(el.dataset.sort===sort)th.setAttribute('aria-sort',direction===1?'ascending':'descending');
    else th.removeAttribute('aria-sort');
  });
  $('order').value=sort+':'+direction;
  document.querySelectorAll('[data-range]').forEach(el=>{
    const n=+el.dataset.range;
    el.hidden=n!==50&&n>=data.total;
    el.setAttribute('aria-pressed',String(n===limit));
  });
  $('scope').textContent=comics?'仅显示有漫剧标注的作品，保留在抖音原榜的名次。':changes?
    '本期 '+data.comparable+' 部有上期名次，仅列出有升降的作品。':
    (data.total<50?'监测前 50 名，本期来源公布 '+data.total+' 部。':'本期收录前 50 名。')+'热度值不等于播放量。';
  $('count').textContent=shown.length+' 部';
  $('export').title='导出当前筛选范围的 '+shown.length+' 部';
  const totalPages=Math.max(1,Math.ceil(shown.length/size));
  page=Math.min(page,totalPages);
  const start=(page-1)*size;
  $('rows').innerHTML=shown.slice(start,start+size).map(r=>
    '<tr><td><span class="rank r'+r.rank+'">'+r.rank+'</span></td><th scope="row">'+titles(r)+'</th>'+
    '<td data-label="热度值" class="heat">'+wan(r.heat)+(num(r.relative)?'<div class="bar"><i style="width:'+r.relative+'%"></i></div>':'')+'</td>'+
    '<td data-label="变化" class="movement">'+movement(r.change)+'</td>'+
    '<td><button class="details" data-open="'+r.rank+'" aria-label="查看第 '+r.rank+' 名详情">'+icon('next')+'</button></td></tr>').join('');
  $('pageText').textContent='显示 '+(start+1)+'–'+Math.min(page*size,shown.length)+' 部，共 '+shown.length+' 部';
  $('pages').parentElement.hidden=!shown.length;
  const controls=Array.from({length:totalPages},(_,i)=>i+1);
  $('pages').innerHTML=totalPages===1?'':controls.map(n=>'<button data-page="'+n+'" aria-label="第 '+n+' 页" '+(page===n?'aria-current="page"':'')+'>'+n+'</button>').join('');
  $('empty').hidden=shown.length>0;
  $('empty').querySelector('p').textContent=keyword||limit<50?'当前范围没有匹配的剧目':comics?'本期没有来源明确标注的漫剧':'本期暂无可对比的排名升降';
  $('export').disabled=!shown.length;
  visibleHeader();
}
function show(title,html){
  $('dialogTitle').textContent=title;
  $('body').innerHTML=html;
  $('detail').showModal();
}
function details(r){
  selected=r;
  const group=data.bands.find(b=>b.start<=r.rank&&b.end>=r.rank);
  const metric=(name,value)=>'<div><dt>'+name+'</dt><dd>'+value+'</dd></div>';
  const previous=num(r.change)?metric('上期排名','第 '+(r.rank+r.change)+' 名')+metric('排名变化',movement(r.change)):'';
  const heat=num(r.heat)?metric('热度值',wan(r.heat)):'';
  const average=num(group.avg)?metric('第 '+group.start+'–'+group.end+' 名平均热度值',wan(group.avg)):'';
  const relative=num(r.relative)?'<div class="relativeHeat"><span>相对本期最高热度</span><strong>'+r.relative+'%</strong>'+
    '<div class="track"><i style="width:'+r.relative+'%"></i></div></div>':'';
  show(r.title,'<p>'+esc(data.date)+'　抖音爆款短剧日榜'+(r.format?'　漫剧':'')+'</p>'+
    '<dl class="metrics">'+metric('本期排名','第 '+r.rank+' 名')+heat+previous+average+'</dl>'+relative+
    link(r.proof,'相关报道')+(isFile?'':'<button id="shareTitle" class="plain">分享本剧'+icon('share')+'</button>'));
}
$('detail').addEventListener('close',()=>{selected=null});
$('about').onclick=()=>show('数据说明',
  '<p><strong>抖音热播日榜</strong><br>来源为短剧工程的抖音平台榜，最多收录前 50 名。本期实际公布 '+(data?.total||'—')+' 部。不同平台、日期和榜单分别统计。</p>'+
  '<p><strong>热度和升降</strong><br>热度值按来源的万为单位显示。横条表示相对本期最高热度的比例。升降只比较有依据的上期名次，缺少对照时显示“—”。</p>'+
  '<p><strong>漫剧</strong><br>来源明确标注的各类漫剧合并统计。未标注的作品不推断体裁。</p>'+
  '<p><strong>榜期</strong><br>'+(isFile?'此文件为离线快照，保留生成时的榜期。':'云端计划每小时检查一次第三方日榜，遇到限流或缓存要求时顺延。网页每分钟读取已发布数据，不能反映抖音实时播放量。')+'原榜链接会打开来源最新一期。导出包含筛选后的全部页。</p>'+
  link(board,'短剧工程日榜')+link('https://www.duanjugongcheng.com/cn/data-disclaimer','来源声明'));
function reset(){
  $('query').value='';
  page=1;sort='rank';direction=1;limit=50;
  render();
}
function toTop(){window.scrollTo({top:0,behavior:behavior()})}
function toRanking(){ $('ranking').scrollIntoView({block:'start',behavior:behavior()}) }
function route(){
  if(['#ai-comic','#other-comic'].includes(location.hash))history.replaceState(null,'','#comics');
  reset();toTop();
}
$('query').oninput=()=>{page=1;render()};
document.querySelectorAll('[data-sort]').forEach(el=>el.onclick=()=>{
  const key=el.dataset.sort;
  direction=sort===key?-direction:key==='rank'?1:-1;
  sort=key;page=1;render();
});
$('order').onchange=()=>{
  const [key,dir]=$('order').value.split(':');
  sort=key;direction=+dir;page=1;render();
};
$('filters').onclick=e=>{
  const b=e.target.closest('[data-range]');
  if(b){limit=+b.dataset.range;page=1;render()}
};
$('pages').onclick=e=>{
  const b=e.target.closest('[data-page]');
  if(!b||page===+b.dataset.page)return;
  page=+b.dataset.page;render();toRanking();
  $('rows').querySelector('button')?.focus({preventScroll:true});
};
$('reset').onclick=()=>{if(!$('query').value&&limit===50)location.hash='overview';else reset()};
$('top').onclick=toTop;
window.addEventListener('hashchange',route);
document.addEventListener('click',e=>{
  const entry=e.target.closest('[data-open]')||e.target.closest('#rows tr')?.querySelector('.drama');
  if(entry)details(data.items.find(r=>r.rank===+entry.dataset.open));
  const a=e.target.closest('a[href^="#"]');
  if(a&&a.hash===location.hash&&!e.ctrlKey&&!e.metaKey){e.preventDefault();route()}
  if(e.target.closest('#shareTitle'))share(selected);
});
$('pager').onclick=e=>{
  const btn=e.target.closest('button');
  if(btn){
    const n=[...$('pager').children].indexOf(btn);
    $('posters').children[n].scrollIntoView({block:'nearest',inline:'start',behavior:behavior()});
  }
};
$('posters').addEventListener('scroll',()=>{
  const w=$('posters').firstElementChild?.offsetWidth||1;
  const box=$('posters');
  const n=box.scrollLeft+box.clientWidth>=box.scrollWidth-2?2:Math.round(box.scrollLeft/(w+12));
  Array.from($('pager').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
},{passive:true});
$('export').onclick=()=>{
  const rows=[['榜期','排名','剧名','热度值','相对本期最高热度(%)','排名变化','体裁','数据来源'],
    ...shown.map(r=>[data.date,r.rank,r.title,r.heat,r.relative,r.change,label(r),board])];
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
let dismiss;
function notice(message){
  const msg=document.querySelector('.toast');
  if($('detail').open)$('detail').appendChild(msg);else document.body.appendChild(msg);
  msg.textContent=message;msg.hidden=false;
  clearTimeout(dismiss);dismiss=setTimeout(()=>msg.hidden=true,2400);
}
async function share(row){
  const address=new URL(location.href);
  address.search='';address.hash=mode();
  if(row&&data){
    address.searchParams.set('day',data.date);address.searchParams.set('rank',row.rank);
    address.searchParams.set('name',row.title);
  }
  try{
    if(navigator.share&&matchMedia('(pointer:coarse)').matches){
      await navigator.share({url:address.href,title:row?.title||document.title});
      return;
    }
    await navigator.clipboard.writeText(address.href);
    notice(row?'本剧链接已复制':'页面链接已复制');
  }catch(error){
    if(error.name==='AbortError')return;
    const input='<input readonly aria-label="复制链接" value="'+esc(address.href)+'">';
    if($('detail').open){
      $('body').querySelector('input')?.remove();
      $('body').insertAdjacentHTML('beforeend',input);
    }else show('复制链接',input);
    $('body').querySelector('input').select();
  }
}
$('share').onclick=()=>share();
function openShared(){
  const url=new URL(location.href),q=url.searchParams;
  if(!q.has('rank'))return;
  const found=data.items.find(r=>r.rank===+q.get('rank')&&r.title===q.get('name')&&data.date===q.get('day'));
  if(found)details(found);else notice('分享的榜期或剧目已变更，现展示最新日榜');
  history.replaceState(null,'',url.pathname+url.hash);
}
const nativeScroll=CSS.supports('(animation-timeline: view()) and (animation-range: entry)');
let queued=false;
function visibleHeader(){
  if(queued)return;
  queued=true;
  requestAnimationFrame(()=>{
    queued=false;
    const offset=window.scrollY;
    document.querySelector('header').classList.toggle('pinned',offset>6);
    if(!nativeScroll&&!reduce.matches){
      const room=document.documentElement.scrollHeight-innerHeight;
      $('progress').style.transform='scaleX('+Math.min(1,Math.max(0,offset/Math.max(1,room)))+')';
    }
  });
}
window.addEventListener('scroll',visibleHeader,{passive:true});
function initMotion(){
  if(reduce.matches||nativeScroll||!('IntersectionObserver' in window))return;
  const io=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      entry.target.classList.add('arrived');io.unobserve(entry.target);
    }
  });
  document.querySelectorAll('.reveal,.focus,.pages,footer').forEach(el=>io.observe(el));
}
function valid(d){
  const integer=Number.isInteger;
  return integer(d.total)&&d.total>=30&&d.total<=50&&d.items.length===d.total&&
    d.bands.length===Math.ceil(d.total/5)&&/^\d{4}-\d{2}-\d{2}$/.test(d.date)&&num(Date.parse(d.checked))&&
    ['comics','up','down','comparable'].every(k=>integer(d[k])&&d[k]>=0&&d[k]<=d.total)&&
    d.bands.every((b,i)=>b.start===i*5+1&&b.end===Math.min(i*5+5,d.total)&&(b.avg===null||num(b.avg)))&&
    d.items.every((r,i)=>r.rank===i+1&&typeof r.title==='string'&&r.title.trim()&&
      (r.heat===null||num(r.heat))&&(r.change===null||integer(r.change))&&
      (r.relative===null||num(r.relative)&&r.relative>=0&&r.relative<=100)&&[null,'comic'].includes(r.format))&&
    d.comics===d.items.filter(r=>r.format==='comic').length;
}
async function load(){
  if(loading||$('detail').open)return;
  loading=true;
  try{
    const embedded=!data&&$('brief');
    const response=embedded?null:await fetch('./brief.json',{cache:'no-cache',signal:AbortSignal.timeout?.(18000)});
    if(!embedded&&!response.ok)throw Error();
    const next=embedded?JSON.parse(embedded.textContent):await response.json();
    if(!valid(next)||data&&(next.date<data.date||Date.parse(next.checked)<Date.parse(data.checked)))throw Error();
    $('error').hidden=true;
    if(data&&data.date===next.date&&JSON.stringify(data.items)===JSON.stringify(next.items)){
      data=next;updateDate(data);return;
    }
    if($('detail').open)return;
    const first=!data;
    data=next;displaySummary(data);
    $('report').hidden=false;
    if(first){route();initMotion();openShared()}else{if(limit===30&&data.total<=30)limit=50;render()}
  }catch{
    $('error').hidden=false;
    $('error').textContent=data?'刷新失败，保留最近成功的日榜。':'日榜加载失败，请刷新或查看原榜。';
    if(!data)$('date').textContent='榜期待确认';
  }finally{loading=false}
}
load();
if(!isFile)setInterval(()=>{if(!document.hidden)load()},60000);
