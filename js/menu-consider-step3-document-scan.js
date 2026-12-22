/* พิจารณาเคลม: เลือกเอกสารประกอบใน Step 3 (ข้อมูลในหน้าจอ Demo เท่านั้น) */
(function () {
  'use strict';

  const paneSelector = '#considerCustomerDetailPage #ccStepPane3, #considerHospitalOpdFullPage #hfStepPane3, #considerHospitalOpdHalfPage #hhStepPane3';
  const scanSelector = '[data-consider-step3-scan], .opd-half-search-doc-btn';

  function scanColumnIndex(row) {
    const headers = Array.from(row.closest('table')?.querySelectorAll('thead th') || []);
    return headers.findIndex(header => header.textContent.replace(/\s+/g, '').includes('จำนวนเอกสาร'));
  }

  document.addEventListener('click', function (event) {
    const button = event.target.closest?.(scanSelector);
    const pane = button?.closest(paneSelector);
    if (!pane || !button.closest('tr')) return;

    event.preventDefault();
    event.stopPropagation();
    const row = button.closest('tr');
    let input = row.querySelector('[data-consider-step3-file-input]');
    if (!input) {
      input = document.createElement('input');
      input.type = 'file';
      input.accept = '.pdf,.jpg,.jpeg,.png,image/*';
      input.multiple = true;
      input.hidden = true;
      input.dataset.considerStep3FileInput = '';
      button.after(input);
      input.addEventListener('change', function () {
        if (!input.files?.length) return;
        const index = scanColumnIndex(row);
        const countCell = index >= 0 ? row.cells[index] : null;
        const count = countCell?.querySelector('[data-doc-count],.opd-half-doc-count') || countCell;
        if (count) count.textContent = String(input.files.length);
        const detail = row.querySelector('button[title="ดูรายละเอียด"],.opd-half-view-doc-btn');
        if (detail) detail.title = Array.from(input.files, file => file.name).join('\n');
      });
    }
    input.click();
  }, true);
})();
