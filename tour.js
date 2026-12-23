import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

/* =====================================================================
   Motor do tour 3D — Upside Square
   Medidas em metros, tiradas das plantas de venda (aproximadas).
   x = direita da planta, z = para baixo na planta.
   ===================================================================== */
const V3=THREE.Vector3;
const $=id=>document.getElementById(id);
const fmt=n=>n.toFixed(1).replace('.',',');
const isTouch=matchMedia('(pointer:coarse)').matches||('ontouchstart' in window&&navigator.maxTouchPoints>0);
let H=2.6;
const E=.15,I=.1;
const OPEN={d:[0,2.1],w:[1.0,2.2],wh:[1.5,2.15],g:[0,2.35],o:[0,2.35]};

/* ---------------- TIPOLOGIAS ---------------- */
export const TYPES={
 s30:{nome:'Studio 30 m²',
  rooms:{
   coz:{nome:'Cozinha',r:[[0,0,4.24,1.0]],fl:'tile',light:[2.0,.55]},
   sala:{nome:'Estar e jantar',r:[[0,1.0,4.24,3.4]],fl:'floor',light:[1.2,2.0]},
   quarto:{nome:'Quarto',r:[[0,3.4,4.24,5.5]],fl:'floor',light:[1.6,4.3]},
   hall:{nome:'Entrada e armário',r:[[2.64,5.5,4.24,6.72]],fl:'floor',light:[3.3,6.1]},
   banho:{nome:'Banho',r:[[0,5.5,2.64,6.72]],fl:'tile',light:[1.3,6.1]},
   corr:{nome:'Hall do andar',r:[[1.6,6.72,4.24,8.2]],fl:'hallTile',out:true,light:[2.9,7.4]}},
  walls:[
   [0,0,4.24,0,E,[]],
   [0,0,0,6.72,E,[[1.05,1.6,'g'],[3.05,1.8,'w']]],
   [4.24,0,4.24,8.2,E,[]],
   [0,6.72,4.24,6.72,E,[[2.72,0.82,'d',-2]]],
   [0,5.5,2.64,5.5,I,[]],
   [2.64,5.5,2.64,6.72,I,[[0.5,0.64,'d',-2]]],
   [1.6,6.72,1.6,8.2,E,[]],[1.6,8.2,4.24,8.2,E,[]]],
  furnish:(F)=>{const {M}=F;
   F.counterH(.28,3.08,.075,1,[{t:'washer',x:.65},{t:'cook',x:1.93},{t:'sink',x:2.59}],[[.28,1.55],[2.3,3.08]]);
   F.fridge(3.38,.405,0);F.shaft(3.8,.075,4.165,.77);
   F.R(.8,.38,.5,.06,M.fabric2,.69,0,1.68);
   F.sofa(1.1,2.36,Math.PI,1.98,.8);
   F.sideTable(2.28,1.95);F.plant(2.28,1.95,.4,false,.5);
   F.panel(.075,2.1,2.79,.08,1.15);
   F.ovalTable(3.55,2.72,.44,.68,[[3.15,2.35,Math.PI/2],[3.15,3.12,Math.PI/2]]);
   F.bench(3.97,2.64,-Math.PI/2,1.75,.42);F.pendant(3.55,2.72,1.7);
   F.rug(2.65,2.2,1.9,2.3,M.rug2);F.rug(1.36,4.2,2.3,2.05,M.rug);
   F.bed(1.36,4.27,Math.PI,1.58,1.95);F.nightstand(.3,4.97,Math.PI);F.nightstand(2.44,4.97,Math.PI);
   F.painting(1.36,1.75,5.44,Math.PI,1.0,.5,1);
   F.wardrobe(3.885,5.24,-Math.PI/2,2.72,.56);
   F.R(.54,.76,.3,.02,M.wood,3.89,0,3.71,true);F.plant(3.85,3.71,.5,false,.76);if(typeKey!=='g39')F.floorLamp(.3,1.3,false);
   F.painting(4.16,1.7,2.7,-Math.PI/2,.8,.55,2);
   F.shower(.075,5.55,1.1,6.645,[1.1,5.56,1.1,6.25]);F.showerHead(.45,6.45);
   F.toilet(1.42,5.85,0);F.vanity(2.2,5.79,0,.75,false);
  },
  start:[2.95,7.7,0],
  stops:[
   {id:'hall',path:[[3.13,6.2]],look:[3.9,4.4],txt:'Entrada com armário de parede a parede: guarda tudo sem ocupar o quarto.'},
   {id:'banho',path:[[3.05,6.3],[2.25,6.25]],look:[1.3,5.55],txt:'Banho completo, com box separado e bancada.'},
   {id:'quarto',path:[[3.05,6.33],[3.1,4.4]],look:[1.2,4.5],txt:'Cama de casal com mesas de cabeceira e janela para a fachada.'},
   {id:'sala',key:'jantar',nome:'Jantar',path:[[2.6,3.5]],look:[3.7,2.5],txt:'Canto de jantar com banco estofado: aproveita cada centímetro.'},
   {id:'sala',path:[[2.65,2.9],[2.7,2.1],[2.6,1.55]],look:[.3,2.4],txt:'Estar com sofá e janela ampla para a fachada.'},
   {id:'coz',path:[[2.4,1.3]],look:[1.9,0],txt:'Cozinha linear com cooktop, pia e espaço para lavadora.'}],
  labels:{coz:[2.1,.6,'Cozinha'],sala:[1.6,2.3,'Estar'],quarto:[1.6,4.4,'Quarto'],banho:[1.3,6.2,'Banho']}
 },
 s33:{nome:'Studio 33 m²',
  rooms:{
   coz:{nome:'Cozinha',r:[[0,0,4.94,1.73]],fl:'tile',light:[2.4,.9]},
   banho:{nome:'Banho',r:[[4.94,0,7.5,1.73]],fl:'tile',light:[6.0,.9]},
   sala:{nome:'Estar e jantar',r:[[1.96,1.73,4.94,5.32]],fl:'floor',light:[3.4,3.9]},
   quarto:{nome:'Quarto',r:[[4.94,1.73,7.5,5.32]],fl:'floor',light:[6.2,3.6]},
   corr:{nome:'Hall do andar',r:[[-1.6,0,0,1.73]],fl:'hallTile',out:true,light:[-.8,.86]}},
  walls:[
   [0,0,7.5,0,E,[]],
   [0,0,0,1.73,E,[[0.72,0.82,'d',1]]],
   [0,1.73,1.96,1.73,E,[]],
   [1.96,1.73,1.96,5.32,E,[]],
   [1.96,5.32,7.5,5.32,E,[[0.4,2.4,'w']]],
   [7.5,0,7.5,5.32,E,[[2.55,2.45,'w']]],
   [4.94,0,4.94,5.32,I,[[0.85,0.7,'d',2],[2.45,0.8,'d',1]]],
   [4.94,1.73,7.5,1.73,I,[]],
   [-1.6,0,0,0,E,[]],[-1.6,0,-1.6,1.73,E,[]],[-1.6,1.73,0,1.73,E,[]]],
  furnish:(F)=>{const {M}=F;
   F.shaft(.13,.075,.96,.5);
   F.counterH(1.03,1.73,.075,1,[{t:'washer',x:1.38}],[]);F.fridge(2.085,.405,0);
   F.counterH(2.44,4.81,.075,1,[{t:'sink',x:3.0},{t:'cook',x:3.72}],[[2.44,3.35],[4.1,4.81]]);
   F.roundTable(3.01,2.55,.52,[[3.01,1.92,0],[3.01,3.18,Math.PI],[3.66,2.55,-Math.PI/2]]);F.pendant(3.01,2.55,1.7);
   F.tv(2.035,3.5,Math.PI/2,1.3);
   F.sofa(3.59,4.83,Math.PI,2.3,.8);F.sofa(4.43,3.65,-Math.PI/2,1.15,.64,M.fabric2);
   F.coffee(3.14,4.0,.26);F.rug(3.35,3.8,2.4,2.0,M.rug3);F.plant(2.25,5.0,.8);
   F.painting(4.885,1.6,3.65,-Math.PI/2,.8,.5,0);
   F.wardrobe(6.12,2.1,0,2.24,.5);F.bed(6.09,4.0,Math.PI,1.54,1.95);
   F.nightstand(5.15,4.82,Math.PI);F.nightstand(7.05,4.82,Math.PI);F.rug(6.09,3.9,2.2,2.1,M.rug);
   F.painting(6.09,1.75,5.24,Math.PI,.9,.45,3);
   F.vanity(5.45,.315,0,.7,true);F.toilet(6.09,.38,0);
   F.shower(6.45,.075,7.425,1.68,[6.45,.1,6.45,1.2]);F.showerHead(7.15,.35);
  },
  start:[-1.1,.86,-Math.PI/2],
  stops:[
   {id:'coz',path:[[.7,1.15]],look:[3.2,.3],txt:'Cozinha linear com lavadora, geladeira, pia e cooktop no mesmo plano.'},
   {id:'sala',path:[[1.6,1.25],[3.9,1.3],[4.35,1.95]],look:[2.2,4.6],txt:'Estar e jantar integrados, com janela ampla na fachada.'},
   {id:'banho',path:[[4.35,1.2],[5.95,1.22]],look:[5.6,.1],txt:'Banho com box e bancada, ao lado da cozinha.'},
   {id:'quarto',path:[[4.4,1.25],[4.4,2.85],[5.4,2.85]],look:[6.1,4.6],txt:'Quarto separado de verdade: porta, armário e janela própria.'}],
  labels:{coz:[2.5,1.0,'Cozinha'],banho:[6.2,1.0,'Banho'],sala:[3.4,3.6,'Estar'],quarto:[6.2,3.6,'Quarto']}
 },
 suite:{nome:'1 Suíte 35,33 m²',
  rooms:{
   banho:{nome:'Banho da suíte',r:[[0,0,1.43,2.7]],fl:'tile',light:[.7,1.4]},
   suite:{nome:'Suíte',r:[[1.43,0,5.11,2.8]],fl:'floor',light:[3.6,1.4]},
   jantar:{nome:'Jantar',r:[[0,2.7,2.0,5.44]],fl:'floor'},
   estar:{nome:'Estar',r:[[2.0,2.8,5.11,5.44]],fl:'floor',light:[3.5,3.9]},
   coz:{nome:'Cozinha',r:[[.88,5.44,5.11,6.87]],fl:'tile',light:[3.0,6.1]},
   corr:{nome:'Hall do andar',r:[[-1.4,5.44,.88,6.87]],fl:'hallTile',out:true,light:[-.3,6.15]}},
  walls:[
   [0,0,5.11,0,E,[]],
   [0,0,0,5.44,E,[]],
   [-1.4,5.44,.88,5.44,E,[]],
   [.88,5.44,.88,6.87,E,[[0.4,0.85,'d',1]]],
   [-1.4,6.87,5.11,6.87,E,[]],
   [-1.4,5.44,-1.4,6.87,E,[]],
   [5.11,0,5.11,6.87,E,[[0.35,2.1,'w'],[3.1,2.0,'w']]],
   [1.43,0,1.43,2.7,I,[[1.78,0.72,'d',1]]],
   [0,2.7,1.43,2.7,I,[]],
   [2.3,2.8,5.11,2.8,I,[]]],
  furnish:(F)=>{const {M}=F;
   F.shower(.075,.075,1.38,1.15,[.08,1.15,.95,1.15]);F.showerHead(.7,.25);
   F.toilet(.375,1.55,Math.PI/2);F.vanity(.315,2.22,Math.PI/2,.75,false);
   F.wardrobe(1.795,.9,Math.PI/2,1.57,.55);
   F.bed(3.655,1.24,0,1.58,2.0);F.nightstand(2.6,.43,0);F.nightstand(4.72,.43,0);
   F.rug(3.65,1.35,2.5,2.4,M.rug);F.painting(3.655,1.85,.09,0,1.1,.45,0);
   F.tv(3.6,2.85,0,1.7);F.sofa(3.6,4.45,Math.PI,2.48,.88);
   if(typeKey!=='gsuite'){F.R(.72,.42,.66,.06,M.fabric2,4.39,0,3.63,true);F.coffee(3.57,3.79,.22);}F.rug(3.45,3.9,2.9,2.0,M.rug3);
   F.sideboard(3.68,5.08,0,2.6,.36);if(typeKey!=='gsuite')F.plant(4.85,3.1,.85);
   F.bench(.33,4.09,Math.PI/2,2.3,.5);
   F.ovalTable(.85,3.9,.4,.9,[[1.4,3.3,-Math.PI/2],[1.4,3.9,-Math.PI/2],[1.4,4.5,-Math.PI/2]]);F.pendant(.85,3.9,1.7);
   F.painting(.085,1.75,3.9,Math.PI/2,.9,.55,2);
   F.fridge(2.12,6.465,Math.PI);
   F.counterH(2.45,4.56,6.795,-1,[{t:'sink',x:3.08},{t:'cook',x:3.75}],[[2.45,3.4],[4.1,4.56]]);
   F.shaft(4.67,5.77,5.035,6.795);F.plant(4.35,6.5,.4,false,.995);
  },
  start:[-.6,6.15,-Math.PI/2],
  stops:[
   {id:'coz',path:[[1.4,6.2],[2.2,5.65]],look:[3.6,6.5],txt:'Cozinha linear com geladeira, pia e cooktop, aberta para o estar.'},
   {id:'estar',path:[[1.85,5.2],[1.85,4.65]],look:[4.3,3.2],txt:'Estar com painel de TV que separa a suíte, e janela ampla.'},
   {id:'jantar',path:[[1.85,3.5]],look:[.5,3.9],txt:'Jantar para 3 com banco estofado junto à parede.'},
   {id:'suite',path:[[1.85,2.55],[2.25,2.2]],look:[3.6,.8],txt:'Suíte de verdade: cama de casal, armário e janela própria.'},
   {id:'banho',path:[[1.8,2.2]],look:[.4,1.8],txt:'Banho da suíte com box e bancada.'}],
  labels:{banho:[.7,1.4,'Banho'],suite:[3.6,1.6,'Suíte'],jantar:[.9,4.0,'Jantar'],estar:[3.5,4.0,'Estar'],coz:[3.0,6.2,'Cozinha']}
 },
 q40:{nome:'1 Quarto 40 m²',
  rooms:{
   quarto:{nome:'Quarto',r:[[0,0,3.53,2.97]],fl:'floor',light:[1.9,1.5]},
   circ:{nome:'Circulação',r:[[0,2.97,1.6,4.49]],fl:'floor',light:[.8,3.7]},
   banho:{nome:'Banho',r:[[1.6,2.97,4.41,4.49]],fl:'tile',light:[2.9,3.7]},
   estar:{nome:'Estar',r:[[0,4.49,3.53,6.7]],fl:'floor',light:[1.8,5.6]},
   jantar:{nome:'Jantar',r:[[0,6.7,3.53,8.35]],fl:'floor'},
   coz:{nome:'Cozinha',r:[[0,8.35,3.53,10.51]],fl:'tile',light:[1.8,9.4]},
   corr:{nome:'Hall do andar',r:[[-1.6,8.2,0,10.0]],fl:'hallTile',out:true,light:[-.8,9.1]}},
  walls:[
   [0,0,3.53,0,E,[]],
   [0,0,0,10.51,E,[[8.78,0.72,'d',1]]],
   [0,10.51,3.53,10.51,E,[]],
   [3.53,0,3.53,2.97,E,[[0.4,2.4,'w']]],
   [3.53,2.97,4.41,2.97,E,[]],[4.41,2.97,4.41,4.49,E,[]],[3.53,4.49,4.41,4.49,E,[]],
   [3.53,4.49,3.53,10.51,E,[[0.4,2.6,'w']]],
   [0,2.97,3.53,2.97,I,[[0.7,0.8,'d',-1]]],
   [1.6,2.97,1.6,4.49,I,[[0.45,0.7,'d',-1]]],
   [1.6,4.49,3.53,4.49,I,[]],
   [-1.6,8.2,0,8.2,E,[]],[-1.6,8.2,-1.6,10.0,E,[]],[-1.6,10.0,0,10.0,E,[]]],
  furnish:(F)=>{const {M}=F;
   F.wardrobe(.36,1.65,Math.PI/2,2.55,.56);
   F.bed(2.2,1.28,0,1.58,1.9);F.nightstand(1.15,.45,0);F.nightstand(3.22,.45,0);
   F.rug(2.2,1.45,2.4,2.3,M.rug);F.painting(2.2,1.85,.085,0,1.0,.45,1);
   F.cabinet(.35,3.75,.4,1.2,2.2);
   F.vanity(2.17,3.26,0,.8,false);F.toilet(2.97,3.32,0);
   F.shower(3.53,3.02,4.36,4.44,[3.53,3.05,3.53,3.95]);F.showerHead(4.1,3.3);
   F.tv(.075,6.22,Math.PI/2,1.8);
   F.sofa(3.08,5.8,-Math.PI/2,1.9,.76);F.sofa(2.06,4.93,0,1.25,.72);
   F.coffee(2.1,6.0,.3);F.rug(2.3,6.0,2.3,2.4,M.rug3);F.plant(.35,4.85,.9);
   F.ovalTable(2.57,7.55,.62,.42,[[2.3,7.0,0],[2.85,7.0,0]]);F.pendant(2.57,7.55,1.7);
   F.bench(2.52,8.2,Math.PI,1.85,.38);
   F.fridge(.405,8.43,Math.PI/2);
   F.counterH(.35,3.45,10.435,-1,[{t:'sink',x:1.2},{t:'cook',x:1.85},{t:'washer',x:2.95}],[[.35,1.5],[2.2,3.45]]);
   F.shaft(.075,9.47,.33,10.435);
  },
  start:[-1.0,9.14,-Math.PI/2],
  stops:[
   {id:'coz',path:[[.75,9.14]],look:[1.8,10.4],txt:'Cozinha com bancada contínua, cooktop e espaço para lavadora.'},
   {id:'jantar',path:[[1.0,8.6]],look:[2.7,7.5],txt:'Mesa de jantar com banco, entre a cozinha e o estar.'},
   {id:'estar',path:[[1.0,7.6],[1.0,6.6]],look:[3.2,5.6],txt:'Estar com sofá em L e janela ampla para a fachada.'},
   {id:'banho',path:[[1.0,4.9],[1.0,3.8]],look:[3.0,3.8],txt:'Banho com box amplo e bancada.'},
   {id:'quarto',path:[[1.1,3.4],[1.1,2.55]],look:[2.3,.9],txt:'Quarto fechado, com armário de parede inteira e janela.'}],
  labels:{quarto:[1.9,1.6,'Quarto'],banho:[3.0,3.8,'Banho'],estar:[1.8,5.7,'Estar'],jantar:[1.8,7.6,'Jantar'],coz:[1.8,9.5,'Cozinha']}
 }
};

/* ---------------- estilos ---------------- */
const STYLES={
 decorado:{nome:'Tons do decorado',floor:['#c9ad86','#8f6f4b'],tile:['#e2ddd3','#b9b0a2'],wall:'#ece7dd',wood:['#b48f63','#7d5c3b'],fabric:'#d9d0c1',fabric2:'#8c9486',throwc:'#a7ad98',metal:'#a8926e',metalness:.9,metalRough:.34,stone:['#efe9df','#a99c8a'],cabinet:'#cfc4b3',frame:'#3a3630',pot:'#d8cebd',rug:['#e4dccd','#b8ab95'],art:['#2f6fa3','#d8a23a','#efe7d8','#1f3550'],shade:'#f3ead9',duvet:'#ddd5c8',head:'#cfc5b4'}
};

/* ---------------- texturas ---------------- */
let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t);};
const cMix=(a,b,t)=>'#'+new THREE.Color(a).lerp(new THREE.Color(b),t).getHexString();
let TEX=[],MAXANI=4;
function ctex(w,h,fn,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');fn(g,w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=MAXANI;TEX.push(t);return t;}
/* ruído suave e repetível */
const NT=(()=>{let q=7;const t=new Float32Array(65536);for(let i=0;i<65536;i++){q=(q*16807)%2147483647;t[i]=q/2147483647;}return t;})();
function vn(x,y,px,py){const xi=Math.floor(x),yi=Math.floor(y);let fx=x-xi,fy=y-yi;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);const x0=((xi%px)+px)%px,x1=(x0+1)%px,y0=((yi%py)+py)%py,y1=(y0+1)%py;const a=NT[(y0*251+x0)&65535],b=NT[(y0*251+x1)&65535],c=NT[(y1*251+x0)&65535],d=NT[(y1*251+x1)&65535];return (a+(b-a)*fx)+((c+(d-c)*fx)-(a+(b-a)*fx))*fy;}
/* madeira: veio de catedral, poros finos e tom diferente em cada régua; devolve cor e relevo */
function woodTex(a,b,rows=8,cols=1,w=1024,h=1024){const A=new THREE.Color(a).convertLinearToSRGB(),D=new THREE.Color(b).convertLinearToSRGB(),bump=document.createElement('canvas');bump.width=w;bump.height=h;
 const mk=(c,srgb)=>{const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=MAXANI;TEX.push(t);return t;};
 const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d'),gb=bump.getContext('2d'),im=g.createImageData(w,h),ib=gb.createImageData(w,h),d=im.data,e=ib.data,ph=h/rows,pw=w/cols;
 const off=[];for(let k=0;k<rows;k++)off.push([rows>1?rnd():0,rnd()*200|0,rnd()*200|0]);const tone={};
 for(let y=0;y<h;y++){const row=Math.min(rows-1,y/ph|0),v=(y-row*ph)/ph,[ox,sx,sy]=off[row];
  for(let x=0;x<w;x++){const xs=(x+ox*pw)%w,col=xs/pw|0,u=xs/w,key=row*8+col;let tn=tone[key];if(tn===undefined)tn=tone[key]=rows>1?rnd():.5;
   const wob=vn(u*3+sx,v*1.6+key*3.7,997,997),wob2=vn(u*9+sx,v*4+sy,991,991),q=(v-.5+(tn-.5)*.5)*(rows>1?1:2.4),ring=q*q*7+wob*3.1+wob2*.5+q*1.5,f=ring*2.2-Math.floor(ring*2.2),sr=f<.82?f/.82:(1-f)/.18;
   const fib=vn(u*26+sx,v*(rows>1?46:150)+key*7,983,983),por=vn(u*70+sy,v*(rows>1?90:300)+key*5,977,977);
   let m=.10+sr*.34*(.55+wob2*.7)+fib*.26+(tn-.5)*.36;const pr=por>.8?(por-.8)*1.5:0;m=Math.max(0,Math.min(1,m+pr));
   let ed=1,bz=1;if(rows>1){const ey=Math.min(y-row*ph,(row+1)*ph-y),ex=Math.min(xs-col*pw,(col+1)*pw-xs),em=Math.min(ey,ex);if(em<1.6){ed=.5;bz=0;}else if(em<4){ed=.88;bz=.6;}}
   const i=(y*w+x)*4,l=(1+(fib-.5)*.05)*ed*255;d[i]=(A.r+(D.r-A.r)*m)*l;d[i+1]=(A.g+(D.g-A.g)*m)*l;d[i+2]=(A.b+(D.b-A.b)*m)*l;d[i+3]=255;const z=(150-sr*22-pr*120-fib*20)*bz;e[i]=e[i+1]=e[i+2]=z;e[i+3]=255;}}
 g.putImageData(im,0,0);gb.putImageData(ib,0,0);const t=mk(cv,true);t.userData={bump:mk(bump,false)};return t;}
