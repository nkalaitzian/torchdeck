// Regenerates every SVG in logo/ from one geometry: node docs/brand/gen-logo.js docs/brand/logo
const fs=require('fs'),path=require('path');const OUT=process.argv[2];fs.mkdirSync(OUT,{recursive:true});
const C={char:'#120C08',ember:'#F5B041',cream:'#F3DCB0',white:'#FFFFFF'};
// symbol geometry (256 grid)
const card='M76 24h104a20 20 0 0 1 20 20v168a20 20 0 0 1-20 20H76a20 20 0 0 1-20-20V44a20 20 0 0 1 20-20Z';
const flame='M140 58C150 96 174 116 174 156A45 45 0 0 1 84 156C84 134 92 116 100 100C104 114 112 122 120 124C118 98 130 80 140 58Z';
const core='M134 124C138 142 152 152 152 170A23 23 0 0 1 106 170C106 156 122 146 134 124Z';
const pipTL='M82 40l8 11-8 11-8-11Z', pipBR='M174 194l8 11-8 11-8-11Z';
// small-size cut: bigger flame, no core, no pips
const cardS='M72 16h112a24 24 0 0 1 24 24v176a24 24 0 0 1-24 24H72a24 24 0 0 1-24-24V40a24 24 0 0 1 24-24Z';
const flameS='M144 44C158 92 186 116 186 162A58 58 0 0 1 70 162C70 134 80 112 90 94C96 112 106 122 116 124C114 92 128 70 144 44Z';
const sym=(fill)=>`<path fill="${fill}" fill-rule="evenodd" d="${card} ${flame} ${pipTL} ${pipBR}"/><path fill="${fill}" d="${core}"/>`;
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
const GAP=16;let x=0;const parts=[];for(const ch of 'TORCHDECK'){const [w,d]=L[ch];parts.push(`<path transform="translate(${x} 0)" fill-rule="evenodd" d="${d}"/>`);x+=w+GAP;}
const WW=x-GAP; // wordmark width at cap 100
const word=(fill,s=1,tx=0,ty=0)=>`<g fill="${fill}" transform="translate(${tx} ${ty}) scale(${s})">${parts.join('')}</g>`;
const svg=(vb,body,bg)=>{vb=vb.split(" ").map(n=>Math.round(+n)).join(" ");return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}"><title>Torchdeck</title>${bg?`<rect x="${vb.split(' ')[0]}" y="${vb.split(' ')[1]}" width="${vb.split(' ')[2]}" height="${vb.split(' ')[3]}" fill="${bg}"/>`:''}${body}</svg>`};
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
