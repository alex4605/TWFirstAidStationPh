"use strict";
/* 還開著 STILL OPEN — 藥品包裝的圖：安瓿、小瓶、藥罐、鋁箔排、吸入器、筆針、藥膏，與藥片的外形 */
/* 包裝的圖：每一種畫一次，要用幾個就引用幾次。--tint 是標籤的顏色（跟品項走） */
const ART={
  amp:   ['0 0 22 60', `<path d="M9 2.5Q11 .6 13 2.5L13.4 14Q13.6 17 12.6 18.6L12.6 20Q19.5 22 19.5 28V55Q19.5 58.5 16 58.5H6Q2.5 58.5 2.5 55V28Q2.5 22 9.4 20V18.6Q8.4 17 8.6 14Z" fill="url(#gGlass)" stroke="#6b8a92" stroke-width=".7"/>
          <path d="M3.4 31H18.6V55Q18.6 57.6 16 57.6H6Q3.4 57.6 3.4 55Z" style="fill:var(--liq,#bfe0e6)" opacity=".55"/><rect x="8.8" y="18" width="4.4" height="1.7" fill="#d8693f"/>
          <rect x="2.5" y="34" width="17" height="15" style="fill:var(--tint)"/><path d="M5 38H17M5 41.5H14M5 45H16" stroke="#3b4246" stroke-width="1" opacity=".65"/><path d="M5 24V55" stroke="#fff" stroke-width="1.3" opacity=".55"/>`],
  big:   ['0 0 30 60', `<path d="M12.6 2.5Q15 .6 17.4 2.5L18 11Q18.2 14 17 15.6V17Q27.5 19 27.5 26V55Q27.5 58.5 24 58.5H6Q2.5 58.5 2.5 55V26Q2.5 19 13 17V15.6Q11.8 14 12 11Z" fill="url(#gGlass)" stroke="#6b8a92" stroke-width=".7"/>
          <path d="M3.4 25H26.6V55Q26.6 57.6 24 57.6H6Q3.4 57.6 3.4 55Z" fill="#bfe0e6" opacity=".55"/><rect x="12.4" y="15" width="5.2" height="1.7" fill="#d8693f"/>
          <rect x="2.5" y="31" width="25" height="18" style="fill:var(--tint)"/><path d="M6 35.5H24M6 39.5H20M6 43.5H22" stroke="#3b4246" stroke-width="1" opacity=".65"/><path d="M5.4 23V55" stroke="#fff" stroke-width="1.5" opacity=".55"/>`],
  powder:['0 0 30 48', `<rect x="7" y="1.5" width="16" height="5" rx="1.4" fill="#c9843e"/><rect x="6.4" y="6" width="17.2" height="6" rx="1" fill="url(#gMetal)"/><path d="M9 12H21V14.5Q27.5 16 27.5 21V43Q27.5 46.5 24 46.5H6Q2.5 46.5 2.5 43V21Q2.5 16 9 14.5Z" fill="url(#gGlass)" stroke="#6b8a92" stroke-width=".7"/>
          <path d="M3.3 39Q9 36.5 15 38.4T26.7 38V43Q26.7 45.7 24 45.7H6Q3.3 45.7 3.3 43Z" fill="#f4f1e8"/><rect x="2.5" y="21.5" width="25" height="14" style="fill:var(--tint)"/><path d="M6 25H23M6 28.4H19M6 31.8H21" stroke="#3b4246" stroke-width="1" opacity=".65"/>`],
  vial:  ['0 0 30 48', `<rect x="7" y="1.5" width="16" height="5" rx="1.4" fill="#5f93ad"/><rect x="6.4" y="6" width="17.2" height="6" rx="1" fill="url(#gMetal)"/><path d="M9 12H21V14.5Q27.5 16 27.5 21V43Q27.5 46.5 24 46.5H6Q2.5 46.5 2.5 43V21Q2.5 16 9 14.5Z" fill="url(#gGlass)" stroke="#6b8a92" stroke-width=".7"/>
          <path d="M3.3 19H26.7V43Q26.7 45.7 24 45.7H6Q3.3 45.7 3.3 43Z" fill="#cfe6ea" opacity=".7"/><rect x="2.5" y="23" width="25" height="15" style="fill:var(--tint)"/><path d="M6 26.5H23M6 30H19M6 33.5H21" stroke="#3b4246" stroke-width="1" opacity=".65"/>`],
  neb:   ['0 0 22 60', `<path d="M4 1.5H18L16.4 12H5.6Z" fill="#dfeef0" stroke="#7d9aa1" stroke-width=".7"/><rect x="9" y="12" width="4" height="4" fill="#a9c4ca"/><path d="M7.5 16H14.5Q19 18.5 19 24V54Q19 58.5 14.5 58.5H7.5Q3 58.5 3 54V24Q3 18.5 7.5 16Z" fill="url(#gPlastic)" stroke="#7d9aa1" stroke-width=".7"/><rect x="5" y="30" width="12" height="17" rx="1" style="fill:var(--tint)"/><path d="M7 34H15M7 38H13M7 42H14" stroke="#3b4246" stroke-width=".9" opacity=".6"/>`],
  bag:   ['0 0 40 64', `<path d="M6 2H34Q37.5 2 37.5 6V46Q37.5 53 31 55H9Q2.5 53 2.5 46V6Q2.5 2 6 2Z" fill="url(#gPlastic)" stroke="#7d9aa1" stroke-width=".8"/><circle cx="20" cy="6.2" r="2" fill="#20282b"/><path d="M4 15H36V46Q36 51.6 30.6 53.6H9.4Q4 51.6 4 46Z" fill="#c4e1e7" opacity=".6"/>
          <rect x="8" y="18" width="24" height="22" rx="1" style="fill:var(--tint)" opacity=".9"/><path d="M11 22.5H29M11 27H25M11 31.5H28M11 36H22" stroke="#3b4246" stroke-width="1.1" opacity=".65"/><rect x="12" y="55" width="4.6" height="7" rx="1" fill="#d8d4c4"/><rect x="23.4" y="55" width="4.6" height="7" rx="1" fill="#5f93ad"/>`],
  sachet:['0 0 36 46', `<path d="M2 2H34V44H2Z" fill="url(#gFoil)" stroke="#8c9698" stroke-width=".7"/><path d="M2 6H34M2 40H34" stroke="#8c9698" stroke-width=".9" stroke-dasharray="1.6 1.2"/><rect x="5" y="10" width="26" height="26" style="fill:var(--tint)"/><path d="M18 14Q24 21.5 24 25.6A6 6 0 0 1 12 25.6Q12 21.5 18 14Z" fill="#5f93ad"/><path d="M34 4L31 6L34 8Z" fill="#20282b"/>`],
  syrup: ['0 0 32 60', `<rect x="9.5" y="1.5" width="13" height="9" rx="1.4" style="fill:var(--cap,#e8e4d8)" stroke="#a7a294" stroke-width=".6"/><path d="M12 2V10M15 2V10M18 2V10M21 2V10" stroke="#a7a294" stroke-width=".6"/><path d="M11 10.5H21V14Q29 16.5 29 23V54Q29 58.5 25 58.5H7Q3 58.5 3 54V23Q3 16.5 11 14Z" fill="url(#gBrown)" stroke="#4a2c16" stroke-width=".7"/><rect x="3" y="26" width="26" height="24" style="fill:var(--tint)"/><path d="M7 31H25M7 35.5H21M7 40H24M7 44.5H18" stroke="#3b4246" stroke-width="1.1" opacity=".65"/>`],
  tub:   ['0 0 44 40', `<rect x="2" y="2" width="40" height="10" rx="2" fill="#e8e4d8" stroke="#a7a294" stroke-width=".7"/><path d="M4 12H40V34Q40 38 36 38H8Q4 38 4 34Z" fill="#d9d6cc" stroke="#a7a294" stroke-width=".7"/><rect x="4" y="16" width="36" height="15" style="fill:var(--tint)"/><path d="M9 20H34M9 24H28M9 28H31" stroke="#3b4246" stroke-width="1.1" opacity=".65"/>`],
  jar:   ['0 0 44 62', `<rect x="7" y="1.5" width="30" height="11" rx="2" fill="#e8e4d8" stroke="#a7a294" stroke-width=".7"/><path d="M11 2V12M15 2V12M19 2V12M23 2V12M27 2V12M31 2V12" stroke="#b8b3a4" stroke-width=".8"/><path d="M8 12.5H36Q42 15 42 21V56Q42 60.5 37.5 60.5H6.5Q2 60.5 2 56V21Q2 15 8 12.5Z" fill="#e9e7df" stroke="#a7a294" stroke-width=".7"/><rect x="2" y="24" width="40" height="26" style="fill:var(--tint)"/><path d="M7 29.5H36M7 34.5H30M7 39.5H34M7 44.5H25" stroke="#3b4246" stroke-width="1.3" opacity=".65"/>`],
  spatula:['0 0 64 14', `<path d="M1 3Q1 1 3 1H24L28 5H61Q63.4 5 63.4 7T61 9H28L24 13H3Q1 13 1 11Z" fill="url(#gMetal)" stroke="#5c6668" stroke-width=".6"/>`],
};
/* 避光儲存的針劑用棕色瓶。Epinephrine 是作者指定的，其他是查得到仿單寫「避光」的；查不到的沒有列。Amiodarone 作者遇到的多半是透明瓶 */
const AMBER=['epi','furoi','diaz','mor','fent'];
ART.ampB=[ART.amp[0], ART.amp[1].replaceAll('gGlass','gBrown').replace('#6b8a92','#4a2a12').replace('style="fill:var(--liq,#bfe0e6)" opacity=".55"','fill="#5a2f10" opacity=".45"').replace('stroke="#fff" stroke-width="1.3" opacity=".55"','stroke="#f2c08a" stroke-width="1.3" opacity=".5"')];
/* 罐子：多半是白色平口罐（作者指定），差別在標籤的版型和顏色；同一個品項每次都長一樣。
   --tint 是標籤底色，--cap 是標籤上的色塊；棕色小瓶只給要避光的 Nitroglycerin */
