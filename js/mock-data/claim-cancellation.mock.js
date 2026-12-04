/* Isolated cancellation demo catalog; no production records or APIs. */
(function () {
  'use strict';
  const names = ['กานดา วัฒนชัย','สมชาย ศรีสุข','พิมพ์ชนก ใจดี','ธนพล รุ่งเรือง','วิภา แสงทอง','นรินทร์ พัฒนกิจ','สุดารัตน์ มั่นคง','ปรีชา รัตนกุล','ชลธิชา บุญมี','อนันต์ เกษมสุข','มาลินี ทองดี','ณัฐพงษ์ วิริยะ'];
  const payments = ['ไม่มีรายการโอน','โอนไม่สำเร็จ','รอโอน','อยู่ระหว่างการโอน','โอนสำเร็จ'];
  const claims = names.map((name, i) => {
    const count = i % 3 === 0 ? 1 : i % 3 === 1 ? 2 : 3;
    const claimNo = 'CL690009' + String(101 + i);
    return {
      claimNo, insuredName: name, nationalId: '1103700' + String(100000 + i), appId: 'APP6900' + String(2001 + i),
      product: i % 2 ? 'PA' : 'PH', claimType: i % 2 ? 'เคลมโรงพยาบาล' : 'เคลมลูกค้า', notifiedAt: '2026-11-' + String(10 + i).padStart(2,'0'), claimStatus: 'เปิด',
      cases: Array.from({ length: count }, (_, j) => {
        const paymentStatus = payments[(i + j) % payments.length];
        const paidAmount = paymentStatus === 'โอนสำเร็จ' ? 2500 + i * 750 + j * 400 : 0;
        return {
          caseNo: 'CC6900' + String(31001 + i * 3 + j), treatmentAt: '2026-11-' + String(8 + i).padStart(2,'0'),
          hospital: ['โรงพยาบาลพระรามเก้า','โรงพยาบาลกรุงเทพ','โรงพยาบาลจุฬาลงกรณ์'][j % 3],
          treatmentType: j % 2 ? 'IPD' : 'OPD', claimedAmount: 5000 + i * 900 + j * 600, approvedAmount: 4000 + i * 700 + j * 500,
          paidAmount, caseStatus: 'เปิด', claimAdju: paymentStatus === 'โอนสำเร็จ' || paymentStatus === 'รอโอน' || paymentStatus === 'อยู่ระหว่างการโอน' ? 'อนุมัติ' : i % 4 === 0 ? 'รอพิจารณา' : 'อนุมัติ', paymentStatus,
          billingStatus: (i + j) % 3 === 0 ? 'วางบิลแล้ว' : 'ยังไม่วางบิล', cancellationRequest: '', blockedActions: [],
          transferGroup: i === 4 || i === 9 ? 'TR-GROUP-' + i : '', billingGroup: i === 4 || i === 9 ? 'BILL-GROUP-' + i : '',
          history: []
        };
      })
    };
  });
  claims[5].cases[0].caseStatus = 'ยกเลิก';
  claims[5].cases[0].blockedActions = ['โอนเงินใหม่','พิจารณา','อนุมัติ','วางบิลใหม่'];
  claims[5].cases[0].history.push({ type: 'ยกเลิก Case', at: '2026-11-28T10:30:00+07:00', reason: 'บันทึกข้อมูลผิดรายการ', detail: 'ตัวอย่างประวัติเดิม' });
  claims[6].cases.forEach(c => { c.caseStatus = 'ยกเลิก'; c.blockedActions = ['โอนเงินใหม่','พิจารณา','อนุมัติ','วางบิลใหม่']; c.history.push({ type:'ยกเลิกทั้ง Claim', at:'2026-11-29T09:00:00+07:00', reason:'แจ้งเคลมซ้ำ', detail:'ตัวอย่างประวัติเดิม' }); });
  claims[6].claimStatus = 'ยกเลิก';
  window.CLAIM_CANCELLATION_MOCK = claims;
})();
