/* Dashboard > โอนเงินเคลมลูกค้า: isolated, read-only single-file prototype. */
(function () {
  'use strict';
  const button = document.getElementById('submenuTransferMonitoring');
  const page = document.getElementById('transferMonitoringPage');
  const frame = document.getElementById('transferMonitoringFrame');
  if (!button || !page || !frame) return;
  function showTransferMonitoringPage() {
    if (typeof hideAllPages === 'function') hideAllPages('transferMonitoringPage');
    document.querySelectorAll('main .page, #monitorPage, #detailPage, #claimMonitorPage').forEach(function (other) {
      if (other !== page) {
        other.classList.add('hidden');
        other.style.removeProperty('display');
      }
    });
    page.classList.remove('hidden');
    if (!frame.src) frame.src = 'transfer-monitoring-prototype.html?v=800';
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
  window.addEventListener('message', function (event) {
    if (event.source !== frame.contentWindow || !event.data || event.data.type !== 'claim-transfer-height') return;
    frame.style.height = Math.max(700, Math.min(5000, Number(event.data.height) || 1600)) + 'px';
  });
  window.showTransferMonitoringPage = showTransferMonitoringPage;
})();
