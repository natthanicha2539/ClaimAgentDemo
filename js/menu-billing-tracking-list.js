/* Dashboard > ติดตามการวางบิล > รายการที่เลือก */
(function () {
  'use strict';
  var host = document.getElementById('billingTrackingListPage');
  if (!host) return;
  var current = null;
  function esc(value) { return String(value == null ? '' : value).replace(/[&<>"']/g,function (char) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]; }); }
  function money(satang) { return (Number(satang || 0) / 100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function count(value) { return Number(value || 0).toLocaleString('en-US'); }
  function claimDateDisplay(value) {
    var match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (match) return match[3] + '/' + match[2] + '/' + (Number(match[1]) + 543);
    match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(value || ''));
    if (match) return match[1] + '/' + match[2] + '/' + (Number(match[3]) < 2400 ? Number(match[3]) + 543 : match[3]);
    return value || '—';
  }
  function person(id) { return current.people.find(function (row) { return row.id === id; }); }
  function employee(id) { var row = person(id); return row ? row.employeeCode + ' – ' + row.name : '—'; }
  function status(row) { return ({pending:'รอวางบิล',reject:'Reject บ.ประกัน',sent:'วางบิลแล้ว',notpaid:'รอโอนเงิน รพ.'})[row.status] || row.status || '—'; }
  function back() { closeDialog(); if (typeof window.showBillingTrackingDashboard === 'function') window.showBillingTrackingDashboard(); }
  function closeDialog() { var dialog = host.querySelector('.btl-overlay'); if (dialog) dialog.remove(); }
  function detail(row) {
    var claim = current.metric === 'el' ? current.claims.find(function (item) { return item.id === row.claimId; }) : row;
    if (!claim) return;
    var fields = [
      ['เลขที่เคลม',claim.id],['ประเภทเคลม',claim.type === 'customer' ? 'เคลมลูกค้า' : 'เคลมโรงพยาบาล'],
      ['วันที่แจ้งเคลม',claimDateDisplay(claim.claimDate)],['รายการ / โรงพยาบาล',claim.hospital],['สาขา',claim.branch],
      ['ผู้รับผิดชอบ',employee(claim.owner)],['ยอดเคลม',money(claim.amountSatang) + ' บาท'],
      ['สถานะวางบิล',status(claim)],['สถานะเงิน รพ.',claim.type === 'hospital' ? (claim.payment === 'paid' ? 'โอนสำเร็จ' : 'รอโอน') : '—']
    ];
    if (current.metric === 'el') fields.push(['ประเภท Error Loss',row.category],['จำนวนเงิน EL',money(row.amountSatang) + ' บาท'],['เหตุผล / รายละเอียด',row.reason]);
    else if (claim.rejectReason) fields.push(['เหตุผล Reject',claim.rejectReason]);
    var history = (claim.history || []).map(function (entry) { return '<li>' + esc(entry.at) + ' · ' + esc(entry.event) + (entry.reason ? ' — ' + esc(entry.reason) : '') + '</li>'; }).join('') || '<li>ยังไม่มีประวัติการวางบิล</li>';
    host.insertAdjacentHTML('beforeend','<div class="btl-overlay"><div class="btl-dialog" role="dialog" aria-modal="true" aria-labelledby="btlDialogTitle"><div class="btl-dialog-head"><h2 id="btlDialogTitle">รายละเอียดเคลม ' + esc(claim.id) + '</h2><button type="button" data-btl-close aria-label="ปิดรายละเอียด">×</button></div><div class="btl-detail-grid">' + fields.map(function (field) { return '<div><span>' + esc(field[0]) + '</span><strong>' + esc(field[1]) + '</strong></div>'; }).join('') + '</div><h3>ประวัติรายการ</h3><ul>' + history + '</ul><button type="button" class="btl-btn btl-secondary" data-btl-close>ปิด</button></div></div>');
    host.querySelector('[data-btl-close]').focus();
  }
  window.claimAgentOpenBillingMetric = function (payload) {
    if (!payload || !Array.isArray(payload.rows) || !Array.isArray(payload.claims) || !Array.isArray(payload.people)) return;
    current = payload;
    var isEl = payload.metric === 'el';
    var amount = payload.rows.reduce(function (sum,row) { return sum + (Number(row.amountSatang) || 0); },0);
    var cols = isEl ? '<th>วันที่</th><th>เลขที่เคลม</th><th>ประเภทเคลม</th><th>สาขา / ผู้รับผิดชอบ</th><th>ประเภท EL</th><th>เหตุผล</th><th class="btl-num">จำนวนเงิน (บาท)</th><th>ติดตาม</th>' : '<th>เลขที่เคลม</th><th>ประเภทเคลม</th><th>รายการ / โรงพยาบาล</th><th>สาขา / ผู้รับผิดชอบ</th><th class="btl-num">ยอดเงิน (บาท)</th><th>สถานะ</th><th class="btl-num">ค้าง (วัน)</th><th>ติดตาม</th>';
    var body = payload.rows.map(function (row,index) {
      var claim = isEl ? payload.claims.find(function (item) { return item.id === row.claimId; }) : row;
      var branch = row.branch || (claim && claim.branch) || '—';
      return '<tr>' + (isEl ? '<td>' + esc(row.date) + '</td><td><b>' + esc(row.claimId) + '</b></td><td>' + (row.type === 'customer' ? 'เคลมลูกค้า' : 'เคลมโรงพยาบาล') + '</td><td>' + esc(branch) + '<small>' + esc(employee(row.owner)) + '</small></td><td>' + esc(row.category) + '</td><td>' + esc(row.reason) + '</td><td class="btl-num">' + money(row.amountSatang) + '</td>' : '<td><b>' + esc(row.id) + '</b></td><td>' + (row.type === 'customer' ? 'เคลมลูกค้า' : 'เคลมโรงพยาบาล') + '</td><td>' + esc(row.hospital) + '</td><td>' + esc(branch) + '<small>' + esc(employee(row.owner)) + '</small></td><td class="btl-num">' + money(row.amountSatang) + '</td><td>' + esc(status(row)) + '</td><td class="btl-num">' + count(row.day) + ' วัน</td>') + '<td><button type="button" class="btl-link" data-btl-detail="' + index + '">รายละเอียด</button></td></tr>';
    }).join('') || '<tr><td colspan="8" class="btl-empty">ไม่พบรายการที่ตรงกับเงื่อนไข</td></tr>';
    host.innerHTML = '<div class="btl-hero"><div><p>Dashboard / ติดตามการวางบิล</p><h1>' + esc(payload.title) + '</h1><span>ช่วงวันที่: ' + esc(payload.range) + ' · ข้อมูลจำลองตามสิทธิ์และตัวกรองที่เลือก</span></div><button type="button" class="btl-btn btl-back" data-btl-back>← กลับ Dashboard</button></div><div class="btl-summary"><div><span>จำนวนรายการ</span><strong>' + count(payload.rows.length) + '</strong><small>รายการ</small></div><div><span>จำนวนเงินรวม</span><strong>' + money(amount) + '</strong><small>บาท</small></div></div><section class="btl-card"><div class="btl-card-head"><h2>รายการ' + esc(payload.title) + '</h2><span>' + count(payload.rows.length) + ' รายการ</span></div><div class="btl-tablewrap" tabindex="0"><table><thead><tr>' + cols + '</tr></thead><tbody>' + body + '</tbody></table></div></section>';
    if (typeof window.claimMoneyShowPage === 'function') window.claimMoneyShowPage('billingTrackingListPage','ติดตามการวางบิล','Dashboard / ติดตามการวางบิล / ' + payload.title);
    else { document.querySelectorAll('main .page').forEach(function (page) { page.classList.add('hidden'); }); host.classList.remove('hidden'); }
    window.scrollTo(0,0);
  };
  window.addEventListener('message',function (event) {
    var frame = document.getElementById('fundPreviewMovedFrame');
    if (!frame || event.source !== frame.contentWindow || !event.data || event.data.type !== 'claimagent:billing-metric') return;
    window.claimAgentOpenBillingMetric(event.data.payload);
  });
  host.addEventListener('click',function (event) {
    var button = event.target.closest('[data-btl-back],[data-btl-detail],[data-btl-close]');
    if (!button) { if (event.target.classList.contains('btl-overlay')) closeDialog(); return; }
    if (button.hasAttribute('data-btl-back')) back();
    else if (button.hasAttribute('data-btl-close')) closeDialog();
    else if (current && button.hasAttribute('data-btl-detail')) { var row = current.rows[Number(button.dataset.btlDetail)]; if (row) detail(row); }
  });
  document.addEventListener('keydown',function (event) { if (event.key === 'Escape' && !host.classList.contains('hidden')) closeDialog(); });
})();
