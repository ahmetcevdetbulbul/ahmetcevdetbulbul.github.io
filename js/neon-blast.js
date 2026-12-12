(function(){
"use strict";

/* ============ DATA ============ */
var WORLDS={
 kryos:{name:"Kryos",icon:"❄",col:"#22d3ee",bg:"#06122a",
  desc:"A frozen ice world and the first stop of the campaign. Neon-geometric guardians patrol the ice fields.",
  list:["Ice fields freeze enemies — frozen foes take extra damage","Frost-field hazard zones appear in boss fights","Home of Hexacore Sentinel, Polygon Shifter, Swarm Commander, Prism Warden and the ice bosses"],
  mod:"Ice patches slow anything inside them."},
 emberfall:{name:"Emberfall",icon:"🔥",col:"#fb923c",bg:"#1d0a06",
  desc:"A volcanic planet where the ground itself is a weapon. Lava pools are telegraphed — then they burn.",
  list:["Lava pools ignite enemies (and you, if you stand in them)","Ember-tipped weapons burn; burning stacks with frozen for a shatter","Molten Titan, Cinder Stalker, Cinder Phoenix and Forge Warden live here"],
  mod:"Lava pools drop periodically and ignite what they touch."},
 voidreach:{name:"Voidreach",icon:"🌀",col:"#a855f7",bg:"#0d0520",
  desc:"The edge of reality. Gravity wells open and drag everything toward them while the light fades.",
  list:["Gravity wells pull ships and enemies toward their centre","Soft darkness limits what you can see during certain bosses","Gravity Devourer, Rift Twins and Eclipse Sentinel hunt here"],
  mod:"Gravity wells tug you (and the swarm) toward the centre."}
};
var BOSSES=[
 {n:"Hexacore Sentinel",p:"Kryos",c:"#22d3ee",s:"hex",m:"A rotating hexagonal fortress that fires in telegraphed bursts. Hit it while its core is open.",w:"Weakness: Ember"},
 {n:"Glacier Colossus",p:"Kryos",c:"#7dd3fc",s:"tri",m:"A slow ice titan that spawns frost fields under your ship. Keep moving.",w:"Weakness: Ember"},
 {n:"Molten Titan",p:"Emberfall",c:"#fb923c",s:"dia",m:"Smashes the ground and leaves lava pools. Bigger the lower its health gets.",w:"Weakness: Frost"},
 {n:"Cinder Phoenix",p:"Emberfall",c:"#facc15",s:"star",m:"When it falls, an ember egg remains. Fail to break it and the phoenix is reborn.",w:"Weakness: Frost"},
 {n:"Rift Twins",p:"Voidreach",c:"#a855f7",s:"dia",m:"Two bosses, two health bars. Kill one and the other revives it within 8 seconds.",w:"Weakness: Gravity"},
 {n:"Eclipse Sentinel",p:"Voidreach",c:"#6366f1",s:"hex",m:"Dims the arena into soft darkness. Trust your range circle.",w:"Weakness: Gravity"}
];
var WEAPONS={
 cannon:{col:"#facc15",rate:.28,dmg:1,speed:520,n:1,spread:0},
 zapper:{col:"#22d3ee",rate:.5,dmg:1.6,speed:0,n:1,spread:0,hit:true},
 rockets:{col:"#fb923c",rate:.85,dmg:2.2,speed:340,n:1,spread:0,aoe:60},
 bsg:{col:"#ec4899",rate:.7,dmg:.9,speed:480,n:5,spread:.9}
};
var UPGRADES=[
 {k:"dmg",e:"💥",n:"Damage +25%",d:"Hit harder"},
 {k:"rate",e:"⚡",n:"Fire rate +20%",d:"Shoot faster"},
 {k:"range",e:"🎯",n:"Range +15%",d:"Longer reach"},
 {k:"hp",e:"❤️",n:"Repair +40%",d:"Heal your hull"},
 {k:"shield",e:"🛡️",n:"Orbit shield",d:"Orbs hurt on contact"},
 {k:"magnet",e:"🧲",n:"Coin magnet",d:"Pull coins from afar"}
];

/* ============ DOM ============ */
var $=function(i){return document.getElementById(i)};
var stage=$("stage"),cv=$("game"),ctx=cv.getContext("2d");
var hpFill=$("hpFill"),scoreEl=$("score"),coinsEl=$("coins"),lvlEl=$("lvl"),toast=$("toast"),
 bossbar=$("bossbar"),bossFill=$("bossFill"),bossName=$("bossName"),
 startOv=$("startOv"),overOv=$("overOv"),upOv=$("upOv"),cardsEl=$("cards"),overTxt=$("overTxt"),muteBtn=$("muteBtn");

var reduce=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
var W=0,H=0,DPR=1;
function resize(){
 var r=stage.getBoundingClientRect();DPR=Math.min(window.devicePixelRatio||1,2);
 W=r.width;H=r.height;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);
 if(S&&S.player){S.player.x=Math.min(Math.max(S.player.x,20),W-20);S.player.y=Math.min(Math.max(S.player.y,20),H-20)}
}

/* ============ SPRITES (Void pack by Foozle, CC0 — same art as the game) ============ */
var BASE="assets/neon-blast/ships/",IMG={};
function load(n){var i=new Image();i.src=BASE+n+".png";IMG[n]=i;return i}
var ENGINES=[
 {id:"base",n:"Base Engine",d:"Standard-issue thruster — reliable, unremarkable",f:3},
 {id:"burst",n:"Burst Engine",d:"Sharper exhaust flare, quicker throttle response",f:7},
 {id:"big_pulse",n:"Big Pulse Engine",d:"Twin pulse cores — a heavier, brighter burn",f:4},
 {id:"supercharged",n:"Supercharged Engine",d:"The hottest engine in the yard",f:4}];
var WEAPON_SPR={cannon:"auto_cannon",zapper:"zapper",rockets:"rockets",bsg:"big_space_gun"};
var WEAPON_INFO=[
 {k:"cannon",n:"Auto Cannon",d:"Starter mount — one steady yellow shot"},
 {k:"zapper",n:"Zapper",d:"Cyan arc that chills what it touches"},
 {k:"rockets",n:"Rockets",d:"Slow, heavy, explosive"},
 {k:"bsg",n:"Big Space Gun",d:"Five-way spread, wide coverage"}];
var SHIELDS=[
 {id:"none",n:"No Shield",d:"Fly bare. Brave.",f:0},
 {id:"front",n:"Front Shield",d:"A tight bubble over the nose",f:10},
 {id:"front_side",n:"Front & Side",d:"Wraps the wings as well",f:6},
 {id:"round",n:"Round Shield",d:"A full bubble around the hull",f:12},
 {id:"invincibility",n:"Invincibility",d:"The sturdiest field in the yard",f:10}];
var loadout={engine:0,shield:0};
["ship_base_full"].forEach(load);
ENGINES.forEach(function(e){load("ship_engine_"+e.id);load("ship_engine_"+e.id+"_idle")});
for(var wk in WEAPON_SPR)load("ship_weapon_"+WEAPON_SPR[wk]);
SHIELDS.forEach(function(s){if(s.f)load("ship_shield_"+s.id)});
["klaed","nairan","nautolan"].forEach(function(f){["scout","fighter","frigate","bomber","battlecruiser","dreadnought"].forEach(function(k){load("enemy_"+f+"_"+k)})});
function ok(i){return i&&i.complete&&i.naturalWidth>0}
/* draw the layered ship, nose up. sc = on-screen px per sprite px */
function drawShip(g,x,y,sc,t,o){
 o=o||{};var eng=ENGINES[o.engine!=null?o.engine:loadout.engine],shd=SHIELDS[o.shield!=null?o.shield:loadout.shield],wk=o.weapon||weapon;
 var hull=IMG.ship_base_full;if(!ok(hull))return false;
 g.save();g.translate(x,y);g.imageSmoothingEnabled=false;
 var s48=48*sc,h=s48/2;
 var idle=IMG["ship_engine_"+eng.id+"_idle"];
 if(ok(idle)){var fi=Math.floor(t*10)%eng.f;g.drawImage(idle,fi*48,0,48,48,-h,-h,s48,s48)}
 g.drawImage(hull,-h,-h,s48,s48);
 var eb=IMG["ship_engine_"+eng.id];if(ok(eb))g.drawImage(eb,-h,-h,s48,s48);
 var wp=IMG["ship_weapon_"+WEAPON_SPR[wk]];if(ok(wp))g.drawImage(wp,0,0,48,48,-h,-h,s48,s48);
 if(shd.f){var sh=IMG["ship_shield_"+shd.id];if(ok(sh)){var fr=Math.floor(t*8)%shd.f,s64=64*sc;g.drawImage(sh,fr*64,0,64,64,-s64/2,-s64/2,s64,s64)}}
 g.restore();return true;
}

/* ============ AUDIO (tiny WebAudio, off until first interaction) ============ */
var AC=null,muted=false;
function beep(f,d,t,v){
 if(muted)return;
 try{
  AC=AC||new (window.AudioContext||window.webkitAudioContext)();
  var o=AC.createOscillator(),g=AC.createGain();
  o.type=t||"square";o.frequency.value=f;g.gain.value=v||.03;
  g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);
  o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+d);
 }catch(e){}
}
muteBtn.onclick=function(){muted=!muted;muteBtn.textContent=muted?"🔇":"🔊"};

