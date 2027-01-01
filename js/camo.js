"use strict";
/* 還開著 STILL OPEN — 迷彩：不用貼圖，照身體或車身上的位置算花紋，只染在布料和烤漆上
   1 數位迷彩（國軍）：一格一格的方塊。2 北約三色（軍車、盟軍之一）：綠、棕、黑的大塊。3 乾草色的多地形（盟軍之二）：邊界比較糊。
   camo 這個屬性是 0 或花紋代號；顏色是「乘上去的倍數」，所以灰塵、陰影、燈光都還在。 */
const CAMO_GL=`
  float cH(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yzx+33.33); return fract((p.x+p.y)*p.z); }
  float cN(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(cH(i),cH(i+vec3(1,0,0)),f.x),mix(cH(i+vec3(0,1,0)),cH(i+vec3(1,1,0)),f.x),f.y),mix(mix(cH(i+vec3(0,0,1)),cH(i+vec3(1,0,1)),f.x),mix(cH(i+vec3(0,1,1)),cH(i+vec3(1,1,1)),f.x),f.y),f.z); }
  vec3 camoTint(vec3 p, float k, float big){
    if (k<1.5){ vec3 q=floor(p*46.)/46.; float a=cN(q*vec3(11.,15.,11.))*.72+cH(floor(p*46.))*.28, b=cN(q*vec3(9.,13.,9.)+17.)*.74+cH(floor(p*46.)+5.)*.26;
      return a>.60?vec3(1.36,1.20,1.10):b>.62?vec3(1.10,.72,.64):b<.36?vec3(.32,.32,.35):vec3(.84); }
    float s=big>.5?1.05:9.; float a=cN(p*s*vec3(1.,1.5,1.))+.35*cN(p*s*2.6+9.), b=cN(p*s*vec3(1.1,1.6,1.1)+31.)+.35*cN(p*s*2.4+3.);
    if (k<2.5) return b>.88?vec3(.30,.30,.33):a>.78?vec3(1.16,.72,.66):vec3(.84);
    vec3 c=mix(vec3(1.),vec3(.62,.72,.60),smoothstep(.66,.76,a)); c=mix(c,vec3(.62,.50,.42),smoothstep(.82,.90,b)); return mix(c,vec3(1.22,1.20,1.14),smoothstep(.46,.38,a)); }
`;
/** 這個顏色是不是布料（或車漆）：同一個顏色的深淺都算 */
function camoMask(col, list, type){
  const V=list.filter(c=>c!=null).map(h=>{ const c=new THREE.Color(h), l=Math.hypot(c.r,c.g,c.b)||1; return [c.r/l,c.g/l,c.b/l]; }), n=col.length/3, out=new Float32Array(n);
  for (let i=0;i<n;i++){ const r=col[i*3],g=col[i*3+1],b=col[i*3+2],l=Math.hypot(r,g,b); if (l>.05 && V.some(v=>(v[0]*r+v[1]*g+v[2]*b)/l>.9994)) out[i]=type; } return out;
}
/** 在材質的著色器裡加上花紋 */
function camoShader(sh, big){
  sh.vertexShader='attribute float camo;\nvarying float vCamo;\nvarying vec3 vObj;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vCamo=camo; vObj=position;');
  sh.fragmentShader='varying float vCamo;\nvarying vec3 vObj;\n'+CAMO_GL+sh.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\n if (vCamo>.5) diffuseColor.rgb*=camoTint(vObj,vCamo,${big?'1.':'0.'});`);
}
/** 人穿的：會動的、不會動的各一個材質，全部的軍人共用 */
const clothMat=skin=>MC['camo'+skin]||(MC['camo'+skin]=(()=>{ const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.82,skinning:skin}); m.onBeforeCompile=sh=>camoShader(sh,false); m.customProgramCacheKey=()=>'camo'; return m; })());