/* tecido tramado */
function weaveTex(base,co=.16,n=64){return ctex(256,256,(g,w,h)=>{const c=new THREE.Color(base).convertLinearToSRGB(),im=g.createImageData(w,h),d=im.data;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=Math.sin(x/w*Math.PI*n),b=Math.sin(y/h*Math.PI*n),t=(a*b>0?a*a:b*b),k=1-co+co*t*1.1+(vn(x/w*32,y/h*32,32,32)-.5)*.10+(vn(x/w*110,y/h*110,110,110)-.5)*.10,i=(y*w+x)*4;d[i]=c.r*k*255;d[i+1]=c.g*k*255;d[i+2]=c.b*k*255;d[i+3]=255;}g.putImageData(im,0,0);});}
function stoneTex(base,vein,grid=0,veins=7){return ctex(1024,1024,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){g.fillStyle=rnd()<.5?'rgba(255,255,255,.045)':'rgba(0,0,0,.03)';g.beginPath();g.arc(rnd()*w,rnd()*h,2+rnd()*26,0,7);g.fill();}for(let v=0;v<veins;v++){g.strokeStyle=vein;g.globalAlpha=.12+rnd()*.25;g.lineWidth=.8+rnd()*2.4;g.beginPath();let x=rnd()*w,y=0;g.moveTo(x,y);while(y<h){x+=(rnd()-.5)*70;y+=20+rnd()*40;g.lineTo(x,y);}g.stroke();}g.globalAlpha=1;if(grid){g.strokeStyle='rgba(90,90,90,.45)';g.lineWidth=3;for(let i=0;i<=grid;i++){const p=i*w/grid;g.beginPath();g.moveTo(p,0);g.lineTo(p,h);g.stroke();g.beginPath();g.moveTo(0,p);g.lineTo(w,p);g.stroke();}}});}
function fabricTex(base){return ctex(256,256,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);for(let y=0;y<h;y+=2){g.fillStyle=`rgba(${rnd()<.5?255:0},${rnd()<.5?255:0},${rnd()<.5?255:0},.035)`;g.fillRect(0,y,w,1);}for(let x=0;x<w;x+=2){g.fillStyle=`rgba(0,0,0,${.02+rnd()*.03})`;g.fillRect(x,0,1,h);}for(let i=0;i<900;i++){g.fillStyle=rnd()<.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)';g.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1);}});}
function rugTex(a,b,kind){return ctex(1024,1024,(g,w,h)=>{const A=new THREE.Color(a).convertLinearToSRGB(),D=new THREE.Color(b).convertLinearToSRGB(),im=g.createImageData(w,h),d=im.data;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const u=x/w,v=y/h,n=vn(u*150,v*150,150,150),n2=vn(u*9,v*9,9,9),n3=vn(u*300,v*60,300,60);let m=.16+n2*.2;
  if(kind===0){const e=Math.min(u,1-u,v,1-v);if(e>.045&&e<.058)m+=.55;}
  else if(kind===1){const f=(v*22)%1;m+=f<.12?.38:0;m+=((v*11)%1<.5?.07:0);}
  else{const p=Math.abs(((u*7+vn(u*5,v*5,5,5)*.35)%1)-.5)+Math.abs(((v*7+vn(v*5+9,u*5,5,5)*.35)%1)-.5);if(Math.abs(p-.5)<.022)m+=.5;}
  const k=.80+n*.2+n3*.08,i=(y*w+x)*4;m=Math.min(1,m);d[i]=(A.r+(D.r-A.r)*m)*k*255;d[i+1]=(A.g+(D.g-A.g)*m)*k*255;d[i+2]=(A.b+(D.b-A.b)*m)*k*255;d[i+3]=255;}g.putImageData(im,0,0);});}
function artTex(cols,k){return ctex(512,512,(g,w,h)=>{g.fillStyle=cols[2];g.fillRect(0,0,w,h);const n=3+((k*7)%4);for(let i=0;i<n;i++){g.fillStyle=cols[(i+k)%cols.length];g.globalAlpha=.85;const t=(i+k)%3;g.beginPath();if(t===0){g.arc(rnd()*w,rnd()*h,40+rnd()*130,0,7);g.fill();}else if(t===1){g.fillRect(rnd()*w*.6,rnd()*h*.6,80+rnd()*220,40+rnd()*200);}else{g.lineWidth=8+rnd()*22;g.strokeStyle=cols[(i+k+1)%cols.length];g.moveTo(rnd()*w,rnd()*h);g.bezierCurveTo(rnd()*w,rnd()*h,rnd()*w,rnd()*h,rnd()*w,rnd()*h);g.stroke();}}g.globalAlpha=1;});}
function grainTex(){return ctex(256,256,(g,w,h)=>{g.fillStyle='#808080';g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){const v=110+rnd()*36|0;g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*2);}},false);}
function facadeTex(base,lit){return ctex(512,512,(g,w,h)=>{g.fillStyle=lit?'#000':base;g.fillRect(0,0,w,h);const cw=w/8,ch=h/8;
 for(let y=0;y<8;y++){if(!lit){g.fillStyle='rgba(0,0,0,.13)';g.fillRect(0,y*ch+ch-5,w,3);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(0,y*ch+ch-2,w,2);}
  for(let x=0;x<8;x++){const wx=x*cw+10,wy=y*ch+12,ww=cw-20,wh=ch-27;
   if(lit){if(rnd()<.36){g.fillStyle=`rgb(255,${180+rnd()*50|0},${95+rnd()*80|0})`;g.globalAlpha=.5+rnd()*.5;g.fillRect(wx,wy,ww,wh);g.globalAlpha=1;}continue;}
   const gr=g.createLinearGradient(0,wy,0,wy+wh);gr.addColorStop(0,'#74889d');gr.addColorStop(1,'#2c3846');g.fillStyle=gr;g.fillRect(wx,wy,ww,wh);
   if(rnd()<.3){g.fillStyle='rgba(236,229,215,.5)';g.fillRect(wx,wy,ww*(.3+rnd()*.5),wh);}
   g.fillStyle='rgba(18,22,28,.6)';g.fillRect(wx+ww/2-1,wy,2,wh);}}});}
function facadeTexOld(base,lit){return ctex(256,512,(g,w,h)=>{g.fillStyle=lit?'#000':base;g.fillRect(0,0,w,h);for(let y=0;y<16;y++)for(let x=0;x<6;x++){const on=rnd()<.42;g.fillStyle=lit?(on?`rgba(255,${190+rnd()*40|0},${110+rnd()*60|0},1)`:'#000'):'#3b4250';g.fillRect(x*w/6+6,y*h/16+7,w/6-12,h/16-12);}});}

let M={},GLOW=[];
function makeMats(S){
 seed=11;TEX=[];GLOW=[];const std=o=>new THREE.MeshStandardMaterial(o);const m={};
 {const t=woodTex(S.floor[0],S.floor[1],8,1);m.floor=new THREE.MeshPhysicalMaterial({map:t,bumpMap:t.userData.bump,bumpScale:1.1,roughness:.46,clearcoat:.12,clearcoatRoughness:.35});}
 m.tile=std({map:stoneTex(S.tile[0],S.tile[1],2,3),roughness:.22});
 m.deckOut=std({map:stoneTex('#d3ccc1','#a89f92',2,2),roughness:.6});m.gym=std({color:'#c4c1bb',roughness:.8});
 m.water=new THREE.MeshPhysicalMaterial({color:'#3fb4c4',roughness:.04,transparent:true,opacity:.82,envMapIntensity:1.8});m.poolTile=std({map:stoneTex('#2f6f5e','#1f4f42',4,1),roughness:.25});
 m.hallTile=std({map:stoneTex('#d8d2c8','#9a9184',2,4),roughness:.25});
 {const gt=grainTex();gt.repeat.set(3,2);m.wall=std({color:S.wall,roughness:.9,bumpMap:gt,bumpScale:.1});m.skirt=std({color:'#f6f4ef',roughness:.55});m.curtain=std({map:weaveTex('#f3efe7',.08,90),roughness:1,side:THREE.DoubleSide,emissive:'#fff4e2',emissiveIntensity:0});m.curtain.map.repeat.set(2,8);}m.ceil=std({color:'#f7f6f3',roughness:.95});
 {const t=woodTex(S.wood[0],S.wood[1],1,1,1024,512);m.wood=std({map:t,bumpMap:t.userData.bump,bumpScale:.5,roughness:.52});m.wood.userData.tile=[1.5,.75,1];const t2=woodTex('#c0a07a','#8d6d4a',1,1,1024,512);m.door=std({map:t2,bumpMap:t2.userData.bump,bumpScale:.4,roughness:.5});m.door.userData.tile=[1.9,.85,1];}
 const fb=(c,co,n,tl=.3)=>{const t=weaveTex(c,co,n),q=new THREE.MeshPhysicalMaterial({map:t,bumpMap:t,bumpScale:1.2,roughness:.95,sheen:.35,sheenRoughness:.6,sheenColor:new THREE.Color(c).lerp(new THREE.Color('#fff'),.4)});q.userData.tile=[tl,tl,0];return q;};
 m.fabric=fb(S.fabric,.2,64);m.fabric2=fb(S.fabric2,.22,64);m.throwc=fb(S.throwc,.26,40,.2);m.linen=fb('#f1eee8',.07,110);m.duvet=fb(S.duvet,.08,110);m.head=fb(S.head,.2,64);
 m.metal=std({color:S.metal,metalness:S.metalness,roughness:S.metalRough});
 m.stone=new THREE.MeshPhysicalMaterial({map:stoneTex(S.stone[0],S.stone[1]),roughness:.2,clearcoat:.8,clearcoatRoughness:.08,envMapIntensity:1.2});
 m.stone.userData.tile=[1.8,1.8,0];m.poolTile.userData.tile=[1.2,1.2,0];
 m.cabinet=std({color:S.cabinet,roughness:.5});m.frame=std({color:S.frame,metalness:.4,roughness:.45});
 m.glass=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.02,transparent:true,opacity:.07,envMapIntensity:1.6,depthWrite:false,side:THREE.DoubleSide});
 m.mirror=std({color:0xdfe6ea,metalness:1,roughness:.04,envMapIntensity:1.5});
 m.ceramic=std({color:'#fbfbf9',roughness:.12});m.black=std({color:'#151517',roughness:.4});
 m.screen=new THREE.MeshPhysicalMaterial({color:'#050608',roughness:.08,clearcoat:1});
 m.steel=std({color:'#c8cacd',metalness:1,roughness:.3});
 m.leafy=std({color:'#ffffff',vertexColors:true,roughness:.48,side:THREE.DoubleSide});m.leaf=m.leaf2=m.leafy;
 m.trunk=std({color:'#5b4331',roughness:.9});m.pot=std({color:S.pot,roughness:.8});m.soil=std({color:'#2a2018',roughness:1});
 m.rug=std({map:rugTex(S.rug[0],S.rug[1],0),roughness:1});m.rug2=std({map:rugTex(S.rug[0],S.rug[1],1),roughness:1});m.rug3=std({map:rugTex(S.rug[0],S.rug[1],2),roughness:1});
 m.art=[0,1,2,3,4].map(k=>std({map:artTex(S.art,k),roughness:.9}));
 m.books=['#7b2f2a','#2f4a5e','#d8cbb2','#3e5a3c','#b9894a','#222'].map(c=>std({color:c,roughness:.8}));
 m.white=std({color:'#f2f1ee',roughness:.55});m.concrete=std({color:'#bebab3',roughness:.95});
 m.fruit=['#e08a2a','#c9372c','#8dbb3c'].map(c=>std({color:c,roughness:.5}));
 m.lamp=std({color:'#fff6e3',emissive:'#ffcf8f',emissiveIntensity:0,roughness:.6});GLOW.push([m.lamp,3]);
 m.shade=std({color:S.shade,emissive:'#ffb866',emissiveIntensity:0,roughness:.9,side:THREE.DoubleSide});GLOW.push([m.shade,.9]);
 m.spot=std({color:'#ffffff',emissive:'#ffe2b8',emissiveIntensity:.05,roughness:.5});GLOW.push([m.spot,5]);
 m.led=std({color:'#ffffff',emissive:'#ffe6c4',emissiveIntensity:0});GLOW.push([m.led,2.5]);
 return m;
}

/* ---------------- estado do motor ---------------- */
let renderer,scene,camera,canvas,pmrem,orbit,sun,hemi,skyMat,skyG,starMat,envG,envMats=[];
let house=null,ceilings=[],colliders=[],solids=[],roomLights=[],G=null,DOORS=[],SOFTG=[],softs=[],NAV=null;
let composer=null,gtao=null,bloom=null,lightsG=null,winLights=[],WINS=[],mtMat=null,cityPts=null;
const QUAL={alta:{nome:'Alta',pr:1.5,fx:true,ao:1,aoS:16,msaa:4,sh:4096,rect:6},media:{nome:'Média',pr:1.25,fx:true,ao:.5,aoS:8,msaa:2,sh:2048,rect:3},leve:{nome:'Leve',pr:1.25,fx:false,ao:0,aoS:0,msaa:0,sh:2048,rect:2}};
let quality=isTouch?'media':'alta',qLock=false,fps=0,fpsN=0,fpsT=0,fpsSkip=1,frames=0;
const _v1=new THREE.Vector3(),_cA=new THREE.Color(),_cB=new THREE.Color();
let T=null,typeKey=null,styleKey='decorado',floorN=5,unitLabel='',BB=null;
let mode='intro',tour=null,curRoom=null,fly=null,running=false,introA=0;
const pos=new V3();let yaw=0,pitch=-.04;
const DOLL={pos:new V3(),target:new V3()};
let opts={};

/* ---------------- primitivas ---------------- */
const shadowy=me=>{me.castShadow=true;me.receiveShadow=true;return me;};
/* textura em escala real em cada face, com o veio no sentido do comprimento */
function realUV(g,w,h,d,mat){const t=mat&&mat.userData&&mat.userData.tile;if(!t)return g;const uv=g.attributes.uv,n=uv.count/6,ou=rnd(),ov=rnd(),D=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let f=0;f<6;f++){const [a,b]=D[f],sw=t[2]&&b>a;for(let i=f*n;i<(f+1)*n;i++){const u=uv.getX(i)*a,v=uv.getY(i)*b;uv.setXY(i,(sw?v:u)/t[0]+ou+f*.17,(sw?u:v)/t[1]+ov+f*.31);}}return g;}
function B(w,h,d,mat,x,y,z,p=G,ry=0){const mn=Math.min(w,h,d),g=mn>=.024?new RoundedBoxGeometry(w,h,d,1,Math.min(.005,mn*.2)):new THREE.BoxGeometry(w,h,d);const me=shadowy(new THREE.Mesh(realUV(g,w,h,d,mat),mat));me.position.set(x,y+h/2,z);me.rotation.y=ry;p.add(me);return me;}
function R(w,h,d,r,mat,x,y,z,p=G){const me=shadowy(new THREE.Mesh(realUV(new RoundedBoxGeometry(w,h,d,3,Math.min(r,w/2-.001,h/2-.001,d/2-.001)),w,h,d,mat),mat));me.position.set(x,y+h/2,z);p.add(me);return me;}
/* estofado macio: almofadas, travesseiros e edredom */
function soft(w,h,d,mat,x,y,z,o={},p=G){const {ax='y',e=4,wr=0,nx=14,nt=4,nz=14,min=.1}=o,L=ax==='y'?[w,h,d]:[w,d,h],g=new THREE.BoxGeometry(2,2,2,nx,nt,nz);realUV(g,w,ax==='y'?h:d,ax==='y'?d:h,mat);const P=g.attributes.position,k=rnd()*50;
 for(let i=0;i<P.count;i++){let a=P.getX(i),t=P.getY(i),b=P.getZ(i);const f=Math.pow(Math.max(0,1-Math.pow(Math.abs(a),e)),1/2.2)*Math.pow(Math.max(0,1-Math.pow(Math.abs(b),e)),1/2.2),th=min+(1-min)*f,pin=e<6?1-.07*(1-b*b)*Math.abs(a)*Math.abs(a):1,pin2=e<6?1-.07*(1-a*a)*b*b:1;
  let yy=t*th*L[1]/2;if(wr&&t>-.5)yy+=wr*f*((vn(a*L[0]*3.2+k,b*L[2]*5+k,997,997)-.5)+(vn(a*L[0]*9+k,b*L[2]*6+k,991,991)-.5)*.5);
  const X=a*pin*L[0]/2,Z=b*pin2*L[2]/2;if(ax==='y')P.setXYZ(i,X,yy,Z);else P.setXYZ(i,X,Z,yy);}
 if(ax!=='y'){const q=g.index.array;for(let i=0;i<q.length;i+=3){const c=q[i];q[i]=q[i+1];q[i+1]=c;}}
 g.computeVertexNormals();const N=g.attributes.normal,mp=new Map();for(let i=0;i<P.count;i++){const c=P.getX(i).toFixed(4)+P.getY(i).toFixed(4)+P.getZ(i).toFixed(4);let v=mp.get(c);if(!v)mp.set(c,v=[0,0,0]);v[0]+=N.getX(i);v[1]+=N.getY(i);v[2]+=N.getZ(i);}
 for(let i=0;i<P.count;i++){const v=mp.get(P.getX(i).toFixed(4)+P.getY(i).toFixed(4)+P.getZ(i).toFixed(4)),l=Math.hypot(...v)||1;N.setXYZ(i,v[0]/l,v[1]/l,v[2]/l);}
 const me=shadowy(new THREE.Mesh(g,mat));me.position.set(x,y+h/2,z);p.add(me);return me;}
/* folhagem com folhas de verdade (curvas, com nervura) numa malha só */
function foliage(list,y0,p=G){const pos=[],nor=[],col=[],ix=[],c=new THREE.Color(),q=new THREE.Quaternion(),eu=new THREE.Euler(),v=new V3(),n=6;
 for(const [x,y,z,yaw0,pit,len,wd,dr,hue] of list){eu.set(pit,yaw0,0,'YXZ');q.setFromEuler(eu);const b=pos.length/3,h=.27+hue*.045,l=.17+hue*.12;
  for(let i=0;i<=n;i++){const t=i/n,ww=wd*Math.pow(Math.sin(Math.PI*Math.pow(t*.94+.03,.8)),.8),yy=-dr*len*t*t;for(let k=-1;k<=1;k++){v.set(k*ww/2,yy+Math.abs(k)*ww*.16,t*len).applyQuaternion(q);pos.push(x+v.x,y0+y+v.y,z+v.z);c.setHSL(h,.42,l*(k?1:1.45)*(.85+.3*t));col.push(c.r,c.g,c.b);}
   if(i<n){const a=b+i*3;ix.push(a,a+3,a+1,a+1,a+3,a+4,a+1,a+4,a+2,a+2,a+4,a+5);}}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));g.setIndex(ix);g.computeVertexNormals();const me=shadowy(new THREE.Mesh(g,M.leafy));p.add(me);return me;}
function C(rt,rb,h,mat,x,y,z,seg=24,p=G,open=false){const me=shadowy(new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg,1,open),mat));me.position.set(x,y+h/2,z);p.add(me);return me;}
function S(r,mat,x,y,z,det=1,p=G){const me=shadowy(new THREE.Mesh(new THREE.IcosahedronGeometry(r,det),mat));me.position.set(x,y,z);p.add(me);return me;}
function grp(x,z,ry=0,solid=false,y=0){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;house.add(g);if(solid)solids.push(g);G=g;return g;}
function planeXZ(x0,z0,x1,z1,y,mat,tile){const g=new THREE.PlaneGeometry(x1-x0,z1-z0);g.rotateX(-Math.PI/2);const p=g.attributes.position,uv=g.attributes.uv,cx=(x0+x1)/2,cz=(z0+z1)/2;for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+cx)/tile,(p.getZ(i)+cz)/tile);const me=new THREE.Mesh(g,mat);me.position.set(cx,y,cz);me.receiveShadow=true;house.add(me);return me;}

function buildWall([x0,z0,x1,z1,t,ops]){
 const hz=z0===z1,L=hz?x1-x0:z1-z0;
 const piece=(u0,u1,y0,y1)=>{const len=u1-u0,hh=y1-y0;if(len<=.001||hh<=.001)return;const g=hz?new THREE.BoxGeometry(len,hh,t):new THREE.BoxGeometry(t,hh,len);const me=shadowy(new THREE.Mesh(g,M.wall));const uc=(u0+u1)/2;me.position.set(hz?x0+uc:x0,y0+hh/2,hz?z0:z0+uc);house.add(me);if(y0===0&&hh>.3){const sk=new THREE.Mesh(hz?new THREE.BoxGeometry(len,.075,t+.026):new THREE.BoxGeometry(t+.026,.075,len),M.skirt);sk.position.set(hz?x0+uc:x0,.0375,hz?z0:z0+uc);sk.receiveShadow=true;house.add(sk);}if(y0<1.2)colliders.push(hz?[x0+u0,z0-t/2,x0+u1,z0+t/2]:[x0-t/2,z0+u0,x0+t/2,z0+u1]);};
 let u=-t/2;
 for(const [o,w,ty,side] of [...ops].sort((a,b)=>a[0]-b[0])){
  piece(u,o,0,H);const [s,hd]=OPEN[ty];piece(o,o+w,0,s);piece(o,o+w,hd,H);
  const cx=hz?x0+o+w/2:x0,cz=hz?z0:z0+o+w/2,hh=hd-s,F=.045;
  const bar=(lu,lh,ld,du,dy,mat)=>{const g=hz?realUV(new THREE.BoxGeometry(lu,lh,ld),lu,lh,ld,mat):realUV(new THREE.BoxGeometry(ld,lh,lu),ld,lh,lu,mat);const me=shadowy(new THREE.Mesh(g,mat));me.position.set(hz?cx+du:cx,dy,hz?cz:cz+du);house.add(me);};
  if(ty==='d'){bar(.05,hd,t+.02,-w/2+.025,hd/2,M.door);bar(.05,hd,t+.02,w/2-.025,hd/2,M.door);bar(w,.05,t+.02,0,hd-.025,M.door);
   DOORS.push({hz,x0,z0,o,w,t,side:side||1});
  }else{
   if(ty!=='o'){const pane=new THREE.Mesh(hz?new THREE.BoxGeometry(w,hh,.012):new THREE.BoxGeometry(.012,hh,w),M.glass);pane.position.set(cx,s+hh/2,cz);pane.renderOrder=2;house.add(pane);}
   WINS.push({hz,cx,cz,w,s,hd,t,ty});
   bar(w,F,F*1.4,0,s+F/2,M.frame);bar(w,F,F*1.4,0,hd-F/2,M.frame);bar(F,hh,F*1.4,-w/2+F/2,s+hh/2,M.frame);bar(F,hh,F*1.4,w/2-F/2,s+hh/2,M.frame);
   const n=Math.max(1,Math.round(w/1.2));for(let i=1;i<n;i++)bar(F*.8,hh,F*1.2,-w/2+i*w/n,s+hh/2,M.frame);
   if(ty==='g')colliders.push(hz?[x0+o,z0-t/2,x0+o+w,z0+t/2]:[x0-t/2,z0+o,x0+t/2,z0+o+w]);
   if(ty==='w'||ty==='wh'){const sl=hz?new THREE.BoxGeometry(w+.04,.03,t+.06):new THREE.BoxGeometry(t+.06,.03,w+.04);const me=shadowy(new THREE.Mesh(sl,M.stone));me.position.set(cx,s-.015,cz);house.add(me);}
  }
  u=o+w;
 }
 piece(u,L+t/2,0,H);
}

