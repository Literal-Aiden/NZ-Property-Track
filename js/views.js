// Current property view, alerts and the property list.
function loanCard(p){
  var L=parts(p);
  if(!L.length)return '<div class="card row" style="cursor:default"><span class="sub">Mortgage-free or not added</span><button class="edit" id="editloan">+ Add a loan</button></div>';
  var top='<div class="card"><div class="row" style="cursor:default">'+hd('percent','Mortgage')+'<button class="edit" id="editloan">Edit mortgage</button></div>';
  if(L.length>1){
    // Split loan: the total, the next re-fix, then each part with its own repayment and re-fix date.
    var next=L.map(function(x){return x.fixTerm==='float'?null:refixOf(x)}).filter(Boolean).sort()[0],nd=next?dd(iso(new Date()),next):null;
    return top+'<p class="sub">'+$$(p.loan)+' owing in '+L.length+' parts · average '+p.rate+'%</p>'+
     '<div class="grid">'+stat('Repayment / month now',$$(loanPay(p)))+stat(nd===null?'No re-fix date':nd<0?'Re-fix date passed':'Next re-fix in '+nd+' days',next?fmtD(next):'–',nd!==null&&nd<=90?'neg':'')+'</div>'+
     '<div class="lparts">'+L.map(function(x,i){var r=refixOf(x),fl=x.fixTerm==='float',d=r?dd(iso(new Date()),r):null;
       return '<div><span><b>Part '+(i+1)+': '+$$(x.loan)+' at '+x.rate+'%</b><span class="sub">'+(x.ltype==='io'?'Interest-only':'P&amp;I')+' · '+$$(partPay(x))+' a month</span></span>'+
         '<span class="cr'+(d!==null&&d<=90?' neg':'')+'">'+(fl?'Floating':r?(d<0?'Re-fix passed':'Re-fix')+'<br>'+fmtD(r):'No re-fix date')+'</span></div>'}).join('')+'</div>'+
     '<p class="sub" style="margin-top:10px">Repayments are estimates, based on each part’s loan type and remaining term.</p>'+calBtn(p)+'</div>';
  }
  var x=L[0],io=x.loan*x.rate/1200,pi=pmt(x.loan,x.rate,x.term||30),isIO=x.ltype==='io';
  var now=isIO?io:pi,alt=isIO?pi:io;
  var rf=refixOf(x),fl=x.fixTerm==='float';
  var d=rf?dd(iso(new Date()),rf):null;
  var when=fl?'Floating rate':d===null?'No re-fix date':(d<0?'Re-fix date passed':'Re-fix in '+d+' days');
  var dt=fl?'Can change anytime':rf?fmtD(rf):'–';
  return top+'<p class="sub">'+$$(x.loan)+' owing at '+x.rate+'% · '+(isIO?'Interest-only':'Principal &amp; interest')+'</p>'+
   '<div class="grid">'+stat('Repayment / month now',$$(now))+stat(isIO?'If P&amp;I instead':'If interest-only',$$(alt))+stat(when,dt,d!==null&&d>=0&&d<=90?'neg':'')+stat(isIO?'Extra cash needed for P&amp;I':'Cash freed by interest-only',$$(Math.abs(pi-io)))+'</div>'+
   '<p class="sub" style="margin-top:10px">Interest-only frees up cash each month, but the loan isn’t paid down. The difference is mostly principal, not interest saved. Based on '+yrsMo(x.term||30)+' left on the loan. Split the loan in Edit mortgage if parts are fixed for different terms.</p>'+calBtn(p)+'</div>';
}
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
// Property types: label, icon, and the class for their colour (cover, thumbnail and tag).
var TYPE={project:['Renovation project','tool','c-proj'],rental:['Rental','key','c-rent'],potential:['Potential buy','search','c-pot']};
// A small drawn house for a property without a photo, one scene per type: scaffolding round a reno project, a rental
// with its door and lit windows, and a potential buy as a dashed outline with a sign out front. Coloured from the
// type colour (--ty) by the .scn classes in layout.css, so it follows light and dark.
var SCENES={
  project:'<path class="w" d="M20 36L36 22l16 14v20H20z"/><path class="t" d="M31 44h10v12H31z"/><path class="l" d="M12 58V26M60 58V26M12 33h48M12 45h48M12 33l12 12M48 33l12 12"/>',
  rental:'<circle cx="14" cy="15" r="6" fill="#f2c14e"/><path class="w" d="M16 37L36 21l20 16v19H16z"/><path class="d" d="M31 43h10v13H31z"/><path class="t" d="M21 41h7v7h-7zM44 41h7v7h-7z"/>',
  potential:'<path class="w dash" d="M12 39L30 25l18 14v17H12z"/><path class="l" d="M59 58V34"/><rect class="d" x="48" y="30" width="22" height="13" rx="2"/><path class="k" d="M53 35h12M53 39h8"/>'};
