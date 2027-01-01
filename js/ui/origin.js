"use strict";
/* 還開著 STILL OPEN — 「你是誰」的畫面
   主要的幾題攤開，其他收起來、不選也可以。點一下就換，底下馬上寫出會有什麼差別。上次怎麼選，這次先幫你選好。 */
const WHO_KEY='stillopen.who';
function lastWho(){
  let w=null; try { w=JSON.parse(localStorage.getItem(WHO_KEY)||'null'); } catch(e){ /* 讀不到就用預設 */ }
  const was={shop:'second',hosp:'ward'}; if (w && was[w.from]) w.from=was[w.from];      // 以前的兩個選項拆細了：先幫忙選最接近的
  const moved={tutor:['second','tutor'],mentor:['ward','mentor']}[w&&w.from]; if (moved){ w.from=moved[0]; w.skills=[].concat(w.skills||[],moved[1]); }      // 實習指導藥師改成一項資格
  if (w && w.also==='talk') w.also=['en','ind'];                                                // 通譯志工拆成一種一種語言
  return usableWho(w) && w.from ? w : {from:'second', also:'emt2', place:'town'};
}
/** 最下面的總覽：所有選項疊起來之後，今天實際會是什麼樣子 */
function sumHtml(w){
  const {mins,other}=totalFx(w), li=x=>`<li class="${x.good?'up':'down'}">${x.n} ${x.was}→<b>${x.now}</b> 分<small>${x.by.join('、')}</small></li>`;
  const up=mins.filter(x=>x.good), down=mins.filter(x=>!x.good);
  return `<p class="sm">你選的每一項疊起來，就是今天實際的數字。變快 ${up.length} 項、變慢 ${down.length} 項；沒列出來的照標準。</p>
    <div class="cols"><div><h3>動作花的時間</h3>${mins.length?`<ul class="fxs">${up.concat(down).map(li).join('')}</ul>`:'<p class="sm">都照標準。</p>'}</div>
    <div><h3>其他</h3>${fxList(other)}</div></div>`;
}
function openOrigin(){
  const w=fullWho(S.who||lastWho());
  const Q=[['from','開戰前是什麼樣的藥師'],['duty','役別與性別（擇一）'],['since','第幾天進到這一站'],['place','要去哪一個急救站'],
    ['why','為什麼來這一站'],['mind','心裡掛著的事'],['years','拿到藥師執照多久了'],['sleep','這幾天睡了多少'],['family','家人在哪裡'],['bag','身上帶了什麼'],
    ['site','對這個急救站熟不熟'],['body','你自己的身體狀況']];
  const MULTI=[['past','更早之前還做過什麼（可以複選）'],['skills','藥學資格與第二專業（可以複選）'],['also','非藥學專長（可以複選）']], LIST={past:FROM, skills:SKILL, also:ALSO};
  const have={past:()=>pastOf(w), skills:()=>skillsOf(w), also:()=>alsoOf(w)};
  const groups=L=>{ const G={}; Object.keys(L).filter(id=>!L[id].old).forEach(id=>(G[L[id].g||'']=G[L[id].g||'']||[]).push(id)); return Object.entries(G); };
  const card=([k,q])=>{ const L=WHO_OF[k]; return `<section class="whoq"><h2 id="wq-${k}">${q}</h2>
      ${k==='place'?placeMap(w.place):groups(L).map(([g,ids])=>`<div class="whoset${g?' grp':''}" role="group" aria-label="${g||q}">${g?`<em>${g}</em>`:''}${ids.map(id=>`<button data-who="${k}" data-v="${id}" aria-pressed="${w[k]===id}">${L[id].s||L[id].n}${L[id].lv?`<small>${L[id].lv}</small>`:''}</button>`).join('')}</div>`).join('')}
      <div class="whofx" id="wf-${k}" aria-live="polite">${about(L[w[k]])}</div></section>`; };
  const sets=(L,btn)=>groups(L).map(([g,ids])=>`<div class="whoset${g?' grp':''}" role="group" aria-label="${g||'選項'}">${g?`<em>${g}</em>`:''}${ids.map(btn).join('')}</div>`).join('');
  const multi=([k,q])=>`<section class="whoq multi"><h2 id="wq-${k}">${q}</h2>${k==='past'?'<p class="sm">照順序點，先點離現在最近的。上一個職位的影響剩一半，再上一個又剩一半。</p>':''}
      ${sets(k==='past'?Object.fromEntries(Object.entries(FROM).filter(([id])=>id!=='none')):LIST[k], id=>`<button data-multi="${k}" data-v="${id}" aria-pressed="false">${LIST[k][id].s||LIST[k][id].n}</button>`)}
      <div class="whofx" id="wf-${k}" aria-live="polite"></div></section>`;
  const about=(o,role)=>`<p>${o.d}</p>${o.bg?`<p class="placebg">${o.bg}</p>`:''}<ul>${effects(o,role).map(([good,t])=>`<li class="${good?'up':'down'}">${t}</li>`).join('')}</ul>`;
  const sum={past:L=>L.length?about({...mergeParts(L.map(pastPart)), d:L.map((k,i)=>`${FROM[k].n}算 ${shareTxt(i)}`).join('，')+'。'},''):`<p>${w.from==='none'?'沒有執業過，這一題跳過。':'沒有選。'}</p>`,
    skills:L=>L.length?about({...mergeParts(L.map(k=>({t:SKILL[k].t||{},x:{}}))), d:L.map(k=>SKILL[k].d).join(''), skills:L},''):'<p>沒有選。</p>',
    also:L=>about({...mergeParts(L.map(k=>ALSO[k])), d:L.length?L.map(k=>ALSO[k].d).join(''):ALSO.no.d, sp:L.map(k=>ALSO[k].sp&&ALSO[k].n).filter(Boolean), favors:favorsOf(w).length}, certOf(w)||'none')};
  const draw=()=>{ if (w.duty!=='f' && w.body==='preg') w.body='ok';
    w.past=pastOf(w);
    $('sheet').querySelectorAll('[data-v="preg"]').forEach(b=>{ b.hidden=w.duty!=='f'; });      // 只有選了女性才看得到
    for (const k in WHO_OF) if (k!=='also'){ $('sheet').querySelectorAll(`[data-who="${k}"]`).forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v===w[k]))); $('wf-'+k).innerHTML=about(WHO_OF[k][w[k]]); }
    for (const k in have){ const L=have[k](); $('sheet').querySelectorAll(`[data-multi="${k}"]`).forEach(b=>{ const i=L.indexOf(b.dataset.v), o=LIST[k][b.dataset.v]; b.setAttribute('aria-pressed',String(i>=0));
        if (k==='past'){ b.disabled=w.from==='none'||b.dataset.v===w.from; b.innerHTML=(o.s||o.n)+(i>=0?`<small>${shareTxt(i)}</small>`:b.dataset.v===w.from?'<small>現職</small>':''); } });
      $('wf-'+k).innerHTML=sum[k](L); }
    $('wf-place').innerHTML+=`<h3>附近有</h3>${nearHtml(w.place)}`;
    $('o-story').innerHTML=storyHtml(w); $('o-sum').innerHTML=sumHtml(w); };
  openModal(`<h1>你是誰</h1>
    <p class="mlede">選了什麼，今天的班就不一樣：做什麼比較快、誰會來找你、架上還剩什麼、外面有多危險。藥該怎麼給，對每個人都一樣。</p>
    ${card(Q[0])}${MULTI.map(multi).join('')}${Q.slice(1,4).map(card).join('')}
    <details class="ver whomore" ${Q.slice(4).some(([k])=>w[k]!==ME0[k])?'open':''}><summary>更多背景（可以不選，選了故事會不一樣）</summary>${Q.slice(4).map(card).join('')}</details>
    <section class="whoq story"><h2>到這個站之前</h2><div id="o-story" aria-live="polite">${storyHtml(w)}</div></section>
    <section class="sum" aria-labelledby="o-sumh"><h2 id="o-sumh">全部加起來</h2><div id="o-sum" aria-live="polite">${sumHtml(w)}</div></section>
    <div class="btnrow"><button class="pbtn" id="o-go">就是這樣</button><button class="gbtn" id="o-rand">幫我抽一個人</button><button class="gbtn" id="o-back" data-esc>回主選單</button></div>`,
  ()=>{
    $('sheet').querySelectorAll('[data-who]').forEach(b=>b.onclick=()=>{ const k=b.dataset.who; w[k]=b.dataset.v; sfx('ui');
      draw(); });
    $('sheet').querySelectorAll('[data-multi]').forEach(b=>b.onclick=()=>{ const k=b.dataset.multi, v=b.dataset.v, L=have[k](); let N=L.includes(v)?L.filter(x=>x!==v):L.concat(v);
      if (k==='also'){ if (v==='emt1') N=N.filter(x=>x!=='emt2'); N=packAlso(alsoOf({also:N.includes('emt2')?N.filter(x=>x!=='emt1'):N})); }      // 兩張 EMT 只算一張
      w[k]=N; sfx('ui'); draw(); });
    draw();
    $('o-rand').onclick=()=>{ Object.assign(w,randomWho(w)); sfx('ui'); const m=$('sheet').querySelector('.whomore'); if (m) m.open=true; draw(); const t=$('o-story'); if (t.scrollIntoView) t.scrollIntoView({block:'center'}); };
    $('o-go').onclick=()=>{ setWho(w); try { localStorage.setItem(WHO_KEY,JSON.stringify(w)); } catch(e){ /* 記不住就下次再選 */ } openBrief(); };
    $('o-back').onclick=openMenu;
  },'who');
}
