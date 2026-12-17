/* Standalone Fund Management V3 review prototype; no ClaimAgent Project wiring. */
(function () {
  'use strict';
  var model = window.ClaimAgentFundTrackingData;
  if (!model) return;
  var centralRoles = ['clag_claim','clag_fund','clag_admin'];
  var demoAccounts = [
    { id:'fund', role:'clag_fund', personId:'U001', label:'กองทุนส่วนกลาง · clag_fund' },
    { id:'claim', role:'clag_claim', personId:'U001', label:'ทีมเคลมส่วนกลาง · clag_claim' },
    { id:'admin', role:'clag_admin', personId:'U001', label:'ผู้ดูแลส่วนกลาง · clag_admin' },
    { id:'user-napa', role:'clag_user', personId:'U001', label:'EMP001 – นภา วัฒนกุล · พนักงาน' },
    { id:'user-manee', role:'clag_user', personId:'U003', label:'EMP003 – มณี ศิริพงศ์ · พนักงาน' },
    { id:'supervisor-napa', role:'clag_supervisor', personId:'U001', label:'EMP001 – นภา วัฒนกุล · หัวหน้าสาขา' },
    { id:'manager-napa', role:'clag_manager', personId:'U001', label:'EMP001 – นภา วัฒนกุล · ผู้จัดการสาขา' }
  ];
  var storageKey = 'claimagent-fund-v3-review-claims';
  var elKey = 'claimagent-fund-v4-review-el';
  var state = { accountId: 'fund', role: 'clag_fund', personId: 'U001', branch: 'all', ownerFilter: 'all', type: 'all', query: '', dateRange: 'day', dateStart: '', dateEnd: '', treatmentType: 'all', trackingStatus: 'all', page: 'dashboard', metric: '', drillBranch: '', drillOwner: '', branchSort: null, branchPage: 1, branchPageSize: 10, dashboardBranchPageSize: 50, branchPageKey: '', elView: '', elBranch: '', selected: new Set(), modal: null, toast: '' };
  var mobileNavigation = window.matchMedia('(max-width:850px)');
  var fundDisclosure = document.querySelector('.review-fund-disclosure');
  function syncNavigationViewport() { fundDisclosure.open = !mobileNavigation.matches; }
  syncNavigationViewport();
  mobileNavigation.addEventListener('change', syncNavigationViewport);
  var branchMenu = [
    ['dashboard','ภาพรวมสาขา','dashboard',''],
    ['claim_tracking','ติดตามเคลม','assignment',''],
    ['customer_dashboard','ภาพรวมเคลมลูกค้า','person','เคลมลูกค้า'],
    ['customer_pending','คงค้างวางบิล','receipt_long','เคลมลูกค้า'],
    ['customer_reject','คงค้างแก้ไข (Reject)','report_problem','เคลมลูกค้า'],
    ['customer_history','ประวัติการวางบิล','history','เคลมลูกค้า'],
    ['hospital_dashboard','ภาพรวมเคลมโรงพยาบาล','local_hospital','เคลมโรงพยาบาล'],
    ['hospital_waiting','คงค้างจ่ายโรงพยาบาล','payments','เคลมโรงพยาบาล'],
    ['hospital_pending','คงค้างวางบิลบริษัทประกัน','receipt_long','เคลมโรงพยาบาล'],
    ['hospital_reject','คงค้างแก้ไข (Reject)','report_problem','เคลมโรงพยาบาล'],
    ['hospital_history','ประวัติการวางบิล','history','เคลมโรงพยาบาล'],
    ['el','บันทึก Error Loss','edit_note',''],
    ['fund_billing','ตั้งเบิกกองทุน','receipt_long',''],
    ['excess_record','บันทึกส่วนเกิน','edit_note','']
  ];
  var centralMenu = [
    ['dashboard','ติดตามการวางบิล','dashboard',''],
    ['claim_tracking','ติดตามเคลม','assignment',''],
    ['customer_dashboard','ภาพรวมเคลมลูกค้า','person','ติดตามรายสาขา'],
    ['hospital_dashboard','ภาพรวมเคลมโรงพยาบาล','local_hospital','ติดตามรายสาขา'],
    ['fund_billing','ตั้งเบิกกองทุน','receipt_long',''],
    ['excess_record','บันทึกส่วนเกิน','edit_note',''],
    ['excess_approval','อนุมัติส่วนเกิน','approval','']
  ];
  var urlParams = new URLSearchParams(window.location.search);
  var initialAccount = demoAccounts.find(function (account) { return account.id === urlParams.get('account'); });
  if (initialAccount) { state.accountId = initialAccount.id; state.role = initialAccount.role; state.personId = initialAccount.personId; }
  var initialView = urlParams.get('view');
  if (['dashboard','customer_dashboard','hospital_dashboard','claim_tracking','excess_record','excess_approval'].indexOf(initialView) !== -1) state.page = initialView;
  if (['day','week','month','all','custom'].indexOf(urlParams.get('range')) !== -1) state.dateRange = urlParams.get('range');
  if (state.dateRange === 'custom' && /^\d{4}-\d{2}-\d{2}$/.test(urlParams.get('from') || '') && /^\d{4}-\d{2}-\d{2}$/.test(urlParams.get('to') || '') && urlParams.get('from') <= urlParams.get('to')) { state.dateStart = urlParams.get('from'); state.dateEnd = urlParams.get('to'); }
  else if (state.dateRange === 'custom') state.dateRange = 'day';
  state.branch = centralRoles.indexOf(state.role) !== -1 ? 'all' : (model.people.find(function (p) { return p.id === state.personId; }) || model.people[0]).branch;
  state.ownerFilter = state.role === 'clag_user' ? state.personId : 'all';
  var metricKeys = ['paid','pending','reject','sent','hospitalWaiting','el'];
  if (metricKeys.indexOf(urlParams.get('metric')) !== -1) {
    state.metric = urlParams.get('metric');
    var requestedBranch = urlParams.get('branch');
    var requestedOwner = urlParams.get('owner');
    if (requestedBranch && (centralRoles.indexOf(state.role) !== -1 ? model.branches.indexOf(requestedBranch) !== -1 : requestedBranch === state.branch)) state.branch = requestedBranch;
    if (requestedOwner && model.people.some(function (p) { return p.id === requestedOwner && (centralRoles.indexOf(state.role) !== -1 || p.branch === state.branch) && (state.role !== 'clag_user' || p.id === state.personId); })) state.ownerFilter = requestedOwner;
    if (urlParams.get('type') === 'customer' || urlParams.get('type') === 'hospital') state.type = urlParams.get('type');
    state.query = urlParams.get('q') || '';
  }
  function appliedFilters() { return { branch: state.branch, ownerFilter: state.ownerFilter, type: state.type, query: state.query, dateRange: state.dateRange, dateStart: state.dateStart, dateEnd: state.dateEnd, treatmentType: state.treatmentType, trackingStatus: state.trackingStatus }; }
  state.filterDraft = appliedFilters();
  function byId(id) { return document.getElementById(id); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (x) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]; }); }
  function money(satang) { return (satang / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function count(n) { return Number(n).toLocaleString('en-US'); }
  function claimDateDisplay(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (match) return match[3] + '/' + match[2] + '/' + (Number(match[1]) + 543);
    match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(value || ''));
    if (match) return match[1] + '/' + match[2] + '/' + (Number(match[3]) < 2400 ? Number(match[3]) + 543 : match[3]);
    return value || '—';
  }
  function today() { return new Date(Date.now() + 7 * 3600000).toISOString().slice(0,10); }
  function person() { return model.people.find(function (p) { return p.id === state.personId; }) || model.people[0]; }
  function employeeLabel(employee) { return employee ? employee.employeeCode + ' – ' + employee.name : '—'; }
  function employeeById(id) { return model.people.find(function (p) { return p.id === id; }); }
  function authorLabel(entry) { var employee = employeeById(entry.authorId) || model.people.find(function (p) { return p.name === entry.author || p.name.split(' ')[0] === entry.author; }); return employee ? employeeLabel(employee) : entry.author || '—'; }
  function central() { return centralRoles.indexOf(state.role) !== -1; }
  function menu() { return central() ? centralMenu.filter(function (item) { return item[0] !== 'excess_approval' || state.role === 'clag_claim'; }) : branchMenu; }
  function load(key, fallback) { try { var v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : fallback; } catch (_) { return fallback; } }
  function validClaims(value) { return Array.isArray(value) && value.length >= 12 && value.every(function (r) { return typeof r.id === 'string' && Number.isSafeInteger(r.amountSatang) && Array.isArray(r.history); }) && new Set(value.map(function (r) { return r.id; })).size === value.length; }
  var claimDefaults = model.createClaims().concat(model.createDashboardClaims());
  var trackingClaims = model.createTrackingClaims();
  function completeClaimDetails(row) {
    var defaults = claimDefaults.find(function (item) { return item.id === row.id; });
    if (!defaults) return row;
    var completed = Object.assign({}, row);
    ['cc','cases','hospitalName','insuredName','productCode','accountNumber','department','approvedSatang','insuranceReceivedSatang','createdBy','approvedBy','approverCode','approverPosition','approverBranch','reviewApprovedBy','reviewApproverCode','reviewApproverPosition','reviewApproverBranch','paymentRef','documentRef','paymentReason','claimDate','approvalDate','insurerName','claimStatus','latestTransferSatang','billingApprovedSatang','inFlightBillingSatang','paAppStatus','cancelled','refundStatus','insuranceStatus','attachments'].forEach(function (key) {
      if (completed[key] == null || completed[key] === '') completed[key] = defaults[key];
    });
    return completed;
  }
  var storedClaims = load(storageKey, null);
  function currentBranch(name) { return ({'กรุงเทพฯ':'กรุงเทพมหานคร','รังสิต':'ปทุมธานี'})[name] || name; }
  var claims = validClaims(storedClaims) ? storedClaims.map(function (row) { var completed = completeClaimDetails(row); completed.branch = currentBranch(completed.branch); completed.approverBranch = currentBranch(completed.approverBranch); completed.reviewApproverBranch = currentBranch(completed.reviewApproverBranch); return completed; }) : claimDefaults;
  var existingClaimIds = new Set(claims.map(function (row) { return row.id; }));
  claimDefaults.forEach(function (row) { if (!existingClaimIds.has(row.id)) claims.push(row); });
  var earlierEl = load('claimagent-fund-v3-review-el', null);
  var el = load(elKey, earlierEl && earlierEl.length ? earlierEl : model.createEl()).map(function (entry) { return Object.assign({}, entry, { branch: currentBranch(entry.branch) }); });
  function save() { try { localStorage.setItem(storageKey, JSON.stringify(claims)); localStorage.setItem(elKey, JSON.stringify(el)); } catch (_) { toast('บันทึกข้อมูลในเบราว์เซอร์ไม่ได้ การเปลี่ยนแปลงจะอยู่จนกว่าจะปิดหน้านี้'); } }
  function toast(message) { state.toast = message; var node = byId('fmToast'); if (node) { node.textContent = message; node.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(function () { node.hidden = true; state.toast = ''; }, 4000); } }
  function authorized() { return model.scope(claims, state.role, person()); }
  function dateDashboard() { return state.page === 'customer_dashboard' || state.page === 'hospital_dashboard'; }
  function allBranchesOverview() { return central() && state.page === 'dashboard'; }
  function hasDateRange() { return dateDashboard() || state.page === 'dashboard'; }
  function dateRangeWithoutSearch() { return dateDashboard() || allBranchesOverview(); }
  function dateRangeStart() {
    var value=today(),parts=value.split('-').map(Number),date=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
    if(state.dateRange==='week')date.setUTCDate(date.getUTCDate()-6);
    if(state.dateRange==='month')date.setUTCDate(date.getUTCDate()-29);
    return state.dateRange==='all'?'':state.dateRange==='custom'?state.dateStart:date.toISOString().slice(0,10);
  }
  function dateRangeText() { return state.dateRange === 'custom' ? 'ระบุช่วง ' + state.dateStart.split('-').reverse().join('/') + ' ถึง ' + state.dateEnd.split('-').reverse().join('/') : ({day:'รายวัน',week:'รายสัปดาห์',month:'รายเดือน',all:'ทั้งหมด'})[state.dateRange]; }
  function filtered() {
    var q = state.query.trim().toLowerCase();
    return authorized().filter(function (r) {
      var owner = model.people.find(function (p) { return p.id === r.owner; });
      return (state.branch === 'all' || r.branch === state.branch) && (state.ownerFilter === 'all' || r.owner === state.ownerFilter) && (state.page === 'dashboard' || state.type === 'all' || r.type === state.type) &&
        (!q || [r.id,r.hospital,r.branch,owner && owner.name,owner && owner.employeeCode].some(function (value) { return String(value || '').toLowerCase().indexOf(q) >= 0; }));
    });
  }
  function pageRows() {
    if (state.page === 'claim_tracking') return trackingClaims.filter(function (row) {
      var q = state.query.trim().toLowerCase();
      var owner = employeeById(row.owner);
      return (central() || (state.role === 'clag_user' ? row.owner === person().id : row.branch === person().branch)) &&
        (state.branch === 'all' || row.branch === state.branch) &&
        (state.ownerFilter === 'all' || row.owner === state.ownerFilter) &&
        (state.type === 'all' || row.type === state.type) &&
        (state.treatmentType === 'all' || row.treatmentType === state.treatmentType) &&
        (state.trackingStatus === 'all' || row.status === state.trackingStatus) &&
        (!q || [row.id,row.insuredName,row.hospitalName,row.branch,owner && owner.name,owner && owner.employeeCode].some(function (value) { return String(value || '').toLowerCase().indexOf(q) !== -1; }));
    });
    var rows = filtered();
    if(hasDateRange()&&state.dateRange!=='all'){
      var start=dateRangeStart(),end=state.dateRange==='custom'?state.dateEnd:today();
      rows=rows.filter(function(r){return (!dateDashboard()||r.payment==='paid')&&r.claimDate&&r.claimDate>=start&&r.claimDate<=end;});
    }
    if (state.page.indexOf('customer_') === 0) return rows.filter(function (r) { return r.type === 'customer'; });
    if (state.page.indexOf('hospital_') === 0) return rows.filter(function (r) { return r.type === 'hospital'; });
    return rows;
  }
  function scopedEl() {
    var allowedClaims = new Map(authorized().map(function (r) { return [r.id,r]; }));
    var q = state.query.trim().toLowerCase();
    return el.filter(function (x) {
      var claim = allowedClaims.get(x.claimId), owner = employeeById(x.owner);
      return claim && (state.branch === 'all' || x.branch === state.branch) && (state.ownerFilter === 'all' || x.owner === state.ownerFilter) && (state.type === 'all' || x.type === state.type) &&
        (!q || [x.claimId,x.reason,x.category,x.branch,claim.hospital,owner && owner.employeeCode,owner && owner.name,authorLabel(x)].some(function (value) { return String(value || '').toLowerCase().indexOf(q) >= 0; }));
    });
  }
  function elForRows(rows) {
    var ids = new Set(rows.map(function (r) { return r.id; }));
    return el.filter(function (x) { return ids.has(x.claimId); });
  }
  function elPair(rows) {
    var entries = elForRows(rows);
    return { itemCount: entries.length, totalAmountSatang: entries.reduce(function (n,x) { return n + x.amountSatang; },0) };
  }
  function icon(name) { return '<span class="material-icons-round" aria-hidden="true">' + name + '</span>'; }
  function metricUrl(metric) {
    var url = new URL('index.html', window.location.href);
    url.searchParams.set('account', state.accountId);
    url.searchParams.set('view', state.page.indexOf('customer_') === 0 ? 'customer_dashboard' : state.page.indexOf('hospital_') === 0 ? 'hospital_dashboard' : 'dashboard');
    url.searchParams.set('metric', metric);
    if(hasDateRange())url.searchParams.set('range',state.dateRange);
    var branch = state.drillBranch || state.branch;
    var owner = state.drillOwner || state.ownerFilter;
    if (branch !== 'all') url.searchParams.set('branch', branch);
    if (owner !== 'all') url.searchParams.set('owner', owner);
    if (state.type !== 'all') url.searchParams.set('type', state.type);
    if (state.query) url.searchParams.set('q', state.query);
    return url.href;
  }
  function renderMenu() {
    var visible = menu().filter(function (item) { return !(central() && item[0].endsWith('_dashboard')) && (item[0] === 'dashboard' || item[0] === 'claim_tracking' || item[0].endsWith('_dashboard') || item[0] === 'el' || item[0] === 'fund_billing' || item[0].indexOf('excess_') === 0); });
    byId('fundTrackingMenu').innerHTML = '<div class="fm-nav-heading">' + (central() ? 'ส่วนกลาง · ทุกสาขา' : 'สาขา · ตามสิทธิ์ผู้ใช้งาน') + '</div>' + visible.map(function (item) {
      var category = item[0].endsWith('_dashboard');
      var active = category ? state.page.indexOf(item[0].split('_')[0] + '_') === 0 : state.page === item[0];
      var label = category ? 'Dashboard ' + (item[0] === 'customer_dashboard' ? 'เคลมลูกค้า' : 'เคลมโรงพยาบาล') : item[1];
      var classes = 'fm-nav-item' + (active ? ' is-active' : '');
      return '<button type="button" class="' + classes + '" data-page="' + item[0] + '">' + icon(item[2]) + '<span>' + esc(label) + '</span></button>';
    }).join('');
  }
  function detailTabs() {
    if (state.metric || (central() && dateDashboard())) return '';
    var group = state.page.indexOf('customer_') === 0 ? 'customer_' : state.page.indexOf('hospital_') === 0 ? 'hospital_' : '';
    if (!group) return '';
    var pages = menu().filter(function (item) { return item[0].indexOf(group) === 0; });
    return '<nav class="fm-detail-tabs" aria-label="รายละเอียด' + (group === 'customer_' ? 'เคลมลูกค้า' : 'เคลมโรงพยาบาล') + '">' + pages.map(function (item) { return '<button type="button" class="fm-detail-tab' + (state.page === item[0] ? ' is-active' : '') + '" data-page="' + item[0] + '"' + (state.page === item[0] ? ' aria-current="page"' : '') + '>' + icon(item[2]) + '<span>' + esc(item[1]) + '</span></button>'; }).join('') + '</nav>';
  }
  function renderAccountSwitcher() {
    var groups = [['ส่วนกลาง',demoAccounts.slice(0,3)],['สาขา',demoAccounts.slice(3)]];
    byId('fmDemoAccount').innerHTML = groups.map(function (group) { return '<optgroup label="' + group[0] + '">' + group[1].map(function (account) { return '<option value="' + account.id + '">' + esc(account.label) + '</option>'; }).join('') + '</optgroup>'; }).join('');
    byId('fmDemoAccount').value = state.accountId;
  }
  function options(values, chosen) { return values.map(function (pair) { return '<option value="' + esc(pair[0]) + '"' + (pair[0] === chosen ? ' selected' : '') + '>' + esc(pair[1]) + '</option>'; }).join(''); }
  function filters() {
    function label(title, symbol) { return '<span class="fm-label-title">' + icon(symbol) + '<span>' + title + '</span></span>'; }
    var draft = state.filterDraft;
    var allowedBranches = central() ? model.branches : [person().branch];
    var branchValues = central() ? [['all',state.page === 'dashboard' ? 'ทั้งหมด' : 'ทุกสาขา']] : [];
    branchValues = branchValues.concat(allowedBranches.map(function (b) { return [b,b]; }));
    var employees = model.people.filter(function (p) { return (central() || p.branch === person().branch) && (draft.branch === 'all' || p.branch === draft.branch) && (state.role !== 'clag_user' || p.id === person().id); });
    var employeeValues = state.role === 'clag_user' ? [] : [['all',state.page === 'dashboard' ? 'ทั้งหมด' : 'พนักงานทั้งหมด']];
    employeeValues = employeeValues.concat(employees.map(function (p) { return [p.id,employeeLabel(p)]; }));
    var scopeHint = central() ? 'สิทธิ์ส่วนกลาง · เข้าถึงทุกคน ทุกสาขา' : state.role === 'clag_user' ? 'แสดงเฉพาะรายการของบัญชีนี้' : 'สิทธิ์สาขา · แสดงทุกคนในสาขาของบัญชีนี้';
    return '<section class="fm-filter-section"><div class="fm-filter-title"><strong>' + icon('filter_alt') + 'ตัวกรองข้อมูล</strong></div><div class="fm-filters' + (state.page !== 'claim_tracking' && state.page !== 'el' ? ' fm-no-type' : '') + (state.page === 'claim_tracking' ? ' fm-tracking-filters' : '') + (hasDateRange()?' fm-date-filter':'') + (allBranchesOverview()?' fm-overview-range':'') + (state.page === 'dashboard' && draft.dateRange === 'custom' ? ' fm-has-custom-range' : '') + '">' +
      '<label>' + label('สาขา','place') + '<select id="fmBranch"' + (central() ? '' : ' disabled') + '>' + options(branchValues, draft.branch) + '</select></label>' +
      '<label>' + label('พนักงาน','person_outline') + '<select id="fmPerson"' + (state.role === 'clag_user' ? ' disabled' : '') + '>' + options(employeeValues, draft.ownerFilter) + '</select></label>' +
      (state.page === 'dashboard' ? '' : '<label' + (state.page !== 'claim_tracking' && state.page !== 'el' ? ' class="fm-type-hidden"' : '') + '>' + label('ประเภทเคลม','layers') + '<select id="fmType">' + options([['all','ทั้งหมด'],['customer','เคลมลูกค้า'],['hospital','เคลมโรงพยาบาล']],draft.type) + '</select></label>') +
      (state.page === 'claim_tracking' ? '<label>' + label('ประเภทการเข้ารักษา','medical_services') + '<select id="fmTreatmentType">' + options([['all','ทั้งหมด'],['OPD','OPD'],['IPD','IPD'],['DayCaseSurgery','DayCaseSurgery']],draft.treatmentType) + '</select></label><label>' + label('สถานะเคลม','pending_actions') + '<select id="fmTrackingStatus">' + options([['all','ทั้งหมด'],['สร้างเคลม','สร้างเคลม'],['รอตรวจสอบข้อมูล','รอตรวจสอบข้อมูล'],['รอเอกสาร','รอเอกสาร'],['รอพิจารณา','รอพิจารณา']],draft.trackingStatus) + '</select></label>' : '') +
      (hasDateRange()?'<label>' + label('ช่วงวันที่','calendar_today') + '<select id="fmDateRange">' + options([['day','รายวัน'],['week','รายสัปดาห์'],['month','รายเดือน']].concat(state.page === 'dashboard' ? [['custom','ระบุช่วง']] : [['all','ทั้งหมด']]),draft.dateRange) + '</select></label>':'') +
      (dateRangeWithoutSearch() ? '' : '<label>' + label('ค้นหารายการหรือสาขา','search') + '<div class="fm-search"><input id="fmSearch" type="search" value="' + esc(draft.query) + '" placeholder="ค้นหารายการหรือสาขา..."></div></label>') +
      (state.page === 'dashboard' ? '<div id="fmCustomDateRange" class="fm-custom-range"' + (draft.dateRange === 'custom' ? '' : ' hidden') + '><span class="fm-custom-range-title">' + icon('date_range') + 'ระบุช่วงวันที่</span><label>วันที่เริ่มต้น<input id="fmDateStart" type="date" value="' + esc(draft.dateStart) + '"></label><span class="fm-custom-range-separator">ถึง</span><label>วันที่สิ้นสุด<input id="fmDateEnd" type="date" value="' + esc(draft.dateEnd) + '"></label><span id="fmDateRangeError" class="fm-custom-range-error" role="alert" hidden></span></div>' : '') +
      '<div class="fm-filter-actions"><button type="button" class="fm-btn fm-primary fm-filter-search-btn" data-search>' + icon('search') + 'ค้นหา</button><button type="button" class="fm-btn fm-outline" data-clear-filters>ล้างค่า</button></div>' +
      '<div class="fm-scope-hint" role="status">' + icon('visibility') + scopeHint + ' · ' + (hasDateRange()?'ช่วงวันที่: '+dateRangeText():'ไม่จำกัดช่วงวันที่') + (urlParams.get('embedded') === '1' && state.page === 'dashboard' ? '' : ' · สลับบัญชีตัวอย่างจากแถบด้านบน') + '</div></div></section>';
  }
  function pairMarkup(stat) { return '<div class="fm-pair"><div><small>จำนวนรายการ</small><b>' + count(stat.itemCount) + '</b><small>รายการ</small></div><div><small>จำนวนเงิน</small><b>' + money(stat.totalAmountSatang) + '</b><small>บาท</small></div></div>'; }
  function kpiCard(title, stat, tone, symbol, metric) {
    var linked = Boolean(metric) && !state.metric;
    var tag = linked ? 'a' : 'div';
    return '<' + tag + (linked ? ' href="' + esc(metricUrl(metric)) + '" target="_blank" rel="noopener" data-metric-link="' + metric + '" aria-label="เปิดรายการ ' + esc(title) + ' ในแท็บใหม่"' : '') + ' class="fm-kpi ' + tone + '"><div class="fm-kpi-name"><span class="fm-kpi-icon">' + icon(symbol) + '</span><span class="fm-kpi-title">' + title + '</span></div>' + pairMarkup(stat) + (linked ? '<span class="fm-kpi-action">ดูรายการ ' + icon('open_in_new') + '</span>' : '') + '</' + tag + '>';
  }
  function kpis(rows) {
    if (state.page === 'dashboard') return billingDashboardKpis(rows);
    var m = model.metrics(rows);
    var cards = [['จ่ายเคลมแล้ว',m.paid,'success','check_circle','paid'],['คงค้างวางบิลบริษัทประกัน',m.pending,'primary billing','layers','pending'],['คงค้างแก้ไข (Reject)',m.reject,'danger','close','reject'],['วางบิลแล้ว',m.sent,'sent','description','sent']];
    if ((state.page === 'dashboard' && state.type !== 'customer') || state.page.indexOf('hospital_') === 0) cards.push(['คงค้างจ่ายโรงพยาบาล',m.hospitalWaiting,'danger hospital','local_hospital','hospitalWaiting']);
    if (state.page === 'dashboard' || state.page.endsWith('_dashboard')) {
      var centralLanding = central() && state.page === 'dashboard' && !state.drillBranch && !state.drillOwner;
      var elLabel = state.drillOwner ? 'ยอด Error Loss ของพนักงาน' : state.drillBranch ? 'ยอด Error Loss ภายในสาขา' : centralLanding ? (state.branch === 'all' && state.type === 'all' && !state.query ? 'ยอด Error Loss ทุกสาขา' : 'ยอด Error Loss ตามตัวกรอง') : state.role === 'clag_user' ? 'ยอด Error Loss ของฉัน' : central() ? 'ยอด Error Loss ตามสาขา' : 'ยอด Error Loss ภายในสาขา';
      cards.push([elLabel,elPair(rows),'el','error_outline','el']);
    }
    return '<div class="fm-kpis">' + cards.map(function (c) { return kpiCard(c[0],c[1],c[2],c[3],c[4]); }).join('') + '</div>';
  }
  function billingDashboardKpis(rows) {
    var groups = [
      { title:'คงค้างวางบิลบริษัทประกัน', tone:'billing', icon:'receipt_long', status:'pending', statusLabel:'รอวางบิล', items:[['เคลมลูกค้า','customer'],['เคลมโรงพยาบาล','hospital']] },
      { title:'คงค้างแก้ไข (Reject)', tone:'danger', icon:'report_problem', status:'reject', statusLabel:'รอแก้ไข', items:[['เคลมลูกค้า','customer'],['เคลมโรงพยาบาล','hospital']] }
    ];
    return '<div class="fm-billing-groups">' + groups.map(function (group) {
      var groupRows = rows.filter(function (r) { return r.status === group.status; });
      var groupAmount = groupRows.reduce(function (sum,row) { return sum + row.amountSatang; },0);
      return '<section class="fm-billing-group ' + group.tone + '"><div class="fm-billing-group-head"><span class="fm-billing-group-icon">' + icon(group.icon) + '</span><div class="fm-billing-group-title"><span class="fm-billing-eyebrow">ภาพรวมสถานะ</span><h2>' + group.title + '</h2></div><span class="fm-billing-status">' + group.statusLabel + '</span></div><div class="fm-billing-group-total"><div class="fm-billing-total-amount"><small>ยอดเงินรวม</small><strong>' + money(groupAmount) + '</strong><span>บาท</span></div><div class="fm-billing-total-count"><strong>' + count(groupRows.length) + '</strong><span>รายการ</span></div></div><div class="fm-billing-group-items"><p class="fm-billing-group-caption">แยกตามประเภทเคลม</p>' + group.items.map(function (item) {
        var selected = rows.filter(function (r) { return r.status === group.status && r.type === item[1]; });
        var amount = selected.reduce(function (sum, row) { return sum + row.amountSatang; }, 0);
        var key = group.status + ':' + item[1];
        return '<button type="button" class="fm-billing-group-item" data-dashboard-metric="' + key + '" aria-label="ดูรายการ ' + group.title + ' ' + item[0] + '"><span class="fm-billing-item-label">' + icon(item[1] === 'customer' ? 'person_outline' : 'local_hospital') + item[0] + '</span><span class="fm-billing-item-metrics"><strong>' + count(selected.length) + '</strong> รายการ <i aria-hidden="true">·</i> <b>' + money(amount) + '</b> บาท</span><span class="fm-billing-item-action">ดูรายการ ' + icon('arrow_forward') + '</span></button>';
      }).join('') + '</div></section>';
    }).join('') + '</div>';
  }
  function outstandingRows(rows) { return rows.filter(function (r) { return r.status === 'pending' || r.status === 'reject'; }); }
  function outstandingStat(rows) { var list = outstandingRows(rows); return { count:list.length, amount:list.reduce(function (sum,r) { return sum + r.amountSatang; },0), oldest:list.reduce(function (days,r) { return Math.max(days,Number(r.day)||0); },0) }; }
  function dashboardSummaryTable(rows, kind) {
    var branch = state.drillBranch || (state.branch !== 'all' ? state.branch : '');
    var people = model.people.filter(function (p) { return (!branch || p.branch === branch) && (state.ownerFilter === 'all' || p.id === state.ownerFilter) && (central() || p.branch === person().branch); });
    var entries = kind === 'branch' ? model.branches.filter(function (name) { return (!branch || name === branch) && (central() || name === person().branch); }).map(function (name) { return {name:name,rows:rows.filter(function (r) { return r.branch === name; })}; }) : people.map(function (p) { return {name:employeeLabel(p),id:p.id,branch:p.branch,rows:rows.filter(function (r) { return r.owner === p.id; })}; });
    entries.forEach(function (entry) { entry.stat = outstandingStat(entry.rows); });
    entries.sort(function (a,b) { return kind === 'branch' ? b.stat.count-a.stat.count || a.name.localeCompare(b.name,'th') : b.stat.oldest-a.stat.oldest || a.name.localeCompare(b.name,'th'); });
    var title = kind === 'branch' ? 'เคลมคงค้างรายสาขา' : 'เคลมคงค้างรายพนักงาน';
    var pageSize = kind === 'branch' ? state.dashboardBranchPageSize : state.branchPageSize, pageCount = Math.max(1,Math.ceil(entries.length/pageSize));
    if (kind === 'branch') state.branchPage = Math.min(state.branchPage,pageCount);
    var page = kind === 'branch' ? state.branchPage : 1;
    var visible = entries.slice((page-1)*pageSize,page*pageSize);
    var total = outstandingStat(rows);
    var pager = kind === 'branch' ? '<nav class="fm-branch-pager" aria-label="หน้าตารางเคลมคงค้างรายสาขา"><label class="fm-branch-page-size">แสดง <select id="fmBranchPageSize" aria-label="จำนวนสาขาต่อหน้า">' + [10,20,50].map(function (size) { return '<option value="' + size + '"' + (size === pageSize ? ' selected' : '') + '>' + size + '</option>'; }).join('') + '</select> สาขาต่อหน้า</label><span>แสดง ' + (entries.length ? count((page-1)*pageSize+1) + '–' + count(Math.min(page*pageSize,entries.length)) : '0') + ' จาก ' + count(entries.length) + ' สาขา</span><div class="fm-branch-page-buttons">' + Array.from({length:pageCount},function (_,i) { return '<button type="button" data-branch-page="' + (i+1) + '"' + (page === i+1 ? ' aria-current="page"' : '') + ' aria-label="หน้า ' + (i+1) + '">' + (i+1) + '</button>'; }).join('') + '</div></nav>' : '';
    function splitCells(list) { return ['customer','hospital'].map(function (type) { var stat = outstandingStat(list.filter(function (row) { return row.type === type; })); return '<td class="fm-num">' + count(stat.count) + '</td><td class="fm-num">' + money(stat.amount) + '</td>'; }).join(''); }
    function splitTotal(list) { return splitCells(list).replace(/<td/g,'<th').replace(/<\/td>/g,'</th>'); }
    var headings = kind === 'branch' ? '<tr class="fm-claim-type-groups"><th rowspan="2" scope="col">สาขา</th><th colspan="2" scope="colgroup"><span class="fm-claim-type-label">' + icon('person_outline') + 'เคลมลูกค้า</span></th><th colspan="2" scope="colgroup"><span class="fm-claim-type-label">' + icon('local_hospital') + 'เคลมโรงพยาบาล</span></th><th rowspan="2" scope="col">ติดตาม</th></tr><tr class="fm-claim-type-columns"><th class="fm-num">จำนวนรายการ</th><th class="fm-num">จำนวนเงิน (บาท)</th><th class="fm-num">จำนวนรายการ</th><th class="fm-num">จำนวนเงิน (บาท)</th></tr>' : '<tr><th>พนักงาน / สาขา</th><th class="fm-num">เคลมคงค้าง (รายการ)</th><th class="fm-num">จำนวนเงิน (บาท)</th><th>ติดตาม</th></tr>';
    return '<section class="fm-card fm-outstanding-table fm-outstanding-table--' + kind + '"><div class="fm-section-head"><div><h2>' + title + '</h2><p>' + (kind === 'branch' ? 'เรียงตามจำนวนเคลมคงค้างมากไปน้อย' : 'เรียงตามจำนวนวันค้างสูงสุดมากไปน้อย') + ' · รอวางบิลและ Reject</p></div><span class="fm-smalltag">' + count(entries.length) + (kind === 'branch' ? ' สาขา' : ' พนักงาน') + '</span></div><div class="fm-tablewrap" tabindex="0"><table><thead>' + headings + '</thead><tbody>' + (visible.length ? visible.map(function (entry) { return '<tr><td><b>' + esc(entry.name) + '</b>' + (entry.branch ? '<small>' + esc(entry.branch) + '</small>' : '') + '</td>' + (kind === 'branch' ? splitCells(entry.rows) : '<td class="fm-num">' + count(entry.stat.count) + '</td><td class="fm-num">' + money(entry.stat.amount) + '</td>') + '<td>' + (entry.stat.count ? '<button type="button" class="fm-link" ' + (kind === 'branch' ? 'data-drill-branch="' + esc(entry.name) + '"' : 'data-drill-owner="' + esc(entry.id) + '"') + '>ดูรายการ →</button>' : '—') + '</td></tr>'; }).join('') : '<tr><td colspan="' + (kind === 'branch' ? '6' : '4') + '" class="fm-empty">ไม่พบรายการที่ตรงกับเงื่อนไข</td></tr>') + '</tbody><tfoot><tr><th>รวมทั้งหมด</th>' + (kind === 'branch' ? splitTotal(rows) : '<th class="fm-num">' + count(total.count) + '</th><th class="fm-num">' + money(total.amount) + '</th>') + '<th></th></tr></tfoot></table></div>' + pager + '</section>';
  }
  function branchTable(rows, includeEl) {
    var showHospital = !(allBranchesOverview() && state.type === 'customer');
    var q = state.query.trim().toLowerCase();
    var names = model.branches.filter(function (b) { return (central() ? state.branch === 'all' || state.branch === b : b === person().branch) && (!q || b.toLowerCase().indexOf(q) !== -1 || rows.some(function (r) { return r.branch === b; })); });
    var pageKey = [state.accountId,state.page,state.branch,state.ownerFilter,state.type,state.query,state.dateRange].join('|');
    if (pageKey !== state.branchPageKey) { state.branchPage = 1; state.branchPageKey = pageKey; }
    var branchStats = {};
    names.forEach(function (b) { branchStats[b] = model.metrics(rows.filter(function (r) { return r.branch === b; })); });
    var sortColumns = [
      ['pending','itemCount','คงค้างวางบิล (รายการ)'],['pending','totalAmountSatang','คงค้างวางบิล (บาท)'],
      ['reject','itemCount','Reject (รายการ)'],['reject','totalAmountSatang','Reject (บาท)']
    ];
    if (showHospital) sortColumns.push(['hospitalWaiting','itemCount','รอโอน รพ. (รายการ)'],['hospitalWaiting','totalAmountSatang','รอโอน รพ. (บาท)']);
    if (state.branchSort && state.branchSort.column >= sortColumns.length) state.branchSort = null;
    if (state.branchSort) names.sort(function (a, b) {
      var column = sortColumns[state.branchSort.column];
      var difference = branchStats[a][column[0]][column[1]] - branchStats[b][column[0]][column[1]];
      return difference ? difference * (state.branchSort.direction === 'asc' ? 1 : -1) : model.branches.indexOf(a) - model.branches.indexOf(b);
    });
    var pageSize = state.branchPageSize, pageCount = Math.max(1, Math.ceil(names.length / pageSize));
    state.branchPage = Math.min(state.branchPage, pageCount);
    var start = (state.branchPage - 1) * pageSize;
    var visibleNames = names.slice(start, start + pageSize);
    var pager = '<nav class="fm-branch-pager" aria-label="หน้าตารางยอดคงค้างรายสาขา"><label class="fm-branch-page-size">แสดง <select id="fmBranchPageSize" aria-label="จำนวนสาขาต่อหน้า">' + [10,20,50].map(function (size) { return '<option value="' + size + '"' + (size === pageSize ? ' selected' : '') + '>' + size + '</option>'; }).join('') + '</select> สาขาต่อหน้า</label><span>แสดง ' + (names.length ? count(start + 1) + '–' + count(Math.min(start + pageSize, names.length)) : '0') + ' จาก ' + count(names.length) + ' สาขา</span>' + (pageCount > 1 ? '<div class="fm-branch-page-buttons"><button type="button" data-branch-page="' + (state.branchPage - 1) + '"' + (state.branchPage === 1 ? ' disabled' : '') + '>ก่อนหน้า</button>' + Array.from({length:pageCount}, function (_, i) { var number = i + 1; return '<button type="button" data-branch-page="' + number + '"' + (number === state.branchPage ? ' aria-current="page"' : '') + ' aria-label="หน้า ' + number + '">' + number + '</button>'; }).join('') + '<button type="button" data-branch-page="' + (state.branchPage + 1) + '"' + (state.branchPage === pageCount ? ' disabled' : '') + '>ถัดไป</button></div>' : '') + '</nav>';
    function sortHeading(column, index) {
      var active = state.branchSort && state.branchSort.column === index;
      var direction = active ? state.branchSort.direction : '';
      var nextDirection = direction === 'asc' ? 'มากไปน้อย' : 'น้อยไปมาก';
      return '<th class="fm-num"' + (active ? ' aria-sort="' + (direction === 'asc' ? 'ascending' : 'descending') + '"' : '') + '><button type="button" class="fm-sort-heading' + (active ? ' is-active' : '') + '" data-branch-sort="' + index + '" aria-label="เรียง ' + column[2] + ' ' + nextDirection + '" title="เรียง' + nextDirection + '">' + column[2] + '<span class="fm-sort-icon" aria-hidden="true">' + (direction === 'asc' ? '↑' : direction === 'desc' ? '↓' : '↕') + '</span></button></th>';
    }
    function cells(list) { var m = model.metrics(list); var stats = [m.pending,m.reject]; if (showHospital) stats.push(m.hospitalWaiting); if (includeEl) stats.push(elPair(list)); return stats.map(function (x) { return '<td class="fm-num">' + count(x.itemCount) + '</td><td class="fm-num">' + money(x.totalAmountSatang) + '</td>'; }).join(''); }
    var elColumns = includeEl ? '<th class="fm-num">Error Loss (รายการ)</th><th class="fm-num">Error Loss (บาท)</th>' : '';
    return '<section class="fm-card"><div class="fm-section-head"><div><h2>ยอดคงค้างรายสาขา</h2><p>แสดงจำนวนรายการและจำนวนเงินแยกตามสาขา · กดเลือกสาขาเพื่อดูผู้รับผิดชอบ</p></div><span class="fm-smalltag">' + count(names.length) + ' สาขา</span></div><div class="fm-tablewrap" tabindex="0"><table><thead><tr><th>สาขา</th>' + sortColumns.map(sortHeading).join('') + elColumns + '<th>ติดตาม</th></tr></thead><tbody>' + (names.length ? visibleNames.map(function (b) { var branchRows = rows.filter(function (r) { return r.branch === b; }); return '<tr><td><b>' + esc(b) + '</b></td>' + cells(branchRows) + '<td>' + (branchRows.length ? '<button type="button" class="fm-link" data-drill-branch="' + esc(b) + '">ดูพนักงาน →</button>' : '—') + '</td></tr>'; }).join('') : '<tr><td colspan="' + (2 + sortColumns.length + (includeEl ? 2 : 0)) + '" class="fm-empty">ไม่พบรายการที่ตรงกับเงื่อนไข</td></tr>') + '</tbody><tfoot><tr><th>รวมทั้งหมด</th>' + cells(rows).replace(/<td/g,'<th').replace(/<\/td>/g,'</th>') + '<th></th></tr></tfoot></table></div>' + pager + '</section>';
  }
  function ownerTable(rows, includeEl, filteredBranch, filteredOwner) {
    var branch = filteredBranch || state.drillBranch;
    var people = model.people.filter(function (p) { return p.branch === branch && (!filteredOwner || filteredOwner === 'all' || p.id === filteredOwner) && (filteredBranch || rows.some(function (r) { return r.owner === p.id; })); });
    function cells(list) { var m = model.metrics(list); var stats = [m.pending,m.reject]; if (includeEl) stats.push(elPair(list)); return stats.map(function (x) { return '<td class="fm-num">' + count(x.itemCount) + '</td><td class="fm-num">' + money(x.totalAmountSatang) + '</td>'; }).join(''); }
    var elColumns = includeEl ? '<th class="fm-num">Error Loss (รายการ)</th><th class="fm-num">Error Loss (บาท)</th>' : '';
    var heading = filteredBranch ? '<h2>สรุปคงค้างตามพนักงาน</h2><p>' + esc(branch) + '</p>' : '<div class="fm-crumb"><button type="button" data-back="branch">← ทุกสาขา</button> / ' + esc(branch) + '</div><h2>สรุปคงค้างตามพนักงาน</h2>';
    return '<section class="fm-card"><div class="fm-section-head"><div>' + heading + '</div>' + (filteredBranch ? '' : '<button type="button" class="fm-btn fm-outline" data-back="branch">กลับภาพรวม</button>') + '</div><div class="fm-tablewrap" tabindex="0"><table><thead><tr><th>พนักงาน</th><th class="fm-num">รอวางบิล (รายการ)</th><th class="fm-num">รอวางบิล (บาท)</th><th class="fm-num">Reject (รายการ)</th><th class="fm-num">Reject (บาท)</th>' + elColumns + '<th>ติดตาม</th></tr></thead><tbody>' + (people.length ? people.map(function (p) { return '<tr><td>' + esc(employeeLabel(p)) + '</td>' + cells(rows.filter(function (r) { return r.owner === p.id; })) + '<td>' + (rows.some(function (r) { return r.owner === p.id; }) ? '<button type="button" class="fm-link" data-drill-owner="' + p.id + '">ดูรายการ →</button>' : '—') + '</td></tr>'; }).join('') : '<tr><td colspan="' + (includeEl ? 8 : 6) + '" class="fm-empty">ไม่พบพนักงานตัวอย่างในสาขานี้</td></tr>') + '</tbody><tfoot><tr><th>รวมทั้งหมด</th>' + cells(rows).replace(/<td/g,'<th').replace(/<\/td>/g,'</th>') + '<th></th></tr></tfoot></table></div></section>';
  }
  function badge(r) { var label = {pending:'รอวางบิล',sent:'วางบิลแล้ว',reject:'Reject บ.ประกัน',notpaid:'รอโอนเงิน รพ.'}[r.status] || r.status; return '<span class="fm-badge ' + esc(r.status) + '">' + esc(label) + '</span>'; }
  function claimTable(rows, mode) {
    var selected = mode === 'pending';
    var showActions = mode !== 'detail';
    return '<div class="fm-tablewrap" tabindex="0"><table><thead><tr>' + (selected ? '<th><input id="fmSelectAll" type="checkbox" aria-label="เลือกทั้งหมด"' + (rows.length && rows.every(function (r) { return state.selected.has(r.id); }) ? ' checked' : '') + '></th>' : '') + '<th>เลขที่เคลม</th><th>รายการ / โรงพยาบาล</th><th>สาขา / ผู้รับผิดชอบ</th><th>ยอดเงิน (บาท)</th><th>สถานะ</th><th>ค้าง (วัน)</th>' + (showActions ? '<th>จัดการ</th>' : '') + '</tr></thead><tbody>' + (rows.length ? rows.map(function (r) { var p = model.people.find(function (x) { return x.id === r.owner; }); var actions = '<button type="button" class="fm-link" data-detail="' + r.id + '">รายละเอียด</button>';
      if (mode === 'reject') actions += '<button type="button" class="fm-link" data-fix="' + r.id + '">แก้ไขแล้ว</button>';
      if (mode === 'history') actions += '<button type="button" class="fm-link" data-reject="' + r.id + '">จำลอง Reject</button>';
      if (mode === 'waiting') actions += '<button type="button" class="fm-link" data-pay="' + r.id + '">โอนเงินสำเร็จ</button>';
      return '<tr>' + (selected ? '<td><input type="checkbox" class="fm-select" value="' + r.id + '" aria-label="เลือก ' + r.id + '"' + (state.selected.has(r.id) ? ' checked' : '') + '></td>' : '') + '<td><b>' + r.id + '</b>' + (r.claimDate?'<small>วันที่แจ้งเคลม '+esc(claimDateDisplay(r.claimDate))+'</small>':'') + '</td><td>' + (r.type === 'customer' ? 'เคลมลูกค้า' : 'เคลมโรงพยาบาล') + '<small>' + esc(r.hospital) + '</small></td><td>' + esc(r.branch) + '<small>' + esc(employeeLabel(p)) + '</small></td><td class="fm-num"><b>' + money(r.amountSatang) + '</b></td><td>' + badge(r) + '</td><td class="fm-num">' + count(r.day) + ' วัน</td>' + (showActions ? '<td><div class="fm-cell-actions">' + actions + '</div></td>' : '') + '</tr>'; }).join('') : '<tr><td colspan="' + (selected ? 8 : showActions ? 7 : 6) + '" class="fm-empty">ไม่พบรายการที่ตรงกับเงื่อนไข</td></tr>') + '</tbody></table></div>';
  }
  function detailTable(rows) {
    var owner = model.people.find(function (p) { return p.id === state.drillOwner; });
    return '<section class="fm-card"><div class="fm-section-head"><div><div class="fm-crumb"><button type="button" data-back="branch">ทุกสาขา</button> / <button type="button" data-back="owner">' + esc(state.drillBranch) + '</button> / ' + esc(employeeLabel(owner)) + '</div><h2>รายการเคลมที่รับผิดชอบ</h2><p>' + count(rows.length) + ' รายการ · ' + money(model.pair(rows).totalAmountSatang) + ' บาท</p></div><button type="button" class="fm-btn fm-outline" data-back="owner">กลับรายพนักงาน</button></div>' + claimTable(rows,'detail') + '</section>';
  }
  function overview(rows) {
    if (state.page === 'dashboard') {
      if (state.role === 'clag_user') return kpis(rows) + '<section class="fm-card fm-outstanding-table fm-outstanding-table--mine"><div class="fm-section-head"><div><h2>เคลมคงค้างของฉัน</h2><p>รอวางบิลและ Reject · ' + count(outstandingRows(rows).length) + ' รายการ</p></div></div>' + claimTable(outstandingRows(rows),'detail') + '</section>';
      if (state.drillOwner) { var mine = rows.filter(function (r) { return r.owner === state.drillOwner && (!state.drillBranch || r.branch === state.drillBranch); }); return kpis(mine) + detailTable(outstandingRows(mine)); }
      var summaryRows = state.drillBranch ? rows.filter(function (r) { return r.branch === state.drillBranch; }) : rows;
      if (central() && state.drillBranch) return kpis(summaryRows) + '<section class="fm-card fm-outstanding-table"><div class="fm-section-head"><div><h2>เคลมคงค้าง · ' + esc(state.drillBranch) + '</h2><p>รอวางบิลและ Reject · ' + count(outstandingRows(summaryRows).length) + ' รายการ</p></div><button type="button" class="fm-btn fm-outline" data-back="branch">← กลับรายสาขา</button></div>' + claimTable(outstandingRows(summaryRows),'detail') + '</section>';
      return kpis(summaryRows) + dashboardSummaryTable(summaryRows,central() ? 'branch' : 'employee');
    }
    if (state.role === 'clag_user') return kpis(rows) + '<section class="fm-card"><div class="fm-section-head"><h2>รายการเคลมของฉัน</h2></div>' + claimTable(rows,'detail') + '</section>';
    if (state.drillOwner) { var ownRows = rows.filter(function (r) { return r.branch === state.drillBranch && r.owner === state.drillOwner; }); return kpis(ownRows) + detailTable(ownRows); }
    if (state.drillBranch) { var branchRows = rows.filter(function (r) { return r.branch === state.drillBranch; }); return kpis(branchRows) + ownerTable(branchRows,state.page.endsWith('_dashboard')); }
    if (!central() && state.page === 'dashboard') return kpis(rows) + ownerTable(rows,false,person().branch,state.ownerFilter);
    if (allBranchesOverview() && (state.branch !== 'all' || state.ownerFilter !== 'all')) { var selectedBranch = state.branch !== 'all' ? state.branch : (employeeById(state.ownerFilter) || {}).branch; var selectedRows = rows.filter(function (r) { return r.branch === selectedBranch; }); return kpis(rows) + ownerTable(selectedRows,false,selectedBranch,state.ownerFilter); }
    return kpis(rows) + branchTable(rows,state.page.endsWith('_dashboard'));
  }
  function transactionPage(rows) {
    var mode = state.page === 'hospital_waiting' ? 'waiting' : state.page.endsWith('_pending') ? 'pending' : state.page.endsWith('_reject') ? 'reject' : 'history';
    var entries = rows.filter(function (r) { return mode === 'waiting' ? r.type === 'hospital' && r.payment === 'waiting' : r.status === (mode === 'history' ? 'sent' : mode); });
    var label = {pending:'เคลมคงค้างวางบิลบริษัทประกัน',reject:'เคลมคงค้างแก้ไข (Reject บ.ประกัน)',history:'ประวัติการวางบิลบริษัทประกัน',waiting:'เคลมคงค้างจ่ายโรงพยาบาล'}[mode];
    var note = {pending:' · เลือกรายการเพื่อจำลองส่งวางบิล',reject:' · กดแก้ไขแล้วเพื่อนำกลับเข้ารอวางบิล',history:' · จำลอง Reject เพื่อย้ายไปกลุ่มคงค้างแก้ไข',waiting:' · การโอนสำเร็จตัดยอดคงค้างโรงพยาบาล (แยกจากคงค้างวางบิล)'}[mode];
    var stat = model.pair(entries);
    var buttons = mode === 'pending' ? '<div class="fm-row"><button type="button" class="fm-btn fm-outline" data-csv>ส่งออก CSV</button><button type="button" class="fm-btn fm-primary" data-send>ส่งวางบิลรายการที่เลือก</button></div>' : '';
    return kpis(rows) + '<section class="fm-card"><div class="fm-section-head"><div><h2>' + label + '</h2><p>' + count(stat.itemCount) + ' รายการ · ' + money(stat.totalAmountSatang) + ' บาท' + note + '</p></div>' + buttons + '</div>' + claimTable(entries,mode) + '</section>';
  }
  function trackingStageKey(status) {
    return ({'สร้างเคลม':'created','รอตรวจสอบข้อมูล':'review','รอเอกสาร':'documents','รอพิจารณา':'consideration'})[status] || 'created';
  }
  function claimTrackingPage(rows) {
    var now = Date.now();
    function elapsed(at) {
      var hours = Math.max(0, Math.floor((now - new Date(at).getTime()) / 3600000));
      return hours >= 24 ? Math.floor(hours / 24) + ' วัน ' + hours % 24 + ' ชม.' : hours + ' ชม.';
    }
    function time(at) { return new Date(at).toLocaleString('th-TH', { timeZone:'Asia/Bangkok', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:false }); }
    var stages = [
      ['สร้างเคลม','created','post_add','เริ่มรายการ'],
      ['รอตรวจสอบข้อมูล','review','fact_check','ตรวจข้อมูล'],
      ['รอเอกสาร','documents','description','เอกสารประกอบ'],
      ['รอพิจารณา','consideration','hourglass_top','ส่งต่อพิจารณา']
    ];
    var overall = model.pair(rows);
    var totals = stages.map(function (stage,index) {
      var stat = model.pair(rows.filter(function (row) { return row.status === stage[0]; }));
      return '<div class="fm-tracking-count fm-stage-' + stage[1] + '"><div class="fm-tracking-card-top"><span class="fm-tracking-step">0' + (index + 1) + ' / ' + stage[3] + '</span><span class="fm-tracking-card-icon">' + icon(stage[2]) + '</span></div><span class="fm-tracking-card-label">' + stage[0] + '</span><div class="fm-tracking-card-metrics"><div><small>จำนวนรายการ</small><strong>' + count(stat.itemCount) + '</strong><span>รายการ</span></div><div><small>จำนวนเงิน</small><strong>' + money(stat.totalAmountSatang) + '</strong><span>บาท</span></div></div></div>';
    }).join('');
    var body = rows.length ? rows.map(function (row) {
      var owner = employeeById(row.owner);
      var stage = trackingStageKey(row.status);
      return '<tr class="fm-stage-' + stage + '"><td><b class="fm-tracking-claim-id">' + esc(row.id) + '</b><small>' + esc(row.insuredName) + '</small></td><td><span class="fm-tracking-type">' + (row.type === 'customer' ? icon('person_outline') + 'เคลมลูกค้า' : icon('local_hospital') + 'เคลมโรงพยาบาล') + '</span></td><td><span class="fm-tracking-treatment">' + esc(row.treatmentType) + '</span></td><td>' + esc(row.hospitalName) + '</td><td>' + esc(row.branch) + '<small>' + esc(employeeLabel(owner)) + '</small></td><td>' + esc(time(row.createdAt)) + '</td><td><span class="fm-tracking-status"><i aria-hidden="true"></i>' + esc(row.status) + '</span></td><td class="fm-num"><strong class="fm-tracking-amount">' + money(row.amountSatang) + '</strong></td><td><strong class="fm-tracking-age">' + esc(elapsed(row.createdAt)) + '</strong><small>ในสถานะนี้ ' + esc(elapsed(row.statusAt)) + '</small></td><td><div class="fm-tracking-actions"><button type="button" class="fm-tracking-detail" data-tracking-detail="' + esc(row.id) + '" aria-label="ดูรายละเอียดเคลม ' + esc(row.id) + '" data-tooltip="ดูรายละเอียด">' + icon('visibility') + '</button>' + (row.status === 'รอพิจารณา' ? '<button type="button" class="fm-tracking-consider" data-tracking-consider="' + esc(row.id) + '" aria-label="พิจารณาเคลม ' + esc(row.id) + '" data-tooltip="พิจารณา">' + icon('fact_check') + '</button>' : '') + '</div></td></tr>';
    }).join('') : '<tr><td colspan="10" class="fm-empty">ไม่พบรายการที่ตรงกับเงื่อนไข ลองเปลี่ยนตัวกรองแล้วกด ค้นหา</td></tr>';
    return '<section class="fm-tracking-board" aria-label="Dashboard สถานะเคลม"><div class="fm-tracking-board-head"><div class="fm-tracking-board-intro"><span class="fm-tracking-eyebrow">ลำดับสถานะ · ก่อนพิจารณา</span><h2>ภาพรวมติดตามเคลม</h2><p>จำนวนรายการและจำนวนเงินตามสิทธิ์และตัวกรองที่เลือก</p></div><div class="fm-tracking-board-stats"><div><small>จำนวนรายการทั้งหมด</small><strong>' + count(overall.itemCount) + '</strong><span>รายการ</span></div><div><small>จำนวนเงินรวม</small><strong>' + money(overall.totalAmountSatang) + '</strong><span>บาท</span></div></div></div><div class="fm-tracking-summary">' + totals + '</div></section><section class="fm-card fm-tracking-list"><div class="fm-section-head"><div><span class="fm-tracking-list-eyebrow">รายการตามตัวกรอง</span><h2>ติดตามสถานะรายเคลม</h2><p>' + count(rows.length) + ' รายการ · เวลานับตั้งแต่สร้างเคลมถึงปัจจุบัน</p></div><span class="fm-tracking-scroll-note">เลื่อนตารางเพื่อดูรายละเอียด ' + icon('east') + '</span></div><div class="fm-tablewrap" tabindex="0" aria-label="ตารางติดตามสถานะเคลม เลื่อนซ้ายขวาเพื่อดูทุกคอลัมน์"><table class="fm-tracking-table"><thead><tr><th>เลขที่เคลม / ผู้เอาประกัน</th><th>ประเภทเคลม</th><th>ประเภทการเข้ารักษา</th><th>สถานพยาบาล</th><th>สาขา / ผู้รับผิดชอบ</th><th>สร้างเคลมเมื่อ</th><th>สถานะเคลม</th><th class="fm-num">จำนวนเงิน (บาท)</th><th>เวลาที่ผ่านไป</th><th>ติดตาม</th></tr></thead><tbody>' + body + '</tbody></table></div></section>';
  }
  function metricPage(rows) {
    var definitions = {
      paid:['จ่ายเคลมแล้ว','success','check_circle',function (r) { return r.payment === 'paid'; }],
      pending:['คงค้างวางบิลบริษัทประกัน','primary billing','layers',function (r) { return r.status === 'pending'; }],
      reject:['คงค้างแก้ไข (Reject)','danger','close',function (r) { return r.status === 'reject'; }],
      sent:['วางบิลแล้ว','sent','description',function (r) { return r.status === 'sent'; }],
      hospitalWaiting:['คงค้างจ่ายโรงพยาบาล','danger hospital','local_hospital',function (r) { return r.type === 'hospital' && r.payment === 'waiting'; }],
      el:['ยอด Error Loss','el','error_outline']
    };
    var definition = definitions[state.metric];
    var claimRows = state.metric === 'el' ? [] : rows.filter(definition[3]);
    var elRows = state.metric === 'el' ? elForRows(rows) : [];
    var stat = state.metric === 'el' ? elPair(rows) : model.pair(claimRows);
    var table = state.metric === 'el' ? '<div class="fm-tablewrap" tabindex="0"><table><thead><tr><th>วันที่</th><th>เลขที่เคลม</th><th>ประเภทเคลม</th><th>สาขา / ผู้รับผิดชอบ</th><th>ประเภท EL</th><th>เหตุผล</th><th class="fm-num">จำนวนเงิน (บาท)</th><th>จัดการ</th></tr></thead><tbody>' + (elRows.length ? elRows.map(function (x) { return '<tr><td>' + esc(x.date) + '</td><td><b>' + esc(x.claimId) + '</b></td><td>' + (x.type === 'customer' ? 'เคลมลูกค้า' : 'เคลมโรงพยาบาล') + '</td><td>' + (central() ? '<button type="button" class="fm-link" data-metric-branch="' + esc(x.branch) + '">' + esc(x.branch) + '</button>' : esc(x.branch)) + '<small>' + esc(employeeLabel(employeeById(x.owner))) + '</small></td><td>' + esc(x.category) + '</td><td>' + esc(x.reason) + '</td><td class="fm-num"><b>' + money(x.amountSatang) + '</b></td><td><button type="button" class="fm-link" data-detail="' + esc(x.claimId) + '">รายละเอียดเคลม</button></td></tr>'; }).join('') : '<tr><td colspan="8" class="fm-empty">ไม่พบรายการที่ตรงกับเงื่อนไข</td></tr>') + '</tbody><tfoot><tr><th colspan="6">รวมทั้งหมด · ' + count(stat.itemCount) + ' รายการ</th><th class="fm-num">' + money(stat.totalAmountSatang) + '</th><th></th></tr></tfoot></table></div>' : claimTable(claimRows,'metric');
    return '<div class="fm-kpis fm-metric-kpis">' + kpiCard(definition[0],stat,definition[1],definition[2]) + '</div><section class="fm-card"><div class="fm-section-head"><div><h2>รายการ' + esc(definition[0]) + '</h2><p>' + count(stat.itemCount) + ' รายการ · ' + money(stat.totalAmountSatang) + ' บาท · ตามสิทธิ์และตัวกรองที่เลือกจาก Dashboard</p></div><button type="button" class="fm-btn fm-outline" data-metric-back>กลับ Dashboard</button></div>' + table + '</section>';
  }
  function elPage() {
    var entries = scopedEl(), total = entries.reduce(function (n,x) { return n + x.amountSatang; },0);
    if (central()) {
      var names = model.branches.filter(function (b) { return entries.some(function (x) { return x.branch === b; }); });
      return '<div class="fm-kpis">' + kpiCard('ยอด Error Loss ทุกสาขา',{itemCount:entries.length,totalAmountSatang:total},'el','error_outline') + '</div><section class="fm-card"><div class="fm-section-head"><div><h2>สรุป Error Loss รายสาขา</h2><p>จำนวนรายการและจำนวนเงิน แยกตามสาขา</p></div></div><div class="fm-tablewrap"><table><thead><tr><th>สาขา</th><th>จำนวนรายการ</th><th>จำนวนเงิน (บาท)</th></tr></thead><tbody>' + (names.length ? names.map(function (b) { var list = entries.filter(function (x) { return x.branch === b; }); return '<tr><td>' + esc(b) + '</td><td class="fm-num">' + count(list.length) + '</td><td class="fm-num">' + money(list.reduce(function (n,x) { return n + x.amountSatang; },0)) + '</td></tr>'; }).join('') : '<tr><td colspan="3" class="fm-empty">ยังไม่มีข้อมูล Error Loss</td></tr>') + '</tbody><tfoot><tr><th>รวมทั้งหมด</th><th class="fm-num">' + count(entries.length) + '</th><th class="fm-num">' + money(total) + '</th></tr></tfoot></table></div></section>';
    }
    return '<div class="fm-kpis">' + kpiCard('ยอด Error Loss ทั้งหมด',{itemCount:entries.length,totalAmountSatang:total},'el','error_outline') + '</div><section class="fm-card"><div class="fm-section-head"><div><h2>บันทึก Error Loss (EL)</h2><p>จ่ายผิด · จ่ายเกิน · จ่ายสินไหมเพื่อการตลาด</p></div><button type="button" class="fm-btn fm-primary" data-add-el>+ บันทึก EL</button></div><div class="fm-tablewrap"><table><thead><tr><th>วันที่</th><th>เลขที่เคลม</th><th>ประเภท EL</th><th>เหตุผล</th><th>ผู้บันทึก</th><th>จำนวนเงิน (บาท)</th><th>จัดการ</th></tr></thead><tbody>' + (entries.length ? entries.map(function (x) { return '<tr><td>' + esc(x.date) + '</td><td>' + esc(x.claimId) + '</td><td>' + esc(x.category) + '</td><td>' + esc(x.reason) + '</td><td>' + esc(authorLabel(x)) + '</td><td class="fm-num">' + money(x.amountSatang) + '</td><td><button type="button" class="fm-link" data-delete-el="' + esc(x.id) + '">ลบ</button></td></tr>'; }).join('') : '<tr><td colspan="7" class="fm-empty">ยังไม่มีรายการบันทึก EL</td></tr>') + '</tbody></table></div></section>';
  }
  function elOverview(rows) {
    var entries = elForRows(rows), total = elPair(rows);
    var summary = '<div class="fm-kpis">' + kpiCard('ยอด Error Loss ทุกสาขา',total,'el','error_outline') + '</div>';
    if (state.elView === 'branch') {
      var branchRows = rows.filter(function (r) { return r.branch === state.elBranch; });
      var branchEntries = elForRows(branchRows), branchTotal = elPair(branchRows);
      return '<section class="fm-card"><div class="fm-section-head"><div><div class="fm-crumb"><button type="button" data-el-back="dashboard">ติดตามการวางบิล</button> / <button type="button" data-el-back="summary">Error Loss รายสาขา</button> / ' + esc(state.elBranch) + '</div><h2>รายการ Error Loss — ' + esc(state.elBranch) + '</h2><p>' + count(branchTotal.itemCount) + ' รายการ · ' + money(branchTotal.totalAmountSatang) + ' บาท</p></div><button type="button" class="fm-btn fm-outline" data-el-back="summary">กลับสรุปรายสาขา</button></div><div class="fm-tablewrap" tabindex="0"><table><thead><tr><th>วันที่</th><th>เลขที่เคลม</th><th>ประเภทเคลม</th><th>ประเภท EL</th><th>เหตุผล</th><th>ผู้บันทึก</th><th class="fm-num">จำนวนเงิน (บาท)</th></tr></thead><tbody>' + (branchEntries.length ? branchEntries.map(function (x) { return '<tr><td>' + esc(x.date) + '</td><td>' + esc(x.claimId) + '</td><td>' + (x.type === 'customer' ? 'เคลมลูกค้า' : 'เคลมโรงพยาบาล') + '</td><td>' + esc(x.category) + '</td><td>' + esc(x.reason) + '</td><td>' + esc(authorLabel(x)) + '</td><td class="fm-num">' + money(x.amountSatang) + '</td></tr>'; }).join('') : '<tr><td colspan="7" class="fm-empty">ยังไม่มีรายการ Error Loss ในสาขานี้</td></tr>') + '</tbody><tfoot><tr><th>รวมทั้งหมด</th><th colspan="5"></th><th class="fm-num">' + money(branchTotal.totalAmountSatang) + '</th></tr></tfoot></table></div></section>';
    }
    var names = model.branches.filter(function (b) { return rows.some(function (r) { return r.branch === b; }); });
    return summary + '<section class="fm-card"><div class="fm-section-head"><div><div class="fm-crumb"><button type="button" data-el-back="dashboard">← ติดตามการวางบิล</button></div><h2>ยอด Error Loss รายสาขา</h2><p>เลือกสาขาเพื่อดูรายการ EL ตามสิทธิ์และตัวกรองปัจจุบัน</p></div><button type="button" class="fm-btn fm-outline" data-el-back="dashboard">กลับภาพรวม</button></div><div class="fm-tablewrap" tabindex="0"><table><thead><tr><th>สาขา</th><th class="fm-num">จำนวนรายการ</th><th class="fm-num">จำนวนเงิน (บาท)</th><th>ติดตาม</th></tr></thead><tbody>' + (names.length ? names.map(function (b) { var stat = elPair(rows.filter(function (r) { return r.branch === b; })); return '<tr><td><b>' + esc(b) + '</b></td><td class="fm-num">' + count(stat.itemCount) + '</td><td class="fm-num">' + money(stat.totalAmountSatang) + '</td><td><button type="button" class="fm-link" data-el-branch="' + esc(b) + '">ดูรายการ →</button></td></tr>'; }).join('') : '<tr><td colspan="4" class="fm-empty">ไม่พบสาขาที่ตรงกับเงื่อนไข</td></tr>') + '</tbody><tfoot><tr><th>รวมทั้งหมด</th><th class="fm-num">' + count(entries.length) + '</th><th class="fm-num">' + money(total.totalAmountSatang) + '</th><th></th></tr></tfoot></table></div></section>';
  }
  function render() {
    if (!menu().some(function (m) { return m[0] === state.page; })) state.page = 'dashboard';
    if (dateRangeWithoutSearch()) { state.query = ''; state.filterDraft.query = ''; }
    if (allBranchesOverview() && state.dateRange === 'all') { state.dateRange = 'day'; state.filterDraft.dateRange = 'day'; }
    var accountSwitch = byId('fmDemoAccount').closest('.review-account-switch');
    var topbarTools = document.querySelector('.review-topbar-tools');
    if (accountSwitch.parentElement !== topbarTools) topbarTools.insertBefore(accountSwitch,topbarTools.firstChild);
    var entry = menu().find(function (m) { return m[0] === state.page; });
    var title = urlParams.get('embedded') === '1' && state.page === 'dashboard' ? 'ติดตามการวางบิล' : entry ? entry[1] : 'ติดตามการวางบิล';
    renderMenu();
    var rows = pageRows();
    var body = state.page === 'fund_billing' ? window.FMFundBilling.render({authorized:authorized,person:person,render:render,notify:toast}) : state.page.indexOf('excess_') === 0 ? window.FMExcess.render({authorized:authorized, role:function(){return state.role;},person:person,central:central,render:render},state.page) : state.metric ? metricPage(rows) : state.page === 'claim_tracking' ? claimTrackingPage(rows) : state.page === 'el' ? elPage() : central() && state.page === 'dashboard' && state.elView ? elOverview(rows) : state.page === 'dashboard' || state.page.endsWith('_dashboard') ? overview(rows) : transactionPage(rows);
    var heroIcon = state.elView ? 'error_outline' : state.page === 'dashboard' ? 'bar_chart' : entry ? entry[2] : 'dashboard';
    var metricTitles = {paid:'จ่ายเคลมแล้ว',pending:'คงค้างวางบิลบริษัทประกัน',reject:'คงค้างแก้ไข (Reject)',sent:'วางบิลแล้ว',hospitalWaiting:'คงค้างจ่ายโรงพยาบาล',el:'ยอด Error Loss'};
    var displayTitle = state.metric ? 'รายการ' + metricTitles[state.metric] : state.elView === 'branch' ? 'Error Loss — ' + state.elBranch : state.elView === 'summary' ? 'Error Loss รายสาขา' : title;
    var hideHeroDescription = ['customer_dashboard','hospital_dashboard','fund_billing','excess_record','excess_approval'].indexOf(state.page) !== -1;
    byId('pageSubtitle').textContent = (urlParams.get('embedded') === '1' ? (state.page.indexOf('excess_') === 0 ? '/ จัดการเงินเคลม / ' : '/ Dashboard / ') : '/ กองทุน / ') + displayTitle;
    document.body.classList.toggle('fm-claim-tracking-active', state.page === 'claim_tracking');
    document.body.classList.toggle('fm-billing-tracking-active', state.page === 'dashboard');
    document.body.classList.toggle('fm-excess-active', state.page.indexOf('excess_') === 0);
    document.body.classList.toggle('fm-excess-monitor-active', state.page === 'excess_record' || state.page === 'excess_approval');
    var accountSelector = byId('fmDemoAccount');
    accountSelector.previousElementSibling.textContent = state.page.indexOf('excess_') === 0 ? 'เลือก Role' : 'บัญชีตัวอย่าง';
    accountSelector.setAttribute('aria-label',state.page.indexOf('excess_') === 0 ? 'เลือก Role ตัวอย่าง' : 'สลับบัญชีตัวอย่าง');
    document.title = displayTitle + ' — Fund Management Preview';
    byId('fundTrackingPage').innerHTML = '<div class="fm-page-head"><div class="fm-title-wrap"><span class="fm-hero-icon">' + icon(heroIcon) + '</span><div><h1>' + esc(displayTitle) + '</h1>' + (hideHeroDescription ? '' : '<p>' + (state.page === 'claim_tracking' ? 'ติดตามเคลมตั้งแต่สร้างเคลมจนถึงรอพิจารณา พร้อมเวลาที่ผ่านไปในแต่ละสถานะ' : state.elView ? 'ติดตาม Error Loss รายสาขาตามสิทธิ์และตัวกรอง' : state.page === 'dashboard' ? 'ติดตามยอดคงค้างวางบิลและรายการที่ต้องแก้ไขตามสิทธิ์ที่เลือก' : state.page.endsWith('_dashboard') ? 'ติดตามยอดวางบิลตามประเภทเคลม พร้อมจำนวนรายการและจำนวนเงิน' : 'ข้อมูลจำลอง · แสดงเฉพาะรายการที่อยู่ภายใต้สิทธิ์ผู้ใช้งาน') + '</p>') + '</div></div><div class="fm-head-aside"><span class="fm-demo-pill">' + icon('science') + 'ข้อมูลจำลองสำหรับทดสอบ</span><span class="fm-head-note">แสดงข้อมูลตามสิทธิ์ · ' + (state.page === 'excess_record' ? 'ช่วงวันที่: '+window.FMExcess.rangeText() : hasDateRange() ? 'ช่วงวันที่: '+dateRangeText() : 'ไม่จำกัดช่วงวันที่') + '</span></div></div>' + (state.page.indexOf('excess_') === 0 || state.page === 'fund_billing' ? '' : detailTabs() + filters()) + body + (state.page === 'dashboard' ? '' : '<p class="fm-footnote">ข้อมูลจำลองสำหรับออกแบบ Requirement · ยอดคำนวณจากข้อมูลทุกแถวที่ตรงตามสิทธิ์' + (hasDateRange()?'และช่วงวันที่ '+dateRangeText():' ไม่จำกัดช่วงวันที่') + ' · การบันทึก EL ไม่เปลี่ยนยอดเคลมโดยอัตโนมัติ · * Aging รอยืนยันวันเริ่มนับ</p>') + '<div id="fmToast" class="fm-toast" role="status" hidden></div>';
    if (urlParams.get('embedded') === '1' && state.page === 'dashboard') byId('fundTrackingPage').querySelector('.fm-filter-title').appendChild(accountSwitch);
    if (state.page === 'claim_tracking') byId('fundTrackingPage').querySelector('.fm-footnote').textContent = 'ข้อมูลเคลมและเวลาในหน้านี้เป็นข้อมูลจำลองสำหรับออกแบบ Requirement · เวลาที่ผ่านไปนับต่อเนื่องจากเวลาสร้างเคลม ไม่ใช่ SLA เวลาทำการ';
    if (state.page === 'excess_approval') byId('fundTrackingPage').querySelector('.fm-footnote').textContent = 'ข้อมูลจำลองสำหรับทดลองใช้งาน · รายการและไฟล์แนบอยู่ใน Browser นี้ · ไม่จำกัดช่วงวันที่';
    if (state.page === 'excess_record') {
      var excessPage = byId('fundTrackingPage');
      excessPage.querySelector('.fm-head-aside')?.remove();
      excessPage.querySelector('.fm-footnote')?.remove();
    }
    if (state.page === 'fund_billing') byId('fundTrackingPage').querySelector('.fm-footnote').textContent = 'ข้อมูลจำลองสำหรับทดลองตั้งเบิกกองทุน · สถานะตั้งเบิกเก็บใน Browser นี้ · ไม่มีการส่งข้อมูลไปยังระบบจริง';
    if (state.toast) { var node = byId('fmToast'); node.textContent = state.toast; node.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(function () { node.hidden = true; state.toast = ''; },4000); }
  }
  function openModal(html) { state.modal = true; var host = byId('fmModalRoot'); host.innerHTML = '<div class="fm-overlay"><div class="fm-dialog" role="dialog" aria-modal="true" aria-labelledby="fmModalTitle">' + html + '</div></div>'; host.querySelector('button,select,input')?.focus(); }
  function closeModal() { state.modal = null; byId('fmModalRoot').innerHTML = ''; }
  function confirmAction(title, description, action) {
    openModal('<h2 id="fmModalTitle">' + esc(title) + '</h2><p>' + description + '</p><div class="fm-modal-actions"><button type="button" class="fm-btn fm-outline" data-modal-cancel>ยกเลิก</button><button type="button" class="fm-btn fm-primary" data-modal-confirm>ยืนยัน</button></div>');
    state.modal = action;
  }
  function record(id) { return authorized().find(function (r) { return r.id === id; }); }
  function actionHistory(r, event, reason) { r.history.push({ event: event, at: today(), reason: reason || '' }); }
  function sendSelected() {
    var rows = pageRows().filter(function (r) { return r.status === 'pending' && state.selected.has(r.id); });
    if (!rows.length) { toast('โปรดเลือกรายการรอวางบิลก่อน'); return; }
    var amount = model.pair(rows).totalAmountSatang;
    confirmAction('ยืนยันส่งวางบิล', 'ส่งวางบิล ' + count(rows.length) + ' รายการ เป็นเงิน ' + money(amount) + ' บาท?', function () {
      rows.forEach(function (r) { r.status = 'sent'; r.rejectReason = ''; actionHistory(r,'ส่งวางบิลสำเร็จ'); }); state.selected.clear(); save(); render(); toast('ส่งวางบิลสำเร็จ ' + count(rows.length) + ' รายการ');
    });
  }
  function exportCsv() {
    var rows = pageRows().filter(function (r) { return r.status === 'pending'; });
    function quote(v) { return '"' + String(v).replace(/"/g,'""') + '"'; }
    var lines = ['เลขที่เคลม,ประเภท,โรงพยาบาล,สาขา,ยอดเงิน,สถานะ'].concat(rows.map(function (r) { return [r.id,r.type,r.hospital,r.branch,money(r.amountSatang),'รอวางบิล'].map(quote).join(','); }));
    var url = URL.createObjectURL(new Blob(['\uFEFF' + lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
    var link = document.createElement('a'); link.href = url; link.download = 'fund_pending_claims.csv'; document.body.appendChild(link); link.click(); link.remove(); setTimeout(function () { URL.revokeObjectURL(url); },0);
    toast('ส่งออก CSV ' + count(rows.length) + ' รายการ');
  }
  function showDetail(r) {
    var owner = model.people.find(function (p) { return p.id === r.owner; });
    var excessTransactions = window.FMExcess.transactionsForClaim(r.id).map(function (item) {
      return { event:item.event, at:item.at, displayAt:window.FMExcess.displayDate(item.at),
        reason:item.reference+' · '+money(item.amountSatang)+' บาท · '+item.reason+(item.actor?' · '+item.actor:'') };
    });
    var history = (r.history || []).concat(excessTransactions).sort(function (left,right) {
      return String(left.at || '').localeCompare(String(right.at || ''));
    });
    var historyHtml = history.map(function (item) {
      return '<li>'+esc(item.displayAt || item.at)+' · '+esc(item.event)+(item.reason?' — '+esc(item.reason):'')+'</li>';
    }).join('') || '<li>ยังไม่มีประวัติการทำรายการ</li>';
    openModal('<div class="fm-modal-head"><h2 id="fmModalTitle">รายละเอียดเคลม ' + esc(r.id) + '</h2><button type="button" class="fm-btn fm-outline" data-modal-cancel aria-label="ปิดรายละเอียด">×</button></div><div class="fm-detail-grid"><span>วันที่แจ้งเคลม<b>' + esc(claimDateDisplay(r.claimDate)) + '</b></span><span>รายการ / โรงพยาบาล<b>' + esc(r.hospital) + '</b></span><span>สาขา<b>' + esc(r.branch) + '</b></span><span>ผู้รับผิดชอบ<b>' + esc(employeeLabel(owner)) + '</b></span><span>ยอดเคลม<b>' + money(r.amountSatang) + ' บาท</b></span><span>สถานะวางบิล<b>' + badge(r) + '</b></span><span>สถานะเงิน รพ.<b>' + (r.type === 'hospital' ? (r.payment === 'paid' ? 'โอนสำเร็จ' : 'รอโอน') : '—') + '</b></span></div>' + (r.rejectReason ? '<p class="fm-reason">เหตุผล Reject: ' + esc(r.rejectReason) + '</p>' : '') + '<h3>ประวัติการทำรายการ</h3><ul>' + historyHtml + '</ul><div class="fm-modal-actions"><button type="button" class="fm-btn fm-outline" data-modal-cancel>ปิด</button></div>');
  }
  function showTrackingDetail(row, consideration) {
    var format = function (at) { return new Date(at).toLocaleString('th-TH', { timeZone:'Asia/Bangkok', day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', hour12:false }); };
    var duration = function (at) { var hours = Math.max(0,Math.floor((Date.now() - new Date(at).getTime()) / 3600000)); return hours >= 24 ? Math.floor(hours / 24) + ' วัน ' + hours % 24 + ' ชม.' : hours + ' ชม.'; };
    var stages = ['สร้างเคลม','รอตรวจสอบข้อมูล','รอเอกสาร','รอพิจารณา'];
    var current = stages.indexOf(row.status);
    var steps = stages.map(function (stage,index) {
      var event = row.events[index];
      return '<li class="fm-stage-' + trackingStageKey(stage) + ' ' + (index <= current ? 'is-reached' : 'is-upcoming') + '"><span class="fm-tracking-step-icon">' + (index <= current ? '✓' : index + 1) + '</span><span><strong>' + stage + '</strong><small>' + (event ? esc(format(event.at)) : 'ยังไม่ถึงขั้นตอนนี้') + '</small></span></li>';
    }).join('');
    openModal('<div class="fm-modal-head"><div><h2 id="fmModalTitle">' + (consideration ? 'พิจารณาเคลม ' : 'ติดตามเคลม ') + esc(row.id) + '</h2><p>' + esc(row.insuredName) + '</p></div><button type="button" class="fm-btn fm-outline" data-modal-cancel aria-label="ปิดรายละเอียด">×</button></div>' + (consideration ? '<p class="fm-tracking-consider-note">รายการอยู่ในสถานะ รอพิจารณา · หน้านี้แสดงข้อมูลประกอบการพิจารณาใน Demo</p>' : '') + '<div class="fm-detail-grid"><span>ประเภทเคลม<b>' + (row.type === 'customer' ? 'เคลมลูกค้า' : 'เคลมโรงพยาบาล') + '</b></span><span>ประเภทการเข้ารักษา<b>' + esc(row.treatmentType) + '</b></span><span>จำนวนเงินเคลม<b>' + money(row.amountSatang) + ' บาท</b></span><span>สถานะเคลม<b>' + esc(row.status) + '</b></span><span>เวลาตั้งแต่สร้างเคลม<b>' + esc(duration(row.createdAt)) + '</b></span><span>สร้างเคลมเมื่อ<b>' + esc(format(row.createdAt)) + '</b></span><span>อยู่ในสถานะนี้<b>' + esc(duration(row.statusAt)) + '</b></span></div><h3>ลำดับสถานะเคลม</h3><ol class="fm-tracking-steps">' + steps + '</ol><div class="fm-modal-actions"><button type="button" class="fm-btn fm-outline" data-modal-cancel>ปิด</button></div>');
  }
  function showElForm() {
    var available = filtered().filter(function (r) { return r.payment === 'paid'; });
    if (!available.length) { toast('ไม่พบเคลมที่จ่ายแล้วภายใต้สิทธิ์และตัวกรองปัจจุบัน'); return; }
    openModal('<form id="fmElForm"><div class="fm-modal-head"><div><h2 id="fmModalTitle">บันทึก Error Loss</h2><p>บันทึกจำนวนเงินและสาเหตุการจ่ายสินไหม</p></div><button type="button" class="fm-btn fm-outline" data-modal-cancel aria-label="ปิดแบบฟอร์ม">×</button></div><div class="fm-el-grid"><label class="full">เลขที่เคลม *<select name="claimId" required>' + available.map(function (r) { return '<option value="' + r.id + '">' + r.id + ' — ' + esc(r.hospital) + ' (' + money(r.amountSatang) + ' บาท)</option>'; }).join('') + '</select></label><label>ประเภท Error Loss *<select name="category" required><option>จ่ายผิด</option><option>จ่ายเกิน</option><option>จ่ายสินไหมเพื่อการตลาด</option></select></label><label>จำนวนเงิน EL (บาท) *<input name="amount" type="number" min="0.01" step="0.01" required placeholder="0.00"></label><label class="full">เหตุผล / รายละเอียด *<textarea name="reason" rows="3" required></textarea></label></div><p class="fm-info">ตัวอย่างนี้บันทึก EL แยกจากยอดคงค้างวางบิล โดยไม่ตัดยอดอัตโนมัติ</p><div class="fm-modal-actions"><button type="button" class="fm-btn fm-outline" data-modal-cancel>ยกเลิก</button><button type="submit" class="fm-btn fm-primary">บันทึกข้อมูล</button></div></form>');
  }
  function resetFilters() { state.branch = central() ? 'all' : person().branch; state.ownerFilter = state.role === 'clag_user' ? person().id : 'all'; state.type = 'all'; state.query = ''; state.dateRange = 'day'; state.dateStart = ''; state.dateEnd = ''; state.treatmentType = 'all'; state.trackingStatus = 'all'; state.filterDraft = appliedFilters(); state.branchSort = null; state.branchPage = 1; state.branchPageSize = 10; state.dashboardBranchPageSize = 50; state.drillBranch = ''; state.drillOwner = ''; state.elView = ''; state.elBranch = ''; state.selected.clear(); render(); }
  function applyFilters() {
    var draft = state.filterDraft;
    if (state.page === 'dashboard' && draft.dateRange === 'custom' && (!draft.dateStart || !draft.dateEnd || draft.dateStart > draft.dateEnd)) {
      var error = byId('fmDateRangeError');
      if (error) { error.textContent = !draft.dateStart || !draft.dateEnd ? 'กรุณาระบุวันที่เริ่มต้นและวันที่สิ้นสุด' : 'วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด'; error.hidden = false; }
      return;
    }
    state.branch = draft.branch; state.ownerFilter = draft.ownerFilter; state.type = state.page === 'dashboard' ? 'all' : draft.type; state.query = dateRangeWithoutSearch() ? '' : draft.query.trim(); state.dateRange = draft.dateRange; state.dateStart = draft.dateStart; state.dateEnd = draft.dateEnd; state.treatmentType = draft.treatmentType; state.trackingStatus = draft.trackingStatus; state.filterDraft = appliedFilters(); state.branchPage = 1; state.drillBranch = ''; state.drillOwner = ''; state.selected.clear(); if (state.elView === 'branch') { state.elView = 'summary'; state.elBranch = ''; } render();
  }
  function handleAction(target) {
    var id = target.dataset.detail || target.dataset.fix || target.dataset.reject || target.dataset.pay;
    var r = id && record(id);
    if (target.hasAttribute('data-dashboard-metric')) {
      var metric = target.dataset.dashboardMetric;
      var parts = metric.split(':');
      var selected = metric === 'el' ? elForRows(pageRows()) : pageRows().filter(function (row) { return row.status === parts[0] && row.type === parts[1]; });
      var payload = { metric:metric, title:metric === 'el' ? 'แก้ไข Error Loss' : (parts[0] === 'pending' ? 'คงค้างวางบิลบริษัทประกัน' : 'คงค้างแก้ไข (Reject)') + ' / ' + (parts[1] === 'customer' ? 'เคลมลูกค้า' : 'เคลมโรงพยาบาล'), rows:selected, claims:pageRows(), people:model.people, account:state.accountId, branch:state.drillBranch || state.branch, owner:state.drillOwner || state.ownerFilter, range:hasDateRange() ? dateRangeText() : 'ไม่จำกัดช่วงวันที่' };
      if (urlParams.get('embedded') === '1' && window.parent !== window) window.parent.postMessage({type:'claimagent:billing-metric',payload:payload},'*');
      else { state.metric = metric === 'el' ? 'el' : parts[0]; state.type = metric === 'el' ? state.type : parts[1]; state.filterDraft = appliedFilters(); render(); }
    }
    else if (target.hasAttribute('data-branch-page')) { var pageNumber = Number(target.dataset.branchPage); if (Number.isInteger(pageNumber) && pageNumber >= 1 && pageNumber !== state.branchPage) { state.branchPage = pageNumber; render(); var nextPage = byId('fundTrackingPage').querySelector('[data-branch-page="' + pageNumber + '"]'); if (nextPage) nextPage.focus({ preventScroll: true }); } }
    else if (target.hasAttribute('data-branch-sort')) { var column = Number(target.dataset.branchSort); if (column >= 0 && column < 6) { var scrollLeft = target.closest('.fm-tablewrap').scrollLeft; state.branchSort = { column: column, direction: state.branchSort && state.branchSort.column === column && state.branchSort.direction === 'asc' ? 'desc' : 'asc' }; state.branchPage = 1; render(); var nextHeading = byId('fundTrackingPage').querySelector('[data-branch-sort="' + column + '"]'); nextHeading.closest('.fm-tablewrap').scrollLeft = scrollLeft; nextHeading.focus({ preventScroll: true }); } }
    else if (target.dataset.page && menu().some(function (item) { return item[0] === target.dataset.page; })) { if(state.page==='fund_billing'&&target.dataset.page!=='fund_billing')window.FMFundBilling.close(); if(target.dataset.page.indexOf('excess_')===0)window.FMExcess.resetView(); state.page = target.dataset.page; state.metric = ''; state.drillBranch = ''; state.drillOwner = ''; state.elView = ''; state.elBranch = ''; state.selected.clear(); state.type = 'all'; state.treatmentType = 'all'; state.trackingStatus = 'all'; if(state.page==='claim_tracking')state.query=''; if(hasDateRange())state.dateRange='day'; state.filterDraft = appliedFilters(); if(mobileNavigation.matches)fundDisclosure.open=false; render(); window.scrollTo(0,0); }
    else if (target.hasAttribute('data-metric-back')) { state.metric = ''; render(); window.scrollTo(0,0); }
    else if (target.dataset.metricBranch && state.metric === 'el' && central() && model.branches.indexOf(target.dataset.metricBranch) !== -1) { state.branch = target.dataset.metricBranch; state.ownerFilter = 'all'; state.filterDraft = appliedFilters(); render(); }
    else if (target.hasAttribute('data-el-summary') && central() && state.page === 'dashboard') { state.elView = 'summary'; state.elBranch = ''; state.drillBranch = ''; state.drillOwner = ''; render(); }
    else if (target.dataset.elBranch && central() && state.page === 'dashboard' && state.elView === 'summary' && pageRows().some(function (row) { return row.branch === target.dataset.elBranch; })) { state.elView = 'branch'; state.elBranch = target.dataset.elBranch; render(); }
    else if (target.dataset.elBack && central() && state.page === 'dashboard') { state.elView = target.dataset.elBack === 'summary' ? 'summary' : ''; state.elBranch = ''; render(); }
    else if (target.dataset.drillBranch) { state.drillBranch = target.dataset.drillBranch; state.drillOwner = ''; render(); }
    else if (target.dataset.drillOwner) { if (!state.drillBranch) state.drillBranch = state.branch !== 'all' ? state.branch : (employeeById(target.dataset.drillOwner) || {}).branch || ''; state.drillOwner = target.dataset.drillOwner; render(); }
    else if (target.dataset.back) { if (target.dataset.back === 'branch') { state.drillBranch = ''; state.drillOwner = ''; } else state.drillOwner = ''; render(); }
    else if (target.hasAttribute('data-send')) sendSelected();
    else if (target.hasAttribute('data-csv')) exportCsv();
    else if (target.dataset.detail && r) showDetail(r);
    else if (target.dataset.trackingDetail && state.page === 'claim_tracking') { var tracked = pageRows().find(function (row) { return row.id === target.dataset.trackingDetail; }); if (tracked) showTrackingDetail(tracked); }
    else if (target.dataset.trackingConsider && state.page === 'claim_tracking') { var pendingClaim = pageRows().find(function (row) { return row.id === target.dataset.trackingConsider && row.status === 'รอพิจารณา'; }); if (pendingClaim) showTrackingDetail(pendingClaim, true); }
    else if (target.dataset.fix && r && r.status === 'reject') confirmAction('นำกลับเข้ารอวางบิล', 'ยืนยันแก้ไขรายการ ' + r.id + ' แล้ว?', function () { r.status = 'pending'; actionHistory(r,'แก้ไขแล้ว นำกลับเข้ารอวางบิล'); save(); render(); toast('นำรายการกลับเข้ารอวางบิลแล้ว'); });
    else if (target.dataset.reject && r && r.status === 'sent') confirmAction('จำลองบริษัทประกัน Reject', 'ย้ายรายการ ' + r.id + ' ไปคงค้างแก้ไข?', function () { r.status = 'reject'; r.rejectReason = 'บริษัทประกัน Reject (ข้อมูลจำลอง)'; actionHistory(r,'บริษัทประกัน Reject',r.rejectReason); save(); render(); toast('ย้ายรายการไปคงค้างแก้ไขแล้ว'); });
    else if (target.dataset.pay && r && r.type === 'hospital' && r.payment === 'waiting') confirmAction('ยืนยันโอนเงินสำเร็จ', 'โอนเงินให้โรงพยาบาลสำหรับรายการ ' + r.id + ' สำเร็จแล้ว?', function () { r.payment = 'paid'; r.status = 'pending'; actionHistory(r,'โอนเงินให้โรงพยาบาลสำเร็จ'); save(); render(); toast('ตัดยอดคงค้างโรงพยาบาล และเพิ่มรายการเข้ารอวางบิลแล้ว'); });
    else if (target.hasAttribute('data-add-el') && !central()) showElForm();
    else if (target.dataset.deleteEl) { var entry = scopedEl().find(function (x) { return x.id === target.dataset.deleteEl; }); if (entry && !central()) confirmAction('ลบรายการ Error Loss', 'ยืนยันลบ EL ของเคลม ' + entry.claimId + '?', function () { el = el.filter(function (x) { return x.id !== entry.id; }); save(); render(); toast('ลบรายการ EL แล้ว'); }); }
    else if (target.hasAttribute('data-search')) applyFilters();
    else if (target.hasAttribute('data-clear-filters')) resetFilters();
    else if (target.hasAttribute('data-modal-cancel')) closeModal();
    else if (target.hasAttribute('data-modal-confirm')) { var callback = state.modal; closeModal(); if (typeof callback === 'function') callback(); }
  }
  document.addEventListener('click', function (e) {
    var target = e.target.closest('[data-dashboard-metric],[data-branch-page],[data-branch-sort],[data-page],[data-metric-back],[data-metric-branch],[data-el-summary],[data-el-branch],[data-el-back],[data-drill-branch],[data-drill-owner],[data-back],[data-send],[data-csv],[data-detail],[data-tracking-detail],[data-fix],[data-reject],[data-pay],[data-add-el],[data-delete-el],[data-search],[data-clear-filters],[data-modal-cancel],[data-modal-confirm]');
    if (target) handleAction(target);
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'fmBranchPageSize') { var size = Number(e.target.value); if ([10,20,50].indexOf(size) !== -1) { if (state.page === 'dashboard') state.dashboardBranchPageSize = size; else state.branchPageSize = size; state.branchPage = 1; render(); byId('fmBranchPageSize').focus({ preventScroll: true }); } }
    else if (e.target.id === 'fmDemoAccount') { var account = demoAccounts.find(function (item) { return item.id === e.target.value; }); if (account) { var stayOnExcess = state.page.indexOf('excess_') === 0,stayOnFundBilling=state.page==='fund_billing'; state.accountId = account.id; state.role = account.role; state.personId = account.personId; state.page = stayOnExcess ? 'excess_record' : stayOnFundBilling ? 'fund_billing' : 'dashboard'; state.metric = ''; if (stayOnExcess) window.FMExcess.resetView(); if(stayOnFundBilling){window.FMFundBilling.close();window.FMFundBilling.reset();} resetFilters(); } }
    else if (e.target.id === 'fmBranch') { state.filterDraft.branch = e.target.value; state.filterDraft.ownerFilter = state.role === 'clag_user' ? person().id : 'all'; var employees = model.people.filter(function (p) { return (central() || p.branch === person().branch) && (state.filterDraft.branch === 'all' || p.branch === state.filterDraft.branch) && (state.role !== 'clag_user' || p.id === person().id); }); var employeeValues = (state.role === 'clag_user' ? [] : [['all',state.page === 'dashboard' ? 'ทั้งหมด' : 'พนักงานทั้งหมด']]).concat(employees.map(function (p) { return [p.id,employeeLabel(p)]; })); byId('fmPerson').innerHTML = options(employeeValues, state.filterDraft.ownerFilter); }
    else if (e.target.id === 'fmPerson') state.filterDraft.ownerFilter = e.target.value;
    else if (e.target.id === 'fmType') state.filterDraft.type = e.target.value;
    else if (e.target.id === 'fmTreatmentType') state.filterDraft.treatmentType = e.target.value;
    else if (e.target.id === 'fmTrackingStatus') state.filterDraft.trackingStatus = e.target.value;
    else if (e.target.id === 'fmDateRange' && ['day','week','month','all','custom'].indexOf(e.target.value) !== -1) { state.filterDraft.dateRange = e.target.value; var range = byId('fmCustomDateRange'); if (range) range.hidden = e.target.value !== 'custom'; }
    else if (e.target.id === 'fmDateStart' || e.target.id === 'fmDateEnd') { state.filterDraft[e.target.id === 'fmDateStart' ? 'dateStart' : 'dateEnd'] = e.target.value; var rangeError = byId('fmDateRangeError'); if (rangeError) rangeError.hidden = true; }
    else if (e.target.id === 'fmSelectAll') { byId('fundTrackingPage').querySelectorAll('.fm-select').forEach(function (box) { box.checked = e.target.checked; if (box.checked) state.selected.add(box.value); else state.selected.delete(box.value); }); }
    else if (e.target.classList.contains('fm-select')) { if (e.target.checked) state.selected.add(e.target.value); else state.selected.delete(e.target.value); var all = byId('fundTrackingPage').querySelectorAll('.fm-select'); var selectAll = byId('fmSelectAll'); if (selectAll) selectAll.checked = Array.from(all).every(function (box) { return box.checked; }); }
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'fmSearch') state.filterDraft.query = e.target.value; });
  document.addEventListener('keydown', function (e) { if (e.target.id === 'fmSearch' && e.key === 'Enter' && !e.isComposing) { e.preventDefault(); applyFilters(); } });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'fmElForm') return;
    e.preventDefault(); var f = e.target; var r = record(f.elements.claimId.value), raw = f.elements.amount.value;
    if (!r || r.payment !== 'paid' || !/^\d+(\.\d{1,2})?$/.test(raw) || Number(raw) <= 0 || !f.elements.reason.value.trim()) { toast('กรุณากรอกข้อมูลให้ถูกต้อง'); return; }
    var parts = raw.split('.'), satang = Number(parts[0]) * 100 + Number((parts[1] || '').padEnd(2,'0'));
    if (!Number.isSafeInteger(satang)) { toast('จำนวนเงินเกินขอบเขตข้อมูลจำลอง'); return; }
    el.unshift({ id: 'EL' + Date.now(), date: today(), claimId: r.id, type: r.type, branch: r.branch, owner: r.owner, category: f.elements.category.value, reason: f.elements.reason.value.trim(), amountSatang: satang, authorId: person().id, author: person().name });
    closeModal(); save(); render(); toast('บันทึก Error Loss แล้ว');
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.modal) closeModal(); });
  renderAccountSwitcher();
  window.FMExcess.bind({authorized:authorized, role:function(){return state.role;},person:person,central:central,render:render});
  window.FMFundBilling.bind();
  render();
})();
