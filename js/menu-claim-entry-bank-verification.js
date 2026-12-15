/* แจ้งเคลม > เพิ่มบัญชีรับสินไหม: ตรวจชื่อบัญชีจากผลตอบกลับธนาคาร (Demo) */
(function () {
  "use strict";

  const SAMPLE_RESPONSE = Object.freeze({
    statusCode: "IC001",
    statusDesc: "Success",
    severity: "INFO",
    payeeName: "NAME LASTNAME",
    displayPayeeName: "ชื่อ นามสกุล",
    requestUID: "400000010930000001"
  });
  let verifiedSnapshot = "";

  function currentSnapshot() {
    return ["claimBankRelationship", "claimBankVerifyBank", "claimBankVerifyAccount", "claimBankVerifyName", "claimBankBeneficiarySpecify"]
      .map(id => document.getElementById(id)?.value.trim() || "").join("|");
  }

  function setSaveEnabled(enabled) {
    const button = document.getElementById("claimBankVerifySave");
    if (button) button.disabled = !enabled;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeName(value) {
    return String(value ?? "")
      .normalize("NFKC")
      .trim()
      .replace(/^(?:นางสาว|นาง|นาย|ด\.ช\.|ด\.ญ\.|เด็กชาย|เด็กหญิง)\s*/i, "")
      .replace(/\s+/g, " ")
      .toLocaleLowerCase("en-US");
  }

  function interpretResponse(response, enteredName) {
    if (!response || typeof response !== "object") return { kind: "error", bankName: "", response: {} };
    const statusCode = String(response.statusCode ?? "").trim();
    const statusDesc = String(response.statusDesc ?? "").trim();
    const severity = String(response.severity ?? "").trim();
    const bankName = String(response.displayPayeeName || response.payeeName || "").trim();
    const success = statusCode === "IC001" && statusDesc.toLowerCase() === "success" && severity.toUpperCase() === "INFO";
    if (!success || !bankName) return { kind: "error", bankName, response };
    return {
      kind: normalizeName(enteredName) === normalizeName(bankName) ? "match" : "mismatch",
      bankName,
      response
    };
  }

  function currentProduct() {
    if (typeof window.currentProductType === "function") return window.currentProductType();
    return String(window.claimState?.row?.product || "PH").toUpperCase();
  }

  function relationOptions() {
    const phNonDeath = currentProduct() === "PH" && window.claimState?.coverageType !== "เสียชีวิต";
    const choices = phNonDeath
      ? ["ผู้เอาประกัน", "ผู้ชำระเบี้ย", "ผู้รับผลประโยชน์"]
      : ["ผู้เอาประกัน", "ผู้ปกครอง", "สถานศึกษา", "ครูผู้ประสานงาน", "ครูประจำชั้น", "ผู้อำนวยการสถานศึกษา"];
    return '<option value="">--- โปรดระบุ ---</option>' + choices.map(choice => `<option value="${choice}">${choice}</option>`).join("");
  }

  function renderModal() {
    return `
      <div class="claim-bank-verify-modal" role="dialog" aria-modal="true" aria-labelledby="claimBankVerifyTitle">
        <header class="claim-bank-verify-head">
          <span class="claim-bank-verify-head-icon material-icons-round" aria-hidden="true">account_balance</span>
          <div><h3 id="claimBankVerifyTitle">เพิ่มบัญชีรับสินไหม</h3><p>กรอกข้อมูลบัญชีและตรวจชื่อบัญชีกับผลตอบกลับจากธนาคาร</p></div>
          <button type="button" class="claim-bank-verify-close" data-bank-verify-close aria-label="ปิด"><span class="material-icons-round" aria-hidden="true">close</span></button>
        </header>
        <div class="claim-bank-verify-body">
          <form id="claimBankVerifyForm" novalidate>
            <div class="claim-bank-verify-fields">
              <label for="claimBankRelationship"><span>ความสัมพันธ์ของบัญชีรับสินไหม <b>*</b></span><select id="claimBankRelationship" required>${relationOptions()}</select></label>
              <label for="claimBankVerifyBank"><span>ธนาคาร <b>*</b></span><select id="claimBankVerifyBank" required><option value="">--- โปรดระบุ ---</option><option>กรุงไทย</option><option>ไทยพาณิชย์</option><option>ทหารไทยธนชาต</option><option>ออมสิน</option><option>กรุงเทพ</option><option>กสิกรไทย</option></select></label>
              <label for="claimBankVerifyAccount"><span>เลขที่บัญชี <b>*</b></span><input id="claimBankVerifyAccount" inputmode="numeric" autocomplete="off" pattern="[0-9]{6,20}" required placeholder="กรอกเลขที่บัญชี 6–20 หลัก"></label>
              <label for="claimBankVerifyName"><span>ชื่อบัญชี <b>*</b></span><input id="claimBankVerifyName" autocomplete="off" required placeholder="กรอกชื่อบัญชีตามสมุดบัญชี"></label>
              <label id="claimBankBeneficiarySpecifyWrap" class="claim-bank-verify-beneficiary" for="claimBankBeneficiarySpecify" hidden><span>โปรดระบุผู้รับผลประโยชน์ <b>*</b></span><input id="claimBankBeneficiarySpecify" autocomplete="off" placeholder="ชื่อผู้รับผลประโยชน์"></label>
            </div>
            <div class="claim-bank-verify-checkbar">
              <div><strong>ตรวจสอบชื่อบัญชี</strong><p>เปรียบเทียบชื่อที่กรอกกับชื่อที่ธนาคารส่งกลับ</p></div>
              <button id="claimBankVerifyButton" type="button"><span class="material-icons-round" aria-hidden="true">fact_check</span>ตรวจสอบบัญชี</button>
            </div>
            <section id="claimBankVerifyResult" class="claim-bank-verify-result is-idle" aria-live="polite" aria-label="ผลการตรวจสอบบัญชี"><span class="material-icons-round" aria-hidden="true">info</span><div><strong>ยังไม่ได้ตรวจสอบ</strong><p>กรุณากด ตรวจสอบบัญชี ก่อนบันทึก</p></div></section>
          </form>
        </div>
        <footer class="claim-bank-verify-actions"><button type="button" data-bank-verify-close>ยกเลิก</button><button type="button" id="claimBankVerifySave" disabled>บันทึก</button></footer>
      </div>`;
  }

  function setResult(html, kind) {
    const result = document.getElementById("claimBankVerifyResult");
    if (!result) return;
    result.className = `claim-bank-verify-result is-${kind}`;
    result.innerHTML = html;
  }

  function resetResult() {
    verifiedSnapshot = "";
    setSaveEnabled(false);
    setResult('<span class="material-icons-round" aria-hidden="true">info</span><div><strong>ข้อมูลเปลี่ยนแล้ว</strong><p>กด ตรวจสอบบัญชี อีกครั้งเพื่อดูผลของข้อมูลล่าสุด</p></div>', "idle");
  }

  function showResult(result, source, enteredName) {
    const sampleTag = source === "demo" ? '<span class="claim-bank-verify-demo">ข้อมูลตัวอย่าง (Demo)</span>' : "";
    const headings = {
      match: ["check_circle", "ชื่อบัญชีตรงกับข้อมูลที่ธนาคารส่งกลับ"],
      mismatch: ["warning_amber", "ชื่อบัญชีไม่ตรงกับข้อมูลที่ธนาคารส่งกลับ"],
      error: ["error_outline", "ยังตรวจสอบชื่อบัญชีไม่ได้"]
    };
    const heading = headings[result.kind];
    setResult(`<span class="material-icons-round" aria-hidden="true">${heading[0]}</span><div class="claim-bank-verify-result-content"><div class="claim-bank-verify-result-title"><strong>${heading[1]}</strong>${sampleTag}</div><div class="claim-bank-verify-compare"><div><span>ชื่อบัญชีที่กรอก</span><strong>${escapeHtml(enteredName)}</strong></div><div><span>ชื่อที่ธนาคารส่งกลับ</span><strong>${escapeHtml(result.bankName || "-")}</strong></div></div>${result.kind === "mismatch" ? '<p class="claim-bank-verify-guidance">กรุณาตรวจชื่อบัญชีที่กรอกก่อนบันทึก</p>' : ""}</div>`, result.kind);
  }

  function closeBankModal() {
    const modal = document.getElementById("claimModal");
    modal?.classList.add("hidden");
    modal?.classList.remove("flex");
  }

  async function verifyBankAccount() {
    const form = document.getElementById("claimBankVerifyForm");
    const button = document.getElementById("claimBankVerifyButton");
    if (!button || button.disabled || !form?.reportValidity()) return;
    const bank = document.getElementById("claimBankVerifyBank").value;
    const accountNumber = document.getElementById("claimBankVerifyAccount").value.trim();
    const accountName = document.getElementById("claimBankVerifyName").value.trim();
    const snapshot = currentSnapshot();
    verifiedSnapshot = "";
    setSaveEnabled(false);
    button.disabled = true;
    button.innerHTML = '<span class="material-icons-round claim-bank-verify-spinner" aria-hidden="true">autorenew</span>กำลังตรวจสอบ...';
    setResult('<span class="material-icons-round claim-bank-verify-spinner" aria-hidden="true">autorenew</span><div><strong>กำลังตรวจสอบข้อมูลบัญชี</strong><p>กรุณารอสักครู่ ระบบกำลังรอผลตอบกลับจากธนาคารเพื่อเปรียบเทียบชื่อบัญชี</p></div>', "pending");
    try {
      const provider = window.claimAgentBankVerificationProvider;
      const source = typeof provider === "function" ? "bank" : "demo";
      const response = source === "bank"
        ? await provider({ bank, accountNumber, accountName })
        : await new Promise(resolve => setTimeout(() => resolve({ ...SAMPLE_RESPONSE }), 900));
      if (!button.isConnected) return;
      const latest = currentSnapshot();
      if (latest !== snapshot) { resetResult(); return; }
      const result = interpretResponse(response, accountName);
      showResult(result, source, accountName);
      if (result.kind === "match" || result.kind === "mismatch") {
        verifiedSnapshot = snapshot;
        setSaveEnabled(true);
      }
    } catch (_error) {
      if (button.isConnected) setResult('<span class="material-icons-round" aria-hidden="true">error_outline</span><div><strong>ตรวจสอบไม่สำเร็จ</strong><p>ไม่ได้รับผลตอบกลับจากธนาคาร กรุณาลองอีกครั้ง</p></div>', "error");
    } finally {
      if (button.isConnected) {
        button.disabled = false;
        button.innerHTML = '<span class="material-icons-round" aria-hidden="true">fact_check</span>ตรวจสอบบัญชี';
      }
    }
  }

  function showAddBankModal() {
    const modal = document.getElementById("claimModal");
    const box = document.getElementById("claimModalBox");
    if (!modal || !box) return;
    verifiedSnapshot = "";
    box.className = "w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl";
    box.innerHTML = renderModal();
    modal.classList.remove("hidden");
    modal.classList.add("flex");
    box.querySelectorAll("[data-bank-verify-close]").forEach(button => button.addEventListener("click", closeBankModal));
    box.querySelector("#claimBankVerifyButton").addEventListener("click", verifyBankAccount);
    box.querySelector("#claimBankVerifySave").addEventListener("click", function () {
      if (!verifiedSnapshot || verifiedSnapshot !== currentSnapshot()) {
        resetResult();
        return;
      }
      if (box.querySelector("#claimBankVerifyForm").reportValidity()) closeBankModal();
    });
    box.querySelector("#claimBankRelationship").addEventListener("change", function () {
      const specify = box.querySelector("#claimBankBeneficiarySpecifyWrap");
      const input = box.querySelector("#claimBankBeneficiarySpecify");
      const selected = this.value === "ผู้รับผลประโยชน์";
      specify.hidden = !selected;
      input.required = selected;
      resetResult();
    });
    box.querySelector("#claimBankVerifyForm").addEventListener("input", resetResult);
    box.querySelector("#claimBankVerifyForm").addEventListener("change", resetResult);
  }

  window.CLAIM_AGENT_BANK_VERIFICATION = Object.freeze({ normalizeName, interpretResponse, sampleResponse: SAMPLE_RESPONSE });
  window.showAddBankModal = showAddBankModal;
})();
