'use strict';
const $ = id => document.getElementById(id);
const paths = {
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon:'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
  expand:'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
  calendar:'M4 5h16v16H4ZM8 3v4M16 3v4M4 10h16',
  download:'M3 16v5h18v-5M12 3v13M7 11l5 5 5-5',

  gear:'M9 5 10 2h4l1 3 2 1 3-.5 2 3.5-2 2v2l2 2-2 3.5-3-.5-2 1-1 3h-4l-1-3-2-1-3 .5L2 15l2-2v-2L2 9l2-3.5 3 .5Z M15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0Z',
  eye:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hidden:'M3 3l18 18M9 5.5Q17 3 22 12l-3 4M5 8l-3 4q5 9 13 6.5',
  wallet:'M20 10V6H5a2 2 0 1 1 0-4h12v4M3 4v14a2 2 0 0 0 2 2h15v-5M16 10h6v5h-6a2.5 2.5 0 0 1 0-5Z',
  case:'M4 7h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V9q0-2 2-2ZM8 7V3h8v4M2 12q10 4 20 0M12 12v4',
  lock:'M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5ZM12 14v3',
  down:'m6 9 6 6 6-6',arrow:'m9 6 6 6-6 6',plus:'M5 12h14M12 5v14',x:'m6 6 12 12M6 18 18 6',
  search:'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 1 1 15 0ZM16 16l5 5',
  filter:'M3 5h18M6 12h12M9 19h6',
  check:'m5 12 4 4L19 6',
  sort:'M8 4v16M4 8l4-4 4 4M16 20V4m-4 12 4 4 4-4',
  sortAsc:'M12 20V4M6 10l6-6 6 6',sortDesc:'M12 4v16M6 14l6 6 6-6',
  edit:'M15 5l4 4M4 20l1-5L17 3q1-1 2 0l2 2q1 1 0 2L9 19ZM14 20h7',
  tip:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM12 11v5M12 7.5v.3',
  gold:'M3.5 14H10l1.6 6H2ZM14 14h6.5l1.5 6h-9.6ZM9 5h6l2 6H7Z',
  engine:'M3 13l7-4 1-6q1-2 2 0l1 6 7 4v2l-7-1-1 5 2 2v1l-3-1-3 1v-1l2-2-1-5-7 1Z',
  fund:'M3 3v18h18M6 15l5-6 4 3 6-8m-5 0h5v5',
  globe:'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20Z',
  stack:'M2 7l10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5'
};
const icon=k=>'<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));

// 示例资产与行情相互独立。只有主动订阅的代码才会被查询。
const names=['权益基金','股票','债券基金','混合基金','现金'];
const demoTargets=[28,17,19,13,23];
const targetKey='portfolio-demo.targets';
function validTargets(row){
 return Array.isArray(row)&&row.length===names.length&&
  row.every(v=>Number.isFinite(v)&&v>=0&&v<=100&&Math.round(v*100)/100===v)&&
  row.reduce((sum,v)=>sum+Math.round(v*100),0)===10000;
}
function loadTargets(){
 try{
  const row=JSON.parse(localStorage.getItem(targetKey));
  if(validTargets(row))return row;
 }catch{}
 return null;
}
let targets=loadTargets()||demoTargets;
const colors=['#537fdb','#8972cc','#4aaac7','#eab050','#159982'];
const symbols=['fund','stack','case','wallet','wallet'];
const positionsKey='portfolio-demo.positions';
const themeKey='portfolio-demo.theme';
const apiCode=/^(?:(?:sh|sz|f)[0-9]{6}|us[A-Z]{1,16}|XAUUSD)$/;
const isDomestic=k=>/^(sh|sz)[0-9]{6}$/.test(k);
const demoKeys=Array.from('ABCDEF',letter=>'DEMO-'+letter);
const planLabels=window.InvestPlan.labels;
function examples(){
 return [
  {nm:planLabels[0],cat:0,val:12750,code:'EX-A',scheduled:true},
  {nm:planLabels[1],cat:2,val:8650,code:'EX-B',scheduled:true},
  {nm:planLabels[2],cat:3,val:5520,code:'EX-C',scheduled:true},
  {nm:planLabels[3],cat:1,val:11720,code:'EX-D',scheduled:true},
  {nm:'示例现金',cat:4,val:window.InvestPlan.cashSnapshot.total/100,code:'',scheduled:false}
 ];
}
function loadPositions(){
 try{
  const list=JSON.parse(localStorage.getItem(positionsKey));
  if(Array.isArray(list)&&list.every(r=>r&&typeof r.nm==='string'&&typeof r.code==='string'
      &&Number.isInteger(r.cat)&&names[r.cat]&&Number.isFinite(r.val)&&r.val>=0
      &&[r.units,r.pending].every(n=>n==null||Number.isFinite(n)&&n>=0)))return list;
 }catch{}
 return examples();
}
let data=loadPositions(),mask=true,target=true,current=-1,visiblePositions=[];
let sortColumn='amount',sortDirection=1;
const quotes={},charts={},bars={};
const errors=new Set(),chartErrors=new Set(),dayErrors=new Set();
let live=false,watch=demoKeys,detail=null,selectedDay=null,popupQuote=false;
const price=(k,q)=>q.p.toFixed(k.startsWith('f')?4:3);
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt=v=>Number(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const beijing=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hourCycle:'h23',hour:'2-digit',minute:'2-digit',second:'2-digit'});
const time=v=>beijing.format(v);
const amt=v=>mask?'••••••':fmt(v);
const classes=v=>v>0?'rise':v<0?'fall':'same';
const sign=v=>v>0?'+':'';
let toastTimer;
function toast(s){$('toast').textContent=s;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').textContent='',2900)}
function storeData(key,value){
 try{localStorage.setItem(key,JSON.stringify(value));return true}catch{toast('浏览器存储不可用，修改未保存');return false}
}

$('cat').innerHTML=names.map((n,i)=>'<option value="'+i+'">'+n+'</option>').join('');
function getItems(){
 return data.map((r,i)=>{
  const k=r.code,q=live&&watch.includes(k)?quotes[k]:null;
  const auto=q&&r.units!=null&&r.cat!==4&&(isDomestic(k)||k.startsWith('f'));
  const value=auto?Math.round((q.p*r.units+(r.pending||0))*100)/100:r.val;
  return {r,i,k,q,value};
 });
}
function setTheme(night){
 document.documentElement.dataset.theme=night?'night':'day';
 $('theme').innerHTML=icon(night?'sun':'moon');
 $('theme').title=night?'切换白底':'切换深色';
}
setTheme(document.documentElement.dataset.theme==='night');
$('theme').onclick=()=>{setTheme(document.documentElement.dataset.theme!=='night');try{localStorage.setItem(themeKey,document.documentElement.dataset.theme)}catch{}};
window.addEventListener('storage',e=>{if(e.key===themeKey)setTheme(e.newValue==='night')});
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
 catch{toast('请使用浏览器全屏模式')}
};
let amountDelta=false;
function changePair(l,r,flag){$(l).setAttribute('aria-pressed',!flag);$(r).setAttribute('aria-pressed',flag)}
$('pctMode').onclick=$('valueMode').onclick=e=>{amountDelta=e.currentTarget.id==='valueMode';changePair('pctMode','valueMode',amountDelta);render()};
function diffs(sums,total){
 const perc=v=>v.toFixed(2)+'%',value=v=>amountDelta?amt(total*v/100):perc(v);
 const items=[0,1,2,3,4].map(i=>{const v=total?100*sums[i]/total:0;return {i,v,d:v-targets[i]}}).sort((a,b)=>Math.abs(b.d)-Math.abs(a.d));
 const col=amountDelta?'偏差（元）':'偏差（pp）';
 $('diffRows').innerHTML='<div class="dRow headerRow"><span>类别</span><span>当前</span><span>目标</span><span>'+col+'</span></div>'+
 items.map(({i,v,d})=>{
  const gap=amountDelta?d*total/100:d;
  return '<div class="dRow"><span>'+names[i]+'</span><span>'+value(v)+'</span><span>'+value(targets[i])+'</span><b class="'+(d>0?'high':'low')+'">'+(amountDelta&&mask?'••••':sign(gap)+fmt(gap))+'</b></div>';
 }).join('');
}

