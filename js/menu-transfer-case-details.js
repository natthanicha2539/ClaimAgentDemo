/* รายละเอียดการแจ้งเคลม > รายละเอียดการโอนเงิน: read-only PMC records by Case. */
(function () {
  'use strict';

  let recordCases = [];
  let trackingCases = [];
  let recordSelectedCase = '';
  let trackingSelectedCase = '';
  const byId = id => document.getElementById(id);
  const escapeHtml = value => String(value == null ? '-' : value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[char]));
  const money = value => Number(value || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const present = value => value && value !== '-' ? String(value) : '-';
  const caseList = values => [...new Set(values.map(value => String(value || '').trim().toUpperCase()).filter(value => /^CC[A-Z0-9-]+$/.test(value)))];
  const statusClass = key => ['success', 'fail', 'pending', 'processing'].includes(key) ? key : 'pending';
  const statusLabels = { pending: 'รอโอนเงิน', processing: 'ระหว่างโอนเงิน', success: 'โอนสำเร็จ', fail: 'โอนไม่สำเร็จ' };
  const statusLabel = row => statusLabels[statusClass(row.statusKey)];
  const transfersForCase = caseNo => typeof window.getCustomerTransfersForCase === 'function'
    ? window.getCustomerTransfersForCase(caseNo) : [];

  function fact(label, value) {
    return `<div class="tcd-fact"><span>${escapeHtml(label)}</span><strong>${escapeHtml(present(value))}</strong></div>`;
  }

  function detail(row, id) {
    const failed = row.statusKey === 'fail';
    const resultText = row.statusKey === 'success' ? 'สำเร็จ (ไม่ต้องแจ้งสาเหตุ)' : failed ? 'ไม่สำเร็จ' : statusLabel(row);
    const bankResponse = row.bankResponse || (failed ? row.failureReason || 'ไม่พบผลตอบกลับจากธนาคาร'
      : row.statusKey === 'success' ? 'ธนาคารยืนยันการโอนเงินสำเร็จ' : 'ยังไม่มีผลตอบกลับจากธนาคาร');
    const timeline = [
      { label: 'สร้างรายการโอน', date: row.created, tone: 'success', icon: 'check_circle' },
      { label: 'ทำรายการโอนเงิน', date: row.notifyDate, tone: 'success', icon: 'check_circle' }
    ].filter(item => item.date && item.date !== '-');
    return `<tr class="tcd-detail-row" id="${id}" hidden><td colspan="6">
      ${failed ? `<div class="tcd-error" role="alert"><span class="material-icons-round" aria-hidden="true">error</span><div><strong>โอนไม่สำเร็จ</strong><p>${escapeHtml(row.failureReason || 'ไม่พบสาเหตุจากธนาคาร')}</p></div></div>` : ''}
      <div class="tcd-detail">
        <section class="tcd-detail-card" aria-label="ข้อมูล PMC ${escapeHtml(row.refNo)}">
          <div class="tcd-detail-title"><span class="material-icons-round" aria-hidden="true">account_balance</span><h4>รายละเอียดบัญชี</h4></div>
          <div class="tcd-facts">
            ${fact('เลขที่ CL', row.claimNos.join(' · '))}
            ${fact('เลขที่ Case', row.caseNo)}
            ${fact('ธนาคาร', row.bank)}
            ${fact('เลขบัญชี', row.account)}
            ${fact('ชื่อบัญชี', row.payee)}
          </div>
          <div class="tcd-amounts">${fact('จำนวนเงินโอน', `${money(row.caseAmount)} บาท`)}</div>
        </section>
        <section class="tcd-detail-card" aria-label="ผลและประวัติการทำรายการ ${escapeHtml(row.refNo)}">
          <div class="tcd-detail-title"><span class="material-icons-round" aria-hidden="true">history</span><h4>ผลและประวัติการทำรายการ</h4></div>
          <ol class="tcd-timeline">
            ${timeline.map(item => `<li class="${item.tone}"><span class="material-icons-round" aria-hidden="true">${item.icon}</span><div><strong>${escapeHtml(item.label)}</strong><time>${escapeHtml(item.date)}</time></div></li>`).join('')}
            <li class="${statusClass(row.statusKey)}"><span class="material-icons-round" aria-hidden="true">${failed ? 'error' : row.statusKey === 'success' ? 'check_circle' : 'schedule'}</span><div class="tcd-result-content"><strong>ผลการโอนเงิน</strong>${row.transferDate && row.transferDate !== '-' ? `<time>${escapeHtml(row.transferDate)}</time>` : ''}<div class="tcd-bank-response ${statusClass(row.statusKey)}"><p class="tcd-response-result">${escapeHtml(resultText)}</p><span>ผลตอบกลับจากธนาคาร</span><p>${escapeHtml(bankResponse)}</p></div></div></li>
          </ol>
        </section>
      </div>
    </td></tr>`;
  }

  function group(caseNo, panelId) {
    const transfers = transfersForCase(caseNo);
    const counts = transfers.reduce((result, row) => {
      result[statusClass(row.statusKey)] += 1;
      return result;
    }, { success: 0, fail: 0, pending: 0, processing: 0 });
    return `<section class="tcd-case-group tcd-single">
      ${transfers.length > 1 ? `<div class="tcd-overview" aria-label="สรุปสถานะการโอนเงิน">
        <span><b>${transfers.length}</b> ทั้งหมด</span>
        ${counts.success ? `<span class="success"><b>${counts.success}</b> โอนสำเร็จ</span>` : ''}
        ${counts.processing ? `<span class="processing"><b>${counts.processing}</b> ระหว่างโอนเงิน</span>` : ''}
        ${counts.pending ? `<span class="pending"><b>${counts.pending}</b> รอโอนเงิน</span>` : ''}
        ${counts.fail ? `<span class="fail"><b>${counts.fail}</b> โอนไม่สำเร็จ</span>` : ''}
      </div>` : ''}
      ${!transfers.length ? '<p class="tcd-empty">ไม่พบรายการโอนเงินที่ผูกกับ Case นี้ในข้อมูล Demo</p>' : `
      <div class="tcd-table-wrap"><table class="tcd-table"><thead><tr>
        <th scope="col">เลขที่ PMC</th><th scope="col">วันที่ทำรายการ</th><th scope="col">ผู้รับเงิน</th>
        <th scope="col" class="tcd-money">จำนวนเงินโอน</th><th scope="col">สถานะการโอนเงิน</th><th scope="col">รายละเอียด</th>
      </tr></thead><tbody>${transfers.map((row, rowIndex) => {
        const id = `tcd-${panelId}-${rowIndex}`;
        return `<tr class="tcd-main-row"><td class="tcd-ref" data-label="เลขที่ PMC">${escapeHtml(row.refNo)}</td><td data-label="วันที่ทำรายการ">${escapeHtml(present(row.notifyDate))}</td>
          <td data-label="ผู้รับเงิน">${escapeHtml(row.payee)}</td><td class="tcd-money" data-label="จำนวนเงินโอน">${money(row.caseAmount)} <small>บาท</small></td>
          <td data-label="สถานะการโอนเงิน"><span class="tcd-status ${statusClass(row.statusKey)}">${escapeHtml(statusLabel(row))}</span></td>
          <td class="tcd-action"><button type="button" class="tcd-expand" aria-expanded="false" aria-controls="${id}" aria-label="ดูรายละเอียดการโอนเงิน ${escapeHtml(row.refNo)} สำหรับ ${escapeHtml(caseNo)}"><span class="tcd-expand-label">ดูรายละเอียด</span><span class="material-icons-round" aria-hidden="true">expand_more</span></button></td></tr>${detail(row, id)}`;
      }).join('')}</tbody></table></div>`}
    </section>`;
  }

  function render(panelId, cases, selectedCase) {
    const panel = byId(panelId);
    if (!panel) return;
    const activeCase = cases.includes(selectedCase) ? selectedCase : cases[0];
    const transfers = activeCase ? transfersForCase(activeCase) : [];
    const amount = transfers.reduce((total, row) => total + row.caseAmount, 0);
    panel.innerHTML = `<div class="tcd-shell">
      ${cases.length > 1 ? `<div class="tcd-case-picker"><label for="${panelId}-case-picker">เลขที่ Case</label><select id="${panelId}-case-picker" class="tcd-case-select" data-panel-id="${panelId}" aria-label="เลือกเลขที่ Case">${cases.map(caseNo => `<option value="${escapeHtml(caseNo)}"${caseNo === activeCase ? ' selected' : ''}>${escapeHtml(caseNo)}</option>`).join('')}</select></div>` : ''}
      <header class="tcd-heading${activeCase ? '' : ' tcd-heading-only'}">
      <div class="tcd-heading-title"><span class="tcd-heading-icon material-icons-round" aria-hidden="true">account_balance_wallet</span><div><h2>รายละเอียดการโอนเงิน</h2><p>ติดตามรายการ PMC และผลการโอนเงินตามเลขที่ Case</p></div></div>
      ${activeCase ? `<div class="tcd-heading-metrics">
        <div class="tcd-metric"><span class="material-icons-round" aria-hidden="true">assignment</span><div><span>เลขที่ Case</span><strong>${escapeHtml(activeCase)}</strong></div></div>
        <div class="tcd-metric"><span class="material-icons-round" aria-hidden="true">layers</span><div><span>จำนวนรายการโอนเงิน</span><strong>${transfers.length} รายการ</strong></div></div>
        <div class="tcd-metric"><span class="material-icons-round" aria-hidden="true">payments</span><div><span>จำนวนเงิน</span><strong class="tcd-metric-money">${transfers.length ? `${money(amount)} <small>บาท</small>` : '-'}</strong></div></div>
      </div>` : ''}</header>
      ${activeCase ? group(activeCase, panelId) : '<p class="tcd-empty">ไม่พบเลขที่ Case สำหรับตรวจรายการโอนเงิน</p>'}</div>`;
  }

  document.addEventListener('claimagent:record-detail-opened', event => {
    const payload = event.detail && event.detail.payload;
    if (!payload) return;
    const selected = (payload.info || []).find(item => item.label === 'เลขที่ Case')?.value;
    const fromTable = (payload.claimTable || []).map(item => item.caseNo);
    recordCases = caseList([selected, ...fromTable]);
    recordSelectedCase = recordCases.includes(String(selected || '').trim().toUpperCase()) ? String(selected).trim().toUpperCase() : recordCases[0] || '';
    render('crdTabTransferDetails', recordCases, recordSelectedCase);
  });

  document.addEventListener('claimagent:transfer-detail-opened', event => {
    const row = event.detail && event.detail.row;
    if (!row || row.transferMode === 'hospital') { trackingCases = []; trackingSelectedCase = ''; return; }
    const claims = Array.isArray(row.claims) && row.claims.length ? row.claims : [{
      caseNo: row.caseNo || `CC${String(row.claimNo || '').replace(/\D/g, '').slice(-8)}-01`
    }];
    trackingCases = caseList(claims.map(item => item.caseNo));
    trackingSelectedCase = trackingCases.includes(String(row.dashboardSelectedCase || '').trim().toUpperCase())
      ? String(row.dashboardSelectedCase).trim().toUpperCase() : trackingCases[0] || '';
    render('tdrPanelTransferDetails', trackingCases, trackingSelectedCase);
  });

  document.addEventListener('change', event => {
    const select = event.target.closest('.tcd-case-select');
    if (!select) return;
    const panelId = select.dataset.panelId;
    const cases = panelId === 'crdTabTransferDetails' ? recordCases : panelId === 'tdrPanelTransferDetails' ? trackingCases : [];
    if (!cases.includes(select.value)) return;
    if (panelId === 'crdTabTransferDetails') recordSelectedCase = select.value;
    if (panelId === 'tdrPanelTransferDetails') trackingSelectedCase = select.value;
    render(panelId, cases, select.value);
  });

  document.addEventListener('click', event => {
    const button = event.target.closest('.tcd-expand');
    if (!button) return;
    const row = byId(button.getAttribute('aria-controls'));
    if (!row) return;
    const open = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(open));
    button.querySelector('.tcd-expand-label').textContent = open ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียด';
    button.setAttribute('aria-label', button.getAttribute('aria-label').replace(/^(ดู|ซ่อน)/, open ? 'ซ่อน' : 'ดู'));
    button.closest('.tcd-main-row').classList.toggle('is-open', open);
    row.hidden = !open;
  });

  // Refresh session-owned transfer rows when the user returns to this tab.
  document.addEventListener('click', event => {
    if (event.target.closest('#crdTabButtonTransferDetails')) render('crdTabTransferDetails', recordCases, recordSelectedCase);
    if (event.target.closest('#tdrTabTransferDetails')) render('tdrPanelTransferDetails', trackingCases, trackingSelectedCase);
  });
  document.addEventListener('focusin', event => {
    if (event.target.id === 'crdTabButtonTransferDetails') render('crdTabTransferDetails', recordCases, recordSelectedCase);
    if (event.target.id === 'tdrTabTransferDetails') render('tdrPanelTransferDetails', trackingCases, trackingSelectedCase);
  });

  const recordTabs = document.querySelector('#claimRecordPhDetailPage .crd-tabs');
  recordTabs?.addEventListener('keydown', event => {
    const current = event.target.closest('[data-crd-tab]');
    if (!current || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const tabs = [...recordTabs.querySelectorAll('[data-crd-tab]:not([hidden])')];
    const index = tabs.indexOf(current);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    event.preventDefault();
    window.switchClaimRecordDetailTab(tabs[next].dataset.crdTab);
    tabs[next].focus();
  });
})();
