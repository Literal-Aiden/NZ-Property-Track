// Settings tab: backup, restore, installing the app and persistent storage.
// Backup: one JSON file with every property and the receipt files they use. Imported sales data is licensed, so it's left out.
var BKEY='nzpt.backup',bkPend=null,bkMsg='';
function lastBackup(){try{return localStorage.getItem(BKEY)}catch(e){return null}}
function backupCard(){
  var l=lastBackup(),h='<div class="card" id="bk">'+hd('save','Backup')+'<p class="sub" style="margin-top:4px">'+(auth?'Your properties are synced to your account, but a backup is your own copy if something’s deleted by mistake. Download one now and then and keep it':'Your properties and receipts are saved only in this browser. Download a backup now and then and keep it')+' somewhere safe, like cloud storage or an email to yourself. Imported sales data isn’t included.</p>'+
    '<p class="sub" style="margin-top:6px"><b>'+(l?'Last backup '+fmtD(l):'Not backed up yet')+'</b></p>'+(bkMsg?'<p class="sub neg" style="margin-top:6px">'+esc(bkMsg)+'</p>':'');
  if(bkPend){var mem=inShared(),n=bkPend.props.length,r=bkPend.receipts.length;return h+'<p style="margin:12px 0 0;font-size:14px">Backup from '+(bkPend.exported?fmtD(bkPend.exported):'an unknown date')+': '+n+' propert'+(n===1?'y':'ies')+', '+r+' receipt'+(r===1?'':'s')+'. '+(mem?'You’re using '+esc(team().owner_email||'someone else')+'’s shared properties, and restoring would replace them for everyone, so only they can do that. Leave the shared properties first to restore your own.':'Restoring replaces everything on this device'+(auth?' and in your account':'')+(shared()?', for everyone you share with too':'')+'.')+'</p><div class="btns">'+(mem?'':'<button class="go" data-x="bkok">Replace with backup</button>')+'<button class="go ghost" data-x="bkno">Cancel</button></div></div>'}
  return h+(canShareFiles()?'<p class="sub" style="margin-top:6px">Share backup sends it straight to Google Drive, iCloud, email or a chat.</p>':'')+'<div class="btns">'+(canShareFiles()?'<button class="go" data-x="bksh">Share backup</button>':'')+'<button class="go'+(canShareFiles()?' ghost':'')+'" data-x="bkdl">Download backup</button><label class="go ghost filebtn">Restore<input type="file" accept=".json,.txt,application/json,text/plain" class="bkin" hidden></label></div></div>';
}
function installCard(){
  var t=standalone?'Installed: you’re using the app version.'
    :installEvt?(DESK?'Install it on this computer so it opens in its own window and works offline.':'Add it to your home screen so it opens full screen and works offline.')
    :DESK?'To install it on this computer, open it in Chrome or Edge. To use it on your phone, open this page there and add it to your home screen.'
    :IOS?'In Safari, tap the Share button, then “Add to Home Screen”. It then opens full screen and works offline.'
    :'Use your browser’s menu to add it to your home screen, so it opens full screen and works offline.';
  return '<div class="card">'+hd('phone','Install the app')+'<p class="sub" style="margin-top:4px">'+t+'</p>'+(installEvt&&!standalone?'<button class="go" data-x="inst">Install app</button>':'')+'</div>';
}
// Appearance: light (the default, nothing saved), dark, or automatic (follows the device). Saved in nzpt.theme as
// 'dark' or 'auto' and applied in index.html.
// Colour themes: [data-accent value ('' is the default), name, swatch]. The colours themselves are in styles.css.
var ACCENTS=[['','Harbour','#1f5fa8'],['pohutukawa','Pōhutukawa','#ad2f24'],['pounamu','Pounamu','#17695a']];
function themeCard(){
  var t=document.documentElement.dataset.theme||'auto',a=document.documentElement.dataset.accent||'';
  if(!ACCENTS.some(function(o){return o[0]===a}))a=''; // a theme that's since been removed shows as Harbour
  return '<div class="card">'+hd('sun','Appearance')+'<div class="seg" style="margin-top:12px">'+[['light','Light'],['dark','Dark'],['auto','Automatic']].map(function(o){
    return '<button data-th="'+o[0]+'" class="'+(o[0]===t?'on':'')+'">'+o[1]+'</button>'}).join('')+'</div>'+
    '<p class="sub" style="margin-top:8px">Automatic follows your '+dev()+'’s light or dark setting.</p>'+
    '<p class="sub" style="margin:16px 0 8px;font-weight:600;color:var(--ink)">Colour <span style="font-weight:400;color:var(--mute)">· '+(ACCENTS.filter(function(o){return o[0]===a})[0]||ACCENTS[0])[1]+'</span></p><div class="accs">'+ACCENTS.map(function(o){
      return '<button data-acc="'+o[0]+'" class="'+(o[0]===a?'on':'')+'" aria-pressed="'+(o[0]===a)+'" aria-label="'+o[1]+'" title="'+o[1]+'"><i style="background:'+o[2]+'"></i><span class="accn">'+o[1]+'</span></button>'}).join('')+'</div></div>';
}
function setAccent(a){
  if(a)document.documentElement.dataset.accent=a;else delete document.documentElement.dataset.accent;
  try{if(a)localStorage.setItem('nzpt.accent',a);else localStorage.removeItem('nzpt.accent')}catch(e){}
  themeMeta();drawSettings();
}
// The browser's bar colour on phones (theme-color) follows the colour theme.
function themeMeta(){var m=document.querySelector('meta[name="theme-color"]'),c=getComputedStyle(document.documentElement).getPropertyValue('--top').trim();if(m&&c)m.content=c}
themeMeta();
function setTheme(t){
  if(t==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;
  try{if(t==='light')localStorage.removeItem('nzpt.theme');else localStorage.setItem('nzpt.theme',t)}catch(e){}
  drawSettings();
}
function drawSettings(){
  $('setbody').innerHTML='<div class="hhead st"><h1>Settings</h1></div><div class="setg"><div>'+syncCard()+teamCard()+backupCard()+taxCard()+'</div><div>'+themeCard()+installCard()+
    '<div class="card">'+hd('list','Welcome tour')+'<p class="sub" style="margin-top:4px">A quick look at what the app does and where things are.</p><button class="go ghost" data-x="tour">Show the tour</button></div>'+sugCard()+scrCard()+'</div></div>';
}
// TEMPORARY (Dec 2026), to find the empty strip under the tab bar on iPhone: a Screen check card, hidden unless turned on
// by tapping the Settings title 5 times quickly (again to turn it off; saved in nzpt.scrcheck). It shows the sizes iOS
// reports and can outline the app's window in red, to see whether the strip is inside the app or below it. Remove it
// once the strip is sorted.
var scrTaps=[],scrMsg='';
function scrOn(){try{return localStorage.getItem('nzpt.scrcheck')==='1'}catch(e){return false}}
function scrText(){
  var s=safeInsets(),g=screenGap(),ua=navigator.userAgent,v=/OS (\d+)_(\d+)/.exec(ua),nav=$('nav'),nb=nav?Math.round(nav.getBoundingClientRect().bottom):0,
    vv=window.visualViewport?Math.round(visualViewport.height):'?',sab=document.documentElement.style.getPropertyValue('--sab')||(s.b+'px');
  return [(IOS?'iOS '+(v?v[1]+'.'+v[2]:'?'):'Not iPhone')+' · '+(standalone?'home-screen app':'browser')+' · '+(document.documentElement.dataset.theme||'auto')+' theme',
    'Screen '+screen.width+'×'+screen.height+' · window '+innerWidth+'×'+innerHeight+' · visible height '+vv,
    'Safe area top '+s.t+', bottom '+s.b+' · drawn under the clock: '+(s.t?'yes':'no'),
    'Missing height '+g+(g?(s.t?' (at the bottom)':' (at the top, below the clock)'):'')+' · space under tab bar '+sab+' · tab bar ends at '+nb+' of '+innerHeight].join('\n');
}
function scrCard(){
  if(!scrOn()||typeof safeInsets!=='function')return '';
  var e=document.documentElement.classList.contains('scredge');
  return '<div class="card" id="scr">'+hd('phone','Screen check')+'<p class="sub" style="margin-top:4px">Temporary, to sort out the strip under the tab bar. Tap Copy and paste it to Claude.</p>'+
    '<pre id="scrtx" style="white-space:pre-wrap;font-size:12px;line-height:1.5;margin:10px 0 0;color:var(--ink)">'+esc(scrText())+'</pre>'+
    (e?'<p class="sub" style="margin-top:8px">If the red line runs along the very bottom edge of the screen, the strip is inside the app. If it stops above the strip, iOS isn’t letting the app draw there.</p>':'')+
    (scrMsg?'<p class="sub" style="margin-top:6px"><b>'+esc(scrMsg)+'</b></p>':'')+
    '<div class="btns"><button class="go" data-x="scrcp">Copy</button><button class="go ghost" data-x="scredge">'+(e?'Hide red outline':'Outline the window')+'</button></div></div>';
}
function scrCopy(){
  var t=scrText(),done=function(){scrMsg='Copied.';drawSettings()},fail=function(){scrMsg='Couldn’t copy. Take a screenshot instead.';drawSettings()};
  try{navigator.clipboard.writeText(t).then(done,fail)}catch(e){fail()}
}
function scrTitleTap(){
  var n=Date.now();scrTaps=scrTaps.filter(function(x){return n-x<2500});scrTaps.push(n);if(scrTaps.length<5)return;scrTaps=[];
  var on=!scrOn();try{if(on)localStorage.setItem('nzpt.scrcheck','1');else localStorage.removeItem('nzpt.scrcheck')}catch(e){}
  if(!on)document.documentElement.classList.remove('scredge');scrMsg='';drawSettings();
  if(on){var c=$('scr');if(c)c.scrollIntoView({block:'center'})}
}
window.addEventListener('resize',function(){var x=$('scrtx');if(x)x.textContent=scrText()});
// Suggestions: a note to the app's maker, saved to the suggestions table in Supabase (supabase/schema.sql). Anyone can
// send one, signed in or not; nobody can read them back through the app (only in the Supabase dashboard). Signed in,
// the row carries the account's id, so it's known who sent it; signed out, there's an optional name. The device line
// (phone or computer, browser, app or browser tab, window size, theme) helps make sense of layout problems.
var sugTx='',sugNm='',sugSt='';
function sugCard(){
  var h='<div class="card" id="sug">'+hd('msg','Suggestions')+'<p class="sub" style="margin-top:4px">Something not working, confusing, or missing? Say what you’d change. Every suggestion is read.</p>';
  if(sugSt==='sent')return h+'<p class="sub" style="margin-top:10px"><b>Thanks, your suggestion was sent.</b></p><button class="go ghost" data-x="sugmore">Send another</button></div>';
  return h+'<textarea id="sugtx" rows="4" maxlength="4000" placeholder="Your suggestion" aria-label="Your suggestion" style="margin-top:10px">'+esc(sugTx)+'</textarea>'+
    (auth?'':'<input id="sugnm" maxlength="100" placeholder="Your name (optional)" aria-label="Your name (optional)" value="'+esc(sugNm)+'" style="margin-top:8px">')+
    '<p class="sub neg" id="sugmsg" style="margin-top:6px" aria-live="polite">'+(sugSt==='err'?'Couldn’t send it'+(navigator.onLine===false?': you’re offline':'')+'. Your text is kept, so try again in a moment.':sugSt==='empty'?'Type your suggestion first.':'')+'</p>'+
    '<button class="go" data-x="sug"'+(sugSt==='busy'?' disabled':'')+'>'+(sugSt==='busy'?'Sending…':'Send suggestion')+'</button>'+
    '<p class="sub" style="margin-top:8px;font-size:12px">Sent with '+(auth?'your account and ':'')+'the type of '+dev()+' and browser, to help fix problems.</p></div>';
}
function sugDevice(){
  var ua=navigator.userAgent,os=IOS?'iPhone/iPad':/android/i.test(ua)?'Android':/windows/i.test(ua)?'Windows':/mac/i.test(ua)?'Mac':'Other',
    br=/edg\//i.test(ua)?'Edge':/crios|chrome/i.test(ua)?'Chrome':/fxios|firefox/i.test(ua)?'Firefox':/safari/i.test(ua)?'Safari':'Other';
  return os+' · '+br+' · '+(standalone?'app':'browser')+' · '+innerWidth+'×'+innerHeight+' · '+(document.documentElement.dataset.theme||'auto');
}
function sendSug(){
  var t=sugTx.trim();if(!t){sugSt='empty';drawSettings();var x=$('sugtx');if(x)x.focus();return}
  if(sugSt==='busy')return;sugSt='busy';drawSettings();
  var row={body:t,device:sugDevice()};if(!auth&&sugNm.trim())row.name=sugNm.trim().slice(0,100);
  (auth?fresh().catch(function(){}):Promise.resolve()).then(function(){
    if(auth)row.user_id=auth.uid;
    return sbFetch('/rest/v1/suggestions',{m:'POST',b:row,h:{Prefer:'return=minimal'}});
  }).then(function(){sugSt='sent';sugTx='';sugNm='';drawSettings()},function(){sugSt='err';drawSettings()});
}
function b2d(b){return new Promise(function(ok,no){var r=new FileReader();r.onload=function(){ok(r.result)};r.onerror=no;r.readAsDataURL(b)})}
function d2b(u){var m=/^data:([^;,]*)(;base64)?,(.*)$/.exec(u||''),s=atob(m[3]),a=new Uint8Array(s.length);for(var i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return new Blob([a],{type:m[1]})}
// The backup: every property and the receipt files and photos they use, as JSON.
function buildBackup(){
  var want={},t=iso(new Date());props.forEach(function(p){rcIds(p).forEach(function(id){want[id]=1})});
  // Signed in, files added on other devices are downloaded first, so they're in the backup too.
  return (typeof rcFetchMissing==='function'?rcFetchMissing(Object.keys(want)):Promise.resolve()).then(function(){
  return rcTx('readonly',function(s){return s.getAll()}).catch(function(){return []}).then(function(all){
    return Promise.all((all||[]).filter(function(r){return want[r.id]}).map(function(r){return b2d(r.blob).then(function(u){return {id:r.id,name:r.name,type:r.type,added:r.added,data:u}})}));
  }).then(function(rc){return {t:t,name:'rent-and-reno-backup-'+t+'.json',data:JSON.stringify({app:'nzpt',v:1,exported:t,props:props,receipts:rc})}});
  });
}
function backedUp(t){try{localStorage.setItem(BKEY,t)}catch(e){}bkMsg='';banner()}
function exportBackup(){
  buildBackup().then(function(b){download(b.name,b.data,'application/json');backedUp(b.t)}).catch(function(){bkMsg='Couldn’t make the backup file.';drawSettings()});
}
// Sharing has to start straight from the tap, and building the backup (photos especially) can take too long for the
// phone to still count it as the tap, so the file is made ready as soon as Settings opens (prepShare, from show()).
// Chrome on Android won't share .json files, so it falls back to a .txt with the same contents (Restore takes either).
var shareFile=null,shareT=null,sharePrep=0;
function prepShare(){
  if(!canShareFiles())return;
  var n=++sharePrep;shareFile=null;
  buildBackup().then(function(b){
    if(n!==sharePrep)return;
    var f=new File([b.data],b.name,{type:'application/json'});
    if(!navigator.canShare({files:[f]}))f=new File([b.data],b.name.replace(/\.json$/,'.txt'),{type:'text/plain'});
    if(navigator.canShare({files:[f]})){shareFile=f;shareT=b.t}
  }).catch(function(){});
}
function shareBackup(){
  if(!shareFile){bkMsg='Getting the backup ready. Tap Share backup again in a moment.';drawSettings();prepShare();return}
  navigator.share({files:[shareFile],title:'Rent & Reno backup'}).then(function(){backedUp(shareT)},function(e){
    if(e&&e.name==='AbortError')return;
    bkMsg='Sharing didn’t work on this '+dev()+''+(e&&e.name?' ('+e.name+')':'')+'. Use Download backup instead.';drawSettings();
  });
}
// Whether this browser can share files (most phones can; many desktop browsers can't).
function canShareFiles(){try{return !!(navigator.canShare&&navigator.canShare({files:[new File(['x'],'x.txt',{type:'text/plain'})]}))}catch(e){return false}}
function readBackup(f){
  var rd=new FileReader();
  rd.onload=function(){bkMsg='';try{var d=JSON.parse(rd.result);if(d.app!=='nzpt'||!Array.isArray(d.props))throw 0;d.props=d.props.filter(function(p){return p&&typeof p==='object'}).map(clean);d.receipts=d.receipts||[];bkPend=d}catch(e){bkMsg='That file isn’t a Rent & Reno backup.'}drawSettings()};
  rd.readAsText(f);
}
// Using someone else's shared properties.
function inShared(){return !!(auth&&sync.space&&sync.space!==auth.uid)}
function restore(){
  if(!bkPend||inShared())return;
  var d=bkPend,recs=[];
  d.receipts.forEach(function(r){try{recs.push({id:r.id,name:r.name,type:r.type,added:r.added,blob:d2b(r.data)})}catch(e){}});
  rcTx('readwrite',function(s){s.clear();recs.forEach(function(r){s.put(r)})}).catch(function(){bkMsg='Receipts couldn’t be restored in this browser.'}).then(function(){
    for(var k in RCU)URL.revokeObjectURL(RCU[k]);RCU={};
    props=d.props.map(function(p){return clean(p)});cur=0;bkPend=null;resetCur();isSample=false;save();render();navTab('home');
  });
}
// Installing as an app: Android/desktop Chrome offer an install prompt; iPhone needs Share → Add to Home Screen.
var installEvt=null,IOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
var standalone=navigator.standalone||(window.matchMedia&&matchMedia('(display-mode: standalone)').matches);
function iosHint(){
  try{if(!IOS||standalone||localStorage.getItem('nzpt.ioshint'))return ''}catch(e){return ''}
  return '<div class="card"><b>Add to your home screen</b><p class="sub" style="margin-top:4px">In Safari, tap the Share button, then “Add to Home Screen”. It then opens full screen like an app.</p><button class="edit" data-x="ioshint" style="margin-top:10px">Got it</button></div>';
}
// Ask the browser not to clear this app's data (receipts especially) when the device runs low on space.
var persistAsked=false;
function persist(){if(persistAsked||isSample||!navigator.storage||!navigator.storage.persist)return;persistAsked=true;navigator.storage.persisted().then(function(y){if(!y)return navigator.storage.persist()}).catch(function(){})}
// Settings tab: backup, restore and installing the app.
$('setbody').addEventListener('click',function(e){
  var th=e.target.closest('[data-th]');if(th){setTheme(th.dataset.th);return}
  var ac=e.target.closest('[data-acc]');if(ac){setAccent(ac.dataset.acc);return}
  if(e.target.closest('.hhead h1')){scrTitleTap();return}
  var b=e.target.closest('[data-x]');if(!b)return;
  if(b.dataset.x==='scrcp')scrCopy();
  if(b.dataset.x==='scredge'){document.documentElement.classList.toggle('scredge');scrMsg='';drawSettings()}
  if(b.dataset.x==='bkdl')exportBackup();
  if(b.dataset.x==='bksh')shareBackup();
  if(b.dataset.x==='sug')sendSug();
  if(b.dataset.x==='sugmore'){sugSt='';drawSettings()}
  if(b.dataset.x==='bkok')restore();
  if(b.dataset.x==='tour')openTour();
  if(b.dataset.x==='bkno'){bkPend=null;drawSettings()}
  if(b.dataset.x==='inst'&&installEvt){installEvt.prompt();installEvt=null;banner();drawSettings()}
});
$('setbody').addEventListener('change',function(e){if(e.target.classList.contains('bkin')&&e.target.files[0])readBackup(e.target.files[0])});
// The suggestion text is kept as it's typed, so a redraw of Settings (e.g. a theme change) doesn't lose it.
$('setbody').addEventListener('input',function(e){
  if(e.target.id==='sugnm')sugNm=e.target.value;
  if(e.target.id==='sugtx'){sugTx=e.target.value;if(sugSt==='err'||sugSt==='empty'){sugSt='';var m=$('sugmsg');if(m)m.textContent=''}}
});
