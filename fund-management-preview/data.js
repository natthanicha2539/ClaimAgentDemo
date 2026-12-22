/* Standalone Fund Management V3 review data. Every monetary value is integer satang. */
(function (root) {
  'use strict';
  var branches = [
    'เชียงใหม่', 'เชียงใหม่2+แม่ฮ่องสอน', 'เชียงใหม่3(ฝาง)', 'เชียงราย', 'เทิงเชียงราย', 'พะเยา', 'ลำปาง', 'ลำพูน', 'แพร่', 'น่าน', 'อุตรดิตถ์',
    'พิษณุโลก', 'กำแพงเพชร', 'ตาก', 'สุโขทัย', 'พิจิตร', 'ชัยนาท', 'นครสวรรค์', 'อุทัยธานี', 'ลพบุรี', 'อยุธยา', 'อ่างทอง+สิงห์บุรี',
    'เลย', 'ขอนแก่น', 'ชุมแพขอนแก่น', 'หนองบัวลำภู', 'มหาสารคาม', 'นครพนม', 'บึงกาฬ', 'สกลนคร', 'หนองคาย', 'อุดรธานี',
    'กาฬสินธุ์', 'มุกดาหาร', 'ยโสธร+อำนาจเจริญ', 'ร้อยเอ็ด', 'บุรีรัมย์', 'ศรีสะเกษ', 'สุรินทร์', 'อุบลราชธานี', 'เพชรบูรณ์',
    'ชัยภูมิ', 'นครราชสีมา', 'นครราชสีมา2(พิมาย)', 'สระบุรี', 'ฉะเชิงเทรา', 'ปราจีนบุรี+นครนายก', 'สระแก้ว', 'จันทบุรี', 'ชลบุรี',
    'ตราด', 'ระยอง', 'ปทุมธานี', 'นนทบุรี', 'กรุงเทพมหานคร', 'สมุทรปราการ', 'เพชรบุรี', 'กาญจนบุรี', 'ประจวบคีรีขันธ์', 'ราชบุรี',
    'สุพรรณบุรี', 'นครปฐม+สมุทรสาคร', 'กระบี่', 'ชุมพร', 'พังงา+ภูเก็ต', 'ระนอง', 'สุราษฎร์ธานี', 'ตรัง', 'นครศรีธรรมราช',
    'พัทลุง', 'สงขลา', 'สตูล', 'แรลลี่เหนือพยัคฆ์', 'แรลลี่อุตรจันทรา', 'แรลลี่กาสะลอง', 'แรลลี่สยามนาคราช',
    'แรลลี่เศรษฐีนาคราช', 'แรลลี่ISAN SUCCESS', 'แรลลี่เจ้ามหาเศรษฐี', 'แรลลี่ขุนศึกพญาอีสานใต้', 'แรลลี่จตุรทิศภาคี',
    'แรลลี่ปาฏิหาริย์', 'แรลลี่ทัพพญาช้างสาร', 'แรลลี่ช.จันทรา', 'แรลลี่ทัพประจิมบุรีศรีสยาม', 'แรลลี่ไอ้เท่ง', 'แรลลี่ทัพราชาเทวะ',
    'ลูกค้าสัมพันธ์-กรุงเทพ', 'ลูกค้าสัมพันธ์-เชียงราย'
  ];
  var people = [
    { id: 'U001', employeeCode: 'EMP001', name: 'นภา วัฒนกุล', branch: 'กรุงเทพมหานคร' },
    { id: 'U002', employeeCode: 'EMP002', name: 'วิทยา สุขเกษม', branch: 'กรุงเทพมหานคร' },
    { id: 'U003', employeeCode: 'EMP003', name: 'มณี ศิริพงศ์', branch: 'ปทุมธานี' },
    { id: 'U004', employeeCode: 'EMP004', name: 'ปกรณ์ จันทร์ประเสริฐ', branch: 'เชียงใหม่' },
    { id: 'U005', employeeCode: 'EMP005', name: 'กานต์ ธนากุล', branch: 'ชลบุรี' }
  ];
  var raw = [
    ['CL26010001','customer','เคลมลูกค้า - OPD','กรุงเทพมหานคร','U001',8500,'pending',4,'paid'],
    ['CL26010002','hospital','รพ.เปาโล รังสิต','ปทุมธานี','U003',42000,'pending',12,'paid'],
    ['CL26010003','hospital','รพ.เชียงใหม่ราม','เชียงใหม่','U004',125000,'sent',19,'paid'],
    ['CL26010004','customer','เคลมลูกค้า - IPD','กรุงเทพมหานคร','U002',18000,'reject',27,'paid'],
    ['CL26010005','hospital','รพ.สมิติเวช ศรีราชา','ชลบุรี','U005',73000,'pending',5,'paid'],
    ['CL26010006','hospital','รพ.กรุงเทพ','กรุงเทพมหานคร','U001',94000,'notpaid',9,'waiting'],
    ['CL26010007','customer','เคลมลูกค้า - PA','ปทุมธานี','U003',6000,'sent',11,'paid'],
    ['CL26010008','hospital','รพ.บางปะกอก','กรุงเทพมหานคร','U002',23800,'reject',24,'paid'],
    ['CL26010009','hospital','รพ.ลานนา','เชียงใหม่','U004',37500,'notpaid',7,'waiting'],
    ['CL26010010','customer','เคลมลูกค้า - PH','ชลบุรี','U005',15200,'pending',3,'paid'],
    ['CL26010011','hospital','รพ.เกษมราษฎร์','ปทุมธานี','U003',61000,'pending',15,'paid'],
    ['CL26010012','customer','เคลมลูกค้า - IPD','กรุงเทพมหานคร','U001',36000,'pending',8,'paid']
  ];
  var claimProfiles = [
    { insuredName:'นาย กิตติ ตัวอย่าง', productCode:'PH', hospitalName:'คลินิกเวชกรรมตัวอย่าง' },
    { insuredName:'นางสาว พิมพ์ชนก ตัวอย่าง', productCode:'PH', hospitalName:'รพ.เปาโล รังสิต' },
    { insuredName:'นาง สุภาวดี ตัวอย่าง', productCode:'PH', hospitalName:'รพ.เชียงใหม่ราม' },
    { insuredName:'นาย ธนวัฒน์ ตัวอย่าง', productCode:'PH', hospitalName:'รพ.พระรามเก้า' },
    { insuredName:'นางสาว อรทัย ตัวอย่าง', productCode:'PH', hospitalName:'รพ.สมิติเวช ศรีราชา' },
    { insuredName:'นาย วิชัย ตัวอย่าง', productCode:'PH', hospitalName:'รพ.กรุงเทพ' },
    { insuredName:'เด็กหญิง มินตรา ตัวอย่าง', productCode:'PA', hospitalName:'รพ.ปทุมเวช' },
    { insuredName:'นาย ชาญชัย ตัวอย่าง', productCode:'PA', hospitalName:'รพ.บางปะกอก' },
    { insuredName:'นางสาว รัตนา ตัวอย่าง', productCode:'PH', hospitalName:'รพ.ลานนา' },
    { insuredName:'นาย ปกรณ์ ตัวอย่าง', productCode:'PH', hospitalName:'คลินิกเวชกรรมชลบุรี' },
    { insuredName:'นาง ธิดารัตน์ ตัวอย่าง', productCode:'PH', hospitalName:'รพ.เกษมราษฎร์' },
    { insuredName:'นาย ภูวดล ตัวอย่าง', productCode:'PH', hospitalName:'รพ.ตัวอย่าง กรุงเทพฯ' }
  ];
  var seed = raw.map(function (r,i) {
    var history = r[6] === 'sent' ? [{ event: 'ส่งวางบิลสำเร็จ', at: '2026-08-16' }] : r[6] === 'reject' ? [{ event: 'ส่งวางบิลสำเร็จ', at: '2026-08-16' }, { event: 'บริษัทประกัน Reject', at: '2026-08-19', reason: 'เอกสารประกอบไม่ครบ' }] : [];
    var owner=people.find(function(p){return p.id===r[4];})||people[0],approver=people[(i+1)%people.length],reviewer=people[(i+2)%people.length],profile=claimProfiles[i];
    return { id:r[0], cc:'CC'+r[0].slice(2), type:r[1], hospital:r[2], hospitalName:profile.hospitalName,
      insuredName:profile.insuredName, productCode:profile.productCode,
      claimEvent:profile.productCode==='PA'?'อุบัติเหตุ':'เจ็บป่วย', coverageType:profile.productCode==='PA'?'อุบัติเหตุ':'ค่ารักษาพยาบาล',
      treatmentType:/IPD/.test(r[2])?'IPD':'OPD', accountNumber:'000-0-'+String(i+1).padStart(5,'0')+'-0',
      branch:r[3], department:r[1]==='hospital'?'เคลมโรงพยาบาล':'เคลมลูกค้า', owner:r[4], amountSatang:r[5]*100,
      approvedSatang:Math.round(r[5]*1.1)*100, insuranceReceivedSatang:0,
      claimStatus:'อนุมัติ', latestTransferSatang:r[5]*100, billingApprovedSatang:r[5]*100,
      inFlightBillingSatang:0, paAppStatus:'อนุมัติกรมธรรม์', cancelled:false, refundStatus:'',
      insuranceStatus:'อนุมัติ', attachments:[{name:'เอกสารประกอบเคลมตัวอย่าง.pdf'}],
      createdBy:owner.employeeCode+' – '+owner.name,
      approvedBy:approver.name, approverCode:approver.employeeCode, approverPosition:'หัวหน้าส่วนงาน', approverBranch:approver.branch,
      reviewApprovedBy:reviewer.name, reviewApproverCode:reviewer.employeeCode, reviewApproverPosition:'ผู้จัดการส่วนงาน', reviewApproverBranch:reviewer.branch,
      paymentRef:r[8]==='paid'?'TRF-2601-'+String(i+1).padStart(4,'0'):'', documentRef:'DOC-2601-'+String(i+1).padStart(4,'0'),
      paymentReason:r[1]==='hospital'?'ค่ารักษาพยาบาลตามสิทธิ์โรงพยาบาล':'ค่ารักษาพยาบาลตามสิทธิ์',
      status:r[6], day:r[7], payment:r[8], rejectReason:r[6]==='reject'?'เอกสารประกอบไม่ครบ':'', history:history };
  });
  var dashboardBranchCases = [
    ['กรุงเทพมหานคร','รพ.พระรามเก้า','ศศิธร วงศ์วานิช'],
    ['ปทุมธานี','รพ.ปทุมเวช','ธนกร ศรีสวัสดิ์'],
    ['เชียงใหม่','รพ.เชียงใหม่ราม','จิราภรณ์ คำเมือง'],
    ['ชลบุรี','รพ.ชลบุรี','นที พิพัฒน์ชัย'],
    ['ขอนแก่น','รพ.ขอนแก่นราม','ปาริชาติ อินทรรักษ์'],
    ['นครราชสีมา','รพ.มหาราชนครราชสีมา','อภิชาติ บุญส่ง'],
    ['อุดรธานี','รพ.เอกอุดร','วรัญญา พูลผล'],
    ['นครสวรรค์','รพ.ศรีสวรรค์','พงศกร ศรีเจริญ'],
    ['พิษณุโลก','รพ.พิษณุเวช','กมลชนก วัฒนชัย'],
    ['ระยอง','รพ.กรุงเทพระยอง','ศุภชัย ทองมี'],
    ['สมุทรปราการ','รพ.บางพลี','จุฑามาศ แสงทอง'],
    ['สงขลา','รพ.สงขลานครินทร์','ธวัชชัย รัตนกุล'],
    ['สุราษฎร์ธานี','รพ.สุราษฎร์ธานี','ชนิกานต์ วงศ์สุวรรณ'],
    ['นครศรีธรรมราช','รพ.มหาราชนครศรีธรรมราช','ธีรภัทร มีสุข'],
    ['อุบลราชธานี','รพ.สรรพสิทธิประสงค์','ณัฐธิดา จันทร์ดี'],
    ['บุรีรัมย์','รพ.บุรีรัมย์','กฤษฎา ใจมั่น'],
    ['อยุธยา','รพ.พระนครศรีอยุธยา','พิชญ์สินี ทองคำ'],
    ['ลำปาง','รพ.เขลางค์นคร-ราม','วิศรุต ศรีสุข'],
    ['เชียงราย','รพ.เชียงรายประชานุเคราะห์','กรรณิการ์ อินทร์แก้ว'],
    ['ราชบุรี','รพ.ราชบุรี','ณรงค์ฤทธิ์ ปานทอง'],
    ['กาญจนบุรี','รพ.พหลพลพยุหเสนา','สุภาวรรณ ชัยมงคล'],
    ['เพชรบุรี','รพ.พระจอมเกล้า','ภาคภูมิ วัฒนกุล'],
    ['กระบี่','รพ.กระบี่','รัตติยา นาคทอง'],
    ['ตรัง','รพ.ตรัง','อดิศักดิ์ พรหมรักษ์']
  ];
  dashboardBranchCases.forEach(function (branchCase, index) {
    people.push({ id:'U'+String(index+6).padStart(3,'0'), employeeCode:'EMP'+String(index+6).padStart(3,'0'), name:branchCase[2], branch:branchCase[0] });
  });
  function createDashboardClaims() {
    var today = new Date(Date.now()+7*3600000).toISOString().slice(0,10);
    function dateBefore(days) { var parts=today.split('-').map(Number); return new Date(Date.UTC(parts[0],parts[1]-1,parts[2]-days)).toISOString().slice(0,10); }
    var customerReasons=['เคลมลูกค้า - OPD','เคลมลูกค้า - IPD','เคลมลูกค้า - PA'];
    var rejectReasons=['เอกสารประกอบไม่ครบ','ข้อมูลผู้เอาประกันไม่ตรง','ยอดเงินในใบเสร็จไม่ตรง','ขอเอกสารเพิ่มเติม'];
    var nameSamples=['นาย ภูริ ตัวอย่าง','นางสาว กัญญา ตัวอย่าง','นาง ปวีณา ตัวอย่าง','นาย ธีรภัทร ตัวอย่าง'];
    var insurers=['บริษัทประกันตัวอย่าง A','บริษัทประกันตัวอย่าง B','บริษัทประกันตัวอย่าง C','บริษัทประกันตัวอย่าง D'];
    var offsets=[0,0,1,3,5,8,13,21,32,44];
    var rows=[];
    dashboardBranchCases.forEach(function (branchCase, branchIndex) {
      var owner=people[branchIndex+5];
      for (var slot=0;slot<4;slot++) {
        var index=branchIndex*4+slot, type=slot===1||slot===3?'hospital':'customer';
        var status=slot===0?'pending':slot===1?(branchIndex%4===0?'reject':'pending'):slot===2?(branchIndex%5===0?'sent':'reject'):(branchIndex%6===0?'notpaid':branchIndex%3===0?'sent':'pending');
        var offset=slot===0?0:slot===1?(branchIndex%3===0?2:0):offsets[(branchIndex+slot)%offsets.length];
        if (status==='reject' && offset<2) offset=2;
        var base=type==='hospital'?18500+(branchIndex*3791+slot*8273)%118000:1450+(branchIndex*1139+slot*521)%34000;
        var amountSatang=base*100+(index*37)%100, paid=status!=='notpaid', claimDate=dateBefore(offset);
        var rejectReason=status==='reject'?rejectReasons[index%rejectReasons.length]:'';
        var history=status==='reject'?[{event:'ส่งวางบิลสำเร็จ',at:dateBefore(offset-1)},{event:'บริษัทประกัน Reject',at:dateBefore(Math.max(0,offset-2)),reason:rejectReason}]:status==='sent'?[{event:'ส่งวางบิลสำเร็จ',at:dateBefore(offset)}]:[];
        var claimId='CL2612'+String(index+1).padStart(4,'0');
        rows.push({
          id:claimId, cc:'CC'+claimId.slice(2), type:type, hospital:type==='hospital'?branchCase[1]:customerReasons[(branchIndex+slot)%customerReasons.length],
          hospitalName:branchCase[1], insuredName:nameSamples[index%nameSamples.length], productCode:(branchIndex+slot)%6===0?'PA':'PH',
          claimEvent:(branchIndex+slot)%6===0?'อุบัติเหตุ':'เจ็บป่วย', coverageType:(branchIndex+slot)%6===0?'อุบัติเหตุ':'ค่ารักษาพยาบาล',
          treatmentType:slot===0?'OPD':slot===1?'IPD':slot===2?'OPD':'Day Case Surgery',
          accountNumber:'000-0-'+String(index+101).padStart(5,'0')+'-0', branch:branchCase[0], department:type==='hospital'?'เคลมโรงพยาบาล':'เคลมลูกค้า', owner:owner.id,
          amountSatang:amountSatang, approvedSatang:amountSatang, insuranceReceivedSatang:0,
          claimStatus:'อนุมัติ', latestTransferSatang:paid?amountSatang:0, billingApprovedSatang:paid?amountSatang:0, inFlightBillingSatang:0,
          paAppStatus:'อนุมัติกรมธรรม์', cancelled:false, refundStatus:'', insuranceStatus:'อนุมัติ',
          attachments:slot===2&&branchIndex%4===0?[]:[{name:'เอกสารเคลม_'+claimId+'.pdf'}],
          createdBy:owner.employeeCode+' – '+owner.name,
          approvedBy:'ผู้อนุมัติตัวอย่าง', approverCode:'EMP-APP', approverPosition:'หัวหน้าส่วนงาน', approverBranch:branchCase[0],
          reviewApprovedBy:'ผู้ตรวจสอบตัวอย่าง', reviewApproverCode:'EMP-REV', reviewApproverPosition:'ผู้จัดการส่วนงาน', reviewApproverBranch:branchCase[0],
          paymentRef:paid?'TRF-2612-'+String(index+1).padStart(4,'0'):'', documentRef:'DOC-2612-'+String(index+1).padStart(4,'0'),
          paymentReason:type==='hospital'?'ค่ารักษาพยาบาลตามสิทธิ์โรงพยาบาล':'ค่ารักษาพยาบาลตามสิทธิ์',
          status:status, day:offset, payment:paid?'paid':'waiting', rejectReason:rejectReason, history:history,
          claimDate:claimDate, approvalDate:claimDate, insurerName:insurers[index%insurers.length]
        });
      }
    });
    return rows;
  }
  function cloneSeed() {
    var rows=JSON.parse(JSON.stringify(seed));
    rows[1].cases=[{cc:'CC26010002-02',amountSatang:1800000,approvedSatang:1980000,paymentRef:'TRF-2601-0002-02',documentRef:'DOC-2601-0002-02'}];
    var offsets=[0,0,1,2,3,5,6,8,13,19,29,44];
    var insurers=['บริษัทประกันตัวอย่าง A','บริษัทประกันตัวอย่าง B','บริษัทประกันตัวอย่าง C','บริษัทประกันตัวอย่าง D'];
    rows.forEach(function(r,i){r.claimDate=new Date(Date.now()+7*3600000-offsets[i]*86400000).toISOString().slice(0,10);r.approvalDate=r.claimDate;r.insurerName=insurers[i%insurers.length];});
    rows[1].billingApprovedSatang-=100000;
    rows[3].cancelled=true;
    rows[6].paAppStatus='รออนุมัติกรมธรรม์';
    rows[7].refundStatus='คืนเงิน';
    rows[9].attachments=[];
    rows[10].insuranceStatus='รออนุมัติ';
    return rows;
  }
  function createTrackingClaims() {
    var stages = ['สร้างเคลม','รอตรวจสอบข้อมูล','รอเอกสาร','รอพิจารณา'];
    var treatmentTypes = ['OPD','OPD','IPD','IPD','DayCaseSurgery','DayCaseSurgery','OPD','IPD','DayCaseSurgery','DayCaseSurgery','OPD','IPD'];
    var hoursSinceCreation = [2,7,19,28,38,52,67,81,103,126,148,173];
    var stageIndexes = [0,1,2,3,1,2,3,0,2,3,1,3];
    var now = Date.now();
    return seed.map(function (source, index) {
      var created = now - hoursSinceCreation[index] * 3600000;
      var stageIndex = stageIndexes[index];
      var events = stages.slice(0, stageIndex + 1).map(function (label, step) {
        var at = created + Math.round((now - created) * step / (stageIndex + 1));
        return { status: label, at: new Date(at).toISOString() };
      });
      return {
        id: 'CL2602' + String(index + 1).padStart(4,'0'),
        type: source.type, branch: source.branch, owner: source.owner,
        amountSatang: source.amountSatang,
        hospitalName: source.hospitalName, insuredName: source.insuredName,
        treatmentType: treatmentTypes[index],
        status: stages[stageIndex], createdAt: events[0].at,
        statusAt: events[events.length - 1].at, events: events
      };
    });
  }
  var elSeed = [
    { id:'EL-DEMO-001', date:'2026-08-20', claimId:'CL26010001', type:'customer', branch:'กรุงเทพมหานคร', owner:'U001', authorId:'U001', category:'จ่ายเกิน', reason:'บันทึกตัวอย่างเพื่อทดสอบ', amountSatang:125000, author:'นภา วัฒนกุล' },
    { id:'EL-DEMO-002', date:'2026-08-21', claimId:'CL26010003', type:'hospital', branch:'เชียงใหม่', owner:'U004', authorId:'U004', category:'จ่ายผิด', reason:'บันทึกตัวอย่างเพื่อทดสอบ', amountSatang:320000, author:'ปกรณ์ จันทร์ประเสริฐ' },
    { id:'EL-DEMO-003', date:'2026-08-22', claimId:'CL26010010', type:'customer', branch:'ชลบุรี', owner:'U005', authorId:'U005', category:'จ่ายสินไหมเพื่อการตลาด', reason:'บันทึกตัวอย่างเพื่อทดสอบ', amountSatang:75000, author:'กานต์ ธนากุล' },
    { id:'EL-DEMO-004', date:'2026-08-23', claimId:'CL26010011', type:'hospital', branch:'ปทุมธานี', owner:'U003', authorId:'U003', category:'จ่ายเกิน', reason:'บันทึกตัวอย่างเพื่อทดสอบ', amountSatang:170000, author:'มณี ศิริพงศ์' }
  ];
  function cloneElSeed() { return JSON.parse(JSON.stringify(elSeed)); }
  function scope(rows, role, person) {
    var global = ['clag_claim', 'clag_fund', 'clag_admin'].indexOf(role) !== -1;
    return rows.filter(function (r) { return global || (role === 'clag_user' ? r.owner === person.id : r.branch === person.branch); });
  }
  function pair(rows) { return { itemCount: rows.length, totalAmountSatang: rows.reduce(function (n, r) { return n + r.amountSatang; }, 0) }; }
  function metrics(rows) {
    return {
      paid: pair(rows.filter(function (r) { return r.payment === 'paid'; })),
      pending: pair(rows.filter(function (r) { return r.status === 'pending'; })),
      reject: pair(rows.filter(function (r) { return r.status === 'reject'; })),
      sent: pair(rows.filter(function (r) { return r.status === 'sent'; })),
      hospitalWaiting: pair(rows.filter(function (r) { return r.type === 'hospital' && r.payment === 'waiting'; }))
    };
  }
  root.ClaimAgentFundTrackingData = Object.freeze({ branches: branches, people: people, createClaims: cloneSeed, createDashboardClaims: createDashboardClaims, createTrackingClaims: createTrackingClaims, createEl: cloneElSeed, scope: scope, pair: pair, metrics: metrics });
})(typeof window !== 'undefined' ? window : globalThis);
