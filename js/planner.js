// Home's cards: the planner (a lane per property), to do, money in and out, loans by re-fix date, and reno budgets.
// home.js lays them out; each returns '' when there's nothing for it to show.
var MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function dm(d){return +d.slice(8)+' '+MON[+d.slice(5,7)-1]}
// Text widths, so labels only go inside a bar when they fit.
var txCtx=null;
function txW(s){
  if(!txCtx){try{txCtx=document.createElement('canvas').getContext('2d')}catch(e){}}
  if(!txCtx)return s.length*7;
  txCtx.font='13px "Rethink Sans",system-ui,sans-serif';return txCtx.measureText(s).width;
}
// The width inside a full-width card on Home, so charts are drawn at their real size (Home may be hidden when drawn).
function homeW(){var w=document.documentElement.clientWidth;return wide()?Math.min(1180,w-48-(DESK?15:0))-42:Math.max(260,w-(w<400?58:66))}
function cardH(t,x){return '<div class="ch"><h2>'+t+'</h2>'+(x||'')+'</div>'}
function tabRow(k,a,on){return '<div class="tb" role="group">'+a.map(function(t){return '<button data-'+k+'="'+t[0]+'" class="'+(t[0]===on?'on':'')+'" aria-pressed="'+(t[0]===on)+'">'+t[1]+'</button>'}).join('')+'</div>'}

