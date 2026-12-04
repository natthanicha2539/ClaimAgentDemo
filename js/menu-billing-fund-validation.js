/* วางบิลเคลม > ตั้งเบิกกองทุน: ตรวจข้อมูลจำลองก่อนส่งรายการ */
(function () {
  'use strict';

  function validAmount(value) {
    return Number.isFinite(Number(value)) && Number(value) > 0;
  }

  function check(row, type) {
    const data = row.fundCheck || {};
    const reasons = [];
    const expectedStatus = type === 'hospital' ? 'รอตั้งเบิก' : 'รอวางบิล';
    if (row.status !== expectedStatus) reasons.push('สถานะรายการไม่ใช่ ' + expectedStatus);
    if (data.claimStatus !== 'อนุมัติ' || data.cancelled === true) reasons.push(data.cancelled === true ? 'รายการเคลมถูกยกเลิก' : 'สถานะเคลมยังไม่อนุมัติ');
    if (data.transferStatus !== 'โอนสำเร็จ') reasons.push('ยังไม่พบข้อมูลโอนเงินสำเร็จ');
    if (!validAmount(row.amount) || !validAmount(data.transferAmount) || !validAmount(data.approvedAmount) ||
        Number(data.approvedAmount) !== Number(data.transferAmount) || Number(row.amount) !== Number(data.transferAmount)) {
      reasons.push('ยอดอนุมัติ ยอดเงินโอน และจำนวนเงินตั้งเบิกไม่ตรงกัน');
    }
    if (row.product === 'PA' && data.paAppStatus !== 'อนุมัติกรมธรรม์') reasons.push('สถานะกรมธรรม์ PA ไม่ถูกต้อง');
    if (data.refundStatus === 'คืนเงิน') reasons.push('รายการอยู่ในสถานะคืนเงิน');
    if (!Array.isArray(data.attachments) || data.attachments.length === 0) reasons.push('ไม่พบเอกสารแนบ');
    if (data.insuranceStatus !== 'อนุมัติ') reasons.push('บริษัทประกันยังไม่อนุมัติ');
    const billed = Number(data.billedAmount || 0);
    const inFlight = Number(data.inFlightAmount || 0);
    if (!Number.isFinite(billed) || billed < 0 || !Number.isFinite(inFlight) || inFlight < 0) reasons.push('ข้อมูลยอดที่ตั้งเบิกแล้วไม่ถูกต้อง');
    else if (billed + inFlight >= Number(data.transferAmount || 0)) reasons.push('ไม่มียอดคงเหลือให้ตั้งเบิก');
    else if (Number(row.amount) > Number(data.transferAmount) - billed - inFlight) reasons.push('จำนวนเงินตั้งเบิกเกินยอดคงเหลือ');
    return {id:row.id,claimNo:row.claimNo || '',caseNo:row.caseNo || row.id,insuredName:row.insuredName || '',type:type === 'hospital' ? 'เคลมโรงพยาบาล' : 'เคลมลูกค้า',amount:Number(row.amount || 0),reasons,passed:reasons.length === 0};
  }

  function group(rows, type) {
    return rows.map(row => check(row, type));
  }

  function signature(items) {
    return JSON.stringify(items);
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }

  let currentItems = [];
  let onContinue = null;
  let filter = 'all';
  function close() {
    document.getElementById('billingFundValidationModal')?.remove();
    if (document.getElementById('billingCustomerConfirmModal')?.classList.contains('hidden')) document.body.classList.remove('billing-modal-open');
    currentItems = [];
    onContinue = null;
  }

  function render() {
    const modal = document.getElementById('billingFundValidationModal');
    if (!modal) return;
    const failed = currentItems.filter(item => !item.passed).length;
    const visible = filter === 'failed' ? currentItems.filter(item => !item.passed) : currentItems;
    modal.querySelector('#billingFundValidationCount').textContent = String(currentItems.length);
    modal.querySelector('#billingFundValidationFailed').textContent = String(failed);
    modal.querySelector('#billingFundValidationRows').innerHTML = visible.length ? visible.map(item => `<tr><td>${escapeHtml(item.caseNo)}</td><td>${escapeHtml(item.insuredName || '—')}</td><td>${escapeHtml(item.type)}</td><td class="text-right">${item.amount.toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})}</td><td>${item.reasons.length ? item.reasons.map(escapeHtml).join('<br>') : '—'}</td><td><strong class="${item.passed ? 'fund-check-pass' : 'fund-check-fail'}">${item.passed ? 'ผ่าน' : 'ไม่ผ่าน'}</strong></td></tr>`).join('') : '<tr><td colspan="6" class="fund-check-empty">ไม่พบรายการตามตัวกรอง</td></tr>';
    modal.querySelectorAll('[data-fund-check-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.fundCheckFilter === filter)));
    const continueButton = modal.querySelector('#billingFundValidationContinue');
    continueButton.disabled = failed === currentItems.length;
    continueButton.textContent = failed && failed < currentItems.length ? `ส่งเฉพาะรายการที่ผ่าน (${currentItems.length - failed})` : 'ยืนยันตั้งเบิก';
  }

  function show(items, continueHandler) {
    close();
    currentItems = items;
    onContinue = continueHandler;
    filter = items.some(item => !item.passed) ? 'failed' : 'all';
    const modal = document.createElement('div');
    modal.id = 'billingFundValidationModal';
    modal.className = 'billing-confirm-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'billingFundValidationTitle');
    modal.innerHTML = `<div class="billing-confirm-backdrop"></div><section class="billing-confirm-dialog fund-check-dialog"><header class="billing-confirm-header"><div class="billing-confirm-heading"><span class="billing-confirm-heading-icon"><span class="material-icons-round">fact_check</span></span><div><p class="billing-confirm-eyebrow">ตรวจสอบก่อนยืนยัน</p><h3 id="billingFundValidationTitle">ผลการตรวจสอบทุกรายการ</h3><p>ตรวจสอบข้อมูลล่าสุดก่อนตั้งเบิกกองทุน</p></div></div><button type="button" class="billing-confirm-close" data-fund-check-close aria-label="ปิด"><span class="material-icons-round">close</span></button></header><div class="billing-confirm-body"><div class="fund-check-summary"><span>ทั้งหมด <strong id="billingFundValidationCount">0</strong> Case</span><span>ไม่ผ่าน <strong id="billingFundValidationFailed">0</strong> Case</span></div><div class="fund-check-toolbar"><strong>ผลการตรวจสอบ</strong><div><button type="button" data-fund-check-filter="all">ทั้งหมด</button><button type="button" data-fund-check-filter="failed">ไม่ผ่าน</button></div></div><div class="fund-check-table-wrap"><table class="billing-confirm-table"><thead><tr><th>เลขที่ Case</th><th>ชื่อผู้เอาประกัน</th><th>ประเภทเคลม</th><th class="text-right">ยอดรอตั้งเบิก (บาท)</th><th>สาเหตุที่ไม่ผ่าน</th><th>ผลการตรวจสอบ</th></tr></thead><tbody id="billingFundValidationRows"></tbody></table></div></div><footer class="billing-confirm-footer"><button type="button" class="billing-confirm-btn secondary" data-fund-check-close>ปิด</button><button type="button" class="billing-confirm-btn primary" id="billingFundValidationContinue">ยืนยันตั้งเบิก</button></footer></section>`;
    modal.addEventListener('click', event => {
      if (event.target.closest('[data-fund-check-close]') || event.target.classList.contains('billing-confirm-backdrop')) { close(); return; }
      const filterButton = event.target.closest('[data-fund-check-filter]');
      if (filterButton) { filter = filterButton.dataset.fundCheckFilter; render(); return; }
      if (event.target.closest('#billingFundValidationContinue') && onContinue) onContinue();
    });
    document.body.appendChild(modal);
    document.body.classList.add('billing-modal-open');
    render();
    modal.querySelector('[data-fund-check-close]').focus();
  }

  window.ClaimAgentFundBillingValidation = {group,signature,show,close};
})();
