/* Downloadable claim forms from the supplied PDF archive. */
(function () {
  'use strict';
  var forms = [
    { title:'หนังสือรับรองการใช้สิทธิ์เบิกค่ารักษาพยาบาล - PH', files:[], unavailableReason:'filled' },
    { title:'หนังสือรับรองการใช้สิทธิ์เบิกค่ารักษาพยาบาล - PA', files:[], unavailableReason:'filled' },
    { title:'บันทึกรับเงินค่าสินไหม - PH', files:[], unavailableReason:'filled' },
    { title:'แบบเรียกร้องค่าสินไหมทดแทน - PH', files:[], unavailableReason:'filled' },
    { title:'แบบเรียกร้องค่าสินไหมทดแทน (โอนแยก) - PH', files:[], unavailableReason:'filled' },
    { title:'แบบเรียกร้องค่าสินไหมทดแทน - PA (มี 2 แผ่น)', files:[], unavailableReason:'filled' },
    { title:'หนังสือรับรองการจ่าย', files:[], unavailableReason:'filled' },
    { title:'หนังสือมอบอำนาจเรียกร้องร้องสินไหม', files:[], unavailableReason:'filled' },
    { title:'ใบคำขอประวัติลูกค้า', files:[], unavailableReason:'filled' },
    { title:'เอกสารแนบท้ายระยะเวลารอคอย 120 วัน', files:[['PDF','waiting-period-120-days.pdf']] },
    { title:'หนังสือแจ้งลูกค้าประสงค์ชำระส่วนเกินค่ารักษาพยาบาล', files:[['1 กธ.','excess-payment-one-policy.pdf'],['2 กธ.','excess-payment-two-policies.pdf']] },
    { title:'แบบ ร.ส.1-2 (สีเหลือง)', files:[['PDF','rs-1-2-yellow.pdf']] },
    { title:'แบบ ร.ส.1-1(สีเขียว)', files:[['PDF','rs-1-1-green.pdf']] },
    { title:'หนังสือมอบอำนาจขอประวัติการรักษา', files:[['PDF','medical-history-authorization.pdf']] },
    { title:'หนังสือยินยอมให้เปิดเผยประวัติ', files:[['PDF','medical-history-consent.pdf']] },
    { title:'แบบ ร.ส. 1-4 บันทึกไม่รับเงินค่าสินไหมทดแทน (ปฏิเสธปิดเคส)', files:[['PDF','rs-1-4-decline-payment.pdf']] },
    { title:'แบบร.ส. 1-5 บันทึกรับเงินค่าเบี้ยประกัน (บอกล้าง)', files:[['PDF','rs-1-5-premium-receipt.pdf']] },
    { title:'ข้อยกเว้น กธ. PA + PH', files:[] },
    { title:'หนังสือปฏิเสธสินไหม', files:[] }
  ];
  var page = document.getElementById('claimFormsPage');
  var menu = document.getElementById('menuFormDownloads');
  if (!page || !menu) return;
  function byId(id) { return document.getElementById(id); }
  function esc(value) { return String(value).replace(/[&<>"']/g,function (ch) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]; }); }
  function renderRows(query) {
    var term = query.trim().toLocaleLowerCase('th-TH');
    var matched = forms.map(function (form, index) { return { form:form, number:index+1 }; }).filter(function (entry) {
      return !term || (entry.form.title + ' ' + entry.form.files.map(function (file) { return file[0]; }).join(' ')).toLocaleLowerCase('th-TH').indexOf(term) !== -1;
    });
    byId('caFormsCount').textContent = 'แสดง ' + matched.length + ' จาก ' + forms.length + ' รายการ';
    byId('caFormsClear').hidden = !query;
    byId('caFormsList').innerHTML = matched.length ? matched.map(function (entry) {
      var form = entry.form;
      var actions = form.files.length ? form.files.map(function (file) {
        var downloadName = form.title + (form.files.length > 1 ? ' - ' + file[0].split(' · ')[0] : '') + '.pdf';
        return '<a class="ca-forms-file-link" href="assets/downloadable-forms/' + esc(file[1]) + '" data-file-name="' + esc(downloadName) + '" aria-label="รับไฟล์ PDF ' + esc(form.title + ' ' + file[0]) + '" target="_blank" rel="noopener"><span class="material-icons-round" aria-hidden="true">download</span>' + esc(form.files.length > 1 ? file[0] : 'ดาวน์โหลด PDF') + '</a>';
      }).join('') : '<span class="ca-forms-unavailable"><span class="material-icons-round" aria-hidden="true">schedule</span>' + (form.unavailableReason === 'filled' ? 'ยังไม่มีฟอร์มเปล่า' : 'ยังไม่มีไฟล์') + '</span>';
      var description = form.files.length ? (form.files.length > 1 ? 'มี ' + form.files.length + ' ไฟล์ให้เลือก' : 'ไฟล์ PDF แบบฟอร์มเปล่า') : form.unavailableReason === 'filled' ? 'ไฟล์ที่ได้รับมีข้อมูลกรอกอยู่ จึงยังไม่เปิดให้ดาวน์โหลด' : 'ไม่พบไฟล์ตรงกับรายการนี้ในชุดเอกสารที่ได้รับ';
      return '<li class="ca-forms-row' + (form.files.length ? '' : ' is-unavailable') + '"><span class="ca-forms-number">' + String(entry.number).padStart(2,'0') + '</span><div class="ca-forms-copy"><h3>' + esc(form.title) + '</h3><p>' + description + '</p></div><div class="ca-forms-actions">' + actions + '</div></li>';
    }).join('') : '<li class="ca-forms-empty">ไม่พบแบบฟอร์มที่ตรงกับคำค้น</li>';
  }
  function setMenuActive(active) {
    menu.classList.toggle('bg-white', active);
    menu.classList.toggle('text-brand-700', active);
    menu.classList.toggle('font-bold', active);
    menu.classList.toggle('shadow', active);
    menu.classList.toggle('text-white/85', !active);
    menu.classList.toggle('font-semibold', !active);
    if (active) menu.setAttribute('aria-current','page'); else menu.removeAttribute('aria-current');
  }
  function show() {
    if (typeof window.claimMoneyShowPage === 'function') window.claimMoneyShowPage('claimFormsPage','ดาวน์โหลดแบบฟอร์ม','ดาวน์โหลดแบบฟอร์ม');
    else { document.querySelectorAll('main .page').forEach(function (node) { node.classList.add('hidden'); }); page.classList.remove('hidden'); }
    setMenuActive(true);
    document.title = 'ดาวน์โหลดแบบฟอร์ม — ClaimAgent';
  }
  function init() {
    if (typeof claimPages !== 'undefined' && Array.isArray(claimPages) && claimPages.indexOf(page.id) === -1) claimPages.push(page.id);
    page.innerHTML = '<div class="ca-forms-shell"><header class="ca-forms-hero"><span class="ca-forms-hero-icon material-icons-round" aria-hidden="true">folder_open</span><div><span class="ca-forms-eyebrow">คลังเอกสารเคลม</span><h1 id="caFormsTitle">ดาวน์โหลดแบบฟอร์ม</h1><p>ดาวน์โหลดเฉพาะไฟล์ PDF แบบฟอร์มเปล่าที่ตรวจแล้ว</p></div><span class="ca-forms-total">' + forms.filter(function (form) { return form.files.length; }).length + ' รายการพร้อมดาวน์โหลด</span></header><section class="ca-forms-panel" aria-label="รายการแบบฟอร์ม"><div class="ca-forms-toolbar"><div><h2>รายการแบบฟอร์ม</h2><p id="caFormsCount" aria-live="polite"></p></div><label class="ca-forms-search"><span class="material-icons-round" aria-hidden="true">search</span><span class="sr-only">ค้นหาแบบฟอร์ม</span><input id="caFormsSearch" type="search" placeholder="ค้นหาชื่อแบบฟอร์ม" autocomplete="off"><button id="caFormsClear" type="button" aria-label="ล้างคำค้น" hidden><span class="material-icons-round" aria-hidden="true">close</span></button></label></div><ol id="caFormsList" class="ca-forms-list"></ol></section></div>';
    renderRows('');
    byId('caFormsSearch').addEventListener('input',function () { renderRows(this.value); });
    byId('caFormsClear').addEventListener('click',function () { var input=byId('caFormsSearch');input.value='';renderRows('');input.focus(); });
    page.addEventListener('click',function (event) {
      var link = event.target.closest && event.target.closest('a.ca-forms-file-link');
      if (!link || !page.contains(link)) return;
      event.preventDefault();
      var file = document.createElement('a');
      file.href = link.href;
      file.download = link.dataset.fileName;
      file.click();
    });
    menu.addEventListener('click',show);
    document.querySelectorAll('aside button[id^="menu"],aside button[id^="submenu"]').forEach(function (button) {
      if (button !== menu) button.addEventListener('click',function () { setMenuActive(false); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded',init,{once:true}); else init();
  window.showFormDownloadsPage = show;
})();