const LID='style="fill:var(--cap,#e8e4d8)"', INK='stroke="#3b4246" stroke-width="1.1" opacity=".6"';
const WHITE_JAR='<rect x="5" y="1.5" width="34" height="11" rx="1.6" fill="#f4f2ec" stroke="#a7a294" stroke-width=".7"/><path d="M8 2V12M11 2V12M14 2V12M17 2V12M20 2V12M23 2V12M26 2V12M29 2V12M32 2V12M35 2V12" stroke="#000" stroke-width=".6" opacity=".14"/><path d="M6 12.5H38Q41 13 41 17V56Q41 60 37 60H7Q3 60 3 56V17Q3 13 6 12.5Z" fill="#fbfaf6" stroke="#a7a294" stroke-width=".8"/>';
const LABELS=[
  `<rect x="3" y="20" width="38" height="32" style="fill:var(--tint)"/><rect x="3" y="20" width="38" height="8" style="fill:var(--cap)"/><path d="M7 33H37M7 38H30M7 43H34M7 47.5H24" ${INK}/>`,
  `<rect x="3" y="20" width="38" height="32" fill="#fff" stroke="#c9c4b6" stroke-width=".5"/><rect x="3" y="20" width="7" height="32" style="fill:var(--cap)"/><path d="M14 26H37M14 31H32" ${INK}/><rect x="14" y="36" width="23" height="11" style="fill:var(--tint)"/>`,
  `<rect x="3" y="20" width="38" height="32" style="fill:var(--tint)"/><path d="M3 52V40L41 30V52Z" style="fill:var(--cap)"/><path d="M7 25.5H34M7 30.5H25" ${INK}/>`,
  `<rect x="3" y="20" width="38" height="32" style="fill:var(--tint)"/><rect x="3" y="24" width="38" height="2" style="fill:var(--cap)"/><rect x="3" y="46" width="38" height="2" style="fill:var(--cap)"/><path d="M8 31.5H36M12 36.5H32M10 41.5H34" ${INK}/>`,
  `<rect x="3" y="20" width="38" height="32" fill="#fff" stroke="#c9c4b6" stroke-width=".5"/><circle cx="31" cy="30" r="6.5" style="fill:var(--cap)"/><path d="M7 26H21M7 31H20M7 36H18" ${INK}/><rect x="3" y="42" width="38" height="10" style="fill:var(--tint)"/>`];