// ---- Planner ----
// What goes in a property's lane between two dates: bars {a,b,t,late,soft,sec} (late: overdue from then until today)
// and dots {d,t,sec}. Fixed loans and tenancies only show when they end within the dates shown.
function planOf(p,from,to){
  var t=iso(new Date()),R={bars:[],dots:[],near:null};
  function near(d){if(!R.near||d<R.near)R.near=d}
  if(p.type==='potential')return R;
  if(p.type==='project'&&!p.done){
    var s=p.start||p.date||from;
    if(s<=to){
      if(p.target){R.bars.push({a:s,b:p.target,t:p.target<t?'Reno, was due '+dm(p.target):'Reno, target finish '+dm(p.target),late:p.target<t,sec:'tl'});near(p.target)}
      else R.bars.push({a:s,b:to,t:'Reno, no finish date set',soft:1,sec:'tl'});
    }
    (p.tasks||[]).forEach(function(x){if(!x.ok&&x.d&&x.d<=to){near(x.d);if(x.d>=from)R.dots.push({d:x.d,t:x.t,sec:'tl'})}});
  }
  if(p.type==='rental'){
    var n=p.ten||{},h=hhDue(p);
    if(n.le&&n.le<=to){R.bars.push({a:n.ls&&n.ls<n.le?n.ls:from,b:n.le,t:'Tenancy, term '+(n.le<t?'ended ':'ends ')+dm(n.le),late:n.le<t,sec:'ten'});near(n.le)}
    if(h&&h<=to){near(h);if(h>=from)R.dots.push({d:h,t:'Healthy Homes report review',sec:'ten'})}
  }
  parts(p).forEach(function(x){
    var r=refixOf(x);if(!r||r>to)return;near(r);
    R.bars.push({a:from,b:r,t:short(x.loan)+(x.rate?' at '+x.rate+'%':'')+(r<t?', fixed to '+dm(r):''),late:r<t,soft:1,sec:'loan'});
  });
  R.dots.sort(function(a,b){return a.d<b.d?-1:1});
  return R;
}
// Six months from two months back on a computer; four on a phone, from this month (or last, early in the month, so
// something just overdue still shows).
function planSpan(){
  var d=new Date();
  if(wide())d.setDate(1),d.setMonth(d.getMonth()-2);else d.setDate(d.getDate()-14);
  var a=iso(new Date(d.getFullYear(),d.getMonth(),1));return [a,addMonths(a,wide()?6:4)];
}
var planAll=false,PLAN_MAX=6;
function planCard2(){
  var sp=planSpan(),L=props.map(function(p,i){return {p:p,i:i,r:planOf(p,sp[0],sp[1])}}).filter(function(o){return o.r.bars.length||o.r.dots.length});
  if(!L.length)return props.some(function(p){return p.type!=='potential'})?'<section class="card w3">'+cardH('Planner')+'<p class="sub">Renos, milestones, tenancies, and loan re-fixes show here once they have a date in the next few months.</p></section>':'';
  // The most pressing first: the earliest date still to deal with; anything with no date last.
  L.sort(function(a,b){return (a.r.near||'9')<(b.r.near||'9')?-1:(a.r.near||'9')>(b.r.near||'9')?1:a.i-b.i});
  var n=L.length,sh=planAll?L:L.slice(0,PLAN_MAX);
  return '<section class="card w3 plcard">'+cardH('Planner')+planSvg(sh,sp[0],sp[1],homeW())+
    (n>PLAN_MAX?'<button class="lk" data-x="planall">'+(planAll?'Show fewer':'Show all '+n+' properties')+'</button>':'')+'</section>';
}
// One property's lane, for its Overview ('' when it has nothing dated in view).
function propPlan(p){
  var sp=planSpan(),r=planOf(p,sp[0],sp[1]);if(!r.bars.length&&!r.dots.length)return '';
  return '<section class="card w3 plcard">'+cardH('Planner')+planSvg([{p:p,i:cur,r:r}],sp[0],sp[1],homeW(),true)+'</section>';
}
// one: a single property, so no names.
function planSvg(L,from,to,W,one){
  var ph=!wide(),X0=ph||one?0:160,now=iso(new Date()),y=30,o='',span=dd(from,to);
  function x(d){return X0+Math.max(0,Math.min(1,dd(from,d)/span))*(W-X0)}
  var xn=x(now);
  function tx(px,py,t,c,end){return '<text x="'+px.toFixed(1)+'" y="'+py+'"'+(c?' class="'+c+'"':'')+(end?' text-anchor="end"':'')+'>'+esc(t)+'</text>'}
  function hit(i,sec,h){return '<g data-x="att" data-i="'+i+'" data-sec="'+sec+'">'+h+'</g>'}
  L.forEach(function(q,k){
    if(k)o+='<path d="M0 '+(y-2)+'H'+W+'" class="gl"/>';
    // The address, cut to fit beside the lanes on a computer; above them on a phone.
    if(!one){var nm=q.p.addr,mx=(ph?W:X0-12)*.93;if(txW(nm)>mx){while(nm&&txW(nm+'…')>mx)nm=nm.slice(0,-1);nm+='…'}
    o+='<g data-x="cfp" data-i="'+q.i+'">'+tx(0,y+24,nm,'nm halo')+(ph?'':tx(0,y+42,(q.p.sub||'').split(',')[0].slice(0,22),'mu'))+'</g>'}
    var y0=y;y+=ph&&!one?34:8;
    q.r.bars.filter(function(b){return !b.soft}).forEach(bar);
    dots();
    q.r.bars.filter(function(b){return b.soft}).forEach(bar);
    function bar(b){
      var a=x(b.a),e=x(b.b),w=e-a-(b.late?2:0),h='',tw=txW(b.t);
      if(w>1)h+='<rect x="'+a.toFixed(1)+'" y="'+y+'" width="'+w.toFixed(1)+'" height="24" rx="4" class="'+(b.soft?'sf':'br')+'"/>';
      if(b.late&&xn-e>1)h+='<rect x="'+e.toFixed(1)+'" y="'+y+'" width="'+(xn-e).toFixed(1)+'" height="24" rx="4" class="lt"/>';
      if(tw+16<w)h+=tx(a+8,y+17,b.t,b.soft?'':'on');
      else{var r=(b.late?Math.max(e,xn):e)+8;h+=r+tw<W?tx(r,y+17,b.t,'halo'):tx(a-8,y+17,b.t,'halo',1)}
      o+=hit(q.i,b.sec,h);y+=28;
    }
    // Milestones: labels that would run into each other go on another row (up to three); any more share a last row of
    // just dots, with a count.
    function dots(){
      if(!q.r.dots.length)return;
      var ends=[],xs=[],h='';
      function dot(d,c,yy){return '<circle cx="'+c.toFixed(1)+'" cy="'+(yy+12)+'" r="5" class="'+(d.d<now?'dl':'dn')+'"><title>'+esc(d.t+', '+dm(d.d))+'</title></circle>'}
      q.r.dots.forEach(function(d){
        var c=Math.max(X0+7,Math.min(W-7,x(d.d))),w=txW(d.t)+22,left=c+w>W&&c-w>X0,a=left?c-w:c-7,r=0;
        while(r<ends.length&&ends[r]>a)r++;
        if(r>2){xs.push([d,c]);return}
        ends[r]=left?c+7:c+w;
        h+=hit(q.i,d.sec,dot(d,c,y+r*24)+tx(left?c-11:c+11,y+r*24+17,d.t,'halo',left));
      });
      y+=ends.length*24;
      if(xs.length){
        var m=xs.length+' more',l=xs[xs.length-1][1],e=l+txW(m)+16>W;
        h+=hit(q.i,'tl',xs.map(function(k){return dot(k[0],k[1],y)}).join('')+tx(e?xs[0][1]-11:l+11,y+17,m,'mu halo',e));y+=24;
      }
      o+=h;y+=4;
    }
    y=Math.max(y+8,ph||one?0:y0+54);
  });
  var g='',m=from;while(m<to){var xm=x(m);g+='<path d="M'+xm.toFixed(1)+' 26V'+(y-4)+'" class="gl"/>'+(xm>xn-(ph?28:34)&&xm<xn+(ph?44:4)?'':tx(xm+(ph?2:6),16,MON[+m.slice(5,7)-1],'mu'));m=addMonths(m,1)}
  var te=xn+44>W||!ph;
  g+='<path d="M'+xn.toFixed(1)+' 26V'+(y-4)+'" class="nw"/>'+tx(xn+(te?(ph?0:-6):-2),16,'Today','td',te);
  return '<svg class="plan" viewBox="0 0 '+W+' '+(y-4)+'" role="img" aria-label="Planner by month. The same items are listed under To do.">'+g+o+'</svg>';
}

