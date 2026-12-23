// Home (the landing page): the portfolio figures, then the cards from planner.js, recent activity, value over time and (on a computer) a properties table.
// Also the + menu, which adds a property or jumps straight to the form for rent, a reno cost or a milestone.
function short(n){var a=Math.abs(n),s=n<0?'−$':'$';return a>=1e6?s+(a/1e6).toFixed(2).replace(/\.?0+$/,'')+'m':a>=1e4?s+Math.round(a/1e3)+'k':$$(n)}

function drawHome(){
  var own=props.filter(function(p){return p.type!=='potential'}),h='',w=wide(),n='';
  // Notes: sample data, offline (changes are safe and sync later; redrawn when the connection drops or returns), and an invite.
  if(isSample)n+='<div class="note">You’re looking at sample properties. <a href="#" id="fresh">Start fresh</a> when you’re ready to add your own.</div>';
  if(auth&&!navigator.onLine)n+='<div class="note offnote">'+ic('cloud')+'<span>You’re offline. Changes are saved on this '+dev()+' and will sync when you’re back online.</span></div>';
  if(auth)n+=invNoteHtml();
  if(own.length){
    // Equity, value, lending and LVR only count properties with a value, so one entered with just its loan doesn't skew them.
    var wv=own.filter(function(p){return p.value}),nv=own.length-wv.length;
    var val=sum(wv,function(p){return p.value}),debt=sum(wv,function(p){return p.loan}),cf=sum(own,cashFlow),m=w?$$:short;
    var eq='Equity across '+wv.length+' propert'+(wv.length===1?'y':'ies')+(nv?' (plus '+nv+' without a value yet)':'');
    var f=function(a,b,x){return x?'<button data-x="'+x+'"><span>'+a+'</span><b>'+b+' <i class="chev">›</i></b></button>':'<div><span>'+a+'</span><b>'+b+'</b></div>'};
    var fs=(wv.length?f('Value',m(val))+f('Lending',m(debt))+f('LVR',Math.round(debt/val*100)+'%'):'')+f('Cash flow a month',(cf<0?'−':'+')+$$(Math.abs(cf)),'cf');
    h='<div class="hhead"><div><h1>'+(w?'Your portfolio':wv.length?eq:'Your portfolio')+'</h1>'+
      (w?(nv?'<p class="sub">'+nv+' propert'+(nv===1?'y has':'ies have')+' no value yet, so '+(nv===1?'it isn’t':'they aren’t')+' in the equity figure</p>':''):wv.length?'<div class="big">'+$$(val-debt)+'</div>':'<div class="big sm">Add an estimated value</div><p>Use Update value on a property to see your equity and LVR.</p>')+
      '</div><div class="figs">'+(w&&wv.length?f('Equity',$$(val-debt)):'')+fs+'</div></div>';
  }else h='<div class="hhead wel"><div><h1>Your portfolio</h1><div class="big sm">Add your first property</div><p>Track rentals, renovation projects, and properties you’re thinking of buying.</p><button class="herobtn" data-x="hadd">Add a property</button></div></div>';
  // The cards (planner.js). On a wide screen they sit three to a row, filling each row; on a phone they stack.
  var act=activity(),rec=act.length?'<section class="card">'+cardH('Recent activity')+'<div class="hrows">'+act.map(function(a){return '<button class="hr" data-x="act" data-i="'+a.i+'" data-sec="'+a.sec+'"><span>'+esc(a.t)+'<small>'+esc(a.addr)+', '+dm(a.d)+'</small></span><b class="'+(a.amt>0?'pos':'')+'">'+(a.amt>0?'+':'−')+$$(Math.abs(a.amt))+'</b></button>'}).join('')+'</div></section>':'';
  var mo=moneyHome(),td=todoCard(),ga=gaugeCard(),bu=budCard(),pl=planCard2(),S;
  if(w){
    S=[bu,td,ga,rec].filter(Boolean);
    if(mo&&S.length)mo+=S.shift();else mo=mo.replace('card w2','card w3');
    var k=S.length%3;
    if(k===1)S[S.length-1]=S[S.length-1].replace('class="card','class="card w3');
    if(k===2)S[S.length-1]=S[S.length-1].replace('class="card','class="card w2');
    S=pl+mo+S.join('');
  }else S=pl+td+mo+ga+bu+rec;
  $('home').innerHTML=h+n+'<div class="dash">'+S+portHist()+(w&&props.length?homeProps():'')+'</div>'+iosHint();
  moneyPick(null);
  var l=lastBackup(),bd=l?days(l):null;$('setdot').hidden=isSample||!props.length||(bd!==null&&bd<=30);
}
// The latest dated rent, expenses and reno costs across all properties.
function activity(){
  var a=[];
  props.forEach(function(p,i){
    var short=p.addr.replace(/\b(Road|Street|Avenue|Lane|Crescent|Place|Drive|Terrace)\b/,function(w){return {Road:'Rd',Street:'St',Avenue:'Ave',Lane:'Ln',Crescent:'Cres',Place:'Pl',Drive:'Dr',Terrace:'Tce'}[w]});
    (p.money||[]).forEach(function(x){var m=x.n?mIn(x,'',iso(new Date())):x.amt;if(x.date&&m)a.push({d:x.date,t:x.cat+(x.n?' (weekly)':''),addr:short,amt:x.kind==='in'?m:-m,i:i,sec:'money'})});
    (p.items||[]).forEach(function(x){if(x.date&&x.amt)a.push({d:x.date,t:x.desc,addr:short,amt:-x.amt,i:i,sec:'costs'})});
  });
  return a.sort(function(x,y){return y.d.localeCompare(x.d)}).slice(0,5);
}
$('home').addEventListener('click',function(e){
  var r=e.target.closest('.prow');if(r){openProp(+r.dataset.i);return}
  var b=e.target.closest('[data-x]');if(!b)return;var x=b.dataset.x;
  if(x==='att'||x==='act')openProp(+b.dataset.i,b.dataset.sec);
  if(x==='cfp')openProp(+b.dataset.i);
  if(x==='toprops')navTab('p0');
  if(x==='tobk')navTab('setbody');
  if(x==='cf')openCash();
  if(x==='hadd')openPlus();
  if(x==='ioshint'){try{localStorage.setItem('nzpt.ioshint','1')}catch(err){}drawHome()}
});

