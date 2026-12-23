// Current property view, alerts and the property list.
function loanCard(p){
  var L=parts(p),t=iso(new Date());
  if(!L.length)return '<section class="card">'+cardH('Mortgage')+'<p class="sub">Mortgage-free or not added.</p><button class="edit" id="editloan" style="margin-top:12px">+ Add a loan</button></section>';
  var btn='<button class="edit" id="editloan">Edit mortgage</button>',le=loanEst(p);
  if(L.length>1){
    // Split loan: each part with its own repayment and re-fix date, then the total beside it.
    var next=L.map(function(x){return x.fixTerm==='float'?null:refixOf(x)}).filter(Boolean).sort()[0],nd=next?dd(t,next):null;
    return figCard('Whole loan',[['Balance',$$(p.loan)+le],['Average rate',p.rate+'%'],[nd===null?'Next re-fix':nd<0?'Re-fix date passed':'Next re-fix, in '+nd+' day'+(nd===1?'':'s'),next?fmtD(next):'No date',nd!==null&&nd<=90?'neg':''],['Repayments a month, est.',$$(loanPay(p)),'t']],
       '<p class="sub fnote">Repayments are estimates, based on each part’s loan type and remaining term.</p>')+
     '<section class="card">'+cardH('Loan parts',btn)+'<div class="lparts">'+L.map(function(x,i){var r=refixOf(x),fl=x.fixTerm==='float',d=r?dd(t,r):null;
       return '<div><span><b>Part '+(i+1)+': '+$$(x.loan)+' at '+x.rate+'%</b><span class="sub">'+(x.ltype==='io'?'Interest-only':'P&amp;I')+' · '+$$(partPay(x))+' a month</span></span>'+
         '<span class="cr'+(d!==null&&d<=90?' neg':'')+'">'+(fl?'Floating':r?(d<0?'Re-fix passed':'Re-fix')+'<br>'+fmtD(r):'No re-fix date')+'</span></div>'}).join('')+'</div>'+calBtn(p)+'</section>';
  }
  var x=L[0],io=x.loan*x.rate/1200,pi=pmt(x.loan,x.rate,x.term||30),isIO=x.ltype==='io';
  return figCard('Repayments a month',[['Now, est.',$$(isIO?io:pi),'t'],[isIO?'On P&amp;I instead':'On interest-only instead',$$(isIO?pi:io)],[isIO?'Extra cash needed for P&amp;I':'Cash freed by interest-only',$$(Math.abs(pi-io))]],
      '<p class="sub fnote">Interest-only frees up cash each month, but the loan isn’t paid down. The difference is mostly principal, not interest saved.</p>')+
    '<section class="card">'+cardH('Loan',btn)+figs([['Balance',$$(x.loan)+le]].concat(loanRows(x),[['Loan type',isIO?'Interest-only':'Principal &amp; interest'],['Time left on the loan',yrsMo(x.term||30)]]))+
    '<p class="sub fnote">Split the loan in Edit mortgage if parts are fixed for different terms.</p>'+calBtn(p)+'</section>';
}
// A loan part's rate and re-fix date, as rows.
function loanRows(x){
  var r=refixOf(x),fl=x.fixTerm==='float',d=r?dd(iso(new Date()),r):null;
  return [['Rate',(x.rate||0)+'%'+(fl?' floating':r?' fixed':'')],fl?null:[d===null?'Re-fix date':d<0?'Re-fix date passed':'Re-fix, in '+d+' day'+(d===1?'':'s'),r?fmtD(r):'Not entered',d!==null&&d<=90?'neg':'']];
}
// Figures as a list: [label, value, class]. Class t is a total (bold). figCard puts one in a card that sits beside the
// section on a computer (.side) and above it on a phone.
function figs(r){return '<dl class="fg">'+r.filter(Boolean).map(function(x){var t=/\bt\b/.test(x[2]||'');return '<div'+(t?' class="t"':'')+'><dt>'+x[0]+'</dt><dd class="'+(x[2]||'').replace(/\bt\b/,'')+'">'+x[1]+'</dd></div>'}).join('')+'</dl>'}
function figCard(t,r,foot,btn){return '<section class="card side">'+cardH(t,btn)+figs(r)+(foot||'')+'</section>'}
// Re-fix reminders in the phone's own calendar: an .ics file with an all-day event on each part's coming re-fix date,
// with alerts a month and a week before, so they arrive even when the app isn't opened.
function refixDates(p){var t=iso(new Date()),L=parts(p);return L.map(function(x,i){var r=refixOf(x);return r&&r>=t?{d:r,x:x,i:i,n:L.length}:null}).filter(Boolean)}
function icsText(s){return String(s).replace(/\\/g,'\\\\').replace(/([,;])/g,'\\$1').replace(/\n/g,'\\n')}
function refixIcs(p){
  var stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+/,''),ev=refixDates(p).map(function(r){
    var d=r.d.replace(/-/g,''),end=addDays(r.d,1).replace(/-/g,''),what='Mortgage re-fix: '+p.addr+(r.n>1?' ('+short(r.x.loan)+' part)':'');
    return ['BEGIN:VEVENT','UID:nzpt-'+slug(p.addr)+'-'+r.i+'-'+d+'@nz-property-tracker','DTSTAMP:'+stamp,'DTSTART;VALUE=DATE:'+d,'DTEND;VALUE=DATE:'+end,
      'SUMMARY:'+icsText(what),'DESCRIPTION:'+icsText('The fixed rate on '+$$(r.x.loan)+' at '+r.x.rate+'% ends. Talk to your bank or broker about re-fixing before then.'),
      'BEGIN:VALARM','TRIGGER:-P30D','ACTION:DISPLAY','DESCRIPTION:'+icsText(what+' in a month'),'END:VALARM',
      'BEGIN:VALARM','TRIGGER:-P7D','ACTION:DISPLAY','DESCRIPTION:'+icsText(what+' in a week'),'END:VALARM','END:VEVENT'].join('\r\n');
  });
  download('refix-'+slug(p.addr)+'.ics',['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rent & Reno//EN','CALSCALE:GREGORIAN','METHOD:PUBLISH'].concat(ev,['END:VCALENDAR']).join('\r\n')+'\r\n','text/calendar');
}
// Android saves an .ics to Downloads without adding it, so there each re-fix gets a Google Calendar link that opens
// the event ready to save (Google's link can't set alerts, so the description suggests one). iPhones open .ics files
// straight into Calendar, so they keep the file; other phones get it as a second option.
function gcalUrl(p,r){
  var d=r.d.replace(/-/g,''),e=addDays(r.d,1).replace(/-/g,'');
  return 'https://calendar.google.com/calendar/render?action=TEMPLATE&dates='+d+'/'+e+'&text='+encodeURIComponent('Mortgage re-fix: '+p.addr+(r.n>1?' ('+short(r.x.loan)+' part)':''))+
    '&details='+encodeURIComponent('The fixed rate on '+$$(r.x.loan)+' at '+r.x.rate+'% ends. Talk to your bank or broker about re-fixing before then. Tip: add a notification a month before.');
}
// Shelved for now (clunky on Android): set SHOW_CAL to true to bring the calendar links back.
var SHOW_CAL=false;
function calBtn(p){
  if(!SHOW_CAL)return '';
  var R=refixDates(p);if(!R.length||IOS)return calIcsBtn(p);
  return '<p class="grp" style="margin:14px 0 0">Add to your calendar</p>'+R.map(function(r){
    return '<a class="edit calnk" href="'+esc(gcalUrl(p,r))+'" target="_blank" rel="noopener">'+ic('clock')+' Google Calendar: '+fmtD(r.d)+(r.n>1?' ('+short(r.x.loan)+' part)':'')+'</a>';
  }).join('')+'<button class="edit" data-x="refixcal" style="margin-top:8px">Or download a calendar file</button>';
}
function calIcsBtn(p){var n=refixDates(p).length;return n?'<button class="edit" data-x="refixcal" style="margin-top:12px">'+ic('clock')+' Add re-fix date'+(n>1?'s':'')+' to calendar</button>':''}
function resetCur(){closeItem();sec='ov';catDraft=null;costOpen=null;tlEdit=false;tlAdd=false;convOpen=false;tenEdit=false;rentOpen=false;moneyAll=false;hhArm=null;picArm=null;valEdit=false;rentChg=false}
function setv(m){for(var k in m){var e=$(k);if(e&&m[k])e.value=e.classList.contains('money')?fmtMoney(m[k]):m[k]}}
function fillCur(p){
  if(itemEdit!==null&&itemEdit!=='new'){var x=p.items[itemEdit];setv({i_desc:x.desc,i_who:x.who,i_date:x.date,i_quote:x.quote,i_amt:x.amt})}
  // A new income entry starts at the weekly rent, so logging rent is usually just checking the date.
  if(moneyEdit!==null){var y=moneyEdit==='new'?{date:iso(new Date()),amt:moneyKind==='in'?p.rent:0}:p.money[moneyEdit];setv({m_date:y.date,m_amt:y.n?y.wk:y.amt,m_note:y.note,m_wks:y.n});if(y.n&&$('m_rep'))$('m_rep').value='wks';mRep()}
  if(tenEdit){var t=p.ten||{};setv({t_who:t.who,t_ls:t.ls||(p.ten?'':p.date),t_le:t.le,t_ri:t.ri,t_bond:t.bond})}
  if(tlEdit){
    // Older projects had one holding figure: what's left after the mortgage goes under Other until it's split up.
    var leg=!hasBills(p)&&p.hold?Math.max(0,Math.round(p.hold-loanPay(p))):0;
    setv({t_start:p.start||p.date,t_target:p.target,t_rates:p.rates,t_ins:p.ins,t_power:p.power,t_oth:leg||p.oth});tlHoldCalc(p);
  }
  if(convOpen)setv({v_price:p.price,v_date:iso(new Date()),v_legal:(p.legal||0)+(p.extra||0),v_budget:p.reno});
  if(p.type==='potential'){setv({o_tgt:p.tgt});offerCalc(p)}
  if(catDraft)cbTot(p);
  fillThumbs();
}
// Re-render the current pane without losing what's been typed in one card.
function keepIn(id){var v={};document.querySelectorAll('#'+id+' input[id],#'+id+' select[id]').forEach(function(e){v[e.id]=e.type==='checkbox'?e.checked:e.value});current();for(var k in v){var e=$(k);if(e){if(e.type==='checkbox')e.checked=v[k];else e.value=v[k]}}mRep()}
// Property types: label and icon.
var TYPE={project:['Reno project','tool'],rental:['Rental','key'],potential:['Potential buy','search']};
// A small drawn house for a property without a photo: scaffolding beside a reno project, a dashed outline for a potential
// buy (not owned yet). Coloured by .hs in layout.css.
function house(t){
  return '<svg class="hs" viewBox="0 0 48 44" aria-hidden="true">'+(t==='potential'?'<path class="o" d="M12 36V20l12-9 12 9v16z"/>':'<path class="f" d="M8 21 24 9l16 12z"/><path class="w" d="M12 22h24v14H12z"/><path class="d" d="M21 27h6v9h-6z"/>')+
    (t==='project'?'<path class="s" d="M41 36V16M45 36V16M39 22h8M39 29h8"/>':'')+'</svg>'}
