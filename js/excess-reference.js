/* Shared EX reference for excess records created in the static Demo. */
(function (root) {
  'use strict';
  function next(rows, bangkokTime) {
    var date = String(bangkokTime || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      date = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit'
      }).format(new Date());
    }
    var prefix = 'EX' + String(Number(date.slice(0, 4)) + 543).slice(-2) + date.slice(5, 7);
    var highest = (Array.isArray(rows) ? rows : []).reduce(function (number, row) {
      var id = String(row && row.id || '');
      return id.startsWith(prefix) && /^EX\d{10}$/.test(id)
        ? Math.max(number, Number(id.slice(-6))) : number;
    }, 0);
    if (highest >= 999999) throw new Error('เลขที่รายการส่วนเกินของเดือนนี้เต็มแล้ว');
    return prefix + String(highest + 1).padStart(6, '0');
  }
  root.ClaimAgentExcessReference = Object.freeze({ next: next });
})(window);
