/* งานเคลม > ยกเลิกเคลม / เคส: isolated page and components. */
(function () {
  'use strict';
  const R = window.CLAIM_CANCELLATION_RULES, catalog = window.CLAIM_CANCELLATION_MOCK;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => Number(n || 0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
  let search = {}, searched = false, expanded = new Set(), current = null, renderToken = 0;
  const caseSnapshot = c => [c.caseNo,c.caseStatus,c.paymentStatus,c.cancellationRequest,c.paidAmount,c.billingStatus,c.claimAdju,c.approvedAmount].join('|');
  function badge(value) {
    const tone = /รอ|ระหว่าง/.test(value) ? 'wait' : /ไม่สำเร็จ|ผิดพลาด/.test(value) ? 'bad' : /ยกเลิก/.test(value) ? 'cancelled' : /สำเร็จ|อนุมัติ|เปิด/.test(value) ? 'good' : /วางบิลแล้ว/.test(value) ? 'info' : 'neutral';
    return `<span class="cca-badge ${tone}">${esc(value || '—')}</span>`;
  }
  function alert(message, tone='info') {
    const target = $('ccaAlert'); target.textContent = message; target.className = 'cca-alert ' + tone; target.hidden = false;
    clearTimeout(alert.timer); alert.timer = setTimeout(()=>target.hidden=true,6500);
  }
  function init() {
    $('ccaDev').hidden = new URLSearchParams(location.search).get('claimCancellationDev') !== '1';
    $('ccaFilters').innerHTML = `
      <fieldset class="cca-search-types"><legend>ค้นหาจาก</legend><div class="cca-search-segments">
        <label><input type="radio" name="searchType" value="CL" checked><span>เลขที่ CL</span></label>
        <label><input type="radio" name="searchType" value="CASE"><span>เลขที่ Case</span></label>
      </div></fieldset>
      <div class="cca-search-main"><label class="cca-keyword-field"><span id="ccaKeywordLabel" class="cca-visually-hidden">เลขที่ CL</span><span class="material-icons-round cca-search-icon" aria-hidden="true">search</span><input name="keyword" placeholder="ระบุเลขที่ CL" autocomplete="off"></label><button class="cca-btn primary cca-search-button" type="submit"><span class="material-icons-round" aria-hidden="true">search</span>ค้นหา</button></div>
      <details id="ccaAdvancedFilters" class="cca-advanced-filters"><summary>ตัวกรองเพิ่มเติม <span id="ccaActiveFilterCount" hidden></span></summary><div class="cca-advanced-grid">
        <label>ผลิตภัณฑ์ <select name="product"><option value="">ทั้งหมด</option><option value="PH">PH</option><option value="PA">PA</option></select></label>
        <label>ประเภทเคลม <select name="claimType"><option value="">ทั้งหมด</option><option value="เคลมลูกค้า">เคลมลูกค้า</option><option value="เคลมโรงพยาบาล">เคลมโรงพยาบาล</option></select></label>
      </div></details>
      <div class="cca-filter-actions"><button class="cca-btn cca-reset-button" type="reset">ล้างข้อมูล</button></div>`;
    updateSearchHint();
    $('ccaSearchForm').querySelectorAll('[name="searchType"]').forEach(input=>input.addEventListener('change',updateSearchHint));
    ['product','claimType'].forEach(name=>$('ccaSearchForm').elements[name].addEventListener('change',updateFilterSummary));
    renderDemoExamples();
    $('ccaDemoExamples').addEventListener('click', e => {
      const example = e.target.closest('[data-demo-query]');
      if (!example) return;
      const form = $('ccaSearchForm');
      form.querySelector(`[name="searchType"][value="${example.dataset.demoType}"]`).checked = true;
      form.elements.keyword.value = example.dataset.demoQuery;
      form.elements.product.value = '';
      form.elements.claimType.value = '';
      $('ccaAdvancedFilters').open = false;
      updateSearchHint();
      updateFilterSummary();
      form.requestSubmit();
    });
    $('ccaSearchForm').addEventListener('submit',e=>{e.preventDefault(); const next=Object.fromEntries(new FormData(e.currentTarget)); if(!String(next.keyword||'').trim()){searched=false; search={}; render(false); alert('กรุณาระบุเลขที่ CL หรือ Case','error'); e.currentTarget.elements.keyword.focus(); return;} search=next; searched=true; expanded=new Set(R.searchClaims(next).map(claim=>claim.claimNo)); render(true);});
    $('ccaSearchForm').addEventListener('reset',()=>{search={};searched=false;expanded.clear();$('ccaAdvancedFilters').open=false;render(false);setTimeout(()=>{updateSearchHint();updateFilterSummary();},0);});
    $('ccaResults').addEventListener('click',onAction);
    $('ccaModal').addEventListener('click',e=>{if(e.target.closest('[data-close]') || e.target === $('ccaModal')) closeModal();});
    $('ccaModal').addEventListener('submit',confirmRequest);
    $('ccaModal').addEventListener('change',e=>{if(e.target.id==='ccaReviewedTargets'){const button=$('ccaConfirmButton');if(button)button.disabled=!e.target.checked;}});
    $('ccaDev').addEventListener('click',onDevAction);
    window.addEventListener('hashchange',()=>{if(location.hash==='#claim-cancellation') show();});
    if(location.hash==='#claim-cancellation') show();
    else render(false);
  }
  function updateSearchHint() {
    const form=$('ccaSearchForm');
    const labels={CL:['เลขที่ CL','ระบุเลขที่ CL เช่น CL690009101'],CASE:['เลขที่ Case','ระบุเลขที่ Case เช่น CC690031008']};
    const [label,placeholder]=labels[form.querySelector('[name="searchType"]:checked')?.value]||labels.CL;
    $('ccaKeywordLabel').textContent=label;
    form.elements.keyword.placeholder=placeholder;
  }
  function updateFilterSummary() {
    const form=$('ccaSearchForm');
    const count=Number(Boolean(form.elements.product.value))+Number(Boolean(form.elements.claimType.value));
    const indicator=$('ccaActiveFilterCount');
    indicator.hidden=!count;
    indicator.textContent=count ? `${count} รายการ` : '';
  }
  function renderDemoExamples() {
    const one = catalog.find(claim => claim.cases.length === 1 && claim.claimStatus !== 'ยกเลิก');
    const multi = catalog.find(claim => claim.cases.length > 1 && claim.cases.some(c => c.paymentStatus === 'รอโอน'));
    const bank = catalog.flatMap(claim => claim.cases.map(c => ({claim,c}))).find(item => item.c.paymentStatus === 'อยู่ระหว่างการโอน' && item.c.caseStatus !== 'ยกเลิก');
    const paid = catalog.flatMap(claim => claim.cases.map(c => ({claim,c}))).find(item => item.c.paymentStatus === 'โอนสำเร็จ' && item.c.caseStatus !== 'ยกเลิก');
    const cancelled = catalog.find(claim => claim.claimStatus === 'ยกเลิก');
    const examples = [
      {label:'Claim · 1 Case',type:'CL',value:one?.claimNo},
      {label:'Claim · หลาย Case',type:'CL',value:multi?.claimNo},
      {label:'Case · รอผลธนาคาร',type:'CASE',value:bank?.c.caseNo},
      {label:'Case · โอนสำเร็จ',type:'CASE',value:paid?.c.caseNo},
      {label:'Claim · ยกเลิกแล้ว',type:'CL',value:cancelled?.claimNo}
    ].filter(item => item.value);
    $('ccaDemoExamples').innerHTML = `<span class="cca-demo-label">ตัวอย่าง Demo <small>กดเพื่อค้นหา</small></span><div class="cca-demo-list">${examples.map(item => `<button type="button" class="cca-demo-chip" data-demo-type="${item.type}" data-demo-query="${esc(item.value)}"><span>${esc(item.label)}</span><strong>${esc(item.value)}</strong></button>`).join('')}</div>`;
  }
  function matches(claim) {
    return searched && R.searchClaims(search).includes(claim);
  }
  function resultState(icon,title,description) {
    return `<div class="cca-state"><span class="material-icons-round" aria-hidden="true">${icon}</span><strong>${esc(title)}</strong><small>${esc(description)}</small></div>`;
  }
  function render(loading) {
    const token=++renderToken;
    $('ccaResultsCard').hidden=!searched;
    if(loading) { $('ccaResults').innerHTML=resultState('hourglass_top','กำลังค้นหา...','โปรดรอสักครู่'); setTimeout(()=>{if(token===renderToken) draw();},180); }
    else draw();
  }
  function draw() {
    try {
      if (!searched) { $('ccaCount').textContent='—'; $('ccaResults').innerHTML=''; renderDev(); return; }
      const list=catalog.filter(matches);
      $('ccaCount').textContent=`${list.length} Claim / ${list.reduce((total,claim)=>total+claim.cases.length,0)} Case`;
      $('ccaResults').innerHTML=list.length ? list.map(claimCard).join('') : resultState('search_off','ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา','ลองเปลี่ยนคำค้นหาหรือตัวกรองแล้วค้นหาอีกครั้ง');
      renderDev();
    } catch (error) { $('ccaResults').innerHTML=`<div class="cca-state error"><span class="material-icons-round" aria-hidden="true">error_outline</span><strong>เกิดข้อผิดพลาด</strong><small>${esc(error.message)}</small><button class="cca-btn" data-action="retry">ลองใหม่</button></div>`; }
  }
  function refreshClaim(claimNo) {
    if (!searched) { draw(); return; }
    const claim=R.getClaim(claimNo), old=$('ccaResults').querySelector(`[data-claim="${claimNo}"]`);
    if (old) {
      if (matches(claim)) old.outerHTML=claimCard(claim);
      else old.remove();
    } else if (matches(claim)) $('ccaResults').insertAdjacentHTML('afterbegin',claimCard(claim));
    const count=catalog.filter(matches).length;
    $('ccaCount').textContent=`${count} Claim / ${catalog.filter(matches).reduce((total,item)=>total+item.cases.length,0)} Case`;
    if(!count) $('ccaResults').innerHTML=resultState('search_off','ไม่พบรายการที่ตรงกับเงื่อนไขการค้นหา','ลองเปลี่ยนคำค้นหาหรือตัวกรองแล้วค้นหาอีกครั้ง');
    else $('ccaResults').querySelector('.cca-state')?.remove();
    renderDev();
  }
  function claimCard(claim) {
    const open=expanded.has(claim.claimNo);
    const cancellable=R.auth.canCancel && claim.cases.some(c=>c.caseStatus!=='ยกเลิก'&&!c.cancellationRequest);
    return `<article class="cca-claim" data-claim="${claim.claimNo}">
      <div class="cca-claim-head">
        <button class="cca-expand" type="button" data-action="expand" data-claim="${claim.claimNo}" aria-expanded="${open}" aria-controls="ccaCases-${claim.claimNo}" aria-label="${open?'ซ่อน':'แสดง'} Case ของ ${claim.claimNo}"><span class="cca-claim-glyph material-icons-round" aria-hidden="true">description</span><span class="cca-claim-identity"><small>เลขที่ Claim</small><strong>${claim.claimNo}</strong></span><span class="cca-expand-chevron material-icons-round" aria-hidden="true">${open?'expand_less':'expand_more'}</span></button>
        <div class="cca-claim-person"><small>ผู้เอาประกัน</small><strong>${esc(claim.insuredName)}</strong></div>
        <div class="cca-claim-kind"><small>ผลิตภัณฑ์ / ประเภท</small><strong>${esc(claim.product)} · ${esc(claim.claimType)}</strong></div>
        <div class="cca-claim-date"><small>วันที่แจ้งเคลม</small><strong>${esc(claim.notifiedAt)}</strong></div>
        <div class="cca-claim-status"><small>สถานะ Claim</small>${badge(claim.claimStatus)}</div>
        <button class="cca-btn danger cca-cancel-claim" type="button" data-action="cancel-claim" data-claim="${claim.claimNo}" aria-label="ยกเลิกทั้ง Claim ${claim.claimNo}" ${cancellable?'':'disabled title="'+esc(R.auth.canCancel?'ไม่มี Case ที่ยกเลิกได้':'ไม่มีสิทธิ์ดำเนินการยกเลิกเคลม')+'"'}><span class="material-icons-round" aria-hidden="true">highlight_off</span>ยกเลิกทั้ง Claim</button>
      </div>
      <div id="ccaCases-${claim.claimNo}" class="cca-case-section" ${open?'':'hidden'}>
        <div class="cca-case-section-head"><strong><span class="material-icons-round" aria-hidden="true">layers</span>รายการ Case</strong></div>
        ${claim.cases.map(c=>casePanel(claim,c)).join('')}
      </div>
    </article>`;
  }
  function casePanel(claim,c) {
    const disabled=!R.auth.canCancel||c.caseStatus==='ยกเลิก'||!!c.cancellationRequest;
    const matched=search.searchType==='CASE' && String(search.keyword||'').trim() && c.caseNo.toLocaleLowerCase().includes(String(search.keyword).trim().toLocaleLowerCase());
    const detail=(icon,label,value)=>`<div class="cca-case-detail"><small><span class="material-icons-round" aria-hidden="true">${icon}</span>${label}</small><strong>${value}</strong></div>`;
    const amount=(label,value,kind)=>`<div class="cca-money-cell ${kind||''}"><small>${label} (บาท)</small><strong>${money(value)}</strong></div>`;
    const status=(label,value)=>`<div class="cca-status-cell"><small>${label}</small>${badge(value)}</div>`;
    return `<section class="cca-case-panel ${matched?'cca-case-match':''}" data-case="${c.caseNo}">
      <div class="cca-case-head"><div class="cca-case-title"><span class="material-icons-round" aria-hidden="true">description</span><strong>${c.caseNo}</strong>${badge(c.caseStatus)}${matched?'<span class="cca-match-label">ตรงกับคำค้นหา</span>':''}</div><div class="cca-case-actions"><button class="cca-btn" type="button" data-action="details" data-claim="${claim.claimNo}" data-case="${c.caseNo}" aria-label="ดูรายละเอียด ${c.caseNo}"><span class="material-icons-round" aria-hidden="true">visibility</span>ดูรายละเอียด</button><button class="cca-btn danger" type="button" data-action="cancel-case" data-claim="${claim.claimNo}" data-case="${c.caseNo}" aria-label="ยกเลิก Case ${c.caseNo}" ${disabled?'disabled title="'+esc(!R.auth.canCancel?'ไม่มีสิทธิ์ดำเนินการยกเลิกเคลม':c.cancellationRequest?R.notice.pending:R.notice.cancelled)+'"':''}><span class="material-icons-round" aria-hidden="true">highlight_off</span>ยกเลิก Case</button></div></div>
      <div class="cca-case-details">${detail('calendar_today','วันที่เข้ารับการรักษา',esc(c.treatmentAt))}${detail('local_hospital','สถานพยาบาล',esc(c.hospital))}${detail('favorite_border','ประเภทการรักษา',esc(c.treatmentType))}</div>
      <div class="cca-financial"><div class="cca-money-strip">${amount('ยอดแจ้งเคลม',c.claimedAmount)}${amount('ยอดอนุมัติ',c.approvedAmount)}${amount('ยอดโอนเงินสำเร็จ',c.paidAmount,'paid')}</div></div>
      <div class="cca-status-row">${status('พิจารณา',c.claimAdju)}${status('โอนเงิน',c.paymentStatus)}${status('วางบิล',c.billingStatus)}${status('คำขอยกเลิก',c.cancellationRequest||'ไม่มีคำขอ')}${status('สถานะ Case',c.caseStatus)}</div>
    </section>`;
  }
  function onAction(e) {
    const btn=e.target.closest('[data-action]'); if(!btn) return;
    const action=btn.dataset.action, claim=R.getClaim(btn.dataset.claim);
    if(action==='retry') return render(false);
    if(action==='expand') { expanded.has(claim.claimNo)?expanded.delete(claim.claimNo):expanded.add(claim.claimNo);return draw(); }
    if(action==='details') return detail(claim,claim.cases.find(c=>c.caseNo===btn.dataset.case));
    if(action==='cancel-claim'||action==='cancel-case') return preview(claim,action==='cancel-claim'?claim.cases:claim.cases.filter(c=>c.caseNo===btn.dataset.case),action==='cancel-claim'?'ทั้ง Claim':'เฉพาะ Case');
  }
  function modal(title,html) { $('ccaModalTitle').textContent=title; $('ccaModalBody').innerHTML=html; $('ccaModal').hidden=false; document.body.classList.add('overflow-hidden'); $('ccaModal').querySelector('button, input, select')?.focus(); }
  function closeModal() { $('ccaModal').hidden=true; document.body.classList.remove('overflow-hidden'); current=null; }
  function preview(claim,cases,scope) {
    if(!cases.length) return alert(R.notice.pending,'warn');
    current={claimNo:claim.claimNo,caseNos:cases.map(c=>c.caseNo),scope,snapshot:cases.map(caseSnapshot)};
    const amount=cases.filter(c=>c.caseStatus!=='ยกเลิก'&&c.paymentStatus==='โอนสำเร็จ').reduce((n,c)=>n+c.paidAmount,0);
    const billed=cases.filter(c=>c.caseStatus!=='ยกเลิก'&&c.billingStatus==='วางบิลแล้ว');
    const immediate=cases.filter(c=>c.caseStatus!=='ยกเลิก'&&!c.cancellationRequest&&['ไม่มีรายการโอน','โอนไม่สำเร็จ','โอนสำเร็จ'].includes(c.paymentStatus));
    const bank=cases.filter(c=>c.caseStatus!=='ยกเลิก'&&(c.paymentStatus==='อยู่ระหว่างการโอน'||c.cancellationRequest==='รอผลธนาคาร'));
    const queued=cases.filter(c=>c.caseStatus!=='ยกเลิก'&&(c.paymentStatus==='รอโอน'||c.cancellationRequest==='รอตรวจสอบการระงับโอน'));
    modal('ตรวจสอบก่อนยกเลิก',`<form id="ccaConfirmForm"><div class="cca-review-target"><span class="material-icons-round" aria-hidden="true">fact_check</span><div><small>กำลังตรวจสอบการยกเลิก ${esc(scope)}</small><strong>${claim.claimNo}${scope==='เฉพาะ Case'?' / '+cases.map(c=>c.caseNo).join(', '):''}</strong><span>${esc(claim.insuredName)}</span></div></div><div class="cca-modal-summary"><span>ขอบเขตการยกเลิก <strong>${scope}</strong></span><span>จำนวน Case ที่เกี่ยวข้อง <strong>${cases.length}</strong></span><span>จำนวน Case ที่ขอยกเลิก <strong>${cases.filter(c=>c.caseStatus!=='ยกเลิก').length}</strong></span></div>
      <p>รายการที่ยกเลิกได้ทันที: <strong>${immediate.length?immediate.map(c=>c.caseNo).join(', '):'ไม่มี'}</strong></p><p>รายการที่ต้องรอผลธนาคาร: <strong>${bank.length?bank.map(c=>c.caseNo).join(', '):'ไม่มี'}</strong></p><p>รายการที่ต้องระงับคำสั่งโอน: <strong>${queued.length?queued.map(c=>c.caseNo).join(', '):'ไม่มี'}</strong></p>
      <div class="cca-modal-list">${cases.map(c=>`<div><strong>${c.caseNo}</strong> ${badge(c.paymentStatus)} <span>${esc(R.check(c))}</span></div>`).join('')}</div>
      <p>ยอดเงินที่ต้องติดตามคืน: <strong>${money(amount)} บาท</strong></p><p>รายการที่ต้องปรับปรุงวางบิล: <strong>${billed.length?billed.map(c=>c.caseNo).join(', '):'ไม่มี'}</strong></p>
      <label>สาเหตุการยกเลิก <span class="required">*</span><select name="reason"><option value="">เลือกสาเหตุ</option><option>ผู้เอาประกันขอยกเลิกเคลม</option><option>โรงพยาบาลยกเลิกรายการ</option><option>แจ้งเคลมซ้ำ</option><option>บันทึกข้อมูลผิดรายการ</option><option>ไม่ประสงค์ดำเนินการต่อ</option><option>อื่น ๆ</option></select></label>
      <label>รายละเอียดการยกเลิก <span class="required">*</span><textarea name="detail" rows="3"></textarea></label><label class="cca-review-check"><input id="ccaReviewedTargets" type="checkbox"><span>ฉันตรวจสอบเลขที่ CL และรายการ Case ที่จะยกเลิกแล้ว</span></label><p class="cca-confirm-line">${R.notice.confirm}</p><div class="cca-modal-actions"><button class="cca-btn" type="button" data-close>กลับ</button><button id="ccaConfirmButton" class="cca-btn danger" type="submit" disabled>ยืนยันการยกเลิก</button></div></form>`);
  }
  function confirmRequest(e) {
    if(e.target.id!=='ccaConfirmForm') return; e.preventDefault();
    const data=new FormData(e.target), reason=String(data.get('reason')||''), detail=String(data.get('detail')||'');
    try {
      if(!e.target.querySelector('#ccaReviewedTargets')?.checked) throw new Error('กรุณาตรวจสอบเลขที่ CL และ Case ก่อนยืนยัน');
      const scope=current.scope;
      const latest=R.getClaim(current.claimNo);
      if(current.caseNos.some((caseNo,i)=>{const c=latest?.cases.find(row=>row.caseNo===caseNo);return !c||caseSnapshot(c)!==current.snapshot[i];})) throw new Error('สถานะรายการเปลี่ยน กรุณาตรวจสอบข้อมูลล่าสุดอีกครั้ง');
      const submitButton=e.target.querySelector('#ccaConfirmButton');
      if(submitButton) submitButton.disabled=true;
      const result=R.request(current.claimNo,current.caseNos,reason,detail,()=>false);
      expanded.add(current.claimNo); refreshClaim(current.claimNo); showResult(result);
      alert(result.pending ? result.success ? R.notice.partial : result.rows.find(row=>row.result==='รอดำเนินการ')?.message || R.notice.pending : result.claimStatus==='ยกเลิก'?R.notice.claimDone : scope==='เฉพาะ Case' && result.success ? R.notice.caseDone : R.notice.received,'good');
    } catch(error) { const submitButton=e.target.querySelector('#ccaConfirmButton');if(submitButton)submitButton.disabled=!e.target.querySelector('#ccaReviewedTargets')?.checked; let box=e.target.querySelector('.cca-form-error'); if(!box){box=document.createElement('p');box.className='cca-form-error';box.setAttribute('role','alert');e.target.querySelector('.cca-modal-actions')?.before(box);} box.textContent=error.message; alert(error.message,'error'); e.target.querySelector(!reason?'[name="reason"]':!detail?'[name="detail"]':'#ccaReviewedTargets')?.focus(); }
  }
  function showResult(result) {
    current=null;
    modal('ผลการยกเลิก',`<p class="cca-received">${R.notice.received}</p><div class="cca-result-grid"><span>จำนวน Case ที่ขอยกเลิกทั้งหมด <strong>${result.total}</strong></span><span>ยกเลิกสำเร็จ <strong>${result.success}</strong></span><span>รอดำเนินการยกเลิก <strong>${result.pending}</strong></span><span>รายการติดตามคืนเงิน <strong>${result.refundCount}</strong></span><span>ยอดเงินติดตามคืน <strong>${money(result.refundAmount)} บาท</strong></span><span>รายการปรับปรุงวางบิล <strong>${result.billingCount}</strong></span><span>ClaimStatus ล่าสุด ${badge(result.claimStatus)}</span></div>${result.refundCount?'<p class="cca-impact">'+R.notice.paid+'</p>':''}${result.billingCount?'<p class="cca-impact">'+R.notice.billed+'</p>':''}<div class="cca-modal-list">${result.rows.map(r=>`<div><strong>${r.caseNo}</strong> ${badge(r.result)} <span>${esc(r.message)}</span></div>`).join('')}</div><div class="cca-modal-actions"><button class="cca-btn primary" data-close>ปิด</button></div>`);
  }
  function detail(claim,c) {
    modal('รายละเอียดและประวัติ Case',`<div class="cca-modal-summary"><span>เลขที่ CL <strong>${claim.claimNo}</strong></span><span>เลขที่ Case <strong>${c.caseNo}</strong></span><span>CaseStatus ${badge(c.caseStatus)}</span><span>ClaimAdju ${badge(c.claimAdju)}</span><span>PaymentStatus ${badge(c.paymentStatus)}</span><span>สถานะวางบิล ${badge(c.billingStatus)}</span><span>สถานะคำขอยกเลิก ${badge(c.cancellationRequest||'ไม่มีคำขอ')}</span><span>ระงับการดำเนินการใหม่ <strong>${R.restrictions(c).length?esc(R.restrictions(c).join(', ')):'ไม่มี'}</strong></span></div><h4>ประวัติการยกเลิกและการโอน</h4><div class="cca-modal-list">${c.history.length?c.history.map(h=>`<div><strong>${esc(h.type)}</strong><small>${esc(h.at)}</small><span>${esc([h.reason,h.detail,h.result].filter(Boolean).join(' · '))}</span></div>`).join(''):'<p>ยังไม่มีประวัติการยกเลิก</p>'}</div><div class="cca-modal-actions"><button class="cca-btn primary" data-close>ปิด</button></div>`);
  }
  function renderDev() {
    $('ccaAuthToggle').textContent='สิทธิ์ยกเลิก Demo: '+(R.auth.canCancel?'อนุญาต':'ไม่อนุญาต');
    $('ccaAuthToggle').setAttribute('aria-pressed',String(R.auth.canCancel));
    const pending=catalog.flatMap(claim=>claim.cases.filter(c=>c.cancellationRequest).map(c=>({claim,c})));
    $('ccaDevQueue').innerHTML=pending.length?pending.map(({claim,c})=>`<div class="cca-dev-row"><strong>${claim.claimNo} / ${c.caseNo}</strong>${badge(c.cancellationRequest)}<span>PaymentStatus ${badge(c.paymentStatus)}</span><div>${c.cancellationRequest==='รอผลธนาคาร'?`<button class="cca-btn" data-dev="bank-fail" data-claim="${claim.claimNo}" data-case="${c.caseNo}">ธนาคาร: โอนไม่สำเร็จ</button><button class="cca-btn" data-dev="bank-success" data-claim="${claim.claimNo}" data-case="${c.caseNo}">ธนาคาร: โอนสำเร็จ</button>`:`<button class="cca-btn" data-dev="stop-success" data-claim="${claim.claimNo}" data-case="${c.caseNo}">ระงับโอนสำเร็จ</button><button class="cca-btn" data-dev="stop-fail" data-claim="${claim.claimNo}" data-case="${c.caseNo}">ระงับโอนไม่สำเร็จ</button><button class="cca-btn" data-dev="latest" data-claim="${claim.claimNo}" data-case="${c.caseNo}">ตรวจสอบสถานะล่าสุด</button>`}</div></div>`).join(''):'<p>ไม่มีคำขอรอจำลองผล</p>';
    $('ccaNotifications').innerHTML=R.notifications.length?R.notifications.map(n=>`<div>${badge(n.team)} ${esc(n.text)}</div>`).join(''):'<p>ยังไม่มีการแจ้งทีมการเงินหรือทีมวางบิล</p>';
    $('ccaTasks').innerHTML=R.tasks.length?R.tasks.map(t=>`<div>${badge(t.type)} ${esc(t.caseNo)} · ${money(t.amount)} บาท${t.transferGroup?' · กลุ่มโอน '+esc(t.transferGroup):''}${t.billingGroup?' · กลุ่มวางบิล '+esc(t.billingGroup):''}</div>`).join(''):'<p>ยังไม่มีงานติดตาม</p>';
  }
  function onDevAction(e) {
    const btn=e.target.closest('[data-dev]'); if(!btn) return;
    if(btn.dataset.dev==='auth-toggle'){R.auth.canCancel=!R.auth.canCancel;draw();alert(R.auth.canCancel?'เปิดสิทธิ์ยกเลิก Demo แล้ว':'ปิดสิทธิ์ยกเลิก Demo แล้ว','info');return;}
    try {
      const {claim,case:caseNo,dev}=btn.dataset;
      let result;
      if(dev.startsWith('bank')) {
        let actualAmount;
        if(dev==='bank-success') { actualAmount=window.prompt('ยอดโอนเงินจริงตามผลธนาคาร (บาท)',''); if(actualAmount===null)return; }
        result=R.simulateBank(claim,caseNo,dev==='bank-success'?'success':'fail',actualAmount);
      }
      else if(dev==='stop-success') result=R.simulateStop(claim,caseNo,'success');
      else if(dev==='stop-fail') result=R.simulateStop(claim,caseNo,'fail','อยู่ระหว่างการโอน');
      else { const status=window.prompt('PaymentStatus ล่าสุด: ไม่มีรายการโอน / โอนไม่สำเร็จ / รอโอน / อยู่ระหว่างการโอน / โอนสำเร็จ','โอนไม่สำเร็จ'); if(status===null)return; if(!['ไม่มีรายการโอน','โอนไม่สำเร็จ','รอโอน','อยู่ระหว่างการโอน','โอนสำเร็จ'].includes(status)) throw new Error('PaymentStatus ไม่ถูกต้อง'); let actualAmount; if(status==='โอนสำเร็จ'){actualAmount=window.prompt('ยอดโอนเงินจริงตามผลธนาคาร (บาท)','');if(actualAmount===null)return;} result=R.simulateStop(claim,caseNo,'fail',status,actualAmount); }
      expanded.add(claim); refreshClaim(claim); showResult(result);
    } catch(error) {alert(error.message,'error');}
  }
  function show() {
    if(typeof window.claimMoneyShowPage==='function') window.claimMoneyShowPage('claimCancellationPage','ยกเลิกเคลม / เคส','งานเคลม / ยกเลิกเคลม / เคส');
    else document.querySelectorAll('main .page, #monitorPage, #detailPage').forEach(p=>p.classList.add('hidden'));
    $('claimCancellationPage').classList.remove('hidden');
    $('pageTitle').textContent='ยกเลิกเคลม / เคส'; $('pageSubtitle').textContent='งานเคลม / ยกเลิกเคลม / เคส';
    $('claimWorkSubmenu').classList.remove('hidden'); $('menuClaimWork').setAttribute('aria-expanded','true');
    document.querySelectorAll('#claimWorkSubmenu button').forEach(b=>b.classList.toggle('cca-menu-active',b.id==='submenuClaimCancellation'));
    render(false); window.scrollTo(0,0);
  }
  $('submenuClaimCancellation').addEventListener('click',()=>{if(location.hash==='#claim-cancellation') show();else location.hash='claim-cancellation';});
  init();
})();
