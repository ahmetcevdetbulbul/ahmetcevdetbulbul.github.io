/* Shared spiral-galaxy background. Usage: <canvas id="galaxy" data-cx=".72" data-cy=".38"></canvas> */
(function(){
"use strict";
var c=document.getElementById("galaxy");if(!c)return;
var g=c.getContext("2d"),w,h,dpr,mx=0,my=0,tx=0,ty=0,P=[],S=[],shoot=null;
var ARMS=5,WIND=4.0;
var CX=parseFloat(c.dataset.cx||".72"),CY=parseFloat(c.dataset.cy||".38");
var rm=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
function init(){
 dpr=Math.min(devicePixelRatio||1,2);w=innerWidth;h=innerHeight;c.width=w*dpr;c.height=h*dpr;g.setTransform(dpr,0,0,dpr,0,0);
 var n=w<700?2600:7000;P=[];
 for(var i=0;i<n;i++){
  var r,a,hue,l,disc=Math.random()<.32;
  if(disc){ // soft disc fills the gaps between arms
   r=Math.pow(Math.random(),1.25);a=Math.random()*6.2832;hue=215+Math.random()*70;l=55+Math.random()*20;
  }else{
   r=Math.pow(Math.random(),1.15);
   var arm=(i%ARMS)*(6.2832/ARMS);
   a=arm+r*WIND+(Math.random()-.5)*(.8*(1-r*.3)); // wide, fuzzy arms
   hue=r<.22?38+Math.random()*20:195+r*120+Math.random()*30;l=68+Math.random()*27;
  }
  P.push({r:r,a:a,y:(Math.random()-.5)*.09*(1-r),s:Math.random()*1.6+.35,h:hue,l:l,d:disc});
 }
 S=[];for(var j=0;j<(w<700?90:200);j++)S.push({x:Math.random(),y:Math.random(),s:Math.random()*1.4+.2,p:Math.random()*6.28,d:Math.random()*.8+.2});
}
function draw(t){
 t*=.001;tx+=(mx-tx)*.04;ty+=(my-ty)*.04;
 g.clearRect(0,0,w,h);
 var bg=g.createRadialGradient(w*CX,h*CY,0,w*CX,h*CY,Math.max(w,h));
 bg.addColorStop(0,"#1a0b3d");bg.addColorStop(.45,"#0a0620");bg.addColorStop(1,"#03020a");
 g.fillStyle=bg;g.fillRect(0,0,w,h);
 for(var i=0;i<S.length;i++){var s=S[i];
  g.globalAlpha=.35+.65*Math.abs(Math.sin(t*s.d+s.p));g.fillStyle="#fff";
  g.fillRect(((s.x*w+tx*20*s.d)%w+w)%w,((s.y*h+ty*20*s.d)%h+h)%h,s.s,s.s);}
 var cx=w*CX+tx*30,cy=h*CY+ty*30,R=Math.max(w,h)*.5,rot=rm?0:t*.03,tilt=.42;
 // diffuse glow behind the arms (fills dark gaps)
 var halo=g.createRadialGradient(cx,cy,0,cx,cy,R);
 halo.addColorStop(0,"rgba(255,210,170,.32)");halo.addColorStop(.18,"rgba(236,72,153,.16)");
 halo.addColorStop(.55,"rgba(99,102,241,.09)");halo.addColorStop(1,"rgba(34,211,238,0)");
 g.save();g.translate(cx,cy);g.scale(1,tilt+.18);g.translate(-cx,-cy);g.globalAlpha=1;g.fillStyle=halo;g.beginPath();g.arc(cx,cy,R,0,6.2832);g.fill();g.restore();
 g.globalCompositeOperation="lighter";
 for(var k=0;k<P.length;k++){var p=P[k],a=p.a+rot*(1.2-p.r),rr=p.r*R;
  var x=cx+Math.cos(a)*rr,y=cy+(Math.sin(a)*rr)*tilt+p.y*R;
  g.globalAlpha=(p.d?.3:.5)+.5*(1-p.r);g.fillStyle="hsl("+p.h+",90%,"+p.l+"%)";
  g.fillRect(x,y,p.s,p.s);}
 g.globalCompositeOperation="source-over";
 if(!rm){
  if(!shoot&&Math.random()<.004)shoot={x:Math.random()*w,y:Math.random()*h*.4,l:1};
  if(shoot){shoot.x+=14;shoot.y+=6;shoot.l-=.02;g.globalAlpha=Math.max(0,shoot.l);
   var gr=g.createLinearGradient(shoot.x,shoot.y,shoot.x-120,shoot.y-52);gr.addColorStop(0,"#fff");gr.addColorStop(1,"rgba(255,255,255,0)");
   g.strokeStyle=gr;g.lineWidth=2;g.beginPath();g.moveTo(shoot.x,shoot.y);g.lineTo(shoot.x-120,shoot.y-52);g.stroke();
   if(shoot.l<=0)shoot=null;}
 }
 g.globalAlpha=1;
 if(!rm)requestAnimationFrame(draw);
}
addEventListener("pointermove",function(e){mx=e.clientX/w-.5;my=e.clientY/h-.5});
addEventListener("resize",function(){init();if(rm)draw(0)});
init();requestAnimationFrame(draw);
})();
