/* Pure-ish demo business rules: owns only the cancellation mock catalog. */
(function () {
  'use strict';
  const notice = {
    confirm:'คุณต้องการยกเลิกรายการที่เลือกหรือไม่?', reason:'กรุณาระบุสาเหตุการยกเลิก', detail:'กรุณาระบุรายละเอียดการยกเลิก',
    received:'ได้รับคำขอยกเลิกเรียบร้อยแล้ว', bank:'รายการอยู่ระหว่างรอผลตอบกลับจากธนาคาร',
    paid:'ระบบจะสร้างงานติดตามคืนเงิน', billed:'ระบบจะสร้างงานปรับปรุงวางบิล',
    caseDone:'ยกเลิก Case เรียบร้อยแล้ว', claimDone:'ยกเลิก Claim เรียบร้อยแล้ว', partial:'ยกเลิกสำเร็จบางรายการ และมีรายการรอดำเนินการ',
    pending:'รายการนี้อยู่ระหว่างดำเนินการยกเลิก', cancelled:'รายการนี้ถูกยกเลิกเรียบร้อยแล้ว'
  };
  const tasks = [];
  const notifications = [];
  const stamp = () => new Date().toLocaleString('sv-SE', {timeZone:'Asia/Bangkok'}).replace(' ','T') + '+07:00';
  const getClaim = no => window.CLAIM_CANCELLATION_MOCK.find(c => c.claimNo === no);
  function findClaims(type, keyword) {
    const query = String(keyword || '').trim().toLocaleLowerCase();
    const fields = {
      CL: claim => [claim.claimNo],
      CASE: claim => claim.cases.map(c => c.caseNo),
      APP_ID: claim => [claim.appId],
      NATIONAL_ID: claim => [claim.nationalId],
      NAME: claim => [claim.insuredName]
    };
    if (!query || !fields[type]) return [];
    return window.CLAIM_CANCELLATION_MOCK.filter(claim => fields[type](claim).some(value => String(value).toLocaleLowerCase().includes(query)));
  }
  function searchClaims(criteria) {
    const filters = criteria || {};
    const query = String(filters.keyword || '').trim();
    if (!query && !filters.product && !filters.claimType) return [];
    const textMatches = query ? new Set(findClaims(filters.searchType, query)) : null;
    return window.CLAIM_CANCELLATION_MOCK.filter(claim =>
      (!textMatches || textMatches.has(claim)) &&
      (!filters.product || claim.product === filters.product) &&
      (!filters.claimType || claim.claimType === filters.claimType));
  }
  const auth = window.CLAIM_CANCELLATION_DEMO_AUTH || {canCancel:true, role:'เจ้าหน้าที่เคลม Demo'};
  window.CLAIM_CANCELLATION_DEMO_AUTH = auth;
  function assertCanCancel() { if (!auth.canCancel) throw new Error('ไม่มีสิทธิ์ดำเนินการยกเลิกเคลม'); }
  const restrictedActions = ['โอนเงินใหม่','พิจารณา','อนุมัติ','วางบิลใหม่'];
  function restrictions(c) { return c.caseStatus === 'ยกเลิก' || !!c.cancellationRequest ? restrictedActions.slice() : []; }
  const recalc = claim => { if (claim.cases.every(c => c.caseStatus === 'ยกเลิก')) claim.claimStatus = 'ยกเลิก'; };
  function addTask(type, claim, c, amount) {
    const key = type + ':' + c.caseNo;
    if (tasks.some(t => t.key === key)) return;
    tasks.push({ key, type, claimNo:claim.claimNo, caseNo:c.caseNo, amount, transferGroup:c.transferGroup, billingGroup:c.billingGroup, status:'รอดำเนินการ', at:stamp() });
    notifications.push({ team:type === 'ติดตามคืนเงิน' ? 'ทีมการเงิน' : 'ทีมวางบิล', text:`${type} ${c.caseNo} (${claim.claimNo})`, at:stamp() });
  }
  function finish(claim, c) {
    c.caseStatus = 'ยกเลิก';
    c.blockedActions = restrictedActions.slice();
    c.cancellationRequest = '';
    if (c.paymentStatus === 'โอนสำเร็จ') addTask('ติดตามคืนเงิน', claim, c, c.paidAmount);
    if (c.billingStatus === 'วางบิลแล้ว') addTask('ปรับปรุงวางบิล', claim, c, c.approvedAmount);
    recalc(claim);
  }
  function check(c) {
    if (c.caseStatus === 'ยกเลิก') return notice.cancelled;
    if (c.cancellationRequest) return notice.pending;
    return ({'ไม่มีรายการโอน':'ยกเลิกได้ทันที','โอนไม่สำเร็จ':'ระงับการโอนซ้ำและยกเลิก','รอโอน':'ต้องระงับคำสั่งโอนก่อน','อยู่ระหว่างการโอน':'รอผลตอบกลับจากธนาคาร','โอนสำเร็จ':'ยกเลิกและติดตามคืนเงินตามยอดโอนจริง'})[c.paymentStatus] || 'ตรวจสอบสถานะการโอน';
  }
  function request(claimNo, caseNos, reason, detail, stopTransfer) {
    assertCanCancel();
    const claim = getClaim(claimNo);
    if (!claim) throw new Error('ไม่พบเลขที่ CL');
    if (!reason.trim()) throw new Error(notice.reason);
    if (!detail.trim()) throw new Error(notice.detail);
    const selected = claim.cases.filter(c => caseNos.includes(c.caseNo));
    if (!selected.length) throw new Error('ไม่พบ Case ที่เลือก');
    if (selected.length === 1 && selected[0].caseStatus === 'ยกเลิก') throw new Error(notice.cancelled);
    if (selected.length === 1 && selected[0].cancellationRequest) throw new Error(notice.pending);
    const rows = selected.map(c => {
      if (c.caseStatus === 'ยกเลิก') return {caseNo:c.caseNo, result:'ข้าม', message:check(c)};
      if (c.cancellationRequest) return {caseNo:c.caseNo, result:'รอดำเนินการ', message:check(c)};
      c.history.push({type:caseNos.length === claim.cases.length ? 'ยกเลิกทั้ง Claim' : 'ยกเลิก Case', at:stamp(), reason, detail, paymentStatus:c.paymentStatus});
      if (c.paymentStatus === 'อยู่ระหว่างการโอน') {
        c.cancellationRequest = 'รอผลธนาคาร'; c.blockedActions = restrictedActions.slice(); return {caseNo:c.caseNo,result:'รอดำเนินการ',message:notice.bank};
      }
      if (c.paymentStatus === 'รอโอน') {
        const stopped = stopTransfer ? stopTransfer(c) : false;
        if (!stopped) { c.cancellationRequest = 'รอตรวจสอบการระงับโอน'; c.blockedActions = restrictedActions.slice(); return {caseNo:c.caseNo,result:'รอดำเนินการ',message:'ระงับคำสั่งโอนไม่สำเร็จ ต้องตรวจสอบ PaymentStatus ล่าสุด'}; }
        c.paymentStatus = 'ไม่มีรายการโอน';
        c.history.push({type:'ระงับคำสั่งโอนสำเร็จ',at:stamp()});
      }
      if (c.paymentStatus === 'โอนไม่สำเร็จ') c.history.push({type:'ระงับการโอนซ้ำ',at:stamp()});
      finish(claim,c);
      return {caseNo:c.caseNo,result:'ยกเลิกสำเร็จ',message:c.paidAmount ? notice.paid : notice.caseDone};
    });
    recalc(claim);
    return summary(claim, rows);
  }
  function summary(claim, rows) {
    const selected = rows.filter(r=>r.result==='ยกเลิกสำเร็จ').map(r => claim.cases.find(c => c.caseNo === r.caseNo));
    const refund = selected.filter(c => tasks.some(t => t.key === 'ติดตามคืนเงิน:' + c.caseNo));
    const billing = selected.filter(c => tasks.some(t => t.key === 'ปรับปรุงวางบิล:' + c.caseNo));
    return {claimNo:claim.claimNo,claimStatus:claim.claimStatus,total:rows.filter(r=>r.result!=='ข้าม').length,success:rows.filter(r=>r.result==='ยกเลิกสำเร็จ').length,pending:rows.filter(r=>r.result==='รอดำเนินการ').length,refundCount:refund.length,refundAmount:refund.reduce((n,c)=>n+c.paidAmount,0),billingCount:billing.length,rows};
  }
  function simulateBank(claimNo, caseNo, result, actualPaidAmount) {
    const claim = getClaim(claimNo), c = claim?.cases.find(x=>x.caseNo===caseNo);
    if (!c || c.cancellationRequest !== 'รอผลธนาคาร') throw new Error('ไม่มีคำขอที่รอผลธนาคาร');
    if (result === 'success' && (!Number.isFinite(Number(actualPaidAmount)) || Number(actualPaidAmount) <= 0)) throw new Error('กรุณาระบุยอดโอนเงินจริงจากผลธนาคาร');
    c.paymentStatus = result === 'success' ? 'โอนสำเร็จ' : 'โอนไม่สำเร็จ';
    if (result === 'success') c.paidAmount = Number(actualPaidAmount);
    c.history.push({type:'ผลตอบกลับธนาคาร',at:stamp(),result:c.paymentStatus});
    finish(claim,c);
    return summary(claim,[{caseNo,result:'ยกเลิกสำเร็จ',message:result==='success'?notice.paid:notice.caseDone}]);
  }
  function simulateStop(claimNo, caseNo, result, latestStatus, actualPaidAmount) {
    const claim = getClaim(claimNo), c = claim?.cases.find(x=>x.caseNo===caseNo);
    if (!c || c.cancellationRequest !== 'รอตรวจสอบการระงับโอน') throw new Error('ไม่มีคำขอที่รอผลระงับโอน');
    if (result !== 'success' && latestStatus === 'โอนสำเร็จ' && (!Number.isFinite(Number(actualPaidAmount)) || Number(actualPaidAmount) <= 0)) throw new Error('กรุณาระบุยอดโอนเงินจริงจากผลธนาคาร');
    c.history.push({type:'ผลการระงับคำสั่งโอน',at:stamp(),result});
    if (result === 'success') { c.paymentStatus = 'ไม่มีรายการโอน'; finish(claim,c); return summary(claim,[{caseNo,result:'ยกเลิกสำเร็จ',message:notice.caseDone}]); }
    c.paymentStatus = latestStatus || c.paymentStatus;
    if (c.paymentStatus === 'โอนสำเร็จ') c.paidAmount = Number(actualPaidAmount);
    if (c.paymentStatus === 'โอนไม่สำเร็จ' || c.paymentStatus === 'โอนสำเร็จ' || c.paymentStatus === 'ไม่มีรายการโอน') {
      finish(claim,c); return summary(claim,[{caseNo,result:'ยกเลิกสำเร็จ',message:c.paymentStatus==='โอนสำเร็จ'?notice.paid:notice.caseDone}]);
    }
    c.cancellationRequest = c.paymentStatus === 'อยู่ระหว่างการโอน' ? 'รอผลธนาคาร' : 'รอตรวจสอบการระงับโอน';
    return summary(claim,[{caseNo,result:'รอดำเนินการ',message:check(c)}]);
  }
  window.CLAIM_CANCELLATION_RULES = {notice,tasks,notifications,auth,getClaim,findClaims,searchClaims,restrictions,check,request,simulateBank,simulateStop,summary};
})();