/* ============ STATE ============ */
var world="kryos",weapon="cannon",S=null,running=false,paused=false,last=0,keys={},pointer=null;

function reset(){
 S={player:{x:W/2,y:H/2,r:13,hp:100,max:100,inv:0},
  bullets:[],enemies:[],coins:[],parts:[],rings:[],bolts:[],hazards:[],
  score:0,coins_:0,kills:0,level:1,xp:0,need:8,t:0,fire:0,spawn:0,haz:4,boss:null,nextBoss:30,
  up:{dmg:1,rate:1,range:1,shield:0,magnet:60},shAng:0};
 bossbar.hidden=true;updateHud();
}
function updateHud(){
 var p=S.player;hpFill.style.width=Math.max(0,p.hp/p.max*100)+"%";
 scoreEl.textContent=S.score;coinsEl.textContent=S.coins_;lvlEl.textContent=S.level;
}
function say(t){toast.textContent=t;toast.classList.add("show");clearTimeout(say.t);say.t=setTimeout(function(){toast.classList.remove("show")},1400)}

/* ============ SPAWN ============ */
var TYPES={
 tri:{hp:1,sp:62,r:11,col:"#22d3ee",pts:10,sides:3},
 dia:{hp:3,sp:50,r:13,col:"#ec4899",pts:25,sides:4},
 hex:{hp:6,sp:40,r:16,col:"#facc15",pts:50,sides:6},
 star:{hp:4,sp:55,r:14,col:"#fb923c",pts:40,sides:5}
};
var FACTION={kryos:"nautolan",emberfall:"klaed",voidreach:"nairan"},SPR={tri:"scout",dia:"fighter",hex:"frigate",star:"bomber"};
function spawnEnemy(){
 var side=Math.random()*4|0,x,y,m=30;
 if(side==0){x=Math.random()*W;y=-m}else if(side==1){x=W+m;y=Math.random()*H}else if(side==2){x=Math.random()*W;y=H+m}else{x=-m;y=Math.random()*H}
 var t=S.t,pool=["tri"];
 if(t>12)pool.push("dia");if(t>28)pool.push("hex");if(t>20)pool.push("star");
 var k=pool[Math.random()*pool.length|0],T=TYPES[k],sc=1+S.t/90;
 S.enemies.push({spr:"enemy_"+FACTION[world]+"_"+SPR[k],k:k,x:x,y:y,hp:Math.ceil(T.hp*sc),max:Math.ceil(T.hp*sc),sp:T.sp*(1+S.t/240),r:T.r,col:T.col,ph:Math.random()*6.28,frozen:0,burn:0,ang:0,boss:false});
}
function spawnBoss(){
 var wb=BOSSES.filter(function(b){return b.p.toLowerCase()==world});
 var bs=wb[((S.kills/30|0)-1)%wb.length]||wb[0];
 var hp=60+S.level*14;
 var b={spr:"enemy_"+FACTION[world]+"_"+(S.level>5?"dreadnought":"battlecruiser"),k:"boss",x:W/2,y:-80,hp:hp,max:hp,sp:34,r:44,col:bs.c,ph:0,frozen:0,burn:0,ang:0,boss:true,sides:bs.s=="hex"?6:bs.s=="tri"?3:bs.s=="star"?5:4,atk:3};
 S.enemies.push(b);S.boss=b;bossName.textContent=bs.n.toUpperCase();bossbar.hidden=false;
 say("⚠ BOSS · "+bs.n.toUpperCase());beep(120,.5,"sawtooth",.05);
}