function scene(t){return '<svg class="scn" viewBox="0 0 72 72" aria-hidden="true"><path class="g" d="M0 56h72v16H0z"/>'+SCENES[t]+'</svg>'}
// badge: a small type icon in the corner when there's a photo (the drawing already shows the type), for the Properties list.
function thumb(p,badge){var t=TYPE[p.type];return '<span class="ph ty-'+p.type+'">'+(p.photo?'<img data-rc="'+esc(p.photo.id)+'" alt="">'+(badge?'<i class="tybadge ty-'+p.type+'">'+ic(t[1])+'</i>':''):scene(p.type))+'</span>'}
function signed(n,suf){return '<span class="'+(n<0?'neg':'pos')+'">'+(n<0?'−':'+')+$$(Math.abs(n))+(suf||'')+'</span>'}
// The one number that matters most for each property, used for its page and its card in the list.
function headline(p){
  if(p.type==='project'){var g=p.value-basis(p),used=p.budget?Math.round(p.spent/p.budget*100):0;
    return {lab:'Equity gain after reno',big:signed(g),short:'equity gain',tag:'Reno · '+used+'% of budget',bar:used,
      sub:$$(p.spent)+' of '+$$(p.budget)+' budget spent'+(p.items&&p.items.length?' · '+$$(sum(p.items,cmt))+' committed':'')}}
  if(p.type==='rental'){var cf=cashFlow(p);
    return {lab:'Cash flow after mortgage',big:signed(cf,' a month'),short:'a month',num:signed(cf),tag:'Rental · '+$$(p.rent)+'/wk',
      sub:$$(p.rent)+' a week rent'+(p.value?' · '+(p.rent*52/p.value*100).toFixed(1)+'% gross yield':'')}}
  var d=deal(p);
  if(p.intent==='rental')return {lab:'Gross yield on total cost',big:(d.cost?(d.ann/d.cost*100).toFixed(1):'0')+'%',short:'yield on cost',tag:'Buy to rent',sub:'Total cost in '+$$(d.cost)+' · '+$$(p.rent||0)+' a week rent'};
  return {lab:'Estimated profit, before tax',big:signed(d.prof),short:'est. profit',tag:'Reno to sell',sub:'Return on costs '+pct(d.roc)+' · asking '+$$(p.price)};
}
// What's owed and the equity in it, from the current loan balance.
// Estimated value: changed most often (to keep equity and LVR current), so it has its own Update button and form.
// Each update is dated (p.valueAt) and kept in p.vals [{d,v}], one per day, for a value history later.
var valEdit=false;
function valRow(p){
  return ['Est. value now',(p.value?$$(p.value):'Not entered')+(p.valueAt?'<span class="sub">Updated '+fmtD(p.valueAt)+'</span>':'')+'<button class="edit" data-x="valedit">Update value</button>','noloan'];
}
function valForm(p){
  return '<div class="card" id="valf">'+hd('trend','Update estimated value')+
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
function debtRows(p){var l=p.loan||0,e=(p.value||0)-l;var le=loanEst(p);return [l?['Current loan',$$(l)+le,le?'noloan':'']:['Current loan','Mortgage-free or not added<button class="edit" id="editloan">+ Add a loan</button>','noloan'],p.value?['Equity',$$(e),e<0?'neg':'pos']:['Equity','Add the estimated value'],l&&p.value?['LVR',Math.round(l/p.value*100)+'%']:null]}
function rows(r){return '<div class="card list">'+r.filter(Boolean).map(function(x){return '<div class="r"><span>'+x[0]+'</span><b class="'+(x[2]||'')+'">'+x[1]+'</b></div>'}).join('')+'</div>'}
// A property's page: cover photo, headline number, then its sections.
function current(){
  var p=props[cur];
  if(!p){$('p1').innerHTML='<div class="pagebar"><button class="pback" data-back aria-label="Back">'+ic('back')+'</button></div><div class="card"><p class="sub">No property selected.</p></div>';return}
  var T=TYPE[p.type],hl=headline(p),pt=p.type==='potential';
  // Without a photo, the cover is the type's house drawing on a tint (dark text), rather than a photo under a shade.
  var h='<div class="cover '+(p.photo?T[2]:'drawn ty-'+p.type)+'">'+(p.photo?'<img data-rc="'+esc(p.photo.id)+'" alt="">':'<span class="cvsc">'+scene(p.type)+'</span>')+
    '<button class="cback" data-back aria-label="Back">'+ic('back')+'</button>'+
    '<label class="cphoto">'+ic('camera')+(p.photo?'Change photo':'Add photo')+'<input type="file" class="phin" accept="image/*" hidden></label>'+
    '<div class="ctext"><h1>'+esc(p.addr)+'</h1><p>'+[esc(p.sub),T[0],pt?hl.tag:''].filter(Boolean).join(' · ')+'</p></div></div>'+
    '<div class="card herocard"><div class="row" style="cursor:default"><span class="sub">'+hl.lab+'</span><button class="edit" id="edit">Edit details</button></div>'+
    '<div class="big2">'+hl.big+'</div>'+(hl.bar!==undefined?'<div class="bar"><i class="'+(hl.bar>100?'over':'')+'" style="width:'+Math.min(hl.bar,100)+'%"></i></div>':'')+'<p class="sub">'+hl.sub+'</p>'+byLine(p)+(pt?'':'<button class="edit taxb" data-x="ptax">'+ic('file')+'Tax year summary</button>')+'</div>';
  // The cover, headline and section tabs go in a side column on wide screens (layout.css), the section's content beside it.
  var side=h;h='';
  if(pt){$('p1').innerHTML=pgrid(side,potView(p));fillCur(p);if(nearOpen)drawNear();return}
  var pr=p.type==='project',S=pr?SECS:SECS_R;
  if(!S.some(function(s){return s[0]===sec}))sec='ov';
  // Owned properties are split into sections so the page stays short on a phone. A count marks a section with things to deal with.
  var flag={};alerts(p).forEach(function(a){flag[a.sec]=(flag[a.sec]||0)+1});
  side+='<div class="secnav">'+S.map(function(s){return '<button data-x="sec" data-sec="'+s[0]+'" class="'+(sec===s[0]?'on':'')+'">'+s[1]+(flag[s[0]]?'<em aria-label="'+flag[s[0]]+' to do">'+flag[s[0]]+'</em>':'')+'</button>'}).join('')+'</div>';
  var body={costs:costCard,tl:function(p){return timeCard(p)+picCard(p)},money:moneyCard,ten:tenCard,loan:loanCard}[sec];
  if(body){$('p1').innerHTML=pgrid(side,body(p));fillCur(p);return}
  if(valEdit)h+=valForm(p);
  if(pr){
    var left=p.budget-p.spent;
    h+=rows([['Purchase price',$$(p.price)],valRow(p)].concat(debtRows(p),[['Total cost in',$$(basis(p))],['Budget remaining',$$(left),left<0?'neg':''],['Owned for',dOwn(p)]]));
    if(p.done)h+='<div class="card">'+toRentBlock(p)+'</div>';
  }else{
    var ann=p.rent*52,fee=mgmtFee(p),net=ann-p.exp-fee;
    h+=setupCard(p);
    h+=rows([['Weekly rent',$$(p.rent)],['Annual expenses',$$(p.exp)]].concat(fee?[['Management fee',$$(fee)+' a year<span class="sub">'+p.mgmt+'% of rent</span>','noloan']]:[],[['Net annual income',$$(net),net<0?'neg':'pos'],['Gross / net yield',p.value?(ann/p.value*100).toFixed(1)+'% / '+(net/p.value*100).toFixed(1)+'%':'–'],
      valRow(p)].concat(debtRows(p),p.held&&!p.price?[]:[['Purchase price',p.price?$$(p.price):'Not entered'],['Total cost in',p.price?$$(basis(p)):'–']],[['Owned for',dOwn(p)]])));
    if(p.fromProject&&p.spent)h+='<p class="sub" style="margin:-4px 4px 12px">Includes '+$$(p.spent)+' of reno costs from when this was a project.</p>';
  }
  $('p1').innerHTML=pgrid(side,h+histCard(p)+(p.plan?planCard(p):''));
  fillCur(p);
}
function pgrid(side,main){return '<div class="pgrid"><div class="pside">'+side+'</div><div class="pmain">'+main+'</div></div>'}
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
// right on Home's To do card (days overdue, the date, or an amount).
function alerts(p){
  var a=[],today=iso(new Date());
  if(p.type==='potential')return a;
  function due(t,d,sec){var n=dd(today,d);a.push({t:t,sec:sec,k:n<0?'late':'next',d:d,r:n<0?-n+' day'+(n===-1?'':'s'):n?dm(d):'Today'})}
  function any(t,sec,r){a.push({t:t,sec:sec,k:'any',r:r})}
  var L=parts(p);L.forEach(function(x){if(x.fixTerm==='float')return;var rf=refixOf(x);if(!rf)return;var d=dd(today,rf);
    if(d<=90)due((d<0?'Re-fix date passed':'Re-fix in '+d+' day'+(d===1?'':'s'))+(L.length>1?' ('+short(x.loan)+' part)':''),rf,'loan')});
  if(p.type==='project'){
    var it=p.items||[],cm=it.length?sum(it,cmt):(p.spent||0),un=sum(it,function(x){return x.paid?0:x.amt});
    if(p.budget&&cm>p.budget)any('Over budget by '+$$(cm-p.budget),'costs');
    if(un)any($$(un)+' unpaid','costs');
    if(!p.done){
      var od=(p.tasks||[]).filter(function(x){return !x.ok&&x.d&&x.d<today}).map(function(x){return x.d}).sort();
      if(od.length)due(od.length+' overdue milestone'+(od.length>1?'s':''),od[0],'tl');
      if(p.target&&p.target<today)due('Past target finish',p.target,'tl');
    }
  }
  if(p.type==='rental'){
    var t=p.ten||{},left=t.le?dd(today,t.le):null,hl=hhLeft(p);
    if(left!==null&&left<=60)due(left<0?'Fixed term ended':'Lease ends in '+left+' day'+(left===1?'':'s'),t.le,'ten');
    if(t.bond&&!t.lodged)any('Bond not lodged','ten');
    if(hl)any('Healthy Homes: '+hl+' to do','ten');
    var hr=hhDue(p),hd2=hr?dd(today,hr):null;if(hd2!==null&&hd2<=60)due(hd2<0?'Healthy Homes report: review overdue':'Healthy Homes report: review in '+hd2+' day'+(hd2===1?'':'s'),hr,'ten');
  }
  return a;
}
// Properties tab: filter chips, then a card per property with its photo, type and headline number.
// An amber dot on the photo means something needs attention. Deleting lives in a property's Edit details panel.
// The search box matches the address and suburb; typing redraws only the cards so the box keeps focus.
var propFilter='all',propQ='',FILTERS=[['all','All'],['project','Reno projects'],['rental','Rentals'],['potential','Potential buys']];
function list(){
  var own=props.filter(function(p){return p.type!=='potential'}).length;
  $('p0').innerHTML='<h1 class="ptitle">Properties</h1><p class="sub">'+own+' owned · '+(props.length-own)+' potential buy'+(props.length-own===1?'':'s')+'</p>'+
    (props.length?'<label class="psearch">'+ic('search')+'<input type="search" id="pq" placeholder="Search address or suburb" aria-label="Search properties" autocomplete="off" value="'+esc(propQ)+'"></label>':'')+
    '<div class="chips">'+FILTERS.map(function(f){return '<button data-f="'+f[0]+'" class="'+(propFilter===f[0]?'on':'')+'">'+f[1]+'</button>'}).join('')+'</div><div id="plist"></div>';
  plist();
}
// Properties as a table on wide screens: one row per property, sortable by any column (blanks always last), with
// totals for the owned properties shown. Potential buys have no loan, equity or cash flow yet, so those show "–".
var propSort={k:'addr',d:1};
function nextRefix(p){var t=iso(new Date());return parts(p).map(refixOf).filter(function(r){return r&&r>=t}).sort()[0]||null}
var PCOLS={
  addr:{h:'Property',v:function(p){return p.addr.toLowerCase()}},
  type:{h:'Type',v:function(p){return p.type}},
  value:{h:'Value',n:1,v:function(p){return p.value||null}},
  loan:{h:'Loan',n:1,v:function(p){return p.type==='potential'?null:p.loan||0}},
  equity:{h:'Equity',n:1,v:function(p){return p.type==='potential'||!p.value?null:p.value-(p.loan||0)}},
  lvr:{h:'LVR',n:1,v:function(p){return p.type!=='potential'&&p.value&&p.loan?p.loan/p.value:null}},
  cf:{h:'Cash flow / mo',n:1,v:function(p){return p.type==='potential'?null:cashFlow(p)}},
  refix:{h:'Next re-fix',v:function(p){return p.type==='potential'?null:nextRefix(p)}}};
function pcell(k,p){
  var v=PCOLS[k].v(p);
  if(k==='addr')return '<td><span class="pt-a">'+(alerts(p).length?'<span class="pdot" title="Needs attention"></span>':'')+'<b>'+esc(p.addr)+'</b></span><span class="sub">'+esc(p.sub)+'</span></td>';
  if(k==='type')return '<td><span class="tag t-'+p.type+'">'+headline(p).tag+'</span></td>';
  if(v===null)return '<td class="n mute">–</td>';
  if(k==='lvr')return '<td class="n">'+Math.round(v*100)+'%</td>';
  if(k==='refix'){var d=dd(iso(new Date()),v);return '<td class="'+(d<=90?'neg':'')+'">'+fmtD(v)+'</td>'}
  if(k==='cf'||k==='equity')return '<td class="n '+(v<0?'neg':'pos')+'">'+(k==='cf'?signed(v):$$(v))+'</td>';
  return '<td class="n">'+$$(v)+'</td>';
}
// ids: property indexes to show; cols: column keys; sort: whether the headings sort; group: rows under a heading per
// type when showing All (sorted within each group).
function ptable(ids,cols,sort,group){
  if(sort){var c=PCOLS[propSort.k];ids=ids.slice().sort(function(a,b){var x=c.v(props[a]),y=c.v(props[b]);
    if(x===y)return 0;if(x===null)return 1;if(y===null)return -1;return (x<y?-1:1)*propSort.d})}
  var own=ids.filter(function(i){return props[i].type!=='potential'}),tot={value:1,loan:1,equity:1,cf:1};
  var row=function(i){return '<tr class="prow ty-'+props[i].type+'" data-i="'+i+'">'+cols.map(function(k){return pcell(k,props[i])}).join('')+'</tr>'};
  var g=group&&tgroups(ids);
  return '<div class="ptwrap"><table class="ptable"><thead><tr>'+cols.map(function(k){var c=PCOLS[k],on=sort&&propSort.k===k;
      return '<th class="'+(c.n?'n':'')+(on?' on':'')+'"'+(sort?' data-sort="'+k+'"':'')+'>'+c.h+(on?(propSort.d>0?' ▲':' ▼'):'')+'</th>'}).join('')+'</tr></thead><tbody>'+
    (g?g.map(function(x){return '<tr class="pgrow"><td colspan="'+cols.length+'">'+tgHead(x[0],x[1].length)+'</td></tr>'+x[1].map(row).join('')}):ids.map(row)).join('')+'</tbody>'+
    (own.length>1?'<tfoot><tr>'+cols.map(function(k,j){
      if(!j)return '<td><b>Total ('+own.length+' owned)</b></td>';
      if(!tot[k])return '<td></td>';
      var s=sum(own,function(i){return PCOLS[k].v(props[i])});
      return '<td class="n '+(k==='cf'||k==='equity'?(s<0?'neg':'pos'):'')+'"><b>'+(k==='cf'?signed(s):$$(s))+'</b></td>'}).join('')+'</tr></tfoot>':'')+'</table></div>';
}
// Under "All", properties are grouped by type (reno projects, rentals, potential buys), each with a heading, as long
// as there's more than one type showing. Returns [[type, ids], …], or null for one plain list.
function tgroups(ids){
  if(propFilter!=='all')return null;
  var g=['project','rental','potential'].map(function(t){return [t,ids.filter(function(i){return props[i].type===t})]}).filter(function(x){return x[1].length});
  return g.length>1?g:null;
}
function tgHead(t,n){return '<h3 class="pgrp ty-'+t+'">'+ic(TYPE[t][1])+FILTERS.filter(function(f){return f[0]===t})[0][1]+'<span>'+n+'</span></h3>'}
function plist(){
  var q=propQ.trim().toLowerCase(),shown=props.map(function(p,i){return i}).filter(function(i){var p=props[i];
    return (propFilter==='all'||p.type===propFilter)&&(!q||(p.addr+' '+p.sub).toLowerCase().indexOf(q)>=0)});
  if(wide()&&shown.length){$('plist').innerHTML=ptable(shown,['addr','type','value','loan','equity','lvr','cf','refix'],true,true);return}
  var card=function(i){
    var p=props[i],hl=headline(p);
    return '<button class="card prop ty-'+p.type+'" data-i="'+i+'">'+thumb(p,true)+(alerts(p).length?'<span class="adot" title="Needs attention"></span>':'')+
      '<span class="info"><b>'+esc(p.addr)+'</b><span class="sub">'+esc(p.sub)+'</span><span class="tag t-'+p.type+'">'+hl.tag+'</span></span>'+
      '<span class="num"><b>'+(hl.num||hl.big)+'</b><span>'+hl.short+'</span></span></button>';
  };
  var g=tgroups(shown);
  var h=(g?g.map(function(x){return tgHead(x[0],x[1].length)+x[1].map(card).join('')}):shown.map(card)).join('')||(q?'<div class="card"><p class="sub">No properties match “'+esc(propQ.trim())+'”.</p></div>'
    :'<div class="card"><p class="sub">'+(props.length?'Nothing here yet.':'No properties yet.')+'</p><button class="go" data-x="hadd">Add a property</button></div>');
  $('plist').innerHTML=h;fillThumbs();
}