// ---- To do ---- (alerts() in views.js, in three tabs: overdue, coming up with a date, and any time)
var todoTab=null;
function todoCard(){
  var T={late:[],next:[],any:[]},l=lastBackup(),bd=l?days(l):null;
  props.forEach(function(p,i){alerts(p).forEach(function(a){T[a.k||'any'].push({t:a.t,s:p.addr,r:a.r||'',d:a.d||'9',x:'data-x="att" data-i="'+i+'" data-sec="'+a.sec+'"'})})});
  if(!isSample&&props.length&&(bd===null||bd>30))T.any.push({t:l?'Last backup '+bd+' days ago':'Not backed up yet',s:'Settings, Backup',r:'',d:'9',x:'data-x="tobk"'});
  var n=T.late.length+T.next.length+T.any.length;
  if(!props.length)return '';
  if(!n)return '<section class="card" id="htodo">'+cardH('To do')+'<p class="sub">Nothing needs doing right now. Overdue dates, unpaid invoices, and re-fixes coming up show here.</p></section>';
  var on=todoTab&&T[todoTab].length?todoTab:T.late.length?'late':T.next.length?'next':'any';
  T[on].sort(function(a,b){return a.d<b.d?-1:a.d>b.d?1:0});
  return '<section class="card" id="htodo">'+cardH('To do')+
    tabRow('td',[['late','Overdue'],['next','Coming up'],['any','Any time']].filter(function(t){return T[t[0]].length}).map(function(t){return [t[0],t[1]+' <span>'+T[t[0]].length+'</span>']}),on)+
    '<div class="hrows">'+T[on].map(function(a){return '<button class="hr" '+a.x+'><span>'+esc(a.t)+'<small>'+esc(a.s)+'</small></span><b class="'+(on==='late'?'late':'')+'">'+(a.r||'<i class="chev">›</i>')+'</b></button>'}).join('')+'</div></section>';
}