function thumb(p){return '<span class="ph">'+(p.photo?'<img data-rc="'+esc(p.photo.id)+'" alt="">':house(p.type))+'</span>'}
function signed(n,suf){return '<span class="'+(n<0?'neg':'pos')+'">'+(n<0?'−':'+')+$$(Math.abs(n))+(suf||'')+'</span>'}
// The number that matters most for each property in the list: [figure, what it is].
function keyFig(p){
  if(p.type==='rental'){var c=cashFlow(p);return [(c<0?'−':'+')+$$(Math.abs(c)),'a month']}
  if(p.type==='project')return p.value?[$$(p.value-(p.loan||0)),'equity']:['–','no value yet'];
  var d=deal(p);return p.intent==='rental'?[(d.cost?(d.ann/d.cost*100).toFixed(1):'0')+'%','yield on cost']:[$$(d.prof),'est. profit'];
}
// Estimated value: changed most often (to keep equity and LVR current), so it has its own Update button and form.
// Each update is dated (p.valueAt) and kept in p.vals [{d,v}], one per day, for the value chart.
var valEdit=false;
function valForm(p){
  return '<div class="card w2" id="valf">'+cardH('Update estimated value')+
    '<p class="sub" style="margin-top:4px">From a recent appraisal, valuation or online estimate. Equity and LVR update when you save.</p>'+
    '<label>Estimated value now (NZD)</label><input id="v_val" required value="'+(p.value?fmtMoney(p.value):'')+'"'+MONEY+
    '<p class="sub" id="v_prev" style="margin-top:6px"></p><p class="sub neg formerr" style="margin-top:8px" role="alert"></p>'+
    '<div class="btns fbar"><button class="go" data-x="valsave">Save value</button><button class="go ghost" data-x="valcancel">Cancel</button></div></div>';
}
// Live preview of equity and LVR at the value being typed.
function valPrev(p){var v=num('v_val'),l=p.loan||0,e=$('v_prev');if(e)e.textContent=v?'Equity '+$$(v-l)+(l?' · LVR '+Math.round(l/v*100)+'%':''):''}
// Dates the property's current value and adds it to the history (replacing any earlier entry from today).
function noteVal(p){var t=iso(new Date());p.valueAt=t;p.vals=(p.vals||[]).filter(function(x){return x.d!==t}).concat([{d:t,v:p.value}])}
function saveVal(p){
  if(missing($('valf')))return;
  p.value=num('v_val');noteVal(p);
  valEdit=false;isSample=false;render();
}
// Current loan is the figure entered; with a P&I part and time since it was entered, an estimate of what's owed now
// (paid down month by month, as on the value chart) shows under it. Equity and LVR stay on the entered figure.
function loanEst(p){var h=p.loans,l=p.loan||0;if(!l||!hasPI(p))return '';var n=Math.round(loanAt(p,iso(new Date()))/100)*100;return l-n>=100?'<span class="sub">Est. '+$$(n)+' now,<br>after repayments'+(h&&h.length?' since '+fmtD(h[h.length-1].d):'')+'</span>':''}
// What needs doing on this property, in words, each with the place to deal with it (data-go, handled in main.js).
function propTodo(p){
  var A=alerts(p).sort(function(a,b){return (a.d||'9')<(b.d||'9')?-1:(a.d||'9')>(b.d||'9')?1:0});
  return '<section class="card" id="ptodo">'+cardH('To do')+(A.length?'<div class="hrows">'+A.map(function(a){
    return '<button class="hr" data-x="do" data-sec="'+a.sec+'" data-go="'+(a.go||'')+'" data-k="'+(a.n===undefined?'':a.n)+'"><span>'+esc(a.t)+(a.s?'<small>'+esc(a.s)+'</small>':'')+'</span><b class="act">'+a.act+'</b></button>'}).join('')+'</div>'
    :'<p class="sub">Nothing needs doing on this property right now.</p>')+'</section>';
}
// Reno budget: spent (solid) and quoted but not invoiced (pale). On the Overview, and beside the Costs section.
function budgetCard(p,full){
  var it=p.items||[],s=p.spent||0,c=Math.max(s,it.length?sum(it,cmt):s),b=p.budget||0,ov=b&&c>b,un=sum(it,function(x){return x.paid?0:x.amt}),q=sum(it,function(x){return x.quote&&x.amt>x.quote?x.amt-x.quote:0});
  return '<section class="card'+(full?' side':'')+'">'+cardH('Reno budget',full?'':'<button class="lk" data-x="sec" data-sec="costs">See costs</button>')+
    (b?'<div class="bhd"><span>'+$$(s)+' of '+$$(b)+'</span><b class="'+(ov?'late':'')+'">'+Math.round(s/b*100)+'%</b></div><i class="bb'+(ov?' ov':'')+'"><u style="width:'+Math.min(100,c/b*100)+'%"></u><s style="width:'+Math.min(100,s/b*100)+'%"></s></i>':'')+
    figs([full||!b?['Spent (invoiced)',$$(s)]:null,c>s?['Quoted, not invoiced yet',$$(c-s)]:null,b?[ov?'Over budget':'Left',$$(Math.abs(b-c)),ov?'t neg':'t']:['Budget','Not set'],un?['Unpaid invoices',$$(un),'neg']:null,full&&q?['Over quotes',$$(q),'neg']:null])+'</section>';
}
// A rental's month: rent less expenses, the management fee, and the mortgage.
function monthCard(p){
  var fee=mgmtFee(p),ln=loanPay(p),c=cashFlow(p),m=function(v){return v?'−'+$$(v):$$(0)};
  return '<section class="card">'+cardH('Each month')+figs([['Rent, at '+$$(p.rent||0)+' a week',$$((p.rent||0)*52/12)],['Expenses',m((p.exp||0)/12)],fee?['Management fee, '+p.mgmt+'%',m(fee/12)]:null,
    ['Mortgage, est.',m(ln)],['Cash flow',(c<0?'−':'')+$$(Math.abs(c)),c<0?'t neg':'t pos'],['Net income a year, before the mortgage',$$((p.rent||0)*52-(p.exp||0)-fee)]])+'</section>';
}
// What it cost and how it's doing. An existing rental has no purchase price, so it's just the yields.
function costSum(p){
  var pr=p.type==='project',g=p.value-basis(p),net=(p.rent||0)*52-(p.exp||0)-mgmtFee(p),y=function(n){return p.value?(n/p.value*100).toFixed(1)+'%':'–'},R=[];
  if(pr||p.price||!p.held)R.push(['Purchase price',p.price?$$(p.price):'Not entered'],p.legal?[pr?'Legal and other costs':'Legal fees',$$(p.legal+(pr?p.extra||0:0))]:null,!pr&&p.extra?['Healthy Homes and quick reno',$$(p.extra)]:null,
    p.spent?[pr?'Reno so far':'Reno, when it was a project',$$(p.spent)]:null,['Total cost in',p.price?$$(basis(p)):'–','t']);
  if(pr)R.push(['Equity gain after reno',p.value?(g<0?'−':'+')+$$(Math.abs(g)):'–',!p.value?'':g<0?'neg':'pos']);
  else R.push(['Gross yield',y((p.rent||0)*52)],['Net yield',y(net)]);
  if(p.date)R.push(['Owned for',dOwn(p)]);
  return '<section class="card">'+cardH(R.length>3?'What it’s cost':'Return')+figs(R)+'<button class="edit taxb" data-x="ptax">'+ic('file')+'Tax year summary</button></section>';
}
function loanSum(p){
  var L=parts(p),le=loanEst(p);
  if(!L.length)return '<section class="card">'+cardH('Loan')+'<p class="sub">Mortgage-free or not added.</p><button class="edit" id="editloan" style="margin-top:12px">+ Add a loan</button></section>';
  return '<section class="card">'+cardH('Loan','<button class="lk" data-x="sec" data-sec="loan">See loan</button>')+figs([['Balance',$$(p.loan)+le]].concat(L.length>1?L.map(function(x){
    var r=refixOf(x),l=r&&dd(iso(new Date()),r)<0;return [short(x.loan)+' at '+x.rate+'%',x.fixTerm==='float'?'Floating':r?(l?'ended ':'to ')+fmtD(r):'No re-fix date',l?'neg':'']}):loanRows(L[0]),[['Repayments a month, est.',$$(loanPay(p)),'t']]))+'</section>';
}
// The dark header: where Back goes, the address, and the figures that matter (a plain row on a computer). With a cover
// photo, it runs across the top on a phone and sits beside the address on a computer.
function propHead(p){
  var w=wide(),pt=p.type==='potential',v=p.value||0,l=p.loan||0,F,d,back=ovs.indexOf('p3')>=0?'Cash flow':{home:'Home',toolbody:'Tools',setbody:'Settings'}[tab]||'Properties';
  if(pt){d=deal(p);F=p.intent==='rental'?[['Gross yield on total cost',(d.cost?(d.ann/d.cost*100).toFixed(1):'0')+'%'],['Asking price',$$(p.price)],['Value after reno',$$(v)],['Rent a week',$$(p.rent||0)]]
    :[['Est. profit, before tax',$$(d.prof)],['Asking price',$$(p.price)],['Sells for',$$(v)],['Return on costs',pct(d.roc)]]}
  else{
    F=[['Equity',v?$$(v-l):'–'],['Value',v?$$(v):'Not entered'],['Loan',l?$$(l):'None']];
    var lv=['LVR',v&&l?Math.round(l/v*100)+'%':'–'],r=['Rent a week',$$(p.rent||0)];
    if(p.type==='rental'){if(w)F.push(lv);F.push(r)}else F.push(lv);
  }
  var cell=function(f){return '<div><span>'+f[0]+'</span><b>'+f[1]+'</b></div>'},big=w?'':v||pt?'<p class="lab">'+F[0][0]+'</p><div class="big">'+F[0][1]+'</div>':'<div class="big sm">Add an estimated value</div><p>Use Update value below to see your equity and LVR.</p>';
  var ph='<label class="phb">'+ic('camera')+(p.photo?'Change photo':'Add photo')+'<input type="file" class="phin" accept="image/*" hidden></label>',ed='<button class="edb" id="edit">'+(w?'Edit details':'Edit')+'</button>';
  var kind=pt?(p.intent==='rental'?'Buy to rent':'Reno to sell'):TYPE[p.type][0]+(p.done?', reno finished':'');
  return '<div class="hhead pp'+(p.photo?' hasph':'')+'">'+(p.photo&&!w?'<img class="pban" data-rc="'+esc(p.photo.id)+'" alt="">':'')+
    '<div class="pnav"><button class="bk" data-back>'+ic('back')+back+'</button>'+(w?'':ph)+'</div>'+
    '<div class="pid">'+(w?(p.photo?'<button class="ph" data-x="rcopen" data-id="'+esc(p.photo.id)+'" aria-label="Open the photo"><img data-rc="'+esc(p.photo.id)+'" alt=""></button>':thumb(p)):'')+
      '<div class="pnm"><h1>'+esc(p.addr)+'</h1><p>'+[kind,esc(p.sub)].filter(Boolean).join(', ')+'</p>'+byLine(p)+'</div>'+(w?'':ed)+'</div>'+big+
    '<div class="figs">'+(w?F:F.slice(1)).map(cell).join('')+(w?'<div class="pact">'+ph+ed+'</div>':'')+'</div></div>';
}
// A property's page: the header, its section buttons, then the open section.
function current(){
  var p=props[cur];
  if(!p){$('p1').innerHTML='<div class="pagebar"><button class="pback" data-back aria-label="Back">'+ic('back')+'</button></div><div class="card"><p class="sub">No property selected.</p></div>';return}
  var h=propHead(p);
  if(p.type==='potential'){$('p1').innerHTML=h+'<div class="psec">'+potView(p)+'</div>';fillCur(p);if(nearOpen)drawNear();return}
  var pr=p.type==='project',S=pr?SECS:SECS_R;
  if(!S.some(function(s){return s[0]===sec}))sec='ov';
  // Owned properties are split into sections so the page stays short on a phone. A count marks a section with things to deal with.
  var flag={};alerts(p).forEach(function(a){flag[a.sec]=(flag[a.sec]||0)+1});
  h+='<div class="secnav">'+S.map(function(s){return '<button data-x="sec" data-sec="'+s[0]+'" class="'+(sec===s[0]?'on':'')+'">'+s[1]+(flag[s[0]]?'<em aria-label="'+flag[s[0]]+' to do">'+flag[s[0]]+'</em>':'')+'</button>'}).join('')+'</div>';
  var body={costs:costCard,tl:function(p){return timeCard(p)+picCard(p)},money:moneyCard,ten:tenCard,loan:loanCard}[sec];
  if(body){$('p1').innerHTML=h+'<div class="psec">'+body(p)+'</div>';fillCur(p);return}
  // Overview. On a computer: the planner across the top, the value chart with To do beside it, then three cards.
  var td=propTodo(p),pl=propPlan(p),vc=valEdit?valForm(p):histCard(p),three=(pr?budgetCard(p):monthCard(p)),c=costSum(p),l=loanSum(p);
  $('p1').innerHTML=h+'<div class="dash">'+(pr?'':setupCard(p))+(pr&&p.done?'<div class="card w3">'+toRentBlock(p)+'</div>':'')+
    (wide()?pl+vc+td+c+three+l:(valEdit?vc:'')+td+pl+three+(valEdit?'':vc)+c+l)+(p.plan?planCard(p):'')+'</div>';
  fillCur(p);
}
var SECS=[['ov','Overview'],['costs','Costs'],['tl','Timeline'],['loan','Mortgage']],SECS_R=[['ov','Overview'],['money','Money'],['ten','Tenancy'],['loan','Mortgage']],sec='ov';
// Cover photo: one image per property, stored with the receipt files and included in backups.
function addPhoto(p,f){
  shrink(f).then(function(b){var r={id:uid(),name:f.name,type:b.type||f.type,added:iso(new Date())};return rcPut(Object.assign({blob:b},r)).then(function(){return r})})
    .then(function(r){p=live(p);if(p.photo)rcDel([p.photo.id]);p.photo=r;isSample=false;render()}).catch(function(){});
}