Object.assign(ART,{
  jarB:['0 0 34 50', `<rect x="9" y="1.5" width="16" height="8" rx="1.6" ${LID} stroke="#5c5a52" stroke-width=".7"/><path d="M10 9.5H24V13Q31 15 31 21V44Q31 48.5 27 48.5H7Q3 48.5 3 44V21Q3 15 10 13Z" fill="url(#gBrown)" stroke="#3f2410" stroke-width=".8"/><rect x="3" y="22" width="28" height="19" style="fill:var(--tint)"/><path d="M6 27H27M6 31.5H20M6 36H24" ${INK}/>`],
  ...Object.fromEntries(LABELS.map((l,i)=>['jar'+(i+1), ['0 0 44 62', WHITE_JAR+l]])),
  jarS:['0 0 34 44', `<rect x="8" y="1.5" width="18" height="9" rx="1.6" ${LID} stroke="#a7a294" stroke-width=".7"/><path d="M11 2V10M14 2V10M17 2V10M20 2V10M23 2V10" stroke="#000" stroke-width=".6" opacity=".18"/><path d="M9 10.5H25V13Q31 14.5 31 20V38Q31 42.5 27 42.5H7Q3 42.5 3 38V20Q3 14.5 9 13Z" fill="#fbfaf6" stroke="#a7a294" stroke-width=".8"/><rect x="3" y="20" width="28" height="16" style="fill:var(--tint)"/><path d="M6 24.5H27M6 28.5H20M6 32.5H24" ${INK}/>`],
  /* 兒童藥水：瓶蓋上倒扣一個量杯。顏色跟口味走（--liq） */
  syrcup:['0 0 32 66', `<rect x="11" y="6" width="10" height="9" rx="1" fill="#f4f2ea" stroke="#a7a294" stroke-width=".6"/><path d="M8.5 1.5H23.5L25 16H7Z" fill="#e9f3f5" fill-opacity=".5" stroke="#b8cdd2" stroke-width=".8"/><path d="M21 5H24M20.8 8.5H24.3M20.6 12H24.6" stroke="#dfeef1" stroke-width=".7"/><path d="M11 16H21V19Q29 21.5 29 28V60Q29 64.5 25 64.5H7Q3 64.5 3 60V28Q3 21.5 11 19Z" style="fill:var(--liq,#b5453a)" stroke="#2a1714" stroke-width=".8"/><rect x="3" y="33" width="26" height="22" style="fill:var(--tint)"/><path d="M6.5 38H25.5M6.5 43H20M6.5 48H24" ${INK}/><path d="M6.5 26V61" stroke="#fff" stroke-width="1.4" opacity=".35"/>`],
  /* 藥水瓶的其他三種：白色塑膠大瓶、矮胖的乾粉懸液瓶、高的棕瓶。還有玻璃點滴瓶 */
  syrW:['0 0 34 66', `<rect x="9" y="1.5" width="16" height="10" rx="1.6" ${LID} stroke="#8f8a7c" stroke-width=".7"/><path d="M12 2V11M15 2V11M18 2V11M21 2V11" stroke="#000" stroke-width=".6" opacity=".18"/><path d="M10 11.5H24V15Q31 16 31 23V60Q31 64.5 27 64.5H7Q3 64.5 3 60V23Q3 16 10 15Z" fill="#fbfaf6" stroke="#a7a294" stroke-width=".8"/><rect x="3" y="26" width="28" height="30" style="fill:var(--tint)"/><rect x="3" y="26" width="28" height="7" style="fill:var(--cap)"/><path d="M7 38H27M7 43H20M7 48H25" ${INK}/>`],
  syrS:['0 0 38 50', `<rect x="7" y="1.5" width="24" height="12" rx="1.8" ${LID} stroke="#8f8a7c" stroke-width=".7"/><path d="M11 2V13M15 2V13M19 2V13M23 2V13M27 2V13" stroke="#000" stroke-width=".6" opacity=".18"/><path d="M8 13.5H30Q35 14.5 35 19V44Q35 48.5 31 48.5H7Q3 48.5 3 44V19Q3 14.5 8 13.5Z" fill="#f3efe4" stroke="#a7a294" stroke-width=".8"/><rect x="3" y="20" width="32" height="22" fill="#fff" stroke="#c9c4b6" stroke-width=".5"/><rect x="3" y="35" width="32" height="7" style="fill:var(--tint)"/><path d="M7 25H29M7 30H20" ${INK}/>`],
  syrT:['0 0 30 72', `<rect x="9" y="1.5" width="12" height="9" rx="1.4" ${LID} stroke="#5c5a52" stroke-width=".7"/><path d="M10.5 10.5H19.5V17Q27 20 27 27V66Q27 70.5 23 70.5H7Q3 70.5 3 66V27Q3 20 10.5 17Z" fill="url(#gBrown)" stroke="#3f2410" stroke-width=".8"/><rect x="3" y="31" width="24" height="31" fill="#fff"/><path d="M3 62V52L27 42V62Z" style="fill:var(--tint)"/><path d="M6.5 36H23.5M6.5 41H17" ${INK}/>`],
  infus:['0 0 40 70', `<rect x="13" y="1.5" width="14" height="4" rx="1.2" ${LID} stroke="#5c5a52" stroke-width=".6"/><rect x="12" y="5.5" width="16" height="6" rx="1" fill="url(#gMetal)"/><path d="M14 11.5H26V16Q37 19 37 27V63Q37 68.5 32 68.5H8Q3 68.5 3 63V27Q3 19 14 16Z" fill="url(#gGlass)" stroke="#6b8a92" stroke-width=".8"/><path d="M4 27Q20 24 36 27V63Q36 67.5 32 67.5H8Q4 67.5 4 63Z" style="fill:var(--liq,transparent)"/><rect x="8" y="29" width="24" height="28" fill="#fbfaf6" stroke="#c9c4b6" stroke-width=".5"/><rect x="8" y="29" width="24" height="7" style="fill:var(--cap)"/><path d="M11 41H29M11 46H23M11 51H27" ${INK}/><path d="M34.5 28V60M33 33H36M33 41H36M33 49H36M33 57H36" stroke="#6b8a92" stroke-width=".8"/>`],
  /* 吸入器、眼藥水、鼻噴劑、藥膏、筆針 */
  mdi: ['0 0 40 62', `<rect x="11" y="2" width="16" height="22" rx="3" fill="url(#gMetal)" stroke="#6d7577" stroke-width=".7"/><path d="M7 14H31V44H38Q39 44 39 46V56Q39 58 37 58H13Q7 58 7 52Z" style="fill:var(--cap)" stroke="#20282b" stroke-width=".7"/><rect x="10" y="26" width="18" height="16" style="fill:var(--tint)"/><path d="M12.5 30H25M12.5 34H22M12.5 38H24" ${INK}/><path d="M34 45V57" stroke="#000" stroke-width="1" opacity=".3"/>`],
  dpi: ['0 0 34 64', `<path d="M9 3Q9 1 11 1H23Q25 1 25 3L28 15H6Z" fill="#f2f0ea" stroke="#a7a294" stroke-width=".7"/><rect x="5" y="15" width="24" height="33" rx="2" fill="#f7f6f1" stroke="#a7a294" stroke-width=".7"/><rect x="5" y="21" width="24" height="19" style="fill:var(--tint)"/><path d="M8 26H26M8 30.5H21M8 35H24" ${INK}/><path d="M4 48H30V58Q30 62 26 62H8Q4 62 4 58Z" style="fill:var(--cap)" stroke="#20282b" stroke-width=".6"/><path d="M8 49V61M12 49V61M17 49V61M22 49V61M26 49V61" stroke="#000" stroke-width=".8" opacity=".25"/>`],
  disk:['0 0 56 56', `<circle cx="28" cy="28" r="25.5" style="fill:var(--cap)" stroke="#20282b" stroke-width=".8"/><circle cx="28" cy="28" r="19" fill="#efe9f3" opacity=".9"/><path d="M15 20H41V35H15Z" style="fill:var(--tint)"/><path d="M18 24.5H37M18 28H32M18 31.5H35" ${INK}/><rect x="24" y="38.5" width="8" height="5" rx="1" fill="#20282b"/><path d="M26 41H30" stroke="#fff" stroke-width="1.3"/><path d="M47 14Q55 20 55 30L49 29Q48.6 22 44 18Z" fill="#fff" opacity=".35"/>`],
  drop:['0 0 28 56', `<path d="M10 1.5H18L20 15H8Z" ${LID} stroke="#5c5a52" stroke-width=".6"/><rect x="7" y="15" width="14" height="4" fill="#d6d2c6"/><path d="M7 19H21Q26 21 26 27V50Q26 54.5 21.5 54.5H6.5Q2 54.5 2 50V27Q2 21 7 19Z" fill="#f4f3ee" stroke="#a7a294" stroke-width=".7"/><rect x="2" y="28" width="24" height="18" style="fill:var(--tint)"/><path d="M5 32.5H23M5 36.5H18M5 40.5H21" ${INK}/>`],
  nasal:['0 0 32 62', `<path d="M13 1.5H19L21 20H11Z" fill="#f4f3ee" stroke="#a7a294" stroke-width=".7"/><rect x="6" y="20" width="20" height="5" rx="2" ${LID}/><path d="M7 25H25Q29 27 29 32V56Q29 60.5 25 60.5H7Q3 60.5 3 56V32Q3 27 7 25Z" fill="#f7f6f1" stroke="#a7a294" stroke-width=".7"/><rect x="3" y="34" width="26" height="19" style="fill:var(--tint)"/><path d="M6.5 38.5H25.5M6.5 43H20M6.5 47.5H24" ${INK}/>`],
  tube:['0 0 92 26', `<path d="M2 2L8 1V25L2 24Z" fill="#b7bfc1"/><path d="M8 1L68 4.5V21.5L8 25Z" fill="#eef1f1" stroke="#8f9a9d" stroke-width=".7"/><path d="M14 3.5L48 5.4V20.6L14 22.5Z" style="fill:var(--tint)"/><path d="M18 8.5H44M18 13H38M18 17.5H41" ${INK}/><rect x="68" y="8" width="5" height="10" fill="#c9d0d1"/><rect x="73" y="4.5" width="16" height="17" rx="2" ${LID} stroke="#20282b" stroke-width=".6"/><path d="M77 5V21M81 5V21M85 5V21" stroke="#000" stroke-width=".7" opacity=".25"/>`],
  /* 單支裝眼藥水、眼藥膏（尖嘴）、栓劑（一排 5 粒）、灌腸液、貼片、預充針、急救注射組 */
  udrop:['0 0 58 50', `${[0,1,2,3].map(i=>`<g transform="translate(${2+i*14} 0)"><path d="M3 2H9V7H8V12Q12 14 12 20V40H0V20Q0 14 4 12V7H3Z" fill="#dfeef4" stroke="#7d959d" stroke-width=".7"/><path d="M1 24H11V39H1Z" style="fill:var(--cap)" opacity=".55"/><path d="M2 40H10V47Q10 49 8 49H4Q2 49 2 47Z" fill="#eef4f6" stroke="#7d959d" stroke-width=".7"/></g>`).join('')}`],
  eyetube:['0 0 92 20', `<path d="M2 2L8 1V19L2 18Z" fill="#b7bfc1"/><path d="M8 1L62 4V16L8 19Z" fill="#f6f4ec" stroke="#8f9a9d" stroke-width=".7"/><path d="M14 2.6L46 4.4V15.6L14 17.4Z" style="fill:var(--tint)"/><path d="M18 7.5H40M18 11.5H34" ${INK}/><path d="M62 7H68L76 9V11L68 13H62Z" fill="#dfe4e4" stroke="#8f9a9d" stroke-width=".5"/><path d="M74 6H90V14H74Z" ${LID} stroke="#4d5557" stroke-width=".5"/>`],
  supp:['0 0 104 34', `<rect x=".6" y=".6" width="102.8" height="32.8" rx="2" fill="#e9ecec" stroke="#8f9a9d" stroke-width=".7"/>${[0,1,2,3,4].map(i=>`<g transform="translate(${5+i*20} 0)"><path d="M7 4Q13 9 13 15V26Q13 30 9 30H5Q1 30 1 26V15Q1 9 7 4Z" style="fill:var(--cap)" stroke="#8a8069" stroke-width=".6"/><path d="M4 14V25" stroke="#fff" stroke-width="1.6" opacity=".6"/></g>`).join('')}${[1,2,3,4].map(i=>`<path d="M${2+i*20} 1V33" stroke="#8f9a9d" stroke-width=".6" stroke-dasharray="2 2"/>`).join('')}`],
  enema:['0 0 34 66', `<path d="M15.5 13H18.5L20 32H14Z" fill="#f4f3ee" stroke="#a7a294" stroke-width=".7"/><path d="M14 1.5H20V15H14Z" ${LID} stroke="#5c5a52" stroke-width=".5"/><path d="M13 31H21Q23 37 28 41Q33 46 32 54Q30 64.5 17 64.5T2 54Q1 46 6 41Q11 37 13 31Z" fill="#dcebee" stroke="#7d959d" stroke-width=".8"/><path d="M4 50Q17 45 30 50Q30 63 17 63T4 50Z" fill="#a8d3dd" opacity=".7"/><rect x="9" y="47" width="16" height="9" style="fill:var(--tint)"/><path d="M11 50H23M11 53H19" ${INK}/>`],
  vtab:['0 0 66 48', `<rect x="1" y="1" width="64" height="46" rx="2.5" fill="#f6f4ec" stroke="#a7a294" stroke-width=".8"/><rect x="1" y="1" width="64" height="11" rx="2.5" ${LID}/><path d="M10 20H20Q26 20 26 27T20 35H10Q6 35 6 27T10 20Z" fill="#fff" stroke="#9d988a" stroke-width=".7"/><path d="M33 24H52V31H33Z" fill="#e3edf0" stroke="#7d959d" stroke-width=".7"/><path d="M52 26H60V29H52ZM60 23H62V32H60Z" fill="#8f9a9d"/><path d="M8 41H40" ${INK}/>`],
  patch:['0 0 50 54', `<rect x="1" y="1" width="48" height="52" rx="2" fill="url(#gMetal)" stroke="#7b8789" stroke-width=".8"/><path d="M1 8H49" stroke="#7b8789" stroke-width=".7" stroke-dasharray="2 2"/><rect x="10" y="14" width="30" height="30" rx="8" style="fill:var(--cap)" stroke="#6b5b48" stroke-width=".7"/><path d="M16 24H34M16 29H30M16 34H26" ${INK}/>`],
  tin:['0 0 46 28', `<path d="M4 12H42V22Q42 26 38 26H8Q4 26 4 22Z" fill="url(#gGlass)" stroke="#6d7f84" stroke-width=".7"/><rect x="2" y="3" width="42" height="11" rx="2.4" ${LID} stroke="#20282b" stroke-width=".6"/><path d="M8 6.5H30" stroke="#fff" stroke-width="1.6" opacity=".45"/><path d="M12 19H34M12 22.5H26" ${INK}/>`],
  ring:['0 0 48 48', `<rect x="2" y="2" width="44" height="44" rx="4" fill="#cdd3d4" stroke="#8d999c" stroke-width=".8"/><path d="M2 9H46" stroke="#8d999c" stroke-width=".8" stroke-dasharray="2 1.6"/><circle cx="24" cy="26" r="13" fill="none" stroke="#9fb0b5" stroke-width="4.6"/><circle cx="24" cy="26" r="13" fill="none" stroke="#f6fafa" stroke-width="3.2"/>`],
  gargle:['0 0 34 66', `<path d="M9 2H25V13H9Z" style="fill:var(--cap,#f4f2ea)" stroke="#a7a294" stroke-width=".7"/><path d="M12 3V12M15 3V12M18 3V12M21 3V12" stroke="#000" stroke-width=".6" opacity=".15"/><path d="M11 13H23V17Q31 19 31 26V60Q31 64.5 27 64.5H7Q3 64.5 3 60V26Q3 19 11 17Z" style="fill:var(--liq,#cfe6ec)" stroke="#6d7f84" stroke-width=".8"/><rect x="3" y="30" width="28" height="22" fill="#fbfaf6"/><rect x="3" y="30" width="28" height="6" style="fill:var(--tint)"/><path d="M7 41H27M7 46H20" ${INK}/><path d="M6.5 22V58" stroke="#fff" stroke-width="1.4" opacity=".4"/>`],
  autoinj:['0 0 104 22', `<rect x="2" y="2" width="70" height="18" rx="5" fill="#f4f3ee" stroke="#8f9a9d" stroke-width=".8"/><path d="M2 7Q2 2 7 2H15V20H7Q2 20 2 15Z" style="fill:var(--cap)"/><rect x="22" y="5" width="22" height="12" style="fill:var(--tint)"/><path d="M25 9H41M25 13H36" ${INK}/><rect x="50" y="6" width="16" height="10" rx="2" fill="#cfe6ec" stroke="#7d959d" stroke-width=".6"/><path d="M72 3H92Q97 3 97 8V14Q97 19 92 19H72Z" style="fill:var(--cap)" opacity=".85" stroke="#4d5557" stroke-width=".6"/><path d="M77 4V18M81 4V18M85 4V18M89 4V18" stroke="#000" stroke-width=".7" opacity=".2"/>`],
  syr:['0 0 112 20', `<path d="M2 5H5V15H2Z" fill="#eef1f1" stroke="#8f9a9d" stroke-width=".6"/><path d="M5 8.5H26V11.5H5Z" fill="#eef1f1" stroke="#8f9a9d" stroke-width=".6"/><path d="M24 1.5H27V18.5H24Z" fill="#dfe4e4" stroke="#8f9a9d" stroke-width=".6"/><rect x="27" y="4" width="48" height="12" fill="#e9f3f5" stroke="#7d959d" stroke-width=".8"/><rect x="33" y="5" width="41" height="10" fill="#cfe6ec"/><rect x="29" y="5" width="4" height="10" fill="#3c4447"/><rect x="42" y="4" width="22" height="12" style="fill:var(--tint)" opacity=".92"/><path d="M45 8H61M45 12H56" ${INK}/><path d="M75 6H81V14H75Z" fill="#dfe4e4" stroke="#8f9a9d" stroke-width=".5"/><path d="M80 7L109 8.6V11.4L80 13Z" ${LID} stroke="#5c5a52" stroke-width=".6"/>`],
  kit:['0 0 70 50', `<rect x="1" y="1" width="68" height="48" rx="4" ${LID} stroke="#20282b" stroke-width=".8"/><rect x="5" y="5" width="60" height="40" rx="2" fill="#f3f1ea"/><path d="M11 13H17V17H20V35Q20 37 18 37H10Q8 37 8 35V17H11Z" fill="#dcebee" stroke="#7d959d" stroke-width=".7"/><path d="M9 30H19V36H9Z" fill="#fff"/><path d="M11 11H17V15H11Z" ${LID}/><path d="M28 24H52V32H28Z" fill="#e9f3f5" stroke="#7d959d" stroke-width=".7"/><path d="M24 27H28V29H24ZM22 23H24V33H22Z" fill="#8f9a9d"/><path d="M52 28H62" stroke="#8f9a9d" stroke-width="1.2"/><rect x="26" y="10" width="34" height="8" style="fill:var(--tint)"/><path d="M29 14H54" ${INK}/>`],
  /* 止血紗布：真空包，捲起來的紗布看得到輪廓。眼科試紙：一包兩片，尖端有染料 */
  gauze:['0 0 48 48', `<path d="M3 4L6 2H42L45 4V44L42 46H6L3 44Z" style="fill:var(--cap)" stroke="#20282b" stroke-width=".8"/><path d="M3 9H45M3 39H45" stroke="#000" stroke-width=".8" opacity=".25" stroke-dasharray="2 1.4"/><rect x="9" y="12" width="30" height="15" style="fill:var(--tint)"/><path d="M13 16.5H34M13 21H28" ${INK}/><path d="M10 34Q15 29 20 34T30 34T39 34" stroke="#fff" stroke-width="1.3" fill="none" opacity=".35"/><path d="M42 2L45 7" stroke="#fff" stroke-width="1" opacity=".6"/>`],
  strip:['0 0 44 52', `<rect x="1" y="1" width="42" height="50" rx="1.5" fill="#f4f3ee" stroke="#a7a294" stroke-width=".8"/><rect x="1" y="1" width="42" height="9" ${LID}/>${[11,26].map(x=>`<path d="M${x} 16H${x+7}V40Q${x+7} 45 ${x+3.5} 45T${x} 40Z" fill="#fff" stroke="#b9b4a4" stroke-width=".7"/><path d="M${x} 36H${x+7}V40Q${x+7} 45 ${x+3.5} 45T${x} 40Z" fill="#e8772e"/>`).join('')}`],
  /* 生活用品：鈕扣電池的吊卡、試紙罐、驗孕棒、水銀體溫計、奶粉罐、夾鏈立袋 */
  cell:['0 0 40 52', `<path d="M2 3Q2 1 4 1H36Q38 1 38 3V49Q38 51 36 51H4Q2 51 2 49Z" style="fill:var(--cap)" stroke="#20282b" stroke-width=".8"/><rect x="15" y="4" width="10" height="4" rx="2" fill="#0e1416"/><rect x="6" y="11" width="28" height="9" style="fill:var(--tint)"/><path d="M9 15.5H28" ${INK}/><circle cx="20" cy="35" r="12.5" fill="#fff" opacity=".28"/><circle cx="20" cy="35" r="10" fill="url(#gFoil)" stroke="#6d7577" stroke-width=".8"/><circle cx="20" cy="35" r="7.6" fill="none" stroke="#6d7577" stroke-width=".6"/><path d="M20 31V39M16 35H24" stroke="#59626a" stroke-width="1.2"/>`],
  stripjar:['0 0 30 52', `<path d="M4 12H26V47Q26 51 22 51H8Q4 51 4 47Z" fill="#2c3336" stroke="#0e1416" stroke-width=".8"/><path d="M2.5 4Q2.5 1.5 5 1.5H25Q27.5 1.5 27.5 4V12H2.5Z" style="fill:var(--cap)" stroke="#20282b" stroke-width=".7"/><path d="M27.5 9H30V13H26Z" style="fill:var(--cap)"/><rect x="4" y="18" width="22" height="24" style="fill:var(--tint)"/><path d="M7 23H22M7 27H18M7 38H15" ${INK}/><circle cx="20" cy="35.5" r="4" style="fill:var(--cap)" opacity=".8"/>`],
  hcg:['0 0 62 18', `<path d="M1 6.5Q1 5 2.5 5H12V13H2.5Q1 13 1 11.5Z" fill="#e9ecec" stroke="#8f979a" stroke-width=".7"/><rect x="11" y="2" width="50" height="14" rx="4" fill="#fbfaf6" stroke="#8f979a" stroke-width=".8"/><rect x="20" y="5.5" width="15" height="7" rx="1.5" fill="#e6e2d8" stroke="#a7a294" stroke-width=".6"/><path d="M25 6.3V11.7" style="stroke:var(--cap)" stroke-width="1.5"/><path d="M47 2H57Q61 2 61 6V12Q61 16 57 16H47Z" style="fill:var(--cap)"/>`],
  thermo:['0 0 66 14', `<rect x="1" y="5" width="12" height="4" rx="2" fill="url(#gFoil)" stroke="#6d7577" stroke-width=".6"/><path d="M11 3.5H60Q65 3.5 65 7T60 10.5H11Z" fill="#e4f1f3" stroke="#7c9ca4" stroke-width=".8"/><path d="M12 7H40" stroke="#8b9497" stroke-width="1.6"/><path d="M20 4.6V6M25 4.6V6M30 4.6V6M35 4.6V6M40 4.6V6M45 4.6V6M50 4.6V6" stroke="#3a4448" stroke-width=".7"/><path d="M58 3.7H60Q65 3.7 65 7T60 10.3H58Z" style="fill:var(--cap)"/>`],
  carp:['0 0 96 22', `<path d="M8 5H78V17H8Z" fill="url(#gGlass)" stroke="#6b8a92" stroke-width=".8"/><path d="M2 6.5H8V15.5H2Z" fill="url(#gMetal)" stroke="#59626a" stroke-width=".6"/><rect x="70" y="5" width="9" height="12" style="fill:var(--cap)" stroke="#20282b" stroke-width=".6"/><rect x="24" y="5" width="38" height="12" style="fill:var(--tint)"/><path d="M27 9H56M27 13H46" ${INK}/><path d="M15 5V17" stroke="#6b8a92" stroke-width=".6"/>`],
  jug:['0 0 48 58', `<path d="M14 2H26V9H14Z" style="fill:var(--cap)" stroke="#20282b" stroke-width=".7"/><path d="M8 9H40Q45 9 45 15V51Q45 56 40 56H8Q3 56 3 51V15Q3 9 8 9Z" fill="#dfe7ea" stroke="#7f8f95" stroke-width=".9"/><path d="M30 13H39Q41 13 41 16V25Q41 27 39 27H37V17H30Z" fill="#0f1517" opacity=".55"/><rect x="8" y="30" width="32" height="19" style="fill:var(--tint)"/><path d="M12 35H35M12 39.5H29M12 44H33" ${INK}/><path d="M7 16V50" stroke="#fff" stroke-width="1.4" opacity=".7"/>`],
  can:['0 0 40 52', `<path d="M3 8V46Q3 51 20 51T37 46V8Z" fill="url(#gFoil)" stroke="#59626a" stroke-width=".8"/><path d="M3 13Q20 18 37 13V43Q20 48 3 43Z" style="fill:var(--tint)"/><path d="M3 13Q20 18 37 13V20Q20 25 3 20Z" style="fill:var(--cap)"/><path d="M9 29.5Q18 31.5 28 30.5M9 34.5Q16 36 23 35.5" ${INK} fill="none"/><ellipse cx="20" cy="7" rx="18" ry="5.6" style="fill:var(--cap)" stroke="#20282b" stroke-width=".7"/><ellipse cx="20" cy="6.4" rx="14.5" ry="3.8" fill="#fff" opacity=".28"/>`],
  pouch:['0 0 42 52', `<path d="M4 2H38V9Q36.5 28 40 47Q21 53 2 47Q5.5 28 4 9Z" style="fill:var(--cap)" stroke="#20282b" stroke-width=".8"/><path d="M4 7.5H38" stroke="#fff" stroke-width="1" opacity=".45"/><path d="M4 10H38" stroke="#000" stroke-width=".7" opacity=".3"/><rect x="9" y="16" width="24" height="17" rx="1" style="fill:var(--tint)"/><path d="M12 21H29M12 25H24M12 29H19" ${INK}/><path d="M8 41Q21 45 34 41" stroke="#fff" stroke-width="1" fill="none" opacity=".35"/>`],
  /* 筆針的針頭：針座的顏色分長短 */
  needle:['0 0 26 34', `<path d="M13 1V11" stroke="#c9d0d1" stroke-width="1.1"/><path d="M8.5 11H17.5L19 19H7Z" style="fill:var(--cap)"/><path d="M5 19H21L22.5 32H3.5Z" fill="#eef1f1" stroke="#8f9a9d" stroke-width=".7"/><path d="M5 19H21V22.5H4.6Z" style="fill:var(--cap)"/><path d="M8 24V31M13 24V31M18 24V31" stroke="#8f9a9d" stroke-width=".8" opacity=".7"/>`],
  pen: ['0 0 104 18', `<path d="M2 6.5Q2 3 6 3H44V15H6Q2 15 2 11.5Z" style="fill:var(--cap)" stroke="#20282b" stroke-width=".6"/><path d="M8 3V8" stroke="#fff" stroke-width="1.4" opacity=".5"/><rect x="44" y="2" width="44" height="14" rx="1.5" fill="#e6e8e7" stroke="#6d7577" stroke-width=".7"/><rect x="48" y="4.5" width="24" height="9" style="fill:var(--tint)"/><path d="M50.5 7.5H69M50.5 10.7H63" ${INK}/><rect x="76" y="5" width="8" height="6" fill="#20282b"/><path d="M78 8H82" stroke="#e9efe9" stroke-width="1.6"/><rect x="88" y="3.5" width="13" height="11" rx="2" style="fill:var(--cap)" stroke="#20282b" stroke-width=".6"/><path d="M91 4V14M94 4V14M97 4V14" stroke="#000" stroke-width=".7" opacity=".3"/>`],
});
ART.powder[1]=ART.powder[1].replace('fill="#c9843e"','style="fill:var(--cap,#c9843e)"'); ART.vial[1]=ART.vial[1].replace('fill="#5f93ad"','style="fill:var(--cap,#5f93ad)"');
/* 標籤的五種版型：素的、上面一條色帶、左邊一條色帶、斜角、圓點加底線。照標籤那一格的大小算，每一種容器都能用；
   要顯示哪一種由 --v1 到 --v4 決定（labelOf），同一個品項每次都一樣 */