/* folhas das portas: escolhe o lado que não bate em móvel nem fecha outra passagem */
function leafBox(D,sd,far){const a=(D.hz?D.x0:D.z0)+(far?D.o+D.w-.05:D.o+.05),b=D.hz?D.z0:D.x0,lw=D.w-.04,q0=b+sd*D.t/2,q1=b+sd*(D.t/2+lw),lo=Math.min(q0,q1),hi=Math.max(q0,q1);return D.hz?[a-.02,lo,a+.02,hi]:[lo,a-.02,hi,a+.02];}
const hitB=(a,b,m=0)=>a[0]<b[2]+m&&a[2]>b[0]-m&&a[1]<b[3]+m&&a[3]>b[1]-m;
function hangDoors(){
 const zone=(hz,c,b,w)=>{const d=.55;return hz?[c-w/2+.08,b-d,c+w/2-.08,b+d]:[b-d,c-w/2+.08,b+d,c+w/2-.08];};
 const Z=DOORS.map(D=>zone(D.hz,(D.hz?D.x0:D.z0)+D.o+D.w/2,D.hz?D.z0:D.x0,D.w)),W=WINS.filter(w=>w.ty==='o').map(w=>zone(w.hz,w.hz?w.cx:w.cz,w.hz?w.cz:w.cx,w.w));
 const placed=[];
 DOORS.forEach((D,n)=>{let best=null;
  for(const v of[1,-1,2,-2]){const sd=Math.sign(v),far=Math.abs(v)===2,b=leafBox(D,sd,far);let sc=v===D.side?0:.15;
   for(const c of colliders)if(hitB(b,[c[0]+.03,c[1]+.03,c[2]-.03,c[3]-.03]))sc+=10;
   for(const c of softs)if(hitB(b,c,-.02))sc+=4;
   for(const c of placed)if(hitB(b,c,.05))sc+=6;
   Z.forEach((z,k)=>{if(k!==n&&hitB(b,z))sc+=5;});for(const z of W)if(hitB(b,z))sc+=5;
   const mx=(b[0]+b[2])/2,mz=(b[1]+b[3])/2,R0=roomAt(mx,mz);if(!R0||R0.out)sc+=3;else if(R0.zone==='soc'||/Circula/.test(R0.nome))sc+=1;
   const at=(o,k)=>D.hz?blocked(mx+o,b[1]+(b[3]-b[1])*k,.05):blocked(b[0]+(b[2]-b[0])*k,mz+o,.05);
   const side=o=>[.25,.55,.85].filter(k=>at(o,k)).length;
   if(Math.max(side(.14),side(-.14))<2)sc+=1.2;if(Math.min(side(.42),side(-.42))>0)sc+=1.5;
   if(!best||sc<best.sc)best={sc,b,v};}
  const b=best.b;placed.push(b);softs.push(b);const me=shadowy(new THREE.Mesh(realUV(new THREE.BoxGeometry(b[2]-b[0],2.06,b[3]-b[1]),b[2]-b[0],2.06,b[3]-b[1],M.door),M.door));me.position.set((b[0]+b[2])/2,1.03,(b[1]+b[3])/2);house.add(me);
  {const lx=D.hz?(b[0]+b[2])/2:(Math.sign(best.v)>0?b[2]-.07:b[0]+.07),lz=D.hz?(Math.sign(best.v)>0?b[3]-.07:b[1]+.07):(b[1]+b[3])/2;for(const q of[-1,1]){const h=shadowy(new THREE.Mesh(D.hz?new THREE.BoxGeometry(.018,.018,.13):new THREE.BoxGeometry(.13,.018,.018),M.metal));h.position.set(lx+(D.hz?q*.055:-Math.sign(best.v)*.04),1.0,lz+(D.hz?-Math.sign(best.v)*.04:q*.055));house.add(h);}}
 });
}

/* caminho livre para o tour guiado (A* numa malha de 8 cm, desviando de tudo) */
function buildNav(){const s=.08,x0=BB[0],z0=BB[1],nx=Math.ceil((BB[2]-x0)/s)+1,nz=Math.ceil((BB[3]-z0)/s)+1,c=new Uint8Array(nx*nz);
 const put=(L,rad,v)=>{for(const b of L){for(let j=Math.max(0,Math.floor((b[1]-rad-z0)/s));j<=Math.min(nz-1,Math.ceil((b[3]+rad-z0)/s));j++)for(let i=Math.max(0,Math.floor((b[0]-rad-x0)/s));i<=Math.min(nx-1,Math.ceil((b[2]+rad-x0)/s));i++){const x=x0+i*s,z=z0+j*s,dx=x-Math.max(b[0],Math.min(x,b[2])),dz=z-Math.max(b[1],Math.min(z,b[3]));if(dx*dx+dz*dz<rad*rad)c[j*nx+i]=Math.max(c[j*nx+i],v);}}};
 put(colliders,.38,1);put(softs,.17,2);put(colliders,.21,3);NAV={s,x0,z0,nx,nz,c};}
function route(a,b){if(!NAV)buildNav();const {s,x0,z0,nx,nz,c}=NAV,N=nx*nz,id=p=>{const i=Math.max(0,Math.min(nx-1,Math.round((p[0]-x0)/s))),j=Math.max(0,Math.min(nz-1,Math.round((p[1]-z0)/s)));return j*nx+i;};
 const near=(k,lim)=>{if(c[k]<lim)return k;let best=k,bd=1e9;const i0=k%nx,j0=(k/nx)|0;for(let j=Math.max(0,j0-14);j<Math.min(nz,j0+15);j++)for(let i=Math.max(0,i0-14);i<Math.min(nx,i0+15);i++){const q=j*nx+i;if(c[q]<lim){const d=(i-i0)**2+(j-j0)**2;if(d<bd){bd=d;best=q;}}}return best;};
 const st=near(id(a),3),en=id(b),W=[1,2.2,14],g=new Float64Array(N).fill(1e9),from=new Int32Array(N).fill(-1),heap=[[0,st]];g[st]=0;
 const push=e=>{heap.push(e);let i=heap.length-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=heap[i][0])break;[heap[p],heap[i]]=[heap[i],heap[p]];i=p;}},pop=()=>{const t=heap[0],l=heap.pop();if(heap.length){heap[0]=l;let i=0;for(;;){let m=i;const x=2*i+1,y=x+1;if(x<heap.length&&heap[x][0]<heap[m][0])m=x;if(y<heap.length&&heap[y][0]<heap[m][0])m=y;if(m===i)break;[heap[m],heap[i]]=[heap[i],heap[m]];i=m;}}return t;};
 const ei=en%nx,ej=(en/nx)|0;let bk=st,bd=1e9;
 while(heap.length){const [d,k]=pop();if(d>g[k])continue;const i=k%nx,j=(k/nx)|0,h=Math.hypot(i-ei,j-ej)+(c[k]>1?20:c[k]*1.5);if(h<bd){bd=h;bk=k;}
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const x=i+di,y=j+dj;if(x<0||y<0||x>=nx||y>=nz)continue;const q=y*nx+x;if(c[q]>2||(di&&dj&&(c[j*nx+x]>2||c[y*nx+i]>2)))continue;const nd=d+Math.hypot(di,dj)*W[c[q]];if(nd<g[q]){g[q]=nd;from[q]=k;push([nd,q]);}}}
 const P=[];for(let k=bk;k>=0;k=from[k])P.push(k);P.reverse();
 const cost=(p,q)=>{const i0=p%nx,j0=(p/nx)|0,i1=q%nx,j1=(q/nx)|0,n=Math.max(1,Math.ceil(Math.hypot(i1-i0,j1-j0)*2));let m=0;for(let t=0;t<=n;t++)m=Math.max(m,c[Math.round(j0+(j1-j0)*t/n)*nx+Math.round(i0+(i1-i0)*t/n)]);return m;};
 const out=[];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+60);for(;j>i+1;j--){let mx=0;for(let t=i;t<=j;t++)mx=Math.max(mx,c[P[t]]);if(cost(P[i],P[j])<=mx)break;}i=j;out.push([x0+(P[i]%nx)*s,z0+((P[i]/nx)|0)*s]);}
 return {pts:out,miss:Math.hypot((bk%nx)-ei,((bk/nx)|0)-ej)*s,soft:P.filter(k=>c[k]===2).length*s};}

/* ---------------- mobiliário ---------------- */
function addLight(x,y,z,I0=4.5,dist=6,warm=false){const l=new THREE.PointLight(warm?0xffd09a:0xffe6cb,0,dist,2);l.position.set(x,y,z);house.add(l);roomLights.push([l,I0]);return l;}
function tableLamp(x,y,z,p=G){C(.045,.07,.26,M.metal,x,y,z,16,p);C(.1,.14,.2,M.shade,x,y+.24,z,24,p,true);S(.035,M.lamp,x,y+.3,z,1,p);}
const F={
 get M(){return M;},
 R:(w,h,d,r,mat,x,y,z,solid)=>{grp(x,z,0,!!solid);R(w,h,d,r,mat,0,y,0);},
 sofa(x,z,ry,L=2.4,D=.95,mat=M.fabric){grp(x,z,ry,true);const a=.18;
  R(L,.36,D,.04,mat,0,.08,0);R(L,.5,.22,.07,mat,0,.4,-D/2+.11);R(a,.6,D,.07,mat,-L/2+a/2,.08,0);R(a,.6,D,.07,mat,L/2-a/2,.08,0);
  const n=L>1.7?3:(L>1.1?2:1),cw=(L-2*a)/n;
  for(let i=0;i<n;i++){const cx=-L/2+a+cw*(i+.5);soft(cw-.004,.19,D-.24,mat,cx,.42,.115,{e:9,min:.5,wr:.008});const b=soft(cw-.02,.46,.2,mat,cx,.52,-D/2+.3,{ax:'z',e:7,min:.35,wr:.01});b.rotation.x=-.13;}
  if(L>1.1){[-1,1].forEach(s=>{const p=soft(.45,.45,.17,M.fabric2,s*(L/2-a-.27),.58,-D/2+.46,{ax:'z',e:3,min:.06,wr:.008});p.rotation.set(-.22,0,s*.09);});}
  if(L>1.7){soft(.5,.035,D-.2,M.throwc,L/2-a-.42,.595,.14,{e:12,min:.6,wr:.02,nx:18,nz:22});soft(.5,.34,.03,M.throwc,L/2-a-.42,.27,D/2+.012,{ax:'z',e:12,min:.6,wr:.012});}
  for(const sx of[-1,1])for(const sz of[-1,1])C(.022,.018,.08,M.metal,sx*(L/2-.08),0,sz*(D/2-.08),8);},
 chair(x,z,ry,p){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;p.add(g);SOFTG.push(g);
  R(.44,.06,.44,.02,M.fabric,0,.43,0,g);const b=R(.42,.4,.05,.02,M.fabric,0,.5,-.2,g);b.rotation.x=-.08;
  for(const sx of[-1,1])for(const sz of[-1,1])C(.014,.012,.43,M.wood,sx*.18,0,sz*.18,8,g);},
 ovalTable(x,z,rx,rz,chairs){const g=grp(x,z,0,false);colliders.push([x-rx,z-rz,x+rx,z+rz]);
  const top=C(1,1,.04,M.stone,0,.71,0,48);top.scale.set(rx,1,rz);C(.08,.2,.71,M.metal,0,0,0,24);
  C(.12,.09,.015,M.ceramic,0,.752,0,24);C(.07,.05,.2,M.ceramic,0,.75,rz*.4,16);{const L=[];for(let i=0;i<22;i++){const a=rnd()*6.3;L.push([(rnd()-.5)*.03,rnd()*.1,rz*.4+(rnd()-.5)*.03,a,-.5-rnd()*.9,.11+rnd()*.07,.035+rnd()*.02,.5,rnd()]);}foliage(L,.93,g);}
  for(const [cx,cz,ry] of chairs){F.chair(cx-x,cz-z,ry,g);C(.12,.11,.015,M.ceramic,(cx-x)*.55,.752,(cz-z)*.55,24,g);}},
 roundTable(x,z,r,chairs){F.ovalTable(x,z,r,r,chairs);},
 coffee(x,z,r){grp(x,z);colliders.push([x-r,z-r,x+r,z+r]);C(r,r,.03,M.stone,0,.38,0,40);C(.05,.14,.38,M.metal,0,0,0,20);B(.2,.035,.15,M.books[3],r*.25,.41,r*.2);C(.05,.04,.14,M.ceramic,-r*.35,.41,-r*.1,16);},
 sideTable(x,z){SOFTG.push(grp(x,z));C(.2,.2,.025,M.wood,0,.5,0,32);C(.02,.02,.5,M.metal,0,0,0,8);},
 bench(x,z,ry,L,D){grp(x,z,ry,true);B(L,.38,D,M.wood,0,.05,0);R(L-.04,.08,D-.04,.03,M.fabric,0,.43,0);R(L-.06,.36,.1,.04,M.fabric,0,.5,-D/2+.06);for(const s of[-1,1])B(.04,.05,D-.06,M.metal,s*(L/2-.06),0,0);},
 panel(x0,x1,z,t,h){grp(0,0);B(x1-x0,h,t,M.wood,(x0+x1)/2,0,z);colliders.push([x0,z-t/2,x1,z+t/2]);},
 cabinet(x,z,w,d,h){grp(x,z,0,true);B(w,h,d,M.cabinet,0,0,0);B(.006,h-.04,.006,M.black,w/2+.002,.02,0);},
 shaft(x0,z0,x1,z1){grp(0,0);B(x1-x0,H,z1-z0,M.wall,(x0+x1)/2,0,(z0+z1)/2);colliders.push([x0,z0,x1,z1]);},
 plant(x,z,s=1,tall=false,y=0){grp(x,z,rnd()*6,false,y);if(y<.1)softs.push([x-.22*s,z-.22*s,x+.22*s,z+.22*s]);
  C(.17*s,.13*s,.34*s,M.pot,0,0,0,20);C(.16*s,.16*s,.01,M.soil,0,.33*s,0,16);
  const L=[];
  if(tall){C(.014*s,.022*s,1.15*s,M.trunk,0,.32*s,0,8);for(let i=0;i<46;i++){const a=i*2.4+rnd()*.5,h=.75+Math.pow(i/46,.8)*.75,rr=.03+rnd()*.05;L.push([Math.cos(a)*rr*s,h*s,Math.sin(a)*rr*s,a,-.75+rnd()*.7,(.24+rnd()*.12)*s,(.12+rnd()*.05)*s,.35+rnd()*.35,rnd()]);}}
  else for(let i=0;i<44;i++){const a=i*2.4+rnd()*.5,k=i/44;L.push([Math.cos(a)*.04*s,(.33+rnd()*.03)*s,Math.sin(a)*.04*s,a,-1.35+k*1.0,(.24+rnd()*.13)*s,(.055+rnd()*.025)*s,.25+k*.45,rnd()]);}
  foliage(L,0);},
 painting(x,y,z,ry,w,h,k){grp(x,z,ry);B(w+.05,h+.05,.03,M.black,0,y-h/2-.025,0);B(w,h,.006,M.art[k%5],0,y-h/2,.016);},
 floorLamp(x,z,withLight=true){SOFTG.push(grp(x,z));C(.14,.14,.02,M.metal,0,0,0,24);C(.012,.012,1.42,M.metal,0,.02,0,8);C(.17,.21,.3,M.shade,0,1.32,0,24,G,true);S(.04,M.lamp,0,1.42,0);if(withLight)addLight(x,1.4,z,1.0,4,true);},
 pendant(x,z,y){grp(x,z);C(.004,.004,H-y-.25,M.black,0,y+.25,0,6);C(.06,.2,.25,M.metal,0,y,0,24,G,true);S(.05,M.lamp,0,y+.05,0);addLight(x,y-.05,z,3.5,5);},
 bed(x,z,ry,W,L){grp(x,z,ry,true);
  R(W+.08,.28,L,.03,M.head,0,.06,0);R(W,.22,L-.06,.07,M.linen,0,.34,.03);soft(W+.13,.27,L*.7,M.duvet,0,.36,L/2-L*.35+.03,{e:14,min:.55,wr:.036,nx:34,nz:34,nt:5});
  soft(W+.17,.25,.5,M.throwc,0,.42,L/2-.34,{e:16,min:.6,wr:.014,nx:34,nz:14,nt:5});
  for(let i=0;i<2;i++){const px=(i?.36:-.36)*(W/1.6);const p=soft(W/2-.06,.2,.46,M.linen,px,.57,-L/2+.27,{e:3.2,min:.05,wr:.02});p.rotation.x=.5;const q=soft(.42,.34,.15,M.fabric2,px*.8,.6,-L/2+.5,{ax:'z',e:3,min:.06,wr:.008});q.rotation.x=-.42;}
  R(W+(W>1.2?.24:.04),.95,.08,.04,M.head,0,.15,-L/2-.02);
  for(const sx of[-1,1])for(const sz of[-1,1])C(.025,.025,.06,M.wood,sx*(W/2-.05),0,sz*(L/2-.05),8);},
 nightstand(x,z,ry){SOFTG.push(grp(x,z,ry,false));B(.42,.42,.36,M.wood,0,.12,0);B(.36,.006,.01,M.black,0,.33,.18);for(const sx of[-1,1])C(.015,.012,.12,M.metal,sx*.17,0,0,8);tableLamp(.05,.54,-.04);},
 wardrobe(x,z,ry,L,D=.58,Hh=H-.1){grp(x,z,ry,true);B(L,Hh,D,M.cabinet,0,0,0);const n=Math.max(2,Math.round(L/.55));for(let i=1;i<n;i++)B(.006,Hh-.04,.006,M.black,-L/2+i*L/n,.02,D/2);for(let i=0;i<n;i++){const cx=-L/2+(i+.5)*L/n+(i%2?-.2:.2)*(L/n);B(.016,.45,.025,M.metal,cx,.85,D/2+.012);}},
 vanity(x,z,ry,L,round,D=.48){grp(x,z,ry,true);B(L,.42,D,M.cabinet,0,.4,0);B(L+.02,.03,D+.02,M.stone,0,.82,0);
  {const f=D/.48;const bw=C(.18,.14,.12,M.ceramic,0,.85,.02,32);bw.scale.z=Math.min(1,f*.85);C(.012,.012,.26,M.steel,0,.85,-D/2+.06,10);B(.02,.02,.12,M.steel,0,1.09,-D/2+.11);}
  if(round){const mm=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.02,48),M.mirror);mm.rotation.x=Math.PI/2;mm.position.set(0,1.5,-D/2+.01);G.add(mm);}
  else{B(L*.92,.8,.02,M.mirror,0,1.12,-D/2+.01);if(quality!=='leve'&&typeKey!=='lazer'){const m=new Reflector(new THREE.PlaneGeometry(L*.92-.012,.788),{textureWidth:512,textureHeight:512,clipBias:.003,color:0xc4c9c9,multisample:4});m.position.set(0,1.52,-D/2+.0215);m.userData.noAO=true;m.visible=false;G.add(m);MIRR.push(m);}}},
 toilet(x,z,ry){SOFTG.push(grp(x,z,ry));const b=C(.18,.15,.38,M.ceramic,0,0,.06,28);b.scale.z=1.32;R(.37,.04,.5,.02,M.ceramic,0,.38,.06);R(.4,.4,.16,.05,M.ceramic,0,.4,-.22);B(.18,.12,.01,M.steel,0,1.05,-.3);},
 shower(x0,z0,x1,z1,glass){grp(0,0);B(x1-x0,.015,z1-z0,M.tile,(x0+x1)/2,0,(z0+z1)/2);if(glass){const [a,b,c,d]=glass;const pn=new THREE.Mesh(new THREE.BoxGeometry(Math.max(.012,c-a),2.0,Math.max(.012,d-b)),M.glass);pn.position.set((a+c)/2,1.02,(b+d)/2);pn.renderOrder=2;G.add(pn);B(Math.max(.02,c-a),.02,Math.max(.02,d-b),M.steel,(a+c)/2,2.02,(b+d)/2);colliders.push([Math.min(a,c)-.02,Math.min(b,d)-.02,Math.max(a,c)+.02,Math.max(b,d)+.02]);}},
 showerHead(x,z){grp(x,z);C(.1,.1,.012,M.steel,0,2.1,0,24);C(.01,.01,.4,M.steel,0,2.1,0,8);},
 rug(x,z,w,d,mat){const me=new THREE.Mesh(new THREE.BoxGeometry(w,.012,d),mat);me.position.set(x,.008,z);me.receiveShadow=true;house.add(me);},
 sideboard(x,z,ry,L,D=.4){grp(x,z,ry,true);B(L,.62,D,M.wood,0,.16,0);for(let i=1;i<4;i++)B(.005,.58,.006,M.black,-L/2+i*L/4,.18,D/2);for(const sx of[-1,1])C(.018,.014,.16,M.metal,sx*(L/2-.07),0,0,8);C(.06,.08,.3,M.ceramic,-L/2+.3,.78,0,16);tableLamp(L/2-.3,.78,0);},
 tv(x,z,ry,W){grp(x,z,ry,true);B(W,.36,.38,M.cabinet,0,.22,.2);B(Math.min(1.3,W-.2),.74,.035,M.screen,0,.95,.05);B(.25,.05,.18,M.books[0],-W/2+.25,.58,.2);C(.05,.04,.16,M.ceramic,W/2-.2,.58,.2,16);},
 fridge(x,z,ry){grp(x,z,ry,true);B(.62,1.9,.64,M.steel,0,0,0);B(.02,.8,.02,M.black,-.25,.95,.33);B(.02,.5,.02,M.black,-.25,.25,.33);B(.62,H-2.0,.64,M.cabinet,0,1.98,0);},
 counterH(x0,x1,zw,dir,parts,uppers){grp(0,0);const zc=zw+dir*.3,L=x1-x0,cx=(x0+x1)/2;
  B(L,.82,.6,M.cabinet,cx,.1,zc);B(L,.1,.55,M.black,cx,0,zc-dir*.025);B(L,.035,.63,M.stone,cx,.92,zc+dir*.015);B(L,.55,.01,M.stone,cx,.955,zw+dir*.006);
  for(let u=x0+.6;u<x1-.05;u+=.6)B(.006,.76,.006,M.black,u,.13,zc+dir*.301);
  colliders.push([x0,Math.min(zw,zw+dir*.62),x1,Math.max(zw,zw+dir*.62)]);
  for(const p of parts){if(p.t==='sink'){B(.48,.006,.36,M.black,p.x,.957,zc);C(.014,.014,.3,M.steel,p.x,.955,zw+dir*.08,10);B(.02,.02,.18,M.steel,p.x,1.24,zw+dir*.16);}
   else if(p.t==='cook'){B(.5,.008,.5,M.screen,p.x,.957,zc);for(const [dx,dz] of[[-.12,-.12],[.12,-.12],[-.12,.12],[.12,.12]])C(.08,.08,.002,M.black,p.x+dx,.966,zc+dz,24);B(.5,.06,.5,M.steel,p.x,1.6,zw+dir*.25);B(.24,H-1.66,.24,M.steel,p.x,1.66,zw+dir*.12);}
   else if(p.t==='washer'){const d=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.02,32),M.screen);d.rotation.x=Math.PI/2;d.position.set(p.x,.48,zc+dir*.305);G.add(d);B(.58,.76,.01,M.white,p.x,.12,zc+dir*.3);}}
  for(const [a,b] of uppers){B(b-a,.68,.34,M.cabinet,(a+b)/2,1.52,zw+dir*.17);B(b-a-.05,.01,.04,M.led,(a+b)/2,1.515,zw+dir*.32);}
  C(.14,.08,.07,M.wood,x0+.35,.955,zc+dir*.05,24);for(let i=0;i<3;i++)S(.04,M.fruit[i],x0+.32+i*.04,1.03,zc+dir*.05);}
};