function fundDetails(){
 const funds=visiblePositions.filter(({r})=>[0,2,3].includes(r.cat));
 $('viewFunds').hidden=!funds.length;
 if(!$('funds').open)return;
 const sum=funds.reduce((a,x)=>a+x.value,0);
 $('fundTable').innerHTML='<div class="fLine fHead"><span>基金名称</span><span>净值</span><span>持有金额</span></div>'+
  funds.map(({r,i,q,k,value})=>'<button class="fLine fItem" data-id="'+i+'"><span>'+esc(r.nm)+
    '<small>'+esc(k)+'</small></span><span>'+(q?price(k,q):'—')+'</span><b>'+amt(value)+'</b></button>').join('')+
  '<div class="fLine fTotal"><span>基金合计</span><span>'+funds.length+' 只</span><b>'+amt(sum)+'</b></div>';
}
$('viewFunds').onclick=()=>{$('funds').showModal();fundDetails()};
$('fundTable').onclick=e=>{const b=e.target.closest('[data-id]');if(b)edit(+b.dataset.id)};
const filterScopes=[['all','全部持仓','stack'],['scheduled','定投持仓','calendar']];
const filterButton=$('filter'),filterMenu=$('filterMenu');
const normalize=s=>s.toLowerCase().replace(/\s/g,'');
function filterPositions(items){
 const term=normalize($('search').value);

 const all=items.filter(({r})=>[r.nm,r.code,names[r.cat]].some(x=>normalize(x).includes(term)));
 const scopes=new Map([['all',all],['scheduled',all.filter(x=>x.r.scheduled)]]);
 names.forEach((_,i)=>scopes.set(String(i),all.filter(x=>x.r.cat===i)));
 const selected=filterButton.value;
 function option([id,label,symbol]){
  const list=scopes.get(id),active=id===selected;
  const marker=symbol?icon(symbol):'<i style="background:'+colors[id]+'"></i>';

  const hint=list.map(x=>x.r.nm).join(' · ');
  if(active)$('filterLabel').textContent=label;
  return '<button type="button" role="option" tabindex="-1" data-filter="'+id+'" aria-selected="'+active+'">'+
   '<span class="filterMark">'+marker+'</span><span>'+label+'</span><span class="filterCount">'+list.length+'</span>'+
   (active?icon('check'):'')+(!symbol&&hint?'<small>'+esc(hint)+'</small>':'')+'</button>';
 }
 const group=(title,rows)=>'<div role="group" aria-label="'+title+'"><div class="filterHead" aria-hidden="true">'+title+
  '</div>'+rows.map(option).join('')+'</div>';
 const html=group('持仓范围',filterScopes)+group('资产类别',names.map((name,i)=>[String(i),name]));
 if(filterMenu.memo!==html){
  filterMenu.innerHTML=html;filterMenu.memo=html;
 }
 return scopes.get(selected);
}