const PLAIN=['syrcup','udrop','tub'];
for (const k of Object.keys(ART)) if (!PLAIN.includes(k) && !/^jar\d/.test(k)) ART[k][1]=ART[k][1].replace(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"(?: rx="[\d.]+")? style="fill:var\(--tint\)"[^>]*\/>/, (all,...a)=>{
  const [x,y,w,h]=a.map(Number), f=n=>+n.toFixed(1), on=n=>`style="fill:var(--cap);display:var(--v${n},none)"`, r=Math.min(w,h)*.17;
  return `${all}<rect x="${x}" y="${y}" width="${w}" height="${f(h*.2)}" ${on(1)}/><rect x="${x}" y="${y}" width="${f(w*.13)}" height="${h}" ${on(2)}/><path d="M${f(x+w)} ${f(y+h*.45)}V${f(y+h)}H${f(x+w*.4)}Z" ${on(3)}/><circle cx="${f(x+w-r*1.5)}" cy="${f(y+r*1.6)}" r="${f(r)}" ${on(4)}/><rect x="${x}" y="${f(y+h*.86)}" width="${w}" height="${f(h*.14)}" ${on(4)}/>`; });
/* 藥膏、眼藥膏、貼片的標籤不是方的，另外畫 */
{ const on=n=>`style="fill:var(--cap);display:var(--v${n},none)"`, add=(k,after,t)=>{ const i=ART[k][1].indexOf(after); ART[k][1]=ART[k][1].slice(0,i)+t+ART[k][1].slice(i); };
  add('tube',`<path d="M18 8.5`, `<path d="M14 3.5L48 5.4V8.4L14 7.3Z" ${on(1)}/><path d="M42 5L48 5.4V20.6L42 21Z" ${on(2)}/><path d="M48 9V20.6L26 21.8Z" ${on(3)}/><circle cx="56" cy="13" r="4.6" ${on(4)}/>`);
  add('eyetube',`<path d="M18 7.5`, `<path d="M14 2.6L46 4.4V6.6L14 5.6Z" ${on(1)}/><path d="M41 4.1L46 4.4V15.6L41 15.9Z" ${on(2)}/><path d="M46 7V15.6L28 16.6Z" ${on(3)}/><circle cx="54" cy="10" r="3.4" ${on(4)}/>`);
  add('patch',`<path d="M16 24`, `<rect x="1" y="1" width="48" height="5" ${on(1)}/><rect x="1" y="1" width="5" height="52" ${on(2)}/><path d="M49 34V53H26Z" ${on(3)}/><rect x="1" y="47" width="48" height="4" ${on(4)}/>`); }
