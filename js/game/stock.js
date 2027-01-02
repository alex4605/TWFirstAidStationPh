"use strict";
/* 還開著 STILL OPEN — 庫存的唯一入口。
   d.have 是架上真的有幾個，d.book 是帳面，d.counted 是「這一樣核對過」。
   三個數字要一起動，所以別的檔案不直接寫它們，只用下面這幾個（tools/check.mjs 會擋）。
   核對過的，帳面一定等於架上；做不到就不能算核對過。 */
/** 進來 n 個。written：帳上寫幾個，跟實際不一樣就要重新核對 */
function stockIn(d, n, written=n){ d.have+=n; d.book+=written; if (written!==n) d.counted=false; }
/** 拿走 n 個，帳上同時扣。回傳真的拿到幾個 */
function stockOut(d, n){ const k=Math.min(d.have,n); d.have-=k; d.book=d.counted?d.have:Math.max(0,d.book-n); return k; }
/** 少了 n 個，沒有人登記：帳面不動，不再算核對過。回傳少了幾個 */
function stockLeak(d, n){ const k=Math.min(d.have,n); d.have-=k; if (k>0) d.counted=false; return k; }
/** 看過架子了：帳面照架上改 */
function stockFix(d){ d.book=d.have; d.counted=true; }
/** 直接指定（開站、讀存檔、有人報了數字）。數字不一樣就不能算核對過 */
function stockSet(d, have, book, counted){ d.have=have; d.book=book; d.counted=!!counted&&have===book; }
/** 從架上拿走 n 個給人用，帳面同時記下。to：記在誰今天用掉的量裡，沒寫就是你；帶去別的地方的（調撥、急救箱）給一個空的，不算用在病人身上 */
function takeStock(d, n, to){ to=to||(S.used=S.used||{}); const k=stockOut(d,n); if (k>0) to[d.id]=(to[d.id]||0)+k; }