// Portfolio totals for owned properties. Cash flow: rentals are rent less expenses and repayments; projects are their holding cost.
function loanPay(p){return sum(parts(p),partPay)}
// A rental's property management fee a year: a % of the rent (p.mgmt), on top of its annual expenses.
function mgmtFee(p){return p.type==='rental'?(p.mgmt||0)/100*(p.rent||0)*52:0}
function cashFlow(p){return p.type==='rental'?((p.rent||0)*52-(p.exp||0)-mgmtFee(p))/12-loanPay(p):-(p.hold||loanPay(p))}

// Things that need attention, each pointing at the project section that deals with it.
// k says when: 'late' (overdue), 'next' (coming up) or 'any' (no date), with d its date and r the short text shown at the
// right on Home's To do card (days overdue, the date, or an amount). For the property's own page, s is the detail, act what
// to do about it, and go (with n) the form or place it opens (see 'do' in main.js).
function alerts(p){
  var a=[],today=iso(new Date());
  if(p.type==='potential')return a;
  function due(t,d,sec,s,act,go){var n=dd(today,d);a.push({t:t,sec:sec,k:n<0?'late':'next',d:d,r:n<0?-n+' day'+(n===-1?'':'s'):n?dm(d):'Today',s:s,act:act,go:go})}
  function any(t,sec,s,act,go,n){a.push({t:t,sec:sec,k:'any',s:s,act:act,go:go,n:n})}
  function names(l){return l.length>3?l.slice(0,2).join(', ')+', and '+(l.length-2)+' more':l.join(', ')}
  var L=parts(p);L.forEach(function(x){if(x.fixTerm==='float')return;var rf=refixOf(x);if(!rf)return;var d=dd(today,rf);
    if(d<=90)due((d<0?'Re-fix date passed':'Re-fix in '+d+' day'+(d===1?'':'s'))+(L.length>1?' ('+short(x.loan)+' part)':''),rf,'loan',$$(x.loan)+' at '+x.rate+'%, '+(d<0?'fixed to ':'until ')+fmtD(rf),d<0?'Enter new rate':'See loan',d<0?'loan':'')});
  if(p.type==='project'){
    var it=p.items||[],cm=it.length?sum(it,cmt):(p.spent||0),un=sum(it,function(x){return x.paid?0:x.amt});
    if(p.budget&&cm>p.budget)any('Over budget by '+$$(cm-p.budget),'costs',$$(cm)+(cm>(p.spent||0)?' committed, of ':' spent, of ')+$$(p.budget),'See costs');
    if(un){var ui=[];it.forEach(function(x,i){if(!x.paid&&x.amt)ui.push(i)});var u0=it[ui[0]];any($$(un)+' unpaid','costs',ui.length>1?ui.length+' invoices':[u0.who,u0.desc].filter(Boolean).join(', '),ui.length>1?'See invoices':'Open invoice',ui.length>1?'':'item',ui[0])}
    if(!p.done){
      var od=(p.tasks||[]).filter(function(x){return !x.ok&&x.d&&x.d<today}).sort(function(a,b){return a.d<b.d?-1:1});
      if(od.length)due(od.length+' overdue milestone'+(od.length>1?'s':''),od[0].d,'tl',names(od.map(function(x){return x.t})),'Update');
      if(p.target&&p.target<today)due('Past target finish',p.target,'tl','Was due '+fmtD(p.target),'New date','dates');
    }
  }
  if(p.type==='rental'){
    var t=p.ten||{},left=t.le?dd(today,t.le):null,hl=hhLeft(p);
    if(left!==null&&left<=60)due(left<0?'Fixed term ended':'Lease ends in '+left+' day'+(left===1?'':'s'),t.le,'ten',(left<0?'Ended ':'Ends ')+fmtD(t.le),'Update','ten');
    if(t.bond&&!t.lodged)any('Bond not lodged','ten',$$(t.bond),'Update','ten');
    if(hl)any('Healthy Homes: '+hl+' to do','ten',hl===HH.length?'None of the standards ticked yet':names(HH.filter(function(s){return !(p.hh||{})[s[0]]}).map(function(s){return s[1]})),'Open checklist','hh');
    var hr=hhDue(p),hd2=hr?dd(today,hr):null;if(hd2!==null&&hd2<=60)due(hd2<0?'Healthy Homes report: review overdue':'Healthy Homes report: review in '+hd2+' day'+(hd2===1?'':'s'),hr,'ten','Report dated '+fmtD(p.hhDate),'See report','hh');
  }
  return a;
}
// Properties tab: a dark header with search and filter tabs, then a card per type listing its properties, each with its
// key number and what needs doing in words. Deleting lives in a property's Edit details panel.
// The search box matches the address and suburb; typing redraws only the list so the box keeps focus.
var propFilter='all',propQ='',FILTERS=[['all','All'],['project','Renos'],['rental','Rentals'],['potential','Potential buys']];
function list(){
  var own=props.filter(function(p){return p.type!=='potential'}),wv=own.filter(function(p){return p.value}),v=sum(wv,function(p){return p.value}),w=wide(),f=function(a,b){return '<div><span>'+a+'</span><b>'+b+'</b></div>'};
  var n=function(t){return props.filter(function(p){return t==='all'||p.type===t}).length};
  $('p0').innerHTML='<div class="hhead pl"><h1>Properties</h1>'+(w&&own.length?'<div class="figs">'+f('Owned',own.length)+(wv.length?f('Value',$$(v))+f('Equity',$$(v-sum(wv,function(p){return p.loan||0}))):'')+'</div>':'')+
    (props.length?'<div class="ptabs">'+tabRow('f',FILTERS.filter(function(t){return t[0]==='all'||t[0]===propFilter||n(t[0])}).map(function(t){return [t[0],t[1]+' '+n(t[0])]}),propFilter)+
      '<label class="psearch">'+ic('search')+'<input type="search" id="pq" placeholder="Search address or suburb" aria-label="Search properties" autocomplete="off" value="'+esc(propQ)+'"></label></div>':'')+'</div><div id="plist"></div>';
  plist();
}
// What needs doing, as a count and the first two in words. Red only when something's overdue or over budget.
function todoRed(A){return A.some(function(a){return a.k==='late'||/^Over budget/.test(a.t)})}
function todoWords(p){
  var A=alerts(p);if(!A.length)return '';
  A.sort(function(a,b){var o={late:0,any:1,next:2};return o[a.k]-o[b.k]});
  var w=A.map(function(a){return a.t.indexOf('Healthy Homes:')===0?'Healthy Homes':/^Healthy/.test(a.t)?a.t:a.t.charAt(0).toLowerCase()+a.t.slice(1)}),n=w.length;
  return '<span class="ptd"><b class="'+(todoRed(A)?'late':'')+'">'+n+' to do</b>: '+esc(n>2?w.slice(0,2).join(', ')+', and '+(n-2)+' more':w.join(' and '))+'</span>';
}
// Properties as a table on wide screens: one row per property, sortable by any column (blanks always last), with
// totals for the owned properties shown. Potential buys have no loan, equity or cash flow yet, so those show "–".
var propSort={k:'addr',d:1};
function nextRefix(p){var t=iso(new Date());return parts(p).map(refixOf).filter(function(r){return r&&r>=t}).sort()[0]||null}
var PCOLS={
  addr:{h:'Address',v:function(p){return p.addr.toLowerCase()}},
  value:{h:'Value',n:1,v:function(p){return p.value||null}},
  loan:{h:'Loan',n:1,v:function(p){return p.type==='potential'?null:p.loan||null}},
  equity:{h:'Equity',n:1,v:function(p){return p.type==='potential'||!p.value?null:p.value-(p.loan||0)}},
  lvr:{h:'LVR',n:1,v:function(p){return p.type!=='potential'&&p.value&&p.loan?p.loan/p.value:null}},
  cf:{h:'Cash flow a month',n:1,v:function(p){return p.type==='potential'?null:cashFlow(p)}},
  refix:{h:'Next re-fix',r:1,v:function(p){return p.type==='potential'?null:nextRefix(p)}},
  todo:{h:'To do',n:1,v:function(p){return p.type==='potential'?null:alerts(p).length}}};