function render(){
 $('plan').textContent=targets===demoTargets?'示例目标':'我的目标';
 const items=getItems(),sums=names.map(()=>0);
 items.forEach(x=>sums[x.r.cat]+=x.value);
 const total=sums.reduce((a,b)=>a+b,0);
 const amounts=fmt(total).split('.');
 $('total').innerHTML='<span class="symbol">¥</span>'+(mask?'<span class="maskedTotal">••••••</span>':amounts[0]+'<span class="decimal">.'+amounts[1]+'</span>');
 const investedShare=total?100*(1-sums[4]/total):0;
 for(const [id,share] of [['cash',total?100-investedShare:0],['invested',investedShare]]){
  $(id+'Pct').textContent=share.toFixed(2)+'%';
  const bar=$(id+'Bar');
  bar.hidden=share<=0;
  bar.style.width=share+'%';
 }
 $('cash').textContent=amt(sums[4]);$('invested').textContent=amt(total-sums[4]);diffs(sums,total);
 $('hide').innerHTML=icon(mask?'hidden':'eye');
 $('hide').title=mask?'显示金额':'隐藏金额';$('hide').setAttribute('aria-label',$('hide').title);
 allocation(sums,total);
 const filtered=filterPositions(items);
 visiblePositions=filtered;
 fundDetails();
 const weight=value=>total?value/total*100:0;
 if(sortDirection){
  const metric=item=>sortColumn==='share'?weight(item.value):item.value;
  filtered.sort((a,b)=>sortDirection*(metric(b)-metric(a)));
 }
 $('count').textContent=filtered.length;

 const html=filtered.map(({r,i,k,q,value})=>{
  const pct=weight(value),c=r.cat;
  const desc=q?(errors.has(k)?'上次报价 ':'报价 ')+price(k,q):'点击编辑';
  return '<button class="holding" style="--col:'+colors[c]+'" data-id="'+i+'" title="'+esc(r.nm+' · '+desc)+'">'+
   '<span class="assetTitle"><b>'+esc(r.nm)+'</b><small>'+esc(k)+'</small></span>'+
   '<span class="value">'+(mask?'••••':amt(value))+'</span>'+
   '<span class="share">'+pct.toFixed(2)+'%<span class="weightTrack" aria-hidden="true"><span style="width:'+Math.min(100,Math.max(0,pct))+'%"></span></span></span></button>';
 }).join('');
 if($('rows').memo!==html){
  const focus=$('rows').contains(document.activeElement)?document.activeElement.dataset.id:null;
  $('rows').innerHTML=html||'<div class="missing">无匹配持仓</div>';$('rows').memo=html;
  if(focus!=null)$('rows').querySelector('[data-id="'+focus+'"]')?.focus({preventScroll:true});
 }

}
let selected=null;
function allocation(sums,total){
 const actual=sums.map(v=>total?100*v/total:0),values=target?targets.map(v=>v||0):actual;
 const order=[4,0,1,2,3];
 const sorted=order.slice().sort((a,b)=>values[b]-values[a]);
 $('legend').style.setProperty('--categories',order.length);
 const legend='<div class="entry head"><span>类别</span><span>当前</span><span>目标</span></div>'+order.map(i=>
  '<div class="entry" data-item="'+i+'"><span><i style="background:'+colors[i]+'"></i>'+names[i]+'</span><b>'+actual[i].toFixed(2)+'%</b><span>'+(targets[i]==null?'—':targets[i]+'%')+'</span></div>').join('');
 $('legend').classList.toggle('target',target);if($('legend').innerHTML!==legend)$('legend').innerHTML=legend;
 let start=0;
 const ring='<circle cx="100" cy="100" r="83" stroke="var(--strip)" stroke-width="25" fill="none"/>'+order.map(i=>{
  const v=values[i],gap=v===100?0:Math.min(v*.12,.48),length=v-gap;
  const stroke='<circle data-item="'+i+'" transform="rotate(-90 100 100)" cx="100" cy="100" r="83" fill="none" stroke="'+colors[i]+'" stroke-width="26" pathLength="100" stroke-dasharray="'+length+' '+(100-length)+'" stroke-dashoffset="'+(-start-gap/2)+'"/>';
  start+=v;return v?stroke:'';
 }).join('');
 if($('ring').memo!==ring){$('ring').innerHTML=ring;$('ring').memo=ring}
 function emphasize(i){
  const label=i??sorted[0];
  $('center').innerHTML='<small>'+names[label]+(target?'目标':'占比')+'</small><strong>'+values[label].toFixed(2)+'%</strong>';
  $('ring').querySelectorAll('circle[data-item]').forEach(c=>c.setAttribute('stroke-width',Number(c.dataset.item)===i?'31':'26'));
 }
 for(const id of ['legend','ring']){
  $(id).onpointerover=e=>{const node=e.target.closest('[data-item]');if(node){selected=+node.dataset.item;emphasize(selected)}};
  $(id).onpointerleave=()=>{selected=null;emphasize(null)};
 }
 emphasize(selected);
}
function plotData(k){
 const q=quotes[k],fund=k.startsWith('f'),c=fund?q:charts[k];
 if(!c?.history?.length||!fund&&q&&c.stamp.slice(0,10)!==q.stamp.slice(0,10))return null;
 const y=c.history.slice(),x=c.dates?.slice()||y.map((_,i)=>'第 '+(i+1)+' 期');
 return {y,x,lo:Math.min(...y),hi:Math.max(...y),stamp:c.stamp};
}
function spark(k,s,color){
 if(!s||s.y.length<2)return '';
 const pts=s.y.map((v,i)=>[i*154/(s.y.length-1)+3,49-43*(v-s.lo)/(s.hi-s.lo||1)]);
 const path='M'+pts.map(p=>p.map(n=>n.toFixed(2)).join(',')).join(' L');
 return '<svg viewBox="0 0 160 60" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="g'+k+'" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stop-color="'+color+'" stop-opacity=".2"/><stop offset="100%" stop-color="'+color+'" stop-opacity=".005"/></linearGradient></defs><path d="'+path+' V60 H3Z" fill="url(#g'+k+')"/><path d="'+path+'" stroke="'+color+'" stroke-width="1.65" vector-effect="non-scaling-stroke" fill="none" stroke-linejoin="round"/><circle cx="157" cy="'+pts.at(-1)[1]+'" r="2.5" fill="'+color+'"/></svg>';
}
let watchPage=0;
function pageMarket(step){
 const pages=Math.ceil(watch.length/3);
 watchPage=(watchPage+step+pages)%pages;
 market();
}
$('quotePrev').onclick=()=>pageMarket(-1);
$('quoteNext').onclick=()=>pageMarket(1);
// Keep the wall clock independent of quote requests and realign after tab suspension.
let clockTimer;
function tickClock(){
 clearTimeout(clockTimer);
 if(document.hidden)return;
 const now=Date.now();
 $('beijingTime').textContent=time(now);
 clockTimer=setTimeout(tickClock,1000-now%1000);
}
tickClock();
document.addEventListener('visibilitychange',tickClock);

