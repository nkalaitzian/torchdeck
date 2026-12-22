// Regenerates every SVG in logo/ from one geometry: node docs/brand/gen-logo.js docs/brand/logo
import fs from 'node:fs';import path from 'node:path';
const OUT=process.argv[2];fs.mkdirSync(OUT,{recursive:true});
const C={char:'#120C08',ember:'#F5B041',cream:'#F3DCB0',white:'#FFFFFF'};
// symbol geometry (256 grid)
const card='M76 24h104a20 20 0 0 1 20 20v168a20 20 0 0 1-20 20H76a20 20 0 0 1-20-20V44a20 20 0 0 1 20-20Z';
const flame='M140 58C150 96 174 116 174 156A45 45 0 0 1 84 156C84 134 92 116 100 100C104 114 112 122 120 124C118 98 130 80 140 58Z';
const core='M134 124C138 142 152 152 152 170A23 23 0 0 1 106 170C106 156 122 146 134 124Z';
const pipTL='M82 40l8 11-8 11-8-11Z', pipBR='M174 194l8 11-8 11-8-11Z';
// small-size cut: bigger flame, no core, no pips
const cardS='M72 16h112a24 24 0 0 1 24 24v176a24 24 0 0 1-24 24H72a24 24 0 0 1-24-24V40a24 24 0 0 1 24-24Z';
const flameS='M144 44C158 92 186 116 186 162A58 58 0 0 1 70 162C70 134 80 112 90 94C96 112 106 122 116 124C114 92 128 70 144 44Z';
// Light shapes on dark look heavier than the same shapes dark on light, so every light-on-dark file is thinned
// about 4%: solids shrink and holes grow by THIN on each edge (2% of the 26-unit card wall and the 18-unit letter stroke).
const THIN={symbol:0.52,letter:0.36};
// Moves every edge of a path by `by` units. In each path the first contour is the solid and the rest are its holes.
function inset(d,by){
  let x=0,y=0,sx=0,sy=0,c;const contours=[];
  for(const [,cmd,args] of d.matchAll(/([a-z])([^a-z]*)/gi)){
    const n=(args.match(/-?[\d.]+/g)||[]).map(Number),up=cmd.toUpperCase(),rel=cmd!==up;
    const X=v=>rel?x+v:v,Y=v=>rel?y+v:v;
    const add=(q,arc)=>{const p=q.at(-1);if(p[0]!==x||p[1]!==y)c.push({p:[[x,y],...q],arc});[x,y]=p;};
    if(up==='M'){x=sx=X(n[0]);y=sy=Y(n[1]);contours.push(c=[]);}
    else if(up==='Z')add([[sx,sy]]);
    else if(up==='H')add([[X(n[0]),y]]);
    else if(up==='V')add([[x,Y(n[0])]]);
    else if(up==='L')for(let i=0;i<n.length;i+=2)add([[X(n[i]),Y(n[i+1])]]);
    else if(up==='C')add([[X(n[0]),Y(n[1])],[X(n[2]),Y(n[3])],[X(n[4]),Y(n[5])]]);
    else if(up==='A')add([[X(n[5]),Y(n[6])]],{r:n[0],sweep:n[4]});
    else throw new Error(`inset: unsupported path command ${cmd}`);
  }
  const f=v=>+v.toFixed(3),at=p=>`${f(p[0])} ${f(p[1])}`;
  // unit normal to the right of travel, from a to b
  const normal=([ax,ay],[bx,by])=>{const l=Math.hypot(bx-ax,by-ay);return [(ay-by)/l,(bx-ax)/l];};
  return contours.map((segs,i)=>{
    const area=segs.reduce((t,{p})=>t+p.slice(1).reduce((u,b,k)=>u+p[k][0]*b[1]-b[0]*p[k][1],0),0);
    const s=by*(area>0?1:-1)*(i?-1:1); // positive moves edges to the right of travel
    for(const g of segs){
      const a=g.p[0],b=g.p.at(-1);
      if(g.arc){
        const n=normal(a,b),k=g.arc.sweep?1:-1,h=Math.sqrt(Math.max(0,g.arc.r**2-Math.hypot(b[0]-a[0],b[1]-a[1])**2/4));
        const mid=[(a[0]+b[0])/2+n[0]*h*k,(a[1]+b[1])/2+n[1]*h*k];
        g.n=[a,b].map(p=>[(mid[0]-p[0])*k/g.arc.r,(mid[1]-p[1])*k/g.arc.r]);
      }else g.n=g.p.slice(1).map((b,k)=>normal(g.p[k],b));
    }
    // a point between two edges lands where the two moved edges cross
    const move=(p,m,n)=>{const k=s/(1+m[0]*n[0]+m[1]*n[1]);return [p[0]+(m[0]+n[0])*k,p[1]+(m[1]+n[1])*k];};
    const start=segs.map((g,k)=>move(g.p[0],segs.at(k-1).n.at(-1),g.n[0]));
    return `M${at(start[0])}`+segs.map((g,k)=>{
      const end=at(start[(k+1)%segs.length]);
      if(g.arc){const r=f(g.arc.r+(g.arc.sweep?-s:s));return `A${r} ${r} 0 0 ${g.arc.sweep} ${end}`;}
      if(g.p.length===2)return `L${end}`;
      return `C${at(move(g.p[1],g.n[0],g.n[1]))} ${at(move(g.p[2],g.n[1],g.n[2]))} ${end}`;
    }).join('')+'Z';
  }).join(' ');
}
const cut=(fill,d,by)=>fill===C.char?d:inset(d,by);
const sym=(fill)=>`<path fill="${fill}" fill-rule="evenodd" d="${cut(fill,`${card} ${flame} ${pipTL} ${pipBR}`,THIN.symbol)}"/><path fill="${fill}" d="${cut(fill,core,THIN.symbol)}"/>`;
// not thinned: under 48 px the difference is a few hundredths of a pixel
const symS=(fill)=>`<path fill="${fill}" fill-rule="evenodd" d="${cardS} ${flameS}"/>`;
// wordmark, cap height 100, stroke 18, built from card-like rounded rects
const L={
T:[76,'M0 0H76V18H47V100H29V18H0Z'],
O:[84,'M24 0H60A24 24 0 0 1 84 24V76A24 24 0 0 1 60 100H24A24 24 0 0 1 0 76V24A24 24 0 0 1 24 0Z M24 18A6 6 0 0 0 18 24V76A6 6 0 0 0 24 82H60A6 6 0 0 0 66 76V24A6 6 0 0 0 60 18Z'],
R:[80,'M0 0H52A24 24 0 0 1 76 24V36A24 24 0 0 1 52 60H40L80 100H58L18 60V100H0Z M18 18V42H52A6 6 0 0 0 58 36V24A6 6 0 0 0 52 18Z'],
C:[72,'M72 0H24A24 24 0 0 0 0 24V76A24 24 0 0 0 24 100H72V82H24A6 6 0 0 1 18 76V24A6 6 0 0 1 24 18H72Z'],
H:[80,'M0 0H18V41H62V0H80V100H62V59H18V100H0Z'],
D:[82,'M0 0H58A24 24 0 0 1 82 24V76A24 24 0 0 1 58 100H0Z M18 18V82H58A6 6 0 0 0 64 76V24A6 6 0 0 0 58 18Z'],
E:[68,'M0 0H68V18H18V41H60V59H18V82H68V100H0Z'],
K:[78,'M0 0H18V41H26L54 0H78L44 50L78 100H54L26 59H18V100H0Z']};
const GAP=16;let x=0;const parts=[];for(const ch of 'TORCHDECK'){const [w,d]=L[ch],x0=x;parts.push(fill=>`<path transform="translate(${x0} 0)" fill-rule="evenodd" d="${cut(fill,d,THIN.letter)}"/>`);x+=w+GAP;}
const WW=x-GAP; // wordmark width at cap 100
const word=(fill,s=1,tx=0,ty=0)=>`<g fill="${fill}" transform="translate(${tx} ${ty}) scale(${s})">${parts.map(p=>p(fill)).join('')}</g>`;
// width and height matter: without them Firefox squeezes the logo when the share image draws it on a canvas
const svg=(vb,body,bg)=>{vb=vb.split(" ").map(n=>Math.round(+n)).join(" ");return `<svg xmlns="http://www.w3.org/2000/svg" width="${vb.split(' ')[2]}" height="${vb.split(' ')[3]}" viewBox="${vb}"><title>Torchdeck</title>${bg?`<rect x="${vb.split(' ')[0]}" y="${vb.split(' ')[1]}" width="${vb.split(' ')[2]}" height="${vb.split(' ')[3]}" fill="${bg}"/>`:''}${body}</svg>`};
const w=(f,s)=>fs.writeFileSync(path.join(OUT,f),s);
// symbol variants
w('symbol-char.svg',svg('0 0 256 256',sym(C.char)));
w('symbol-ember.svg',svg('0 0 256 256',sym(C.ember)));
w('symbol-cream.svg',svg('0 0 256 256',sym(C.cream)));
w('symbol-white.svg',svg('0 0 256 256',sym(C.white)));
w('symbol-small-char.svg',svg('0 0 256 256',symS(C.char)));
w('symbol-small-ember.svg',svg('0 0 256 256',symS(C.ember)));
// wordmark
w('wordmark-char.svg',svg(`0 0 ${WW} 100`,word(C.char)));
w('wordmark-cream.svg',svg(`0 0 ${WW} 100`,word(C.cream)));
// horizontal lockup: card 56..200 x, 24..232 y; word cap = 80 (0.385 of card h), centred on card
const s=0.8,cap=100*s,hx=200+48,hy=128-cap/2,hw=hx+WW*s;
const hvb=`40 8 ${hw-40+16} 240`;
w('lockup-horizontal-char.svg',svg(hvb,sym(C.char)+word(C.char,s,hx,hy)));
w('lockup-horizontal-dark.svg',svg(hvb,sym(C.ember)+word(C.cream,s,hx,hy),C.char));
// stacked: symbol on top, word below centred
const ss=0.625,sw=WW*ss,stW=Math.max(sw,256)+64,sx=(stW-256)/2,wy=256+28;
const st=(f1,f2)=>`<g transform="translate(${sx} 0)">${sym(f1)}</g>`+word(f2,ss,(stW-sw)/2,wy);
w('lockup-stacked-char.svg',svg(`0 8 ${stW} ${wy+100*ss+24}`,st(C.char,C.char)));
w('lockup-stacked-dark.svg',svg(`0 8 ${stW} ${wy+100*ss+24}`,st(C.ember,C.cream),C.char));
// icons: app icon (full bleed char, symbol at 72%), maskable (symbol at 56% inside safe zone), favicon (small cut, ember on char tile rounded)
w('app-icon.svg',svg('0 0 512 512',`<g transform="translate(64 64) scale(1.5)">${sym(C.ember)}</g>`,C.char));
w('app-icon-maskable.svg',svg('0 0 512 512',`<g transform="translate(112 112) scale(1.125)">${sym(C.ember)}</g>`,C.char));
w('favicon.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><title>Torchdeck</title><rect width="256" height="256" rx="48" fill="${C.char}"/><g transform="translate(32 32) scale(0.75)">${symS(C.ember)}</g></svg>`);
console.log('wordmark width',WW);
w('lockup-horizontal-ember.svg',svg(hvb,sym(C.ember)+word(C.cream,s,hx,hy)));
w('lockup-stacked-ember.svg',svg(`0 8 ${stW} ${wy+100*ss+24}`,st(C.ember,C.cream)));
w('wordmark-white.svg',svg(`0 0 ${WW} 100`,word(C.white)));
w('lockup-horizontal-white.svg',svg(hvb,sym(C.white)+word(C.white,s,hx,hy)));
w('lockup-stacked-white.svg',svg(`0 8 ${stW} ${wy+100*ss+24}`,st(C.white,C.white)));
