/* Routes the four Fund Management Preview demo pages into the main navigation. */
(function () {
  'use strict';
  var routes = {
    submenuBillingTrackingDashboard: { view: 'dashboard', title: 'ติดตามการวางบิล', parent: 'menuDashboard', group: 'dashboardSubmenu' },
    submenuClaimTrackingDashboard: { view: 'claim_tracking', title: 'ติดตามเคลม', parent: 'menuDashboard', group: 'dashboardSubmenu' },
    submenuExcessRecord: { view: 'excess_record', title: 'บันทึกส่วนเกิน', parent: 'menuClaimMoneyManagement', group: 'claimMoneyManagementSubmenu' },
    submenuExcessApproval: { view: 'excess_approval', title: 'อนุมัติส่วนเกิน', parent: 'menuClaimMoneyManagement', group: 'claimMoneyManagementSubmenu', account: 'claim' }
  };
  var page = document.getElementById('fundPreviewMovedPage');
  var frame = document.getElementById('fundPreviewMovedFrame');
  function byId(id) { return document.getElementById(id); }
  function sizeApprovalViewport() {
    if (!frame || frame.dataset.viewportScroll !== 'approval') return;
    var topbar = document.querySelector('.topbar-shell');
    var visibleTop = Math.max(frame.getBoundingClientRect().top, topbar ? topbar.getBoundingClientRect().bottom : 0);
    frame.style.height = Math.max(320, Math.floor(window.innerHeight - visibleTop)) + 'px';
  }
  function setActive(id) {
    Object.keys(routes).forEach(function (key) {
      var button = byId(key);
      if (!button) return;
      button.classList.toggle('bg-white/15', key === id);
      button.classList.toggle('font-bold', key === id);
      button.classList.toggle('text-white', key === id);
      button.classList.toggle('font-semibold', key !== id);
      button.classList.toggle('text-white/75', key !== id);
      if (key === id) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
  }
  function open(id) {
    var route = routes[id];
    if (!route || !page || !frame) return;
    if (typeof window.claimMoneyShowPage === 'function') window.claimMoneyShowPage('fundPreviewMovedPage', route.title, (route.group === 'dashboardSubmenu' ? 'Dashboard' : 'จัดการเงินเคลม') + ' / ' + route.title);
    else {
      document.querySelectorAll('main .page').forEach(function (node) { node.classList.add('hidden'); });
      page.classList.remove('hidden');
      byId('pageTitle').textContent = route.title;
      byId('pageSubtitle').textContent = (route.group === 'dashboardSubmenu' ? 'Dashboard' : 'จัดการเงินเคลม') + ' / ' + route.title;
    }
    var parent = byId(route.parent);
    var group = byId(route.group);
    group && group.classList.remove('hidden');
    parent && parent.setAttribute('aria-expanded', 'true');
    var arrow = byId(route.parent === 'menuDashboard' ? 'dashboardSubmenuArrow' : 'claimMoneyManagementArrow');
    if (arrow) arrow.textContent = 'expand_less';
    document.querySelectorAll('aside button[id^="menu"], aside button[id^="submenu"]').forEach(function (button) {
      if (button.id !== id) button.classList.remove('bg-white/15', 'font-bold', 'text-white');
    });
    setActive(id);
    var approvalViewport = id === 'submenuExcessApproval';
    frame.dataset.viewportScroll = approvalViewport ? 'approval' : '';
    frame.style.minHeight = approvalViewport ? '0' : '';
    if (approvalViewport) sizeApprovalViewport();
    var url = 'fund-management-preview/index.html?embedded=1&view=' + encodeURIComponent(route.view) + (route.account ? '&account=' + encodeURIComponent(route.account) : '');
    if (frame.getAttribute('src') !== url) frame.setAttribute('src', url);
    document.title = route.title + ' — ClaimAgent';
  }
  window.showBillingTrackingDashboard = function () { open('submenuBillingTrackingDashboard'); };
  byId('menuDashboard').addEventListener('click', function () {
    var group = byId('dashboardSubmenu');
    var expanded = group.classList.toggle('hidden') === false;
    this.setAttribute('aria-expanded', String(expanded));
    byId('dashboardSubmenuArrow').textContent = expanded ? 'expand_less' : 'expand_more';
  });
  Object.keys(routes).forEach(function (id) {
    byId(id).addEventListener('click', function () { open(id); });
  });
  byId('submenuClaimDashboard').addEventListener('click', function () {
    setActive('');
    window.showClaimTrackingDashboard && window.showClaimTrackingDashboard();
  });
  byId('submenuAgentDashboard').addEventListener('click', function () {
    setActive('');
    window.showAgentTrackingDashboard && window.showAgentTrackingDashboard();
  });
  document.querySelectorAll('aside button[id^="menu"], aside button[id^="submenu"]').forEach(function (button) {
    if (routes[button.id] || button.id === 'menuDashboard') return;
    button.addEventListener('click', function () { setActive(''); });
  });
  frame.addEventListener('load', function () {
    try {
      var doc = frame.contentDocument;
      function resize() {
        if (frame.dataset.viewportScroll === 'approval') { sizeApprovalViewport(); return; }
        frame.style.height = Math.max(950, doc.documentElement.scrollHeight, doc.body.scrollHeight) + 'px';
      }
      resize();
      if (frame._sizeObserver) frame._sizeObserver.disconnect();
      frame._sizeObserver = new ResizeObserver(resize);
      frame._sizeObserver.observe(doc.body);
    } catch (_) { frame.style.height = '1200px'; }
  });
  window.addEventListener('resize', sizeApprovalViewport);
})();