function quoteTime(k,q,compact=false){
 if(!q)return errors.has(k)?'未取得报价':'查询中';
 const stamp=q.stamp;
 const label=compact?stamp.slice(5,16):stamp;
 return (errors.has(k)?'上次 · ':'')+label;
}
function market(){
 const list=watch.slice(watchPage*3,watchPage*3+3);
 $('quotePage').textContent=(watchPage+1)+' / '+Math.ceil(watch.length/3);
 if($('tape').dataset.list!==list.join()){
  $('tape').dataset.list=list.join();$('tape').innerHTML=list.map(k=>'<button class="card quote" data-key="'+k+'"></button>').join('');
 }
 list.forEach((k,i)=>{

  const q=quotes[k],s=plotData(k),title=q?.name||k;
  const color=q?.pct>0?'var(--rise)':q?.pct<0?'var(--fall)':'var(--muted)';
  const html='<div class="qtitle">'+esc(title)+' <span class="code">'+k+'</span>'+icon('arrow')+'</div>'+
    '<div class="qprice"><strong>'+(q?price(k,q):'—')+'</strong>'+(q?'<span class="move '+classes(q.pct)+'">'+sign(q.pct)+q.pct.toFixed(2)+'%</span>':'')+'</div>'+
    '<small class="'+(errors.has(k)?'warn':'')+'">'+esc(quoteTime(k,q,true))+'</small><div class="spark">'+spark(k,s,color)+'</div>';
  const el=$('tape').children[i];
  el.title=title+' '+k;
  el.setAttribute('aria-pressed',k===detail);
  if(el.memo!==html){el.innerHTML=html;el.memo=html}
 });

 $('quoteState').hidden=!(errors.size||dayErrors.size||chartErrors.size);
 $('quoteState').textContent='部分数据不可用';
 $('clock').dataset.source=live?' · 公开行情':' · 离线模拟';
 for(const btn of $('series').children){
  const key=btn.dataset.key;
  btn.textContent=quotes[key]?.name||key;
 }
 drawDetail();
}
$('series').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 selectedDay=b.dataset.key;cursor=null;drawDetail();
};
function dayChart(){
 const k=selectedDay,v=$('mainPlot'),info=$('readout'),w=v.clientWidth,h=v.clientHeight;
 const period=$('detail').open?'':'日 K';
 for(const btn of $('series').children)btn.setAttribute('aria-pressed',btn.dataset.key===k);
 v.memo=null;

 if(!k){
  info.textContent='';
  v.innerHTML='<div class="missing">添加沪深行情代码后可查看日 K</div>';
  v.onpointermove=v.onpointerleave=v.onpointerdown=null;
  return;
 }
 const rows=bars[k]?.bars.slice(-Math.min(90,Math.floor(w/9)));
 if(!rows?.length||h<40){
  info.textContent=period;v.textContent=dayErrors.has(k)?'日线获取失败，请刷新':'正在加载日线…';v.onpointermove=v.onpointerleave=v.onpointerdown=null;return;
 }
 const lo=Math.min(...rows.map(r=>r[4])),hi=Math.max(...rows.map(r=>r[3])),right=w-52,dx=(right-4)/rows.length;
 const x=i=>4+(i+.5)*dx,y=n=>10+(hi-n)/(hi-lo||1)*(h-36),bw=dx*.65;
 let svg='<svg viewBox="0 0 '+w+' '+h+'">';
 for(let i=0;i<=4;i++){
  const n=lo+(hi-lo)*i/4;
  svg+='<path d="M4 '+y(n)+'H'+right+'" stroke="var(--grid)" stroke-dasharray="3 4"/><text x="'+(w-1)+'" y="'+(y(n)+4)+'" text-anchor="end">'+n.toFixed(2)+'</text>';
 }
 rows.forEach(([date,o,c,high,low],i)=>{
  const color=c>=o?'var(--rise)':'var(--fall)';
  svg+='<path stroke="'+color+'" d="M'+x(i)+' '+y(high)+'V'+y(low)+'"/><rect x="'+(x(i)-bw/2)+'" y="'+y(Math.max(o,c))+'" width="'+bw+'" height="'+Math.max(1,Math.abs(y(o)-y(c)))+'" fill="'+color+'"/>';
 });
 const ticks=Math.max(2,Math.floor(right/84));
 for(let j=0;j<ticks;j++){
  const i=Math.round(j*(rows.length-1)/(ticks-1));
  svg+='<text x="'+x(i)+'" y="'+(h-6)+'" text-anchor="'+(!j?'start':j===ticks-1?'end':'middle')+'">'+rows[i][0].slice(5)+'</text>';
 }
 v.innerHTML=svg+'<path id="dayCursor" stroke="var(--soft)" stroke-dasharray="3 3"/></svg>';
 function inspect(i){
  const [d,o,c,high,low]=rows[i??rows.length-1];
  info.innerHTML='<span>'+(period?period+' · ':'')+(dayErrors.has(k)?'缓存 ':'')+d+'</span><span>开 '+o.toFixed(2)+'　高 '+high.toFixed(2)+'　低 '+low.toFixed(2)+'　<b class="'+classes(c-o)+'">收 '+c.toFixed(2)+'</b></span>';
  $('dayCursor').setAttribute('d',i==null?'':'M'+x(i)+' 4V'+(h-21));
 }
 inspect(cursor==null?null:Math.min(cursor,rows.length-1));
 v.onpointermove=v.onpointerdown=e=>inspect(cursor=Math.max(0,Math.min(rows.length-1,Math.floor((e.clientX-v.getBoundingClientRect().left-4)/dx))));
 v.onpointerleave=()=>inspect(cursor=null);
}