/* ================= EXTRAS: paredes automáticas, espelhamento, novos tipos ================= */
function roomAt(x,z){for(const R0 of Object.values(T.rooms))for(const r of R0.r)if(x>r[0]&&x<r[2]&&z>r[1]&&z<r[3])return R0;return null;}
function dressWindows(){
 const ins=R0=>!!R0&&!R0.terr&&!R0.open&&!R0.out;
 for(const W of WINS){const d=W.t/2+.3;const a=W.hz?roomAt(W.cx,W.cz-d):roomAt(W.cx-d,W.cz),b=W.hz?roomAt(W.cx,W.cz+d):roomAt(W.cx+d,W.cz);
  if(ins(a)===ins(b))continue;W.sd=ins(a)?-1:1;const R0=ins(a)?a:b;
  if(W.ty==='o'||R0.fl!=='floor'||typeKey==='lazer')continue;
  const off=W.sd*(W.t/2+.09),pw=Math.min(.55,Math.max(.3,W.w*.2)),hh=H-.09;
  for(const sgn of[-1,1]){const g=new THREE.PlaneGeometry(pw,hh,18,1),p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,Math.sin((p.getX(i)/pw+.5)*Math.PI*7)*.028);g.computeVertexNormals();
   const me=new THREE.Mesh(g,M.curtain),du=sgn*(W.w/2-pw/2+.06);if(W.hz)me.position.set(W.cx+du,hh/2+.02,W.cz+off);else{me.rotation.y=Math.PI/2;me.position.set(W.cx+off,hh/2+.02,W.cz+du);}me.receiveShadow=true;house.add(me);}
  const rod=new THREE.Mesh(W.hz?new THREE.BoxGeometry(W.w+.3,.022,.022):new THREE.BoxGeometry(.022,.022,W.w+.3),M.metal);rod.position.set(W.hz?W.cx:W.cx+off,H-.06,W.hz?W.cz+off:W.cz);house.add(rod);}
}
/* luz de janela: painéis de luz difusa no vão de cada abertura, do lado de dentro */
function buildWinLights(){
 lightsG.clear();winLights=[];
 const cand=WINS.filter(W=>W.sd).sort((a,b)=>b.w*(b.hd-b.s)-a.w*(a.hd-a.s)).slice(0,QUAL[quality].rect);
 for(const W of cand){const hh=W.hd-W.s,l=new THREE.RectAreaLight(0xffffff,0,W.w*.95,hh*.95);let x=W.cx,z=W.cz,nx=0,nz=0;
  if(W.hz){z+=W.sd*(W.t/2+.17);nz=W.sd;}else{x+=W.sd*(W.t/2+.17);nx=W.sd;}
  x*=MX;z*=MZ;nx*=MX;nz*=MZ;const y=W.s+hh/2;l.position.set(x,y,z);l.lookAt(x+nx,y,z+nz);lightsG.add(l);winLights.push(l);}
}
function autoWalls(T){
 const R=[];for(const [k,r0] of Object.entries(T.rooms))for(const r of r0.r)R.push({k,z:r0.zone||k,r,terr:!!r0.terr});
 const q=v=>Math.round(v*100)/100,lines=new Map();
 const add=(key,a,b,side,o)=>{if(!lines.has(key))lines.set(key,[]);lines.get(key).push([a,b,side,o]);};
 for(const o of R){const [x0,z0,x1,z1]=o.r;add('h'+q(z0),x0,x1,1,o);add('h'+q(z1),x0,x1,-1,o);add('v'+q(x0),z0,z1,1,o);add('v'+q(x1),z0,z1,-1,o);}
 const walls=[],rails=[];
 for(const [key,list] of lines){const hz=key[0]==='h',c=+key.slice(1);const pts=[...new Set(list.flatMap(l=>[q(l[0]),q(l[1])]))].sort((a,b)=>a-b);let cur=null;const segs=[];
  for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],m=(a+b)/2;const A=list.filter(l=>l[2]===-1&&l[0]<m&&l[1]>m).map(l=>l[3]),Bs=list.filter(l=>l[2]===1&&l[0]<m&&l[1]>m).map(l=>l[3]);let ty=null;
   if(A.length&&Bs.length){const za=new Set(A.map(o=>o.z));ty=Bs.some(o=>za.has(o.z))?null:((A.some(o=>o.terr)||Bs.some(o=>o.terr))?'E':'I');}
   else if(A.length||Bs.length){ty=(A[0]||Bs[0]).terr?'rail':'E';}
   if(cur&&cur.ty===ty&&Math.abs(cur.b-a)<.001)cur.b=b;else{if(cur&&cur.ty)segs.push(cur);cur={a,b,ty};}}
  if(cur&&cur.ty)segs.push(cur);
  for(const s of segs){if(s.ty==='rail'){rails.push(hz?[s.a,c,s.b,c]:[c,s.a,c,s.b]);continue;}
   const ops=[];for(const [x,z,w,ty,side] of (T.open||[])){const on=hz?(Math.abs(z-c)<.07&&x>s.a&&x<s.b):(Math.abs(x-c)<.07&&z>s.a&&z<s.b);if(on)ops.push([(hz?x:z)-s.a-w/2,w,ty,side]);}
   walls.push(hz?[s.a,c,s.b,c,s.ty==='E'?E:I,ops]:[c,s.a,c,s.b,s.ty==='E'?E:I,ops]);}}
 return {walls,rails};
}
function buildRail([x0,z0,x1,z1]){const hz=Math.abs(z0-z1)<.001,L=hz?Math.abs(x1-x0):Math.abs(z1-z0);const pn=new THREE.Mesh(hz?new THREE.BoxGeometry(L,1.05,.015):new THREE.BoxGeometry(.015,1.05,L),M.glass);pn.position.set((x0+x1)/2,.55,(z0+z1)/2);pn.renderOrder=2;house.add(pn);grp(0,0);B(hz?L:.05,.04,hz?.05:L,M.frame,(x0+x1)/2,1.06,(z0+z1)/2);colliders.push([Math.min(x0,x1)-.05,Math.min(z0,z1)-.05,Math.max(x0,x1)+.05,Math.max(z0,z1)+.05]);}

Object.assign(F,{
 counterV(z0,z1,xw,dir,parts,uppers=[]){grp(0,0);const xc=xw+dir*.3,L=z1-z0,cz=(z0+z1)/2;
  B(.6,.82,L,M.cabinet,xc,.1,cz);B(.55,.1,L,M.black,xc-dir*.025,0,cz);B(.63,.035,L,M.stone,xc+dir*.015,.92,cz);B(.01,.55,L,M.stone,xw+dir*.006,.955,cz);
  for(let u=z0+.6;u<z1-.05;u+=.6)B(.006,.76,.006,M.black,xc+dir*.301,.13,u);
  colliders.push([Math.min(xw,xw+dir*.62),z0,Math.max(xw,xw+dir*.62),z1]);
  for(const p of parts){if(p.t==='sink'){B(.36,.006,.48,M.black,xc,.957,p.z);C(.014,.014,.3,M.steel,xw+dir*.08,.955,p.z,10);B(.18,.02,.02,M.steel,xw+dir*.16,1.24,p.z);}
   else if(p.t==='cook'||p.t==='grill'){if(p.t==='grill'){B(.55,.3,.6,M.steel,xc,.955,p.z);B(.5,.01,.55,M.black,xc,1.255,p.z);}else{B(.5,.008,.5,M.screen,xc,.957,p.z);for(const [dx,dz] of[[-.12,-.12],[.12,-.12],[-.12,.12],[.12,.12]])C(.08,.08,.002,M.black,xc+dx,.966,p.z+dz,24);}
    B(.5,.06,.6,M.steel,xw+dir*.25,1.75,p.z);B(.24,H-1.81,.24,M.steel,xw+dir*.12,1.81,p.z);}
   else if(p.t==='washer'){const d=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.02,32),M.screen);d.rotation.z=Math.PI/2;d.position.set(xc+dir*.305,.48,p.z);G.add(d);B(.01,.76,.58,M.white,xc+dir*.3,.12,p.z);}}
  for(const [a,b] of uppers){B(.34,.68,b-a,M.cabinet,xw+dir*.17,1.52,(a+b)/2);B(.04,.01,b-a-.05,M.led,xw+dir*.32,1.515,(a+b)/2);}},
 washer(x,z,ry){grp(x,z,ry,true);B(.6,.85,.6,M.white,0,0,0);const d=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.02,32),M.screen);d.rotation.x=Math.PI/2;d.position.set(0,.45,.305);G.add(d);},
 stool(x,z,h=.65){SOFTG.push(grp(x,z));C(.17,.17,.05,M.fabric2,0,h,0,20);C(.02,.02,h,M.metal,0,0,0,8);C(.16,.16,.02,M.metal,0,0,0,20);},
 pouf(x,z,mat){SOFTG.push(grp(x,z));const m=C(.3,.3,.4,mat||M.fabric2,0,0,0,24);},
 table4(x,z,s=.85){grp(x,z,0,false);colliders.push([x-s/2,z-s/2,x+s/2,z+s/2]);const g=G;B(s,.04,s,M.black,0,.72,0);B(.06,.72,.06,M.metal,0,0,0);B(.5,.02,.5,M.metal,0,0,0);
  [[0,-s/2-.28,0],[0,s/2+.28,Math.PI],[-s/2-.28,0,Math.PI/2],[s/2+.28,0,-Math.PI/2]].forEach(([cx,cz,ry])=>F.chair(cx,cz,ry,g));},
 lounger(x,z,ry){grp(x,z,ry,true);B(.68,.12,1.9,M.wood,0,.2,0);R(.64,.08,1.25,.03,M.white,0,.32,.3);const b=R(.64,.08,.6,.03,M.white,0,.5,-.6);b.rotation.x=.6;for(const sx of[-1,1])for(const sz of[-1,1])B(.05,.2,.05,M.metal,sx*.28,0,sz*.85);},
 pergola(x0,z0,x1,z1,h=2.75){grp(0,0);for(const [x,z] of[[x0,z0],[x1,z0],[x0,z1],[x1,z1]])B(.12,h,.12,M.wood,x,0,z);B(x1-x0,.18,.1,M.wood,(x0+x1)/2,h,z0);B(x1-x0,.18,.1,M.wood,(x0+x1)/2,h,z1);for(let x=x0;x<=x1+.01;x+=.45)B(.06,.12,z1-z0,M.wood,x,h+.18,(z0+z1)/2);},
 pool(x0,z0,x1,z1){grp(0,0);const hgt=.45,t=.18;
  B(x1-x0,hgt,t,M.poolTile,(x0+x1)/2,0,z0+t/2);B(x1-x0,hgt,t,M.poolTile,(x0+x1)/2,0,z1-t/2);B(t,hgt,z1-z0,M.poolTile,x0+t/2,0,(z0+z1)/2);B(t,hgt,z1-z0,M.poolTile,x1-t/2,0,(z0+z1)/2);
  const w=new THREE.Mesh(new THREE.BoxGeometry(x1-x0-2*t,.02,z1-z0-2*t),M.water);w.position.set((x0+x1)/2,hgt-.08,(z0+z1)/2);w.receiveShadow=true;G.add(w);B(x1-x0-2*t,.01,z1-z0-2*t,M.poolTile,(x0+x1)/2,.02,(z0+z1)/2);
  colliders.push([x0,z0,x1,z1]);},
 treadmill(x,z,ry){grp(x,z,ry,true);B(.75,.18,1.9,M.black,0,0,0);B(.5,.02,1.5,M.screen,0,.18,.15);B(.06,1.2,.06,M.metal,-.33,.18,-.85);B(.06,1.2,.06,M.metal,.33,.18,-.85);B(.75,.25,.12,M.black,0,1.25,-.85);},
 bike(x,z,ry){grp(x,z,ry,true);B(.12,.08,.9,M.metal,0,0,0);B(.06,.7,.06,M.metal,0,.05,.25);B(.25,.06,.28,M.black,0,.78,.25);B(.06,.9,.06,M.metal,0,.05,-.35);B(.45,.05,.06,M.metal,0,.95,-.35);C(.22,.22,.05,M.black,0,.25,-.3,24).rotation.z=Math.PI/2;},
 station(x,z,ry){grp(x,z,ry,true);for(const [px,pz] of[[-.7,-.5],[.7,-.5],[-.7,.5],[.7,.5]])B(.08,2.2,.08,M.metal,px,0,pz);B(1.5,.08,.08,M.metal,0,2.1,-.5);B(1.5,.08,.08,M.metal,0,2.1,.5);B(.4,.12,1.1,M.black,0,.45,0);B(.5,.8,.15,M.black,.2,.1,-.45);},
 rack(x,z,ry,L){grp(x,z,ry,true);B(L,.06,.45,M.metal,0,.45,0);B(L,.06,.45,M.metal,0,.8,0);for(const s of[-1,1])B(.05,.85,.45,M.metal,s*L/2,0,0);for(let i=0;i<Math.floor(L/.22);i++){const xx=-L/2+.15+i*.22;C(.05,.05,.12,M.black,xx,.51,-.08,12).rotation.z=Math.PI/2;C(.05,.05,.12,M.black,xx,.86,.08,12).rotation.z=Math.PI/2;}},
 mirrorWall(x,z,ry,L,h=2.0){grp(x,z,ry);B(L,h,.02,M.mirror,0,.25,0);},
 elevators(x0,z0,x1,z1,face,cz){grp(0,0);B(x1-x0,H,z1-z0,M.wall,(x0+x1)/2,0,(z0+z1)/2);colliders.push([x0,z0,x1,z1]);for(const z of cz){B(.03,2.2,1.05,M.steel,face,0,z);B(.05,2.32,.07,M.metal,face,0,z-.56);B(.05,2.32,.07,M.metal,face,0,z+.56);B(.05,.08,1.2,M.metal,face,2.24,z);B(.02,.12,.07,M.black,face,1.1,z+.75);}},
 stairs(x0,z0,x1,z1){grp(0,0);const mx=(x0+x1)/2,n=14;for(let i=0;i<n;i++){B(mx-x0-.1,.18*(i+1),.28,M.concrete,(x0+mx)/2,0,z1-.3-i*.28);B(x1-mx-.1,Math.max(.18,2.7-.18*(i+1)),.28,M.concrete,(mx+x1)/2,0,z1-.3-i*.28);}B(.06,1.0,z1-z0-.6,M.metal,mx,.18*n+.1,(z0+z1)/2);colliders.push([x0+.05,z0+.05,x1-.05,z1-.05]);},
 grab(x,z,ry){grp(x,z,ry);B(.7,.035,.035,M.steel,0,.8,0);}
});

function derive(base,mod){const b=TYPES[base];const t={...b,...mod};t.rooms={...b.rooms,...(mod.addRooms||{})};
 if(b.walls){t.walls=b.walls.map((w,i)=>mod.wallOps&&mod.wallOps[i]?[w[0],w[1],w[2],w[3],w[4],mod.wallOps[i]]:w).concat(mod.addWalls||[]);}
 if(b.open)t.open=(mod.openReplace||b.open).concat(mod.addOpen||[]);
 t.rails=(b.rails||[]).concat(mod.addRails||[]);
 t.furnish=(Fx)=>{b.furnish(Fx);mod.extra&&mod.extra(Fx);};
 t.stops=(mod.stops||b.stops);t.labels={...b.labels,...(mod.addLabels||{})};return t;}

const terrFurn=(F,o)=>{const M=F.M;o.forEach(it=>{const [k,...a]=it;
 if(k==='bench')F.sofa(a[0],a[1],a[2],a[3],.6,M.white);else if(k==='t4')F.table4(a[0],a[1]);else if(k==='rt')F.roundTable(a[0],a[1],.42,[[a[0],a[1]-.62,0],[a[0],a[1]+.62,Math.PI]]);else if(k==='plant')F.plant(a[0],a[1],a[2]||1.1,!!a[3]);else if(k==='ac'){grp(a[0],a[1]);B(.8,.6,.3,M.white,0,.05,0);}else if(k==='sink')F.counterH(a[0],a[1],a[2],a[3],[{t:'sink',x:(a[0]+a[1])/2}],[]);else if(k==='arm')F.sofa(a[0],a[1],a[2],.8,.78,M.fabric2);else if(k==='lounger')F.lounger(a[0],a[1],a[2]);});};