// + menu. Each quick action picks a property (skipped when there's only one) and opens its page with the form ready.
var QUICK={
  rent:{t:'Which rental?',none:'You don’t have a rental yet.',f:function(p){return p.type==='rental'},go:function(){sec='money';moneyEdit='new';moneyKind='in'},card:'money'},
  exp:{t:'Expense for which rental?',none:'You don’t have a rental yet.',f:function(p){return p.type==='rental'},go:function(){sec='money';moneyEdit='new';moneyKind='out'},card:'money'},
  cost:{t:'Which reno project?',none:'You don’t have a reno project yet.',f:function(p){return p.type==='project'},go:function(){sec='costs';itemEdit='new'},card:'costs'},
  ms:{t:'Milestone for which project?',none:'You don’t have a reno project yet.',f:function(p){return p.type==='project'},go:function(){sec='tl';tlAdd=true},card:'k_t'},
  pics:{t:'Photos for which project?',none:'You don’t have a reno project yet.',f:function(p){return p.type==='project'},go:function(){sec='tl'},card:'pics'}};
// The + menu's actions, grouped under the property type they're for (coloured by type): [quick action, icon, name, hint].
// No quick action means the deal check calculator.
var PLUS=[
  ['rental','Rentals',[['rent','dollar','Rent received','Weekly or one payment'],['exp','receipt','Expense','Rates, insurance, and repairs']]],
  ['project','Reno projects',[['cost','tool','Reno cost','With receipt photos'],['ms','clock','Milestone','Trades, consents, and inspections'],['pics','camera','Progress photos','Before, during, and after']]],
  ['potential','Thinking of buying',[[null,'calc','Quick deal check','Is it worth an offer?']]]];
