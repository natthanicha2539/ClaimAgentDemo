/* แจ้งเคลม > ยืนยันแจ้งโอนเงิน: แสดงผลตรวจบัญชีล่าสุดและตรวจซ้ำ */
(function () {
  "use strict";

  function escapeHtml(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function currentAccount() {
    const row = window.claimState?.row || window.claimState?.paPrimaryRow || {};
    const isPH = String(row.product || "").toUpperCase() === "PH";
    return {
      bank: row.bankName || "กรุงไทย",
      accountNumber: row.bankAccount || (isPH ? "5281137123" : "1821000000"),
      accountName: row.bankOwner || row.name || "นางสาวรัชนก สุวรรณโชค"
    };
  }

  function resultMarkup(result) {
    const labels = {
      match: "ชื่อบัญชีตรงกับข้อมูลที่ธนาคารส่งกลับ",
      mismatch: "ชื่อบัญชีไม่ตรงกับข้อมูลที่ธนาคารส่งกลับ",
      error: result.connectionError ? "เชื่อมต่อการตรวจสอบไม่สำเร็จ" : "การตรวจสอบไม่สำเร็จ",
      "not-found": "ไม่พบบัญชี",
      "not-ready": "ธนาคารไม่พร้อมใช้งาน"
    };
    const guidance = {
      mismatch: "กรุณาตรวจชื่อบัญชีก่อนยืนยันแจ้งโอนเงิน",
      error: "สามารถตรวจสอบอีกครั้ง หรือยืนยันแจ้งโอนเงินได้",
      "not-found": "ตรวจสอบธนาคารและเลขที่บัญชีก่อนยืนยันแจ้งโอนเงิน",
      "not-ready": "สามารถตรวจสอบอีกครั้ง หรือยืนยันแจ้งโอนเงินได้"
    };
    const kind = labels[result.kind] ? result.kind : "error";
    const bankName = kind === "match" || kind === "mismatch"
      ? `<span class="stp-verification-bank-name">ชื่อที่ธนาคารส่งกลับ: ${escapeHtml(result.bankName || "-")}</span>` : "";
    return `<div class="stp-verification-result is-${kind}" role="status"><strong>${labels[kind]}</strong>${bankName}${guidance[kind] ? `<span>${guidance[kind]}</span>` : ""}</div>`;
  }

  function updateSubmit(result) {
    const panel = document.querySelector("#claimModalBox .stp-verification");
    const submit = document.querySelector("#claimModalBox .stp-ph-submit, #claimModalBox .stp-pay-btn.show");
    if (!panel || !submit) return;
    submit.disabled = result?.kind === "not-found" || result?.kind === "pending";
    submit.title = result?.kind === "not-found" ? "ไม่พบบัญชี กรุณาตรวจสอบบัญชีอีกครั้ง" : "";
  }

  function addVerification() {
    const box = document.getElementById("claimModalBox");
    const accountCard = box?.querySelector(".stp-ph-bank-card, .stp-bank");
    const api = window.CLAIM_AGENT_BANK_VERIFICATION;
    if (!accountCard || !api) return;
    const account = currentAccount();
    const key = api.accountKey(account.bank, account.accountNumber, account.accountName);
    const saved = window.claimState?.bankVerification;
    const previous = saved?.key === key ? saved : null;
    const panel = document.createElement("div");
    panel.className = "stp-verification";
    panel.innerHTML = `<div class="stp-verification-head"><strong>ผลการตรวจสอบบัญชี</strong><button type="button" class="stp-verification-check"><span class="material-icons-round" aria-hidden="true">fact_check</span>ตรวจสอบบัญชี</button></div><div class="stp-verification-content">${previous ? resultMarkup(previous) : '<div class="stp-verification-result is-idle" role="status"><strong>ยังไม่ได้ตรวจสอบ</strong><span>กด ตรวจสอบบัญชี เพื่อดูผลล่าสุด</span></div>'}</div>`;
    accountCard.after(panel);
    updateSubmit(previous);
    const button = panel.querySelector(".stp-verification-check");
    button.addEventListener("click", async function () {
      button.disabled = true;
      button.innerHTML = '<span class="material-icons-round stp-spin" aria-hidden="true">sync</span>กำลังตรวจสอบ...';
      panel.querySelector(".stp-verification-content").innerHTML = '<div class="stp-verification-result is-pending" role="status"><strong>กำลังตรวจสอบข้อมูลบัญชี</strong></div>';
      updateSubmit({ kind: "pending" });
      try {
        const result = await api.checkAccount(account.bank, account.accountNumber, account.accountName);
        if (!panel.isConnected) return;
        if (window.claimState) window.claimState.bankVerification = { key, kind: result.kind, bankName: result.bankName || "", connectionError: !!result.connectionError };
        panel.querySelector(".stp-verification-content").innerHTML = resultMarkup(result);
        updateSubmit(result);
      } finally {
        if (panel.isConnected) {
          button.disabled = false;
          button.innerHTML = '<span class="material-icons-round" aria-hidden="true">refresh</span>ตรวจสอบอีกครั้ง';
        }
      }
    });
  }

  const originalShowConfirm = window.showConfirmTransferModal;
  if (typeof originalShowConfirm === "function") {
    window.showConfirmTransferModal = function () {
      const result = originalShowConfirm.apply(this, arguments);
      addVerification();
      return result;
    };
  }

  const originalConfirm = window.confirmClaimTransfer;
  if (typeof originalConfirm === "function") {
    window.confirmClaimTransfer = function () {
      const panel = document.querySelector("#claimModalBox .stp-verification");
      const account = currentAccount();
      const saved = window.claimState?.bankVerification;
      const api = window.CLAIM_AGENT_BANK_VERIFICATION;
      if (panel && saved?.key === api?.accountKey(account.bank, account.accountNumber, account.accountName) && saved.kind === "not-found") return;
      return originalConfirm.apply(this, arguments);
    };
  }
})();
