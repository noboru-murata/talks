/* story-lib.js — 紙芝居のデモ (story2d / story4d / storypoly) に共通の部品．
   図は論理 560×470 (canvas は 2 倍)．画像は暗い地に明るいぼけた物体と雑音． */
(function(){
'use strict';
var S = window.Story = {};
S.qp = new URLSearchParams(location.search);
if (S.qp.has('still')) document.documentElement.classList.add('still');
if (S.qp.has('embed')) document.documentElement.classList.add('embed');
S.mulberry32 = function(a){ return function(){ a|=0; a=a+0x6D2B79F5|0; var t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; };
S.randnOf = function(r){ var u=0; while(u===0) u=r(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*r()); };
S.rng = function(seed){ var r=S.mulberry32(seed); return {u:r, n:function(){ return S.randnOf(r); }}; };
S.COL = {p:'#e8762c', p1:'#ffcf3f', curve:'#a58cf0', prior:'#9aa5a5', ok:'#2bb38f', bad:'#e0475b'};

// 画像: f(x, y) が 0..1 の明るさ (物体)．地 0.08，雑音 noise．W×H の Float32Array
S.image = function(W, H, f, noise, seed){
  var I=new Float32Array(W*H), r=S.mulberry32(seed);
  for (var y=0;y<H;y++) for (var x=0;x<W;x++){ var v=0.08+0.85*f(x,y); v+=noise*S.randnOf(r); I[y*W+x]=v; }
  return I;
};
// 勾配 (3×3 で平均してから Sobel)
S.gradient = function(I, W, H){
  var B=new Float32Array(W*H), gx=new Float32Array(W*H), gy=new Float32Array(W*H);
  for (var y=1;y<H-1;y++) for (var x=1;x<W-1;x++){ var s=0; for (var j=-1;j<=1;j++) for (var i=-1;i<=1;i++) s+=I[(y+j)*W+x+i]; B[y*W+x]=s/9; }
  for (var y=2;y<H-2;y++) for (var x=2;x<W-2;x++){ var o=y*W+x;
    gx[o]=(B[o-W+1]+2*B[o+1]+B[o+W+1]-B[o-W-1]-2*B[o-1]-B[o+W-1])/8;
    gy[o]=(B[o+W-1]+2*B[o+W]+B[o+W+1]-B[o-W-1]-2*B[o-W]-B[o-W+1])/8; }
  return {gx:gx, gy:gy};
};
S.bil = function(A, W, H, x, y){ if (x<1||y<1||x>=W-2||y>=H-2) return 0; var x0=x|0, y0=y|0, fx=x-x0, fy=y-y0, o=y0*W+x0;
  return (A[o]*(1-fx)+A[o+1]*fx)*(1-fy)+(A[o+W]*(1-fx)+A[o+W+1]*fx)*fy; };

// 画像を描く．view = {x, y, w, h (表示先)，cx, cy, s (画像の中心と倍率)}．ghost は薄く重ねる画像
S.drawImage = function(g, I, W, H, view, ghost){
  var off=document.createElement('canvas'); off.width=W; off.height=H;
  var og=off.getContext('2d'), id=og.createImageData(W,H), D=id.data;
  for (var i=0;i<W*H;i++){ var v=I[i]; if (ghost) v=Math.max(v, 0.08+0.35*(ghost[i]-0.08));
    v=Math.max(0,Math.min(1,v)); var b=Math.round(255*v); D[4*i]=b; D[4*i+1]=b; D[4*i+2]=Math.min(255,b+8); D[4*i+3]=255; }
  og.putImageData(id,0,0);
  g.save(); g.beginPath(); g.rect(view.x,view.y,view.w,view.h); g.clip();
  g.fillStyle='#111'; g.fillRect(view.x,view.y,view.w,view.h);
  g.translate(view.x+view.w/2, view.y+view.h/2); g.scale(view.s,view.s); g.translate(-view.cx,-view.cy);
  g.imageSmoothingEnabled=true; g.drawImage(off,0,0); g.restore();
  g.strokeStyle='#333'; g.lineWidth=2; g.strokeRect(view.x,view.y,view.w,view.h);
};
// 画像の座標 → 図の座標
S.map = function(view, x, y){ return [view.x+view.w/2+(x-view.cx)*view.s, view.y+view.h/2+(y-view.cy)*view.s]; };
S.clip = function(g, view, fn){ g.save(); g.beginPath(); g.rect(view.x,view.y,view.w,view.h); g.clip(); fn(); g.restore(); };

S.cross = function(g, x, y, r, col, lw){ g.strokeStyle=col; g.lineWidth=lw||2; g.beginPath(); g.moveTo(x-r,y-r); g.lineTo(x+r,y+r); g.moveTo(x-r,y+r); g.lineTo(x+r,y-r); g.stroke(); };
// 円の粒子 (半透明．重なると濃くなる)．rgb は 'r,g,b'
S.dot = function(g, x, y, r, rgb, a){ a=(a==null?0.35:a); g.fillStyle='rgba('+rgb+','+a+')'; g.strokeStyle='rgba('+rgb+','+Math.min(1,a+0.4)+')'; g.lineWidth=1;
  g.beginPath(); g.arc(x,y,Math.max(1,r),0,7); g.fill(); g.stroke(); };
// 重み w の粒子の半径 (面積が重みに比例．重みが均等 1/N のとき r1)
S.rW = function(w, N, r1){ return Math.min(16, r1*Math.sqrt(w*N)); };
S.arrow = function(g, x0, y0, x1, y1, col, lw){ g.strokeStyle=col; g.fillStyle=col; g.lineWidth=lw||2; g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1,y1); g.stroke();
  var a=Math.atan2(y1-y0,x1-x0); g.beginPath(); g.moveTo(x1,y1); g.lineTo(x1-9*Math.cos(a-0.4),y1-9*Math.sin(a-0.4)); g.lineTo(x1-9*Math.cos(a+0.4),y1-9*Math.sin(a+0.4)); g.fill(); };
S.circle = function(g, x, y, r, col, lw, dash){ g.strokeStyle=col; g.lineWidth=lw||1.5; if (dash) g.setLineDash(dash); g.beginPath(); g.arc(x,y,r,0,7); g.stroke(); g.setLineDash([]); };
S.caption = function(g, s, x, y){ g.fillStyle='#222'; g.font='bold 16px sans-serif'; g.fillText(s, x==null?10:x, y==null?20:y); };
// 'x_{t+1}' の形を添字で描く
S.mtext = function(g, s, x, y, size, col){ size=size||14; g.fillStyle=col||'#333'; var re=/([^_]*)_\{([^}]*)\}|([^_]+)/g, m;
  while((m=re.exec(s))){ if (m[3]!==undefined){ g.font=size+'px sans-serif'; g.fillText(m[3],x,y); x+=g.measureText(m[3]).width; continue; }
    if (m[1]){ g.font='italic '+size+'px serif'; g.fillText(m[1],x,y); x+=g.measureText(m[1]).width; }
    g.font=Math.round(size*0.72)+'px serif'; g.fillText(m[2],x+1,y+size*0.3); x+=g.measureText(m[2]).width+2; } };
S.legend = function(g, items, x, y){ g.font='13px sans-serif';
  items.forEach(function(it,i){ var yy=y+i*22; g.fillStyle=it.col; g.strokeStyle=it.col;
    if (it.kind==='x') S.cross(g,x+6,yy-4,5,it.col,2); else if (it.kind==='o') S.dot(g,x+6,yy-4,5,it.rgb||'232,118,44',it.a); else if (it.kind==='ring') S.circle(g,x+6,yy-4,6,it.col,1.5); else { g.lineWidth=2; g.beginPath(); g.moveTo(x,yy-4); g.lineTo(x+14,yy-4); g.stroke(); }
    g.fillStyle='#444'; g.fillText(it.label,x+20,yy); }); };
// 重みに比例して引き直す (復元抽出)．添字の配列を返す
S.resample = function(w, N, u){ var c=[], a=0; for (var i=0;i<w.length;i++){ a+=w[i]; c.push(a); }
  var idx=[]; for (var i=0;i<N;i++){ var v=u()*a, lo=0, hi=c.length-1; while(lo<hi){ var m=(lo+hi)>>1; if (c[m]<v) lo=m+1; else hi=m; } idx.push(lo); } return idx; };
S.normalize = function(w){ var s=0; for (var i=0;i<w.length;i++) s+=w[i]; return w.map(function(v){ return v/s; }); };
S.ess = function(w){ var s=0; for (var i=0;i<w.length;i++) s+=w[i]*w[i]; return 1/s; };
// 頁送りで段を進める (embed-steps.js が読む window.demoSteps)．show(k) を呼ぶ
S.stepper = function(n0, n1, show){ var k=n0;
  function go(d){ var j=k+d; if (j<n0||j>n1) return false; k=j; show(k); return true; }
  window.demoSteps = {next:function(){ return go(1); }, prev:function(){ return go(-1); }, start:function(){ k=n0; show(k); }, end:function(){ k=n1; show(k); }};
  show(k);
};
S.setupCanvas = function(){ var cv=document.getElementById('cv'), g=cv.getContext('2d'); g.setTransform(2,0,0,2,0,0); S.CW=560; S.CH=470; return g; };
// 図の論理の大きさを変える (2 倍の解像度)．比べる図を上下に並べるときなどに使う
S.resize = function(g, w, h){ var cv=g.canvas; if (cv.width!==2*w||cv.height!==2*h){ cv.width=2*w; cv.height=2*h; } g.setTransform(2,0,0,2,0,0); S.CW=w; S.CH=h; g.clearRect(0,0,w,h); };
// 図の中の小さな札 (半透明の地に文字)
S.tag = function(g, s, x, y, col, size){ size=size||14; g.font='bold '+size+'px sans-serif'; var w=g.measureText(s).width;
  g.fillStyle='rgba(255,255,255,0.88)'; g.fillRect(x-4,y-size,w+8,size+7); g.fillStyle=col||'#222'; g.fillText(s,x,y); };
})();