/* 藥片的外形：示意用，只分劑型，不代表哪一家廠牌（作者照實物指定的有兩個。Glimepiride：綠色長條錠，圓邊，中間有刻痕；Prednisolone：粉色）。[外形, 顏色, 膠囊另一半的顏色] */
const PILL={
  caplet:['0 0 11 24', '<rect x=".6" y=".6" width="9.8" height="22.8" rx="4.9" class="pb"/><path d="M2 12H9" class="pl"/>'],
  mini:  ['0 0 11 24', '<rect x="2.4" y="4.6" width="6.2" height="14.8" rx="3.1" class="pb"/>'],
  rhomb: ['0 0 13 25', '<path d="M6.5 .7Q8.4 .7 9.4 3L12 10Q12.8 12.5 12 15L9.4 22Q8.4 24.3 6.5 24.3T3.6 22L1 15Q.2 12.5 1 10L3.6 3Q4.6 .7 6.5 .7Z" class="pb"/><path d="M6.5 3.4L9.8 12.5L6.5 21.6L3.2 12.5Z" class="pe"/>'],
  cap:   ['0 0 10 25', '<path d="M.7 13V19.8Q.7 24.3 5 24.3T9.3 19.8V13Z" class="pb"/><path d="M.3 5.2Q.3 .6 5 .6T9.7 5.2V14H.3Z" class="p2"/><path d="M2.6 4.5V20.5" class="ph"/>'],
  oval:  ['0 0 14 21', '<ellipse cx="7" cy="10.5" rx="6.4" ry="9.9" class="pb"/><path d="M1.6 10.5H12.4" class="pl"/>'],
  round: ['0 0 17 17', '<circle cx="8.5" cy="8.5" r="7.9" class="pb"/><path d="M1.4 8.5H15.6" class="pl"/><circle cx="8.5" cy="8.5" r="6" class="pe"/>'],
  coat:  ['0 0 17 17', '<circle cx="8.5" cy="8.5" r="7.9" class="pb"/><ellipse cx="6.4" cy="5.4" rx="3" ry="1.9" fill="#fff" opacity=".5"/>'],
  big:   ['0 0 22 22', '<circle cx="11" cy="11" r="10.3" class="pb"/><circle cx="11" cy="11" r="8" class="pe"/>'],
  soft:  ['0 0 13 21', '<rect x=".7" y=".7" width="11.6" height="19.6" rx="5.8" class="pb"/><path d="M4 5Q5 3.4 7 3.4" class="ph"/>'],
  tiny:  ['0 0 11 11', '<circle cx="5.5" cy="5.5" r="4.9" class="pb"/><path d="M1.2 5.5H9.8" class="pl"/>'],
  hex:   ['0 0 17 16', '<path d="M4.7 .7H12.3L16.3 8L12.3 15.3H4.7L.7 8Z" class="pb"/><path d="M2.4 8H14.6" class="pl"/>'],
};
const LOOK={
  acet:['caplet','#f6f3ec'], ibu:['rhomb','#f3ece0'], cipro:['caplet','#f2efe6'], metf:['caplet','#f4f2ee'], augm:['oval','#f1ecdf'], azi:['oval','#e9dfe6'], glim:['caplet','#a9d08f'],
  tram:['cap','#e9d9a0','#6f9a7d'], lanso:['cap','#f0ece2','#cf8f93'], loper:['cap','#b7bfc0','#6f9a83'], ceph:['cap','#dfe3e2','#c96f58'], txao:['cap','#f3e7b8','#e2b85c'],
  cod:['round','#f3f0ea'], pred:['round','#efb6bf'], meto:['round','#f5f2ea'], amlo:['round','#f7f5ef'], furo:['round','#f3f1e6'], asa:['round','#f0d9d2'], clop:['coat','#e3b3ae'], vitb:['coat','#d98d7f'],
  lora:['tiny','#d7e2ea'], ntg:['tiny','#f6f4ee'], miso:['hex','#f5f3ee'],
};
const lookOf=d=>LOOK[d.id]||['round','#f3f0ea'];
const pillVars=d=>{ const [,a,b]=lookOf(d); return `--pill:${a};--pill2:${b||a}`; };
for (const [k,v] of Object.entries(PILL)) ART['p-'+k]=v;
/** 一顆藥。css：擺在哪裡、歪幾度 */
const pill=(d,cls='',css='')=>{ const k=lookOf(d)[0], [,,w,h]=PILL[k][0].split(' '); return `<svg class="pill ${cls}" viewBox="${PILL[k][0]}" width="${w}" height="${h}" aria-hidden="true"${css?` style="${css}"`:''}><use href="#art-p-${k}"/></svg>`; };
/** 照 [外形, 顏色, 另一半] 畫一顆 */
const pillOf=(look,css='')=>{ const [,,w,h]=PILL[look[0]][0].split(' '); return `<svg class="pill" viewBox="${PILL[look[0]][0]}" width="${w}" height="${h}" aria-hidden="true" style="--pill:${look[1]};--pill2:${look[2]||look[1]};${css}"><use href="#art-p-${look[0]}"/></svg>`; };
/* 排裝的小圖：一排幾顆就畫幾顆（上下兩列），外形跟著藥走 */
for (const d of DRUGS.filter(d=>d.pk&&d.pk.type==='blister')){ const per=d.pk.per, k=lookOf(d)[0], key='strip'+per+k; if (ART[key]) continue;
  const [,,pw,ph]=PILL[k][0].split(' ').map(Number), z=Math.min(9/pw,13/ph), n=Math.ceil(per/2), w=n*10.5+7;
  ART[key]=[`0 0 ${w} 34`,`<rect x="1" y="1" width="${w-2}" height="32" rx="2.5" fill="url(#gFoil)" stroke="#6d7577" stroke-width=".7"/>${
    Array.from({length:per},(_,i)=>`<use href="#art-p-${k}" x="${8.75+(slotOf(i,per)>>1)*10.5-pw*z/2}" y="${(slotOf(i,per)&1?24.6:9.4)-ph*z/2}" width="${pw*z}" height="${ph*z}"/>`).join('')}`]; }
