const express=require('express'),http=require('http'),{Server}=require('socket.io'),store=require('./store'),crypto=require('crypto'),SKINS=require('./public/skins.js');
const MAP=require('./public/map.js'),RANGE=require('./public/range.js');
const app=express();app.use(express.static('public'));
const srv=http.createServer(app),io=new Server(srv);
const PORT=process.env.PORT||3000,MIN=+process.env.MIN_PLAYERS||2,MAXP=10,WIN=7;
const W={pistol:{dmg:25,rate:300,price:0},rifle:{dmg:30,rate:100,price:2700},sniper:{dmg:100,rate:1200,price:4750}};
const wbOf=m=>m.walls.map(w=>({mn:[w.x-w.w/2,0,w.z-w.d/2],mx:[w.x+w.w/2,w.h,w.z+w.d/2]})),GP={he:300,fl:200},rs=p=>{p.weapon='pistol';p.primary=null;p.he=0;p.fl=0};
const rooms=[],online={};let nid=1;
const clean=s=>String(s||'').trim(),pub=a=>({name:a.name,gold:a.gold,elo:a.elo,skins:a.skins,equip:a.equip,admin:!!a.admin});
const hash=(pw,salt)=>crypto.scryptSync(pw,salt,32).toString('hex');
const pwOk=(a,pw)=>{const x=Buffer.from(hash(pw,a.salt),'hex'),y=Buffer.from(a.hash,'hex');return x.length===y.length&&crypto.timingSafeEqual(x,y)};
function save(a){store.put(a).catch(console.error);const o=online[a.login];if(o)o.sock.emit('acc',pub(a))}
const all=r=>Object.values(r.players),now=()=>Date.now(),cnt=(r,t)=>all(r).filter(p=>p.team===t).length;
function rayBox(o,d,mn,mx){let t0=0,t1=1e9;for(let i=0;i<3;i++){if(Math.abs(d[i])<1e-9){if(o[i]<mn[i]||o[i]>mx[i])return null}else{let a=(mn[i]-o[i])/d[i],b=(mx[i]-o[i])/d[i];if(a>b)[a,b]=[b,a];t0=Math.max(t0,a);t1=Math.min(t1,b);if(t0>t1)return null}}return t0}
const msg=(r,t)=>io.to(r.n).emit('msg',t);
const setPh=(r,ph,ms)=>{r.ph=ph;r.end=now()+ms};
function newRoom(mode){const map=mode==='range'?RANGE:MAP,r={map,WB:wbOf(map),gr:[],tg:mode==='range'?RANGE.targets.map((t,i)=>({i,x:t.x,x0:t.x,z:t.z,a:t.a||0,sp:t.sp||0,hp:100,alive:true,rs:0})):null,n:'r'+nid++,mode,players:{},sc:{T:0,CT:0},round:0,bomb:null};setPh(r,'wait',3000);rooms.push(r);return r}
function startRound(r){r.round++;r.bomb=null;for(const p of all(r)){if(!p.alive)rs(p);p.alive=true;p.hp=100;p.use=false;p.useT=0;p.x=(Math.random()-.5)*24;p.z=r.map.spawn[p.team].z;p.ls=now()}setPh(r,'freeze',5000);msg(r,'Раунд '+r.round+'. Закупка')}
function endRound(r,win,why){r.sc[win]++;for(const p of all(r))p.money=Math.min(16000,p.money+(p.team===win?3000:1900));setPh(r,'end',4000);msg(r,why+'. Раунд за '+win)}
function nearSite(p,r){for(const k in r.map.sites){const s=r.map.sites[k];if(Math.hypot(p.x-s.x,p.z-s.z)<s.r)return k}return null}
function tick(r){const t=now();if(r.mode==='range')rangeUpd(r,t);grUpd(r);
 if(r.mode!=='range'&&r.ph!=='wait'&&(!cnt(r,'T')||!cnt(r,'CT'))){r.sc={T:0,CT:0};r.round=0;setPh(r,'wait',3000)}
 if(r.ph==='wait'){if(t>=r.end&&all(r).length>=MIN&&cnt(r,'T')&&cnt(r,'CT')){for(const p of all(r)){p.money=800;rs(p)}startRound(r)}}
 else if(r.ph==='freeze'){if(t>=r.end)setPh(r,'live',90000)}
 else if(r.ph==='live'){
  for(const p of all(r)){
   if(!p.alive||!p.use){p.useT=0;continue}
   if(p.team==='T'&&!r.bomb){if(nearSite(p,r)){p.useT=p.useT||t;if(t-p.useT>=3000){r.bomb={x:p.x,z:p.z,at:t+35000};p.useT=0;msg(r,'Бомба установлена на '+nearSite(p,r))}}else p.useT=0}
   else if(p.team==='CT'&&r.bomb&&Math.hypot(p.x-r.bomb.x,p.z-r.bomb.z)<3){p.useT=p.useT||t;if(t-p.useT>=5000){endRound(r,'CT','Бомба обезврежена');break}}
   else p.useT=0}
  if(r.ph==='live'&&r.mode!=='range'){
   const a=x=>all(r).filter(p=>p.team===x&&p.alive).length;
   if(r.bomb&&t>=r.bomb.at)endRound(r,'T','Бомба взорвалась');
   else if(!a('CT'))endRound(r,'T','CT уничтожены');
   else if(!a('T')&&!r.bomb)endRound(r,'CT','T уничтожены');
   else if(t>=r.end&&!r.bomb)endRound(r,'CT','Время вышло')}}
 else if(r.ph==='end'&&t>=r.end){
  if(r.sc.T>=WIN||r.sc.CT>=WIN){const win=r.sc.T>=WIN?'T':'CT';
   if(r.mode==='ranked')for(const p of all(r)){const a=p.acc;a.elo=Math.max(0,a.elo+(p.team===win?25:-20));if(p.team===win)a.gold+=10;save(a)}
   io.to(r.n).emit('over',{win});r.sc={T:0,CT:0};r.round=0;for(const p of all(r)){p.alive=false;rs(p)}setPh(r,'wait',8000)}
  else startRound(r)}
 io.to(r.n).emit('snap',{ph:r.ph,left:Math.max(0,(r.bomb&&r.ph==='live'?r.bomb.at:r.end)-t),sc:r.sc,round:r.round,bomb:r.bomb&&{x:r.bomb.x,z:r.bomb.z},mode:r.mode,gr:r.gr.map(g=>({t:g.t,x:g.x,y:g.y,z:g.z})),tg:r.tg&&r.tg.map(q=>({x:q.x,z:q.z,hp:q.hp,alive:q.alive})),
  pl:all(r).map(p=>({id:p.id,name:p.name,team:p.team,x:p.x,z:p.z,yaw:p.yaw,alive:p.alive,w:p.weapon}))});
 for(const p of all(r))p.sock.emit('me',{hp:p.hp,money:p.money,weapon:p.weapon,primary:p.primary,he:p.he,fl:p.fl,alive:p.alive,team:p.team,prog:p.useT?Math.min(1,(t-p.useT)/(p.team==='T'?3000:5000)):0})}