function openPlus(){drawPlus();$('plus').hidden=false;$('plusbody').scrollTop=0;ovOpen('plus')}
function closePlusNow(){$('plus').hidden=true}
function drawPlus(k){
  var h;
  if(!k)h='<b class="ftitle">Add</b><div class="pgh">New property</div><div class="pnt">'+
    NEWT.map(function(t){return '<button class="ty-'+t[0]+'" data-nt="'+t[0]+'"><span class="ib">'+ic(t[1])+'</span><b>'+t[2]+'</b></button>'}).join('')+'</div>'+
    PLUS.map(function(g){return '<div class="ty-'+g[0]+'"><div class="pgh">'+g[1]+'</div>'+g[2].map(function(a){
      return '<button class="pq" '+(a[0]?'data-q="'+a[0]+'"':'data-x="pdeal"')+'><span class="ib">'+ic(a[1])+'</span><span><b>'+a[2]+'</b><span class="sub">'+a[3]+'</span></span><i class="chev">›</i></button>'}).join('')+'</div>'}).join('');
  else{
    var q=QUICK[k],ids=props.map(function(p,i){return i}).filter(function(i){return q.f(props[i])});
    h='<button class="back" data-x="phome">‹ Back</button><b class="ftitle">'+(ids.length?q.t:q.none)+'</b>'+
      (ids.length?ids.map(function(i){var p=props[i];return '<button class="pickp" data-pk="'+k+'" data-k="'+i+'">'+thumb(p)+'<span><b>'+esc(p.addr)+'</b><span class="sub">'+esc(p.sub)+'</span></span><i class="chev">›</i></button>'}).join('')
        :'<p class="sub" style="margin:8px 0 0">Add one first, then come back here.</p><button class="go" data-nt="'+(k==='rent'||k==='exp'?'rental':'project')+'">Add a '+(k==='rent'||k==='exp'?'rental':'reno project')+'</button>');
  }
  $('plusbody').innerHTML='<div class="grab"></div>'+h;
}
function quick(k){
  var q=QUICK[k],ids=props.map(function(p,i){return i}).filter(function(i){return q.f(props[i])});
  if(ids.length===1){quickGo(k,ids[0]);return}
  if($('plus').hidden){$('plus').hidden=false;ovOpen('plus')}
  drawPlus(k);
}
function quickGo(k,i){
  var q=QUICK[k];resetCur();cur=i;editIdx=null;q.go();render();go(1);
  // Scrolls to the form without focusing a field, so the keyboard doesn't jump up straight away.
  setTimeout(function(){var c=$(q.card);if(c)c.scrollIntoView({block:c.tagName==='INPUT'?'center':'start',behavior:'smooth'})},60);
}
// Opens a calculator from outside the Tools tab. Back (or its own back button) returns to the tab it came from.
var toolFrom=null;
function openTool(id){
  toolFrom=tab!=='toolbody'?tab:null;
  if($('plus').hidden){tab='toolbody';toolCur=id;drawTools();show('toolbody');ovOpen('tool')}
  else{closePlusNow();tab='toolbody';toolCur=id;drawTools();ovSwap('tool');show('toolbody')}
}
$('plusbg').addEventListener('click',function(){ovClose('plus')});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!$('plus').hidden)ovClose('plus')});
$('plusbody').addEventListener('click',function(e){
  var q=e.target.closest('[data-q]');if(q){drawPlus(q.dataset.q);var p=QUICK[q.dataset.q],ids=props.filter(p.f);if(ids.length===1)quickGo(q.dataset.q,props.indexOf(ids[0]));return}
  var pk=e.target.closest('[data-pk]');if(pk){quickGo(pk.dataset.pk,+pk.dataset.k);return}
  var nt=e.target.closest('[data-nt]');if(nt){newProp(nt.dataset.nt);return}
  var b=e.target.closest('[data-x]');if(!b)return;
  if(b.dataset.x==='phome')drawPlus();
  if(b.dataset.x==='pdeal')openTool('deal');
});

