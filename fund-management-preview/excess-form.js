/* A4 consent form for paying an excess claim by money or points. */
(function (root) {
  'use strict';
  var FONT = '"TH Sarabun", sans-serif';
  var navy = '#203b53', ink = '#102635', muted = '#3f5362';
  var grid = '#b8c3cc', soft = '#f3f6f8';

  function bahtWords(value) {
    if (value === '' || value == null || !Number.isFinite(Number(value))) return '';
    var amount = Math.round(Number(value) * 100), whole = Math.floor(amount / 100), satang = amount % 100;
    var digits = ['ศูนย์','หนึ่ง','สอง','สาม','สี่','ห้า','หก','เจ็ด','แปด','เก้า'];
    var places = ['','สิบ','ร้อย','พัน','หมื่น','แสน'];
    function six(n) {
      if (!n) return '';
      var s = String(n), out = '';
      for (var i = 0; i < s.length; i++) {
        var d = Number(s[i]), place = s.length - i - 1;
        if (!d) continue;
        if (place === 1 && d === 1) out += 'สิบ';
        else if (place === 1 && d === 2) out += 'ยี่สิบ';
        else if (place === 0 && d === 1 && s.length > 1) out += 'เอ็ด';
        else out += digits[d] + places[place];
      }
      return out;
    }
    function all(n) { return n < 1000000 ? six(n) : all(Math.floor(n / 1000000)) + 'ล้าน' + six(n % 1000000); }
    return (whole ? all(whole) : digits[0]) + 'บาท' + (satang ? six(satang) + 'สตางค์' : 'ถ้วน');
  }

  async function draw(record) {
    await document.fonts.load('26px "TH Sarabun"');
    await document.fonts.load('bold 32px "TH Sarabun"');
    var canvas = document.createElement('canvas');
    canvas.width = 1240; canvas.height = 1754;
    var g = canvas.getContext('2d');
    var navy = '#245076', paleBlue = '#d9eaf7', subtitleBlue = '#e9f3f9';
    var cream = '#fffdf3', grid = '#9eaab2', text = '#222b33', orange = '#f9e0d5';
    var owner = record.owner || {};
    var sameActor = !owner.employeeCode || owner.employeeCode === record.actorCode;
    g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height);

    function box(x, y, width, height, fill, border) {
      g.fillStyle = fill; g.fillRect(x, y, width, height);
      if (border) { g.strokeStyle = border; g.lineWidth = 1; g.strokeRect(x + .5, y + .5, width - 1, height - 1); }
    }
    function txt(value, x, y, size, bold, align, maxWidth, color) {
      g.font = (bold ? 'bold ' : '') + size + 'px ' + FONT;
      g.fillStyle = color || text; g.textAlign = align || 'left'; g.textBaseline = 'middle';
      g.fillText(String(value == null ? '' : value), x, y, maxWidth);
      g.textAlign = 'left';
    }
    function wrap(value, x, y, maxWidth, size, lineHeight, maxLines, color) {
      var source = String(value || ''), lines = [], current = '';
      g.font = size + 'px ' + FONT;
      Array.from(source).forEach(function (ch) {
        if (ch === '\n') { lines.push(current); current = ''; return; }
        if (current && g.measureText(current + ch).width > maxWidth) { lines.push(current); current = ch; }
        else current += ch;
      });
      if (current) lines.push(current);
      lines.slice(0, maxLines).forEach(function (line, i) { txt(line, x, y + i * lineHeight, size, false, 'left', maxWidth, color); });
    }
    function bar(title, y) {
      box(104, y, 1032, 31, navy);
      txt(title, 108, y + 15, 26, true, 'left', 1020, '#fff');
    }
    function pairRow(y, leftLabel, leftValue, rightLabel, rightValue) {
      box(104, y, 185, 31, paleBlue);
      box(289, y, 391, 31, cream);
      box(680, y, 232, 31, paleBlue);
      box(912, y, 224, 31, cream);
      txt(leftLabel, 108, y + 16, 24, false, 'left', 177);
      txt(leftValue, 293, y + 16, 25, false, 'left', 382);
      txt(rightLabel, 684, y + 16, 24, false, 'left', 224);
      txt(rightValue, 916, y + 16, 25, false, 'left', 216);
    }
    function amount(value) {
      return value === '' || value == null || !Number.isFinite(Number(value)) ? '' : Number(value).toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits:2});
    }
    function date(value) {
      if (!value) return '';
      var d = new Date(value);
      return Number.isNaN(d.valueOf()) ? '' : new Intl.DateTimeFormat('th-TH', {timeZone:'Asia/Bangkok', day:'2-digit', month:'2-digit', year:'numeric'}).format(d);
    }
    function dateLong(value) {
      if (!value) return '';
      var d = new Date(value);
      return Number.isNaN(d.valueOf()) ? '' : new Intl.DateTimeFormat('th-TH', {timeZone:'Asia/Bangkok', day:'numeric', month:'long', year:'numeric'}).format(d);
    }
    function signature(x, y, title, name, signedDate) {
      var width = 300;
      txt(title, x + width / 2, y, 23, true, 'center', width);
      txt('ลงชื่อ', x + 4, y + 61, 22, false, 'left', 48);
      txt(name || '........................................', x + 60, y + 61, 22, false, 'left', 236);
      txt('วันที่', x + 4, y + 94, 22, false, 'left', 48);
      txt(signedDate || '........................................', x + 60, y + 94, 22, false, 'left', 236);
    }

    box(104, 112, 1032, 47, navy);
    txt('แบบฟอร์มใบยินยอมชำระเงิน หรือ แต้ม', 620, 136, 32, true, 'center', 1000, '#fff');
    box(104, 159, 1032, 27, subtitleBlue);
    txt('ใช้สำหรับบันทึกข้อเท็จจริง ยอดเงิน และแนวทางดำเนินการ — โปรดกรอกข้อมูลให้ครบถ้วนและตรวจสอบก่อนลงนาม', 620, 173, 20, false, 'center', 1010, '#5b6570');

    var meta = [
      [104,185,'เลขที่เอกสาร', paleBlue], [289,120,record.documentNo || '',cream],
      [409,146,'วันที่จัดทำ',paleBlue], [555,125,date(record.preparedAt),cream],
      [680,232,'ประเภทรายการรับแจ้ง',paleBlue], [912,224,record.notificationType || '',cream]
    ];
    meta.forEach(function (cell) { box(cell[0], 203, cell[1], 35, cell[3]); txt(cell[2], cell[0] + cell[1] / 2, 221, 24, false, 'center', cell[1] - 7); });

    bar('1. ข้อมูลหน่วยงานและพนักงานผู้ทำรายการ/เจ้าของผลงาน', 251);
    pairRow(282, 'รหัสพนักงาน', owner.employeeCode || record.actorCode, 'ตำแหน่ง', owner.position || (sameActor ? record.actorPosition : ''));
    pairRow(313, 'ชื่อ–นามสกุล', owner.name || record.actorName, 'สายงาน', owner.department || (sameActor ? record.actorDepartment : ''));
    pairRow(344, 'หน่วยงาน/สาขา', owner.branch || record.actorBranch, 'หมายเลขโทรศัพท์', owner.phone || (sameActor ? record.actorPhone : ''));

    bar('2. รายละเอียดกรณี / ข้อมูลผู้เอาประกันภัย', 394);
    pairRow(425, 'ผลิตภัณฑ์', record.product, 'เลขที่เคลม (CL)', record.cl);
    pairRow(456, 'ชื่อลูกค้า / ผู้เอาประกัน', record.insured, 'เลขที่เคส (CC,COL)', record.cc);
    pairRow(487, 'เลขที่อ้างอิง/เลขกรมธรรม์', record.referenceNo, 'ประเภท', record.excessType || 'จ่ายเกิน');
    pairRow(518, 'สถานศึกษา/หน่วยงาน', record.school, 'ยอดเงิน', amount(record.amount));
    box(104, 549, 185, 62, paleBlue);
    box(289, 549, 847, 62, cream);
    txt('รายละเอียดข้อเท็จจริง /', 108, 568, 23, false, 'left', 177);
    txt('เอกสารอ้างอิง', 108, 593, 23, false, 'left', 177);
    wrap(record.factDetails, 293, 565, 832, 22, 20, 3);

    bar('3. รายการยอดเงินที่เกี่ยวข้อง', 627);
    var edges = [104,153,409,769,913,1136];
    var headers = ['ลำดับ','รายการ','รายการค่ารักษา','วันที่เข้ารับการรักษา','จำนวนเงิน (บาท)'];
    headers.forEach(function (header, i) {
      box(edges[i], 658, edges[i+1]-edges[i], 31, paleBlue, grid);
      txt(header, (edges[i]+edges[i+1])/2, 674, 23, false, 'center', edges[i+1]-edges[i]-7);
    });
    for (var i = 0; i < 5; i++) box(edges[i], 689, edges[i+1]-edges[i], 31, '#fff', grid);
    txt('1', 128, 705, 23, false, 'center');
    txt(record.lineItem || record.cc || '', 158, 705, 23, false, 'left', 245);
    txt(record.paymentReason || record.excessReason || '', 414, 705, 23, false, 'left', 350);
    txt(record.treatmentDate || '', 774, 705, 23, false, 'left', 134);
    txt(amount(record.amount), 1130, 705, 23, false, 'right', 208);
    box(104, 720, 305, 30, '#dceff2', grid);
    box(409, 720, 592, 30, '#dceff2', grid);
    box(1001, 720, 135, 30, '#dceff2', grid);
    txt('รวมยอดเงินตามรายการ', 256, 735, 23, true, 'center', 295);
    txt(amount(record.amount) ? bahtWords(record.amount) : '', 705, 735, 23, true, 'center', 570);
    txt(amount(record.amount), 1130, 735, 23, true, 'right', 126);

    bar('4. วิธีชำระ / แผนการชำระ (เลือกได้ตามข้อเท็จจริงและระเบียบบริษัทฯ)', 768);
    pairRow(799, 'วิธีชำระ', record.paymentMethod, 'จำนวนงวด', record.installments);
    pairRow(830, 'ยอดชำระต่องวด (บาท)', amount(record.installmentAmount), 'เริ่มชำระงวดแรก', record.firstInstallment);

    txt('ข้อควรทราบ :', 108, 892, 24, true);
    txt('1. โปรดตรวจสอบความถูกต้องของรายการ ชื่อสกุล รหัสพนักงาน วิธีการชำระ /แผนการชำระ และยอดเงินให้ถูกต้อง', 108, 925, 23, false, 'left', 1024);
    txt('2. กรณีมีข้อสงสัย ต้องการสอบถามข้อมูลเพิ่มเติม กรุณาติดต่อผู้จัดทำ ตามที่ระบุด้านท้ายหนังสือฉบับนี้', 108, 958, 23, false, 'left', 1024);
    txt('3. โปรดลงนามและตอบกลับ ภายใน 7 วัน หลังได้รับแจ้ง โปรดส่งกลับผ่าน E-mail : Claimaudit@siamsmile.co.th', 108, 991, 23, false, 'left', 1024);
    if (record.note) wrap('หมายเหตุเพิ่มเติม: ' + record.note, 108, 1030, 1024, 22, 25, 2);

    box(104, 1075, 1032, 30, orange);
    txt('คำรับรอง : ข้าพเจ้าพนักงานผู้ให้ความยินยอม ได้รับทราบและตรวจสอบรายละเอียดครบถ้วนแล้ว ยินยอมและมีความประสงค์ให้ดำเนินการตามรายละเอียดในเอกสารต่อไป', 108, 1090, 22, true, 'left', 1022, '#a4322b');

    signature(145, 1140, 'ผู้จัดทำ / ผู้บันทึก', record.actorName, dateLong(record.preparedAt));
    signature(460, 1140, 'พนักงานผู้ให้ความยินยอมและรับรองข้อมูล', '', '');
    signature(775, 1140, 'หัวหน้างาน', '', '');
    signature(145, 1285, 'ผู้อำนวยการสาขา', '', '');
    signature(460, 1285, 'ผู้บริหารสาขา', '', '');
    signature(775, 1285, 'ประธานสาขา', '', '');
    return canvas;
  }

  root.FMExcessForm=Object.freeze({draw:draw,bahtWords:bahtWords});
})(window);