function hurt(r,p,q,dmg,head){q.hp-=dmg;const k=q.hp<=0;if(q!==p)p.sock.emit('hit',{d:dmg,h:head,k});
 if(k){q.hp=0;q.alive=false;if(q.sock){if(q!==p)p.money=Math.min(16000,p.money+300);io.to(r.n).emit('kill',{k:p.name,v:q.name,w:p.weapon,h:head})}else q.rs=now()+2000}}
function rangeUpd(r,t){r.ph='live';r.end=t+6e7;for(const p of all(r)){p.money=99999;if(!p.alive){p.alive=true;p.hp=100;p.x=0;p.z=r.map.spawn.T.z}}
 for(const q of r.tg){if(q.a)q.x=q.x0+Math.sin(t/1000*q.sp)*q.a;if(!q.alive&&t>=q.rs){q.alive=true;q.hp=100}}}
function grUpd(r){const t=now();for(let k=r.gr.length-1;k>=0;k--){const g=r.gr[k];
 for(let s=0;s<2;s++){g.vy-=9.8*.025;g.x+=g.vx*.025;g.y+=g.vy*.025;g.z+=g.vz*.025;
  for(const b of r.WB){if(g.x>b.mn[0]&&g.x<b.mx[0]&&g.z>b.mn[2]&&g.z<b.mx[2]&&g.y<b.mx[1]){
   const dx=Math.min(g.x-b.mn[0],b.mx[0]-g.x),dz=Math.min(g.z-b.mn[2],b.mx[2]-g.z),dy=b.mx[1]-g.y;
   if(dy<dx&&dy<dz){g.y=b.mx[1];g.vy=Math.abs(g.vy)*.4;g.vx*=.7;g.vz*=.7}
   else if(dx<dz){g.x+=g.x>(b.mn[0]+b.mx[0])/2?dx:-dx;g.vx*=-.5}else{g.z+=g.z>(b.mn[2]+b.mx[2])/2?dz:-dz;g.vz*=-.5}}}
  if(g.y<.1){g.y=.1;g.vy=Math.abs(g.vy)*.4;g.vx*=.7;g.vz*=.7}
  const S=r.map.size-.3;if(Math.abs(g.x)>S){g.x=Math.sign(g.x)*S;g.vx*=-.5}if(Math.abs(g.z)>S){g.z=Math.sign(g.z)*S;g.vz*=-.5}}
 if(t>=g.at){r.gr.splice(k,1);boom(r,g)}}}
