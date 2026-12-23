// Tools and calculators, opened from the header. Each calculator lists its fields and a calc() that returns
// the result HTML (or '' until there's enough to work with). Field: {i id, l label, k 'm' money | 'n' number | 's' select,
// d default, o select options, opt optional, ph placeholder, show(v) when to show it, wide full width}.
// Last-used inputs are kept per calculator in localStorage (nzpt.tools.v1), on this device only.
var TKEY='nzpt.tools.v1',toolCur=null;
function toolMem(){try{return JSON.parse(localStorage.getItem(TKEY))||{}}catch(e){return {}}}
function toolSave(id,raw){var m=toolMem();m[id]=raw;try{localStorage.setItem(TKEY,JSON.stringify(m))}catch(e){}}
// Repayment per period, with ppy payments a year (12 monthly, 26 fortnightly, 52 weekly).
function repayP(l,rate,years,ppy,io){if(!l)return 0;var r=(rate||0)/100/ppy,n=(years||30)*ppy;return io?l*r:r?l*r/(1-Math.pow(1+r,-n)):l/n}
function tres(big,label,lines,note){
  return '<div class="tres"><b>'+big+'</b><span>'+label+'</span></div>'+
    '<div class="lines">'+lines.filter(Boolean).map(function(l){return '<div><span>'+l[0]+'</span><b class="'+(l[2]||'')+'">'+l[1]+'</b></div>'}).join('')+'</div>'+
    (note?'<p class="sub" style="margin-top:10px">'+note+'</p>':'');
}
var LOANT=[['pi','P&I','Principal and interest'],['io','Interest-only']];
function hasLoan(v){return v.loan>0}
function isTier(v){return v.ctype==='tier'}
var GST=0.15;   // NZ standard GST rate; fixed here at the owner's request rather than a field