// ---- Money in and out ---- this tax year, by month: rent and other income in; rental expenses and reno costs out.
var moneyTab='all',moneyM=null;
function moneySums(){
  var a=taxYearStart(),t=iso(new Date()),y=+a.slice(0,4),z=function(){return [0,0,0,0,0,0,0,0,0,0,0,0]},S={in:z(),cost:z(),reno:z(),und:0};
  function put(k,d,v){if(d>=a&&d<=t)S[k][(+d.slice(0,4)-y)*12+ +d.slice(5,7)-4]+=v}
  props.forEach(function(p){
    if(p.type==='potential')return;
    (p.money||[]).forEach(function(x){if(x.date)weekDates(x).forEach(function(d){put(x.kind==='in'?'in':'cost',d,x.n?x.wk:x.amt)})});
    (p.items||[]).forEach(function(x){if(!x.amt)return;if(x.date)put('reno',x.date,x.amt);else S.und++});
  });
  return S;
}
function niceTop(v){var e=Math.pow(10,Math.floor(Math.log(v)/Math.LN10)),m=[1.2,1.5,2,3,4,6,8,10].filter(function(k){return k*e>=v})[0];return m*e}
function kMoney(v){return v>=1000?'$'+(+(v/1000).toFixed(1))+'k':'$'+Math.round(v)}
function moneyHome(){
  var S=moneySums(),tot=function(a){return sum(a,function(x){return x})},R=tot(S.in)+tot(S.cost)>0,N=tot(S.reno)>0,ph=!wide();
  if(!props.some(function(p){return p.type!=='potential'}))return '';
  var head=cardH('Money in and out','<span class="sub">Since 1 April</span>');
  if(!R&&!N)return '<section class="card w2" id="hmoney">'+head+'<p class="sub">Log rent, bills, and reno costs, and they’ll show here by month.</p></section>';
  if(!(R&&N))moneyTab='all';
  var I=S.in.map(function(v){return moneyTab==='reno'?0:v}),O=S.in.map(function(v,i){return (moneyTab==='reno'?0:S.cost[i])+(moneyTab==='rent'?0:S.reno[i])});
  var W=ph?homeW():Math.round((homeW()+42-32)/3*2)+16-42-208,H=ph?176:216,L=40,g=(W-L)/12,bw=Math.min(18,Math.floor(g/2)-(ph?2:4)),mx=niceTop(Math.max.apply(null,I.concat(O,[1]))),cm=(new Date().getMonth()+9)%12;
  function y(v){return H-22-v/mx*(H-34)}
  function b(x,v,c){if(!v)return '';var t=Math.min(y(v),H-24),r=Math.min(3,bw/2);return '<path class="'+c+'" d="M'+x.toFixed(1)+' '+(H-22)+'V'+(t+r).toFixed(1)+'q0-'+r+' '+r+'-'+r+'h'+(bw-2*r)+'q'+r+' 0 '+r+' '+r+'V'+(H-22)+'z"/>'}
  var h='';[0,1,2,3].forEach(function(k){var v=mx/3*k;h+='<path class="gl" d="M'+L+' '+y(v).toFixed(1)+'H'+W+'"/><text x="0" y="'+(y(v)+4).toFixed(1)+'">'+kMoney(v)+'</text>'});
  I.forEach(function(v,i){var c=L+g*(i+.5);
    h+='<g data-mo="'+i+'"><rect class="hot" x="'+(L+g*i).toFixed(1)+'" y="4" width="'+g.toFixed(1)+'" height="'+(H-26)+'"/>'+b(c-bw-1,v,'bi')+b(c+1,O[i],'bo')+
      (!ph||i%2===0?'<text x="'+c.toFixed(1)+'" y="'+(H-4)+'" text-anchor="middle">'+MON[(i+3)%12]+'</text>':'')+'</g>'});
  moneyHome.I=I;moneyHome.O=O;moneyHome.max=cm;
  return '<section class="card w2" id="hmoney">'+head+(R&&N?tabRow('mt',[['all','Everything'],['rent','Rentals'],['reno','Renos']],moneyTab):'')+
    '<div class="mo"><div class="io"><div><b id="moin"></b><span><i class="bi"></i><span id="moinl"></span></span></div><div><b id="moout"></b><span><i class="bo"></i><span id="mooutl"></span></span></div></div>'+
    '<div><svg class="bars" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Money in '+$$(tot(I))+' and money out '+$$(tot(O))+' since 1 April, by month">'+h+'</svg></div></div>'+
    '<p class="sub mnote">'+(DESK?'Point at':'Tap')+' a month for its figures. Mortgage repayments aren’t included'+(S.und&&moneyTab!=='rent'?', and '+S.und+' reno cost'+(S.und===1?' has no date, so it isn’t':'s have no date, so they aren’t')+' shown':'')+'.</p></section>';
}
// The two figures show the whole period, or one month while it's pointed at (or tapped).
function moneyPick(i){
  var c=$('hmoney');if(!c||!$('moin'))return;moneyM=i;
  var f=function(a){return $$(i===null?sum(a,function(x){return x}):a[i])},m=i===null?'':', '+MON[(i+3)%12];
  $('moin').textContent=f(moneyHome.I);$('moout').textContent=f(moneyHome.O);
  $('moinl').textContent='Money in'+m;$('mooutl').textContent='Money out'+m;
  c.querySelectorAll('[data-mo]').forEach(function(e){e.classList.toggle('on',+e.dataset.mo===i)});
}