const grad=(id,L,y)=>`<linearGradient id="${id}" x2="${y?0:1}" y2="${y||0}">${L.map(([o,c,a])=>`<stop offset="${o}" stop-color="${c}"${a?` stop-opacity="${a}"`:''}/>`).join('')}</linearGradient>`;
document.body.insertAdjacentHTML('beforeend',`<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${
  grad('gGlass',[[0,'#e4f1f3'],[.25,'#b5d0d6'],[.75,'#9dbcc3'],[1,'#7c9ca4']])}${grad('gMetal',[[0,'#eef0f0'],[.45,'#a9b1b3'],[1,'#767f81']],1)}${
  grad('gPlastic',[[0,'#eef6f7'],[.5,'#c9dde1'],[1,'#a3bfc6']])}${grad('gBrown',[[0,'#a5652f'],[.35,'#7a451d'],[1,'#4f2b10']])}${grad('gFoil',[[0,'#e6eaea'],[.5,'#bcc4c5'],[1,'#d9dddd']],1)}</defs>${
  Object.entries(ART).map(([k,[box,art]])=>`<symbol id="art-${k}" viewBox="${box}">${art}</symbol>`).join('')}</svg>`);
const pic=(k,cls='')=>`<svg class="pic ${cls}" viewBox="${ART[k][0]}" aria-hidden="true"><use href="#art-${k}"/></svg>`;
/* 小差異：標籤、瓶身、瓶蓋、藥片的樣子由名字決定，同一個品項每次都一樣。示意用，不代表哪一家廠牌 */
const nameHash=s=>[...String(s)].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261);
const LIQ={acetp:'#b8322f', ibup:'#4b2350'};            // 兒童藥水的顏色（作者指定：Acetaminophen 多半紅色，Ibuprofen 多半深紫色）
const CAPS=['#3f6f8f','#b5533c','#4d7d58','#7a5c93','#c79a3a','#39484f','#8f9aa0'];
const capOf=s=>CAPS[(nameHash(s)>>>4)%CAPS.length], jarOf=s=>s==='ntg'?'jarB':'jar'+(1+(nameHash(s)>>>9)%LABELS.length);
/** 這個名字的標籤用哪一種版型 */
const labelOf=s=>{ const n=(nameHash(s)>>>13)%5; return n?`;--v${n}:inline`:''; };
const TINT=['#efe8d6','#e6cfa8','#d9b3a6','#c9d2b4','#b9ccd6','#d8c4dc'];
const tintOf=d=>TINT[[...d.id].reduce((a,c)=>a+c.charCodeAt(0),0)%TINT.length]+';--cap:'+capOf(d.id)+labelOf(d.id)+(LIQ[d.id]?';--liq:'+LIQ[d.id]:'')+(d.f==='口服'?';'+pillVars(d):'');
/** 這個品項長什麼樣子：安瓿、大支安瓿、粉末小瓶、液體小瓶、霧化液、輸液袋、藥包、藥水瓶、藥膏罐、排裝、罐裝 */
function packOf(d){
  if (d.f==='輸液') return 'bag'; if (d.f==='霧化') return 'neb'; if (d.f==='外用') return 'tub';
  if (d.f==='藥水') return d.u==='包'?'sachet':LIQ[d.id]?'syrcup':'syrup';
  if (d.f==='口服') return d.pk&&d.pk.type==='blister'?'strip'+d.pk.per+lookOf(d)[0]:jarOf(d.id);
  if (/\/Vial/i.test(d.n)) return 'powder';
  if (d.u==='罐' || d.id==='ins') return 'vial';
  return d.vial&&d.vial.u==='mL'&&d.vial.a>=10?'big':AMBER.includes(d.id)?'ampB':'amp';
}