var TOOLS=[
 {id:'deal',icon:'check',name:'Quick deal check',desc:'Profit or yield in seconds, then save it as a potential buy',
  from:function(p){return p.type==='potential'&&{plan:p.intent||'flip',price:p.price,reno:p.reno,legal:(p.legal||0)+(p.extra||0),rates:p.rates,ins:p.ins,othm:Math.round(p.oth!==undefined||p.rates!==undefined?(p.oth||0)+(p.power||0)+repay(p):p.hold),months:p.months,value:p.value,value2:p.value,sell:p.sell,rent:p.rent,exp:p.exp,pm:p.mgmt||''}},
  f:[{i:'plan',l:'Plan',k:'s',d:'flip',o:[['flip','Reno to sell'],['rental','Buy to rent']],wide:1},
     {i:'price',l:'Asking / offer price',k:'m'},{i:'reno',l:'Reno estimate',k:'m'},
     {i:'legal',l:'Legal & purchase costs',k:'m',opt:1,wide:1},
     {i:'rates',l:'Rates per year',k:'m'},{i:'ins',l:'Insurance per year',k:'m'},
     {i:'othm',l:'Loan & other / month',k:'m',opt:1},{i:'months',l:'Months held',k:'n'},
     {i:'value',l:'Sale price after reno',k:'m',show:function(v){return v.plan==='flip'}},
     {i:'sell',l:'Selling costs',k:'m',show:function(v){return v.plan==='flip'}},
     {i:'value2',l:'Value after reno',k:'m',show:function(v){return v.plan!=='flip'}},
     {i:'rent',l:'Weekly rent',k:'m',show:function(v){return v.plan!=='flip'}},
     {i:'exp',l:'Annual expenses',k:'m',show:function(v){return v.plan!=='flip'}},
     {i:'pm',l:'Management fee %',k:'n',opt:1,ph:'Blank if none',show:function(v){return v.plan!=='flip'}}],
  calc:function(v){
    var flip=v.plan==='flip',p=dealOf(v),d=deal(p);if(!v.price||!p.value)return '';
    var save='<button class="go" data-x="tsave">Save as potential buy</button>';
    return flip?tres($$(d.prof),'estimated profit, before tax',[['Total cost incl. selling',$$(d.all)],['Return on costs',pct(d.roc),d.prof<0?'neg':''],['Holding ('+(v.months||0)+' months × '+$$(p.hold)+')',$$(d.hold)]],'Estimates only. Check current IRD guidance on tax for property bought to sell.')+save
      :tres(d.cost?(d.ann/d.cost*100).toFixed(1)+'%':'–','gross yield on total cost',[['Net yield on total cost',d.cost?(d.net/d.cost*100).toFixed(1)+'%':'–']].concat(d.fee?[['Management fee a year',$$(d.fee)]]:[],[['Total cost in',$$(d.cost)],['Equity after reno',$$(p.value-d.cost),p.value<d.cost?'neg':'pos']]),'Estimates only. Yield is on total cost in, not the asking price.')+save;
  }},
 {id:'mort',icon:'percent',name:'Mortgage repayments',desc:'Repayments for any loan, rate and how often you pay',
  from:function(p){var L=parts(p);return L.length&&{loan:p.loan,rate:p.rate,term:L[0].term||30,type:L[0].ltype||'pi'}},
  f:[{i:'loan',l:'Loan amount',k:'m'},{i:'rate',l:'Interest rate %',k:'n'},
     {i:'term',l:'Term in years',k:'n',d:'30'},{i:'freq',l:'Pay',k:'s',d:'12',o:[['12','Monthly'],['26','Fortnightly'],['52','Weekly']]},
     {i:'type',l:'Loan type',k:'s',sw:1,d:'pi',o:LOANT,wide:1}],
  calc:function(v){
    if(!v.loan||!v.rate)return '';
    var ppy=+v.freq,io=v.type==='io',term=v.term||30,per=repayP(v.loan,v.rate,term,ppy,io),alt=repayP(v.loan,v.rate,term,ppy,!io),word={12:'month',26:'fortnight',52:'week'}[ppy];
    return tres($$(per),'a '+word+(io?', interest-only':', principal & interest'),[
      [(io?'Principal & interest':'Interest-only')+' instead',$$(alt)+' a '+word],
      ['Monthly equivalent',$$(per*ppy/12)],
      io?['Interest per year',$$(per*ppy)]:['Total interest over '+term+' years',$$(per*ppy*term-v.loan)]],
      'Estimate only, assuming the rate stays the same for the whole term. Your bank’s figures may differ slightly.');
  }},
 // Rental yield: choose the measure. Gross yield (rent only, the figure usually quoted) and net yield (after expenses
 // and a management fee) are % of the price or value, with the $ a year. With the mortgage too it's cash flow, not a
 // yield: led by the $ a month and a year, plus the cash-on-cash return when the deposit (cash put in) is entered.
 {id:'yield',icon:'trend',name:'Rental yield',desc:'Gross yield, net yield, or cash flow after the mortgage',
  from:function(p){var x=parts(p)[0]||{};return p.rent&&{price:p.value||p.price,rent:p.rent,exp:p.exp||0,pm:p.mgmt||'',
    inc:p.loan?'all':'costs',loan:p.loan||'',rate:p.rate||'',type:x.ltype||p.ltype||'pi',term:x.term||p.term||30,dep:''}},
  f:[{i:'price',l:'Price or value',k:'m'},{i:'rent',l:'Weekly rent',k:'m'},
     {i:'inc',k:'s',top:1,d:'costs',o:[['none','Gross yield'],['costs','Net yield'],['all','Cash flow']],
      hint:{none:'Rent only: the figure usually quoted.',costs:'After expenses and the management fee.',all:'After the mortgage too.'}},
     {i:'exp',l:'Annual expenses',k:'m',opt:1,ph:'Rates, insurance, maintenance',show:function(v){return v.inc!=='none'}},
     {i:'pm',l:'Management fee %',k:'n',opt:1,ph:'Blank if none',show:function(v){return v.inc!=='none'}},
     {i:'loan',l:'Loan amount',k:'m',grp:'Mortgage',show:function(v){return v.inc==='all'}},{i:'rate',l:'Interest rate %',k:'n',show:function(v){return v.inc==='all'}},
     {i:'type',l:'Loan type',k:'s',sw:1,d:'pi',o:LOANT,show:function(v){return v.inc==='all'}},{i:'term',l:'Remaining term in years',k:'n',d:'30',show:function(v){return v.inc==='all'}},
     {i:'dep',l:'Cash you put in',k:'m',opt:1,wide:1,ph:'Deposit plus purchase costs',show:function(v){return v.inc==='all'}}],
  calc:function(v){
    if(!v.price||!v.rent)return '';
    var a=v.rent*52,gy=a/v.price*100,P=function(x){return (x/v.price*100).toFixed(2)+'%'};
    if(v.inc==='none')return tres(gy.toFixed(2)+'%','gross yield · '+$$(a)+' rent a year',[['Rent per year',$$(a)]],'Gross yield is a year’s rent divided by the price or value: the figure usually quoted. Net yield takes off the running costs too.');
    var fee=a*(v.pm||0)/100,net=a-v.exp-fee,
      cost=[['Rent per year',$$(a)]].concat(v.exp?[['Annual expenses','−'+$$(v.exp)]]:[],fee?[['Management fee ('+v.pm+'%)','−'+$$(fee)]]:[]);
    if(v.inc==='costs'||!v.loan)return tres(P(net),'net yield · '+$$(net)+' a year',[['Gross yield',gy.toFixed(2)+'%']].concat(cost,[['Net income per year',$$(net),net<0?'neg':'pos']]),
      'Net yield is the rent less the expenses and management fee you enter, divided by the price or value. Like gross yield, it leaves out the mortgage'+(v.inc==='all'?': add a loan amount to see the cash flow.':'.'));
    // Cash flow: what's left after a year's repayments. On P&I part of each repayment pays the loan down, so it's money
    // kept rather than a cost; the note says roughly how much in the first year.
    var io=v.type==='io',rep=repayP(v.loan,v.rate,v.term||30,12,io)*12,after=net-rep,int1=0,b=v.loan,mr=(v.rate||0)/1200,mp=rep/12;
    if(!io)for(var m=0;m<12;m++){var it=b*mr;int1+=it;b-=mp-it}
    return tres($$(after/12)+' a month','cash flow after the mortgage · '+$$(after)+' a year',
      (v.dep?[['Cash-on-cash return',(after/v.dep*100).toFixed(2)+'%',after<0?'neg':'']]:[]).concat([['Gross yield',gy.toFixed(2)+'%'],['Net yield',P(net)]],cost,
      [['Net income per year',$$(net),net<0?'neg':'pos'],['Mortgage repayments ('+(io?'interest-only':'P&I')+')','−'+$$(rep)],['Cash flow per year',$$(after),after<0?'neg':'pos']]),
      'Cash flow is what’s left of the rent after expenses, the management fee, and a year’s repayments.'+(v.dep?' Cash-on-cash return is that a year divided by the cash you put in.':' Add the cash you put in to see the cash-on-cash return.')+
      (io?'':' About '+$$(rep-int1)+' of the first year’s repayments pays down the loan, so it’s money kept, not a cost.')+' Repayments are estimates.');
  }},
 {id:'hold',icon:'clock',name:'Holding costs',desc:'What a property costs to hold each month',
  // Potential buys, and reno projects with their bills or a loan (months: until the target finish, if set).
  from:function(p){var x=parts(p)[0]||{};return p.type==='potential'?{rates:p.rates,ins:p.ins,power:p.power,oth:p.oth,loan:p.loan,rate:p.rate,type:p.ltype||'pi',term:p.term||30,months:p.months}
    :p.type==='project'&&!p.done&&(p.rates!==undefined||p.loan)&&{rates:p.rates,ins:p.ins,power:p.power,oth:p.oth,loan:p.loan,rate:p.rate,type:x.ltype||'pi',term:x.term||30,months:p.target&&p.target>iso(new Date())?Math.ceil(dd(iso(new Date()),p.target)/30.4):''}},
  f:[{i:'rates',l:'Rates per year',k:'m'},{i:'ins',l:'Insurance per year',k:'m'},
     {i:'power',l:'Power / month',k:'m',opt:1},{i:'oth',l:'Other / month',k:'m',opt:1,ph:'e.g. water, lawns'},
     {i:'loan',l:'Loan amount',k:'m',opt:1},{i:'rate',l:'Interest rate %',k:'n',show:hasLoan},
     {i:'type',l:'Loan type',k:'s',sw:1,d:'pi',o:LOANT,show:hasLoan},{i:'term',l:'Term in years',k:'n',d:'30',show:hasLoan},
     {i:'months',l:'Months held',k:'n',opt:1,wide:1}],
  calc:function(v){
    var x={rates:v.rates,ins:v.ins,power:v.power,oth:v.oth,loan:v.loan,rate:v.rate,ltype:v.type,term:v.term},m=holdOf(x),r=repay(x);if(!m)return '';
    return tres($$(m),'a month',[['Rates',$$(v.rates/12)+' / mo'],['Insurance',$$(v.ins/12)+' / mo'],v.power?['Power',$$(v.power)+' / mo']:null,v.oth?['Other',$$(v.oth)+' / mo']:null,
      r?['Loan repayment ('+(v.type==='io'?'interest-only':'P&I')+')',$$(r)+' / mo']:null,v.months?['Over '+v.months+' months',$$(m*v.months)]:null],
      'Counts the full loan repayment, so it’s close to what actually goes out each month. Estimates only.');
  }},
 {id:'even',icon:'chart',name:'Break-even rent',desc:'The weekly rent that covers the mortgage and costs',
  // Any property with a loan or rent: its loan (total, average rate, first part's type and term), plus its costs and rent.
  // Rentals' annual expenses go under Other; a potential buy's rates, insurance and monthly costs go in their own fields.
  // Fields it doesn't have are cleared, so switching property doesn't leave the last one's figures behind.
  from:function(p){
    var L=parts(p),x=L[0]||{},pt=p.type==='potential';if(!p.loan&&!p.rent)return null;
    return {loan:p.loan||0,rate:p.rate||'',type:x.ltype||p.ltype||'pi',term:x.term||p.term||30,
      rates:pt?p.rates||0:0,ins:pt?p.ins||0:0,maint:0,oth:pt?((p.power||0)+(p.oth!==undefined?p.oth:0))*12:p.type==='rental'?p.exp||0:0,
      pm:p.type==='rental'&&p.mgmt||'',cur:p.type==='rental'||pt&&p.intent==='rental'?p.rent||0:0};
  },
  f:[{i:'loan',l:'Loan amount',k:'m'},{i:'rate',l:'Interest rate %',k:'n'},
     {i:'type',l:'Loan type',k:'s',sw:1,d:'pi',o:LOANT},{i:'term',l:'Term in years',k:'n',d:'30'},
     {i:'rates',l:'Rates per year',k:'m',opt:1},{i:'ins',l:'Insurance per year',k:'m',opt:1},
     {i:'maint',l:'Maintenance / year',k:'m',opt:1},{i:'oth',l:'Other / year',k:'m',opt:1},
     {i:'pm',l:'Management fee %',k:'n',opt:1},{i:'vac',l:'Vacant weeks / year',k:'n',opt:1},
     {i:'cur',l:'Current weekly rent',k:'m',opt:1,wide:1}],
  calc:function(v){
    var rep=repayP(v.loan,v.rate,v.term||30,12,v.type==='io')*12,other=v.rates+v.ins+v.maint+v.oth,costs=rep+other;if(!costs)return '';
    var need=costs/Math.max(1,52-v.vac)/(1-Math.min(v.pm,90)/100),gap=v.cur-need;
    return tres($$(need),'weekly rent to break even',[['Mortgage repayments per year',$$(rep)],['Other costs per year',$$(other)],
      v.pm?['Management fee','included at '+v.pm+'%']:null,v.vac?['Allows for',v.vac+' vacant week'+(v.vac===1?'':'s')]:null,
      v.cur?['At '+$$(v.cur)+' a week',(gap>=0?$$(gap)+' a week spare':$$(-gap)+' a week short'),gap>=0?'pos':'neg']:null],
      'Before tax. Principal & interest repayments include principal, which builds your equity. Estimates only.');
  }},
 {id:'equity',icon:'pie',name:'Usable equity',desc:'Equity you could borrow against for the next purchase',
  all:1,
  f:[{i:'val',l:'Total property value',k:'m'},{i:'debt',l:'Total lending',k:'m'},
     {i:'lvr',l:'Max LVR %',k:'n',d:'80'},{i:'dep',l:'Deposit % for next buy',k:'n',d:'30'}],
  calc:function(v){
    if(!v.val)return '';var use=Math.max(0,v.val*v.lvr/100-v.debt),next=v.dep?use/(v.dep/100):0;
    return tres($$(use),'usable equity at '+v.lvr+'% LVR',[['Current LVR',Math.round(v.debt/v.val*100)+'%'],['Equity in total',$$(v.val-v.debt)],
      v.dep?['Next purchase this could support',$$(next)]:null],
      'LVR limits for investors are set by banks and the Reserve Bank, and they change. Check current rules with your bank or broker. This doesn’t check whether your income can support more lending.');
  }},
 {id:'sell',icon:'dollar',name:'Selling costs',desc:'Agent commission, GST, marketing and legal',
  from:function(p){return p.value&&{price:p.value}},
  f:[{i:'price',l:'Sale price',k:'m',wide:1},
     {i:'ctype',l:'Commission',k:'s',d:'tier',o:[['tier','Tiered %'],['pct','Flat %'],['fee','Flat $ fee']],wide:1},
     {i:'t1',l:'Commission %',k:'n',d:'3.95',show:isTier},{i:'cap',l:'…on the first',k:'m',d:'400000',show:isTier},
     {i:'t2',l:'% on the rest',k:'n',d:'2',show:isTier},
     {i:'fp',l:'Commission %',k:'n',d:'2.5',show:function(v){return v.ctype==='pct'}},
     {i:'fa',l:'Flat fee',k:'m',d:'15000',show:function(v){return v.ctype==='fee'}},
     {i:'gst',l:'GST',k:'s',d:'plus',o:[['plus','Plus GST'],['none','No GST']]},
     {i:'extra',l:'Marketing, legal & other',k:'m',opt:1,wide:1,ph:'e.g. marketing, lawyer, staging'}],
  calc:function(v){
    if(!v.price)return '';var comm=v.ctype==='pct'?v.price*v.fp/100:v.ctype==='fee'?v.fa:Math.min(v.price,v.cap)*v.t1/100+Math.max(0,v.price-v.cap)*v.t2/100,g=v.gst==='plus'?comm*GST:0,tot=comm+g+v.extra;
    return tres($$(tot),'total selling costs, '+(tot/v.price*100).toFixed(1)+'% of the price',[['Commission',$$(comm)],g?['GST on commission',$$(g)]:null,
      v.extra?['Marketing, legal and other',$$(v.extra)]:null,['You’d receive',$$(v.price-tot),'pos']],
      'The default rates and fee are examples: enter what you’ve been quoted, as it differs by agency.');
  }}
];
// Quick deal check fields as a potential buy, so deal() does the maths.
function dealOf(v){var f=v.plan==='flip';return {price:v.price,reno:v.reno,legal:v.legal,hold:v.rates/12+v.ins/12+v.othm,months:v.months,value:f?v.value:v.value2,sell:f?v.sell:0,rent:f?0:v.rent,exp:f?0:v.exp,mgmt:f?0:v.pm}}