Object.assign(TYPES,{
 /* ---------- 4º pavimento: Gardens ---------- */
 g39:derive('s30',{nome:'Studio Garden 39 m²',
  addRooms:{terr:{nome:'Terraço',r:[[-1.48,0,0,6.72]],fl:'deckOut',terr:true,open:true}},
  wallOps:{1:[[1.05,0.8,'o'],[1.85,0.8,'g'],[3.05,1.8,'g']]},
  addWalls:[[-1.48,0,0,0,E,[]],[-1.48,6.72,0,6.72,E,[]]],addRails:[[-1.48,0,-1.48,6.72]],
  extra:F=>terrFurn(F,[['bench',-1.15,3.3,Math.PI/2,2.2],['rt',-.55,3.3],['plant',-1.1,5.4,1.2,true],['ac',-.75,6.4],['sink',-1.3,-.2,.075,1]]),
  stops:[...TYPES.s30.stops.slice(0,5),{id:'terr',path:[[1.2,1.25],[-.3,1.3],[-.6,1.6]],look:[-.9,4.6],txt:'Terraço privativo ao longo do studio, com bancada e espaço para receber.'},{...TYPES.s30.stops[5],path:[[-.3,1.3],[2.4,1.3]]}],
  addLabels:{terr:[-.74,3.2,'Terraço']}}),
 gsuite:derive('suite',{nome:'Garden 1 Suíte',mirror:[-1,1],
  addRooms:{terr:{nome:'Terraço',r:[[5.11,0,6.57,6.87]],fl:'deckOut',terr:true,open:true}},
  wallOps:{6:[[0.35,2.1,'g'],[3.1,0.8,'o'],[3.9,1.2,'g']]},
  addRails:[[6.57,0,6.57,6.87],[5.11,0,6.57,0]],
  extra:F=>terrFurn(F,[['bench',6.22,4.95,-Math.PI/2,2.0],['rt',5.75,4.95],['plant',6.15,.6,1.2,true],['sink',5.2,6.5,6.795,-1],['arm',6.1,2.2,-Math.PI/2]]),
  stops:[...TYPES.suite.stops.slice(0,2),{id:'terr',path:[[5.75,3.3]],look:[5.9,1.0],txt:'Terraço privativo ligado ao estar e à suíte.'},...TYPES.suite.stops.slice(2)],
  addLabels:{terr:[5.84,3.4,'Terraço']}}),
 g59:derive('q40',{nome:'Garden 1 Quarto 59 m²',
  addRooms:{terr:{nome:'Terraço',r:[[3.53,0,5.74,2.97],[4.41,2.97,5.74,4.49],[3.53,4.49,5.74,10.51]],fl:'deckOut',terr:true,open:true}},
  wallOps:{3:[[0.4,2.4,'g']],7:[[0.5,2.4,'g'],[4.2,0.9,'o']]},
  addWalls:[[3.53,0,5.74,0,E,[]],[3.53,10.51,5.74,10.51,E,[]]],addRails:[[5.74,0,5.74,10.51]],
  extra:F=>terrFurn(F,[['bench',5.35,1.4,-Math.PI/2,1.6],['plant',4.9,3.0,1.3,true],['plant',5.3,5.3,1.0,true],['t4',4.95,7.3],['sink',3.8,5.0,10.435,-1]]),
  stops:[...TYPES.q40.stops.slice(0,3),{id:'terr',path:[[4.1,8.7]],look:[4.8,1.5],txt:'Terraço privativo em toda a lateral do apartamento, do quarto à cozinha.'},...TYPES.q40.stops.slice(3)],
  addLabels:{terr:[4.65,6.0,'Terraço']}}),
 g40:derive('s33',{nome:'Studio Garden 40 m²',
  addRooms:{terr:{nome:'Terraço',r:[[7.5,1.73,8.98,5.32]],fl:'deckOut',terr:true,open:true}},
  wallOps:{5:[[2.55,0.8,'o'],[3.35,1.65,'g']]},
  addWalls:[[7.5,1.73,8.98,1.73,E,[]],[7.5,5.32,8.98,5.32,E,[]]],addRails:[[8.98,1.73,8.98,5.32]],
  extra:F=>terrFurn(F,[['arm',8.55,2.6,-Math.PI/2],['arm',8.55,4.0,-Math.PI/2],['plant',8.55,4.9,1.1,true]]),
  stops:[...TYPES.s33.stops,{id:'terr',path:[[5.4,2.68],[6.8,2.68],[7.3,2.95],[7.85,2.98]],look:[8.6,4.6],txt:'Terraço privativo ligado ao quarto.'}],addLabels:{terr:[8.24,3.6,'Terraço']}}),
 /* ---------- 5º ao 14º: final 11 ---------- */
 s32:derive('s33',{nome:'Studio 32 m²',mirror:[1,-1]}),

 /* ---------- 2 suítes 58 m² (612 a 1412) ---------- */
 d58:{nome:'2 Suítes 58 m²',auto:true,
  rooms:{coz:{nome:'Cozinha e serviço',zone:'soc',r:[[0,0,1.62,4.95]],fl:'tile',light:[.8,2.4]},
   sala:{nome:'Estar e jantar',zone:'soc',r:[[1.62,0,4.53,4.95]],fl:'floor',light:[3.1,2.6]},
   circ:{nome:'Circulação',zone:'soc',r:[[4.53,1.75,6.86,3.09]],fl:'floor',light:[5.6,2.4]},
   s1:{nome:'Suíte principal',r:[[4.95,0,6.86,1.75],[6.86,0,10.2,3.09]],fl:'floor',light:[8.4,1.4]},
   b1:{nome:'Banho social',r:[[4.53,3.09,6.1,5.9]],fl:'tile',light:[5.3,4.5]},
   s2:{nome:'Suíte 2',r:[[6.1,3.09,9.05,5.9]],fl:'floor',light:[7.6,4.5]},
   b2:{nome:'Banho da suíte 2',r:[[9.05,3.09,10.57,5.9]],fl:'tile',light:[9.8,4.5]},
   corr:{nome:'Hall do andar',r:[[1.2,-1.6,3.2,0]],fl:'hallTile',out:true,light:[2.2,-.8]}},
  open:[[2.2,0,.9,'d',1],[5.6,1.75,.8,'o'],[6.86,2.45,.8,'d',1],[6.45,3.09,.62,'d',1],[5.3,3.09,.7,'d',1],[9.05,4.45,.7,'d',1],
   [0,1.6,1.1,'w'],[3.45,4.95,1.6,'w'],[8.5,0,2.0,'w'],[10.2,1.5,1.6,'w'],[7.95,5.9,1.6,'w'],[5.4,5.9,.6,'wh'],[9.8,5.9,.6,'wh']],
  furnish:F=>{const M=F.M;
   F.fridge(.405,.42,Math.PI/2);F.counterV(.8,4.6,.075,1,[{t:'sink',z:1.7},{t:'cook',z:2.7},{t:'washer',z:4.1}],[[.8,2.2],[3.2,4.6]]);
   F.cabinet(1.76,2.2,.28,1.4,1.9);
   F.ovalTable(3.43,1.12,.72,.42,[[2.95,.55,0],[3.43,.55,0],[3.91,.55,0],[2.95,1.69,Math.PI],[3.43,1.69,Math.PI],[3.91,1.69,Math.PI]]);
   F.sofa(2.25,3.3,Math.PI/2,1.9,.8);F.coffee(3.35,3.3,.25);F.tv(4.455,3.35,-Math.PI/2,1.6);F.rug(3.3,3.35,2.1,1.9,M.rug3);F.plant(4.2,4.6,.8);
   F.wardrobe(5.9,.33,0,1.85,.52);F.bed(8.55,1.12,0,1.58,1.95);F.nightstand(7.5,.42,0);F.nightstand(9.6,.42,0);F.rug(8.55,1.6,2.4,2.2,M.rug);
   F.wardrobe(6.38,4.85,Math.PI/2,1.9,.45);F.bed(8.1,3.63,-Math.PI/2,.86,1.8);F.bed(8.1,5.3,-Math.PI/2,.86,1.8);
   F.vanity(4.79,3.75,Math.PI/2,.7,false);F.toilet(4.86,4.55,Math.PI/2);F.shower(4.58,5.0,6.05,5.85,[4.58,5.0,5.6,5.0]);F.showerHead(5.3,5.6);
   F.vanity(10.27,3.65,-Math.PI/2,.7,false);F.toilet(10.22,4.75,-Math.PI/2);F.shower(9.1,5.1,10.52,5.85,[9.1,5.1,10.0,5.1]);F.showerHead(9.8,5.6);},
  start:[2.2,-1.0,Math.PI],
  stops:[{id:'sala',path:[[2.2,.9],[2.6,2.0]],look:[4.4,3.6],txt:'Estar e jantar para 6, integrados à cozinha.'},
   {id:'coz',path:[[1.2,2.3]],look:[.2,2.3],txt:'Cozinha linear com área de serviço no mesmo ambiente.'},
   {id:'s1',path:[[7.3,2.75]],look:[8.5,.6],txt:'Suíte principal com closet e janelas em duas fachadas.'},
   {id:'b1',path:[[5.5,3.75]],look:[5.3,5.6],txt:'Banho social, que também atende a sala.'},
   {id:'s2',path:[[6.9,3.9]],look:[8.6,4.5],txt:'Segunda suíte com duas camas de solteiro, armário e banho próprio.'}],
  labels:{sala:[3.1,2.6,'Estar'],coz:[.8,2.5,'Coz.'],s1:[8.4,1.5,'Suíte'],b1:[5.3,4.6,'Banho'],s2:[7.6,4.6,'Suíte 2'],b2:[9.8,4.6,'B.']}},
 /* ---------- 2 suítes 613 a 1413 ---------- */
 d613:{nome:'2 Suítes',auto:true,
  rooms:{s1:{nome:'Suíte principal',r:[[.67,0,4.44,3.07],[3.33,3.07,4.44,4.44]],fl:'floor',light:[2.5,1.5]},
   b1:{nome:'Banho da suíte',r:[[.67,3.07,3.33,4.33]],fl:'tile',light:[2.0,3.7]},
   b2:{nome:'Banho social',r:[[.11,4.33,2.4,6.11]],fl:'tile',light:[1.2,5.2]},
   circ:{nome:'Circulação',zone:'soc',r:[[2.4,4.44,6.44,6.11]],fl:'floor',light:[3.5,5.3]},
   sala:{nome:'Estar e jantar',zone:'soc',r:[[4.11,6.11,6.44,11.56],[3.44,6.11,4.11,8.89]],fl:'floor',light:[5.3,8.2]},
   s2:{nome:'Suíte 2',r:[[0,6.11,3.44,8.89]],fl:'floor',light:[1.7,7.5]},
   coz:{nome:'Cozinha e serviço',zone:'soc',r:[[1.67,8.89,4.11,13.11]],fl:'tile',light:[2.9,11.0]},
   corr:{nome:'Hall do andar',r:[[6.44,4.44,8.1,6.11]],fl:'hallTile',out:true,light:[7.2,5.3]}},
  open:[[6.44,5.3,.9,'d',-1],[3.33,3.53,.65,'d',-1],[3.9,4.44,.8,'o'],[2.4,5.25,.7,'d',-1],[3.0,6.11,.8,'d',1],
   [2.5,0,2.0,'w'],[.67,1.5,1.6,'w'],[.67,3.7,.6,'wh'],[.11,5.2,.6,'wh'],[0,7.5,1.8,'w'],[6.44,8.2,2.6,'w'],[5.3,11.56,1.6,'w'],[1.67,11.6,1.0,'w'],[2.9,13.11,.8,'wh']],
  furnish:F=>{const M=F.M;
   F.bed(2.3,1.25,0,1.58,1.95);F.nightstand(1.25,.42,0);F.nightstand(3.35,.42,0);F.wardrobe(4.13,1.55,-Math.PI/2,2.8,.5);F.rug(2.3,1.7,2.4,2.2,M.rug);
   F.shower(.72,3.12,1.5,4.28,[1.5,3.12,1.5,3.9]);F.showerHead(1.0,3.4);F.toilet(1.95,3.98,Math.PI);F.vanity(2.6,4.04,Math.PI,.62,false);
   F.toilet(.49,5.55,Math.PI/2);F.vanity(1.7,4.67,0,.65,false);
   F.bed(.6,7.75,Math.PI,.86,1.9);F.bed(1.8,7.75,Math.PI,.86,1.9);F.nightstand(1.2,8.6,Math.PI);F.wardrobe(3.11,7.85,-Math.PI/2,1.9,.55);
   F.sofa(6.06,7.1,-Math.PI/2,2.4,.75);F.sofa(4.75,6.65,0,.8,.76,M.fabric2);F.coffee(5.0,7.55,.25);F.rug(5.2,7.4,2.0,2.4,M.rug3);
   F.ovalTable(5.78,10.2,.6,.45,[[5.5,9.55,0],[6.05,9.55,0],[5.5,10.85,Math.PI],[6.05,10.85,Math.PI]]);F.pendant(5.78,10.2,1.7);
   F.fridge(2.05,9.3,Math.PI/2);F.counterV(9.7,12.9,1.745,1,[{t:'sink',z:10.8},{t:'cook',z:11.6},{t:'washer',z:12.5}],[[9.7,10.4],[12.0,12.9]]);
   F.cabinet(3.82,10.6,.44,1.6,1.05);F.stool(3.4,10.2,.65);F.stool(3.4,11.0,.65);},
  start:[7.4,5.3,Math.PI/2],
  stops:[{id:'sala',path:[[4.5,8.3]],look:[5.6,9.6],txt:'Estar amplo e jantar para 4, com janela em toda a lateral.'},
   {id:'coz',path:[[4.0,9.0],[3.0,9.3]],look:[2.6,12.4],txt:'Cozinha com bancada de refeições e área de serviço.'},
   {id:'s2',path:[[2.6,6.65]],look:[1.2,7.8],txt:'Suíte 2 com duas camas e armário.'},
   {id:'b2',path:[[2.0,5.3]],look:[.6,5.0],txt:'Banho social.'},
   {id:'s1',path:[[3.9,5.3],[3.9,3.7],[3.9,2.9]],look:[1.6,1.2],txt:'Suíte principal com armário de parede e janelas em duas fachadas.'},
   {id:'b1',path:[[3.0,3.45]],look:[1.0,3.7],txt:'Banho da suíte com box.'}],
  labels:{s1:[2.5,1.6,'Suíte'],b2:[1.2,5.3,'Banho'],s2:[1.7,7.6,'Suíte 2'],sala:[5.3,8.6,'Estar'],coz:[2.9,11.2,'Coz.']}},
 /* ---------- 1 quarto 16º a 21º (1603 a 2103) ---------- */
 c1603:{nome:'1 Quarto',auto:true,
  rooms:{coz:{nome:'Cozinha e serviço',zone:'soc',r:[[0,0,2.2,3.94]],fl:'tile',light:[1.1,2.0]},
   sala:{nome:'Estar e jantar',zone:'soc',r:[[0,3.94,4.18,7.33]],fl:'floor',light:[2.1,5.6]},
   circ:{nome:'Circulação',zone:'soc',r:[[2.66,7.33,4.18,8.8]],fl:'floor'},
   banho:{nome:'Banho',r:[[0,7.33,2.66,8.8]],fl:'tile',light:[1.3,8.0]},
   quarto:{nome:'Quarto',r:[[.59,8.8,4.18,11.7]],fl:'floor',light:[2.4,10.2]},
   corr:{nome:'Hall do andar',r:[[4.18,6.2,5.8,7.7]],fl:'hallTile',out:true,light:[5.0,6.95]}},
  open:[[4.18,6.95,.8,'d',-1],[2.66,8.34,.7,'d',-1],[3.15,8.8,.7,'d',1],[0,1.3,1.6,'w'],[0,5.5,2.2,'w'],[3.2,3.94,1.4,'w'],[2.2,11.7,1.6,'w'],[.59,10.2,1.6,'w'],[0,8.0,.6,'wh']],
  furnish:F=>{const M=F.M;
   F.counterV(.4,3.35,2.125,-1,[{t:'cook',z:2.2},{t:'sink',z:2.85}],[[.4,1.9],[2.5,3.35]]);F.fridge(1.8,3.68,-Math.PI/2);F.washer(.42,.9,Math.PI/2);F.washer(.42,1.6,Math.PI/2);
   F.sofa(.55,5.85,Math.PI/2,1.8,.8);F.coffee(1.65,5.85,.3);F.rug(1.9,5.6,2.4,2.4,M.rug3);
   F.roundTable(3.6,5.6,.5,[[2.95,5.6,Math.PI/2],[3.6,4.95,0],[3.6,6.25,Math.PI]]);F.tv(2.35,4.15,0,1.6);
   F.shower(.05,7.38,.95,8.75,[.95,7.4,.95,8.2]);F.showerHead(.4,7.7);F.toilet(1.38,7.68,0);F.vanity(2.15,7.62,0,.65,false);
   F.cabinet(3.82,8.0,.5,1.4,2.2);
   F.bed(2.2,10.45,Math.PI,1.58,1.95);F.nightstand(1.15,11.4,Math.PI);F.nightstand(3.25,11.4,Math.PI);F.wardrobe(3.82,10.2,-Math.PI/2,2.5,.56);F.rug(2.2,10.3,2.3,2.1,M.rug);},
  start:[5.2,6.95,Math.PI/2],
  stops:[{id:'sala',path:[[3.4,6.95],[2.6,6.6]],look:[.6,5.3],txt:'Estar e jantar integrados, com janela em duas faces.'},
   {id:'coz',path:[[1.0,4.6],[.95,3.6]],look:[1.3,.8],txt:'Cozinha linear com área de serviço ao fundo.'},
   {id:'banho',path:[[1.95,8.3]],look:[.8,8.0],txt:'Banho com box e bancada.'},
   {id:'quarto',path:[[3.15,8.4],[3.15,9.2]],look:[1.6,10.8],txt:'Quarto com armário de parede inteira.'}],
  labels:{coz:[1.1,2.1,'Cozinha'],sala:[2.1,5.7,'Estar'],banho:[1.3,8.1,'Banho'],quarto:[2.4,10.3,'Quarto']}},
 /* ---------- 2 suítes 1601 a 2101 ---------- */
 t1601:{nome:'2 Suítes',auto:true,
  rooms:{s1:{nome:'Suíte principal',r:[[1.0,0,4.67,3.18]],fl:'floor',light:[2.9,1.5]},
   bA:{nome:'Banho da suíte',r:[[.48,3.18,3.45,4.51]],fl:'tile',light:[2.0,3.8]},
   bB:{nome:'Banho social',r:[[.48,4.51,3.45,5.97]],fl:'tile',light:[2.0,5.2]},
   circ:{nome:'Circulação',zone:'soc',r:[[3.45,3.18,4.67,7.16]],fl:'floor',light:[4.0,5.2]},
   s2:{nome:'Suíte 2',r:[[.21,5.97,3.45,9.0]],fl:'floor',light:[1.8,7.5]},
   sala:{nome:'Estar',zone:'soc',r:[[3.45,7.16,6.18,12.2]],fl:'floor',light:[4.8,9.4]},
   jantar:{nome:'Jantar',zone:'soc',r:[[1.67,9.0,3.45,12.2]],fl:'floor'},
   coz:{nome:'Cozinha',zone:'soc',r:[[.21,9.0,1.67,12.2]],fl:'tile',light:[.9,10.6]},
   as:{nome:'Área de serviço',zone:'soc',r:[[.21,12.2,2.2,14.7]],fl:'tile',light:[1.2,13.4]},
   corr:{nome:'Hall do andar',r:[[3.6,12.2,5.6,13.8]],fl:'hallTile',out:true,light:[4.6,13.0]}},
  open:[[4.45,12.2,.9,'d',-1],[4.1,3.18,.8,'d',-1],[3.45,3.85,.65,'d',-1],[3.45,5.25,.65,'d',-1],[3.45,6.6,.8,'d',-1],
   [2.8,0,1.8,'w'],[4.67,1.6,1.6,'w'],[.48,3.8,.6,'wh'],[.48,5.2,.6,'wh'],[.21,7.5,1.8,'w'],[6.18,9.4,2.2,'w'],[5.4,7.16,1.2,'w'],[.21,10.6,1.2,'w'],[.21,13.4,.6,'wh']],
  furnish:F=>{const M=F.M;
   F.wardrobe(1.45,1.6,Math.PI/2,2.8,.6);F.bed(3.13,1.3,0,1.58,1.95);F.nightstand(2.05,.42,0);F.nightstand(4.22,.42,0);F.rug(3.1,1.7,2.4,2.2,M.rug);
   F.shower(.53,3.23,1.2,4.46,[1.2,3.23,1.2,4.0]);F.showerHead(.85,3.5);F.toilet(1.7,3.53,0);F.vanity(2.75,3.47,0,.65,false);
   F.shower(.53,4.56,1.2,5.92,[1.2,4.56,1.2,5.3]);F.showerHead(.85,5.6);F.toilet(1.7,5.62,Math.PI);F.vanity(2.75,5.68,Math.PI,.65,false);
   F.bed(.75,7.95,Math.PI,.9,1.9);F.bed(1.85,7.95,Math.PI,.9,1.9);F.nightstand(1.3,8.8,Math.PI);F.wardrobe(3.12,8.05,-Math.PI/2,1.7,.56);
   F.counterV(9.3,11.3,.285,1,[{t:'cook',z:9.6},{t:'sink',z:10.6}],[[9.3,11.3]]);F.fridge(.6,11.85,Math.PI/2);
   F.ovalTable(2.6,10.4,.5,.55,[[2.3,9.65,0],[2.9,9.65,0],[2.3,11.15,Math.PI],[2.9,11.15,Math.PI]]);F.pendant(2.6,10.4,1.7);
   F.sofa(4.95,7.95,0,2.0,.75);F.sofa(5.75,9.3,-Math.PI/2,1.5,.7);F.coffee(4.9,9.1,.3);F.sofa(4.9,10.45,Math.PI,.8,.76,M.fabric2);F.rug(4.9,9.3,2.4,2.6,M.rug3);F.plant(5.8,10.7,1.0,true);
   F.washer(.6,13.3,Math.PI/2);F.vanity(.5,14.1,Math.PI/2,.5,false);},
  start:[4.45,13.4,0],
  stops:[{id:'sala',path:[[3.75,11.3]],look:[5.0,8.0],txt:'Estar com sofá em L e janela ampla para a fachada.'},
   {id:'jantar',path:[[3.6,10.4]],look:[1.2,10.4],txt:'Jantar para 4 ao lado da cozinha.'},
   {id:'coz',path:[[1.3,11.6]],look:[.4,9.8],txt:'Cozinha linear com área de serviço separada.'},
   {id:'s2',path:[[2.6,6.6]],look:[1.2,7.9],txt:'Suíte 2 com duas camas e armário.'},
   {id:'bB',path:[[2.6,5.2]],look:[1.0,5.2],txt:'Banho social.'},
   {id:'s1',path:[[4.0,5.0],[4.1,3.3],[4.1,2.6]],look:[2.4,1.0],txt:'Suíte principal com armário e janelas em duas fachadas.'},
   {id:'bA',path:[[2.6,3.95]],look:[1.0,3.8],txt:'Banho da suíte.'}],
  labels:{s1:[2.9,1.6,'Suíte'],s2:[1.8,7.6,'Suíte 2'],sala:[4.8,9.6,'Estar'],coz:[.9,10.6,'Coz.'],jantar:[2.6,10.4,'Jantar']}},
 /* ---------- 2 suítes 1602 a 2102 ---------- */
 t1602:{nome:'2 Suítes',auto:true,
  rooms:{coz:{nome:'Cozinha e serviço',zone:'soc',r:[[4.76,0,8.23,2.37]],fl:'tile',light:[6.5,1.2]},
   sala:{nome:'Estar e jantar',zone:'soc',r:[[4.76,2.37,8.23,7.4]],fl:'floor',light:[6.5,4.6]},
   circ:{nome:'Circulação',zone:'soc',r:[[1.67,5.45,4.76,7.4],[2.96,7.4,4.0,8.9]],fl:'floor',light:[3.2,6.4]},
   sA:{nome:'Suíte 2',r:[[.05,7.4,2.96,10.9]],fl:'floor',light:[1.5,9.1]},
   bA:{nome:'Banho social',r:[[2.96,8.9,4.0,12.0]],fl:'tile',light:[3.5,10.4]},
   sB:{nome:'Suíte principal',r:[[4.0,7.4,7.2,10.5]],fl:'floor',light:[5.6,9.0]},
   bB:{nome:'Banho da suíte',r:[[4.0,10.5,7.2,11.9]],fl:'tile',light:[5.6,11.2]},
   corr:{nome:'Hall do andar',r:[[1.67,3.9,3.6,5.45]],fl:'hallTile',out:true,light:[2.6,4.7]}},
  open:[[2.5,5.45,.9,'d',1],[2.96,8.44,.8,'d',-1],[3.48,8.9,.65,'d',1],[4.0,8.47,.8,'d',1],[5.0,10.5,.7,'d',1],
   [6.5,0,1.0,'wh'],[8.23,4.6,3.0,'w'],[.05,9.1,1.8,'w'],[7.2,9.0,1.6,'w'],[6.0,11.9,.6,'wh'],[3.5,12.0,.5,'wh']],
  furnish:F=>{const M=F.M;
   F.counterH(5.15,7.9,.075,1,[{t:'sink',x:6.0},{t:'cook',x:7.0},{t:'washer',x:7.6}],[[5.15,6.5],[7.3,7.9]]);F.fridge(5.165,1.85,Math.PI/2);
   F.ovalTable(6.6,3.45,.85,.45,[[6.0,2.9,0],[6.6,2.9,0],[7.2,2.9,0],[6.0,4.0,Math.PI],[6.6,4.0,Math.PI],[7.2,4.0,Math.PI]]);F.pendant(6.6,3.45,1.7);
   F.sofa(7.8,5.7,-Math.PI/2,2.2,.75);F.tv(4.835,5.6,Math.PI/2,1.6);F.coffee(6.6,5.6,.3);F.rug(6.5,5.6,2.6,2.2,M.rug3);
   F.wardrobe(1.5,7.75,0,2.6,.55);F.bed(1.05,8.68,Math.PI/2,.86,1.9);F.bed(1.05,10.1,Math.PI/2,.86,1.9);F.nightstand(.3,9.4,Math.PI/2);
   F.vanity(3.19,9.95,Math.PI/2,.6,false,.32);F.toilet(3.3,10.85,Math.PI/2);F.shower(3.01,11.3,3.95,11.95,[3.01,11.3,3.42,11.3]);
   F.wardrobe(5.6,7.73,0,3.0,.55);F.bed(6.2,9.0,-Math.PI/2,1.58,1.95);F.nightstand(6.98,10.05,-Math.PI/2);
   F.vanity(4.37,10.79,0,.58,false);F.toilet(5.7,10.85,0);F.shower(6.2,10.55,7.15,11.85,[6.2,10.55,6.2,11.3]);F.showerHead(6.8,11.5);},
  start:[2.5,4.4,Math.PI],
  stops:[{id:'circ',path:[[2.5,6.3]],look:[6.0,6.0],txt:'Entrada com circulação que separa a área social das suítes.'},
   {id:'sala',path:[[4.4,6.4],[5.6,6.3]],look:[6.6,2.0],txt:'Estar e jantar para 6 com janela em toda a fachada.'},
   {id:'coz',path:[[5.6,3.0],[6.6,1.6]],look:[6.6,0],txt:'Cozinha linear com área de serviço integrada.'},
   {id:'sB',path:[[5.6,3.0],[4.4,6.4],[4.7,8.5]],look:[6.6,9.0],txt:'Suíte principal com armário de parede e banho próprio.'},
   {id:'sA',path:[[2.45,8.75]],look:[.6,9.4],txt:'Suíte 2 com duas camas.'},
   {id:'bA',path:[[3.65,9.6]],look:[3.5,11.5],txt:'Banho social.'}],
  labels:{coz:[6.5,1.2,'Cozinha'],sala:[6.5,4.8,'Estar'],sA:[1.5,9.2,'Suíte 2'],sB:[5.6,9.1,'Suíte'],bB:[5.6,11.3,'Banho']}},
 /* ---------- 15º: High Gardens ---------- */
 h1502:{nome:'High Garden 2 Suítes 122 m²',auto:true,
  rooms:{as:{nome:'Área de serviço externa',zone:'tz',r:[[4.87,0,8.29,1.76]],fl:'deckOut',terr:true,open:true},
   coz:{nome:'Cozinha',zone:'soc',r:[[5.13,1.76,8.29,4.92]],fl:'tile',light:[6.7,3.3]},
   sala:{nome:'Estar e jantar',zone:'soc',r:[[5.13,4.92,8.29,9.92]],fl:'floor',light:[6.7,7.4]},
   circ:{nome:'Circulação',zone:'soc',r:[[1.71,8.08,5.13,9.92],[2.97,9.92,3.95,11.5]],fl:'floor',light:[3.4,9.0]},
   sC:{nome:'Suíte 2',r:[[.08,9.92,2.97,13.2]],fl:'floor',light:[1.5,11.5]},
   tC:{nome:'Terraço da suíte 2',r:[[.08,13.2,2.97,14.4]],fl:'deckOut',terr:true,open:true},
   bC:{nome:'Banho da suíte 2',r:[[2.97,11.5,3.95,14.4]],fl:'tile',light:[3.46,12.9]},
   sD:{nome:'Suíte principal',r:[[3.95,9.92,7.24,13.1]],fl:'floor',light:[5.6,11.5]},
   bD:{nome:'Banho da suíte',r:[[3.95,13.1,7.45,14.5]],fl:'tile',light:[5.7,13.8]},
   terr:{nome:'Terraço',zone:'tz',r:[[8.29,0,10.6,15.7],[7.24,9.92,8.29,13.1],[7.45,13.1,8.29,15.7]],fl:'deckOut',terr:true,open:true},
   corr:{nome:'Hall do andar',r:[[0,8.08,1.71,9.92]],fl:'hallTile',out:true,light:[.85,9.0]}},
  open:[[1.71,9.0,.9,'d',1],[6.5,1.76,.9,'w'],[8.29,3.3,2.2,'g'],[8.29,6.3,1.6,'o'],[8.29,8.4,2.0,'g'],[2.97,10.92,.8,'d',-1],[3.46,11.5,.65,'d',1],[3.95,10.97,.8,'d',1],[5.5,13.1,.7,'d',1],
   [7.24,11.6,1.8,'g'],[2.45,13.2,.8,'o'],[1.2,13.2,1.4,'g'],[.08,11.5,1.8,'w'],[5.7,14.5,.6,'wh'],[3.46,14.4,.5,'wh']],
  furnish:F=>{const M=F.M;
   F.counterH(5.6,8.1,1.835,1,[{t:'sink',x:6.4},{t:'cook',x:7.5}],[[5.6,6.0],[7.0,8.1]]);F.fridge(5.535,4.45,Math.PI/2);
   grp(7.05,3.75,0,true);B(1.34,.92,.7,M.cabinet,0,0,0);B(1.38,.035,.76,M.stone,0,.92,0);F.stool(6.62,4.35);F.stool(7.05,4.35);F.stool(7.48,4.35);
   F.ovalTable(6.7,6.1,.7,.45,[[6.25,5.5,0],[6.7,5.5,0],[7.15,5.5,0],[6.25,6.7,Math.PI],[6.7,6.7,Math.PI],[7.15,6.7,Math.PI]]);F.pendant(6.7,6.1,1.7);
   F.sofa(7.85,8.4,-Math.PI/2,2.2,.8);F.tv(5.205,8.3,Math.PI/2,1.6);F.coffee(6.6,8.3,.3);F.rug(6.7,8.4,2.6,2.2,M.rug3);
   F.sideboard(3.4,8.3,0,2.0,.35);
   F.wardrobe(1.5,10.2,0,2.7,.5);F.bed(1.05,11.3,Math.PI/2,.86,1.9);F.bed(1.05,12.6,Math.PI/2,.86,1.9);
   F.vanity(3.2,12.6,Math.PI/2,.6,false,.32);F.toilet(3.3,13.25,Math.PI/2);F.shower(3.0,13.65,3.9,14.35,[3.0,13.65,3.4,13.65]);
   F.wardrobe(5.6,10.25,0,3.0,.55);F.bed(6.2,11.62,-Math.PI/2,1.58,1.95);F.nightstand(6.98,12.8,-Math.PI/2);
   F.vanity(4.5,13.39,0,.7,false);F.toilet(6.1,13.45,0);F.shower(6.5,13.15,7.4,14.45,[6.5,13.15,6.5,13.9]);F.showerHead(7.0,14.1);
   terrFurn(F,[['rt',9.3,.9],['bench',10.2,3.9,-Math.PI/2,2.0],['arm',9.6,6.8,-Math.PI/2],['arm',9.6,8.4,-Math.PI/2],['plant',10.1,5.6,1.2,true],['plant',10.1,9.6,1.2,true],['lounger',9.4,12.2,0],['arm',8.0,13.9,Math.PI/2],['plant',.6,13.9,.9],['plant',5.3,.6,1.1,true]]);},
  start:[.6,9.0,-Math.PI/2],
  stops:[{id:'sala',path:[[2.6,9.0],[5.6,8.9],[5.9,8.0]],look:[6.6,5.0],txt:'Estar e jantar abertos para um terraço que acompanha todo o apartamento.'},
   {id:'coz',path:[[5.9,5.2],[6.3,4.6]],look:[6.6,2.0],txt:'Cozinha com ilha e área de serviço externa.'},
   {id:'terr',path:[[7.6,6.3],[9.2,6.3],[9.3,9.3]],look:[9.3,2.0],txt:'Terraço de 15 m de extensão, com mesa, estar e espreguiçadeira.'},
   {id:'sD',path:[[4.7,11.6]],look:[6.6,11.7],txt:'Suíte principal com saída para o terraço e banho com box.'},
   {id:'sC',path:[[2.45,11.7]],look:[.8,12.0],txt:'Suíte 2 com duas camas e terraço próprio.'}],
  labels:{coz:[6.7,3.4,'Cozinha'],sala:[6.7,7.4,'Estar'],sC:[1.5,11.5,'Suíte 2'],sD:[5.6,11.6,'Suíte'],terr:[9.4,8.0,'Terraço']}},
 h1501:{nome:'High Garden 1 Suíte 109 m²',auto:true,
  rooms:{s1:{nome:'Suíte',r:[[3.44,2.8,6.8,5.55]],fl:'floor',light:[5.1,4.2]},
   bA:{nome:'Banho da suíte',r:[[2.8,5.55,5.79,7.2]],fl:'tile',light:[4.3,6.4]},
   bB:{nome:'Banho social',r:[[2.8,7.2,5.79,8.67]],fl:'tile',light:[4.3,7.9]},
   circ:{nome:'Circulação',zone:'soc',r:[[5.79,5.55,6.8,9.87]],fl:'floor',light:[6.3,7.6]},
   q2:{nome:'Quarto',r:[[2.4,8.67,5.79,11.47]],fl:'floor',light:[4.1,10.0]},
   coz:{nome:'Cozinha',zone:'soc',r:[[2.4,11.47,5.13,14.27]],fl:'tile',light:[3.8,12.9]},
   as:{nome:'Área de serviço',zone:'soc',r:[[2.4,14.27,4.19,17.1]],fl:'tile',light:[3.3,15.6]},
   sala:{nome:'Estar e jantar',zone:'soc',r:[[5.13,9.87,8.45,14.8]],fl:'floor',light:[6.8,12.3]},
   tL:{nome:'Terraço',r:[[.11,8.67,2.4,17.1]],fl:'deckOut',terr:true,open:true},
   tR:{nome:'Terraço',zone:'tR',r:[[6.8,2.8,9.52,9.87],[8.45,9.87,11.2,14.67]],fl:'deckOut',terr:true,open:true},
   corr:{nome:'Hall do andar',r:[[5.4,14.8,7.4,16.4]],fl:'hallTile',out:true,light:[6.4,15.6]}},
  open:[[6.3,14.8,.9,'d',-1],[6.3,5.55,.8,'d',-1],[5.79,6.4,.65,'d',-1],[5.79,7.9,.65,'d',-1],[5.79,9.2,.8,'d',-1],
   [6.8,3.8,1.6,'g'],[5.0,2.8,1.8,'w'],[2.4,9.25,.9,'o'],[2.4,10.5,1.4,'g'],[2.4,12.9,1.0,'w'],[2.4,15.6,1.0,'g'],[8.45,11.6,2.4,'g'],[8.45,13.5,1.0,'o'],[6.8,8.2,1.0,'o'],[2.8,6.4,.6,'wh'],[2.8,7.9,.6,'wh']],
  furnish:F=>{const M=F.M;
   F.wardrobe(3.72,4.2,Math.PI/2,2.5,.55);F.bed(5.2,3.9,0,1.58,1.9);F.nightstand(4.2,3.05,0);F.nightstand(6.25,3.05,0);F.rug(5.2,4.3,2.3,2.2,M.rug);
   F.shower(2.85,5.6,3.6,7.15,[3.6,5.6,3.6,6.4]);F.showerHead(3.2,5.9);F.toilet(4.2,5.9,0);F.vanity(5.2,5.84,0,.65,false);
   F.shower(2.85,7.25,3.6,8.62,[3.6,7.25,3.6,8.0]);F.toilet(4.2,8.32,Math.PI);F.vanity(5.2,8.38,Math.PI,.65,false);
   F.bed(3.65,10.43,Math.PI,1.4,1.85);F.wardrobe(5.46,10.52,-Math.PI/2,1.75,.55);F.nightstand(2.75,11.2,Math.PI);
   F.counterH(2.8,4.9,11.52,1,[{t:'cook',x:3.7}],[[2.8,3.3],[4.1,4.9]]);F.counterV(12.3,13.7,2.475,1,[{t:'sink',z:12.9}],[]);F.fridge(2.805,14.0,Math.PI/2);
   F.roundTable(5.7,12.6,.45,[[5.7,11.95,0],[5.7,13.25,Math.PI],[5.05,12.6,Math.PI/2]]);
   F.sofa(7.1,10.35,0,1.8,.75);F.sofa(8.0,11.5,-Math.PI/2,1.2,.7);F.coffee(7.2,11.6,.3);F.sofa(7.45,12.75,Math.PI,.8,.76,M.fabric2);F.rug(7.2,11.7,2.2,2.4,M.rug3);
   F.washer(2.8,15.3,Math.PI/2);F.vanity(2.7,16.3,Math.PI/2,.5,false);
   terrFurn(F,[['lounger',.56,10.3,0],['lounger',1.32,10.3,0],['plant',.6,12.4,1.3,true],['t4',1.2,14.3],['plant',.6,16.4,1.0],['t4',8.3,4.7],['plant',9.0,3.2,1.2,true],['plant',9.0,7.5,1.2,true],['bench',10.6,12.0,-Math.PI/2,2.0],['plant',9.2,14.2,1.0]]);},
  start:[6.3,15.6,0],
  stops:[{id:'sala',path:[[6.55,12.2]],look:[8.0,10.8],txt:'Estar e jantar abertos para o terraço.'},
   {id:'coz',path:[[5.6,13.9],[4.3,13.3]],look:[3.2,12.0],txt:'Cozinha com área de serviço e acesso ao terraço lateral.'},
   {id:'tR',path:[[9.5,12.6]],look:[9.8,10.0],txt:'Terraço em L com estar e mesa ao ar livre.'},
   {id:'q2',path:[[4.9,9.4]],look:[3.4,10.6],txt:'Segundo quarto com armário e saída para o terraço.'},
   {id:'s1',path:[[6.3,9.2],[6.3,6.2],[6.3,5.1]],look:[4.6,3.6],txt:'Suíte com armário e porta de vidro para o terraço.'},
   {id:'tL',path:[[6.3,6.2],[1.95,11.7]],look:[1.3,15.0],txt:'Terraço lateral com espreguiçadeiras e mesa.'}],
  labels:{s1:[5.1,4.3,'Suíte'],q2:[4.1,10.1,'Quarto'],sala:[6.8,12.3,'Estar'],coz:[3.8,13.0,'Coz.'],tL:[1.25,13.0,'Terraço'],tR:[8.2,6.5,'Terraço']}},
 /* ---------- lazer 4º pavimento ---------- */
 lazer:{nome:'Áreas comuns',H:3.0,speed:1.6,
  rooms:{solar:{nome:'Solarium',r:[[0,0,3.05,8.0]],fl:'deckOut',open:true},
   grill:{nome:'Espaço grill',r:[[0,8.0,7.1,13.8]],fl:'deckOut',open:true},
   piscina:{nome:'Piscina climatizada',r:[[0,13.8,6.4,22.95]],fl:'deckOut',open:true},
   cowork:{nome:'Coworking',r:[[7.1,8.0,9.68,13.8]],fl:'floor',light:[8.4,10.9]},
   vest:{nome:'Hall dos elevadores',r:[[9.68,4.3,15.8,6.1]],fl:'hallTile',light:[12.7,5.2]},
   hall:{nome:'Hall social',r:[[12.4,6.1,14.6,13.8]],fl:'hallTile',light:[13.5,9.9]},
   escada:{nome:'Escada',r:[[14.6,6.1,18.2,13.8]],fl:'concrete'},
   circ:{nome:'Circulação',r:[[6.4,13.8,18.2,15.7]],fl:'hallTile',light:[12.3,14.75]},
   is:{nome:'Banheiro',r:[[6.4,15.7,7.9,18.4]],fl:'tile'},
   pne:{nome:'Banheiro PNE',r:[[7.9,15.7,10.0,18.4]],fl:'tile'},
   academia:{nome:'Academia',r:[[10.0,15.7,18.2,18.4],[6.4,18.4,18.2,22.7]],fl:'gym',light:[12.3,20.5]},
   festas:{nome:'Gourmet / festas',r:[[18.2,10.0,24.5,22.8]],fl:'floor',light:[21.3,13.0]},
   terraco:{nome:'Terraço do gourmet',r:[[24.5,10.0,29.2,22.9]],fl:'deckOut',open:true}},
  walls:[[3.05,0,3.05,8.0,E,[]],[3.05,8.0,9.68,8.0,E,[]],[7.1,8.0,7.1,13.8,I,[]],[7.1,13.8,9.68,13.8,I,[[1.1,.9,'d',-1]]],[6.4,13.8,7.1,13.8,I,[]],
   [6.4,13.8,6.4,22.95,E,[[.15,.75,'g'],[.9,.9,'o']]],[9.68,4.3,9.68,13.8,E,[]],[9.68,4.3,15.8,4.3,E,[[2.0,3.9,'wh']]],[15.8,4.3,15.8,6.1,E,[]],[14.6,6.1,18.2,6.1,I,[]],
   [14.6,6.1,14.6,13.8,I,[[1.4,.9,'d',1]]],[18.2,6.1,18.2,13.8,E,[]],[14.6,13.8,18.2,13.8,I,[]],
   [6.4,15.7,18.2,15.7,I,[[.2,.7,'d',1],[2.1,.9,'d',1],[3.7,.8,'g'],[4.6,.9,'d',1],[5.6,6.1,'g']]],
   [7.9,15.7,7.9,18.4,I,[]],[10.0,15.7,10.0,18.4,I,[]],[6.4,18.4,10.0,18.4,I,[]],
   [6.4,22.7,18.2,22.7,E,[[1.0,10.6,'w']]],[18.2,13.8,18.2,22.8,E,[[.2,1.4,'d',1]]],[18.2,10.0,24.5,10.0,E,[]],[18.2,22.8,24.5,22.8,E,[[.5,5.3,'w']]],
   [24.5,10.0,24.5,22.8,E,[[.3,5.0,'g'],[5.3,1.6,'o'],[7.0,5.6,'g']]]],
  rails:[[0,0,3.05,0],[0,0,0,22.95],[0,22.95,6.4,22.95],[24.5,10.0,29.2,10.0],[29.2,10.0,29.2,22.9],[24.5,22.9,29.2,22.9]],
  furnish:F=>{const M=F.M;
   F.elevators(9.73,6.15,12.35,13.75,12.37,[7.35,9.95,12.5]);F.stairs(14.65,6.15,18.15,13.75);F.plant(14.2,12.9,1.1,true);F.plant(15.3,4.8,1.0,true);
   grp(0,0);B(2.85,.5,.5,M.concrete,1.52,0,.3);for(let x=.4;x<3;x+=.5)F.plant(x,.3,.8,false,.5);
   F.lounger(.85,3.0,0);F.lounger(2.15,3.0,0);F.sofa(2.4,5.95,-Math.PI/2,.75,.75,M.throwc);F.sofa(2.4,7.4,-Math.PI/2,.75,.75,M.throwc);F.sideTable(2.45,6.68);
   grp(0,0);B(.55,.5,7.8,M.concrete,.32,0,9.5);for(let z=5.8;z<13.4;z+=.6)F.plant(.32,z,.85,false,.5);
   F.sofa(1.25,8.7,Math.PI/2,.75,.75,M.throwc);F.sofa(1.25,10.3,Math.PI/2,.75,.75,M.throwc);F.sideTable(1.25,9.5);
   F.pergola(2.95,8.4,5.9,13.6);F.ovalTable(4.6,10.6,.5,1.15,[[3.95,9.85,Math.PI/2],[3.95,10.6,Math.PI/2],[3.95,11.35,Math.PI/2],[5.25,9.85,-Math.PI/2],[5.25,10.6,-Math.PI/2],[5.25,11.35,-Math.PI/2]]);
   F.counterV(8.2,13.6,7.025,-1,[{t:'sink',z:9.6},{t:'grill',z:11.6}],[]);
   F.pool(.15,14.1,3.3,22.1);F.sofa(5.86,16.5,-Math.PI/2,.75,.75,M.fabric2);F.sofa(5.86,18.1,-Math.PI/2,.75,.75,M.fabric2);F.sideTable(5.85,17.3);
   F.lounger(4.8,19.6,-Math.PI/2);F.lounger(4.8,21.0,-Math.PI/2);grp(3.65,14.4);C(.03,.03,2.2,M.steel,0,0,0,8);C(.12,.12,.02,M.steel,0,2.2,0,16);F.plant(1.0,22.55,.8);F.plant(2.0,22.55,.8);
   F.bench(7.41,10.6,Math.PI/2,4.6,.5);grp(8.62,9.55,0,true);B(.55,.04,2.3,M.wood,0,.72,0);B(.04,.72,.5,M.metal,0,0,-.9);B(.04,.72,.5,M.metal,0,0,.9);F.chair(9.15,9.1,-Math.PI/2,house);F.chair(9.15,10.0,-Math.PI/2,house);
   grp(9.6,10.6,-Math.PI/2);B(1.2,.7,.03,M.screen,0,1.2,0);F.plant(8.8,12.9,.8);grp(8.4,12.6);C(.18,.18,.02,M.led,0,1.65,0,24,G,true);C(.01,.01,1.6,M.metal,0,0,0,6);
   F.toilet(6.85,18.04,Math.PI);F.vanity(6.69,16.95,Math.PI/2,.6,false);F.toilet(8.4,18.04,Math.PI);F.vanity(9.71,16.6,-Math.PI/2,.6,false);F.grab(8.95,18.33,0);
   grp(0,0);B(7.2,.012,2.55,M.black,14.5,.005,17.05);
   F.treadmill(9.15,20.9,0);F.treadmill(10.75,20.9,0);F.bike(7.6,20.9,0);F.bike(12.4,20.4,0);F.station(15.8,20.6,0);F.rack(10.7,17.1,Math.PI/2,1.6);grp(17.7,17.2,0,true);B(.6,.6,.6,M.wood,0,0,0);F.mirrorWall(18.13,19.2,-Math.PI/2,5.6);
   F.fridge(18.65,10.43,0);F.counterH(18.98,24.0,10.1,1,[{t:'sink',x:20.0},{t:'cook',x:22.3}],[[18.98,19.6],[20.6,21.8],[22.8,24.0]]);
   grp(21.25,13.05,0,true);B(3.5,.92,1.0,M.black,0,0,0);B(3.56,.04,1.06,M.stone,0,.92,0);for(let i=0;i<5;i++)F.stool(19.9+i*.68,13.95);
   F.ovalTable(21.35,17.15,.62,2.15,[...[15.6,16.4,17.2,18.0,18.8].map(z=>[20.45,z,Math.PI/2]),...[15.6,16.4,17.2,18.0,18.8].map(z=>[22.25,z,-Math.PI/2])]);
   F.pendant(21.35,16.2,1.9);F.sofa(23.9,21.0,-Math.PI/2,3.0,.85);F.sofa(22.6,22.25,Math.PI,1.6,.8);F.pouf(21.8,20.7);F.pouf(21.2,21.5);F.bench(18.5,20.1,Math.PI/2,4.6,.45);F.plant(18.7,22.4,1.0,true);F.rug(22.6,21.0,2.6,2.6,M.rug3);
   F.table4(25.9,12.7);F.table4(27.7,14.2);F.table4(25.9,16.2);F.pouf(25.9,20.3);F.pouf(26.7,20.0,M.linen);F.pouf(26.2,21.2);F.pouf(27.0,21.0);F.plant(28.6,22.3,1.3,true);F.plant(28.6,10.6,1.1,true);F.plant(24.9,22.3,1.0,true);},
  start:[13.5,7.0,Math.PI],
  stops:[{id:'hall',path:[[13.5,9.0]],look:[11.0,9.9],txt:'Hall com 3 elevadores e acesso direto a todo o lazer.'},
   {id:'cowork',path:[[13.5,14.75],[8.65,14.75],[8.65,13.1]],look:[8.3,9.0],txt:'Coworking e espaço conteúdo para trabalhar ou gravar sem sair do prédio.'},
   {id:'academia',path:[[8.65,14.75],[11.45,14.75],[11.45,16.8]],look:[14.5,20.8],txt:'Academia equipada, com área funcional e janela ampla.'},
   {id:'festas',path:[[11.45,14.75],[17.6,14.75],[19.3,14.75]],look:[21.3,18.6],txt:'Salão gourmet com cozinha, ilha e mesa para 10 pessoas.'},
   {id:'terraco',path:[[20.0,14.4],[23.6,14.4],[23.6,16.1],[25.2,16.1],[26.4,18.4]],look:[27.6,13.5],txt:'Terraço descoberto integrado ao gourmet, com mesas e puffs.'},
   {id:'grill',path:[[25.2,16.1],[23.6,16.1],[23.6,14.4],[19.3,14.75],[6.9,14.75],[5.6,14.75],[5.3,13.2]],look:[5.0,9.5],txt:'Espaço grill com churrasqueira, pia e mesa sob pergolado.'},
   {id:'piscina',path:[[4.6,15.2]],look:[1.8,20.0],txt:'Piscina climatizada com deck, poltronas e espreguiçadeiras.'},
   {id:'solar',path:[[3.6,13.6],[3.45,9.0],[2.45,8.6]],look:[1.4,1.5],txt:'Solarium com espreguiçadeiras e jardim.'}],
  labels:{solar:[1.5,4.0,'Solarium'],grill:[4.6,11.0,'Grill'],piscina:[1.7,18.5,'Piscina'],cowork:[8.4,11.0,'Cowork'],hall:[13.5,10.0,'Hall'],academia:[13.0,20.5,'Academia'],festas:[21.3,16.5,'Gourmet'],terraco:[26.8,16.5,'Terraço']}}
});
TYPES.h1503=derive('c1603',{nome:'High Garden 1 Quarto 62 m²',
 addRooms:{terr:{nome:'Terraço',r:[[-2.32,0,0,7.9]],fl:'deckOut',terr:true,open:true}},
 openReplace:TYPES.c1603.open.filter(o=>!(o[0]===0&&(o[1]===1.3||o[1]===5.5))),addOpen:[[0,1.3,1.6,'g'],[0,4.44,.8,'o'],[0,5.75,1.5,'g']],
 extra:F=>terrFurn(F,[['t4',-1.2,2.2],['bench',-1.95,5.2,Math.PI/2,2.0],['plant',-1.5,7.2,1.3,true],['plant',-.5,.4,.9]]),
 stops:[...TYPES.c1603.stops.slice(0,2),{id:'terr',path:[[-.9,4.3]],look:[-1.2,1.5],txt:'Terraço de 2,3 m de largura ao longo da cozinha e do estar.'},...TYPES.c1603.stops.slice(2)],addLabels:{terr:[-1.16,4.0,'Terraço']}});
