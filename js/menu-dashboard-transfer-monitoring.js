/* Dashboard > โอนเงินเคลมลูกค้า: isolated, read-only single-file prototype. */
(function () {
  'use strict';
  const button = document.getElementById('submenuTransferMonitoring');
  const page = document.getElementById('transferMonitoringPage');
  const frame = document.getElementById('transferMonitoringFrame');
  if (!button || !page || !frame) return;
  let dashboardDetailOpen = false;
  window.dashboardTransferRows = [];
  const bangkokDate = value => {
    const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    return match ? `${match[3]}/${match[2]}/${Number(match[1]) + 543}` : '-';
  };
  const bangkokDateTime = (value, timeValue) => {
    const date = bangkokDate(value);
    const time = String(timeValue || '').trim();
    return date !== '-' && /^\d{2}:\d{2}:\d{2}$/.test(time) ? `${date} ${time}` : date;
  };
  function mapTransfer(record) {
    const statusKey = { failed: 'fail', progress: 'processing', pending: 'pending', success: 'success' }[record.status] || 'pending';
    const status = { fail: 'โอนไม่สำเร็จ', processing: 'ระหว่างโอนเงิน', pending: 'รอโอนเงิน', success: 'โอนสำเร็จ' }[statusKey];
    return {
      refNo: record.id,
      claimNo: record.cases[0]?.cl || '-',
      caseNo: record.cases[0]?.case || '-',
      claims: record.cases.map(item => ({ claimNo: item.cl, caseNo: item.case, insured: record.recipient, amount: item.amount, product: record.product })),
      product: record.product,
      claimType: record.claimType,
      insured: record.recipient,
      payee: record.recipient,
      bank: record.bank,
      account: record.account,
      branch: record.branchName || record.branchId || '-',
      created: bangkokDate(record.claimDate),
      notifyDate: bangkokDateTime(record.date, record.transactionTime),
      transferDate: bangkokDateTime(record.completedAt, record.completedTime),
      amount: record.amount,
      status, statusKey, statusFilter: statusKey,
      failureReason: record.reason || '',
      bankResponse: statusKey === 'success' ? 'IC000 Payment is Executed Successfully' : statusKey === 'fail' ? record.reason || '' : '',
      transferKind: 'ทั่วไป',
      transferMode: 'customer',
      dashboardSource: true,
      canEdit: false,
      canPay: false
    };
  }
  function openDashboardDetail(message) {
    if (typeof message.transferId !== 'string' || typeof window.openTransferTrackingDetail !== 'function') return;
    const record = message.record;
    const related = Array.isArray(message.related) ? message.related : [];
    const selectedCase = typeof message.caseNo === 'string' ? message.caseNo : '';
    if (!record || record.id !== message.transferId || !Array.isArray(record.cases) || !record.cases.length || selectedCase && !record.cases.some(item => item.case === selectedCase)) return;
    const relatedCases = new Set(selectedCase ? [selectedCase] : record.cases.map(item => item.case));
    window.dashboardTransferRows = related.filter(item => Array.isArray(item.cases) && item.cases.some(part => relatedCases.has(part.case)))
      .map(mapTransfer);
    if (!window.dashboardTransferRows.some(item => item.refNo === record.id)) window.dashboardTransferRows.push(mapTransfer(record));
    const row = mapTransfer(record);
    if (selectedCase) {
      const selectedClaim = row.claims.find(item => item.caseNo === selectedCase);
      row.claims = [selectedClaim];
      row.claimNo = selectedClaim.claimNo;
      row.caseNo = selectedCase;
      row.dashboardSelectedCase = selectedCase;
    }
    page.classList.add('hidden');
    window.openTransferTrackingDetail(row);
    const detailPage = document.getElementById('transferClaimDetailPage');
    const breadcrumb = detailPage?.querySelector('.tdr-page-title p');
    if (breadcrumb) breadcrumb.textContent = 'Dashboard / โอนเงินเคลมลูกค้า / รายละเอียดการแจ้งเคลม';
    const subtitle = document.getElementById('pageSubtitle');
    if (subtitle) subtitle.textContent = 'Dashboard / โอนเงินเคลมลูกค้า / รายละเอียดการแจ้งเคลม';
    const back = detailPage?.querySelector('.tdr-back-btn');
    if (back) back.innerHTML = '<span class="material-icons-round" aria-hidden="true">arrow_back</span>กลับหน้าโอนเงินเคลมลูกค้า';
    document.getElementById('tdrTabTransferDetails')?.click();
  }
  function showTransferMonitoringPage() {
    dashboardDetailOpen = false;
    if (typeof hideAllPages === 'function') hideAllPages('transferMonitoringPage');
    document.querySelectorAll('main .page, #monitorPage, #detailPage, #claimMonitorPage').forEach(function (other) {
      if (other !== page) {
        other.classList.add('hidden');
        other.style.removeProperty('display');
      }
    });
    page.classList.remove('hidden');
    if (!frame.src) frame.src = 'transfer-monitoring-prototype.html?v=865';
    document.querySelectorAll('aside button[id^="menu"], aside button[id^="submenu"]').forEach(function (item) {
      item.classList.remove('bg-white/15', 'font-bold', 'text-white');
      item.removeAttribute('aria-current');
    });
    button.classList.add('bg-white/15', 'font-bold', 'text-white');
    button.setAttribute('aria-current', 'page');
    document.getElementById('dashboardSubmenu')?.classList.remove('hidden');
    document.getElementById('menuDashboard')?.setAttribute('aria-expanded', 'true');
    const title = document.getElementById('pageTitle');
    const subtitle = document.getElementById('pageSubtitle');
    if (title) title.textContent = 'โอนเงินเคลมลูกค้า';
    if (subtitle) subtitle.textContent = 'Dashboard / โอนเงินเคลมลูกค้า';
    document.title = 'โอนเงินเคลมลูกค้า — ClaimAgent';
    window.scrollTo({top: 0, behavior: 'auto'});
  }
  button.addEventListener('click', showTransferMonitoringPage);
  document.addEventListener('claimagent:transfer-detail-opened', event => {
    dashboardDetailOpen = event.detail?.row?.dashboardSource === true;
  });
  document.querySelector('#transferClaimDetailPage .tdr-back-btn')?.addEventListener('click', event => {
    if (!dashboardDetailOpen) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    showTransferMonitoringPage();
  }, true);
  window.addEventListener('message', function (event) {
    if (event.source !== frame.contentWindow || !event.data) return;
    if (event.data.type === 'claim-transfer-height') {
      frame.style.height = Math.max(700, Math.min(5000, Number(event.data.height) || 1600)) + 'px';
    } else if (event.data.type === 'claim-transfer-open-detail') {
      openDashboardDetail(event.data);
    }
  });
  window.showTransferMonitoringPage = showTransferMonitoringPage;
})();
