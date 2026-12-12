(function(){
var D=window.DATA;
if(!D){document.querySelector('main').innerHTML='<p class="note">資料載入失敗（data.js）。</p>';return}
var L=D.ledger,LT=D.ledgerTotals,M=D.months,MT=D.monthTotals;
var $=function(s){return document.querySelector(s)};
var fmt=function(n){return (n<0?'-':'')+Math.abs(n).toLocaleString('en-US')};
var esc=function(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var cls=function(n){return n>0?'pos':(n<0?'neg':'')};
$('#asof').textContent=D.meta.asof;$('#ver').textContent=D.meta.version;

// tabs
document.querySelectorAll('.tab').forEach(function(b){b.onclick=function(){
  document.querySelectorAll('.tab').forEach(function(x){x.classList.toggle('on',x===b)});
  document.querySelectorAll('.panel').forEach(function(p){p.classList.toggle('on',p.id===b.dataset.tab)});
  window.scrollTo(0,0)}});

// KPI
var cards=[
 ['可用餘額',LT.balance,'會計核准淨額 '+fmt(LT.approvedNet)+' ＋ 簽核完成 '+fmt(LT.pending),'gold'],
 ['115年累計進帳',LT.income,LT.incomeCount+' 筆（會計核准）','g'],
 ['115年累計支出',LT.expense,LT.expenseCount+' 筆（會計核准）','r'],
 ['簽核完成待入帳',LT.pending,LT.pendingCount+' 筆，尚未會計核准','']
];
$('#kpis').innerHTML=cards.map(function(c){return '<div class="card '+c[3]+'"><div class="l">'+c[0]+'</div><div class="v '+(c[3]==='gold'?'':cls(c[1]))+'">'+fmt(c[1])+'</div><div class="s">'+c[2]+'</div></div>'}).join('');

// bar charts (pure HTML/CSS)
function bars(el,items,total,color){
  $(el).innerHTML=items.map(function(it){var p=total?Math.abs(it[1])/Math.abs(total)*100:0;
   return '<div class="bar-row"><div>'+it[0]+'</div><div class="bar-track"><div class="bar-fill" style="width:'+p.toFixed(1)+'%;background:'+color+'"></div></div><div class="bar-val">'+fmt(it[1])+'（'+p.toFixed(1)+'%）</div></div>'}).join('')+
   '<div class="bar-row"><div><b>合計</b></div><div></div><div class="bar-val"><b>'+fmt(total)+'</b></div></div>';
}
var C=LT.byCategory;
bars('#chartIn',[['限額核撥',C['限額核撥'].amount],['獎勵',C['獎勵'].amount]],LT.income,'#0f8a4b');
bars('#chartOut',[['月展業費請領',C['月展業費請領'].amount],['預支款',C['預支款'].amount],['分攤與其他',C['分攤與其他'].amount]],LT.expense,'#c62828');

// trend SVG
(function(){
 var n=M.length,bw=34,gap=14,pl=44,pt=24,ph=190,pb=46,W=pl+n*(bw+gap)+10,H=pt+ph+pb;
 var max=Math.max.apply(null,M.map(function(m){return m.total}));var top=Math.ceil(max/20000)*20000;
 var s='<svg viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="img" aria-label="月度核撥額度趨勢圖" style="display:block">';
 for(var g=0;g<=4;g++){var v=top/4*g,y=pt+ph-v/top*ph;s+='<line x1="'+pl+'" x2="'+(W-6)+'" y1="'+y+'" y2="'+y+'" stroke="#e3e8f2"/><text x="'+(pl-6)+'" y="'+(y+4)+'" text-anchor="end" font-size="10" fill="#667085">'+(v/1000)+'k</text>'}
 M.forEach(function(m,i){var x=pl+gap/2+i*(bw+gap),h1=m.dm/top*ph,h2=m.branch/top*ph,y1=pt+ph-h1,y2=y1-h2;
  s+='<rect x="'+x+'" y="'+y1+'" width="'+bw+'" height="'+h1+'" fill="#1c3a6b"><title>'+m.label+' 通訊處展業費 '+fmt(m.dm)+'</title></rect>';
  s+='<rect x="'+x+'" y="'+y2+'" width="'+bw+'" height="'+h2+'" fill="#c9a24b"><title>'+m.label+' 分處專案 '+fmt(m.branch)+'</title></rect>';
  s+='<text x="'+(x+bw/2)+'" y="'+(y2-4)+'" text-anchor="middle" font-size="9.5" fill="#1b2433">'+fmt(m.total)+'</text>';
  s+='<text x="'+(x+bw/2)+'" y="'+(pt+ph+14)+'" text-anchor="middle" font-size="10" fill="#667085" transform="rotate(-40 '+(x+bw/2)+' '+(pt+ph+14)+')">'+m.label+'</text>'});
 $('#chartTrend').innerHTML=s+'</svg>';
})();

// ledger
var CATS=['限額核撥','獎勵','月展業費請領','預支款','分攤與其他'];
CATS.forEach(function(c){$('#fCat').insertAdjacentHTML('beforeend','<option>'+c+'</option>')});
var months=Array.from(new Set(L.map(function(x){return x.month}))).sort().reverse();
months.forEach(function(m){$('#fMonth').insertAdjacentHTML('beforeend','<option value="'+m+'">'+m+'</option>')});
var sortKey='date',sortDir=-1,cur=[];
function ledgerCat(x){return x.kind==='簽核完成'?'分攤與其他':x.category}
function filterL(){
 var q=$('#q').value.trim().toLowerCase(),st=$('#fStatus').value,ct=$('#fCat').value,mo=$('#fMonth').value;
 var terms=q?q.split(/\s+/):[];
 var r=L.filter(function(x){
  if(st&&x.kind!==st)return false;
  if(ct&&ledgerCat(x)!==ct)return false;
  if(mo&&x.month!==mo)return false;
  if(terms.length){var hay=[x.date,x.status,x.kind,ledgerCat(x),x.id,x.applyYm,x.item,fmt(x.amount),String(x.amount),x.voucher,x.note].join(' ').toLowerCase();
   for(var i=0;i<terms.length;i++)if(hay.indexOf(terms[i])<0)return false}
  return true});
 r.sort(function(a,b){var c=sortKey==='amount'?a.amount-b.amount:(a.date<b.date?-1:a.date>b.date?1:(a.id<b.id?-1:1));return c*sortDir});
 return r}
function tag(x){return '<span class="tag '+(x.kind==='收入'?'in':x.kind==='支出'?'out':'pend')+'">'+esc(x.kind)+'</span>'}
function renderL(){
 cur=filterL();
 var inc=0,exp=0,pend=0,ni=0,ne=0,np=0;
 cur.forEach(function(x){if(x.kind==='收入'){inc+=x.amount;ni++}else if(x.kind==='支出'){exp+=x.amount;ne++}else{pend+=x.amount;np++}});
 $('#subtotal').innerHTML='<span>篩選筆數 <b>'+cur.length+'</b> / '+L.length+'</span><span>收入合計 <b class="pos">'+fmt(inc)+'</b>（'+ni+'）</span><span>支出合計 <b class="neg">'+fmt(exp)+'</b>（'+ne+'）</span><span>淨額（核准） <b class="'+cls(inc+exp)+'">'+fmt(inc+exp)+'</b></span>'+(np?'<span>簽核完成 <b class="neg">'+fmt(pend)+'</b>（'+np+'）</span>':'');
 $('#tblL tbody').innerHTML=cur.length?cur.map(function(x){return '<tr><td data-l="日期">'+esc(x.date)+'</td><td data-l="狀態">'+tag(x)+'</td><td data-l="類別"><span class="tag">'+esc(ledgerCat(x))+'</span></td><td data-l="表單編號">'+esc(x.id)+'</td><td data-l="摘要" class="memo">'+esc(x.note)+'</td><td data-l="傳票號碼">'+esc(x.voucher||'—')+'</td><td data-l="金額" class="num amt '+cls(x.amount)+'">'+fmt(x.amount)+'</td></tr>'}).join(''):'<tr><td colspan="7" class="empty">沒有符合條件的資料</td></tr>';
 $('#tblL tfoot').innerHTML='<tr><td colspan="6">小計（'+cur.length+' 筆；收入 '+fmt(inc)+'，支出 '+fmt(exp)+(np?'，簽核完成 '+fmt(pend):'')+'）</td><td class="num '+cls(inc+exp+pend)+'">'+fmt(inc+exp+pend)+'</td></tr>';
 document.querySelectorAll('#tblL th.sortable').forEach(function(th){th.querySelector('.arr').textContent=th.dataset.sort===sortKey?(sortDir>0?'▲':'▼'):''});
 $('#fSort').value=sortKey+sortDir;
}
['#q','#fStatus','#fCat','#fMonth'].forEach(function(s){$(s).addEventListener('input',renderL)});
$('#fSort').addEventListener('input',function(){var v=$('#fSort').value;sortKey=v.indexOf('date')===0?'date':'amount';sortDir=v.slice(sortKey.length)==='1'?1:-1;renderL()});
$('#reset').onclick=function(){$('#q').value='';$('#fStatus').value='';$('#fCat').value='';$('#fMonth').value='';sortKey='date';sortDir=-1;renderL()};
document.querySelectorAll('#tblL th.sortable').forEach(function(th){th.onclick=function(){var k=th.dataset.sort;if(sortKey===k)sortDir=-sortDir;else{sortKey=k;sortDir=-1}renderL()}});

function csv(rows){return '\ufeff'+rows.map(function(r){return r.map(function(v){v=String(v==null?'':v);return /[",\n\r]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(',')}).join('\r\n')}
function download(name,text){var b=new Blob([text],{type:'text/csv;charset=utf-8'});var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove()},500)}
$('#exportL').onclick=function(){
 var rows=[['日期','狀態','收支','類別','表單編號','申請年月','限額事項','傳票號碼','摘要說明','金額']];
 cur.forEach(function(x){rows.push([x.date,x.status,x.kind,ledgerCat(x),x.id,x.applyYm,x.item,x.voucher,x.note,x.amount])});
 download('TN826_115年展業費收支明細_篩選結果_'+D.meta.version.replace(/\//g,'')+'.csv',csv(rows))};

// months
function renderM(){
 var y=$('#mYear').value,r=M.filter(function(m){return !y||m.year===y});
 var t={fyc:0,fyc4:0,hc:0,hp:0,de:0,dm:0,br:0,to:0};
 r.forEach(function(m){t.fyc+=m.fyc;t.fyc4+=m.fyc4;t.hc+=m.headcount;t.hp+=m.headcountPay;t.de+=m.deduct;t.dm+=m.dm;t.br+=m.branch;t.to+=m.total});
 $('#tblM tbody').innerHTML=r.map(function(m){var dd=m.deductDetail.length?' title="'+esc(m.deductDetail.map(function(d){return d.ym+' '+d.item+' '+d.amount}).join('；'))+'"':'';
  return '<tr><td>'+m.label+'</td><td class="num">'+fmt(m.fyc)+'</td><td class="num">'+fmt(m.fyc4)+'</td><td class="num">'+m.headcount+'</td><td class="num">'+fmt(m.headcountPay)+'</td><td class="num '+(m.deduct?'neg':'')+'"'+dd+'>'+(m.deduct?fmt(-m.deduct):'0')+'</td><td class="num">'+fmt(m.dm)+'</td><td class="num">'+fmt(m.branch)+'</td><td class="num"><b>'+fmt(m.total)+'</b></td></tr>'}).join('');
 $('#tblM tfoot').innerHTML='<tr><td>合計（'+r.length+' 個月）</td><td class="num">'+fmt(t.fyc)+'</td><td class="num">'+fmt(t.fyc4)+'</td><td class="num">'+t.hc+'</td><td class="num">'+fmt(t.hp)+'</td><td class="num">'+(t.de?fmt(-t.de):'0')+'</td><td class="num">'+fmt(t.dm)+'</td><td class="num">'+fmt(t.br)+'</td><td class="num">'+fmt(t.to)+'</td></tr>';
 renderM.rows=r}
$('#mYear').addEventListener('input',renderM);
$('#exportM').onclick=function(){
 var rows=[['月份','上月核實FYC','4%核撥','實動人力','人力補助','負項扣款','通訊處展業費','分處專案','月合計','通知單日期']];
 renderM.rows.forEach(function(m){rows.push([m.label,m.fyc,m.fyc4,m.headcount,m.headcountPay,-m.deduct,m.dm,m.branch,m.total,m.noticeDate])});
 var t=[0,0,0,0,0,0,0];renderM.rows.forEach(function(m){t[0]+=m.fyc;t[1]+=m.fyc4;t[2]+=m.headcount;t[3]+=m.headcountPay;t[4]-=m.deduct;t[5]+=m.dm;t[6]+=m.branch});
 rows.push(['合計'].concat(t,[t[5]+t[6],'']));
 download('TN826_展業費核撥額度月表_'+($('#mYear').value?$('#mYear').value+'年_':'114-06至115-11_')+D.meta.version.replace(/\//g,'')+'.csv',csv(rows))};

// checks
var labels={n:'明細共 50 筆',appr:'會計核准 49 筆',pend:'簽核完成 1 筆',inc:'進帳 32 筆 791,177',expn:'支出 17 筆 -310,474',c1:'限額核撥 658,423',c2:'獎勵 132,754',c3:'月展業費請領 -191,341',c4:'預支款 -106,500',c5:'分攤與其他 -12,633',net:'會計核准淨額 480,703',pend_amt:'簽核完成 -608',bal:'可用餘額 480,095',m18:'核撥月表 18 個月',mdm:'通訊處展業費 783,974',mbr:'分處專案 180,000',mtot:'月表合計 963,974',calc:'18 張通知單公式逐月吻合'};
$('#checks').innerHTML='<h2>資料核對（建置時自動比對）</h2>'+Object.keys(D.meta.checks).map(function(k){var ok=D.meta.checks[k];return '<span class="chk '+(ok?'':'bad')+'">'+(ok?'✓ ':'✗ ')+esc(labels[k]||k)+'</span>'}).join('');

renderL();renderM();
})();
