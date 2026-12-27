"use strict";
/* 還開著 STILL OPEN — 開局三題的畫面
   一頁三題，另外六題收起來、不選也可以。點一下就換，底下馬上寫出會有什麼差別。上次怎麼選，這次先幫你選好。 */
const WHO_KEY='stillopen.who';
function lastWho(){
  let w=null; try { w=JSON.parse(localStorage.getItem(WHO_KEY)||'null'); } catch(e){ /* 讀不到就用預設 */ }
  return usableWho(w) && w.from ? w : {from:'shop', also:'emt2', place:'town'};
}
function openOrigin(){
  const w=fullWho(S.who||lastWho());
  const Q=[['from','你原先是什麼身分'],['also','你還具備什麼身分'],['place','開戰第三天，你人大概會在哪裡'],
    ['years','拿到藥師執照多久了'],['sleep','這三天睡了多少'],['family','家人在哪裡'],['bag','身上帶了什麼'],
    ['site','對這個急救站熟不熟'],['body','你自己的身體狀況']];
  const card=([k,q])=>{ const L=WHO_OF[k]; return `<section class="whoq"><h2 id="wq-${k}">${q}</h2>
      <div class="whoset" role="group" aria-labelledby="wq-${k}">${Object.entries(L).map(([id,o])=>`<button data-who="${k}" data-v="${id}" aria-pressed="${w[k]===id}">${o.n}${o.lv?`<small>${o.lv}</small>`:''}</button>`).join('')}</div>
      <div class="whofx" id="wf-${k}" aria-live="polite">${about(L[w[k]])}</div></section>`; };
  const about=o=>`<p>${o.d}</p><ul>${effects(o).map(([good,t])=>`<li class="${good?'up':'down'}">${t}</li>`).join('')}</ul>`;
  openModal(`<h1>你是誰</h1>
    <p class="mlede">這三題會改變今天的班：做什麼比較快、誰會來找你、外面有多危險。處方怎麼看、藥怎麼給，對每個人都一樣。</p>
    ${Q.slice(0,3).map(card).join('')}
    <details class="ver whomore" ${Q.slice(3).some(([k])=>w[k]!==ME0[k])?'open':''}><summary>更多背景（可以不選）</summary>${Q.slice(3).map(card).join('')}</details>
    <div class="btnrow"><button class="pbtn" id="o-go">就是這樣</button><button class="gbtn" id="o-back" data-esc>回主選單</button></div>`,
  ()=>{
    $('sheet').querySelectorAll('[data-who]').forEach(b=>b.onclick=()=>{ const k=b.dataset.who; w[k]=b.dataset.v; sfx('ui');
      $('sheet').querySelectorAll(`[data-who="${k}"]`).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
      $('wf-'+k).innerHTML=about(WHO_OF[k][w[k]]); });
    $('o-go').onclick=()=>{ setWho(w); try { localStorage.setItem(WHO_KEY,JSON.stringify(w)); } catch(e){ /* 記不住就下次再選 */ } openBrief(); };
    $('o-back').onclick=openMenu;
  },'who');
}
