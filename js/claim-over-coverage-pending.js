/* แจ้งเคลมลูกค้า: สร้างรายการส่วนเกินหลังยืนยันแจ้งโอนเงินใน Demo */
(function (root) {
  'use strict';
  var key = 'claimagent-fund-excess-v1';
  var reason = 'จ่ายสินไหมเกินสิทธิความคุ้มครอง/วงเงินคุ้มครอง';
  function cents(value) { return Math.round(Number(value || 0) * 100); }
  function read() {
    try {
      var rows = JSON.parse(localStorage.getItem(key));
      if (!Array.isArray(rows)) return [];
      var changed = false;
      rows = rows.map(function (item) {
        var patch = {};
        if (item.status === 'รอบันทึก') patch.status = 'บันทึกแล้ว';
        if (!item.notificationType && item.note === 'ยืนยันจาก แจ้งเคลม > แจ้งเคลมลูกค้า') patch.notificationType = 'แจ้งโดยสาขา';
        if (!Object.keys(patch).length) return item;
        changed = true;
        return Object.assign({}, item, patch);
      });
      if (changed) try { localStorage.setItem(key, JSON.stringify(rows)); } catch (_) {}
      return rows;
    }
    catch (_) { return []; }
  }
  function statusNode() {
    var choice = document.getElementById('claimOverCoverageChoice');
    if (!choice) return null;
    var node = document.getElementById('claimOverCoveragePendingStatus');
    if (!node) {
      node = document.createElement('small');
      node.id = 'claimOverCoveragePendingStatus';
      node.className = 'mt-1 block text-sm font-bold text-amber-700';
      node.setAttribute('role', 'status');
      choice.querySelector('span')?.appendChild(node);
    }
    return node;
  }
  function render() {
    var node = statusNode(), state = root.claimState || {};
    if (!node) return;
    var row = read().find(function (item) { return item.id === state.overCoverageQueueId; });
    var labels = { 'บันทึกแล้ว': 'บันทึกสำเร็จ', 'รออนุมัติ': 'รอตรวจสอบ', 'อนุมัติแล้ว': 'สำเร็จ', 'ยกเลิกแล้ว': 'ยกเลิก' };
    node.textContent = row ? 'สร้างรายการส่วนเกินแล้ว · สถานะ ' + (labels[row.status] || row.status) + ' · ' + row.id : '';
    node.classList.toggle('hidden', !row);
  }
  root.clearOverCoveragePending = function (state) {
    if (!state || !state.overCoverageQueueId) { render(); return; }
    state.overCoverageQueueId = '';
    render();
  };
  root.saveOverCoveragePending = function (state, eligible, excess, claimRef) {
    var row = state && state.row || {}, claimId = String(claimRef && claimRef.claimCode || '').trim();
    if (cents(excess) <= 0) return { ok: true };
    if (!claimId) return { ok: false, message: 'ไม่พบเลขที่เคลมสำหรับสร้างรายการส่วนเกิน' };
    var rows = read();
    var matching = rows.find(function (item) {
      return item.status === 'บันทึกแล้ว' && item.claimId === claimId
        && item.coverageType === state.coverageType && item.treatmentType === state.subType;
    });
    var now = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date()).replace(' ', 'T') + '+07:00';
    var id = state.overCoverageQueueId || (matching && matching.id) || root.ClaimAgentExcessReference.next(rows, now);
    var previous = rows.find(function (item) { return item.id === id; });
    if (previous) {
      state.overCoverageQueueId = previous.id;
      render();
      return { ok: true, id: previous.id };
    }
    var branch = String(claimRef.branch || row.branch || '').trim();
    var owner = String(claimRef.owner || row.owner || '').trim();
    var createdBy = String(claimRef.createdBy || row.createdBy || '').trim();
    var record = Object.assign({}, previous, {
      id: id, claimId: claimId, cc: String(claimRef.caseNo || ''), date: previous ? previous.date : now,
      branch: branch, owner: owner, notificationType: 'แจ้งโดยสาขา',
      coverageType: state.coverageType || '', treatmentType: state.subType || '',
      createdBy: createdBy, reason: reason, note: 'ยืนยันจาก แจ้งเคลม > แจ้งเคลมลูกค้า',
      amountSatang: cents(excess), eligibleSatang: cents(eligible),
      transferSatang: cents(eligible + excess), coverageLimitSatang: cents(state.coverageEligibleAmount),
      status: 'บันทึกแล้ว', files: [], requestedAt: '', requestedBy: '', approvedAt: '', approvedBy: '',
      cancelReason: '', canceledAt: '', canceledBy: '',
      claimSnapshot: {
        id: claimId, cc: String(claimRef.caseNo || ''), type: 'customer',
        branch: branch, owner: owner,
        insuredName: claimRef.name || row.name || '', productCode: claimRef.product || row.product || '',
        claimEvent: claimRef.claimEvent || row.claimEvent || '', coverageType: state.coverageType || '',
        treatmentType: state.subType || '', amountSatang: cents(eligible + excess),
        approvedSatang: cents(eligible), payment: 'waiting', createdBy: createdBy
      }
    });
    rows.unshift(record);
    try { localStorage.setItem(key, JSON.stringify(rows)); }
    catch (_) { return { ok: false, message: 'บันทึกรายการส่วนเกินใน Demo ไม่สำเร็จ' }; }
    state.overCoverageQueueId = id;
    render();
    return { ok: true };
  };
  function commitAfterTransfer(claimRef) {
    var state = root.claimState;
    if (!state || state.overCoverageConfirmed !== true || cents(state.nplAmount) <= 0) return;
    var result = root.saveOverCoveragePending(state, state.approvedEligibleAmount, state.nplAmount, claimRef);
    if (!result.ok) console.error(result.message);
  }
  var finishTransfer = root.finishClaimEntryTransferProcess;
  if (typeof finishTransfer === 'function') {
    root.finishClaimEntryTransferProcess = function () {
      var result = finishTransfer.apply(this, arguments);
      var refs = root.__claimEntryTransferRefs || {};
      commitAfterTransfer({ claimCode: refs.claims && refs.claims[0], caseNo: refs.cases && refs.cases[0] });
      return result;
    };
  }
  var confirmTransfer = root.confirmClaimTransfer;
  if (typeof confirmTransfer === 'function') {
    root.confirmClaimTransfer = function () {
      var result = confirmTransfer.apply(this, arguments);
      var record = typeof root.syncClaimEntryToCustomerConsideration === 'function'
        ? root.syncClaimEntryToCustomerConsideration() : null;
      if (record) commitAfterTransfer(record);
      return result;
    };
  }
  root.renderOverCoveragePendingStatus = render;
})(window);
