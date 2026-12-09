/* Pure-ish demo business rules: owns only the cancellation mock catalog. */
(function () {
  'use strict';
  const notice = {
    confirm:'คุณต้องการยกเลิกรายการที่เลือกหรือไม่?', reason:'กรุณาระบุสาเหตุการยกเลิก', detail:'กรุณาระบุรายละเอียดการยกเลิก',
    received:'ได้รับคำขอยกเลิกเรียบร้อยแล้ว', bank:'กรุณาตรวจสอบผลการโอนเงินก่อนยกเลิก',
    paid:'รายการนี้มีการโอนเงินสำเร็จแล้ว กรุณาติดตามคืนเงิน', billed:'กรุณาตรวจสอบและปรับปรุงรายการวางบิล',
    bankPending:'ยังไม่ได้รับผลการโอนเงิน กรุณาตรวจสอบอีกครั้งในภายหลัง',
    bankError:'ไม่สามารถตรวจสอบผลการโอนเงินได้ กรุณาลองใหม่อีกครั้ง',
    stopPending:'ยังระงับคำสั่งโอนไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    caseDone:'ยกเลิก Case เรียบร้อยแล้ว', claimDone:'ยกเลิก Claim เรียบร้อยแล้ว', partial:'ยกเลิกสำเร็จบางรายการ และมีรายการรอดำเนินการ',
    pending:'รายการนี้อยู่ระหว่างดำเนินการยกเลิก', cancelled:'รายการนี้ถูกยกเลิกเรียบร้อยแล้ว',
    changed:'ข้อมูลรายการมีการเปลี่ยนแปลง กรุณาตรวจสอบข้อมูลล่าสุด',
    noPermission:'คุณไม่มีสิทธิ์ยกเลิกรายการนี้',
    saveFailed:'ไม่สามารถดำเนินการได้ กรุณาลองใหม่อีกครั้ง'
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
    return window.CLAIM_CANCELLATION_MOCK.filter(claim => fields[type](claim).some(value => {
      const candidate=String(value).toLocaleLowerCase();
      if (type==='CL'||type==='CASE') {
        const compact=query.replace(/\s/g,'');
        return candidate===compact || candidate.slice(2)===compact;
      }
      return candidate.includes(query);
    }));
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
  function assertCanCancel() { if (!auth.canCancel) throw new Error(notice.noPermission); }
  const restrictedActions = ['โอนเงินใหม่','พิจารณา','อนุมัติ','วางบิลใหม่'];
  const isClosed = c => c.caseStatus === 'Close' || c.caseStatus === 'ยกเลิก';
  function restrictions(c) { return isClosed(c) || !!c.cancellationRequest ? restrictedActions.slice() : []; }
  const recalc = claim => {
    if (claim.claimStatus !== 'Close' && claim.cases.every(isClosed)) {
      claim.claimStatus = 'Close';
      notifications.push({team:'ผู้ขอ',text:`ยกเลิก Claim ${claim.claimNo} เรียบร้อยแล้ว`,claimNo:claim.claimNo,at:stamp()});
    }
  };
  function notifyRequester(claim, c, text) {
    notifications.push({team:'ผู้ขอ',text,claimNo:claim.claimNo,caseNo:c?.caseNo || '',at:stamp()});
  }
  function addTask(type, claim, c, amount) {
    const key = type + ':' + c.caseNo;
    if (tasks.some(t => t.key === key)) return;
    tasks.push({ key, type, claimNo:claim.claimNo, caseNo:c.caseNo, amount, transferGroup:c.transferGroup, billingGroup:c.billingGroup, status:'รอดำเนินการ', at:stamp() });
    notifications.push({team:'ทีมวางบิล',text:`กรุณาตรวจสอบและปรับปรุงรายการวางบิลของ ${c.caseNo}`,claimNo:claim.claimNo,caseNo:c.caseNo,at:stamp()});
  }
  function finish(claim, c) {
    c.caseStatus = 'Close';
    c.blockedActions = restrictedActions.slice();
    c.cancellationRequest = '';
    if (c.paymentStatus === 'โอนสำเร็จ') notifications.push({team:'ทีมการเงิน',text:`กรุณาติดตามคืนเงินรายการ ${c.caseNo} จำนวน ${Number(c.paidAmount).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})} บาท`,claimNo:claim.claimNo,caseNo:c.caseNo,at:stamp()});
    if (c.billingStatus === 'วางบิลแล้ว') addTask('ปรับปรุงวางบิล', claim, c, c.approvedAmount);
    notifyRequester(claim,c,`ยกเลิก Case ${c.caseNo} เรียบร้อยแล้ว`);
    recalc(claim);
  }
  function reviewNotices(c) {
    if (isClosed(c)) return [notice.cancelled];
    if (c.cancellationRequest && !['รอโอน','อยู่ระหว่างการโอน'].includes(c.paymentStatus)) return [notice.pending];
    const payment = {
      'ไม่มีรายการโอน':'สามารถยกเลิกรายการนี้ได้',
      'โอนไม่สำเร็จ':'ระบบจะยกเลิกรายการและระงับการโอนเงินซ้ำ',
      'รอโอน':'กรุณาระงับคำสั่งโอนเงินให้สำเร็จก่อนยกเลิก',
      'อยู่ระหว่างการโอน':'กรุณาตรวจสอบผลการโอนเงินก่อนยกเลิก',
      'โอนสำเร็จ':`${notice.paid} ${Number(c.paidAmount).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})} บาท`
    };
    const messages = [payment[c.paymentStatus] || 'กรุณาตรวจสอบสถานะการโอนเงินล่าสุด'];
    if (c.billingStatus === 'วางบิลแล้ว') messages.push(notice.billed);
    return messages;
  }
  function check(c) {
    if (isClosed(c)) return notice.cancelled;
    if (c.cancellationRequest && !['รอโอน','อยู่ระหว่างการโอน'].includes(c.paymentStatus)) return notice.pending;
    return ({'ไม่มีรายการโอน':'ยกเลิกได้ทันที','โอนไม่สำเร็จ':'ยกเลิกและระงับการโอนซ้ำ','รอโอน':'ต้องระงับคำสั่งโอนก่อน','อยู่ระหว่างการโอน':'ต้องตรวจสอบผลการโอนเงินก่อน','โอนสำเร็จ':'ยกเลิกและแจ้งติดตามคืนเงิน'})[c.paymentStatus] || 'ตรวจสอบสถานะการโอน';
  }
  function canConfirm(cases) {
    return cases.some(c=>!isClosed(c)) && cases.every(c=>isClosed(c) || (!c.cancellationRequest && ['ไม่มีรายการโอน','โอนไม่สำเร็จ','โอนสำเร็จ'].includes(c.paymentStatus)));
  }
  function request(claimNo, caseNos, reason, detail) {
    assertCanCancel();
    const claim = getClaim(claimNo);
    if (!claim) throw new Error('ไม่พบเลขที่ CL');
    if (!reason.trim()) throw new Error(notice.reason);
    if (!detail.trim()) throw new Error(notice.detail);
    const selected = claim.cases.filter(c => caseNos.includes(c.caseNo));
    if (!selected.length) throw new Error('ไม่พบ Case ที่เลือก');
    if (selected.length === 1 && isClosed(selected[0])) throw new Error(notice.cancelled);
    if (!canConfirm(selected)) throw new Error('กรุณาตรวจสอบผลการโอนเงินหรือระงับคำสั่งโอนให้ครบทุก Case ก่อนยืนยัน');
    if (claim.demoSaveFailure && !claim.demoSaveFailureUsed) { claim.demoSaveFailureUsed = true; throw new Error(notice.saveFailed); }
    const notificationStart=notifications.length;
    notifications.push({team:'ผู้ขอ',text:`ได้รับคำขอยกเลิก ${claim.claimNo}${caseNos.length===claim.cases.length?'':' / '+caseNos.join(', ')} เรียบร้อยแล้ว`,claimNo:claim.claimNo,at:stamp()});
    const rows = selected.map(c => {
      if (isClosed(c)) return {caseNo:c.caseNo, result:'ข้าม', message:check(c)};
      c.history.push({type:caseNos.length === claim.cases.length ? 'ยกเลิกทั้ง Claim' : 'ยกเลิก Case', at:stamp(), reason, detail, paymentStatus:c.paymentStatus});
      if (c.paymentStatus === 'โอนไม่สำเร็จ') c.history.push({type:'ระงับการโอนซ้ำ',at:stamp()});
      finish(claim,c);
      return {caseNo:c.caseNo,result:'ยกเลิกสำเร็จ',message:c.paymentStatus==='โอนสำเร็จ' ? `${notice.paid} ${Number(c.paidAmount).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})} บาท` : notice.caseDone};
    });
    recalc(claim);
    return {...summary(claim, rows),notificationItems:notifications.slice(notificationStart)};
  }
  function summary(claim, rows) {
    const selected = rows.filter(r=>r.result==='ยกเลิกสำเร็จ').map(r => claim.cases.find(c => c.caseNo === r.caseNo));
    const refund = selected.filter(c => c.paymentStatus === 'โอนสำเร็จ');
    const billing = selected.filter(c => tasks.some(t => t.key === 'ปรับปรุงวางบิล:' + c.caseNo));
    return {claimNo:claim.claimNo,claimStatus:claim.claimStatus,total:rows.filter(r=>r.result!=='ข้าม').length,success:rows.filter(r=>r.result==='ยกเลิกสำเร็จ').length,pending:rows.filter(r=>r.result==='รอดำเนินการ').length,refundCount:refund.length,refundAmount:refund.reduce((n,c)=>n+c.paidAmount,0),billingCount:billing.length,rows};
  }
  function inspectBank(claimNo, caseNo, result, actualPaidAmount) {
    const claim = getClaim(claimNo), c = claim?.cases.find(x=>x.caseNo===caseNo);
    if (!c || isClosed(c) || c.paymentStatus !== 'อยู่ระหว่างการโอน') throw new Error('รายการนี้ไม่อยู่ระหว่างการโอน');
    if (!['success','failed','pending','error'].includes(result)) throw new Error('ไม่พบผลตรวจสอบที่เลือก');
    if (result === 'success' && (!Number.isFinite(Number(actualPaidAmount)) || Number(actualPaidAmount) <= 0)) throw new Error('กรุณาระบุยอดโอนเงินจริงจากผลธนาคาร');
    if (result === 'success') c.paymentStatus = 'โอนสำเร็จ';
    if (result === 'failed') c.paymentStatus = 'โอนไม่สำเร็จ';
    if (result === 'success') c.paidAmount = Number(actualPaidAmount);
    if (['success','failed'].includes(result)) c.cancellationRequest = '';
    const message=result==='success'?`${notice.paid} ${Number(c.paidAmount).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2})} บาท`:result==='failed'?'ผลตรวจสอบ: โอนไม่สำเร็จ สามารถยกเลิกได้':result==='pending'?notice.bankPending:notice.bankError;
    c.lastPaymentCheck={result,message,at:stamp()};
    c.history.push({type:'ตรวจสอบผลการโอนเงิน (Demo)',at:c.lastPaymentCheck.at,result:message});
    return {caseNo,paymentStatus:c.paymentStatus,message,ready:canConfirm([c])};
  }
  function stopQueued(claimNo, caseNo, result) {
    const claim = getClaim(claimNo), c = claim?.cases.find(x=>x.caseNo===caseNo);
    if (!c || isClosed(c) || c.paymentStatus !== 'รอโอน') throw new Error('รายการนี้ไม่อยู่ในสถานะรอโอน');
    if (!['success','failed'].includes(result)) throw new Error('ไม่พบผลระงับโอนที่เลือก');
    if (result === 'success') { c.paymentStatus = 'ไม่มีรายการโอน'; c.cancellationRequest=''; }
    const message=result==='success'?'ระงับคำสั่งโอนสำเร็จ สามารถยกเลิกได้':notice.stopPending;
    c.lastStopCheck={result,message,at:stamp()};
    c.history.push({type:'ระงับคำสั่งโอน (Demo)',at:c.lastStopCheck.at,result:message});
    return {caseNo,paymentStatus:c.paymentStatus,message,ready:canConfirm([c])};
  }
  window.CLAIM_CANCELLATION_RULES = {notice,tasks,notifications,auth,getClaim,findClaims,searchClaims,restrictions,check,reviewNotices,canConfirm,request,inspectBank,stopQueued,summary};
})();