/* ============ COMBAT ============ */
function nearest(p,range){
 var best=null,bd=range*range;
 for(var i=0;i<S.enemies.length;i++){var e=S.enemies[i],d=(e.x-p.x)*(e.x-p.x)+(e.y-p.y)*(e.y-p.y);if(d<bd){bd=d;best=e}}
 return best;
}
function hurt(e,dmg,src){
 e.hp-=dmg;e.flash=.08;
 if(weapon=="zapper"&&src=="w")e.frozen=1.2;
 if(weapon=="rockets"&&src=="w")e.burn=2;
 if(e.hp<=0&&!e.dead){e.dead=true;kill(e)}
}
function burst(x,y,col,n){
 if(reduce)n=Math.min(n,4);
 for(var i=0;i<n;i++){var a=Math.random()*6.28,s=40+Math.random()*160;S.parts.push({x:x,y:y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:.5+Math.random()*.4,col:col})}
}
function kill(e){
 S.kills++;S.score+=e.boss?500:TYPES[e.k].pts;burst(e.x,e.y,e.col,e.boss?40:10);beep(e.boss?90:220+Math.random()*80,e.boss?.5:.09,"triangle",.04);
 var n=e.boss?14:(Math.random()<.5?1:0);
 for(var i=0;i<n;i++){var a=i/n*6.28;S.coins.push({x:e.x+(e.boss?Math.cos(a)*30:0),y:e.y+(e.boss?Math.sin(a)*30:0),l:9})}
 if(e.boss){S.boss=null;bossbar.hidden=true;say("BOSS DEFEATED!");S.nextBoss=S.kills+30}
 S.xp++;if(S.xp>=S.need){S.xp=0;S.need=Math.round(S.need*1.5);levelUp()}
}
function shoot(){
 var p=S.player,W_=WEAPONS[weapon],range=170*S.up.range,t=nearest(p,range);
 if(!t)return;
 var dmg=W_.dmg*S.up.dmg;
 if(W_.hit){
  S.bolts.push({x1:p.x,y1:p.y,x2:t.x,y2:t.y,l:.12});
  hurt(t,dmg,"w");beep(660,.06,"sawtooth",.025);
  // chain to a second nearby enemy
  var o=null,bd=90*90;for(var i=0;i<S.enemies.length;i++){var e=S.enemies[i];if(e===t)continue;var d=(e.x-t.x)*(e.x-t.x)+(e.y-t.y)*(e.y-t.y);if(d<bd){bd=d;o=e}}
  if(o){S.bolts.push({x1:t.x,y1:t.y,x2:o.x,y2:o.y,l:.12});hurt(o,dmg*.6,"w")}
  return;
 }
 var base=Math.atan2(t.y-p.y,t.x-p.x);
 for(var i=0;i<W_.n;i++){
  var a=base+(W_.n>1?(i/(W_.n-1)-.5)*W_.spread:0);
  S.bullets.push({x:p.x,y:p.y,vx:Math.cos(a)*W_.speed,vy:Math.sin(a)*W_.speed,dmg:dmg,col:W_.col,l:range/W_.speed+.15,aoe:W_.aoe||0,r:W_.aoe?5:3.5});
 }
 beep(W_.aoe?140:420,.05,"square",.02);
}
function levelUp(){
 S.level++;paused=true;
 var pool=UPGRADES.slice().sort(function(){return Math.random()-.5}).slice(0,3);
 cardsEl.innerHTML="";
 pool.forEach(function(u){
  var b=document.createElement("button");b.className="card-up";
  b.innerHTML='<div class="e">'+u.e+'</div><b>'+u.n+'</b><small>'+u.d+'</small>';
  b.onclick=function(){applyUp(u.k);upOv.hidden=true;paused=false;last=performance.now();pointer&&pointer.reset&&0};
  cardsEl.appendChild(b);
 });
 upOv.hidden=false;beep(880,.2,"sine",.05);
 if(cardsEl.firstChild)cardsEl.firstChild.focus({preventScroll:true});
}
function applyUp(k){
 var u=S.up,p=S.player;
 if(k=="dmg")u.dmg*=1.25;else if(k=="rate")u.rate*=1.2;else if(k=="range")u.range*=1.15;
 else if(k=="hp"){p.hp=Math.min(p.max,p.hp+p.max*.4)}
 else if(k=="shield")u.shield=Math.min(4,u.shield+1);
 else if(k=="magnet")u.magnet+=80;
 updateHud();
}

