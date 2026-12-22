/* แจ้งเคลมลูกค้า: จ่ายสินไหมเกินสิทธิ์ได้ทุกประเภทความคุ้มครองใน Demo */
(function () {
  "use strict";

  const specialTypes = ["เสียชีวิต", "ทุพพลภาพ/สูญเสียอวัยวะ"];
  const money = value => {
    const amount = Number(String(value ?? "").replace(/,/g, ""));
    return Number.isFinite(amount) && amount > 0 ? amount : 0;
  };
  const state = () => window.claimState || {};
  const special = () => specialTypes.includes(state().coverageType);
  const cents = value => Math.round(money(value) * 100);
  let lastAutomaticPrompt = "";
  let promptTimer;
  let lastOrganTotal;

  function requestedAmount() {
    const claim = state();
    if (claim.coverageType === "ทุพพลภาพ/สูญเสียอวัยวะ") {
      return typeof window.calculateOrganLossTotal === "function"
        ? money(window.calculateOrganLossTotal()) : money(claim.transferAmount);
    }
    if (claim.coverageType === "เสียชีวิต") {
      const phInput = document.querySelector("#claimEntryPage [data-ph-transfer-amount]");
      if (phInput) return money(phInput.value);
      if (String(claim.row?.product || claim.product || "").toUpperCase() === "PA") {
        const amounts = Object.values(claim.paDeathAmounts || {});
        if (amounts.length) return amounts.reduce((sum, value) => sum + money(value), 0);
      }
    }
    return money(document.getElementById("transferAmount")?.value || claim.transferAmount);
  }

  function promptForExcess(force = false) {
    const claim = state();
    const entry = document.getElementById("claimEntryPage");
    const checkbox = document.getElementById("claimOverCoverageCheck");
    const modal = document.getElementById("claimModal");
    if (!claim.coverageType || !claim.subType || !checkbox || entry?.classList.contains("hidden")
      || claim.claimCategory === "hospital"
      || (!modal?.classList.contains("hidden") && document.querySelector("#claimModalBox .over-coverage-modal"))) return false;
    const amount = requestedAmount();
    const eligible = money(window.getCurrentCoverageEligibleAmount?.());
    if (!amount || cents(amount) <= cents(eligible)) {
      lastAutomaticPrompt = "";
      return false;
    }
    const key = [claim.row?.product || claim.product, claim.incidentCause, claim.coverageType, claim.subType, cents(amount), cents(eligible)].join("|");
    if (claim.overCoverageConfirmed && checkbox.checked
      && cents(claim.overCoverageConfirmedAmount) === cents(amount)
      && cents(claim.overCoverageConfirmedCoverageLimit) === cents(eligible)) return false;
    if (!force && key === lastAutomaticPrompt) return false;
    lastAutomaticPrompt = key;
    checkbox.checked = true;
    const transferInput = document.getElementById("transferAmount");
    if (transferInput) transferInput.value = window.formatMoney?.(amount) || amount.toFixed(2);
    window.handleClaimOverCoverageChoice?.();
    return true;
  }

  function scheduleExcessCheck(delay = 0) {
    clearTimeout(promptTimer);
    promptTimer = setTimeout(() => promptForExcess(), delay);
  }

  const originalPosition = window.positionClaimOverCoverageChoice;
  if (typeof originalPosition === "function") {
    window.positionClaimOverCoverageChoice = function () {
      const wrap = document.getElementById("transferAmountWrap");
      if (!special() && !wrap?.classList.contains("hidden-by-large-compensation")) {
        return originalPosition.apply(this, arguments);
      }
      const summary = document.getElementById("benefitSummary");
      const choice = document.getElementById("claimOverCoverageChoice");
      const error = document.getElementById("claimOverCoverageError");
      if (!summary || !choice || !error) return;
      const pairedTotal = summary.querySelector(".ipd-total-card");
      (pairedTotal || summary).after(choice, error);
      choice.classList.toggle("col-span-2", Boolean(pairedTotal));
      error.classList.toggle("col-span-2", Boolean(pairedTotal));
    };
  }

  const originalSync = window.syncClaimOverCoverageChoice;
  if (typeof originalSync === "function") {
    window.syncClaimOverCoverageChoice = function () {
      const result = originalSync.apply(this, arguments);
      const choice = document.getElementById("claimOverCoverageChoice");
      const checkbox = document.getElementById("claimOverCoverageCheck");
      const claim = state();
      if (!choice || !checkbox) return result;
      choice.classList.toggle("hidden", !claim.coverageType);
      if (special()) {
        checkbox.checked = claim.overCoverageConfirmed === true
          && cents(claim.overCoverageConfirmedAmount) === cents(requestedAmount())
          && cents(claim.overCoverageConfirmedCoverageLimit) === cents(window.getCurrentCoverageEligibleAmount?.());
      }
      return result;
    };
  }

  const originalChoice = window.handleClaimOverCoverageChoice;
  if (typeof originalChoice === "function") {
    window.handleClaimOverCoverageChoice = function () {
      if (!special()) return originalChoice.apply(this, arguments);
      const checkbox = document.getElementById("claimOverCoverageCheck");
      if (!checkbox?.checked) {
        window.clearClaimOverCoverageConfirmation?.();
        return;
      }
      const amount = requestedAmount();
      const eligible = money(window.getCurrentCoverageEligibleAmount?.());
      const transferInput = document.getElementById("transferAmount");
      if (transferInput) transferInput.value = window.formatMoney?.(amount) || amount.toFixed(2);
      window.setClaimOverCoverageError?.("");
      window.showOverCoverageTransferModal?.(amount, eligible);
    };
  }

  const originalValidate = window.validateTransferAmountByCoverage;
  if (typeof originalValidate === "function") {
    window.validateTransferAmountByCoverage = function () {
      if (promptForExcess(true)) return false;
      if (!special()) return originalValidate.apply(this, arguments);
      const claim = state();
      const amount = requestedAmount();
      const eligible = money(window.getCurrentCoverageEligibleAmount?.());
      claim.transferAmount = amount;
      claim.coverageEligibleAmount = eligible;
      const checked = Boolean(document.getElementById("claimOverCoverageCheck")?.checked);
      if (!checked && cents(amount) <= cents(eligible)) {
        window.clearClaimOverCoverageConfirmation?.();
        return true;
      }
      const confirmed = checked && claim.overCoverageConfirmed === true
        && cents(claim.overCoverageConfirmedAmount) === cents(amount)
        && cents(claim.overCoverageConfirmedCoverageLimit) === cents(eligible);
      if (confirmed) {
        window.setClaimOverCoverageError?.("");
        return true;
      }
      window.clearClaimOverCoverageConfirmation?.();
      window.setClaimOverCoverageError?.(checked
        ? "กรุณายืนยันยอดที่เบิกได้และยอดจ่ายเงินเกินสิทธิ์ก่อนดำเนินการต่อ"
        : "กรุณาเลือก จ่ายสินไหมเกินสิทธิ์ความคุ้มครอง และยืนยันยอดเงินส่วนเกินก่อนดำเนินการต่อ");
      document.getElementById("claimOverCoverageChoice")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return false;
    };
  }

  const originalRender = window.renderClaimDynamicFields;
  if (typeof originalRender === "function") {
    window.renderClaimDynamicFields = function () {
      const result = originalRender.apply(this, arguments);
      if (special()) window.syncClaimOverCoverageChoice?.();
      return result;
    };
  }

  const originalOrganTotal = window.calculateOrganLossTotal;
  if (typeof originalOrganTotal === "function") {
    window.calculateOrganLossTotal = function () {
      const total = originalOrganTotal.apply(this, arguments);
      const totalInCents = cents(total);
      if (lastOrganTotal !== undefined && lastOrganTotal !== totalInCents) scheduleExcessCheck();
      lastOrganTotal = totalInCents;
      if (state().coverageType === "ทุพพลภาพ/สูญเสียอวัยวะ" && state().overCoverageConfirmed
        && cents(total) !== cents(state().overCoverageConfirmedAmount)) {
        window.clearClaimOverCoverageConfirmation?.();
      }
      return total;
    };
  }

  document.addEventListener("input", event => {
    if (event.target?.matches("#claimEntryPage [data-ph-transfer-amount], #claimEntryPage [data-pa-death-amount], #claimEntryPage .pa-death-extra-input")) {
      window.clearClaimOverCoverageConfirmation?.();
    }
    if (event.target?.matches("#claimEntryPage #transferAmount, #claimEntryPage [data-ph-transfer-amount], #claimEntryPage [data-pa-death-amount], #claimEntryPage .pa-death-extra-input, #claimEntryPage [data-ph-ipd-key], #claimEntryPage [data-ph-ipd-compensation-key]")) {
      lastAutomaticPrompt = "";
      scheduleExcessCheck(650);
    }
  });
  document.addEventListener("change", event => {
    if (special() && (event.target?.closest("#organLossPanel") || event.target?.matches("#claimEntryPage .pa-death-extra-check"))) {
      window.clearClaimOverCoverageConfirmation?.();
      scheduleExcessCheck();
    }
    if (event.target?.matches("#claimEntryPage #transferAmount, #claimEntryPage [data-ph-transfer-amount], #claimEntryPage [data-pa-death-amount], #claimEntryPage .pa-death-extra-input, #claimEntryPage [data-ph-ipd-key], #claimEntryPage [data-ph-ipd-compensation-key]")) {
      scheduleExcessCheck();
    }
  });

  window.CLAIM_AGENT_OVER_COVERAGE_ALL_TYPES = Object.freeze({ requestedAmount, special, promptForExcess });
})();