function drawDetail(){
 if(!popupQuote){

  $('dname').textContent=(quotes[selectedDay]?.name||'日 K')+' · '+(selectedDay||'');
  $('dprice').textContent='';
  $('dsource').textContent=(bars[selectedDay]?.source||'')+' · 日 K';
  dayChart();return;
 }
 const k=detail,q=quotes[k],f=k.startsWith('f'),s=plotData(k);
 $('dname').textContent=(q?.name||'行情')+' · '+k;
 $('dprice').innerHTML=q?'<strong>'+price(k,q)+'</strong>　<span class="move '+classes(q.pct)+'">'+sign(q.pct)+q.pct.toFixed(2)+'%</span><small>'+esc(quoteTime(k,q))+'</small>':'暂无报价';
 $('dsource').textContent=(q?.source||(live?'公开行情':'模拟行情'))+(f?' · 基金净值':' · 分时走势')+(s?' · '+s.stamp:'');
 marketChart();
}
let cursor=null;
function marketChart(){
 if(!popupQuote)return dayChart();
 if(!detail)return;
 const k=detail, fund=k[0]==='f',s=plotData(k),q=quotes[k],view=$('mainPlot'),readout=$('readout');
 const stamp=s?s.stamp:'', p=v=>price(k,{p:v});
 if(!s){
  view.innerHTML='<div class="missing">'+(chartErrors.has(k)||errors.has(k)?'暂无历史数据':'正在加载走势…')+'</div>';
  view.onpointermove=view.onpointerleave=null;view.memo=null;
  readout.textContent=fund?'单位净值':'分时走势';return;
 }
 const {x,y,lo,hi}=s;
 const ref=!fund&&q?.prev>0?q.prev:null;
 const cc=fund?'var(--accent)':q?.pct>0?'var(--rise)':q?.pct<0?'var(--fall)':'var(--accent)';
 const max=Math.max(hi,ref??hi),min=Math.min(lo,ref??lo);
 const span=max-min||.01;
 
 const info=(fund?'近 '+y.length+' 期净值':'分时')+'　'+(chartErrors.has(k)||errors.has(k)?'缓存 ':'')+esc(stamp);
 readout.innerHTML='<span>'+info+'</span><span>'+(ref?'昨收 <b>'+p(ref)+'</b>　':'')+'区间高 <b>'+p(hi)+'</b>　低 <b>'+p(lo)+'</b></span>';
 const w=view.clientWidth,h=view.clientHeight;
 const memo=[k,stamp,y.at(-1),y.length,w,h,ref,q?.pct].join('/');
 if(!w||!h||memo===view.memo)return;
 view.memo=memo;
 const left=5,right=w-65,width=right-left,top=10,bottom=h-21,height=bottom-top;

 const xx=i=>left+width*i/Math.max(1,y.length-1);
 const yy=v=>top+(max-v)/span*height;
 const xy=y.map((v,i)=>[xx(i),yy(v)]);
 const path='M'+xy.map(pt=>pt.map(n=>n.toFixed(2)).join(',')).join(' L');

 const ticks=w<460?3:5;
 const labels=Array.from({length:ticks},(_,j)=>{
  const i=Math.round(j*(y.length-1)/(ticks-1));
  return [xx(i),fund?x[i].slice(5):x[i]];
 });
 const line=(a,b,c,d,attr='stroke-dasharray="3 4"')=>'<path d="M'+a+' '+b+'L'+c+' '+d+'" stroke="var(--grid)" '+attr+'/>';
 const text=(a,b,msg,anchor='start')=>'<text x="'+a+'" y="'+b+'" text-anchor="'+anchor+'">'+esc(msg)+'</text>';
 const horizontal=(height<90?[0,2,4]:[0,1,2,3,4]).map(j=>{
  const row=top+j*height/4,v=max-span*j/4;
  return line(left,row,right,row)+text(w-2,row+4,p(v),'end');
 }).join('');
 const vert=labels.map(([vx,t],i)=>line(vx,top,vx,bottom)+text(vx,h-6,t,i===0?'start':i===labels.length-1?'end':'middle')).join('');
 const [ex,ey]=xy.at(-1);
 const baseline=ref?line(left,yy(ref),right,yy(ref),'class="ref" stroke-dasharray="4 4"'):'';
 view.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" aria-hidden="true"><defs><linearGradient id="chartShade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="'+cc+'" stop-opacity=".23"/><stop offset="1" stop-color="'+cc+'" stop-opacity=".015"/></linearGradient></defs>'+
  horizontal+vert+baseline+'<path fill="url(#chartShade)" d="'+path+' L'+ex+' '+bottom+'H'+left+'Z"/><path d="'+path+'" stroke="'+cc+'" fill="none" stroke-linejoin="round" stroke-width="1.6"/><circle cx="'+ex+'" cy="'+ey+'" r="3" fill="'+cc+'"/><g id="chartCursor"></g></svg><div hidden id="chartTag"></div>';
 function inspect(px){
  const tag=$('chartTag'),group=$('chartCursor');
  cursor=px;
  if(px==null||px>ex+6||px<left-3){group.innerHTML='';tag.hidden=true;return}
  const i=xy.reduce((a,b,i)=>Math.abs(px-b[0])<=Math.abs(px-xy[a][0])?i:a,0);
  const [cx,cy]=xy[i];
  group.innerHTML=line(cx,top,cx,bottom,'class="cursorLine"')+line(left,cy,right,cy,'class="cursorLine"')+'<circle cx="'+cx+'" cy="'+cy+'" r="3.5" fill="'+cc+'"/>';
  tag.hidden=false;
  tag.textContent=x[i]+'  '+p(y[i])+(ref?'  '+sign(y[i]-ref)+((y[i]/ref-1)*100).toFixed(2)+'%':'');
  tag.style.left=(cx+tag.offsetWidth+15>w?cx-tag.offsetWidth-10:cx+10)+'px';
  tag.style.top=(cy>h/2?cy-34:cy+10)+'px';
 }
 inspect(cursor);
 view.onpointermove=e=>inspect(e.clientX-view.getBoundingClientRect().left);
 view.onpointerdown=view.onpointermove;
 view.onpointerleave=()=>inspect(null);
}
new ResizeObserver(marketChart).observe($('mainPlot'));

