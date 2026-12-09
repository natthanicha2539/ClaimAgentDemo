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
          paidAmount, chiefComplaint: ['ไข้และไอ','ปวดท้อง','ปวดศีรษะ','บาดเจ็บบริเวณข้อเท้า'][(i+j)%4], caseStatus: 'เปิด', claimAdju: paymentStatus === 'โอนสำเร็จ' || paymentStatus === 'รอโอน' || paymentStatus === 'อยู่ระหว่างการโอน' ? 'อนุมัติ' : i % 4 === 0 ? 'รอพิจารณา' : 'อนุมัติ', paymentStatus,
          billingStatus: (i + j) % 3 === 0 ? 'วางบิลแล้ว' : 'ยังไม่วางบิล', cancellationRequest: '', blockedActions: [],
          transferGroup: i === 4 || i === 9 ? 'TR-GROUP-' + i : '', billingGroup: i === 4 || i === 9 ? 'BILL-GROUP-' + i : '',
          history: []
        };
      })
    };
  });
  /* Reference screen: a complete three Case hospital Claim for CL and CC search examples. */
  const reference=claims[1];
  reference.insuredName='สมชาย ใจดี';
  reference.product='PH';
  reference.claimType='เคลมโรงพยาบาล';
  reference.notifiedAt='2026-11-10';
  const referenceCases=[
    ['CC690031002','OPD','2026-11-08','2026-11-08','2026-11-08','ไข้ ไอ และเจ็บคอ','ไข้ ไอ และเจ็บคอ',8500,8000],
    ['CC690031003','IPD','2026-11-14','2026-11-15','2026-11-17','ปวดท้องและอาเจียน เข้ารับการรักษาในโรงพยาบาล','ปวดท้องและอาเจียน',12000,10000],
    ['CC690031004','OPD','2026-11-20','2026-11-20','2026-11-20','บาดเจ็บบริเวณข้อเท้า','เจ็บข้อเท้า',3500,3000]
  ];
  reference.cases=referenceCases.map(([caseNo,treatmentType,eventAt,admitAt,dischargeAt,illness,chiefComplaint,claimedAmount,approvedAmount])=>({
    caseNo,treatmentType,eventAt,admitAt,dischargeAt,illness,chiefComplaint,claimedAmount,approvedAmount,
    treatmentAt:admitAt,hospital:'โรงพยาบาลพระรามเก้า',paidAmount:0,caseStatus:'เปิด',claimAdju:'อนุมัติ',
    paymentStatus:'ไม่มีรายการโอน',billingStatus:'ยังไม่วางบิล',cancellationRequest:'',blockedActions:[],transferGroup:'',billingGroup:'',history:[]
  }));
  claims[5].cases[0].caseStatus = 'Close';
  claims[5].cases[0].blockedActions = ['โอนเงินใหม่','พิจารณา','อนุมัติ','วางบิลใหม่'];
  claims[5].cases[0].history.push({ type: 'ยกเลิก Case', at: '2026-11-28T10:30:00+07:00', reason: 'บันทึกข้อมูลผิดรายการ', detail: 'ตัวอย่างประวัติเดิม' });
  claims[6].cases.forEach(c => { c.caseStatus = 'Close'; c.blockedActions = ['โอนเงินใหม่','พิจารณา','อนุมัติ','วางบิลใหม่']; c.history.push({ type:'ยกเลิกทั้ง Claim', at:'2026-11-29T09:00:00+07:00', reason:'แจ้งเคลมซ้ำ', detail:'ตัวอย่างประวัติเดิม' }); });
  claims[6].claimStatus = 'Close';
  /* Dedicated mockup records for pre-cancellation checks and exception notices. */
  const demoClaim=(base,claimNo,caseNo,insuredName,overrides={})=>({
    ...base,claimNo,insuredName,claimStatus:'เปิด',demoSaveFailure:false,demoStaleOnConfirm:false,
    cases:[{...base.cases[0],caseNo,caseStatus:'เปิด',cancellationRequest:'',blockedActions:[],history:[],...overrides}]
  });
  claims.push(demoClaim(claims[3],'CL690009113','CC690031037','ตัวอย่าง ตรวจผลธนาคาร',{paymentStatus:'อยู่ระหว่างการโอน',billingStatus:'ยังไม่วางบิล',cancellationRequest:''}));
  claims.push(demoClaim(claims[7],'CL690009114','CC690031038','ตัวอย่าง ระงับคำสั่งโอน',{paymentStatus:'รอโอน',billingStatus:'ยังไม่วางบิล',cancellationRequest:''}));
  claims.push({...demoClaim(claims[0],'CL690009115','CC690031039','ตัวอย่าง บันทึกไม่สำเร็จ',{paymentStatus:'ไม่มีรายการโอน',billingStatus:'ยังไม่วางบิล'}),demoSaveFailure:true});
  claims.push({...demoClaim(claims[0],'CL690009116','CC690031040','ตัวอย่าง ข้อมูลเปลี่ยน',{paymentStatus:'ไม่มีรายการโอน',billingStatus:'ยังไม่วางบิล'}),demoStaleOnConfirm:true});
  [
    ['CL690009117','CC690031041','ตรวจผลธนาคาร: โอนสำเร็จ'],
    ['CL690009118','CC690031042','ตรวจผลธนาคาร: โอนไม่สำเร็จ'],
    ['CL690009119','CC690031043','ตรวจผลธนาคาร: ยังไม่ได้รับผล'],
    ['CL690009120','CC690031044','ตรวจผลธนาคาร: ตรวจสอบไม่สำเร็จ']
  ].forEach(([claimNo,caseNo,insuredName])=>claims.push(demoClaim(claims[3],claimNo,caseNo,insuredName,{paymentStatus:'อยู่ระหว่างการโอน',paidAmount:0,billingStatus:'ยังไม่วางบิล',claimAdju:'อนุมัติ'})));
  [
    ['CL690009121','CC690031045','ระงับคำสั่งโอน: สำเร็จ'],
    ['CL690009122','CC690031046','ระงับคำสั่งโอน: ไม่สำเร็จ']
  ].forEach(([claimNo,caseNo,insuredName])=>claims.push(demoClaim(claims[7],claimNo,caseNo,insuredName,{paymentStatus:'รอโอน',paidAmount:0,billingStatus:'ยังไม่วางบิล',claimAdju:'อนุมัติ'})));
  window.CLAIM_CANCELLATION_MOCK = claims;
})();
