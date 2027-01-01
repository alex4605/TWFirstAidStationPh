"use strict";
/* 還開著 STILL OPEN — 藥學資格與第二專業（可以複選）
   遇到自己專長的題目，回答花的時間減半；代價是大家知道你會，每一項多一個人專程來問。
   題目、選項、正解、解說都是原本題庫裡的，這裡只決定「哪一題算誰的專長」。
   re：用題目裡的字認。t：另外少幾分鐘的動作。 */
const SKILL = {
  home: {n:'居家藥事照護', d:'你去過很多人的家，看過餐桌上那一大袋藥。', t:{idnDom:-1}, re:/幾種藥|藥袋|一包一包|忘記吃|自己停|重複吃/},
  dm:   {n:'糖尿病衛教師', d:'打針、測血糖、低血糖怎麼辦，你一天要講好幾遍。', re:/糖尿病|胰島素|血糖|Insulin|Metformin/},
  dmnet:{n:'糖尿病共照認證', d:'你跟醫師、護理師、營養師一起照顧過同一群病人，知道該找誰、怎麼講。', t:{ask:-1}, re:/糖尿病|血糖|腎功能|傷口.*糖|糖.*傷口/},
  air:  {n:'氣喘衛教師', d:'吸入器你一定會請對方當場吸一次給你看。', re:/氣喘|吸入|霧化|COPD|支氣管/},
  ecp:  {n:'緊急避孕雙軌制認證', d:'課上完了，制度還沒等到上路。怎麼問、怎麼保護對方的隱私，你練習過。', re:/避孕|月經|驗孕/},
  nhi:  {n:'健保藥事照護提升計畫', d:'你習慣把用藥問題寫成一張紙，拿去跟醫師談。', t:{ask:-1}, re:/血壓|抗凝血|降血脂|慢性|長期/},
  ltc:  {n:'長照人員 Lv.3', d:'吞不下、站不穩、不肯吃，你跟照顧的人一起想過很多辦法。', t:{ass:-1}, re:/阿嬤|阿公|長輩|奶奶|爺爺|失智|吞|跌倒|臥床|鼻胃管/},
  smoke:{n:'戒菸衛教人員', d:'想抽的那幾分鐘怎麼撐過去，你陪很多人練習過。', re:/戒菸|戒掉|沒菸|買不到菸|Nicotine/},
  pgy:  {n:'藥學 PGY 結訓', d:'兩年裡每個單位都輪過，什麼都碰過一點，查資料特別快。', t:{look:-1}, re:/抗生素|過敏/},
  tutor:{n:'社區藥局實習指導藥師', d:'身邊總跟著一個實習生。你習慣把每一步說出來。', t:{brief:-3}, re:/磨粉|剝半|掰|空腹|飯後|保存|放在?冰箱|藥水/},
  mentor:{n:'醫院藥局實習指導藥師', d:'帶過很多屆實習生，很會問「為什麼」。', t:{brief:-3,look:-1}, re:/交互作用|稀釋|滴速|肝|Warfarin|一起吃|一起用/},
  icu:  {n:'重症專科藥師', d:'升壓劑、鎮靜、每一條管路在滴什麼，你習慣一床一床算過去。', t:{ass:-1}, re:/Norepinephrine|Succinylcholine|Lipid emulsion|插管|鎮靜|升壓|血壓拉不起來|高血鉀/},
};
const skillsOf = w => (w && Array.isArray(w.skills) ? w.skills : []).filter((k,i,L)=>k in SKILL && L.indexOf(k)===i);
/** 這一題是不是你的專長：回傳那一項，不是就沒有 */
function skillFor(j){
  const L=skillsOf(me()); if (!L.length || !['con','edu','wq','odd'].includes(j.kind)) return null;
  const text=[j.q,j.ctx,j.topic,j.ask,j.n,j.src&&j.src.drug&&j.src.drug.n].filter(Boolean).join(' ');
  const k=L.find(k=>SKILL[k].re.test(text)); return k ? SKILL[k] : null;
}
const skilled = (j,mins) => skillFor(j) ? Math.max(1,Math.ceil(mins/2)) : mins;
const skillNote = j => { const s=skillFor(j); return s ? `這是${s.n}的老本行，時間減半。` : ''; };
/** 開站：每一項專業多一個人專程來問。題庫裡沒有對得上的諮詢，就是有人拿著東西來 */
function startSkills(){
  skillsOf(me()).forEach(k=>{
    const re=SKILL[k].re, pool=[['con',EXTRA_CONSULTS],['edu',EXTRA_EDU]].flatMap(([kind,L])=>RAW_JOBS.filter(j=>j.kind===kind).concat(L))
      .filter(j=>re.test([j.q,j.ctx,j.topic,j.ask].join(' ')) && !JSON.stringify(j).includes('第四天') && !JOBS.some(b=>b.kind===j.kind && (j.q?b.q===j.q:b.topic===j.topic)));
    const j=dealKeyed(pool,1,'skill'+k)[0], t=freeTime('skill'+k,60,600);
    if (j) JOBS.push({...j,t,forYou:true});
    else { const id=dealKeyed(Object.keys(OFFLIST).filter(id=>OFF_CASES[id] && !oddOf(id) && re.test(OFFLIST[id].n+OFF_CASES[id].q+OFF_CASES[id].ctx)),1,'skill'+k)[0];
      if (id) addOdd(id, OFFLIST[id].q, '來問的人自己帶來的'); }      // startOdd 接著就會排人來問
  });
}