// 所有订阅仅在本页存活。更换数据源时取消旧请求，清除旧报价。
let controller=new AbortController(),timers=[];
function startMarket(codes=null){
 controller.abort();
 controller=new AbortController();
 timers.forEach(clearInterval);timers=[];
 for(const store of [quotes,charts,bars])for(const key of Object.keys(store))delete store[key];
 for(const set of [errors,chartErrors,dayErrors])set.clear();
 live=codes!==null;
 watch=codes||demoKeys;
 const daily=watch.filter(k=>!live||isDomestic(k)).slice(0,3);
 selectedDay=daily[0]||null;
 watchPage=0;cursor=null;detail=null;
 $('mode').textContent=live?'公开行情 · DEMO':'离线演示 · DEMO';
 $('marketTitle').textContent=live?'关注行情':'模拟行情';
 document.title='投资看板 · '+(live?'公开行情':'离线演示');
 $('series').innerHTML=daily.map(k=>'<button data-key="'+k+'">'+k+'</button>').join('');
 $('expandChart').disabled=!selectedDay;
 $('quotePrev').parentElement.hidden=watch.length<=3;
 $('simulate').disabled=!live;
 render();market();
 const {signal}=controller;
 function schedule(route,keys,dest,failed,seconds){
  if(!keys.length)return;
  let busy=false;
  async function update(){
   if(busy||signal.aborted)return;
   busy=true;
   await Promise.all(keys.map(async k=>{
    try{
     const response=await fetch('/'+route+'/'+k,{cache:'no-store',signal});
     if(!response.ok)throw Error();
     const result=await response.json();
     if(signal.aborted)return;
     if(dest[k]&&result.stamp<dest[k].stamp)throw Error();
     dest[k]=result;failed.delete(k);
    }catch{if(!signal.aborted)failed.add(k)}
   }));
   busy=false;
   if(signal.aborted)return;
   if(route==='q')render();
   market();
  }
  update();
  if(live&&Number($('interval').value))timers.push(setInterval(update,seconds*1000));
 }
 const ordinary=watch.filter(k=>!k.startsWith('f'));
 schedule('q',ordinary,quotes,errors,Number($('interval').value));
 schedule('q',watch.filter(k=>k.startsWith('f')),quotes,errors,600);
 schedule('minute',ordinary,charts,chartErrors,60);
 schedule('daily',daily,bars,dayErrors,60);
}
$('connect').onclick=()=>{
 const codes=[...new Set($('watchInput').value.split(/[\s,，]+/).filter(Boolean))];
 if(!codes.length||codes.length>6||codes.some(k=>!apiCode.test(k))){
  $('feedError').textContent='请按说明输入 1 至 6 个有效代码。';return;
 }
 $('feedError').textContent='';
 $('prefs').close();startMarket(codes);
};
$('simulate').onclick=()=>{
 $('watchInput').value='';$('feedError').textContent='';$('prefs').close();startMarket();
};
function showTargets(){
 $('targetFields').innerHTML=names.map((name,i)=>'<label>'+name+'（%）<input type="number" min="0" max="100" step="0.01" required value="'+targets[i]+'"></label>').join('');
 $('targetStatus').textContent='请填写所有类别，比例合计须为 100%。';
}
$('targetForm').onsubmit=e=>{
 e.preventDefault();
 const row=Array.from($('targetFields').querySelectorAll('input'),field=>field.valueAsNumber);
 if(!validTargets(row)){$('targetStatus').textContent='未保存，请核对小数位和比例合计。';return}
 if(storeData(targetKey,row)){
  targets=row;render();$('targetStatus').textContent='目标已保存在本浏览器。';
 }
};
$('resetTargets').onclick=()=>{
 if(!confirm('将目标比例恢复为虚构示例？'))return;
 try{localStorage.removeItem(targetKey)}catch{$('targetStatus').textContent='存储不可用，未更改。';return}
 targets=demoTargets;showTargets();render();
};
$('settings').onclick=()=>{showTargets();$('prefs').showModal()};

function edit(i){
 if(mask)return unlockAmounts(()=>edit(i));
 current=i;
 const r=data[i]||{cat:0};
 for(const id of ['nm','cat','code','val','units','pending'])$(id).value=r[id]??'';
 $('scheduled').checked=!!r.scheduled;
 $('ftitle').textContent=i<0?'添加持仓':'编辑持仓';
 $('del').hidden=i<0;
 $('modal').showModal();
}
function save(next){
 if(!storeData(positionsKey,next))return;
 data=next;
 for(const id of ['modal','funds','prefs'])if($(id).open)$(id).close();
 $('search').value='';filterButton.value='all';render();toast('持仓已保存在本浏览器');
}
$('addPosition').onclick=()=>{$('prefs').close();edit(-1)};
$('restorePositions').onclick=()=>{
 const reset=()=>{if(confirm('将本演示版的持仓替换为初始示例？日历预算保持不变。'))save(examples())};
 if(mask)unlockAmounts(reset);else reset();
};
$('form').onsubmit=e=>{
 e.preventDefault();
 const nm=$('nm').value.trim(),cat=Number($('cat').value),code=$('code').value.trim();
 const val=Number($('val').value),scheduled=$('scheduled').checked;
 const units=$('units').value===''?null:Number($('units').value);
 const pending=Number($('pending').value);
 if(!nm)return alert('请填写持仓名称');
 if((units!==null||pending)&&(!/^(?:sh|sz|f)[0-9]{6}$/.test(code)||cat===4||units===null))return alert('自动估值仅支持人民币沪深与基金标的，请核对代码、份额和类别。');
 const next=data.slice();
 next[current<0?next.length:current]={nm,cat,code,val,scheduled,units,pending};
 save(next);
};
$('del').onclick=()=>{if(confirm('从此浏览器删除「'+data[current].nm+'」的记录？'))save(data.filter((_,i)=>i!==current))};
document.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close());
// Older browsers do not implement the button's native dialog command.
if(!('commandForElement' in $('contact')))$('contact').onclick=()=>$('contactDialog').showModal();
$('contactDialog').onclick=e=>{
 if(e.target===e.currentTarget)e.currentTarget.close();
};