// ---- Loans by re-fix date ---- each loan part's balance, grouped by when its fixed rate ends.
function gaugeCard(){
  var t=iso(new Date()),G=[['Overdue','lt'],['Next 3 months','bo'],['3 to 12 months','bi'],['Over a year','b2'],['Floating or no date','b3']].map(function(g){return {n:g[0],c:g[1],v:0}}),val=0;
  props.forEach(function(p){
    if(p.type==='potential')return;if(p.value)val+=p.value;
    parts(p).forEach(function(x){var r=refixOf(x),d=r?dd(t,r):null;G[d===null?4:d<0?0:d<=90?1:d<=365?2:3].v+=x.loan||0});
  });
  var tot=sum(G,function(g){return g.v});if(!tot)return '';
  G=G.filter(function(g){return g.v});
  var a=Math.PI,s='',gap=G.length>1?.02:0;
  G.forEach(function(g){
    var e=a-g.v/tot*Math.PI,k=Math.min(gap,(a-e)/4),p=function(q){return (120+92*Math.cos(q)).toFixed(2)+' '+(112-92*Math.sin(q)).toFixed(2)};
    s+='<path class="'+g.c+'" d="M'+p(a-(a===Math.PI?0:k))+'A92 92 0 0 1 '+p(e+(e<.001?0:k))+'"/>';a=e});
  return '<section class="card" id="hgauge">'+cardH('Loans by re-fix date')+
    '<svg class="ga" viewBox="0 0 240 122" role="img" aria-label="'+G.map(function(g){return g.n+' '+$$(g.v)}).join(', ')+'">'+s+'<text class="gt" x="120" y="92">'+short(tot)+'</text>'+(val?'<text class="gs" x="120" y="112">'+Math.round(tot/val*100)+'% of value</text>':'')+'</svg>'+
    '<div class="gleg">'+G.map(function(g){return '<div><b><i class="'+g.c+'"></i>'+short(g.v)+'</b><span>'+g.n+'</span></div>'}).join('')+'</div></section>';
}

// ---- Reno budgets ---- projects still under way: spent (solid) and quoted but not yet invoiced (pale).
function budCard(){
  var P=props.map(function(p,i){return {p:p,i:i}}).filter(function(o){return o.p.type==='project'&&!o.p.done&&(o.p.budget||o.p.spent)});
  if(!P.length)return '';
  var un=sum(P,function(o){return sum(o.p.items||[],function(x){return x.paid?0:x.amt})});
  return '<section class="card" id="hbud">'+cardH('Reno budgets')+P.slice(0,4).map(function(o){
    var p=o.p,s=p.spent||0,c=Math.max(s,(p.items||[]).length?sum(p.items,cmt):s),b=p.budget||0,ov=b&&c>b;
    return '<button class="bud" data-x="att" data-i="'+o.i+'" data-sec="costs"><span><span>'+esc(p.addr)+'</span><b class="'+(ov?'late':'')+'">'+(b?Math.round(s/b*100)+'%':'')+'</b></span>'+
      (b?'<i class="bb'+(ov?' ov':'')+'"><u style="width:'+Math.min(100,c/b*100)+'%"></u><s style="width:'+Math.min(100,s/b*100)+'%"></s></i>':'')+
      '<small>'+(b?(ov?$$(c-b)+' over '+$$(b):$$(b-c)+' left of '+$$(b))+(c>s?', after '+$$(c-s)+' still to be invoiced':''):$$(s)+' spent, no budget set')+'</small></button>'}).join('')+
    (un?'<div class="hr un"><span>Unpaid invoices</span><b class="late">'+$$(un)+'</b></div>':'')+'</section>';
}

$('home').addEventListener('click',function(e){
  var b=e.target.closest('[data-td],[data-mt],[data-x="planall"],[data-mo]');if(!b)return;var d=b.dataset;
  if(d.td){todoTab=d.td;$('htodo').outerHTML=todoCard()}
  if(d.mt){moneyTab=d.mt;var w=$('hmoney').className;$('hmoney').outerHTML=moneyHome();$('hmoney').className=w;moneyPick(null)}
  if(d.x==='planall'){planAll=!planAll;document.querySelector('.plcard').outerHTML=planCard2()}
  if(d.mo&&!DESK)moneyPick(moneyM===+d.mo?null:+d.mo);
});
if(DESK){
  $('home').addEventListener('mouseover',function(e){var b=e.target.closest&&e.target.closest('[data-mo]');if(b){if(moneyM!==+b.dataset.mo)moneyPick(+b.dataset.mo)}else if(moneyM!==null)moneyPick(null)});
}
// The charts are drawn to the window's width, so draw again once it settles at a new one.
var hwT=null,hwLast=homeW();
window.addEventListener('resize',function(){clearTimeout(hwT);hwT=setTimeout(function(){var w=homeW();if(w!==hwLast){hwLast=w;drawHome();if($('p1').classList.contains('on')&&!busy())current()}},200)});
