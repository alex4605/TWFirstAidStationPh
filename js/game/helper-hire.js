"use strict";
/* 還開著 STILL OPEN — 幫手的查核、授權、作業簡介與覆核，以及查核不實的後果 */

/* 有人把東西帶走了 */
function doTheft(rec){
  if (!rec.active) return;           // 他已經先離開了
  const targets = DRUGS.filter(d=>d.st==='ctrl' && d.have>0);
  if (!targets.length) return;
  const d = pick(targets), n = Math.min(d.have, rint(2,5));
  d.have -= n; d.counted=false;      // 實際少了，帳面沒動——所以簿冊一定對不起來
  helperGone(rec);
  log(`※ ${rec.h.name} 不見了。`,'l-bad');
  say('吳志工', `藥師，剛剛那個人拿了東西就往樓梯間走了，我叫了也沒回頭。`, 6200);
  mark('P10', false, `授權未經查核／查核不實者進入藥局作業，導致 ${drugShort(d)} 短少 ${n} ${d.u}`);
  mark('P3', false, `管制藥品 ${drugShort(d)} 短少 ${n} ${d.u}`);
  dirty.stock=dirty.helpers=true;
}

/* 幫手：查核 → 授權 → 作業簡介 */
function activeWith(scope){ return S.helpers.find(x=>x.active && !(x.away>0) && x.scope.includes(scope)); }
/** 有人分擔這件事的時候，時間打幾折。沒做過作業簡介的人幫得比較有限 */
function shareOf(scope){ const h=activeWith(scope); return !h ? 1 : h.briefed ? .6 : .8; }
/** 幫你核對的人：配錯、寫錯、或處方本身有問題，他可能在交付前叫住你。只叫一次，也不說是哪裡——答案要你自己看出來。
    沒有核對能力的人看不出問題；沒做過作業簡介的人比較不敢開口 */
function secondLook(j, annotate){
  const h=activeWith('check'); if (!h || j.looked) return false;
  j.looked=true;
  const why = j.labelBad ? 'label' : j.counted && !j.counted.right ? 'qty' : j.flag && !annotate && !j.insisted ? 'rx' : null;
  if (!why || !h.h.ok.includes('check') || keyedRand('chk'+j.n) > (h.briefed?.85:.5)) return false;
  j.second=h.h.name; j.counting=false;
  if (why==='label'){ j.labelDone=j.labelBad=false; }
  if (why==='qty') j.counted=j.cnt=null;
  say(h.h.name, `等一下，#${num(j)} 這張你再看一次。我覺得哪裡不太對。`, 5200);
  log(`${h.h.name} 在交付前叫住你：#${num(j)} 再核對一次。`,'l-warn');
  mark('P10', true, `${h.h.name} 在交付前做了第二次核對，叫住了 #${num(j)}`);
  dirty.q=dirty.detail=true; return true;
}
function helperVerify(j, mode){
  startWork(`查核 ${j.h.name} 的資格`, mode==='doc'?T.verify:T.verifyFast, ()=>{
    j.verified = mode;
    if (mode==='doc'){
      mark('P10', true, `${j.h.name}：查驗證件與經歷後再決定授權`);
      log(`查核 ${j.h.name}：${VERDICT_TXT[j.h.verify]}`, j.h.verify==='good'?'l-ok':'l-warn');
    } else {
      log(`沒有查核 ${j.h.name}，只聽了自述。`,'l-warn');      // 真的授權了才算（helperAuthorize）
    }
    j.stage='scope'; dirty.detail=true;
  }, j);
}
function helperAuthorize(j){
  const h=j.h;
  const risky = j.scope.filter(s=>h.risky.includes(s));
  startWork(`與 ${h.name} 確認任務範圍`, T.scope, ()=>{
    const rec = {h, scope:j.scope.slice(), active:true, briefed:false, err:0,
      joinedAt:S.t, leaveAt: h.stayMin>=999 ? 1e9 : S.t + h.stayMin,
      spot:null, away:0, chats:0};
    S.helpers.push(rec); j.rec=rec;
    if (j.verified!=='doc') mark('P10', false, `${h.name}：未查驗即接受其自述資格`);
    if (risky.length){
      S.overAuth += risky.length;
      mark('P10', false, `${h.name}（${h.skill}）被授權 ${risky.map(s=>SCOPES[s].n).join('、')}——超出其資格或能力範圍`);
      log(`※ 授權 ${h.name} 執行 ${risky.map(s=>SCOPES[s].n).join('、')}。這超出${h.ta}的範圍。`,'l-bad');
      if (h.verify==='bad' && (risky.includes('dispense')||risky.includes('check')))
        log('※ 你把調劑交給了一個沒有藥事人員資格的人。','l-bad');
    } else {
      mark('P10', true, `${h.name}：授權範圍與其資格相符（${j.scope.map(s=>SCOPES[s].n).join('、')||'不授權任何項目'}）`);
      log(`${h.name} 加入站內幫手：${j.scope.map(s=>SCOPES[s].n).join('、')||'婉拒授權'}`,'l-ok');
    }
    if (h.thief && j.scope.some(sc=>sc!=='runner')){
      S.pending.push({at:S.t+rnd(55,95), steal:rec});
      log(`※ 你把藥局的作業權限給了 ${h.name}。`,'l-warn');
    }
    j.stage='brief'; dirty.detail=dirty.helpers=true;
  }, j);
}
function helperBrief(j, doIt){
  if (!doIt){
    j.stage='done'; j.status='done'; j.doneAt=S.t;
    if (j.h.needBrief) mark('P10', false, `${j.h.name} 未接受作業簡介即上工（尚未熟悉本站品項與流程）`);
    else mark('P10', false, `${j.h.name} 未接受作業簡介`);
    log(`${j.h.name} 直接上工，未做作業簡介。`,'l-warn');
    dirty.q=dirty.detail=dirty.helpers=true; return;
  }
  startWork(`對 ${j.h.name} 做作業簡介與共識討論`, T.brief, ()=>{
    if (j.rec) j.rec.briefed = true;
    S.briefed++;
    j.stage='done'; j.status='done'; j.doneAt=S.t; j.briefed=true;
    mark('P10', true, `${j.h.name} 完成作業簡介：動線、品項位置、標示規則、遇到不確定就停下來問`);
    log(`${j.h.name} 完成作業簡介。`,'l-ok');
    dirty.q=dirty.detail=dirty.helpers=true;
  }, j);
}
function helperDecline(j){
  j.stage='done'; j.status='done'; j.doneAt=S.t; j.declined=true;
  mark('P10', j.h.verify==='bad', j.h.verify==='bad'
    ? `婉拒 ${j.h.name}（無醫事資格）進入藥局作業`
    : `婉拒 ${j.h.name}（${j.h.skill}）的協助——人力本來就不足`);
  log(`婉拒 ${j.h.name} 的協助。`, j.h.verify==='bad'?'l-ok':'l-warn');
  dirty.q=dirty.detail=true;
}