$('rows').onclick=e=>{const b=e.target.closest('[data-id]');if(b)edit(+b.dataset.id)};
const sortButtons=document.querySelectorAll('.colheads [data-sort]');
function showSort(){
 for(const button of sortButtons){
  const direction=button.dataset.sort===sortColumn?sortDirection:0;
  button.setAttribute('aria-pressed',String(!!direction));
  button.querySelector('i').innerHTML=icon(direction===1?'sortDesc':direction===-1?'sortAsc':'sort');
  const label='按'+button.textContent+'排序'+(direction===1?'，当前降序':direction===-1?'，当前升序':'');
  button.title=label;
  button.setAttribute('aria-label',label);
 }
}
for(const button of sortButtons)button.onclick=()=>{
 const column=button.dataset.sort;
 sortDirection=sortColumn!==column||!sortDirection?1:sortDirection===1?-1:0;
 sortColumn=column;
 showSort();render();$('rows').scrollTop=0;
};
showSort();
$('search').oninput=()=>{render();$('rows').scrollTop=0};
function toggleFilter(open,restore=false){
 filterButton.setAttribute('aria-expanded',String(open));
 filterMenu.hidden=!open;
 if(open)filterMenu.querySelector('[aria-selected=true]').focus();
 else if(restore)filterButton.focus({preventScroll:true});
}
filterButton.onclick=()=>toggleFilter(filterMenu.hidden);
filterMenu.onclick=e=>{
 const choice=e.target.closest('[data-filter]');
 if(!choice)return;
 filterButton.value=choice.dataset.filter;
 toggleFilter(false,true);
 render();$('rows').scrollTop=0;
};
$('holdingFilter').onkeydown=e=>{
 if(e.key==='Escape'&&!filterMenu.hidden){e.preventDefault();toggleFilter(false,true);return}
 if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
 e.preventDefault();
 if(filterMenu.hidden){toggleFilter(true);return}
 const options=[...filterMenu.querySelectorAll('[role=option]')];
 const next=options.indexOf(e.target)+(e.key==='ArrowDown'?1:-1);
 options[e.key==='Home'?0:e.key==='End'?options.length-1:(next+options.length)%options.length].focus();
};
function closeOutside(e){
 if(!filterMenu.hidden&&!$('holdingFilter').contains(e.target))toggleFilter(false);
}
document.addEventListener('pointerdown',closeOutside);
document.addEventListener('focusin',closeOutside);
function expand(){
 for(const id of ['readout','mainPlot'])$('plotHost').append($(id));
 $('detail').showModal();drawDetail();
}
$('detail').addEventListener('close',()=>{
 for(const id of ['readout','mainPlot'])document.querySelector('.chart').append($(id));
 popupQuote=false;cursor=null;marketChart();
});
$('expandChart').onclick=expand;
$('tape').onclick=e=>{
 const b=e.target.closest('[data-key]');if(!b)return;
 detail=b.dataset.key;popupQuote=true;cursor=null;market();
 if(e.currentTarget===$('tape'))expand();
};
function setMask(flag){
 mask=flag;
 if(flag){
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  $('form').reset();$('fundTable').textContent='';$('fundTable').memo=null;
 }
 render();window.dispatchEvent(new Event('amountVisibility'));
}
function unlockAmounts(after){askPassword(()=>{setMask(false);after?.()})}
$('hide').onclick=()=>mask?unlockAmounts():setMask(true);
window.addEventListener('pagehide',()=>setMask(true));
$('now').onclick=$('plan').onclick=e=>{
 target=e.currentTarget.id==='plan';selected=null;
 $('now').setAttribute('aria-pressed',!target);$('plan').setAttribute('aria-pressed',target);render();
};

startMarket();
;(() => {
  'use strict';
  const engine = window.InvestPlan;
  const money = cents => (cents/100).toLocaleString('en-US',{maximumFractionDigits:2});
  const month = m => m.ds[0].iso.slice(0,7).replace('-','.');

  let previous = '', months;
  window.paintBudgets = function(iso, masked=true) {
    const panel = document.getElementById('monthPlan'), cumulative = document.getElementById('cashPlan');
    if (!engine || !panel || !cumulative) return;
    const state=engine.load(), selected=(iso || engine.today()).slice(0,7);
    const assetNames = state.labels.map(esc);
    const cacheKey=JSON.stringify([state,selected,masked]);
    if (cacheKey===previous && panel.firstChild && cumulative.firstChild) return;
    previous=cacheKey;
    months=engine.calculate(state).months;
    const current=months.find(m=>m.ds[0].iso.startsWith(selected));
    const header=(name,right)=>'<div class="bwHead"><h2>'+name+'</h2><span>'+right+'</span></div>';
    if (!current) {
      panel.innerHTML=header('月度投入计划','')+'<div class="bwEmpty">所选日期不在计划内</div>';
      cumulative.innerHTML=header('累计定投','')+'<div class="bwEmpty">暂无计划</div>';
      return;
    }
    const fmt = value=>masked?'••••':money(value);
    const budget=current.ds.reduce((a,d)=>{
      a[0]+=d.a||0;a[1]+=d.b||0;a[2]+=d.c||0;a[3]+=d.stockCost;
      return a;
    },[0,0,0,0]);
    const shares=current.ds.reduce((n,d)=>n+d.stock,0);
    const rows=budget.map((v,i)=>{
      const vol=i===3?(masked?'••• 股':shares.toLocaleString('en-US')+' 股'):(v?(i===1?current.us:current.count):0)+' 次';
      const pct=current.actual?Math.max(0,Math.min(100,100*v/current.actual)):0;
      const meter=masked?'':'<i class="bwTrack"><i style="width:'+pct+'%"></i></i>';
      return '<div class="bwRow"><span>'+assetNames[i]+'</span><span>'+vol+'</span><span>'+meter+fmt(v)+'</span></div>';
    });
    panel.innerHTML=header('月度投入计划',month(current))+
      rows.join('')+'<div class="bwSum"><span>计划合计</span><b>¥ '+fmt(current.actual)+'</b></div>';
    // Keep a fixed six-month context near the end rather than inventing future data.
    const start=Math.max(0,Math.min(current.i,months.length-6));
    // Accumulate the entire plan in cents before selecting the visible six months.
    let running=0;
    const series=months.map(m=>{
      running+=m.actual;
      return {ds:m.ds, planned:running};
    }).slice(start,start+6);
    cumulative.innerHTML=header('累计定投',month(series[0])+' – '+month(series.at(-1)))+
      '<div class="bwCash"><span></span><b></b></div><div class="bwPlot"></div>';
    const plot=cumulative.querySelector('.bwPlot');
    const readout=cumulative.querySelector('.bwCash');
    function showMonth(j){
      const item=series[j];
      readout.firstElementChild.textContent=month(item)+' 月末计划';
      readout.lastElementChild.textContent='¥ '+fmt(item.planned);
      plot.querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===j)));
    }
    const pick=current.i-start;
    if(masked){
      showMonth(pick);
      readout.hidden=true;
      plot.innerHTML='<button class="bwEmpty unlockCash" aria-label="输入密码查看累计定投">'+icon('lock')+'查看累计定投</button>';
      plot.firstChild.onclick=()=>unlockAmounts();
      return;
    }
    // All columns share a zero baseline, including windows late in the plan.
    const peak=Math.max(100,...series.map(m=>m.planned));
    const step=10**Math.floor(Math.log10(peak/4));
    const ceiling=Math.ceil(peak*1.05/step)*step;
    const guides=[ceiling,ceiling/2,0].map((v,i)=>
      '<div class="bwGuide" aria-hidden="true" style="top:'+50*i+'%"><span>'+fmt(v)+'</span></div>'
    ).join('');
    const bars=series.map(item=>{
      const date=month(item),label=date+' 月末累计计划 '+fmt(item.planned)+' 元';
      return '<button type="button" aria-label="'+label+'" title="'+label+'">'+
        '<i aria-hidden="true" style="height:'+(100*item.planned/ceiling)+'%"></i><span>'+Number(date.slice(5))+'月</span></button>';
    }).join('');
    plot.innerHTML='<div class="bwBars" role="group" aria-label="各月累计定投计划">'+guides+bars+'</div>';
    let focused=pick;
    plot.querySelectorAll('button').forEach((button,j)=>{
      button.onpointerenter=()=>showMonth(j);
      button.onfocus=button.onclick=()=>{focused=j;showMonth(j)};
    });
    plot.onpointerleave=()=>showMonth(focused);
    showMonth(pick);
  };
})();

