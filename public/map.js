(function(){
const M={size:30,
walls:[{x:0,z:0,w:8,d:2,h:3},{x:-14,z:-6,w:2,d:10,h:3},{x:14,z:6,w:2,d:10,h:3},{x:-8,z:10,w:6,d:2,h:3},{x:8,z:-10,w:6,d:2,h:3},{x:0,z:-14,w:4,d:2,h:3},{x:0,z:14,w:4,d:2,h:3},{x:-22,z:0,w:2,d:12,h:3},{x:22,z:0,w:2,d:12,h:3},
{x:-18,z:-12,w:2,d:2,h:1.2},{x:18,z:-12,w:2,d:2,h:1.2},{x:-10,z:-22,w:2,d:2,h:1.2},{x:10,z:-22,w:2,d:2,h:1.2},{x:-6,z:19,w:2,d:2,h:1.2},{x:6,z:19,w:2,d:2,h:1.2}],
sites:{A:{x:-18,z:-17,r:5},B:{x:18,z:-17,r:5}},
spawn:{T:{z:26},CT:{z:-26}}};
if(typeof module!=='undefined')module.exports=M;else window.MAP=M;
})();