function pcell(k,p){
  var v=PCOLS[k].v(p);
  if(k==='addr')return '<td><span class="pt-a">'+thumb(p)+'<span>'+esc(p.addr)+'<span class="sub">'+esc(p.sub)+(p.type==='rental'&&p.rent?', '+$$(p.rent)+' a week':'')+'</span></span></span></td>';
  if(v===null)return '<td class="n mute">–</td>';
  if(k==='lvr')return '<td class="n">'+Math.round(v*100)+'%</td>';
  if(k==='refix'){var d=dd(iso(new Date()),v);return '<td class="n '+(d<=90?'neg':'')+'">'+fmtD(v)+'</td>'}
  if(k==='todo')return '<td class="n '+(todoRed(alerts(p))?'late':'')+'">'+(v||'–')+'</td>';
  if(k==='cf'&&!v)return '<td class="n mute">Not entered</td>';
  if(k==='cf')return '<td class="n">'+(v<0?'−':'')+$$(Math.abs(v))+'</td>';
  if(k==='equity')return '<td class="n '+(v<0?'neg':'')+'">'+$$(v)+'</td>';
  return '<td class="n">'+$$(v)+'</td>';
}
// ids: property indexes to show; cols: column keys; sort: whether the headings sort; group: rows under a heading per
// type when showing All (sorted within each group).
function ptable(ids,cols,sort,group){
  if(sort){var c=PCOLS[propSort.k];ids=ids.slice().sort(function(a,b){var x=c.v(props[a]),y=c.v(props[b]);
    if(x===y)return 0;if(x===null)return 1;if(y===null)return -1;return (x<y?-1:1)*propSort.d})}
  var own=ids.filter(function(i){return props[i].type!=='potential'}),tot={value:1,loan:1,equity:1,cf:1,todo:1};
  var row=function(i){return '<tr class="prow" data-i="'+i+'" tabindex="0">'+cols.map(function(k){return pcell(k,props[i])}).join('')+'</tr>'};
  var g=group&&tgroups(ids);
  return '<div class="ptwrap"><table class="ptable"><thead><tr>'+cols.map(function(k){var c=PCOLS[k],on=sort&&propSort.k===k;
      return '<th class="'+(c.n||c.r?'n':'')+(on?' on':'')+'"'+(sort?' data-sort="'+k+'"':'')+'>'+c.h+(on?(propSort.d>0?' ▲':' ▼'):'')+'</th>'}).join('')+'</tr></thead><tbody>'+
    (g?g.map(function(x){return '<tr class="pgrow"><td colspan="'+cols.length+'">'+tgHead(x[0])+'</td></tr>'+x[1].map(row).join('')}):ids.map(row)).join('')+'</tbody>'+
    (own.length>1?'<tfoot><tr>'+cols.map(function(k,j){
      if(!j)return '<td>Total, '+own.length+' owned</td>';
      if(k==='lvr'){var vs=own.filter(function(i){return props[i].value}),tv=sum(vs,function(i){return props[i].value});return '<td class="n">'+(tv?Math.round(sum(vs,function(i){return props[i].loan||0})/tv*100)+'%':'–')+'</td>'}
      if(!tot[k])return '<td></td>';
      var s=sum(own,function(i){return PCOLS[k].v(props[i])});
      return '<td class="n">'+(k==='todo'?s||'–':(s<0?'−':'')+$$(Math.abs(s)))+'</td>'}).join('')+'</tr></tfoot>':'')+'</table></div>';
}
// Under "All", properties are grouped by type (reno projects, rentals, potential buys), each with a heading, as long
// as there's more than one type showing. Returns [[type, ids], …], or null for one plain list.
function tgroups(ids){
  if(propFilter!=='all')return null;
  var g=['project','rental','potential'].map(function(t){return [t,ids.filter(function(i){return props[i].type===t})]}).filter(function(x){return x[1].length});
  return g.length>1?g:null;
}
function tgHead(t){return FILTERS.filter(function(f){return f[0]===t})[0][1]}
function plist(){
  var q=propQ.trim().toLowerCase(),shown=props.map(function(p,i){return i}).filter(function(i){var p=props[i];
    return (propFilter==='all'||p.type===propFilter)&&(!q||(p.addr+' '+p.sub).toLowerCase().indexOf(q)>=0)});
  if(wide()&&shown.length){$('plist').innerHTML='<section class="card hprops">'+ptable(shown,['addr','value','loan','equity','lvr','cf','refix','todo'],true,true)+'</section>';fillThumbs();return}
  var row=function(i){
    var p=props[i],k=keyFig(p);
    return '<button class="prop" data-i="'+i+'">'+thumb(p)+'<span class="info"><span class="pl1"><span>'+esc(p.addr)+'</span><b>'+k[0]+'</b></span><span class="pl1 sub"><span>'+esc(p.sub)+(p.type==='rental'&&p.rent?', '+$$(p.rent)+' a week':'')+'</span><span>'+k[1]+'</span></span>'+todoWords(p)+'</span></button>';
  };
  var g=tgroups(shown);
  $('plist').innerHTML=(g?g.map(function(x){return '<section class="card">'+cardH(tgHead(x[0]))+x[1].map(row).join('')+'</section>'}).join(''):shown.length?'<section class="card">'+shown.map(row).join('')+'</section>':'')||(q?'<div class="card"><p class="sub">No properties match “'+esc(propQ.trim())+'”.</p></div>'
    :'<div class="card"><p class="sub">'+(props.length?'Nothing here yet.':'No properties yet.')+'</p><button class="go" data-x="hadd">Add a property</button></div>');
  fillThumbs();
}