/* ---------- 搜刮箱裡的包裝 ---------- */
/* 一排 7 顆的四種排法：[幾個半格, 每一顆從第幾個半格開始（前 4 顆或 3 顆在上排）]
   a 上排少第三顆、下排 4 顆；b 上排兩兩分開、下排 3 顆拉開；c 上排 4 顆、下排 3 顆置中；d 上排 4 顆、下排少第三顆 */
const LAY7={a:[8,[1,3,7],[1,3,5,7]], b:[10,[1,3,7,9],[1,5,9]], c:[8,[1,3,5,7],[2,4,6]], d:[8,[1,3,5,7],[1,3,7]]};
/** 一排鋁箔的小圖：per 個孔，left 之後的是被壓掉的空孔。look：{lay 7 顆的排法, foil 鋁箔顏色} */
function blisterSvg(per,left,look){
  if (!per) return '';
  const {lay,foil,rows:want,dense,roomy,airy,pill:pl,tail}=look||{}, l7=per===7&&(LAY7[lay]||LAY7.c), hole=i=>i<left?'':'x';
  const open=(cls,css)=>`<span class="blister${cls}${pl?` s-${pl[0]}`:''}" style="${css}${foil?`;background:${foil}`:''}${pl?`;--pc:${pl[1]};--pc2:${pl[2]||pl[1]}`:''}" aria-label="${per} 錠一排${left<per?`，剩 ${left} 錠`:''}">`;
  if (l7) return open(' b7',`--n:${l7[0]}`)+[...l7[1].map(c=>[1,c]),...l7[2].map(c=>[2,c])].map(([r,c],i)=>`<i class="${hole(i)}" style="grid-area:${r}/${c}/auto/span 2"></i>`).join('')+'</span>';
  const rows = want ? want : per%7===0&&per>14 ? per/7 : per<=8 ? 1 : 2, cols=Math.ceil(per/rows);      // 避孕藥一片 21／28 顆：一列一個星期
  return open(dense?' dense':roomy?' roomy':airy?' airy':'',`grid-template-columns:repeat(${cols},1fr)`)+Array.from({length:per},(_,i)=>(per%2&&rows===2&&i===per-1?'<i class="nil"></i>':'')+`<i class="${hole(i)}"${tail&&i>=per-tail[0]?` style="--pc:${tail[1]};--pc2:${tail[1]}"`:''}></i>`).join('')+'</span>';      // 單數的排：下排倒數第二格本來就沒有藥
}
const CARTON=['#33291c','#2a3036','#2c3226','#352629','#2f2a38'];      // 外盒的底色
/** 搜刮來的藥片長什麼樣子：[外形, 顏色, 膠囊另一半的顏色]。本站有的照本站的樣子，其他依劑型與名字給一個固定的樣子 */
const PILL_TONE=['#f5f2ea','#f1e3c0','#f0cfc4','#d8e4c8','#cfe0ea','#e2d3e6','#efc9a0','#e9e4d8'];
function pillLook(name, target){
  if (/^Aspirin 100mg 腸溶膠囊/.test(name)) return ['cap','#ea8a3a','#f3ead6'];
  if (/^Glimepiride/.test(name)) return lookOf({id:'glim'});
  if (target && lookOf({id:target})[0]!=='round') return lookOf({id:target});
  const h=nameHash(name), g=nameHash(name.split(' ')[0]), c=PILL_TONE[(h>>>5)%8];      // 同一個成分外形一樣，含量不同只差顏色
  if (/^Rosuvastatin/.test(name)) return ['round',c];
  const kin=/膠囊|兒童/.test(name)?null:DRUGS.find(d=>d.f==='口服'&&d.n.split(' ')[0]===name.split(' ')[0]); if (kin) return [lookOf(kin)[0],c];      // 本站也有的成分，跟本站的同一個外形
  if (/軟膠囊/.test(name)) return ['soft','#e2a94e']; if (/膠囊/.test(name)) return ['cap',c,CAPS[(h>>>11)%6]];
  return [/膜衣|持續/.test(name)?['oval','caplet','coat'][(g>>>14)%3]:['round','round','tiny','hex'][(g>>>14)%4], c];
}
/** 箱子裡實際的樣子：每一盒、每一散排、吃過的那一排都畫出來，可以照著數 */
const WIDE=new Set(['carp','hcg','thermo','tube','eyetube','pen','syr','supp','autoinj']);      // 橫著畫的
function scavArt(r){
  const k=r.name||'', p=r.pack&&{...r.pack, pill:r.pack.pill||pillLook(k,r.ok==='in'?r.target:null)}, tint=`--tint:${TINT[nameHash(k)%TINT.length]};--cap:${(p&&p.cap)||capOf(k)}${labelOf(k)}${p&&p.liq?`;--liq:${p.liq}`:''}`, many=(n,html)=>Array.from({length:n||0},()=>html).join('');
  if (!p){ const all=r.per?many(r.total/r.per, blisterSvg(r.per,r.per)):'';            // 不收的那幾項沒有包裝明細：照總數畫
    return all && /^盒裝/.test(r.tell||'') ? `<span class="carton" style="--ct:${CARTON[nameHash(k)%CARTON.length]}"><b>1 盒</b>${all}</span>` : all; }
  if (p.pens) return many(p.pens, `<span class="obj wide" style="${tint}">${pic('pen')}</span>`);
  if (p.units) return many(p.units, `<span class="obj${WIDE.has(p.art||(p.u==='條'?'tube':''))?' wide':''}" style="${tint}">${pic(p.art||(p.u==='條'?'tube':p.u==='小瓶'?'drop':'')||(/鼻|口腔噴/.test(k)?'nasal':'dpi'))}</span>`);
  if (p.syrup) return many(p.units, `<span class="obj" style="${tint};--liq:${p.syrup}">${pic('syrcup')}</span>`);
  if (p.bottles) return many(p.bottles, `<span class="obj" style="${tint}">${pic(p.art||jarOf(k), p.art||(p.per>=1000?'jarL':''))}<span style="--pill:${p.pill[1]};--pill2:${p.pill[2]||p.pill[1]}">${pic('p-'+p.pill[0],'in1')}<b>${p.per}</b></span></span>`);
  if (p.needles) return many(p.boxes, `<span class="carton" style="--ct:${CARTON[nameHash(k)%CARTON.length]}"><span class="obj" style="${tint}">${pic('needle')}</span><b>${p.needles} 支</b></span>`);
  if (p.sachet) return many(p.boxes, `<span class="carton" style="--ct:${CARTON[nameHash(k)%CARTON.length]}"><span class="obj" style="${tint}">${pic('sachet')}</span><b>${p.per} 包</b></span>`);
  return many(p.boxes, `<span class="carton" style="--ct:${CARTON[nameHash(k)%CARTON.length]}"><b>1 盒</b>${many(p.perBox, blisterSvg(p.per,p.per,p))}</span>`)
    + many(p.loose, blisterSvg(p.per,p.per,p)) + (p.part?blisterSvg(p.per,p.part,p):'');
}
/* ---------- 非標準品項長什麼樣子 ----------
   搜刮來的照箱子裡的樣子畫；別人留下來的那幾項，指定用哪一個容器 */