function boom(r,g){const o=g.o,hs=Math.hypot;io.to(r.n).emit('boom',{t:g.t,x:g.x,y:g.y,z:g.z});
 const los=(x,y,z)=>{const d=[x-g.x,y-g.y,z-g.z],L=hs(...d)||1,u=d.map(v=>v/L);return !r.WB.some(b=>{const k=rayBox([g.x,g.y+.2,g.z],u,b.mn,b.mx);return k!==null&&k<L})};
 if(g.t==='he'){const R=8;for(const q of [...all(r).filter(q=>q.alive),...(r.tg||[]).filter(q=>q.alive)]){const d=hs(q.x-g.x,1-g.y,q.z-g.z);if(d<R&&los(q.x,1,q.z)&&(q===o||!q.sock||q.team!==o.team))hurt(r,o,q,Math.round(100*(1-d/R)),false)}}
 else for(const q of all(r)){if(!q.alive)continue;const d=hs(q.x-g.x,1.6-g.y,q.z-g.z);if(d>35||!los(q.x,1.6,q.z))continue;
  const v=[-Math.sin(q.yaw)*Math.cos(q.pitch),Math.sin(q.pitch),-Math.cos(q.yaw)*Math.cos(q.pitch)],u=[g.x-q.x,g.y-1.6,g.z-q.z].map(x=>x/(d||1)),dot=v[0]*u[0]+v[1]*u[1]+v[2]*u[2];
  q.sock.emit('flash',Math.round(4200*Math.max(.12,dot)*(1-d/35)))}}