TYPES.t1603=TYPES.c1603;
TYPES.g512=derive('d58',{nome:'Garden 2 Suítes 62 m²',addRooms:{terr:{nome:'Terraço',r:[[1.2,4.95,4.53,5.9]],fl:'deckOut',terr:true,open:true}},
 openReplace:TYPES.d58.open.filter(o=>!(o[1]===4.95)),addOpen:[[3.4,4.95,1.2,'o'],[2.2,4.95,1.0,'g']],extra:F=>terrFurn(F,[['plant',4.1,5.5,1.0,true],['arm',1.8,5.45,Math.PI]]),
 stops:[...TYPES.d58.stops.slice(0,1),{id:'terr',path:[[3.4,4.6],[3.4,5.4]],look:[1.6,5.5],txt:'Terraço privativo junto ao estar.'},...TYPES.d58.stops.slice(1)],addLabels:{terr:[2.9,5.5,'Terraço']}});
TYPES.g513=derive('d613',{nome:'Garden 2 Suítes 66 m²',addRooms:{terr:{nome:'Terraço',r:[[4.11,11.56,6.44,12.5]],fl:'deckOut',terr:true,open:true}},
 openReplace:TYPES.d613.open.filter(o=>!(o[1]===11.56)),addOpen:[[5.3,11.56,1.2,'o'],[6.0,11.56,.8,'g']],extra:F=>terrFurn(F,[['plant',6.0,12.1,1.0,true],['arm',4.6,12.05,Math.PI]]),
 stops:[...TYPES.d613.stops.slice(0,1),{id:'terr',path:[[5.3,10.9],[5.3,12.0]],look:[4.3,12.1],txt:'Terraço privativo junto ao jantar.'},...TYPES.d613.stops.slice(1)],addLabels:{terr:[5.3,12.1,'Terraço']}});