// Cash flow page (from Cash flow a month at the top of Home): each owned property's monthly money in and out, best first.
// Rentals: rent less expenses and mortgage repayments. Projects: their holding cost (or repayments if none is set).
function cfParts(p){
  if(p.type==='rental'){var r=(p.rent||0)*52/12,e=(p.exp||0)/12,f=mgmtFee(p)/12,m=loanPay(p);return {net:cashFlow(p),rows:[['Rent',r],['Expenses',-e]].concat(f?[['Management',-f]]:[],[['Mortgage',-m]])}}
  var h=cashFlow(p);
  if(hasBills(p)){var x=holdParts(p);return {net:h,rows:[['Mortgage',-x.loan],['Rates & insurance',-x.bills],['Power & other',-x.other]]}}
  return {net:h,rows:[[p.hold?'Reno holding costs':'Mortgage',h]]};
}
function sgn(n){return (n<0?'−':'+')+$$(Math.abs(n))}
function drawCash(){
  var own=props.map(function(p,i){return {p:p,i:i,c:cfParts(p)}}).filter(function(o){return o.p.type!=='potential'});
  own.sort(function(a,b){return b.c.net-a.c.net});
  var tot=sum(own,function(o){return o.c.net}),inn=sum(own,function(o){return sum(o.c.rows,function(r){return r[1]>0?r[1]:0})}),out=inn-tot;
  var top=Math.max.apply(null,own.map(function(o){return Math.abs(o.c.net)}).concat([1]));
  var h='<div class="pagebar"><button class="pback" data-back aria-label="Back">'+ic('back')+'</button><b>Monthly cash flow</b></div>'+
    '<div class="card"><span class="sub">Across '+own.length+' propert'+(own.length===1?'y':'ies')+'</span><div class="big2 '+(tot<0?'neg':'pos')+'">'+sgn(tot)+' a month</div>'+
    '<div class="grid">'+stat('Money in a month',$$(inn))+stat('Money out a month',$$(out))+stat('Over a year',sgn(tot*12),tot<0?'neg':'pos')+stat('In positive cash flow',own.filter(function(o){return o.c.net>0.5}).length+' of '+own.length)+'</div></div>';
  h+=own.map(function(o){
    var p=o.p,n=o.c.net,w=Math.round(Math.abs(n)/top*100);
    return '<button class="card cfp" data-i="'+o.i+'"><div class="cfh">'+thumb(p)+'<span class="info"><b>'+esc(p.addr)+'</b><span class="sub">'+TYPE[p.type][0]+(p.type==='project'&&!p.done?' · until it’s sold or rented':'')+'</span></span>'+
      (Math.abs(n)<0.5?'<span class="num"><b>$0</b><span>a month</span></span></div><p class="sub" style="margin-top:8px">No loan or holding costs entered. Add rates and insurance in Timeline → Edit dates &amp; costs.</p></button>':
      '<span class="num"><b class="'+(n<0?'neg':'pos')+'">'+sgn(n)+'</b><span>a month</span></span></div>'+
      '<div class="bar"><i class="'+(n<0?'over':'')+'" style="width:'+w+'%"></i></div>'+
      '<p class="sub">'+o.c.rows.filter(function(r){return r[1]}).map(function(r){return r[0]+' '+sgn(r[1])}).join(' · ')+'</p></button>');
  }).join('');
  if(!own.length)h+=empty('trend','No owned properties yet','Add a rental or reno project to see how each one is doing.');
  h+='<p class="sub" style="margin:4px 4px 12px">Estimates from each property’s weekly rent, annual expenses and loan. Mortgage repayments include any principal on P&amp;I loans, so this is cash in and out, not profit. Potential buys aren’t included.</p>';
  $('p3').innerHTML=h;fillThumbs();
}
// Drawn fresh each time it shows (show() in main.js), so it's up to date after visiting a property.
function openCash(){openPage('p3')}
$('p3').addEventListener('click',function(e){var b=e.target.closest('.cfp');if(b)openProp(+b.dataset.i)});
// Your properties: a compact table, one row each, linking to the full Properties table.
function homeProps(){
  return '<section class="card w3 hprops">'+cardH('Properties','<button class="lk" data-x="toprops">See all</button>')+
    ptable(props.map(function(p,i){return i}),['addr','type','value','equity','cf','refix'],false)+'</section>';
}