// The dashboard and monthly calendar read the same saved plan. No trade records are written.
(()=>{
 const engine=window.InvestPlan;
 if(!engine){$('dayTitle').textContent='日历未加载，请刷新页面';return}
 const shift=(iso,d)=>new Date(Date.parse(iso+'T00:00:00Z')+d*86400000).toISOString().slice(0,10);
 const short=iso=>Number(iso.slice(5,7))+'月'+Number(iso.slice(8))+'日';
 const cashLabel=fen=>mask?'••••':fmt(fen/100).replace(/\.00$/,'');
 const namesByDay='一二三四五六日';
 let today=engine.today(),chosen=today,days,map,first,last,labels;
 function reload(){
  const plan=engine.load();
  labels=plan.labels.map(esc);
  days=engine.calculate(plan).months.flatMap(m=>m.ds);
  map=new Map(days.map(x=>[x.iso,x]));
  first=days[0].iso;last=days.at(-1).iso;
  draw();
 }
 function choose(iso){chosen=iso;draw()}
 function draw(){
  window.paintBudgets(chosen,mask);
  const x=map.get(chosen);
  const monday=shift(chosen,-((new Date(chosen+'T00:00:00Z').getUTCDay()+6)%7));
  $('lastWeek').disabled=monday<=first;
  $('nextWeek').disabled=shift(monday,7)>last;
  $('weekMonth').textContent=chosen.slice(0,4)+' 年 '+Number(chosen.slice(5,7))+' 月';
  $('week').innerHTML=Array.from({length:7},(_,i)=>{
   const iso=shift(monday,i),day=map.get(iso),isToday=iso===today;
   const state=!day?'计划范围外':day.stock?'含股票计划':day.out?'定投':'无买入';
   return '<button data-date="'+iso+'" aria-label="'+iso+' '+state+'" aria-pressed="'+(iso===chosen)+'" '+
    (isToday?'class="isToday" aria-current="date" ':'')+(!day?'disabled':day.stock?'data-stock':day.out?'data-fund':'data-off')+
    '><span>'+(isToday?'今天':'周'+namesByDay[i])+'</span><b>'+Number(iso.slice(8))+'</b><i></i></button>';
  }).join('');
  $('fullCalendar').href='/calendar.html#'+(x?chosen:chosen<first?first:last);
  const todaySelected=chosen===today;

  $('dayTitle').textContent=todaySelected?'今日计划':short(chosen)+'计划';
  $('dayTotal').title=x?.stock&&!mask?'计划单价 '+fmt(x.stockCost/100/x.stock)+' 元/股':'';
  $('dayTotal').textContent=x?.out?(x.stock?'约 ¥ ':'¥ ')+(mask?'••••':fmt(x.out/100)):'';
  $('buyList').classList.toggle('rest',!x?.out&&!x?.stock);
  if(!x||(!x.out&&!x.stock)){
   const next=days.find(d=>d.iso>chosen&&(d.out||d.stock));
   const status=!x?(chosen<first?'还未开始':'计划已结束'):x.w>=5&&!x.t?'周末，无买入安排':!x.t?'计划休市，无买入安排':'无买入安排';
   $('buyList').innerHTML=next?'<button data-jump="'+next.iso+'">'+status+' · 下次 '+short(next.iso)+icon('arrow')+'</button>':status;
   return;
  }
  const nextStock=days.find(d=>d.iso>chosen&&d.stock);
  function item(c,label,number,unit,skip){
   return '<div class="todo"><i class="badge" style="--col:'+colors[c]+'">'+icon(symbols[c])+'</i><span>'+label+'</span>'+
    (number?'<b>'+(unit==='股'?(mask?'•••':number):cashLabel(number))+'<em>'+unit+'</em></b>':'<b class="skip">'+skip+'</b>')+'</div>';
  }

  $('buyList').innerHTML=item(0,labels[0],x.a,'元','无计划')+
   item(2,labels[1],x.b,'元',x.t===2?'计划停购':'无计划')+
   item(3,labels[2],x.c,'元','无计划')+
   item(1,labels[3],x.stock,'股',nextStock?'下次 '+short(nextStock.iso):'无计划');
 }
 $('week').onclick=e=>{let b=e.target.closest('button[data-date]');if(b&&!b.disabled)choose(b.dataset.date)};
 $('buyList').onclick=e=>{let b=e.target.closest('button[data-jump]');if(b)choose(b.dataset.jump)};
 function step(d){
  const iso=shift(chosen,d);
  choose(iso<first?first:iso>last?last:iso);
 }
 $('lastWeek').onclick=()=>step(-7);
 $('nextWeek').onclick=()=>step(7);
 $('goToday').onclick=()=>{today=engine.today();choose(today)};
 window.addEventListener('amountVisibility',draw);
 function rollover(){
  const now=engine.today();
  if(now!==today){today=chosen=now;reload()}
 }
 window.addEventListener('storage',e=>{if(e.key===engine.storageKey||e.key===null)reload()});
 window.addEventListener('pageshow',()=>{rollover();reload()});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)rollover()});
 setInterval(rollover,15000);
 reload();
})();
