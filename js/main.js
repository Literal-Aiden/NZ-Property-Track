// Rendering, navigation and event wiring. Loaded last.
// Navigation: one screen shows at a time. Tabs (home, p0 properties, toolbody tools, setbody settings) switch from
// the bottom bar; pages (p1 a property, p2 adding one) open on top of the current tab. Pages and panels (the + menu,
// the edit panel, a calculator) add a history entry when opened, so the phone's Back button closes the top one
// instead of leaving the app. Their own close buttons go back through history too, so entries never pile up.
// ovs is that stack.
// A reload (or the phone restoring the app) keeps the browser's history but starts ovs empty, so each entry is tagged
// with this page load's id (sid): entries from an earlier load count as the bottom of the stack, not as open pages.
var tab='home',ovs=[],sid=Date.now().toString(36),navBusy=false;
function hstate(){return {nz:ovs.length,s:sid}}
try{history.replaceState(hstate(),'')}catch(e){}
function ovOpen(id){ovs.push(id);try{history.pushState(hstate(),'')}catch(e){}}
function ovClose(id){var i=ovs.lastIndexOf(id);if(i<0)ovShut(id);else history.go(i-ovs.length)}
// Replaces the top entry without adding history, e.g. the + menu turning into the property page it opened.
function ovSwap(id){ovs[ovs.length-1]=id;try{history.replaceState(hstate(),'')}catch(e){}}
// Closing a property page clears its open forms, so a form started there (say from a quick action) isn't still
// half-filled next time. A calculator opened from another tab goes back to that tab.
function ovShut(id){if(id==='p1')resetCur();if(id==='tool'){toolCur=null;if(toolFrom){tab=toolFrom;toolFrom=null}drawTools()}else if(id==='sheet')closeSheetNow();else if(id==='plus')closePlusNow();else if(id==='tour')closeTourNow();else if(id==='ob')closeObNow();else if(id==='pick')closePickNow();reshow()}
window.addEventListener('popstate',function(e){
  navBusy=false;
  var s=e.state,l=s&&s.s===sid?s.nz:0;
  while(ovs.length>l)ovShut(ovs.pop());
  // Landed on an entry from an earlier load, or moved forward: make it match what's showing.
  if(!s||s.s!==sid||l>ovs.length){try{history.replaceState(hstate(),'')}catch(err){}reshow()}
});
function reshow(){var pg=ovs.filter(function(x){return /^p[123]$/.test(x)}).pop();show(pg||tab)}
function show(id){
  // Opening Settings gets a backup ready to share (see prepShare).
  if(id==='setbody'&&!$('setbody').classList.contains('on'))prepShare();
  if(id==='p3')drawCash();
  document.querySelectorAll('.screen').forEach(function(s){s.classList.toggle('on',s.id===id)});
  document.querySelectorAll('#nav [data-tab]').forEach(function(b){b.classList.toggle('on',b.dataset.tab===tab)});
}
// Opens a page (p1 or p2) on top of the current tab.
function openPage(id){
  var top=ovs[ovs.length-1];
  if(top==='plus'||top==='tour'){closePlusNow();closeTourNow();ovSwap(id)}
  else if(top==='p2'&&id==='p1')ovSwap(id);
  else if(ovs.indexOf(id)<0)ovOpen(id);
  show(id);$(id).scrollTop=0;
}
function go(i){if(i===0)navTab('p0');else openPage(i===1?'p1':'p2')}
// Switching tabs closes any pages and panels on top first. A second tap while that's under way just changes which
// tab shows when it finishes, instead of going back again (which could step out of the app).
function navTab(t){
  tab=t;toolFrom=null;if(t==='toolbody'&&ovs.indexOf('tool')<0){toolCur=null;drawTools()}
  if(navBusy)return;
  if(ovs.length){
    navBusy=true;history.go(-ovs.length);
    // If the browser doesn't step back (it should within a moment), close everything here so the tab still switches.
    setTimeout(function(){if(!navBusy)return;navBusy=false;while(ovs.length)ovShut(ovs.pop());try{history.replaceState(hstate(),'')}catch(e){}reshow()},800);
  }else{show(t);$(t).scrollTop=0}
}
function banner(){drawHome();drawSettings()}
function render(){props.forEach(syncHold);props.forEach(rentDue);if(!isSample){save();persist()}list();current();form();banner()}
// Tapping Properties while already on it clears the filter and search, so it's back to showing everything.
$('nav').addEventListener('click',function(e){
  var b=e.target.closest('[data-tab]');
  if(b&&b.dataset.tab==='p0'&&tab==='p0'&&!ovs.length){propFilter='all';propQ='';list();$('p0').scrollTop=0;return}
  if(e.target.closest('[data-home]')){e.preventDefault();navTab('home');return}
  if(b)navTab(b.dataset.tab);else if(e.target.closest('#plusbtn'))openPlus();
});
document.addEventListener('click',function(e){if(e.target.closest('[data-back]')){if(ovs.length)history.back();else show(tab)}});
// The phone keyboard covers the bottom of the screen, so the tab bar hides while typing.
document.addEventListener('focusin',function(e){if(e.target.matches('input:not([type=checkbox]):not([type=file]),select,textarea'))document.body.classList.add('typing')});
document.addEventListener('focusout',function(){setTimeout(function(){if(!document.activeElement||!document.activeElement.matches('input,select,textarea'))document.body.classList.remove('typing')},50)});
// Deleting (a property, cost, money entry or milestone) happens straight away with an Undo message for 7 seconds.
// Receipt files are only removed once the message goes. restore puts the deleted thing back.
var undoT=null,undoData=null;
function undoable(msg,restore,files){
  if(undoData)finishDel();
  undoData={restore:restore,files:files||[]};
  $('toastmsg').textContent=msg;$('toast').hidden=false;
  undoT=setTimeout(finishDel,7000);
}
function finishDel(){clearTimeout(undoT);$('toast').hidden=true;if(undoData){rcDel(undoData.files);undoData=null}}
$('undo').addEventListener('click',function(){
  var d=undoData;if(!d)return;clearTimeout(undoT);undoData=null;$('toast').hidden=true;isSample=false;d.restore();
});
// On a phone, swiping the undo message sideways (or down) dismisses it: the delete goes ahead straight away, as when it
// times out. On a computer (DESK) there's a small × instead, and no swiping.
// The swipe follows the finger, fades as it goes, and springs back if let go short of the distance. Not from the Undo button.
if(DESK){$('toastx').innerHTML=ic('x');$('toastx').hidden=false;$('toast').classList.add('desk')}
$('toastx').addEventListener('click',finishDel);
var tsX=null,tsY=0,tsDx=0,tsDy=0;
function toastAt(dx,dy,ease){var t=$('toast');t.style.transition=ease?'transform .2s,opacity .2s':'none';t.style.transform=dx||dy?'translate('+dx+'px,'+Math.max(0,dy)+'px)':'';t.style.opacity=dx||dy?Math.max(0,1-Math.max(Math.abs(dx)/160,dy/80)):''}
$('toast').addEventListener('pointerdown',function(e){if(DESK||e.target.closest('#undo'))return;tsX=e.clientX;tsY=e.clientY;tsDx=tsDy=0;try{this.setPointerCapture(e.pointerId)}catch(err){}});
$('toast').addEventListener('pointermove',function(e){if(tsX===null)return;tsDx=e.clientX-tsX;tsDy=e.clientY-tsY;toastAt(tsDx,tsDy)});
function toastEnd(){
  if(tsX===null)return;tsX=null;
  if(Math.abs(tsDx)>70||tsDy>40){toastAt(tsDx>0?400:tsDx<0?-400:0,tsDy>40?120:0,true);setTimeout(function(){finishDel();toastAt(0,0)},200)}
  else toastAt(0,0,true);
}
$('toast').addEventListener('pointerup',toastEnd);
$('toast').addEventListener('pointercancel',toastEnd);
function delProp(i){
  if(undoData)finishDel();
  var p=props.splice(i,1)[0];
  if(cur>=props.length)cur=Math.max(0,props.length-1);
  editIdx=null;newType=null;resetCur();isSample=false;render();navTab('p0');
  undoable('Deleted '+p.addr,function(){if(pidx(p.id)<0)props.splice(i,0,p);cur=pidx(p.id);resetCur();render()},rcIds(p));
}
function rcOf(x){return (x.rc||[]).map(function(r){return r.id})}
$('p0').addEventListener('click',function(e){
  var r=e.target.closest('.prop,.prow');if(r){openProp(+r.dataset.i);return}
  // Table headings sort: the same column again flips the order; numbers start biggest first.
  var th=e.target.closest('[data-sort]');if(th){var k=th.dataset.sort;propSort=propSort.k===k?{k:k,d:-propSort.d}:{k:k,d:PCOLS[k].n?-1:1};plist();return}
  var f=e.target.closest('[data-f]');if(f){propFilter=f.dataset.f;list()}
  if(e.target.closest('[data-x="hadd"]'))openPlus();
});
document.addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.matches&&e.target.matches('.prow'))e.target.click()});
$('p0').addEventListener('input',function(e){if(e.target.id==='pq'){propQ=e.target.value;plist()}});
// Opens a property's page, optionally at a section.
function openProp(i,s){if(cur!==i)resetCur();cur=i;if(s)sec=s;editIdx=null;render();go(1)}
// Reno costs, rental money and tenancy, receipts, timeline, and converting between property types.
$('p1').addEventListener('click',function(e){
  var b=e.target.closest('[data-x]');if(!b)return;
  var p=props[cur],x=b.dataset.x,k=+b.dataset.k;
  function edit(id){current();var c=$(id||'costs');if(c)c.scrollIntoView({behavior:'smooth',block:'start'})}
  // Opening a section from further down the page goes back to its top, just under the header.
  if(x==='sec'||x==='att'||x==='do'){
    sec=b.dataset.sec;valEdit=false;rentChg=false;if(x!=='sec')closeItem();var g=b.dataset.go,hh=this.querySelector('.hhead').offsetHeight;
    if(g==='item')itemEdit=k;if(g==='dates')tlEdit=true;if(g==='ten')tenEdit=true;
    current();if(this.scrollTop>hh)this.scrollTop=hh;
    if(g==='hh')$('hhcard').scrollIntoView({behavior:'smooth',block:'start'});
    if(g==='loan')$('editloan').click();
  }
  else if(x==='cat'){var n=cats(p)[k].n;costOpen=costOpen===n?null:n;current()}
  else if(x==='add'){itemEdit='new';rcMsg='';edit()}
  else if(x==='item'){itemEdit=k;rcMsg='';edit()}
  else if(x==='isave')saveItem(p);
  else if(x==='icancel'){closeItem();current()}
  else if(x==='idel'){
    var ix=itemEdit,gone=p.items.splice(ix,1)[0];closeItem();
    if(p.items.length)syncSpent(p);else p.spent=0;isSample=false;render();
    undoable('Deleted '+(gone.desc||'cost'),function(){var q=live(p);(q.items=q.items||[]).splice(ix,0,gone);syncSpent(q);render()},rcOf(gone));
  }
  else if(x==='rcopen')openRc(b.dataset.id);
  else if(x==='rcdrop'){var id=b.dataset.id,pi=pendRc.filter(function(r){return r.id===id}).length;if(pi){pendRc=pendRc.filter(function(r){return r.id!==id});rcDel([id])}else dropRc.push(id);keepIn(rcCard())}
  else if(x==='cats'){catDraft=JSON.parse(JSON.stringify(cats(p)));edit()}
  else if(x==='catrm'){readDraft();catDraft.splice(k,1);current()}
  // A blank or repeated name says why it wasn't added, under the field.
  else if(x==='catadd'){var nn=$('cb_new').value.trim(),dup=nn&&catDraft.filter(function(c){return c.n.toLowerCase()===nn.toLowerCase()})[0],cm=$('cbmsg');readDraft();if(!nn||dup){if(cm)cm.textContent=nn?'“'+dup.n+'” is already a category.':'Type a name for the new category first.';$('cb_new').focus();return}catDraft.push({n:nn,b:0});current()}
  else if(x==='catsave'){readDraft();p.cats=catDraft;catDraft=null;isSample=false;render()}
  else if(x==='catcancel'){catDraft=null;current()}
  else if(x==='csv')exportCosts(p);
  else if(x==='tledit'){tlEdit=true;tlAdd=false;current()}
  else if(x==='tlsave'){p.start=$('t_start').value;p.target=$('t_target').value;p.rates=num('t_rates');p.ins=num('t_ins');p.power=num('t_power');p.oth=num('t_oth');syncHold(p);if(p.target&&(!p.target0||($('t_rebase')&&$('t_rebase').checked)))p.target0=p.target;tlEdit=false;isSample=false;render()}
  else if(x==='tlcancel'){tlEdit=false;current()}
  else if(x==='tknew'){tlAdd=true;current();$('k_t').focus()}
  else if(x==='tkadd'){if(missing($('k_t').closest('.card')))return;var t=$('k_t').value.trim();(p.tasks=p.tasks||[]).push({id:uid(),t:t,k:$('k_k').value,d:$('k_d').value,who:$('k_who').value.trim(),ok:false});tlAdd=false;isSample=false;render()}
  else if(x==='tkcancel'){tlAdd=false;current()}
  else if(x==='tk'){p.tasks[k].ok=!p.tasks[k].ok;delete p.tasks[k].auto;isSample=false;render()}
  else if(x==='tkdel'){var tg=p.tasks.splice(k,1)[0];isSample=false;render();undoable('Deleted milestone: '+tg.t,function(){var q=live(p);(q.tasks=q.tasks||[]).splice(k,0,tg);render()})}
  else if(x==='valedit'){valEdit=true;current();var vf=$('valf');if(vf){vf.scrollIntoView({block:'center',behavior:'smooth'});valPrev(p)}}
  else if(x==='valsave')saveVal(p);
  else if(x==='valcancel'){valEdit=false;current()}
  else if(x==='refixcal')refixIcs(p);
  // Finishing ticks any milestones left open, marked auto so "Not finished yet" can untick just those.
  else if(x==='tldone'){
    (p.tasks||[]).forEach(function(t){if(p.done){if(t.auto){t.ok=false;delete t.auto}}else if(!t.ok){t.ok=true;t.auto=true}});
    if(p.done)delete p.done;else p.done=iso(new Date());isSample=false;render();
  }
  else if(x==='conv'){convOpen=true;current()}
  else if(x==='convok')convert(cur);
  else if(x==='convno'){convOpen=false;current()}
  else if(x==='madd'){closeItem();moneyEdit='new';moneyKind=b.dataset.kind;edit('money')}
  else if(x==='rentlog'){closeItem();sec='money';moneyEdit='new';moneyKind='in';edit('money')}
  else if(x==='rentchg'){rentChg=true;current();var rc=$('rentc');if(rc){rc.scrollIntoView({block:'start',behavior:'smooth'});rentNote(p)}}
  else if(x==='rentsave')saveRent(p);
  else if(x==='rentdrop')dropRent(p);
  else if(x==='rentcancel'){rentChg=false;current()}
  else if(x==='mitem'){closeItem();moneyEdit=k;moneyKind=p.money[k].kind;edit('money')}
  // Switching a new entry between income and expense swaps the starting amount (the weekly rent) if it wasn't changed.
  else if(x==='mkind'){
    var was=moneyEdit==='new'&&num('m_amt')===(moneyKind==='in'?p.rent:0);moneyKind=b.dataset.kind;keepIn('money');if(!$('m_cat').value)$('m_cat').selectedIndex=0;
    if(was)$('m_amt').value=moneyKind==='in'&&p.rent?fmtMoney(p.rent):'';
  }
  else if(x==='msave')saveMoney(p);
  else if(x==='mcancel'){closeItem();current()}
  else if(x==='mdel'){
    var mx=moneyEdit,g=p.money.splice(mx,1)[0];closeItem();isSample=false;render();
    undoable('Deleted '+(g.kind==='in'?'income':'expense')+': '+g.cat,function(){var q=live(p);(q.money=q.money||[]).splice(mx,0,g);render()},rcOf(g));
  }
  else if(x==='mall'){moneyAll=!moneyAll;current()}
  else if(x==='mcsv')exportMoney(p);
  else if(x==='tenedit'){tenEdit=true;current()}
  // Set up your rental (setupCard() in rental.js): each row opens the place to add it.
  else if(x==='su'){
    var s=b.dataset.s;
    if(s==='rent'){closeItem();sec='money';moneyEdit='new';moneyKind='in';edit('money')}
    else{sec='ten';if(s==='ten'&&!p.ten)tenEdit=true;edit(s==='ten'?'ten':'hhcard')}
  }
  else if(x==='suhide'){delete p.setup;isSample=false;render()}
  else if(x==='ptax')openTaxOne(cur);
  else if(x==='tensave')saveTen(p);
  else if(x==='tencancel'){tenEdit=false;current()}
  else if(x==='hhall'){p.hh=p.hh||{};HH.forEach(function(s){if(!p.hh[s[0]])p.hh[s[0]]=iso(new Date())});isSample=false;render()}
  else if(x==='picst'){picStage=b.dataset.v;current()}
  else if(x==='picdel'){
    var pid=b.dataset.id;if(picArm!==pid){picArm=pid;current();return}
    picArm=null;p.pics=(p.pics||[]).filter(function(r){return r.id!==pid});rcDel([pid]);isSample=false;render();
  }
  else if(x==='hhdrop'){
    var did=b.dataset.id;if(hhArm!==did){hhArm=did;current();return}
    hhArm=null;p.hhDocs=(p.hhDocs||[]).filter(function(r){return r.id!==did});rcDel([did]);isSample=false;render();
  }
  else if(x==='hh'){p.hh=p.hh||{};if(p.hh[b.dataset.k])delete p.hh[b.dataset.k];else p.hh[b.dataset.k]=iso(new Date());isSample=false;render()}
  else if(x==='torent'){rentOpen=true;current();$('r_rent').focus()}
  else if(x==='rentok')toRental(p);
  else if(x==='rentno'){rentOpen=false;current()}
  else if(x==='oyt'){p.tgtT=b.dataset.v;isSample=false;render()}
});
$('p1').addEventListener('input',function(e){
  if(/^cb_\d/.test(e.target.id))cbTot(props[cur]);
  if(e.target.id==='v_val')valPrev(props[cur]);
  if(/^r2_(amt|date|inc)$/.test(e.target.id))rentNote(props[cur]);
  if(/^t_(rates|ins|power|oth)$/.test(e.target.id))tlHoldCalc(props[cur]);
  if(e.target.classList.contains('bad'))unbad(e.target);
  if(e.target.id==='cb_new'&&$('cbmsg'))$('cbmsg').textContent='';
  // The offer target is kept on the property without re-rendering, so typing isn't interrupted.
  if(e.target.id==='o_tgt'){var p=props[cur];p.tgt=num('o_tgt')||undefined;offerCalc(p);if(!isSample)save()}
});
$('p1').addEventListener('click',function(e){
  var id=e.target.id;
  var p=props[cur];
  if(id==='edit'||id==='editloan'){editIdx=cur;editSec=id==='edit'?'details':'loan';newType=p.type;newIntent=p.intent||'flip';newLoan=p.ltype||'pi';lpReset(p);form();ovOpen('sheet');return}
  if(id==='addcomp'){
    var a=$('c_addr').value.trim(),pr=num('c_price');
    if(!a){$('c_addr').focus();return}if(!pr){$('c_price').focus();return}
    (p.comps=p.comps||[]).push({addr:a,sub:$('c_sub').value.trim(),price:pr,date:$('c_date').value,note:$('c_note').value.trim()});
    isSample=false;render();return;
  }
  var c=e.target.closest('[data-c]');
  if(c){p.comps.splice(+c.dataset.c,1);isSample=false;render();return}
  if(id==='findnear'){nearOpen=true;current();return}
  if(id==='salesdel'){try{localStorage.removeItem(SKEY)}catch(err){}nearOpen=false;current();return}
  var r=e.target.closest('[data-r]');
  if(r){nearR=+r.dataset.r;document.querySelectorAll('#nr button').forEach(function(x){x.classList.toggle('on',x===r)});drawNear();return}
  var a=e.target.closest('[data-a]');
  if(a){var s=nearList[+a.dataset.a];(p.comps=p.comps||[]).push({addr:s.addr,sub:s.sub,price:s.price,date:s.date,note:saleNote(s)});isSample=false;render()}
});
$('p1').addEventListener('change',function(e){
  if(e.target.classList.contains('csvin')&&e.target.files[0])importCSV(e.target.files[0]);
  if(e.target.id==='nearbeds'){nearBeds=e.target.checked;drawNear()}
  if(e.target.classList.contains('rcin')&&e.target.files.length)addReceipts(e.target.files);
  if(e.target.classList.contains('hhin')&&e.target.files.length)addHhDocs(props[cur],e.target.files);
  if(e.target.id==='hh_date'){var hp=props[cur];if(e.target.value)hp.hhDate=e.target.value;else delete hp.hhDate;isSample=false;render()}
  if(e.target.classList.contains('picin')&&e.target.files.length)addPics(props[cur],e.target.files);
  if(e.target.id==='pic_room'){picRoom=e.target.value;current()}
  if(e.target.classList.contains('phin')&&e.target.files[0])addPhoto(props[cur],e.target.files[0]);
});
document.addEventListener('click',function(e){var o=e.target.closest('[data-s]');if(o)acPick(+o.dataset.s);else if(!e.target.closest('.ac'))acHide();if(e.target.id==='fresh'){e.preventDefault();props=[];cur=0;editIdx=null;save();render();go(2)}});
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();installEvt=e;banner()});
window.addEventListener('appinstalled',function(){installEvt=null;banner()});
// Swiping left or right: on a property page it moves between its sections (Overview, Costs…); on the main tabs it moves
// between Home, Properties, Tools and Settings. It has to be a clear sideways swipe, not starting at the screen edge
// (the phone's own back gesture) or on something that scrolls sideways or takes typing, and only with no panel open.
var TABS=['home','p0','toolbody','setbody'],swX=null,swY=0,swT=0;
function swipeable(t){
  return !t.closest('input,select,textarea,.ptabs,.sugg,.track,.lparts,.leaflet-container,.lplot,.toast')&&$('sheet').hidden&&$('plus').hidden&&$('pick').hidden&&$('tour').hidden&&$('ob').hidden&&!document.body.classList.contains('typing');
}
function swipeTo(d){
  var on=document.querySelector('.screen.on'),id=on&&on.id;
  if(id==='p1'){
    var B=[].slice.call(document.querySelectorAll('#p1 .secnav [data-sec]')),i=B.findIndex(function(b){return b.classList.contains('on')}),n=B[i+d];
    if(!n||itemEdit!==null||moneyEdit!==null||tlAdd||tlEdit||tenEdit||catDraft||valEdit||rentOpen||rentChg)return;
    n.click();
  }else{
    var j=TABS.indexOf(id);if(j<0||ovs.indexOf('tool')>=0)return;
    var t=TABS[j+d];if(t)navTab(t)
  }
}
document.addEventListener('touchstart',function(e){
  var x=e.touches[0].clientX;swX=null;
  if(e.touches.length!==1||x<24||x>innerWidth-24||!swipeable(e.target))return;
  swX=x;swY=e.touches[0].clientY;swT=Date.now();
},{passive:true});
document.addEventListener('touchend',function(e){
  if(swX===null)return;
  var dx=e.changedTouches[0].clientX-swX,dy=e.changedTouches[0].clientY-swY;swX=null;
  if(Math.abs(dx)>70&&Math.abs(dx)>Math.abs(dy)*2&&Date.now()-swT<700)swipeTo(dx<0?1:-1);
});
// The saved copy opens first (sw.js), so an update arrives a moment later. If the app has only just opened and nothing's
// been started, it reloads once to show it; otherwise the update shows next time it's opened.
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
  var swOld=!!navigator.serviceWorker.controller,swAt=Date.now();
  navigator.serviceWorker.addEventListener('controllerchange',function(){if(swOld&&Date.now()-swAt<15000&&!ovs.length&&!busy()&&!undoData){swOld=false;location.reload()}});
  navigator.serviceWorker.register('sw.js').catch(function(){});
}
render();drawTools();show('home');
// Crossing the desktop width redraws Home and Properties (dashboard and table on wide screens, cards on a phone).
if(window.matchMedia){var wq=matchMedia('(min-width:900px)'),wr=function(){list();drawHome();if($('p1').classList.contains('on')&&!busy())current()};if(wq.addEventListener)wq.addEventListener('change',wr);else if(wq.addListener)wq.addListener(wr)}
// First start: the welcome tour, then (once it closes) getting set up. Otherwise getting set up, if it hasn't been shown.
if(!tourSeen())openTour();else setTimeout(obMaybe,1000);
// Slide-up panels (the + menu, the edit panel, getting set up, the dropdown picker) close with a swipe down, like the
// phone's own sheets: the iPhone home-screen app has no Back gesture, and tapping above a tall panel is a small target.
// The panel follows the finger from its top (only when it's scrolled to the top, so scrolling it still works), and
// closes past 90px or on a quick flick, the same way as tapping outside it; otherwise it springs back. Phones only.
// Smoothness on iPhone: a panel whose content fits (.fits) isn't a scroll area and has touch-action none, so iOS doesn't run its own scrolling
// alongside the drag (that made dragging the + menu lag); the panel moves as one layer, straight from each touch; the
// dim fades with it; and iOS's bounce is off for the panels (overscroll-behavior on .sheetbox in styles.css).
function sdFit(b){b.classList.toggle('fits',b.scrollHeight<=b.clientHeight+1)}
(function(){
  var boxes=[].slice.call(document.querySelectorAll('.sheet:not(.tour)>.sheetbox')),mo=new MutationObserver(function(){boxes.forEach(sdFit)});
  boxes.forEach(function(b){mo.observe(b.parentNode,{attributes:true,attributeFilter:['hidden']});mo.observe(b,{childList:true,subtree:true})});
  window.addEventListener('resize',function(){boxes.forEach(sdFit)});
})();
var sdBox=null,sdBg=null,sdY=0,sdD=0,sdT=0,sdH=1,sdFits=false;
function sdReset(b,bg){b.style.transform='';b.style.transition='';b.style.willChange='';bg.style.opacity='';bg.style.transition='';bg.style.willChange=''}
document.addEventListener('touchstart',function(e){
  var b=e.target.closest('.sheet:not(.tour)>.sheetbox');sdBox=null;
  if(!b||wide()||b.scrollTop>0||e.touches.length>1||e.target.closest('input,textarea,.sugg'))return;
  sdBox=b;sdBg=b.parentNode.querySelector('.sheetbg');sdY=e.touches[0].clientY;sdD=0;sdT=Date.now();sdH=b.offsetHeight||1;sdFits=b.classList.contains('fits');
  b.style.transition='none';b.style.willChange='transform';sdBg.style.transition='none';sdBg.style.willChange='opacity';
},{passive:true});
document.addEventListener('touchmove',function(e){
  if(!sdBox)return;var d=e.touches[0].clientY-sdY;
  // Moving up, or the panel has scrolled: it's a scroll, not a swipe.
  if((d<0&&!sdD)||(!sdFits&&sdBox.scrollTop>0)){sdReset(sdBox,sdBg);sdBox=null;return}
  if(e.cancelable)e.preventDefault();
  sdD=Math.max(0,d);sdBox.style.transform='translate3d(0,'+sdD+'px,0)';sdBg.style.opacity=Math.max(.3,1-sdD/sdH);
},{passive:false});
document.addEventListener('touchend',function(){
  var b=sdBox,bg=sdBg;if(!b)return;sdBox=null;
  b.style.transition='transform .2s ease-out';bg.style.transition='opacity .2s ease-out';
  if(sdD>90||(sdD>30&&sdD/(Date.now()-sdT)>.5)){
    b.style.transform='translate3d(0,100%,0)';bg.style.opacity='0';
    // Hide it straight away: the close goes through the browser's history (ovClose), which on iPhone can take a moment,
    // and resetting the slide before then showed the panel again for a split second.
    setTimeout(function(){var sh=b.parentNode;bg.click();sh.hidden=true;sdReset(b,bg)},190);
  }else{b.style.transform='';bg.style.opacity='';setTimeout(function(){sdReset(b,bg)},200)}
});
document.addEventListener('touchcancel',function(){if(sdBox){sdReset(sdBox,sdBg);sdBox=null}});
// On a property page, notes when its section tabs are stuck at the top, so the strip behind the iPhone's status bar is
// filled in (#p1.secstuck in layout.css) and content doesn't scroll behind the clock.
$('p1').addEventListener('scroll',function(){
  var s=this.querySelector('.secnav');if(!s)return;
  this.classList.toggle('secstuck',s.getBoundingClientRect().top<=parseFloat(getComputedStyle(s).top)+1&&this.scrollTop>0);
},{passive:true});
// iPhone: a tap near the top edge of a field put the cursor before the text, while a tap in the middle put it at the
// end. So a tap into a field that isn't being typed in yet always puts the cursor at the end. Once it is, taps place the
// cursor as normal, and a mouse click is left alone. (Set again a moment later, as iOS can place the cursor after focus.)
var tapField=0;
document.addEventListener('touchstart',function(e){var t=e.target;if(t.matches&&t.matches('input,textarea')&&t!==document.activeElement)tapField=Date.now()},{passive:true});
document.addEventListener('focusin',function(e){
  var t=e.target;if(Date.now()-tapField>1000||!(t.tagName==='TEXTAREA'||/^(text|search|email|tel|url)$/.test(t.type)))return;tapField=0;
  var end=function(){try{if(document.activeElement===t){var n=t.value.length;t.setSelectionRange(n,n)}}catch(x){}};
  setTimeout(end,0);setTimeout(end,80);
});
// iPhone home-screen app: iOS can give the app a window shorter than the screen. Where the missing height is matters:
// - Drawn under the clock (safe area at the top > 0, the old black-translucent status bar): on an iPhone 15 Pro the
//   window was 793 of 852, the status bar's height cut off the BOTTOM, yet iOS still reported the home indicator's
//   34px of safe area. The space below the window isn't the app's to draw in (iOS fills it with the manifest's
//   background colour), so the bottom safe area (--sab, used for all bottom spacing) is reduced by the gap and the bar
//   takes the background colour (html.iosgap), so it runs on into iOS's strip below.
// - Standard status bar (safe area at the top is 0, the app's setting since Nov 2026): the window starts below the
//   clock, so the missing height is at the TOP and the window still reaches the bottom edge. The bar keeps its full
//   home-indicator space. (Before Dec 2026 this case was treated like the one above, which took that space away.)
function safeInsets(){
  var p=document.createElement('div');p.style.cssText='position:fixed;visibility:hidden;padding:env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)';
  document.body.appendChild(p);var cs=getComputedStyle(p),o={t:parseFloat(cs.paddingTop)||0,b:parseFloat(cs.paddingBottom)||0};p.remove();return o;
}
function screenGap(){return Math.max(0,(innerWidth<innerHeight?screen.height:screen.width)-innerHeight)}
function navGap(){
  var r=document.documentElement;r.style.removeProperty('--sab');r.classList.remove('iosgap');
  if(!(IOS&&standalone))return;
  var g=screenGap();if(!g)return;
  var s=safeInsets();if(!s.t)return;
  r.style.setProperty('--sab',Math.max(0,s.b-g)+'px');r.classList.add('iosgap');
}
navGap();
window.addEventListener('resize',navGap);window.addEventListener('orientationchange',function(){setTimeout(navGap,300)});
window.addEventListener('pageshow',navGap);document.addEventListener('visibilitychange',function(){if(!document.hidden)navGap()});
setTimeout(navGap,500);setTimeout(navGap,1500); // the window can settle to its final size a moment after the app opens