function toolById(id){return TOOLS.filter(function(t){return t.id===id})[0]}
// A field with grp starts a small group heading (shown and hidden with it). A top field is a switch at the top of the
// calculator instead (see tswitch()), not in the grid.
function tfield(f){
  // A choice field (k 's') is a dropdown, or with sw a row of buttons like the property forms' switches (loan type), its
  // value in a hidden input so it's read, remembered, filled in and cleared like the dropdowns.
  var id='q_'+f.i,inp=f.k==='s'&&f.sw?'<div class="seg tsw tfsw">'+f.o.map(function(o){return '<button data-qs="'+f.i+'" data-v="'+o[0]+'"'+(o[2]?' aria-label="'+o[2]+'" title="'+o[2]+'"':'')+'>'+esc(o[1])+'</button>'}).join('')+'</div><input type="hidden" id="'+id+'">'
    :f.k==='s'?'<select id="'+id+'">'+f.o.map(function(o){return '<option value="'+o[0]+'">'+esc(o[1])+'</option>'}).join('')+'</select>'
    :'<input id="'+id+'"'+(f.ph?' placeholder="'+esc(f.ph)+'"':'')+(f.k==='m'?MONEY:NUM);
  return (f.grp?'<p class="grp wide tgrp" id="g_'+f.i+'">'+f.grp+'</p>':'')+'<div id="w_'+f.i+'"'+(f.wide||f.sw?' class="wide"':'')+'><label>'+f.l+(f.opt?OPT:'')+'</label>'+inp+'</div>';
}
// A top field: a switch of its options (o) above everything else, with a one-line hint for the chosen one (hint), so
// the choice decides which fields show. Its value sits in a hidden input, read like any other field.
function tswitch(f){return '<div class="seg tsw">'+f.o.map(function(o){return '<button data-qs="'+f.i+'" data-v="'+o[0]+'">'+esc(o[1])+'</button>'}).join('')+'</div><input type="hidden" id="q_'+f.i+'"><p class="sub tswh" id="h_'+f.i+'"></p>'}
// The calculators by what they're for. On wide screens the Tools list shows these groups under headings, and an open
// calculator has them down the left to switch between. On a phone the headings are hidden and the tiles keep TOOLS order
// (CSS order), two to a row as before.
var TGROUPS=[['Buying and selling',['deal','hold','sell']],['Rentals',['yield','even']],['Loans and equity',['mort','equity']]];
function toolGroups(f){return TGROUPS.map(function(g){return f(g[0],g[1].map(toolById))}).join('')}
function drawTools(){
  var t=toolCur&&toolById(toolCur);
  if(!t){
    $('toolbody').innerHTML='<h1 class="ptitle">Tools</h1><p class="sub" style="margin-bottom:14px">Calculators for deals, loans and rentals</p><div class="tgrid">'+
      toolGroups(function(name,ts){return '<div class="tgset" style="--n:'+ts.length+'"><p class="grp tgh">'+name+'</p>'+ts.map(function(t){return '<button class="tile" data-tool="'+t.id+'" style="order:'+TOOLS.indexOf(t)+'"><span class="tico">'+ic(t.icon)+'</span><b>'+t.name+'</b><span class="sub">'+t.desc+'</span></button>'}).join('')+'</div>'})+'</div>';
    return;
  }
  var srcs=t.from?props.map(function(p,i){return t.from(p)?'<option value="'+i+'">'+esc(p.addr)+'</option>':''}).join(''):'';
  $('toolbody').innerHTML='<div class="pagebar"><button class="pback" data-x="thome" aria-label="All tools">'+ic('back')+'</button><b class="tbname">'+t.name+'</b><button class="edit" data-x="tclear" style="margin-left:auto">Clear</button></div>'+
    '<div class="tpage"><nav class="trail" aria-label="Calculators">'+toolGroups(function(name,ts){return '<p class="grp">'+name+'</p>'+ts.map(function(x){return '<button data-tool="'+x.id+'" class="'+(x===t?'on':'')+'">'+ic(x.icon)+x.name+'</button>'}).join('')})+'</nav>'+
    '<div class="tmain"><div class="thead"><h1 class="ptitle">'+t.name+'</h1><p class="sub">'+t.desc+'</p></div>'+
    '<div class="card enter tcalc"><div class="tin"><p class="sub tdesc">'+t.desc+'</p>'+t.f.filter(function(f){return f.top}).map(tswitch).join('')+
    (srcs?'<select id="q_from" style="margin-top:12px"><option value="">Fill in from a property…</option>'+srcs+'</select>':'')+
    (t.all&&props.some(function(p){return p.type!=='potential'})?'<button class="edit" data-x="tport" style="margin-top:12px">Use my portfolio</button>':'')+
    '<div class="fgrid">'+t.f.filter(function(f){return !f.top}).map(tfield).join('')+'</div></div><div class="tout" id="q_out"></div></div></div></div>';
  var mem=toolMem()[t.id]||{};
  t.f.forEach(function(f){var e=$('q_'+f.i),v=mem[f.i]!==undefined?mem[f.i]:(f.d||'');e.value=f.k==='m'&&v!==''?fmtMoney(v):v});
  tcalc();
}
function tread(t,raw){var v={};t.f.forEach(function(f){var e=$('q_'+f.i);if(raw)raw[f.i]=e.value;v[f.i]=f.k==='s'?e.value:num('q_'+f.i)});return v}
function tcalc(){
  var t=toolById(toolCur),raw={},v=tread(t,raw);toolSave(t.id,raw);
  t.f.forEach(function(f){
    if(f.show){var d=f.show(v)?'':'none';$('w_'+f.i).style.display=d;if(f.grp)$('g_'+f.i).style.display=d}
    if(f.top||f.sw)document.querySelectorAll('[data-qs="'+f.i+'"]').forEach(function(b){b.classList.toggle('on',b.dataset.v===v[f.i])});
    if(f.top)$('h_'+f.i).textContent=(f.hint||{})[v[f.i]]||'';
  });
  // Nothing to show yet: on a phone a line under the fields; on a wide screen the result card says what will go there.
  $('q_out').innerHTML=t.calc(v)||'<div class="tempty"><span class="tico">'+ic(t.icon)+'</span><b>Your result shows here</b><p class="sub">Fill in the fields to see the result.</p></div>';
}
function tfill(vals){
  for(var k in vals){var e=$('q_'+k),x=vals[k];if(!e||x===undefined||x===null)continue;e.value=e.classList.contains('money')?(x?fmtMoney(Math.round(x*100)/100):''):x}
  tcalc();
}
// Turns a quick deal check into a potential buy, with its figures already in the add form.
function dealToProp(){
  var v=tread(toolById('deal')),f=v.plan==='flip';
  editIdx=null;newType='potential';newIntent=v.plan;newLoan='pi';loanOpen=false;formAnim=true;form();formAnim=false;
  setv({f_price:v.price,f_reno:v.reno,f_legal:v.legal,f_rates:v.rates,f_ins:v.ins,f_oth:v.othm,f_months:v.months,f_value:f?v.value:v.value2,f_sell:f?v.sell:0,f_rent:f?0:v.rent,f_exp:f?0:v.exp,f_mgmt:f?0:v.pm});
  holdCalc();go(2);
}
$('toolbody').addEventListener('click',function(e){
  // A tile opens a calculator; the list beside an open one switches to another in its place.
  var tile=e.target.closest('[data-tool]');if(tile){var was=!!toolCur;toolCur=tile.dataset.tool;drawTools();$('toolbody').scrollTop=0;if(!was)ovOpen('tool');return}
  var qs=e.target.closest('[data-qs]');if(qs){$('q_'+qs.dataset.qs).value=qs.dataset.v;tcalc();return}
  var b=e.target.closest('[data-x]');if(!b)return;
  if(b.dataset.x==='thome')ovClose('tool');
  if(b.dataset.x==='tsave')dealToProp();
  // Clear: every number back to blank (or its starting value, e.g. a 30-year term); choices like the plan stay as set.
  if(b.dataset.x==='tclear'){var t=toolById(toolCur);t.f.forEach(function(f){if(f.k!=='s')$('q_'+f.i).value=f.d?(f.k==='m'?fmtMoney(f.d):f.d):''});if($('q_from'))$('q_from').value='';tcalc();$('toolbody').scrollTop=0}
  if(b.dataset.x==='tport'){var own=props.filter(function(p){return p.type!=='potential'});own=own.filter(function(p){return p.value});tfill({val:sum(own,function(p){return p.value}),debt:sum(own,function(p){return p.loan})})}
});
$('toolbody').addEventListener('input',function(){if(toolCur)tcalc()});
$('toolbody').addEventListener('change',function(e){
  if(e.target.id==='q_from'){if(e.target.value!=='')tfill(toolById(toolCur).from(props[+e.target.value]));return}
  if(toolCur)tcalc();
});