const LEFT_ART={pen:'autoinj', mil:'autoinj', ownpen:'pen', vet:'sachet', powder:'sachet', d5w:'bag', ivabx:'vial', patch:'patch', kcl:'amp'};
const oddSource = id => { const o=OFFLIST[id]; if (!o||!o.scav) return null;
  for (const x of SCAV_CHRONIC) for (const mg of x.mg) if (chronicId(x,mg)===id) return {x,mg};
  const pen=SCAV_PENS.find(p=>p.id===id), sep=SCAV_SEP.find(p=>p.name===o.scav); return pen?{pen}:sep?{sep}:null; };
const oneObj = (art,name) => `<span class="obj${WIDE.has(art)?' wide':''}" style="--tint:${TINT[nameHash(name)%TINT.length]};--cap:${capOf(name)}${labelOf(name)}">${pic(art)}</span>`;
function oddArt(id){
  const o=OFFLIST[id], s=oddSource(id), name=o?o.n:'';
  if (!s) return LEFT_ART[id]?oneObj(LEFT_ART[id],name):'';
  if (s.pen) return scavArt({name, pack:s.pen.box?{needles:s.pen.box, boxes:1, cap:s.pen.cap}:{pens:1}});
  if (s.sep) return blisterSvg(s.sep.per[0], s.sep.per[0], {pill:s.sep.pill||pillLook(name)});
  const {x,mg}=s, look=per=>({pill:pillLook(name), ...chronicLook(x,mg,per)});
  if (x.each) return scavArt({name, pack:{units:1, u:x.each, ...chronicLook(x,mg)}});
  return (x.bottle?[]:x.per.map(p=>blisterSvg(p,p,look(p)))).concat(x.bottle||x.jar?[scavArt({name, pack:{per:x.jar||x.per[0], bottles:1, ...chronicLook(x,mg)}})]:[]).join(' ');
}
/** 藥架上的小圖：錠劑畫一顆，其他的畫容器 */
function oddIcon(id){
  const o=OFFLIST[id], s=oddSource(id), name=o?o.n:id, x=s&&s.x;
  if (s && (s.sep || x&&!x.each)) return pillOf((s.sep||x).pill||pillLook(name));
  const art=x?x.art||(x.each==='條'?'tube':x.each==='小瓶'?'drop':x.each==='包'?'sachet':/鼻|口腔噴/.test(name)?'nasal':'dpi'):s?s.pen.box?'needle':'pen':LEFT_ART[id]||'sachet';
  return `<span style="--tint:${TINT[nameHash(name)%TINT.length]};--cap:${x&&x.cap||s&&s.pen&&s.pen.cap||capOf(name)}${labelOf(name)}${x&&x.liq?`;--liq:${x.liq}`:''}">${pic(art)}</span>`;
}