/* ---------------- montar a unidade ---------------- */
function bbox(t){let a=[1e9,1e9,-1e9,-1e9];for(const r of Object.values(t.rooms))for(const q of r.r){a[0]=Math.min(a[0],q[0]);a[1]=Math.min(a[1],q[1]);a[2]=Math.max(a[2],q[2]);a[3]=Math.max(a[3],q[3]);}return a;}
const area=k=>T.rooms[k].r.reduce((s,[a,b,c,d])=>s+(c-a)*(d-b),0);
function buildHouse(){
 if(house){scene.remove(house);house.traverse(o=>{if(o.geometry)o.geometry.dispose();});}
 if(!M.floor)M=makeMats(STYLES[styleKey]);house=new THREE.Group();scene.add(house);ceilings=[];colliders=[];solids=[];roomLights=[];WINS=[];DOORS=[];SOFTG=[];softs=[];NAV=null;MIRR.forEach(m=>m.dispose());MIRR=[];seed=5;
 BB=bbox(T);
 const slab=new THREE.Mesh(new THREE.BoxGeometry(BB[2]-BB[0]+2,.3,BB[3]-BB[1]+2),M.concrete);slab.position.set((BB[0]+BB[2])/2,-.151,(BB[1]+BB[3])/2);slab.receiveShadow=true;house.add(slab);
 for(const R0 of Object.values(T.rooms)){for(const r of R0.r){planeXZ(r[0],r[1],r[2],r[3],.002,M[R0.fl],R0.fl==='floor'?1.6:1.2);
   if(R0.open||R0.terr)continue;const ce=new THREE.Mesh(new THREE.BoxGeometry(r[2]-r[0]+.12,.12,r[3]-r[1]+.12),M.ceil);ce.position.set((r[0]+r[2])/2,H+.06,(r[1]+r[3])/2);ce.castShadow=ce.receiveShadow=true;house.add(ce);ceilings.push(ce);
   grp(0,0);{const w=r[2]-r[0],d=r[3]-r[1],sp=H>2.7?2.6:1.5,nx=Math.max(1,Math.round(w/sp)),nz=Math.max(1,Math.round(d/sp));for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)C(.045,.045,.008,M.spot,r[0]+(i+.5)*w/nx,H-.009,r[1]+(j+.5)*d/nz,16);}}
  if(R0.light)addLight(R0.light[0],H-.25,R0.light[1]);}
 const AW=T.auto?autoWalls(T):null;(AW?AW.walls:T.walls).forEach(buildWall);[...(T.rails||[]),...(AW?AW.rails:[])].forEach(buildRail);
 dressWindows();
 T.furnish(F);
 const bx=new THREE.Box3();solids.forEach(g=>{g.updateMatrixWorld(true);bx.setFromObject(g);colliders.push([bx.min.x,bx.min.z,bx.max.x,bx.max.z]);});
 SOFTG.forEach(g=>{g.updateWorldMatrix(true,true);bx.setFromObject(g);if(bx.min.y<1)softs.push([bx.min.x,bx.min.z,bx.max.x,bx.max.z]);});hangDoors();
 MX=(T.mirror||[1,1])[0];MZ=(T.mirror||[1,1])[1];house.scale.set(MX,1,MZ);
 if(MX<0||MZ<0)[colliders,softs]=[colliders,softs].map(L=>L.map(c=>{let [a,b,cc,d]=c;if(MX<0)[a,cc]=[-cc,-a];if(MZ<0)[b,d]=[-d,-b];return [a,b,cc,d];}));
 if(MX<0)BB=[-BB[2],BB[1],-BB[0],BB[3]];if(MZ<0)BB=[BB[0],-BB[3],BB[2],-BB[1]];
 buildWinLights();
 {let gl=0,fl=0;for(const W of WINS)if(W.sd)gl+=W.w*(W.hd-W.s);for(const k in T.rooms){const R0=T.rooms[k];if(!R0.terr&&!R0.open&&!R0.out)fl+=area(k);}envFit=Math.max(typeKey==='lazer'?.36:.45,Math.min(1,Math.pow(.2/Math.max(.05,gl/fl),.75)));}
 ceilings.forEach(c=>c.visible=mode==='walk');
 todCur.night=-1;
}

/* ---------------- céu e cidade ---------------- */
function boxUV(w,h,d,tw,th){const g=new THREE.BoxGeometry(w,h,d),uv=g.attributes.uv;for(let i=0;i<24;i++){if(i>=8&&i<16){uv.setXY(i,.004,.004);continue;}const fw=i<8?d:w;uv.setXY(i,uv.getX(i)*fw/tw,uv.getY(i)*h/th);}return g;}
function buildEnv(){
 envG.traverse(o=>{if(o.geometry)o.geometry.dispose();});envG.clear();envMats.forEach(m=>m.dispose());envMats=[];seed=99;cityPts=null;
 const gy=-(floorN*3.0+.3);envG.position.y=gy;const cx=(BB[0]+BB[2])/2,cz=(BB[1]+BB[3])/2;
 const mk=o=>{const m=new THREE.MeshStandardMaterial(o);envMats.push(m);return m;};
 const add=(geos,mat)=>{if(!geos.length)return;const me=new THREE.Mesh(mergeGeometries(geos,false),mat);envG.add(me);geos.forEach(g=>g.dispose());};
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(2600,2600),mk({color:'#3f4246',roughness:.95}));ground.rotation.x=-Math.PI/2;envG.add(ground);
 const fm=['#d9d3c7','#c2bbaf','#a39d94','#cdbb9f'].map(c=>mk({map:facadeTex(c,false),emissiveMap:facadeTex('',true),emissive:0xffffff,emissiveIntensity:0,roughness:.78}));
 const own=mk({map:facadeTex('#b9a98e',false),emissiveMap:facadeTex('',true),emissive:0xffffff,emissiveIntensity:0,roughness:.8});
 const twW=BB[2]-BB[0]+8,twD=BB[3]-BB[1]+8,twH=floorN*3.0;const tw=new THREE.Mesh(boxUV(twW,twH,twD,24,24),own);tw.position.set(cx,twH/2,cz);envG.add(tw);
 const G0=[[],[],[],[]],roofs=[],houses=[],tiles=[],walks=[],parks=[],treeP=[],lamps=[];
 const P=84,B0=70,x0=cx-15,z0=cz-51;
 for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
  const bx=x0+i*P,bz=z0+j*P,mx=bx+B0/2,mz=bz+B0/2;if(Math.hypot(mx-cx,mz-cz)>650)continue;
  const park=!(i===0&&j===0)&&rnd()<.1;
  const pl=new THREE.BoxGeometry(B0,.16,B0);pl.translate(mx,.08,mz);(park?parks:walks).push(pl);
  for(let k=0;k<5;k++){const u=7+k*14;if(rnd()<.6)treeP.push([bx+u,bz+1.6]);if(rnd()<.6)treeP.push([bx+u,bz+B0-1.6]);if(rnd()<.5)treeP.push([bx+1.6,bz+u]);lamps.push(bx+u,7,bz-3,bx-3,7,bz+u);}
  if(park){for(let k=0;k<14;k++)treeP.push([bx+6+rnd()*(B0-12),bz+6+rnd()*(B0-12)]);continue;}
  for(let a=0;a<2;a++)for(let b=0;b<2;b++){
   const lx=bx+17.5+a*35,lz=bz+17.5+b*35;if(Math.abs(lx-cx)<twW/2+17&&Math.abs(lz-cz)<twD/2+17)continue;
   const r0=rnd(),near=Math.hypot(lx-cx,lz-cz)<130;
   if(r0<.3){const n=2+(rnd()*2|0);for(let q=0;q<n;q++){const w=8+rnd()*6,d=8+rnd()*6,h=3.5+rnd()*4,hx=lx+(rnd()-.5)*16,hz=lz+(rnd()-.5)*16,mm=Math.max(w,d);
     const g=new THREE.BoxGeometry(w,h,d);g.translate(hx,h/2,hz);houses.push(g);const c=new THREE.ConeGeometry(mm*.78,2.2,4,1);c.rotateY(Math.PI/4);c.scale(w/mm,1,d/mm);c.translate(hx,h+1.1,hz);tiles.push(c);}}
   else{const tall=!near&&r0>.87,w=13+rnd()*11,d=13+rnd()*11,h=near?7+rnd()*17:(tall?55+rnd()*45:15+rnd()*38),hx=lx+(rnd()-.5)*5,hz=lz+(rnd()-.5)*5;
    const g=boxUV(w,h,d,24,24);g.translate(hx,h/2,hz);G0[(rnd()*4)|0].push(g);
    const rf=new THREE.BoxGeometry(w+.5,.5,d+.5);rf.translate(hx,h+.25,hz);roofs.push(rf);
    const bw=3+rnd()*3,tk=new THREE.BoxGeometry(bw,2.4,bw);tk.translate(hx+(rnd()-.5)*(w-bw-1),h+1.6,hz+(rnd()-.5)*(d-bw-1));roofs.push(tk);}
  }
 }
 G0.forEach((g,k)=>add(g,fm[k]));add(roofs,mk({color:'#77746e',roughness:.9}));add(houses,mk({color:'#bdb29e',roughness:.9}));add(tiles,mk({color:'#6b4030',roughness:.9}));
 add(walks,mk({color:'#77756f',roughness:.95}));add(parks,mk({color:'#34502b',roughness:1}));
 const tp=treeP.filter(([x,z])=>!(Math.abs(x-cx)<twW/2+2&&Math.abs(z-cz)<twD/2+2));
 const tm=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,1),mk({color:'#ffffff',roughness:.95}),tp.length),m4=new THREE.Matrix4(),q4=new THREE.Quaternion(),col=new THREE.Color();
 tp.forEach(([x,z],n)=>{const sc=2.2+rnd()*2.2;m4.compose(new V3(x,sc*.8+1.8,z),q4,new V3(sc,sc*.8,sc));tm.setMatrixAt(n,m4);col.setHSL(.26+rnd()*.07,.38+rnd()*.14,.075+rnd()*.055);tm.setColorAt(n,col);});envG.add(tm);
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.Float32BufferAttribute(lamps,3));
 const pm=new THREE.PointsMaterial({color:'#ffc27a',size:2.4,sizeAttenuation:false,transparent:true,opacity:0,depthWrite:false});envMats.push(pm);cityPts=new THREE.Points(pg,pm);envG.add(cityPts);
}

/* ---------------- hora do dia ---------------- */
let todTarget={},todCur={night:-1};
let CITY_K=1.6,HEMI_K=.04,ENV_K=.55,EXP_K=.98,WIN_K=5,DAY_L=.14,CURT_K=.035;
function computeTOD(h){
 const t=(h-6.05)/(18.4-6.05),ang=Math.min(Math.max(t,0),1)*Math.PI;const E2=(t>=0&&t<=1)?Math.sin(ang)*1.08:-.3;
 const hv=new V3(Math.cos(ang),0,-.55).normalize();const dir=hv.multiplyScalar(Math.cos(E2)).add(new V3(0,Math.sin(E2),0)).normalize();
 const ed=E2*180/Math.PI,warm=1-smooth(3,28,ed),night=1-smooth(-7,2,ed),lights=1-smooth(-2,7,ed);
 const top=new THREE.Color('#4a82c6').lerp(new THREE.Color('#6a73a8'),warm).lerp(new THREE.Color('#060a17'),night);
 const hor=new THREE.Color('#cfe1f3').lerp(new THREE.Color('#ffae73'),warm).lerp(new THREE.Color('#131a2e'),night);
 const sunCol=new THREE.Color('#fff3e0').lerp(new THREE.Color('#ff8a3c'),warm);
 const cloud=new THREE.Color('#ffffff').lerp(sunCol,warm*.55).multiplyScalar(1-night*.9);
 return {dir,sunI:3.6*smooth(-1,9,ed),sunCol,top,hor,cloud,night,lights,hemi:HEMI_K*(1-night)+.05,env:ENV_K,exp:EXP_K+.1*night,win:WIN_K*(1-night)*smooth(-5,14,ed)};
}
function setTime(h){todTarget=computeTOD(h);const hh=Math.floor(h),mm=Math.round((h-hh)*60/5)*5;$('tvClock').textContent=`${String(hh+(mm===60?1:0)).padStart(2,'0')}:${String(mm%60).padStart(2,'0')}`;}
function updateTOD(dt){
 const Tg=todTarget;if(!Tg.dir)return;const first=todCur.night<0;const k=first?1:1-Math.exp(-dt*3);
 if(first)todCur={dir:Tg.dir.clone(),sunI:Tg.sunI,sunCol:Tg.sunCol.clone(),top:Tg.top.clone(),hor:Tg.hor.clone(),cloud:Tg.cloud.clone(),night:Tg.night,lights:Tg.lights,hemi:Tg.hemi,env:Tg.env,exp:Tg.exp,win:Tg.win};
 const c=todCur;c.dir.lerp(Tg.dir,k).normalize();c.sunCol.lerp(Tg.sunCol,k);c.top.lerp(Tg.top,k);c.hor.lerp(Tg.hor,k);c.cloud.lerp(Tg.cloud,k);for(const p of['sunI','night','lights','hemi','env','exp','win'])c[p]+=(Tg[p]-c[p])*k;
 sun.position.copy(sun.target.position).addScaledVector(c.dir,40);sun.intensity=c.sunI;sun.color.copy(c.sunCol);sun.visible=c.sunI>.01;
 const u=skyMat.uniforms;u.top.value.copy(c.top);u.hor.value.copy(c.hor);u.sunDir.value.copy(c.dir);u.sunCol.value.copy(c.sunCol);u.glow.value=Math.min(1,c.sunI/1.5+.05);u.cloudCol.value.copy(c.cloud);u.t.value+=dt;
 mtMat.color.copy(c.hor).lerp(_cA.set('#3d544c'),.5).multiplyScalar(1-.55*c.night);
 starMat.opacity=Math.max(0,c.night-.55)*1.4;hemi.intensity=c.hemi;hemi.color.copy(c.hor).lerp(_cA.set('#ffffff'),.35);
 {const rr=mode==='walk'?roomAt(pos.x*MX,pos.z*MZ):null,ta=rr&&(rr.terr||rr.open)?1-.36*(1-c.night):1;adapt+=(ta-adapt)*(first?1:1-Math.exp(-dt*2.2));}
 scene.environmentIntensity=c.env*envFit;scene.fog.color.copy(c.hor);renderer.toneMappingExposure=c.exp*adapt;
 const L=Math.max(c.lights*.62,DAY_L);
 for(const [l,i0] of roomLights)l.intensity=i0*L;
 for(const [m,k2] of GLOW)m.emissiveIntensity=(m===M.spot?.04:0)+k2*L;
 _cB.copy(c.hor).lerp(_cA.set('#ffffff'),.55);for(const l of winLights){l.intensity=c.win;l.color.copy(_cB);}
 M.curtain.emissiveIntensity=c.win*CURT_K;
 envMats.forEach(m=>{if(m.isPointsMaterial)return;if(m.userData.c0===undefined)m.userData.c0=m.color.clone();m.color.copy(m.userData.c0).multiplyScalar(1+CITY_K*(1-c.night));if(m.emissiveMap)m.emissiveIntensity=c.night*1.4;});if(cityPts)cityPts.material.opacity=c.night*.95;
 if(first){if(probeRT){probeRT.dispose();probeRT=null;}bakeProbe(2);probeT=0;}else if(Math.abs(c.exp-Tg.exp)>.004||c.dir.distanceTo(Tg.dir)>.02||Math.abs(c.lights-Tg.lights)>.02)probeT=.01;else if(probeT>0){bakeProbe(1);probeT=0;}
}

/* luz rebatida: fotografa o próprio apartamento em 360° e usa como luz ambiente e reflexo */
let adapt=1,envFit=1,MIRR=[];
let probeRT=null,probeT=0,roomTex=null;
function bakeProbe(n=2){if(!house||!pmrem)return;let p=null,best=0;for(const R0 of Object.values(T.rooms)){if(R0.terr||R0.open||R0.out)continue;for(const q of R0.r){const a=(q[2]-q[0])*(q[3]-q[1])*(R0.fl==='floor'?1.6:1);if(a>best){best=a;p=tf([(q[0]+q[2])/2,(q[1]+q[3])/2]);}}}if(!p)return;
 MIRR.forEach(m=>m.visible=false);const vis=ceilings.map(c=>c.visible);ceilings.forEach(c=>c.visible=true);const sp=skyG.position.clone(),tm=renderer.toneMapping,ei=scene.environmentIntensity;
 scene.environment=probeRT?probeRT.texture:roomTex;scene.position.set(-p[0],-1.45,-p[1]);skyG.position.set(p[0],1.45,p[1]);
 for(let i=0;i<n;i++){const rt=pmrem.fromScene(scene,.02,.05,1200);if(probeRT)probeRT.dispose();probeRT=rt;scene.environment=rt.texture;}
 scene.position.set(0,0,0);skyG.position.copy(sp);scene.environmentIntensity=ei;renderer.toneMapping=tm;scene.updateMatrixWorld(true);ceilings.forEach((c,i)=>c.visible=vis[i]);}

/* ---------------- música em código ---------------- */
const Music={ctx:null,on:true,
 start(){if(this.ctx){if(this.ctx.state!=='running')this.ctx.resume();if(this.on)this.master.gain.setTargetAtTime(.17,this.ctx.currentTime,.5);return;}try{this.ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){return;}const c=this.ctx;
  this.master=c.createGain();this.master.gain.value=0;this.master.connect(c.destination);
  const rev=c.createConvolver();const len=c.sampleRate*3.4,b=c.createBuffer(2,len,c.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2.6);}rev.buffer=b;
  const wet=c.createGain();wet.gain.value=.6;rev.connect(wet);wet.connect(this.master);this.bus=c.createGain();this.bus.connect(this.master);this.bus.connect(rev);
  const dl=c.createDelay();dl.delayTime.value=60/68*.75;const fb=c.createGain();fb.gain.value=.28;dl.connect(fb);fb.connect(dl);this.pl=c.createGain();this.pl.connect(this.bus);this.pl.connect(dl);dl.connect(this.bus);
  this.master.gain.linearRampToValueAtTime(this.on?.17:0,c.currentTime+3);this.next=c.currentTime+.15;this.step=0;this.timer=setInterval(()=>this.tick(),90);},
 hz:m=>440*Math.pow(2,(m-69)/12),
 pad(m,t,dur,type,vol,cut){const c=this.ctx,o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();o.type=type;o.frequency.value=this.hz(m);o.detune.value=(Math.random()-.5)*8;f.type='lowpass';f.frequency.value=cut;o.connect(f);f.connect(g);g.connect(this.bus);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+1.4);g.gain.setValueAtTime(vol,t+dur-1.6);g.gain.linearRampToValueAtTime(0,t+dur);o.start(t);o.stop(t+dur+.05);},
 pluck(m,t,vol){const c=this.ctx,o=c.createOscillator(),f=c.createBiquadFilter(),g=c.createGain();o.type='triangle';o.frequency.value=this.hz(m);f.type='lowpass';f.frequency.setValueAtTime(2600,t);f.frequency.exponentialRampToValueAtTime(500,t+1.2);o.connect(f);f.connect(g);g.connect(this.pl);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+1.9);o.start(t);o.stop(t+2);},
 tick(){const c=this.ctx;if(!c||c.state!=='running')return;const beat=60/68;const P=[[48,55,59,62,64],[45,52,55,59,64],[41,48,52,57,60],[43,50,55,57,62]];
  while(this.next<c.currentTime+.5){const bar=Math.floor(this.step/8)%4,s=this.step%8,ch=P[bar];
   if(s===0){ch.forEach((m,i)=>this.pad(m,this.next,beat*4.3,i<2?'sine':'triangle',i<2?.045:.018,1000));this.pad(ch[0]-12,this.next,beat*4.1,'sine',.05,280);}
   const pat=[0,2,3,4,2,3,1,4];if(Math.random()<.72)this.pluck(ch[pat[s]]+12+((s===7&&Math.random()<.35)?2:0),this.next+Math.random()*.015,.03);this.next+=beat/2;this.step++;}},
 fadeOut(){if(this.ctx)this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.3);},
 toggle(){this.on=!this.on;if(this.ctx){const t=this.ctx.currentTime;this.master.gain.cancelScheduledValues(t);this.master.gain.setTargetAtTime(this.on?.17:0,t,.25);}
  $('tvMute').classList.toggle('on',!this.on);$('tvSnd').innerHTML=this.on?'<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>':'<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>';}
};