setInterval(()=>rooms.forEach(tick),50);
io.on('connection',socket=>{let room=null,p=null,acc=null,tries=0;
 const H=(ev,f)=>socket.on(ev,async(d,cb)=>{cb=typeof cb==='function'?cb:()=>{};try{cb((await f(d))||{ok:true})}catch(e){console.error(e);cb({err:'Ошибка сервера'})}});
 const enter=async a=>{const o=online[a.login];if(o){a=o.acc;if(o.sock!==socket){o.sock.emit('msg','Вход с другого устройства');o.sock.disconnect()}}
  online[a.login]={sock:socket,acc:a};acc=a;a.token=a.token||crypto.randomBytes(24).toString('hex');await store.put(a);return{ok:true,token:a.token,acc:pub(a)}};
 H('register',async d=>{d=d||{};const login=clean(d.login),pw=String(d.pw||'');
  if(!/^[A-Za-z0-9_]{3,16}$/.test(login))return{err:'Логин: 3–16 символов, латиница, цифры, _'};
  if(pw.length<6)return{err:'Пароль не короче 6 символов'};
  if(await store.get(login.toLowerCase()))return{err:'Логин занят'};
  const salt=crypto.randomBytes(16).toString('hex');
  return enter({login:login.toLowerCase(),name:login,salt,hash:hash(pw,salt),gold:0,elo:1000,skins:[],equip:{},admin:false})});
 H('login',async d=>{if(++tries>10)return{err:'Слишком много попыток'};d=d||{};const a=await store.get(clean(d.login).toLowerCase());
  if(!a||!pwOk(a,String(d.pw||'')))return{err:'Неверный логин или пароль'};return enter(a)});
 H('resume',async d=>{const a=d&&d.token&&await store.byToken(String(d.token));return a?enter(a):{err:'Сессия истекла'}});
 H('lb',async()=>({ok:true,rows:await store.top()}));
 H('buySkin',async id=>{const s=SKINS[id];if(!acc||!s)return{err:'Нет такого скина'};if(acc.skins.includes(id))return{err:'Уже куплено'};if(acc.gold<s.price)return{err:'Не хватает голды'};acc.gold-=s.price;acc.skins.push(id);save(acc)});
 H('equip',async d=>{if(!acc||!d||!W[d.w])return{err:'Ошибка'};if(d.id&&(!SKINS[d.id]||SKINS[d.id].w!==d.w||!acc.skins.includes(d.id)))return{err:'Скин недоступен'};if(d.id)acc.equip[d.w]=d.id;else delete acc.equip[d.w];save(acc)});
 H('admin',async d=>{if(!acc||!acc.admin||!d)return{err:'Нет доступа'};const login=clean(d.login).toLowerCase(),o=online[login],a=(o&&o.acc)||await store.get(login);if(!a)return{err:'Игрок не найден'};
  if(d.act==='gold'){const n=Math.trunc(+d.amount);if(!isFinite(n))return{err:'Неверная сумма'};a.gold=Math.max(0,a.gold+n)}
  else if(d.act==='skin'&&SKINS[d.skin]){const i=a.skins.indexOf(d.skin),w=SKINS[d.skin].w;if(d.take){if(i>=0)a.skins.splice(i,1);if(a.equip[w]===d.skin)delete a.equip[w]}else if(i<0)a.skins.push(d.skin)}
  else return{err:'Неверная команда'};save(a)});
 
 const leave=()=>{if(!room)return;delete room.players[socket.id];socket.leave(room.n);if(!all(room).length)rooms.splice(rooms.indexOf(room),1);room=null;p=null};socket.on('leave',leave);
 socket.on('queue',d=>{if(room||!acc)return;d=d||{};const name=acc.name,mode=d.mode==='ranked'?'ranked':d.mode==='range'?'range':'quick',elo=acc.elo,side=d.side==='T'||d.side==='CT'?d.side:'';
  const avg=r=>all(r).reduce((s,q)=>s+q.acc.elo,0)/(all(r).length||1),oth=s=>s==='T'?'CT':'T',okS=(r,s)=>cnt(r,s)<=cnt(r,oth(s))&&cnt(r,s)<MAXP/2;
  const fit=r=>r.mode===mode&&all(r).length<MAXP&&(mode==='quick'||Math.abs(avg(r)-elo)<400);
  room=mode==='range'?newRoom('range'):rooms.find(r=>fit(r)&&(!side||okS(r,side)))||rooms.find(fit)||newRoom(mode);
  let team=side&&okS(room,side)?side:cnt(room,'T')<=cnt(room,'CT')?'T':'CT';if(mode==='range')team='T';
  if(side&&team!==side)socket.emit('msg','Сторона '+side+' заполнена. Вы за '+team);
  p=room.players[socket.id]={id:socket.id,sock:socket,acc,name,team,x:0,z:room.map.spawn[team].z,yaw:0,pitch:0,hp:100,alive:false,money:800,weapon:'pistol',primary:null,he:0,fl:0,last:0,use:false,useT:0,ls:now()};
  socket.join(room.n);socket.emit('joined',{id:socket.id,mode,elo,team})});
 socket.on('state',s=>{if(!p||!s)return;p.yaw=+s.yaw||0;p.pitch=+s.pitch||0;if(!p.alive||room.ph!=='live')return;
  const t=now(),dt=Math.min((t-p.ls)/1000,.5);p.ls=t;const x=+s.x,z=+s.z;
  if(!isFinite(x)||!isFinite(z)||Math.abs(x)>room.map.size||Math.abs(z)>room.map.size||Math.hypot(x-p.x,z-p.z)>8*dt+.5)return;
  if(room.map.walls.some(w=>Math.abs(x-w.x)<w.w/2+.3&&Math.abs(z-w.z)<w.d/2+.3))return;p.x=x;p.z=z});
 socket.on('use',v=>{if(p)p.use=!!v});
 socket.on('buy',w=>{if(!p||!p.alive||!(room.ph==='freeze'||room.mode==='range'))return;const pr=W[w]?W[w].price:GP[w];if(pr===undefined||p.money<pr)return;
  if(GP[w]){if(p[w])return;p[w]=1;p.money-=pr;p.weapon=w}else if(w!=='pistol'){p.primary=w;p.money-=pr;p.weapon=w}});
 socket.on('sw',k=>{if(!p||!p.alive)return;const w=k==='primary'?p.primary:k==='pistol'?'pistol':(k==='he'||k==='fl')&&p[k]?k:null;if(w)p.weapon=w});
 socket.on('throw',d=>{if(!p||!p.alive||room.ph!=='live'||!d||!Array.isArray(d.dir))return;const k=p.weapon;if(k!=='he'&&k!=='fl'||!p[k])return;
  const l=Math.hypot(...d.dir)||1,v=d.dir.map(x=>(+x||0)/l);room.gr.push({t:k,o:p,x:p.x,y:1.6,z:p.z,vx:v[0]*15,vy:v[1]*15+2,vz:v[2]*15,at:now()+(k==='he'?1800:1400)});
  if(room.mode!=='range'){p[k]=0;p.weapon=p.primary||'pistol'}});
 socket.on('shoot',d=>{if(!p||!p.alive||room.ph!=='live'||!d||!Array.isArray(d.dir))return;const wp=W[p.weapon],t=now();if(!wp||t-p.last<wp.rate*.9)return;p.last=t;
  const l=Math.hypot(...d.dir)||1,dir=d.dir.map(v=>(+v||0)/l),o=[p.x,1.6,p.z];let best=60,hit=null,head=false;
  for(const b of room.WB){const k=rayBox(o,dir,b.mn,b.mx);if(k!==null&&k<best)best=k}
  for(const q of all(room).filter(q=>q.team!==p.team&&q.alive).concat(room.tg?room.tg.filter(q=>q.alive):[])){
   const th=rayBox(o,dir,[q.x-.2,1.5,q.z-.2],[q.x+.2,1.9,q.z+.2]),tb=rayBox(o,dir,[q.x-.4,0,q.z-.4],[q.x+.4,1.5,q.z+.4]),k=th!==null?th:tb;
   if(k!==null&&k<best){best=k;hit=q;head=th!==null}}
  io.to(room.n).emit('tracer',{o,d:dir,t:best});
  if(hit)hurt(room,p,hit,Math.round(wp.dmg*(head?2.5:1)),head)});
 socket.on('disconnect',()=>{if(acc&&online[acc.login]&&online[acc.login].sock===socket)delete online[acc.login];leave()})});
process.on('SIGTERM',()=>{io.emit('msg','Сервер обновляется, подождите…');setTimeout(()=>process.exit(0),1500)});
(async()=>{await store.init();const L=(process.env.ADMIN_LOGIN||'').toLowerCase(),PW=process.env.ADMIN_PASSWORD;
 if(L&&PW){const a=(await store.get(L))||{login:L,name:process.env.ADMIN_LOGIN,gold:0,elo:1000,skins:[],equip:{}};a.salt=crypto.randomBytes(16).toString('hex');a.hash=hash(PW,a.salt);a.admin=true;await store.put(a);console.log('Админ:',L)}
 srv.listen(PORT,()=>console.log('Arena on :'+PORT))})();