/* ============ UPDATE ============ */
function update(dt){
 var p=S.player;S.t+=dt;
 // movement
 var mx=0,my=0;
 if(keys.ArrowLeft||keys.a)mx--;if(keys.ArrowRight||keys.d)mx++;if(keys.ArrowUp||keys.w)my--;if(keys.ArrowDown||keys.s)my++;
 if(mx||my){var l=Math.hypot(mx,my);p.x+=mx/l*230*dt;p.y+=my/l*230*dt}
 else if(pointer){var k=1-Math.exp(-9*dt);p.x+=(pointer.x-p.x)*k;p.y+=(pointer.y-p.y)*k}
 // world forces
 var hz=S.hazards;
 S.haz-=dt;
 if(S.haz<=0){
  S.haz=world=="kryos"?7:6;
  hz.push({x:60+Math.random()*(W-120),y:60+Math.random()*(H-120),r:world=="voidreach"?70:56,tele:1.2,life:6})
 }
 for(var i=hz.length-1;i>=0;i--){
  var h=hz[i];
  if(h.tele>0){h.tele-=dt;continue}
  h.life-=dt;if(h.life<=0){hz.splice(i,1);continue}
  var dp=Math.hypot(p.x-h.x,p.y-h.y);
  if(world=="emberfall"&&dp<h.r){p.hp-=6*dt;p.hit=.1}
  if(world=="voidreach"&&dp<h.r*3){var f=60*dt/(dp+30)*30;p.x+=(h.x-p.x)/dp*f;p.y+=(h.y-p.y)/dp*f}
  if(world=="kryos"&&dp<h.r){/* player slowed: nothing harsh */p.x-=(p.x-(pointer?pointer.x:p.x))*.0}
 }
 p.x=Math.min(Math.max(p.x,14),W-14);p.y=Math.min(Math.max(p.y,14),H-14);
 if(p.inv>0)p.inv-=dt;
 // fire
 S.fire-=dt;
 if(S.fire<=0){S.fire=WEAPONS[weapon].rate/S.up.rate;shoot()}
 // spawn
 S.spawn-=dt;
 if(S.spawn<=0&&!(S.boss&&S.enemies.length>12)){S.spawn=Math.max(.28,1.05-S.t/95);spawnEnemy()}
 if(!S.boss&&S.kills>=S.nextBoss)spawnBoss();
 // orbit shield
 S.shAng+=dt*3;
 // bullets
 for(var i=S.bullets.length-1;i>=0;i--){
  var b=S.bullets[i];b.x+=b.vx*dt;b.y+=b.vy*dt;b.l-=dt;
  var gone=b.l<=0||b.x<-20||b.x>W+20||b.y<-20||b.y>H+20;
  if(!gone&&!b.evil){
   for(var j=0;j<S.enemies.length;j++){
    var e=S.enemies[j];
    if(Math.hypot(e.x-b.x,e.y-b.y)<e.r+b.r){
     if(b.aoe){for(var q=0;q<S.enemies.length;q++){var o=S.enemies[q];if(Math.hypot(o.x-b.x,o.y-b.y)<b.aoe+o.r)hurt(o,b.dmg*(o===e?1:.6),"w")}
      S.rings.push({x:b.x,y:b.y,r:6,max:b.aoe,l:.3,col:b.col});burst(b.x,b.y,b.col,10)}
     else hurt(e,b.dmg,"w");
     gone=true;break;
    }
   }
  }
  if(gone)S.bullets.splice(i,1);
 }
 // enemies
 for(var i=S.enemies.length-1;i>=0;i--){
  var e=S.enemies[i];
  if(e.dead){S.enemies.splice(i,1);continue}
  if(e.flash>0)e.flash-=dt;
  var slow=e.frozen>0?.35:1;if(e.frozen>0)e.frozen-=dt;
  if(e.burn>0){e.burn-=dt;e.hp-=.8*dt;if(e.hp<=0&&!e.dead){e.dead=true;kill(e)}}
  var dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy)||1,s=e.sp*slow;
  var tg=Math.atan2(dy,dx);if(e.rot===undefined)e.rot=tg;else{var df=Math.atan2(Math.sin(tg-e.rot),Math.cos(tg-e.rot));e.rot+=df*Math.min(1,dt*7)}
  if(e.k=="hex"){e.ph+=dt*3;var nx=-dy/d,ny=dx/d,z=Math.sin(e.ph)*.9;e.x+=(dx/d+nx*z)*s*dt;e.y+=(dy/d+ny*z)*s*dt}
  else if(e.k=="star"&&d<170){var a=Math.atan2(dy,dx)+Math.PI/2;e.x+=(Math.cos(a)*.9+dx/d*.25)*s*dt;e.y+=(Math.sin(a)*.9+dy/d*.25)*s*dt}
  else if(e.boss){
   var tx=W/2+Math.sin(S.t*.6)*W*.25,ty=H*.22;e.x+=(tx-e.x)*dt*.8;e.y+=(ty-e.y)*dt*.8;
   e.atk-=dt;
   if(e.atk<=0){e.atk=2.4;e.tele=.7}
   if(e.tele>0){e.tele-=dt;if(e.tele<=0){var n=10;for(var q=0;q<n;q++){var a=q/n*6.28+S.t;S.bullets.push({x:e.x,y:e.y,vx:Math.cos(a)*150,vy:Math.sin(a)*150,dmg:0,col:"#ff5ca8",l:4,r:5,evil:true})}beep(180,.2,"sawtooth",.04)}}
  }
  else{e.x+=dx/d*s*dt;e.y+=dy/d*s*dt}
  e.ang+=dt*(e.boss?.5:1.5);
  if(d<e.r+p.r&&p.inv<=0&&!e.boss){p.hp-=10;p.inv=.6;p.hit=.2;e.dead=true;burst(e.x,e.y,e.col,8);beep(90,.15,"sawtooth",.05);S.enemies.splice(i,1);continue}
  if(d<e.r+p.r&&p.inv<=0&&e.boss){p.hp-=15;p.inv=.8;p.hit=.2;beep(90,.15,"sawtooth",.05)}
  // shield orbs
  for(var q=0;q<S.up.shield;q++){
   var a=S.shAng+q/S.up.shield*6.28,ox=p.x+Math.cos(a)*38,oy=p.y+Math.sin(a)*38;
   if(Math.hypot(ox-e.x,oy-e.y)<e.r+7){if(!e.shT||e.shT<S.t){e.shT=S.t+.3;hurt(e,1.4*S.up.dmg,"s")}}
  }
 }
 // enemy (boss) bullets hit player
 for(var i=S.bullets.length-1;i>=0;i--){
  var b=S.bullets[i];
  if(b.evil&&Math.hypot(b.x-p.x,b.y-p.y)<p.r+b.r&&p.inv<=0){p.hp-=8;p.inv=.6;p.hit=.2;S.bullets.splice(i,1);beep(110,.12,"sawtooth",.04)}
 }
 // coins
 for(var i=S.coins.length-1;i>=0;i--){
  var c=S.coins[i];c.l-=dt;
  var d=Math.hypot(p.x-c.x,p.y-c.y);
  if(d<S.up.magnet){c.x+=(p.x-c.x)/d*240*dt;c.y+=(p.y-c.y)/d*240*dt}
  if(d<p.r+6){S.coins_++;S.score+=5;S.coins.splice(i,1);beep(1000,.05,"sine",.03)}
  else if(c.l<=0)S.coins.splice(i,1);
 }
 // particles/fx
 for(var i=S.parts.length-1;i>=0;i--){var q=S.parts[i];q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.96;q.vy*=.96;q.l-=dt;if(q.l<=0)S.parts.splice(i,1)}
 for(var i=S.rings.length-1;i>=0;i--){var r=S.rings[i];r.l-=dt;r.r+=(r.max-r.r)*dt*14;if(r.l<=0)S.rings.splice(i,1)}
 for(var i=S.bolts.length-1;i>=0;i--){S.bolts[i].l-=dt;if(S.bolts[i].l<=0)S.bolts.splice(i,1)}
 if(p.hit>0)p.hit-=dt;
 // boss bar
 if(S.boss)bossFill.style.width=Math.max(0,S.boss.hp/S.boss.max*100)+"%";
 // passive regen
 p.hp=Math.min(p.max,p.hp+dt*.6);
 updateHud();
 if(p.hp<=0)gameOver();
}

