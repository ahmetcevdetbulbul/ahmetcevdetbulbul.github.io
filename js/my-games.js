(function(){
"use strict";

/* reveal on scroll */
var rv=document.querySelectorAll(".game-head,.gallery,.game-body,.craft-grid article,.craft .lead,.final>*,.stats li");
rv.forEach(function(e){e.classList.add("reveal")});
if("IntersectionObserver" in window){
 var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}})},{threshold:.1});
 rv.forEach(function(e){io.observe(e)});
}else rv.forEach(function(e){e.classList.add("in")});

/* count-up stats */
document.querySelectorAll("[data-count]").forEach(function(el){
 var to=+el.dataset.count,plus=el.dataset.plus,t0=null;
 function step(t){t0=t0||t;var p=Math.min(1,(t-t0)/1200);el.textContent=Math.round(to*(1-Math.pow(1-p,3)))+(p==1&&plus?"+":"");if(p<1)requestAnimationFrame(step)}
 setTimeout(function(){requestAnimationFrame(step)},500);
});

/* draggable galleries */
document.querySelectorAll("[data-gallery]").forEach(function(g){
 var down=false,sx=0,sl=0,moved=false;
 g.addEventListener("pointerdown",function(e){if(e.pointerType=="touch")return;down=true;moved=false;sx=e.clientX;sl=g.scrollLeft});
 window.addEventListener("pointerup",function(){if(down){down=false;g.classList.remove("drag")}});
 window.addEventListener("pointermove",function(e){
  if(!down)return;var dx=e.clientX-sx;
  if(Math.abs(dx)>5){moved=true;g.classList.add("drag")}
  g.scrollLeft=sl-dx;
 });
 g.addEventListener("click",function(e){
  if(moved){moved=false;return}
  var im=e.target.closest("img");if(im)openLb(g,im);
 },true);
 /* tilt on hover */
 g.querySelectorAll("img").forEach(function(im){
  im.addEventListener("pointermove",function(e){
   if(e.pointerType=="touch")return;
   var r=im.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
   im.style.transform="translateY(-8px) perspective(700px) rotateY("+x*10+"deg) rotateX("+(-y*8)+"deg)";
  });
  im.addEventListener("pointerleave",function(){im.style.transform=""});
 });
});

/* lightbox */
var lb=document.getElementById("lb"),lbImg=lb.querySelector("img"),list=[],idx=0;
function show(){lbImg.src=list[idx].src;lbImg.alt=list[idx].alt}
function openLb(g,im){list=[].slice.call(g.querySelectorAll("img"));idx=list.indexOf(im);show();lb.hidden=false;document.body.style.overflow="hidden"}
function closeLb(){lb.hidden=true;document.body.style.overflow=""}
function nav(d){idx=(idx+d+list.length)%list.length;show()}
lb.querySelector(".lb-x").onclick=closeLb;
lb.querySelector(".prev").onclick=function(e){e.stopPropagation();nav(-1)};
lb.querySelector(".next").onclick=function(e){e.stopPropagation();nav(1)};
lb.addEventListener("click",function(e){if(e.target===lb)closeLb()});
window.addEventListener("keydown",function(e){
 if(lb.hidden)return;
 if(e.key=="Escape")closeLb();else if(e.key=="ArrowLeft")nav(-1);else if(e.key=="ArrowRight")nav(1);
});
})();
