(function(){
const brl=(x,z)=>({x,z,w:1,d:1,h:1.1,k:'barrel'}),cr=(x,z)=>({x,z,w:2,d:2,h:1.2}),cn=(x,z,w,d,c)=>({x,z,w,d,h:2.6,k:'cont',c});
function bld(W,R,cx,cz,w,d,h){const t=.6,g=2.2,s=(w-g)/2,o=w/4+g/4;
 W.push({x:cx,z:cz-d/2,w,d:t,h},{x:cx-w/2,z:cz,w:t,d,h},{x:cx+w/2,z:cz,w:t,d,h},{x:cx-o,z:cz+d/2,w:s,d:t,h},{x:cx+o,z:cz+d/2,w:s,d:t,h});R.push({x:cx,z:cz,w:w+.6,d:d+.6})}
const yard=[{x:0,z:0,w:8,d:2,h:3},{x:-14,z:-6,w:2,d:10,h:3},{x:14,z:6,w:2,d:10,h:3},{x:-8,z:10,w:6,d:2,h:3},{x:8,z:-10,w:6,d:2,h:3},{x:0,z:-14,w:4,d:2,h:3},{x:0,z:14,w:4,d:2,h:3},{x:-22,z:0,w:2,d:12,h:3},{x:22,z:0,w:2,d:12,h:3},
 cr(-18,-12),cr(18,-12),cr(-10,-22),cr(10,-22),cr(-6,19),cr(6,19),cr(-18,14),cr(18,14),
 brl(-16,-19),brl(16,-19),brl(-21,-14),brl(21,-14),brl(-3,16),brl(3,16)],yr=[];
bld(yard,yr,-9,-4,6,6,4);bld(yard,yr,9,-4,6,6,4);bld(yard,yr,0,-21,8,5,4);
const dep=[cn(-12,-12,6,2.4,0xb5442f),cn(12,-12,6,2.4,0x2f6aa3),cn(-8,-3,2.4,6,0x3f8f5a),cn(8,-3,2.4,6,0xc9a227),cn(-20,6,6,2.4,0x2f6aa3),cn(20,6,6,2.4,0xb5442f),cn(0,9,6,2.4,0xc9a227),
 cn(-14,18,2.4,6,0x3f8f5a),cn(14,18,2.4,6,0xb5442f),cn(-24,-6,2.4,6,0xc9a227),cn(24,-6,2.4,6,0x3f8f5a),cn(0,-12,2.4,6,0x2f6aa3),
 brl(-20,-12),brl(20,-12),brl(-3,12),brl(3,12),brl(0,-18),brl(-9,-20),brl(9,-20),cr(-10,2),cr(10,2),cr(-18,-20),cr(18,-20),cr(0,16)],dr=[];
bld(dep,dr,0,-2,10,6,4);
const M={size:30,walls:yard,
maps:{yard:{name:'Двор',walls:yard,roofs:yr,decor:[[-27,14],[27,14],[-27,-14],[27,-14]]},depot:{name:'Склад',walls:dep,roofs:dr,decor:[[-27,8],[27,8],[-27,-8],[27,-8]]}},
sites:{A:{x:-18,z:-17,r:5},B:{x:18,z:-17,r:5}},spawn:{T:{z:26},CT:{z:-26}}};
if(typeof module!=='undefined')module.exports=M;else window.MAP=M;
})();