function gameOver(){
 running=false;
 var best=+(localStorage.getItem("nb_best")||0);
 if(S.score>best){best=S.score;try{localStorage.setItem("nb_best",best)}catch(e){}}
 overTxt.innerHTML="Score <b>"+S.score+"</b> · Kills <b>"+S.kills+"</b> · Coins <b>"+S.coins_+"</b><br>Best: "+best;
 overOv.hidden=false;beep(70,.6,"sawtooth",.06);
}

/* ============ RENDER ============ */
function poly(x,y,r,n,rot){
 ctx.beginPath();
 for(var i=0;i<n;i++){var a=rot+i/n*6.2832-1.5708;ctx[i?"lineTo":"moveTo"](x+Math.cos(a)*r,y+Math.sin(a)*r)}
 ctx.closePath();
}
function star(x,y,r,rot){
 ctx.beginPath();
 for(var i=0;i<10;i++){var a=rot+i/10*6.2832-1.5708,rr=i%2?r*.5:r;ctx[i?"lineTo":"moveTo"](x+Math.cos(a)*rr,y+Math.sin(a)*rr)}
 ctx.closePath();
}
var stars=[];for(var i=0;i<60;i++)stars.push({x:Math.random(),y:Math.random(),s:Math.random()*1.4+.3,v:Math.random()*.02+.005});

