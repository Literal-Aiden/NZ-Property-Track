// Combining two people's (or two browser tabs') changes to the same properties. merge3(base, mine, theirs) compares both
// with the version they started from: what only one side changed is taken from that side, entries added on either side
// are all kept, and one deleted on one side goes unless the other side changed it. Only when both changed the very same
// detail does one win: mine. Used by sync.js (another device) and tabsIn() in data.js (another tab).
// Fields that only make sense together: a change to any of them brings the whole group from that side.
var MGROUPS=[['loan','rate','refix','fixTerm','fixStart','ltype','term','parts'],['value','valueAt'],['kind','amt','wk','n'],['photo']];
function sameAs(a,b){return canon(a)===canon(b)}
function copyOf(x){return x===undefined?x:JSON.parse(JSON.stringify(x))}
// What identifies an entry in a list: its id, else its date (value, loan, and rent histories), else a category's name.
function mkeys(a){
  var n={},m={};
  (a||[]).forEach(function(x){
    var o=x&&typeof x==='object',k=o&&x.id?'i'+x.id:o&&x.d&&x.v!==undefined?'d'+x.d:o&&x.n&&x.b!==undefined?'n'+x.n:'c'+canon(x);
    n[k]=(n[k]||0)+1;m[k+'#'+n[k]]=x;
  });
  return m;
}
function mergeList(b,m,t){
  var B=mkeys(b),M=mkeys(m),T=mkeys(t),out=[],k;
  for(k in M)if(k in T)out.push(merge3(B[k],M[k],T[k]));else if(!(k in B)||!sameAs(B[k],M[k]))out.push(M[k]);
  for(k in T)if(!(k in M)&&(!(k in B)||!sameAs(B[k],T[k])))out.push(T[k]);
  if(out.length&&out.every(function(x){return x&&x.d&&x.v!==undefined}))out.sort(function(x,y){return x.d<y.d?-1:1});
  return out;
}
function merge3(b,m,t){
  if(sameAs(m,b)||sameAs(m,t))return t;
  if(sameAs(t,b))return m;
  if(Array.isArray(m)&&Array.isArray(t))return mergeList(b,m,t);
  if(!m||!t||typeof m!=='object'||typeof t!=='object'||Array.isArray(m)||Array.isArray(t))return m;
  b=b||{};var out={},done={};
  MGROUPS.forEach(function(g){
    var from=g.some(function(k){return !sameAs(m[k],b[k])})?m:t;
    g.forEach(function(k){done[k]=1;if(from[k]!==undefined)out[k]=from[k]});
  });
  Object.keys(Object.assign({},t,m)).forEach(function(k){
    if(done[k])return;var v=merge3(b[k],m[k],t[k]);if(v!==undefined)out[k]=v;
  });
  return out;
}
// Totals worked out from the entries are worked out again after combining.
function retotal(p){syncSpent(p);if(p.type==='potential'&&p.rates!==undefined)p.hold=holdOf(p);return p}
function mergeProp(b,m,t){return retotal(copyOf(merge3(b,m,t)))}
function mergeProps(b,m,t){return mergeList(b,m,t).map(function(p){return retotal(copyOf(p))})}
// Tidies a property from outside this device (sync, a backup): figures must be numbers and the type a known one, so
// nothing in it can run as code on the page or break it. Milestones from before they had ids get one from their order,
// so it's the same on every device.
var NUMKEYS='price legal extra value budget spent loan rate term rent exp mgmt reno rates ins power oth hold months sell beds land tgt amt quote wk bond v b held setup'.split(' ');
function clean(p){
  (function walk(o,key){
    if(Array.isArray(o)){o.forEach(function(x){walk(x,key)});return}
    if(!o||typeof o!=='object')return;
    NUMKEYS.concat(key==='money'?['n']:[]).forEach(function(k){if(k==='ins'&&key==='hh')return;if(typeof o[k]==='string'||o[k]&&typeof o[k]==='object')o[k]=pnum(o[k])});
    for(var k in o)walk(o[k],k);
  })(p,'');
  if(!/^(project|rental|potential)$/.test(p.type))p.type='rental';
  ['addr','sub'].forEach(function(k){p[k]=String(p[k]==null?'':p[k])});
  ['items','money','tasks','parts','cats','pics','hhDocs','comps','vals','loans','rents'].forEach(function(k){if(p[k]!==undefined&&!Array.isArray(p[k]))delete p[k]});
  if(p.pics)p.pics=p.pics.filter(function(x){return x&&/^(before|during|after)$/.test(x.stage)});
  return taskIds(p);
}
function taskIds(p){(p.tasks||[]).forEach(function(t,i){if(!t.id)t.id='t'+i});return p}
// The property as it is now: syncing or another tab can replace it with a combined copy while a file is being read or an
// Undo message is up, so anything finishing later looks it up again.
function live(p){var i=p&&p.id?pidx(p.id):-1;return i>=0?props[i]:p}