/* ---------------- pós-processamento e qualidade ---------------- */
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);if(composer){composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);}}
function setupFX(){
 const q=QUAL[quality];renderer.setPixelRatio(Math.min(devicePixelRatio,q.pr));renderer.setSize(innerWidth,innerHeight);
 if(sun){sun.shadow.mapSize.set(q.sh,q.sh);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}
 if(composer){composer.passes.forEach(p=>p.dispose&&p.dispose());composer.renderTarget1.dispose();composer.renderTarget2.dispose();composer=null;gtao=null;bloom=null;}
 const okFX=renderer.capabilities.isWebGL2&&(renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float'));
 if(!q.fx||!okFX)return;
 try{
 const sz=renderer.getDrawingBufferSize(new THREE.Vector2());
 composer=new EffectComposer(renderer,new THREE.WebGLRenderTarget(sz.x,sz.y,{type:THREE.HalfFloatType,samples:q.msaa}));
 composer.addPass(new RenderPass(scene,camera));
 if(q.ao){gtao=new GTAOPass(scene,camera,sz.x,sz.y);
  const ss=gtao.setSize.bind(gtao);gtao.setSize=(w,h)=>ss(Math.max(2,Math.round(w*q.ao)),Math.max(2,Math.round(h*q.ao)));
  gtao.overrideVisibility=function(){const cache=this._visibilityCache;this.scene.traverse(o=>{cache.set(o,o.visible);if(o.isPoints||o.isLine||o.userData.noAO||(o.material&&o.material.transparent))o.visible=false;});};
  gtao.updateGtaoMaterial({radius:.42,distanceExponent:1.3,thickness:.35,scale:1.15,samples:q.aoS,distanceFallOff:1,screenSpaceRadius:false});
  gtao.updatePdMaterial({lumaPhi:1.2,depthPhi:3,normalPhi:4,radius:7,radiusExponent:1.2,rings:3,samples:16});
  gtao.blendIntensity=.95;gtao.normalMaterial.side=THREE.DoubleSide;composer.addPass(gtao);}
 bloom=new UnrealBloomPass(new THREE.Vector2(sz.x,sz.y),.14,.55,.96);composer.addPass(bloom);
 composer.addPass(new OutputPass());
 composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);
 }catch(e){console.warn('pós-processamento indisponível',e);composer=null;gtao=null;bloom=null;}
}
function setQuality(k,lock){quality=k;if(lock)qLock=true;fpsSkip=1;fpsN=0;fpsT=performance.now();setupFX();if(house)buildHouse();const b=$('tvQual');if(b)b.querySelector('b').textContent=QUAL[k].nome;}

/* ---------------- controles ---------------- */
function blocked(x,z,r=.2){for(const c of colliders){const cx=Math.max(c[0],Math.min(x,c[2])),cz=Math.max(c[1],Math.min(z,c[3]));if((x-cx)**2+(z-cz)**2<r*r)return true;}return false;}
const keys={};let drag=null;const joy={x:0,y:0,id:null};
function walkUpdate(dt){
 let f=0,s=0;if(keys.KeyW||keys.ArrowUp)f+=1;if(keys.KeyS||keys.ArrowDown)f-=1;if(keys.KeyD||keys.ArrowRight)s+=1;if(keys.KeyA||keys.ArrowLeft)s-=1;
 if(joy.id!==null){f-=joy.y;s+=joy.x;}const l=Math.hypot(f,s);if(l>1){f/=l;s/=l;}
 if(l>.01){const sp=(keys.ShiftLeft||keys.ShiftRight?2.8:1.5)*dt;const fx=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);
  const dx=(fx*f+rx*s)*sp,dz=(fz*f+rz*s)*sp;if(!blocked(pos.x+dx,pos.z))pos.x+=dx;if(!blocked(pos.x,pos.z+dz))pos.z+=dz;}
 camera.position.copy(pos);camera.rotation.set(pitch,yaw,0);
}
const angDiff=(a,b)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return d;};
let MX=1,MZ=1;const tf=p=>[p[0]*MX,p[1]*MZ];
function resetStart(){const p=tf(T.start);pos.set(p[0],1.6,p[1]);let y=T.start[2];if(MX<0)y=-y;if(MZ<0)y=Math.PI-y;yaw=y;pitch=-.04;}
function startTour(){
 hideHint();if(document.pointerLockElement)document.exitPointerLock();
 fadeThen(()=>{setMode('walk',true);resetStart();
  const q=[{k:'wait',t:.7}];let at=tf(T.start);T.stops.forEach(s=>{const p=route(at,tf(s.path[s.path.length-1])).pts;p.forEach(to=>q.push({k:'move',to}));if(p.length)at=p[p.length-1];else q.push({k:'move',to:at});q.push({k:'look',at:tf(s.look),t:0});q.push({k:'label',s});q.push({k:'wait',t:4.4});q.push({k:'hide'});});q.push({k:'doll'});
  $('tvJoy').classList.add('hidden');tour={q,i:0};$('tvTourbar').classList.remove('hidden');$('tvTour').classList.add('on');});
}
function stopTour(){if(!tour)return;tour=null;$('tvTourbar').classList.add('hidden');$('tvCard').classList.remove('show');$('tvTour').classList.remove('on');curRoom=null;$('tvJoy').classList.toggle('hidden',mode!=='walk'||!isTouch);}
function nextStop(){if(!tour)return;const q=tour.q;let j=tour.i;while(j<q.length&&q[j].k!=='hide')j++;if(j>=q.length)return;j++;let last=null,k=j;while(k<q.length&&q[k].k!=='label'){if(q[k].k==='move')last=q[k].to;k++;}
 fadeThen(()=>{if(last){pos.x=last[0];pos.z=last[1];}$('tvCard').classList.remove('show');tour.i=k-1;while(tour.i>0&&tour.q[tour.i].k!=='look')tour.i--;tour.q[tour.i].t=0;});}
function tourUpdate(dt){
 const a=tour.q[tour.i];if(!a){stopTour();return;}const nx=()=>{tour.i++;};pitch+=(-.06-pitch)*Math.min(1,dt*2);
 if(a.k==='wait'){a.t-=dt;if(a.t<=0)nx();}
 else if(a.k==='move'){const dx=a.to[0]-pos.x,dz=a.to[1]-pos.z,d=Math.hypot(dx,dz),step=(T.speed||1.05)*dt;if(d>.05)yaw+=angDiff(yaw,Math.atan2(-dx,-dz))*Math.min(1,dt*3.2);if(d<=step){pos.x=a.to[0];pos.z=a.to[1];nx();}else{pos.x+=dx/d*step;pos.z+=dz/d*step;}}
 else if(a.k==='look'){a.t+=dt;const d=angDiff(yaw,Math.atan2(-(a.at[0]-pos.x),-(a.at[1]-pos.z)));yaw+=d*Math.min(1,dt*2.6);if(Math.abs(d)<.02||a.t>2.2)nx();}
 else if(a.k==='label'){const s=a.s,R0=T.rooms[s.id];curRoom=s.id;$('tvCName').textContent=s.nome||R0.nome;$('tvCArea').textContent=`≈ ${fmt(area(s.id))} m² · ${T.nome}`;$('tvCText').textContent=s.txt;$('tvCard').classList.add('show');nx();}
 else if(a.k==='hide'){$('tvCard').classList.remove('show');nx();}
 else if(a.k==='doll'){stopTour();setMode('doll');$('tvCName').textContent=unitLabel;$('tvCArea').textContent=T.nome;$('tvCText').textContent='Gire com o dedo ou o mouse, mude a hora do dia. Gostou? Toque em Contato.';$('tvCard').classList.add('show');setTimeout(()=>$('tvCard').classList.remove('show'),7000);return;}
 camera.position.copy(pos);camera.rotation.set(pitch,yaw,0);
}
function setMode(m,instant=false){
 mode=m;ceilings.forEach(c=>c.visible=m==='walk');orbit.enabled=m==='doll';
 $('tvView').querySelector('.lbl').textContent=m==='doll'?'Andar por dentro':'Vista de cima';$('tvView').classList.toggle('on',m==='doll');
 $('tvCross').classList.toggle('hidden',m!=='walk'||isTouch);$('tvJoy').classList.toggle('hidden',m!=='walk'||!isTouch||!!tour);
 if(m==='doll'){if(document.pointerLockElement)document.exitPointerLock();const tmp=new THREE.PerspectiveCamera();tmp.position.copy(DOLL.pos);tmp.lookAt(DOLL.target);fly={t:0,dur:instant?.01:2.6,from:camera.position.clone(),q0:camera.quaternion.clone(),to:DOLL.pos.clone(),q1:tmp.quaternion.clone()};orbit.target.copy(DOLL.target);}
 if(m==='walk'){fly=null;camera.position.copy(pos);camera.rotation.set(pitch,yaw,0);}
}
function fadeThen(fn){const f=$('tvFade');f.style.opacity=1;setTimeout(()=>{fn();setTimeout(()=>f.style.opacity=0,80);},460);}
function hint(){const h=$('tvHint');h.innerHTML=isTouch?'Use o <b>joystick</b> para andar<br>e arraste a tela para olhar em volta':'Clique na tela para olhar com o mouse<br><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> para andar · <kbd>Shift</kbd> corre · <kbd>Esc</kbd> solta o mouse';h.classList.remove('hidden');h.style.opacity=1;setTimeout(hideHint,7000);}
function hideHint(){const h=$('tvHint');h.style.opacity=0;setTimeout(()=>h.classList.add('hidden'),600);}

/* ---------------- minimapa ---------------- */
function buildMini(){const S0=$('tvMiniSvg');const pad=.4;S0.setAttribute('viewBox',`${BB[0]-pad} ${BB[1]-pad} ${BB[2]-BB[0]+2*pad} ${BB[3]-BB[1]+2*pad}`);let h=`<g transform="scale(${MX},${MZ})">`;
 for(const [k,R0] of Object.entries(T.rooms)){for(const r of R0.r)h+=`<rect data-k="${k}" x="${r[0]}" y="${r[1]}" width="${r[2]-r[0]}" height="${r[3]-r[1]}" fill="${R0.out?'rgba(255,255,255,.03)':R0.terr||R0.open?'rgba(127,194,184,.14)':'rgba(255,255,255,.1)'}" stroke="rgba(255,255,255,.55)" stroke-width=".05"/>`;}
 h+='</g>';const fs=Math.max(BB[2]-BB[0],BB[3]-BB[1])*.05;
 for(const [x,y,t] of Object.values(T.labels||{}))h+=`<text x="${x*MX}" y="${y*MZ}" font-size="${fs}" fill="rgba(255,255,255,.78)" text-anchor="middle" font-family="Inter">${t}</text>`;
 h+=`<g id="tvMe"><path d="M0,-.55 L.32,.24 L0,.08 L-.32,.24Z" fill="#d9b27c"/></g>`;S0.innerHTML=h;}
function updateMini(){const S0=$('tvMiniSvg'),me=S0.querySelector('#tvMe');if(!me)return;me.setAttribute('transform',`translate(${pos.x.toFixed(2)},${pos.z.toFixed(2)}) rotate(${(-yaw*180/Math.PI).toFixed(1)})`);me.style.display=mode==='walk'?'':'none';S0.querySelectorAll('rect').forEach(r=>{r.style.fill=r.dataset.k===curRoom?'rgba(217,178,124,.55)':'';});}

/* ---------------- init ---------------- */
function init(){
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});RectAreaLightUniformsLib.init();
 renderer.setPixelRatio(Math.min(devicePixelRatio,QUAL[quality].pr));renderer.setSize(innerWidth,innerHeight);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 MAXANI=renderer.capabilities.getMaxAnisotropy();canvas=renderer.domElement;$('tvCanvas').appendChild(canvas);
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(isTouch?75:70,innerWidth/innerHeight,.05,1500);camera.rotation.order='YXZ';
 pmrem=new THREE.PMREMGenerator(renderer);roomTex=pmrem.fromScene(new RoomEnvironment(),.04).texture;scene.environment=roomTex;scene.environmentIntensity=.3;
 orbit=new OrbitControls(camera,canvas);orbit.enabled=false;orbit.enableDamping=true;orbit.maxPolarAngle=1.32;orbit.minDistance=3;orbit.maxDistance=40;
 skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color()},hor:{value:new THREE.Color()},sunDir:{value:new V3(0,1,0)},sunCol:{value:new THREE.Color()},cloudCol:{value:new THREE.Color(1,1,1)},glow:{value:1},t:{value:0}},
  vertexShader:`varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform vec3 top,hor,sunCol,sunDir,cloudCol;uniform float glow,t;varying vec3 vP;
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
  float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
  float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+vec2(17.,9.);a*=.5;}return s;}
  void main(){float h=vP.y;vec3 c=mix(hor,top,smoothstep(-.02,.55,h));c=mix(c,hor*.55,smoothstep(0.,-.25,h));
  vec3 sd=normalize(sunDir);float s=max(dot(vP,sd),0.);
  if(h>.005){vec2 uv=vP.xz/(h+.16)*1.15+vec2(t*.006,t*.002);float f=fbm(uv);float cl=smoothstep(.5,.8,f)*smoothstep(.005,.2,h);
   vec3 cc=cloudCol*(.72+.28*smoothstep(.5,.95,f))+sunCol*pow(s,6.)*.35*glow;c=mix(c,cc,cl*.82);}
  c+=sunCol*(pow(s,350.)*6.+pow(s,8.)*.35)*glow;gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  }`});
 skyG=new THREE.Group();scene.add(skyG);const sky=new THREE.Mesh(new THREE.SphereGeometry(900,32,16),skyMat);sky.renderOrder=-10;skyG.add(sky);
 const sg=new THREE.BufferGeometry();const a=[];for(let i=0;i<900;i++){const u=Math.random()*Math.PI*2,v=Math.random()*.9+.08,r=880;a.push(Math.cos(u)*Math.sqrt(1-v*v)*r,v*r,Math.sin(u)*Math.sqrt(1-v*v)*r);}sg.setAttribute('position',new THREE.Float32BufferAttribute(a,3));
 starMat=new THREE.PointsMaterial({color:0xffffff,size:1.6,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false});skyG.add(new THREE.Points(sg,starMat));
 envG=new THREE.Group();scene.add(envG);
 sun=new THREE.DirectionalLight(0xffffff,3);sun.castShadow=true;sun.shadow.mapSize.set(QUAL[quality].sh,QUAL[quality].sh);sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;sun.shadow.radius=4;scene.add(sun);scene.add(sun.target);
 hemi=new THREE.HemisphereLight(0xcfe3ff,0x8a7a66,.9);scene.add(hemi);scene.fog=new THREE.Fog(0xcfe2f5,140,820);
 skyG.userData.noAO=true;lightsG=new THREE.Group();scene.add(lightsG);
 {const N=240,R=860,pv=[],ix=[],th0=2.2;for(let i=0;i<=N;i++){const th=i/N*Math.PI*2;let d=Math.abs(th-th0);d=Math.min(d,Math.PI*2-d);
   const hh=15+7*Math.sin(3*th+1.3)+5*Math.sin(7*th+.4)+3*Math.sin(13*th+2.1)+2*Math.sin(29*th+.7)+60*Math.exp(-(d/.8)*(d/.8))*(.8+.12*Math.sin(11*th)+.08*Math.sin(23*th+1.));
   pv.push(Math.cos(th)*R,-90,Math.sin(th)*R,Math.cos(th)*R,hh,Math.sin(th)*R);if(i<N){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2);}}
  const mg=new THREE.BufferGeometry();mg.setAttribute('position',new THREE.Float32BufferAttribute(pv,3));mg.setIndex(ix);
  mtMat=new THREE.MeshBasicMaterial({color:0x52685f,fog:false,depthWrite:false,side:THREE.DoubleSide});const mt=new THREE.Mesh(mg,mtMat);mt.renderOrder=-9;mt.frustumCulled=false;skyG.add(mt);}
 setupFX();
 // eventos
 addEventListener('resize',()=>{if(!running)return;resize();});
 addEventListener('keydown',e=>{if(!running)return;keys[e.code]=true;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)&&mode==='walk')e.preventDefault();});
 addEventListener('keyup',e=>{keys[e.code]=false;});
 canvas.addEventListener('pointerdown',e=>{if(mode!=='walk'||tour)return;hideHint();if(e.pointerType==='mouse'&&!isTouch){try{const p=canvas.requestPointerLock();if(p&&p.catch)p.catch(()=>{});}catch(_){}}drag={id:e.pointerId,x:e.clientX,y:e.clientY};});
 addEventListener('pointermove',e=>{if(!running||mode!=='walk'||tour)return;if(document.pointerLockElement===canvas){yaw-=e.movementX*.0022;pitch-=e.movementY*.0022;}else if(drag&&drag.id===e.pointerId){const s=e.pointerType==='touch'?.0055:.004;yaw-=(e.clientX-drag.x)*s;pitch-=(e.clientY-drag.y)*s;drag.x=e.clientX;drag.y=e.clientY;}pitch=Math.max(-1.3,Math.min(1.3,pitch));});
 addEventListener('pointerup',e=>{if(drag&&drag.id===e.pointerId)drag=null;});addEventListener('pointercancel',()=>drag=null);
 const J=$('tvJoy'),K=$('tvKnob');
 const mv=e=>{const r=J.getBoundingClientRect();let dx=(e.clientX-r.left-r.width/2)/(r.width/2),dy=(e.clientY-r.top-r.height/2)/(r.height/2);const l=Math.hypot(dx,dy);if(l>1){dx/=l;dy/=l;}joy.x=dx;joy.y=dy;K.style.transform=`translate(${dx*34}px,${dy*34}px)`;};
 J.addEventListener('pointerdown',e=>{joy.id=e.pointerId;J.setPointerCapture(e.pointerId);mv(e);hideHint();e.stopPropagation();});
 J.addEventListener('pointermove',e=>{if(e.pointerId===joy.id)mv(e);});
 const ej=e=>{if(e.pointerId!==joy.id)return;joy.id=null;joy.x=joy.y=0;K.style.transform='';};J.addEventListener('pointerup',ej);J.addEventListener('pointercancel',ej);
 // UI
 $('tvTime').oninput=e=>setTime(+e.target.value);
 {const qb=$('tvQual');if(qb){qb.querySelector('b').textContent=QUAL[quality].nome;qb.onclick=()=>{const o=['alta','media','leve'],k=o[(o.indexOf(quality)+1)%3];fadeThen(()=>setQuality(k,true));};}}
 $('tvView').onclick=()=>{stopTour();if(mode==='doll')fadeThen(()=>setMode('walk'));else setMode('doll');};
 $('tvTour').onclick=()=>{if(tour)stopTour();else{$('tvIntro').classList.add('hidden');startTour();}};
 $('tvNext').onclick=nextStop;$('tvStop').onclick=stopTour;
 $('tvMute').onclick=()=>{Music.start();Music.toggle();};
 $('tvContact').onclick=()=>{if(document.pointerLockElement)document.exitPointerLock();opts.onContact&&opts.onContact();};
 $('tvClose').onclick=close;
 $('tvGo').onclick=()=>{Music.start();$('tvIntro').classList.add('hidden');$('tvUI').classList.remove('off');fadeThen(()=>{setMode('walk');resetStart();hint();});};
 $('tvGoTour').onclick=()=>{Music.start();$('tvIntro').classList.add('hidden');$('tvUI').classList.remove('off');startTour();};
 document.addEventListener('visibilitychange',()=>{if(!Music.ctx)return;document.hidden?Music.ctx.suspend():Music.ctx.resume();});
}

const clock=new THREE.Clock();let lastMini=0;
function loop(){
 if(!running)return;const dt=Math.min(clock.getDelta(),.05);
 if(mode==='intro'){introA+=dt*.07;const r=DOLL.pos.distanceTo(DOLL.target)*1.05;camera.position.set(DOLL.target.x+Math.sin(introA)*r*.75,DOLL.target.y+r*.62,DOLL.target.z+Math.cos(introA)*r*.75);camera.lookAt(DOLL.target);}
 else if(tour)tourUpdate(dt);else if(mode==='walk')walkUpdate(dt);
 else if(mode==='doll'){if(fly){fly.t+=dt;const k=Math.min(1,fly.t/fly.dur),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;camera.position.lerpVectors(fly.from,fly.to,e);camera.quaternion.slerpQuaternions(fly.q0,fly.q1,e);if(k>=1){fly=null;orbit.update();}}else orbit.update();}
 skyG.position.copy(camera.position);for(const m of MIRR){m.getWorldPosition(_v1);m.visible=mode==='walk'&&_v1.distanceTo(camera.position)<2.9;}updateTOD(dt);
 if(performance.now()-lastMini>80){updateMini();lastMini=performance.now();}
 if(composer)composer.render(dt);else renderer.render(scene,camera);
 frames++;fpsN++;const now=performance.now();if(now-fpsT>2500){fps=fpsN*1000/(now-fpsT);fpsT=now;fpsN=0;if(fpsSkip>0)fpsSkip--;else if(!qLock&&!document.hidden&&fps<19&&quality!=='leve')setQuality(quality==='alta'?'media':'leve');}
 requestAnimationFrame(loop);
}

/* ---------------- API ---------------- */
export function open(o){
 opts=o;if(!renderer)init();
 typeKey=o.type;T=TYPES[typeKey];H=T.H||2.6;floorN=o.floor||5;unitLabel=o.label||T.nome;
 stopTour();mode='intro';buildHouse();buildEnv();buildMini();
 const cx=(BB[0]+BB[2])/2,cz=(BB[1]+BB[3])/2,Sz=Math.max(BB[2]-BB[0],BB[3]-BB[1]);
 DOLL.target.set(cx,0,cz);DOLL.pos.set(cx,Sz*.78+2.4,cz+Sz*.62+2.8);
 sun.target.position.set(cx,0,cz);const sb=Sz/2+4;Object.assign(sun.shadow.camera,{left:-sb,right:sb,top:sb,bottom:-sb,near:1,far:80});sun.shadow.camera.updateProjectionMatrix();
 const h=+$('tvTime').value;setTime(h);ceilings.forEach(c=>c.visible=false);orbit.enabled=false;
 $('tvName').textContent=unitLabel;$('tvSub').textContent=T.nome+(o.sub?' · '+o.sub:'');
 $('tvIName').textContent=unitLabel;$('tvISub').textContent=o.sub?`${T.nome===unitLabel?'':T.nome+' · '}${o.sub}`:`${T.nome} · ${floorN}º pavimento`;orbit.maxDistance=Math.max(40,Sz*2+12);
 $('tvIntro').classList.remove('hidden');$('tvUI').classList.add('off');$('tv').classList.remove('hidden');
 resize();
 fpsSkip=1;fpsN=0;fpsT=performance.now();
 if(!running){running=true;clock.getDelta();loop();}
}
export function close(){stopTour();if(document.pointerLockElement)document.exitPointerLock();running=false;Music.fadeOut();$('tv').classList.add('hidden');opts.onClose&&opts.onClose();}
export const debug={setQuality:k=>setQuality(k,true),info:()=>({fps:Math.round(fps),quality,frames,rect:winLights.length,tri:renderer.info.render.triangles,fit:envFit}),snap:()=>{todCur.night=-1;},tune:o=>{if(o.hemi!=null)HEMI_K=o.hemi;if(o.env!=null)ENV_K=o.env;if(o.exp!=null)EXP_K=o.exp;if(o.win!=null)WIN_K=o.win;if(o.day!=null)DAY_L=o.day;if(o.city!=null)CITY_K=o.city;if(o.curt!=null)CURT_K=o.curt;if(o.tm!=null)renderer.toneMapping=THREE[o.tm];if(o.ao!=null&&gtao)gtao.blendIntensity=o.ao;if(o.bloom!=null&&bloom)bloom.strength=o.bloom;setTime(+$('tvTime').value);todCur.night=-1;},get pos(){return pos},set yaw(v){yaw=v},set pitch(v){pitch=v},setMode,setTime,blocked,route,get softs(){return softs},startTour,state:()=>tour&&[tour.i,tour.q[tour.i]&&tour.q[tour.i].k],go:()=>$('tvGo').click()};