function render(){
 var Wd=WORLDS[world];
 ctx.fillStyle=Wd.bg;ctx.fillRect(0,0,W,H);
 // grid
 ctx.strokeStyle=Wd.col+"1a";ctx.lineWidth=1;
 var g=40,off=(S?S.t*8:0)%g;
 ctx.beginPath();
 for(var x=-g+off;x<W;x+=g){ctx.moveTo(x,0);ctx.lineTo(x,H)}
 for(var y=-g+off;y<H;y+=g){ctx.moveTo(0,y);ctx.lineTo(W,y)}
 ctx.stroke();
 ctx.fillStyle="#fff";
 for(var i=0;i<stars.length;i++){var s=stars[i];ctx.globalAlpha=.25+s.s/3;ctx.fillRect(s.x*W,((s.y+(S?S.t:0)*s.v)%1)*H,s.s,s.s)}
 ctx.globalAlpha=1;
 if(!S)return;
 var p=S.player;
 ctx.shadowBlur=reduce?0:14;
 // hazards
 S.hazards.forEach(function(h){
  var col=world=="emberfall"?"#fb923c":world=="voidreach"?"#a855f7":"#7dd3fc";
  ctx.shadowBlur=0;
  if(h.tele>0){ctx.strokeStyle=col;ctx.setLineDash([6,6]);ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(h.x,h.y,h.r,0,6.2832);ctx.stroke();ctx.setLineDash([])}
  else{
   var gr=ctx.createRadialGradient(h.x,h.y,2,h.x,h.y,h.r);
   gr.addColorStop(0,col+"cc");gr.addColorStop(1,col+"11");ctx.fillStyle=gr;ctx.globalAlpha=Math.min(1,h.life);
   ctx.beginPath();ctx.arc(h.x,h.y,h.r,0,6.2832);ctx.fill();
   if(world=="voidreach"){ctx.strokeStyle=col;ctx.globalAlpha=.4;ctx.beginPath();ctx.arc(h.x,h.y,h.r*(1+((S.t*1.5)%1)),0,6.2832);ctx.stroke()}
  }
  ctx.globalAlpha=1;
 });
 // coins
 ctx.shadowColor="#fde047";ctx.shadowBlur=reduce?0:10;ctx.fillStyle="#fde047";
 S.coins.forEach(function(c){ctx.beginPath();ctx.arc(c.x,c.y,4,0,6.2832);ctx.fill()});
 // range circle
 ctx.shadowBlur=0;ctx.strokeStyle="rgba(255,255,255,.12)";ctx.beginPath();ctx.arc(p.x,p.y,170*S.up.range,0,6.2832);ctx.stroke();
 // enemies
 S.enemies.forEach(function(e){
  var col=e.frozen>0?"#bae6fd":e.burn>0?"#ff7a3a":e.col;
  ctx.shadowColor=col;ctx.shadowBlur=reduce?0:e.boss?24:14;
  ctx.strokeStyle=col;ctx.fillStyle=(e.flash>0?"#ffffff":col+"33");ctx.lineWidth=e.boss?3:2;
  var im=IMG[e.spr];
  if(ok(im)){
   var hh=e.boss?170:e.r*4.4,sc2=hh/im.naturalHeight,fl="filter" in ctx;
   ctx.save();ctx.translate(e.x,e.y);ctx.rotate((e.rot||0)+1.5708);ctx.imageSmoothingEnabled=false;
   if(fl&&e.flash>0)ctx.filter="brightness(3)";else if(fl&&e.frozen>0)ctx.filter="hue-rotate(150deg) brightness(1.3)";else if(fl&&e.burn>0)ctx.filter="sepia(1) saturate(4) hue-rotate(-20deg)";
   ctx.drawImage(im,-im.naturalWidth*sc2/2,-hh/2,im.naturalWidth*sc2,hh);ctx.restore();
  }else{
  if(e.k=="star")star(e.x,e.y,e.r,e.ang);
  else poly(e.x,e.y,e.r,e.boss?e.sides:TYPES[e.k].sides,e.k=="dia"?Math.PI/4*0+e.ang*.2:e.ang);
  ctx.fill();ctx.stroke();}
  if(e.boss&&e.tele>0){ctx.globalAlpha=.6;ctx.beginPath();ctx.arc(e.x,e.y,e.r+30+(1-e.tele/.7)*14,0,6.2832);ctx.stroke();ctx.globalAlpha=1}
  if(!e.boss&&e.max>1){ctx.shadowBlur=0;ctx.fillStyle="#fff";ctx.font="bold 10px Inter,sans-serif";ctx.textAlign="center";ctx.fillText(Math.ceil(e.hp),e.x,e.y+3.5)}
 });
 // bolts
 ctx.lineWidth=2.5;ctx.strokeStyle="#67e8f9";ctx.shadowColor="#22d3ee";ctx.shadowBlur=reduce?0:16;
 S.bolts.forEach(function(b){
  ctx.beginPath();ctx.moveTo(b.x1,b.y1);
  var n=5;for(var i=1;i<n;i++){var t=i/n;ctx.lineTo(b.x1+(b.x2-b.x1)*t+(Math.random()-.5)*12,b.y1+(b.y2-b.y1)*t+(Math.random()-.5)*12)}
  ctx.lineTo(b.x2,b.y2);ctx.stroke();
 });
 // bullets
 S.bullets.forEach(function(b){
  ctx.fillStyle=b.col;ctx.shadowColor=b.col;ctx.shadowBlur=reduce?0:12;
  ctx.beginPath();ctx.arc(b.x,b.y,b.r,0,6.2832);ctx.fill();
 });
 // rings + particles
 S.rings.forEach(function(r){ctx.globalAlpha=r.l/.3;ctx.strokeStyle=r.col;ctx.lineWidth=3;ctx.beginPath();ctx.arc(r.x,r.y,r.r,0,6.2832);ctx.stroke()});
 S.parts.forEach(function(q){ctx.globalAlpha=Math.max(0,q.l*1.6);ctx.fillStyle=q.col;ctx.fillRect(q.x,q.y,3,3)});
 ctx.globalAlpha=1;
 // shield orbs
 ctx.shadowColor="#c084fc";ctx.fillStyle="#d8b4fe";
 for(var q=0;q<S.up.shield;q++){var a=S.shAng+q/S.up.shield*6.28;ctx.beginPath();ctx.arc(p.x+Math.cos(a)*38,p.y+Math.sin(a)*38,6,0,6.2832);ctx.fill()}
 // player
 var blink=p.inv>0&&((S.t*20|0)%2);
 if(!blink){
  if(!drawShip(ctx,p.x,p.y,1.25,S.t)){ctx.shadowColor="#22d3ee";ctx.shadowBlur=reduce?0:26;ctx.fillStyle="#fff";
  ctx.beginPath();ctx.roundRect?ctx.roundRect(p.x-p.r,p.y-p.r,p.r*2,p.r*2,4):ctx.rect(p.x-p.r,p.y-p.r,p.r*2,p.r*2);ctx.fill();
  ctx.shadowBlur=0;ctx.strokeStyle="#22d3ee";ctx.lineWidth=2;ctx.stroke();}
 }
 ctx.shadowBlur=0;
}

