/* แจ้งเคลม > สรุปรายการเคลม > ผู้รับผลประโยชน์: ตรวจบัญชีรายบัตร (Demo) */
(function () {
  "use strict";

  function findField(card, labelText) {
    const label = Array.from(card.querySelectorAll("label")).find(item => item.textContent.trim().startsWith(labelText));
    return label?.querySelector("input, select") || null;
  }

  function account(card) {
    const bank = findField(card, "ธนาคาร");
    const number = findField(card, "เลขที่บัญชี");
    const name = findField(card, "ชื่อบัญชี");
    return { bank, number, name };
  }

  function resultHtml(result) {
    const labels = {
      idle: "ยังไม่ได้ตรวจสอบ",
      changed: "ข้อมูลบัญชีเปลี่ยนแล้ว",
      pending: "กำลังตรวจสอบบัญชี",
      match: "ชื่อบัญชีตรงกับข้อมูลที่ธนาคารส่งกลับ",
      mismatch: "ชื่อบัญชีไม่ตรงกับข้อมูลที่ธนาคารส่งกลับ",
      error: result.connectionError ? "เชื่อมต่อการตรวจสอบไม่สำเร็จ" : "การตรวจสอบไม่สำเร็จ",
      "not-found": "ไม่พบบัญชี",
      "not-ready": "ธนาคารไม่พร้อมใช้งาน"
    };
    const icons = { idle: "info", changed: "edit_note", pending: "sync", match: "check_circle", mismatch: "warning_amber", error: "error_outline", "not-found": "search_off", "not-ready": "error_outline" };
    const kind = labels[result.kind] ? result.kind : "error";
    const details = {
      idle: "กรอกข้อมูลบัญชีแล้วกด ตรวจสอบบัญชี",
      changed: "กด ตรวจสอบบัญชี อีกครั้งก่อนส่งตรวจสอบ",
      error: "ตรวจสอบอีกครั้ง หรือส่งตรวจสอบพร้อมสถานะที่ยังตรวจไม่สำเร็จ",
      "not-found": "ตรวจสอบธนาคารและเลขที่บัญชี แล้วตรวจอีกครั้ง",
      "not-ready": "ตรวจสอบอีกครั้ง หรือส่งตรวจสอบพร้อมสถานะที่ธนาคารไม่พร้อม"
    };
    const returned = (kind === "match" || kind === "mismatch") && result.bankName
      ? `ชื่อที่ธนาคารส่งกลับ: ${escapeHtml(result.bankName)}` : details[kind] || "";
    const demo = result.source === "demo" ? '<span class="cabv-demo">ผลตรวจตัวอย่าง (Demo)</span>' : "";
    return `<span class="material-icons-round cabv-status-icon" aria-hidden="true">${icons[kind]}</span><div class="cabv-result-copy"><strong>${labels[kind]}</strong>${returned ? `<span>${returned}</span>` : ""}${demo}</div>`;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  function setResult(panel, result) {
    const target = panel.querySelector(".cabv-result");
    target.className = `cabv-result is-${result.kind}`;
    target.innerHTML = resultHtml(result);
  }

  function store() {
    const state = window.claimState || {};
    if (!state.beneficiaryBankVerification) state.beneficiaryBankVerification = {};
    return state.beneficiaryBankVerification;
  }

  function keyFor(card) {
    const fields = account(card);
    const api = window.CLAIM_AGENT_BANK_VERIFICATION;
    if (!api || !fields.bank || !fields.number || !fields.name) return "";
    return api.accountKey(fields.bank.value, fields.number.value.replace(/[^0-9]/g, ""), fields.name.value);
  }

  function validateFields(card) {
    const fields = account(card);
    const bank = fields.bank?.value.trim() || "";
    const rawNumber = fields.number?.value.trim() || "";
    const number = rawNumber.replace(/[\s-]/g, "");
    const name = fields.name?.value.trim() || "";
    let message = "";
    let focus = null;
    if (!bank) { message = "กรุณาเลือกธนาคาร"; focus = fields.bank; }
    else if (!rawNumber) { message = "กรุณากรอกเลขที่บัญชี"; focus = fields.number; }
    else if (!/^[0-9]{6,20}$/.test(number)) { message = "เลขที่บัญชีต้องเป็นตัวเลข 6–20 หลัก"; focus = fields.number; }
    else if (!name) { message = "กรุณากรอกชื่อบัญชี"; focus = fields.name; }
    return { bank, number, name, message, focus };
  }

  function showError(panel, message, focus) {
    const error = panel.querySelector(".cabv-error");
    error.textContent = message;
    error.hidden = false;
    focus?.focus();
  }

  function enhanceCards() {
    const list = document.getElementById("beneficiaryList");
    if (!list) return;
    Array.from(list.children).forEach((card, index) => {
      const fields = account(card);
      if (!fields.bank || !fields.number || !fields.name || card.querySelector(".cabv-panel")) return;
      const panel = document.createElement("div");
      panel.className = "cabv-panel";
      panel.dataset.beneficiaryIndex = String(index);
      panel.innerHTML = `<div class="cabv-head"><div><strong>ตรวจสอบบัญชีรับสินไหม</strong><span>ตรวจธนาคาร เลขที่บัญชี และชื่อบัญชีของผู้รับผลประโยชน์ลำดับที่ ${index + 1}</span></div><button type="button" class="cabv-check"><span class="material-icons-round" aria-hidden="true">fact_check</span>ตรวจสอบบัญชี</button></div><div class="cabv-result" role="status" aria-live="polite"></div><p class="cabv-error" role="alert" hidden></p>`;
      fields.bank.closest(".grid").after(panel);
      const saved = store()[index];
      setResult(panel, saved && saved.key === keyFor(card) ? saved : { kind: "idle" });
    });
  }

  const originalRender = window.renderBeneficiaryPaymentContent;
  if (typeof originalRender === "function") {
    window.renderBeneficiaryPaymentContent = function () {
      const result = originalRender.apply(this, arguments);
      enhanceCards();
      return result;
    };
  }

  async function verify(panel) {
    const card = panel.parentElement;
    const fields = validateFields(card);
    if (fields.message) { showError(panel, fields.message, fields.focus); return; }
    const api = window.CLAIM_AGENT_BANK_VERIFICATION;
    if (!api) { showError(panel, "ยังไม่สามารถเชื่อมต่อการตรวจสอบบัญชีได้", null); return; }
    const button = panel.querySelector(".cabv-check");
    if (button.disabled) return;
    panel.querySelector(".cabv-error").hidden = true;
    const key = keyFor(card);
    const run = String(Number(panel.dataset.run || 0) + 1);
    panel.dataset.run = run;
    button.disabled = true;
    button.innerHTML = '<span class="material-icons-round cabv-spin" aria-hidden="true">sync</span>กำลังตรวจสอบ...';
    setResult(panel, { kind: "pending" });
    try {
      const result = await api.checkAccount(fields.bank, fields.number, fields.name);
      if (!panel.isConnected || panel.dataset.run !== run || keyFor(card) !== key) return;
      const record = { key, kind: result.kind, bankName: result.bankName || "", source: result.source, connectionError: !!result.connectionError };
      store()[panel.dataset.beneficiaryIndex] = record;
      setResult(panel, record);
    } finally {
      if (panel.isConnected && panel.dataset.run === run) {
        button.disabled = false;
        button.innerHTML = '<span class="material-icons-round" aria-hidden="true">refresh</span>ตรวจสอบอีกครั้ง';
      }
    }
  }

  document.addEventListener("click", event => {
    const button = event.target?.closest?.(".cabv-check");
    if (button) { verify(button.closest(".cabv-panel")); return; }
    const submit = event.target?.closest?.("#primaryActionBtn");
    const list = document.getElementById("beneficiaryList");
    if (!submit || !list || document.getElementById("paymentPage")?.classList.contains("hidden")) return;
    for (const [index, card] of Array.from(list.children).entries()) {
      const panel = card.querySelector(".cabv-panel");
      if (!panel) continue;
      const fields = validateFields(card);
      const saved = store()[index];
      let message = fields.message;
      if (!message && panel.querySelector(".cabv-result")?.classList.contains("is-pending")) message = "กรุณารอผลการตรวจสอบบัญชี";
      if (!message && (!saved || saved.key !== keyFor(card))) message = "กรุณากด ตรวจสอบบัญชี ก่อนส่งตรวจสอบ";
      if (!message && saved.kind === "not-found") message = "ไม่พบบัญชี กรุณาแก้ไขข้อมูลแล้วตรวจสอบอีกครั้ง";
      if (!message) continue;
      event.preventDefault();
      event.stopImmediatePropagation();
      showError(panel, message, fields.focus || panel.querySelector(".cabv-check"));
      panel.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
  }, true);

  function invalidate(event) {
    const card = event.target?.closest?.("#beneficiaryList > div");
    const panel = card?.querySelector(".cabv-panel");
    if (!panel || !Object.values(account(card)).includes(event.target)) return;
    panel.dataset.run = String(Number(panel.dataset.run || 0) + 1);
    const button = panel.querySelector(".cabv-check");
    button.disabled = false;
    button.innerHTML = '<span class="material-icons-round" aria-hidden="true">fact_check</span>ตรวจสอบบัญชี';
    panel.querySelector(".cabv-error").hidden = true;
    delete store()[panel.dataset.beneficiaryIndex];
    setResult(panel, { kind: "changed" });
  }
  document.addEventListener("input", invalidate);
  document.addEventListener("change", invalidate);
})();
