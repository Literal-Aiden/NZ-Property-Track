// Sharing with a team or partner (supabase/schema.sql, Sharing). A portfolio belongs to its owner; the owner invites people by
// email from Settings, and once someone signs in with that email and joins, their devices sync the owner's properties
// instead of their own (space() in sync.js), and both see and change the same ones. Their own properties stay in their
// account and come back if they leave or are removed. One shared portfolio per person, and no joining one while others
// share yours.
// Each sync starts with teamCheck(): the server's team_info() says which portfolio to use, who's in it, and any invites
// waiting. When the portfolio changes, everything on this device is swapped for the new one's properties (sync.replace,
// handled in pull()). Kept in sync.team so the card shows offline too.
var teamMsg='',teamInfo='',teamArm=null,teamArmT=null,teamInv='',teamBusy=false,teamJoin=null;
function team(){return (sync&&sync.team)||null}
function shared(){var t=team();return !!(auth&&t&&(t.space!==auth.uid||t.members.length))}
function teamCheck(){
  return sbFetch('/rest/v1/rpc/team_info',{m:'POST',b:{}}).then(function(t){
    if(!t||!t.space)return;
    var was=sync.space;
    if(!was){
      // First sync on this version, or a first sign-in. Already in a shared portfolio: this device's properties are
      // the person's own, so send them to their own account first, then show the shared one.
      if(t.space!==auth.uid)return toOwn().then(function(){sync={uid:auth.uid,space:t.space,sent:{},replace:true,team:t};jset(SKEY,sync)});
      sync.space=t.space;
    }else if(was!==t.space){
      // Joined, left, or removed: start this portfolio's sync afresh and swap what's on screen when it arrives.
      var fromOwn=was===auth.uid;
      return (fromOwn?toOwn():Promise.resolve()).then(function(){sync={uid:auth.uid,space:t.space,sent:{},replace:true,team:t};jset(SKEY,sync);drawTeam()});
    }
    sync.team=t;jset(SKEY,sync);drawTeam();invNote();
  });
}
// Before leaving your own portfolio: anything changed here and not yet sent goes to your own account.
function toOwn(){
  if(isSample)return Promise.resolve();
  var keep=sync.space;sync.space=auth.uid;
  return Promise.resolve().then(push).catch(function(){}).then(function(){sync.space=keep});
}
// Settings card, shown when signed in.
function teamCard(){
  if(!auth)return '';
  var t=team(),me=auth.email||'',h='<div class="card" id="team">';
  if(!t)return h+hd('users','Share with your team')+'<p class="sub" style="margin-top:4px">Checking who you share with…</p></div>';
  var member=t.space!==auth.uid,owner=member?t.owner_email:me;
  function arm(k,label,armed){return '<button class="edit'+(armed?' del':'')+'" data-tm="'+k+'">'+(teamArm===k?armed:label)+'</button>'}
  function row(e,right){return '<div class="tmrow">'+ic('users')+'<span>'+esc(e)+'</span>'+right+'</div>'}
  // Invites waiting for this person.
  var inv=(t.invites||[]).map(function(v){
    var blocked=!member&&t.members.length;
    return '<div class="tminv"><p><b>'+esc(v.email)+'</b> invited you to share their properties.</p>'+
      (blocked?'<p class="sub">To join, first remove the people you share your own properties with.</p>'
      :teamJoin===v.owner?'<p class="sub">This '+dev()+' will show '+esc(v.email)+'’s properties instead of '+(member?'the ones you share now':'yours')+'. '+(member?'':'Yours stay in your account and come back if you leave. ')+'</p><div class="btns"><button class="go" data-tm="join" data-o="'+v.owner+'"'+(teamBusy?' disabled':'')+'>'+(teamBusy?'Joining…':'Join')+'</button><button class="go ghost" data-tm="joinno">Cancel</button></div>'
      :member?'<p class="sub">To join, leave the properties you share now first.</p>'
      :'<div class="btns"><button class="go" data-tm="joinask" data-o="'+v.owner+'">See what joining does</button><button class="go ghost" data-tm="decline" data-o="'+v.owner+'">Not now</button></div>')+'</div>';
  }).join('');
  if(member){
    h+=hd('users','Shared properties')+inv+'<p class="sub" style="margin-top:4px">You’re using <b>'+esc(owner)+'</b>’s properties. Everyone here sees the same properties, and changes show up for everyone.</p>'+
      '<div class="tmlist">'+row(owner,'<span class="sub">Owner</span>')+t.members.map(function(m){return row(m.email,m.id===auth.uid?'<span class="sub">You</span>':'')}).join('')+'</div>'+
      '<p class="sub" style="margin-top:8px">Only '+esc(owner)+' can invite or remove people.</p>'+
      '<div class="btns">'+arm('leave','Leave','Tap again to leave')+'</div><p class="sub" style="margin-top:6px">If you leave, your own properties come back on this '+dev()+'.</p>';
  }else{
    h+=hd('users','Share with your team')+inv+'<p class="sub" style="margin-top:4px">Invite a partner or team member to see and edit your properties. They sign in with their own email, and changes show up for everyone.</p>';
    if(t.members.length||t.invited.length)h+='<div class="tmlist">'+
      t.members.map(function(m){return row(m.email,arm('rm:'+m.id,'Remove','Tap again'))}).join('')+
      t.invited.map(function(e){return row(e,'<span class="sub">Invited</span>'+arm('cx:'+e,'Cancel','Tap again'))}).join('')+'</div>';
    h+='<label for="tminv" style="display:block;margin-top:12px">Their email</label><div class="tmadd"><input id="tminv" type="email" inputmode="email" autocomplete="off" placeholder="name@example.com" value="'+esc(teamInv)+'"><button class="go" data-tm="invite"'+(teamBusy?' disabled':'')+'>Invite</button></div>';
  }
  if(teamMsg)h+='<p class="sub neg" style="margin-top:6px">'+esc(teamMsg)+'</p>';
  if(teamInfo)h+='<p class="sub" style="margin-top:6px"><b>'+teamInfo+'</b></p>';
  return h+'</div>';
}
function drawTeam(){var c=$('team'),a=document.activeElement;if(c&&!(c.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)))c.outerHTML=teamCard()}
function teamErr(e){teamBusy=false;teamMsg=e&&e.status===0?'Couldn’t reach the sync service. Check your connection.':(e&&e.msg)||'That didn’t work. Try again.';drawTeam()}
function invite(){
  var e=teamInv.trim().toLowerCase();teamMsg='';teamInfo='';
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)){teamMsg='Enter their email address.';drawTeam();return}
  if(e===(auth.email||'').toLowerCase()){teamMsg='That’s your own email.';drawTeam();return}
  teamBusy=true;drawTeam();
  fresh().then(function(){return sbFetch('/rest/v1/invites',{m:'POST',h:{Prefer:'return=minimal,resolution=ignore-duplicates'},b:{email:e}})}).then(function(){
    teamBusy=false;teamInv='';
    teamInfo='Invited. Ask them to open Rent & Reno at <a href="'+esc(appUrl())+'" style="color:var(--acc)">'+esc(appUrl().replace(/^https?:\/\//,''))+'</a> and sign in with '+esc(e)+'. The invite shows in their Settings.';
    syncNow();
  },teamErr);
}
function appUrl(){return location.origin+location.pathname}
function teamAct(k,o){
  teamMsg='';teamInfo='';
  if(k==='invite')return invite();
  if(k==='joinask'){teamJoin=o;drawTeam();return}
  if(k==='joinno'){teamJoin=null;drawTeam();return}
  if(k==='decline'){fresh().then(function(){return sbFetch('/rest/v1/rpc/decline_invite',{m:'POST',b:{o:o}})}).then(syncNow,teamErr);return}
  if(k==='join'){
    teamBusy=true;drawTeam();
    // Send this device's own changes first, so nothing is left behind when the shared properties replace them.
    fresh().then(toOwn).then(function(){return sbFetch('/rest/v1/rpc/accept_invite',{m:'POST',b:{o:o}})}).then(function(){teamBusy=false;teamJoin=null;syncNow()},teamErr);
    return;
  }
  // Two-tap actions: Leave, Remove a member, Cancel an invite.
  if(teamArm!==k){teamArm=k;clearTimeout(teamArmT);teamArmT=setTimeout(function(){teamArm=null;drawTeam()},4000);drawTeam();return}
  teamArm=null;clearTimeout(teamArmT);
  var req=k==='leave'?sbFetch('/rest/v1/shares?member=eq.'+auth.uid,{m:'DELETE'})
    :k.indexOf('rm:')===0?sbFetch('/rest/v1/shares?member=eq.'+k.slice(3),{m:'DELETE'})
    :sbFetch('/rest/v1/invites?email=eq.'+encodeURIComponent(k.slice(3)),{m:'DELETE'});
  fresh().then(function(){return req}).then(syncNow,teamErr);
}
$('setbody').addEventListener('click',function(e){var b=e.target.closest('#team [data-tm]');if(b&&!b.disabled)teamAct(b.dataset.tm,b.dataset.o)});
$('setbody').addEventListener('input',function(e){if(e.target.id==='tminv'){teamInv=e.target.value;if(teamMsg){teamMsg='';}}});
$('setbody').addEventListener('keydown',function(e){if(e.key==='Enter'&&e.target.id==='tminv'){e.preventDefault();e.target.blur();invite()}});
// Home: a note when someone has invited you.
function invNote(){var n=$('invnote');if(n)n.outerHTML=invNoteHtml()}
function invNoteHtml(){
  var t=team(),v=auth&&t&&t.invites&&t.invites[0];
  return v?'<div class="note offnote" id="invnote">'+ic('users')+'<span><b>'+esc(v.email)+'</b> invited you to share their properties. <a href="#" data-x="invgo">See invite</a></span></div>':'<div id="invnote" hidden></div>';
}
document.addEventListener('click',function(e){var a=e.target.closest('[data-x="invgo"]');if(!a)return;e.preventDefault();navTab('setbody');setTimeout(function(){var c=$('team');if(c)c.scrollIntoView({block:'start',behavior:'smooth'})},80)});
// Property page: who changed it last, on a shared portfolio.
function byLine(p){
  var b=shared()&&p&&p.id&&sync.by&&sync.by[p.id];if(!b)return '';
  var me=b.e===auth.email;
  return '<p class="sub byl">Last changed by '+(me?'you':esc(b.e))+' · '+fmtD(b.t.slice(0,10))+'</p>';
}