function loop(now){
 var dt=Math.min(.033,(now-last)/1000||0);last=now;
 if(S&&running&&!paused)update(dt);
 render();
 requestAnimationFrame(loop);
}

/* ============ INPUT ============ */
function pos(e){var r=cv.getBoundingClientRect(),t=e.touches?e.touches[0]:e;return{x:t.clientX-r.left,y:t.clientY-r.top}}
["pointermove","pointerdown"].forEach(function(ev){cv.addEventListener(ev,function(e){pointer=pos(e)})});
cv.addEventListener("pointerleave",function(){});
window.addEventListener("keydown",function(e){
 var k=e.key.length==1?e.key.toLowerCase():e.key;
 if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].indexOf(k)>-1&&running){e.preventDefault()}
 keys[k]=true;
});
window.addEventListener("keyup",function(e){keys[e.key.length==1?e.key.toLowerCase():e.key]=false});

function start(){
 reset();startOv.hidden=true;overOv.hidden=true;upOv.hidden=true;running=true;paused=false;last=performance.now();
 pointer=null;say("SURVIVE THE SWARM");beep(520,.12,"square",.04);
}
$("startBtn").onclick=start;$("againBtn").onclick=start;

/* ============ SELECTORS ============ */
function setWorld(w,fromDemo){
 world=w;document.body.className="theme-"+w;
 document.querySelectorAll("#worldChips .chip").forEach(function(c){c.classList.toggle("active",c.dataset.world==w)});
 document.querySelectorAll(".wtab").forEach(function(c){c.classList.toggle("active",c.dataset.w==w)});
 $("worldMod").textContent=WORLDS[w].mod;
 var d=WORLDS[w];$("wName").textContent=d.icon+" "+d.name;$("wDesc").textContent=d.desc;
 $("wList").innerHTML=d.list.map(function(x){return"<li>"+x+"</li>"}).join("");
 if(S){S.hazards=[];S.haz=2}
}
document.querySelectorAll("#worldChips .chip").forEach(function(c){c.onclick=function(){setWorld(c.dataset.world)}});
document.querySelectorAll(".wtab").forEach(function(c){c.onclick=function(){setWorld(c.dataset.w)}});
function setWeapon(k){
 weapon=k;
 document.querySelectorAll("#weaponChips .chip").forEach(function(x){x.classList.toggle("active",x.dataset.weapon==k)});
 if(typeof buildRefresh==="function")buildRefresh();
}
document.querySelectorAll("#weaponChips .chip").forEach(function(c){c.onclick=function(){setWeapon(c.dataset.weapon)}});

/* ============ BOSS CARDS ============ */
function bossSvg(s,c){
 var pts={hex:"50,6 88,28 88,72 50,94 12,72 12,28",tri:"50,8 92,88 8,88",dia:"50,6 94,50 50,94 6,50",star:"50,4 61,36 96,36 68,57 79,92 50,71 21,92 32,57 4,36 39,36"}[s];
 return '<svg viewBox="0 0 100 100" style="--col:'+c+'"><polygon points="'+pts+'" fill="'+c+'33" stroke="'+c+'" stroke-width="3" stroke-linejoin="round"/><circle cx="50" cy="52" r="9" fill="'+c+'"/></svg>';
}
$("bossGrid").innerHTML=BOSSES.map(function(b){
 return '<div class="boss reveal" tabindex="0" style="--col:'+b.c+'"><div class="boss-in"><div class="boss-f">'+bossSvg(b.s,b.c)+'<span class="pl">'+b.p+'</span><h3>'+b.n+'</h3></div><div class="boss-b"><span class="pl">'+b.p+'</span><h3>'+b.n+'</h3><p>'+b.m+'</p><div class="weak">'+b.w+'</div></div></div></div>';
}).join("");
document.querySelectorAll(".boss").forEach(function(b){b.addEventListener("click",function(){b.classList.toggle("flip")})});

/* ============ BUILD YOUR SHIP ============ */
var bTab="engine",bc=$("buildCv"),bg=bc?bc.getContext("2d"):null,bList=$("buildList");
function partDef(){
 if(bTab=="engine")return ENGINES.map(function(e,i){return{n:e.n,d:e.d,sel:loadout.engine==i,pick:function(){loadout.engine=i},o:{engine:i}}});
 if(bTab=="weapon")return WEAPON_INFO.map(function(w){return{n:w.n,d:w.d,sel:weapon==w.k,pick:function(){setWeapon(w.k)},o:{weapon:w.k}}});
 return SHIELDS.map(function(s,i){return{n:s.n,d:s.d,sel:loadout.shield==i,pick:function(){loadout.shield=i},o:{shield:i}}});
}
function buildRefresh(){
 if(!bList)return;
 bList.innerHTML="";
 partDef().forEach(function(p,idx){
  var b=document.createElement("button");b.className="part"+(p.sel?" sel":"");
  b.innerHTML='<canvas width="56" height="56"></canvas><span><b>'+p.n+'</b><small>'+p.d+'</small></span><em>'+(p.sel?"EQUIPPED":"Equip")+'</em>';
  b.onclick=function(){p.pick();buildRefresh()};
  bList.appendChild(b);b._o=p.o;
 });
 document.querySelectorAll("#buildTabs button").forEach(function(t){t.classList.toggle("active",t.dataset.t==bTab)});
}
function buildDraw(now){
 if(bg){
  var t=now*.001,w=bc.width,h=bc.height;
  bg.clearRect(0,0,w,h);
  var gr=bg.createRadialGradient(w/2,h*.78,4,w/2,h*.78,w*.42);gr.addColorStop(0,"rgba(34,211,238,.45)");gr.addColorStop(1,"rgba(34,211,238,0)");
  bg.fillStyle=gr;bg.beginPath();bg.ellipse(w/2,h*.78,w*.42,h*.1,0,0,6.3);bg.fill();
  bg.strokeStyle="rgba(34,211,238,.5)";bg.beginPath();bg.ellipse(w/2,h*.78,w*.34,h*.07,0,0,6.3);bg.stroke();
  drawShip(bg,w/2,h*.46+Math.sin(t*2)*5,4,t);
  if(bList){var cs=bList.querySelectorAll(".part");for(var i=0;i<cs.length;i++){
   var c=cs[i].firstChild,cx=c.getContext("2d");cx.clearRect(0,0,56,56);
   if(bTab=="shield"&&SHIELDS[i].f===0){cx.fillStyle="rgba(255,255,255,.25)";cx.font="22px Inter";cx.textAlign="center";cx.fillText("∅",28,35)}
   else drawShip(cx,28,28,bTab=="shield"?.62:1,t,cs[i]._o)}}
 }
 requestAnimationFrame(buildDraw);
}
if(bc){
 document.querySelectorAll("#buildTabs button").forEach(function(t){t.onclick=function(){bTab=t.dataset.t;buildRefresh()}});
 buildRefresh();requestAnimationFrame(buildDraw);
}

/* ============ REVEAL + CARD GLOW ============ */
document.querySelectorAll(".feat,.sec-head,.world-card,.hero-stats").forEach(function(el){el.classList.add("reveal")});
if("IntersectionObserver" in window){
 var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}})},{threshold:.12});
 document.querySelectorAll(".reveal").forEach(function(el){io.observe(el)});
}else document.querySelectorAll(".reveal").forEach(function(el){el.classList.add("in")});
document.querySelectorAll(".feat").forEach(function(f){f.addEventListener("pointermove",function(e){var r=f.getBoundingClientRect();f.style.setProperty("--mx",(e.clientX-r.left)+"px");f.style.setProperty("--my",(e.clientY-r.top)+"px")})});

// pause when demo not visible
if("IntersectionObserver" in window){
 new IntersectionObserver(function(es){var v=es[0].isIntersecting;if(!v&&running)paused=true,pauseHidden=true;else if(v&&pauseHidden){pauseHidden=false;if(upOv.hidden){paused=false;last=performance.now()}}},{threshold:.1}).observe(stage);
}
var pauseHidden=false;

window.addEventListener("resize",resize);
resize();setWorld("kryos");
requestAnimationFrame(function(t){last=t;loop(t)});
})();

