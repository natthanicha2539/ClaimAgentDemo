/* งานเคลม > ยกเลิกเคลม / เคส: isolated page and components. */
(function () {
  'use strict';
  const R = window.CLAIM_CANCELLATION_RULES, catalog = window.CLAIM_CANCELLATION_MOCK;
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => Number(n || 0).toLocaleString('th-TH',{minimumFractionDigits:2,maximumFractionDigits:2});
  let search = {}, searched = false, expanded = new Set(), current = null, renderToken = 0, demoPreset = null;
  const caseSnapshot = c => [c.caseNo,c.caseStatus,c.paymentStatus,c.cancellationRequest,c.paidAmount,c.billingStatus,c.claimAdju,c.approvedAmount].join('|');
  const isClosed = c => c.caseStatus === 'Close' || c.caseStatus === 'ยกเลิก';
  function badge(value) {
    const tone = /รอ|ระหว่าง/.test(value) ? 'wait' : /ไม่สำเร็จ|ผิดพลาด/.test(value) ? 'bad' : /ยกเลิก|Close/.test(value) ? 'cancelled' : /สำเร็จ|อนุมัติ|เปิด/.test(value) ? 'good' : /วางบิลแล้ว/.test(value) ? 'info' : 'neutral';
    return `<span class="cca-badge ${tone}">${esc(value === 'เปิด' ? 'Open' : value === 'ยกเลิก' ? 'Close' : value || '—')}</span>`;
  }
  function alert(message, tone='info') {
    const target = $('ccaAlert'); target.textContent = message; target.className = 'cca-alert ' + tone; target.hidden = false;
    clearTimeout(alert.timer); alert.timer = setTimeout(()=>target.hidden=true,6500);
  }
  function init() {
    $('ccaDev').hidden = new URLSearchParams(location.search).get('claimCancellationDev') !== '1';
    $('ccaFilters').innerHTML = `
      <label class="cca-search-type">ค้นหาจาก <span class="required">*</span><select name="searchType"><option value="CASE">เลขที่ CC</option><option value="CL">เลขที่ CL</option></select></label>
      <label class="cca-keyword-field">คำค้นหา <span class="required">*</span><input name="keyword" required placeholder="ระบุเลขที่ CC" autocomplete="off"></label>
      <button class="cca-btn primary cca-search-button" type="submit"><span class="material-icons-round" aria-hidden="true">search</span>ค้นหา</button>`;
    updateSearchHint();
    $('ccaSearchForm').elements.searchType.addEventListener('change',()=>{const form=$('ccaSearchForm');form.elements.keyword.value='';updateSearchHint();searched=false;search={};demoPreset=null;render(false);});
    renderDemoExamples();
    $('ccaDemoViewButton').addEventListener('click',()=>{
      const picker=$('ccaDemoExamples');
      picker.hidden=!picker.hidden;
      $('ccaDemoViewButton').setAttribute('aria-expanded',String(!picker.hidden));
    });
    $('ccaDemoExamples').addEventListener('change', e => {
      if(e.target.id==='ccaDemoQuickSelect'||e.target.id==='ccaDemoSelect') searchDemoSelection(e.target);
    });
    $('ccaSearchForm').addEventListener('submit',e=>{e.preventDefault(); const next=Object.fromEntries(new FormData(e.currentTarget)); if(!String(next.keyword||'').trim()){searched=false; search={}; render(false); alert('กรุณาระบุเงื่อนไขการค้นหา','error'); e.currentTarget.elements.keyword.focus(); return;} if(demoPreset&&(next.searchType!=='CASE'||next.keyword!==demoPreset.caseNo))demoPreset=null; search=next; searched=true; expanded=new Set(); render(true);});
    $('ccaSearchForm').addEventListener('reset',()=>{search={};searched=false;demoPreset=null;expanded.clear();render(false);setTimeout(updateSearchHint,0);});
    $('ccaResults').addEventListener('click',onAction);
    $('ccaModal').addEventListener('click',e=>{
      const checker=e.target.closest('[data-bank-check], [data-stop-check]');
      if(checker) { runPrecheck(checker); return; }
      if(e.target.closest('[data-retry-confirm]')) {
        const retry=current?.retry;
        if(!retry) return;
        const claim=R.getClaim(retry.claimNo);
        preview(claim,claim.cases.filter(c=>retry.caseNos.includes(c.caseNo)),retry.scope);
        $('ccaConfirmForm').elements.reason.value=retry.reason;
        $('ccaConfirmForm').elements.detail.value=retry.detail;
        $('ccaConfirmForm').elements.reason.focus();
        return;
      }
      if(e.target.closest('[data-close]') || e.target === $('ccaModal')) closeModal();
    });
    $('ccaModal').addEventListener('submit',confirmRequest);
    $('ccaDev').addEventListener('click',onDevAction);
    window.addEventListener('hashchange',()=>{if(location.hash==='#claim-cancellation') show();});
    if(location.hash==='#claim-cancellation') show();
    else render(false);
  }
  function updateSearchHint() {
    const form=$('ccaSearchForm');
    const labels={CL:'ระบุเลขที่ CL',CASE:'ระบุเลขที่ CC'};
    const placeholder=labels[form.elements.searchType.value]||labels.CASE;
    form.elements.keyword.placeholder=placeholder;
  }
  function buildDemoGroups() {
    const allCases=catalog.flatMap(claim=>claim.cases.map(c=>({claim,c})));
    const pick=(status,billing)=>allCases.find(({c})=>c.caseStatus==='เปิด'&&c.paymentStatus===status&&(!billing||c.billingStatus===billing))?.c.caseNo;
    const active=(caseNo,status)=>allCases.some(({c})=>c.caseNo===caseNo&&c.caseStatus==='เปิด'&&c.paymentStatus===status)?caseNo:null;
    const activeClaim=(claimNo,statuses,all=false)=>{const claim=R.getClaim(claimNo);return claim?.cases.every(c=>c.caseStatus==='เปิด')&&(all?claim.cases.every(c=>c.paymentStatus===statuses[0]):statuses.every(status=>claim.cases.some(c=>c.paymentStatus===status)))?claimNo:null;};
    const groups=[
      {key:'none',title:'ไม่มีรายการโอน',examples:[
        {label:'ยกเลิกได้ทันที',type:'CASE',value:pick('ไม่มีรายการโอน','ยังไม่วางบิล')},
        {label:'วางบิลแล้ว · แจ้งปรับปรุงวางบิล',type:'CASE',value:pick('ไม่มีรายการโอน','วางบิลแล้ว')}
      ]},
      {key:'failed',title:'โอนไม่สำเร็จ',examples:[
        {label:'ยกเลิกและระงับการโอนซ้ำ',type:'CASE',value:pick('โอนไม่สำเร็จ','ยังไม่วางบิล')},
        {label:'วางบิลแล้ว · แจ้งปรับปรุงวางบิล',type:'CASE',value:pick('โอนไม่สำเร็จ','วางบิลแล้ว')}
      ]},
      {key:'queued',title:'รอโอน',examples:[
        {label:'ระงับคำสั่งโอนก่อนยกเลิก',type:'CASE',value:pick('รอโอน','ยังไม่วางบิล')},
        {label:'วางบิลแล้ว · แจ้งปรับปรุงวางบิล',type:'CASE',value:pick('รอโอน','วางบิลแล้ว')},
        {label:'กดระงับ → สำเร็จและยกเลิกได้',type:'CASE',value:active('CC690031045','รอโอน'),outcome:'success'},
        {label:'กดระงับ → ไม่สำเร็จและลองใหม่',type:'CASE',value:active('CC690031046','รอโอน'),outcome:'failed'}
      ]},
      {key:'processing',title:'อยู่ระหว่างการโอน',examples:[
        {label:'ตรวจสอบผลก่อนยกเลิก',type:'CASE',value:pick('อยู่ระหว่างการโอน','ยังไม่วางบิล')},
        {label:'วางบิลแล้ว · แจ้งปรับปรุงวางบิล',type:'CASE',value:pick('อยู่ระหว่างการโอน','วางบิลแล้ว')},
        {label:'กดตรวจสอบ → โอนสำเร็จและติดตามคืนเงิน',type:'CASE',value:active('CC690031041','อยู่ระหว่างการโอน'),outcome:'success'},
        {label:'กดตรวจสอบ → โอนไม่สำเร็จและยกเลิกได้',type:'CASE',value:active('CC690031042','อยู่ระหว่างการโอน'),outcome:'failed'},
        {label:'กดตรวจสอบ → ยังไม่ได้รับผล',type:'CASE',value:active('CC690031043','อยู่ระหว่างการโอน'),outcome:'pending'},
        {label:'กดตรวจสอบ → ตรวจสอบไม่สำเร็จ',type:'CASE',value:active('CC690031044','อยู่ระหว่างการโอน'),outcome:'error'}
      ]},
      {key:'paid',title:'โอนสำเร็จ',examples:[
        {label:'ยกเลิกและติดตามคืนเงิน',type:'CASE',value:pick('โอนสำเร็จ','ยังไม่วางบิล')},
        {label:'วางบิลแล้ว · คืนเงินและปรับปรุงวางบิล',type:'CASE',value:pick('โอนสำเร็จ','วางบิลแล้ว')}
      ]},
      {key:'claim',title:'ยกเลิกทั้ง Claim',examples:[
        {label:'ทุก Case ยกเลิกได้ทันที',type:'CL',value:activeClaim('CL690009102',['ไม่มีรายการโอน'],true)},
        {label:'หลายสถานะ · ตรวจและระงับก่อน',type:'CL',value:activeClaim('CL690009103',['รอโอน','อยู่ระหว่างการโอน','โอนสำเร็จ'])},
        {label:'รอโอนและอยู่ระหว่างการโอน',type:'CL',value:activeClaim('CL690009108',['รอโอน','อยู่ระหว่างการโอน'])}
      ]}
    ];
    return groups.map(group=>({...group,examples:group.examples.filter(item=>item.value)})).filter(group=>group.examples.length);
  }
  function renderDemoExamples() {
    const previousQuick=$('ccaDemoQuickSelect')?.value||'', previousChoice=$('ccaDemoSelect')?.value||'', moreOpen=$('ccaDemoMore')?.open||false;
    const groups=buildDemoGroups();
    const primary=[];
    const add=(key,predicate=()=>true)=>{
      const group=groups.find(item=>item.key===key);
      const item=group?.examples.find(predicate);
      if(item) primary.push({group,item});
    };
    ['none','failed','queued','processing','paid'].forEach(key=>add(key,item=>!item.label.includes('วางบิล')));
    add('claim',item=>item.label.includes('ทุก Case ยกเลิกได้ทันที'));
    const identity=item=>item.type+'|'+item.value+'|'+(item.outcome||'');
    const primaryIds=new Set(primary.map(({item})=>identity(item)));
    const additional=groups.flatMap(group=>group.examples.filter(item=>!primaryIds.has(identity(item))).map(item=>({group,item})));
    const option=({item},label)=>`<option value="${esc(identity(item))}" data-demo-type="${esc(item.type)}" data-demo-query="${esc(item.value)}" data-demo-outcome="${esc(item.outcome||'')}">${esc(label)} · ${esc(item.value)}</option>`;
    $('ccaDemoExamples').innerHTML=`<div class="cca-demo-headrow"><div class="cca-demo-heading"><span class="material-icons-round" aria-hidden="true">science</span><strong>ข้อมูล Demo เท่านั้น</strong></div></div><label class="cca-demo-select-label cca-demo-primary">เลือกเคสตัวอย่าง<select id="ccaDemoQuickSelect"><option value="">เลือกข้อมูล Demo เพื่อค้นหา</option>${primary.map(entry=>option(entry,entry.group.title+' — '+entry.item.label)).join('')}</select></label><details id="ccaDemoMore" class="cca-demo-more"><summary>ตัวอย่างเพิ่มเติม</summary><div class="cca-demo-more-content"><label class="cca-demo-select-label">เลือกตัวอย่าง<select id="ccaDemoSelect"><option value="">เลือกข้อมูล Demo เพื่อค้นหา</option>${additional.map(entry=>option(entry,entry.group.title+' — '+entry.item.label)).join('')}</select></label></div></details>`;
    if([...$('ccaDemoQuickSelect').options].some(item=>item.value===previousQuick)) $('ccaDemoQuickSelect').value=previousQuick;
    if([...$('ccaDemoSelect').options].some(item=>item.value===previousChoice)) $('ccaDemoSelect').value=previousChoice;
    $('ccaDemoMore').open=moreOpen;
  }
  function searchDemoSelection(select) {
    const option=select.selectedOptions[0];
    if(!option?.dataset.demoQuery) return;
    const other=select.id==='ccaDemoQuickSelect' ? $('ccaDemoSelect') : $('ccaDemoQuickSelect');
    if(other) other.value='';
    const {demoType:type,demoQuery:query,demoOutcome:outcome}=option.dataset;
    demoPreset=type==='CASE'&&outcome?{caseNo:query,outcome}:null;
    const form=$('ccaSearchForm');
    form.elements.searchType.value=type;
    form.elements.keyword.value=query;
    updateSearchHint();
    form.requestSubmit();
    $('ccaDemoExamples').hidden=true;
    $('ccaDemoViewButton').setAttribute('aria-expanded','false');
  }
  function matches(claim) {
    return searched && R.searchClaims(search).includes(claim);
  }
  function resultState(icon,title,description) {
    return `<div class="cca-state"><span class="material-icons-round" aria-hidden="true">${icon}</span><strong>${esc(title)}</strong><small>${esc(description)}</small></div>`;
  }
  function render(loading) {
    const token=++renderToken;
    $('ccaResultsCard').hidden=false;
    if(loading) { $('ccaResults').innerHTML=resultState('hourglass_top','กำลังค้นหา...','โปรดรอสักครู่'); setTimeout(()=>{if(token===renderToken) draw();},180); }
    else draw();
  }
  function draw() {
    try {
      if (!searched) { $('ccaCount').textContent='—'; $('ccaResults').innerHTML=resultState('manage_search','กรุณาค้นหารายการเคลม','เลือกตัวอย่าง Demo หรือระบุเลขที่ CL / CC เพื่อค้นหา'); renderDev(); return; }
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
    renderDemoExamples();
  }
  function identifierMatches(value) {
    const query=String(search.keyword||'').trim().toLocaleLowerCase().replace(/\s/g,'');
    const candidate=String(value||'').toLocaleLowerCase();
    return !!query && (candidate===query || candidate.slice(2)===query);
  }
  function claimCard(claim) {
    const cancellable=R.auth.canCancel && claim.cases.some(c=>!isClosed(c));
    const matched=search.searchType==='CL'&&identifierMatches(claim.claimNo);
    const incidentAt=claim.cases.map(c=>c.eventAt||c.treatmentAt).filter(Boolean).sort()[0];
    const totalApproved=claim.cases.reduce((total,c)=>total+Number(c.approvedAmount||0),0);
    return `<article class="cca-claim ${matched?'cca-claim-match':''}" data-claim="${claim.claimNo}">
      <div class="cca-claim-head">
        <div class="cca-claim-top"><div><small>เลขที่ Claim</small><div class="cca-claim-id"><strong>${esc(claim.claimNo)}</strong>${badge(claim.claimStatus)}<span class="cca-product-badge">${esc(claim.product)}</span></div></div>
        <button class="cca-btn danger cca-cancel-claim" type="button" data-action="cancel-claim" data-claim="${claim.claimNo}" aria-label="ยกเลิกทั้ง Claim ${claim.claimNo}" ${cancellable?'':'disabled title="'+esc(R.auth.canCancel?'ไม่มี Case ที่ยกเลิกได้':R.notice.noPermission)+'"'}><span class="material-icons-round" aria-hidden="true">highlight_off</span>ยกเลิกทั้ง Claim</button>
        </div><div class="cca-claim-facts"><div><small>ผู้เอาประกัน</small><strong>${esc(claim.insuredName)}</strong></div><div><small>วันที่เกิดเหตุ</small><strong>${esc(thaiDate(incidentAt))}</strong></div><div><small>จำนวนเงินรวม (บาท)</small><strong>${money(totalApproved)}</strong><small>รวมยอดอนุมัติทุก Case</small></div></div>
      </div>
      <div class="cca-case-section">
        <div class="cca-case-section-head"><strong>รายการ Case <span class="cca-case-count">(${claim.cases.length} รายการ)</span></strong><button class="cca-btn cca-expand-all" type="button" data-action="expand-all" data-claim="${claim.claimNo}">${claim.cases.every(c=>expanded.has(c.caseNo))?'ย่อทั้งหมด':'ขยายทั้งหมด'} <span class="material-icons-round" aria-hidden="true">expand_more</span></button></div>
        ${claim.cases.map(c=>casePanel(claim,c)).join('')}
      </div>
    </article>`;
  }
  function thaiDate(value) {
    if (!value) return '—';
    const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
    return match ? `${match[3]}/${match[2]}/${Number(match[1])+543}` : String(value);
  }
  function thaiDateTime(value) {
    const match=/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:[+-]\d{2}:\d{2})?$/.exec(String(value||''));
    return match ? `${thaiDate(match[1])} ${match[2]}` : thaiDate(value);
  }
  function caseDetailUrl(claim,c) {
    const url=new URL(location.href);
    url.search='';
    url.hash='claim-cancellation-detail';
    url.searchParams.set('ccaDetail',JSON.stringify({
      claimNo:claim.claimNo,caseNo:c.caseNo,claimStatus:claim.claimStatus,
      cases:claim.cases.map(item=>({
        caseNo:item.caseNo,caseStatus:item.caseStatus,paymentStatus:item.paymentStatus,
        paidAmount:item.paidAmount,billingStatus:item.billingStatus,claimAdju:item.claimAdju,
        history:item.history.map(entry=>({type:entry.type,at:entry.at}))
      }))
    }));
    return url.href;
  }
  function openDetailSnapshot() {
    if(location.hash!=='#claim-cancellation-detail') return;
    const raw=new URLSearchParams(location.search).get('ccaDetail');
    if(!raw||raw.length>20000) return;
    try {
      const snapshot=JSON.parse(raw);
      const {claimNo,caseNo}=snapshot;
      if(!/^CL\d{9}$/.test(claimNo)||!/^CC\d{9}$/.test(caseNo)||!Array.isArray(snapshot.cases)||snapshot.cases.length>20) return;
      const source=R.getClaim(claimNo);
      if(!source) return;
      const claim={...source,claimStatus:snapshot.claimStatus,cases:source.cases.map(c=>({...c,...snapshot.cases.find(item=>item.caseNo===c.caseNo)}))};
      const selected=claim.cases.find(c=>c.caseNo===caseNo);
      if(!selected) return;
      const person={name:claim.insuredName,idCard:claim.nationalId,appId:claim.appId,product:claim.product};
      const rows=claim.cases.map(c=>({
        mock:true,cancellationDemoSource:true,
        claimNo:claim.claimNo,caseNo:c.caseNo,product:claim.product,claimCategory:c.claimCategory||claim.claimType,
        claimStatus:claim.claimStatus==='Close'?'Close':'Open',caseStatus:isClosed(c)?'Close':'Open',status:isClosed(c)?'Close':'Open',
        name:claim.insuredName,idCard:claim.nationalId,appId:claim.appId,
        claimType:c.treatmentType,treatmentType:c.treatmentType,hospital:c.hospital,
        notifiedDate:thaiDateTime(c.notifiedAt||claim.notifiedAt),createDate:thaiDateTime(c.notifiedAt||claim.notifiedAt),
        incidentDate:thaiDate(c.eventAt||c.treatmentAt),admitDate:thaiDate(c.admitAt||c.treatmentAt),dischargeDate:thaiDate(c.dischargeAt||c.treatmentAt),
        chiefComplaint:c.chiefComplaint,medicalNote:c.illness,claimAdju:c.claimAdju,paymentStatus:c.paymentStatus,billingStatus:c.billingStatus,
        claimAmount:c.claimedAmount,approvedAmount:c.approvedAmount,paidAmount:c.paidAmount,
        financial:{receipt:c.claimedAmount,benefit:c.approvedAmount,approvedNet:c.approvedAmount,transfer:c.paidAmount},
        decision:{result:c.claimAdju},
        expenses:[{item:'ค่ารักษาพยาบาลตาม Case',receipt:c.claimedAmount,benefit:c.approvedAmount,approved:c.approvedAmount,note:'ข้อมูล Demo'}],
        documents:[],activities:Array.isArray(c.history)?c.history.map(h=>({title:h.type,date:h.at,detail:[h.reason,h.detail].filter(Boolean).join(' · ')})):[]
      }));
      const record=rows.find(row=>row.caseNo===caseNo);
      window.openClaimWorkReadOnlyDetail?.(record,person,rows);
    } catch(error) { console.warn('[Claim cancellation detail]',error); }
  }
  function casePanel(claim,c) {
    const disabled=!R.auth.canCancel||isClosed(c);
    const matched=search.searchType==='CASE' && identifierMatches(c.caseNo);
    const open=expanded.has(c.caseNo);
    const detail=(label,value,withTime=false)=>`<div class="cca-case-detail"><small><span class="material-icons-round" aria-hidden="true">calendar_today</span>${label}</small><strong>${esc(withTime?thaiDateTime(value):thaiDate(value))}</strong></div>`;
    const amount=(label,value,kind)=>`<div class="cca-money-cell ${kind||''}"><small>${label} (บาท)</small><strong>${money(value)}</strong></div>`;
    return `<section class="cca-case-panel ${matched?'cca-case-match':''}" data-case="${c.caseNo}">
      <button class="cca-case-summary" type="button" data-action="toggle-case" data-claim="${claim.claimNo}" data-case="${c.caseNo}" aria-expanded="${open}" aria-controls="ccaDetail-${c.caseNo}"><span class="cca-case-summary-main"><span class="cca-case-title" data-case-status="${esc(c.caseStatus)}"><strong>${esc(c.caseNo)}</strong><span class="cca-case-type">${esc(c.treatmentType)}</span>${badge(c.caseStatus)}${c.cancellationRequest?badge('รอดำเนินการยกเลิก'):''}<span class="cca-case-category">ประเภทเคลม <b>${esc(c.claimCategory||claim.claimType)}</b></span></span><span class="cca-case-meta"><span class="cca-case-hospital"><span class="material-icons-round" aria-hidden="true">local_hospital</span>${esc(c.hospital)}</span><span class="cca-case-admit"><span class="material-icons-round" aria-hidden="true">calendar_today</span>เข้า รพ. ${esc(thaiDate(c.admitAt||c.treatmentAt))}</span></span></span><span class="cca-payment-status" data-payment-status="${esc(c.paymentStatus)}"><small>สถานะการโอนเงิน</small>${badge(c.paymentStatus)}</span><span class="cca-case-amount"><small>ยอดอนุมัติ (บาท)</small><strong>${money(c.approvedAmount)}</strong></span><span class="cca-case-expand-action"><span class="cca-case-chevron material-icons-round" aria-hidden="true">expand_more</span></span></button>
      <div id="ccaDetail-${c.caseNo}" class="cca-case-body" ${open?'':'hidden'}>${isClosed(c)||c.cancellationRequest?`<p class="cca-case-warning">${esc(isClosed(c)?R.notice.cancelled:R.notice.pending)}</p>`:''}<h4><span class="material-icons-round" aria-hidden="true">assignment</span>ข้อมูลการรักษา</h4><div class="cca-case-details">${detail('วันที่แจ้งเคลม',c.notifiedAt||claim.notifiedAt,true)}${detail('วันที่เข้า รพ.',c.admitAt||c.treatmentAt)}${detail('วันที่ออก รพ.',c.dischargeAt||c.treatmentAt)}</div>
      <div class="cca-illness"><div class="cca-illness-detail"><small>รายละเอียดการเจ็บป่วย / บาดเจ็บ</small><strong>${esc(c.illness||'ไม่ระบุ')}</strong></div><div class="cca-chief-complaint"><small>อาการสำคัญ (Chief Complaint)</small><strong>${esc(c.chiefComplaint||'—')}</strong></div></div><h4 class="cca-money-heading"><span class="material-icons-round" aria-hidden="true">account_balance_wallet</span>สรุปยอดเงินสินไหม</h4><div class="cca-money-strip">${amount('ยอดแจ้งเคลม',c.claimedAmount)}${amount('ยอดอนุมัติ',c.approvedAmount,'approved')}${amount('ยอดโอนสำเร็จ',c.paidAmount,'paid')}</div>
      <div class="cca-case-actions"><a class="cca-btn" href="${esc(caseDetailUrl(claim,c))}" target="_blank" rel="noopener" aria-label="ดูรายละเอียด Case ${esc(c.caseNo)} ในแท็บใหม่"><span class="material-icons-round" aria-hidden="true">visibility</span>ดูรายละเอียด</a><button class="cca-btn danger" type="button" data-action="cancel-case" data-claim="${claim.claimNo}" data-case="${c.caseNo}" ${disabled?'disabled title="'+esc(!R.auth.canCancel?R.notice.noPermission:c.cancellationRequest?R.notice.pending:R.notice.cancelled)+'"':''}><span class="material-icons-round" aria-hidden="true">highlight_off</span>ยกเลิก Case</button></div></div></section>`;
  }
  function onAction(e) {
    const btn=e.target.closest('[data-action]'); if(!btn) return;
    const action=btn.dataset.action, claim=R.getClaim(btn.dataset.claim);
    if(action==='retry') return render(false);
    if(action==='toggle-case') { expanded.has(btn.dataset.case)?expanded.delete(btn.dataset.case):expanded.add(btn.dataset.case);return draw(); }
    if(action==='expand-all') { const all=claim.cases.every(c=>expanded.has(c.caseNo));claim.cases.forEach(c=>all?expanded.delete(c.caseNo):expanded.add(c.caseNo));return draw(); }
    
    if(action==='cancel-claim'||action==='cancel-case') return preview(claim,action==='cancel-claim'?claim.cases:claim.cases.filter(c=>c.caseNo===btn.dataset.case),action==='cancel-claim'?'ทั้ง Claim':'เฉพาะ Case');
  }
  function modal(title,html) { $('ccaModalTitle').textContent=title; $('ccaModalBody').innerHTML=html; $('ccaModal').hidden=false; document.body.classList.add('overflow-hidden'); $('ccaModal').querySelector('button, input, select')?.focus(); }
  function closeModal() { $('ccaModal').hidden=true; document.body.classList.remove('overflow-hidden'); current=null; }
  function precheckControls(c) {
    if(isClosed(c)) return '';
    if(c.paymentStatus==='อยู่ระหว่างการโอน') return `<div class="cca-precheck"><label>ผลตอบกลับจากธนาคาร <small>จำลองใน Demo</small><select data-bank-outcome="${esc(c.caseNo)}"><option value="success">โอนสำเร็จ</option><option value="failed">โอนไม่สำเร็จ</option><option value="pending">ยังไม่ได้รับผล</option><option value="error">ตรวจสอบไม่สำเร็จ</option></select></label><label>ยอดโอนจริง (บาท) <small>ใช้เมื่อจำลองโอนสำเร็จ</small><input data-bank-amount="${esc(c.caseNo)}" type="number" min="0.01" step="0.01" value="${Number(c.approvedAmount||0)}"></label><button class="cca-btn primary" type="button" data-bank-check="${esc(c.caseNo)}"><span class="material-icons-round" aria-hidden="true">refresh</span>ตรวจสอบผลการโอนเงิน</button></div>${c.lastPaymentCheck?`<p class="cca-check-result" role="status">${esc(c.lastPaymentCheck.message)} <small>ตรวจสอบล่าสุด ${esc(c.lastPaymentCheck.at)}</small></p>`:''}`;
    if(c.paymentStatus==='รอโอน') return `<div class="cca-precheck"><label>ผลระงับคำสั่งโอน <small>จำลองใน Demo</small><select data-stop-outcome="${esc(c.caseNo)}"><option value="success">ระงับสำเร็จ</option><option value="failed">ระงับไม่สำเร็จ</option></select></label><button class="cca-btn primary" type="button" data-stop-check="${esc(c.caseNo)}"><span class="material-icons-round" aria-hidden="true">block</span>ระงับคำสั่งโอน</button></div>${c.lastStopCheck?`<p class="cca-check-result" role="status">${esc(c.lastStopCheck.message)} <small>ตรวจสอบล่าสุด ${esc(c.lastStopCheck.at)}</small></p>`:''}`;
    const latest=c.lastPaymentCheck||c.lastStopCheck;
    return latest?`<p class="cca-check-result" role="status">ผลตรวจสอบล่าสุด ${badge(c.paymentStatus)} <small>${esc(latest.at)}</small></p>`:'';
  }
  function preview(claim,cases,scope) {
    if(!cases.length) return alert(R.notice.pending,'warn');
    current={claimNo:claim.claimNo,caseNos:cases.map(c=>c.caseNo),scope,snapshot:cases.map(caseSnapshot)};
    const amount=cases.filter(c=>!isClosed(c)&&c.paymentStatus==='โอนสำเร็จ').reduce((n,c)=>n+Number(c.paidAmount||0),0);
    modal('ตรวจสอบก่อนยกเลิก',`<form id="ccaConfirmForm"><div class="cca-review-target"><span class="material-icons-round" aria-hidden="true">fact_check</span><div><small>กำลังตรวจสอบการยกเลิก ${esc(scope)}</small><strong>${claim.claimNo}${scope==='เฉพาะ Case'?' / '+cases.map(c=>c.caseNo).join(', '):''}</strong><span>${esc(claim.insuredName)}</span></div></div>
      <section class="cca-review-section"><div class="cca-review-alerts">${cases.map(c=>`<div class="cca-review-alert"><div class="cca-review-alert-head"><strong>${esc(c.caseNo)}</strong>${badge(c.paymentStatus)}</div><ul>${R.reviewNotices(c).map(message=>`<li>${esc(message)}</li>`).join('')}</ul>${precheckControls(c)}</div>`).join('')}</div>
      ${amount&&cases.length>1?`<div class="cca-review-impact"><div><span>ยอดเงินที่ต้องติดตามคืน</span><strong>${money(amount)} บาท</strong></div></div>`:''}</section>
      <section class="cca-review-section cca-review-fields"><h4><span class="material-icons-round" aria-hidden="true">edit_note</span>ข้อมูลการยกเลิก</h4>
      <label><span class="cca-field-name">สาเหตุการยกเลิก <span class="required">*</span></span><select name="reason"><option value="">เลือกสาเหตุ</option><option>ผู้เอาประกันขอยกเลิกเคลม</option><option>โรงพยาบาลยกเลิกรายการ</option><option>แจ้งเคลมซ้ำ</option><option>บันทึกข้อมูลผิดรายการ</option><option>ไม่ประสงค์ดำเนินการต่อ</option><option>อื่น ๆ</option></select></label>
      <label><span class="cca-field-name">รายละเอียดการยกเลิก <span class="required">*</span></span><textarea name="detail" rows="3"></textarea></label></section><div class="cca-modal-actions"><button class="cca-btn" type="button" data-close>กลับ</button><button id="ccaConfirmButton" class="cca-btn danger" type="submit" ${!R.canConfirm(cases)?'disabled':''}>ยืนยันการยกเลิก</button></div></form>`);
    if(demoPreset&&cases.some(c=>c.caseNo===demoPreset.caseNo)){
      const control=$('ccaConfirmForm').querySelector(`[data-bank-outcome="${demoPreset.caseNo}"], [data-stop-outcome="${demoPreset.caseNo}"]`);
      if(control) control.value=demoPreset.outcome;
    }
  }
  function refreshPreviewKeepingInput() {
    const form=$('ccaConfirmForm'),reason=form?.elements.reason.value||'',detail=form?.elements.detail.value||'';
    const bankOutcomes=[...form.querySelectorAll('[data-bank-outcome]')].map(field=>[field.dataset.bankOutcome,field.value]);
    const stopOutcomes=[...form.querySelectorAll('[data-stop-outcome]')].map(field=>[field.dataset.stopOutcome,field.value]);
    const bankAmounts=[...form.querySelectorAll('[data-bank-amount]')].map(field=>[field.dataset.bankAmount,field.value]);
    const {claimNo,caseNos,scope}=current;
    const claim=R.getClaim(claimNo);
    preview(claim,claim.cases.filter(c=>caseNos.includes(c.caseNo)),scope);
    const next=$('ccaConfirmForm');
    next.elements.reason.value=reason;
    next.elements.detail.value=detail;
    for(const [caseNo,value] of bankOutcomes){const field=next.querySelector(`[data-bank-outcome="${caseNo}"]`);if(field)field.value=value;}
    for(const [caseNo,value] of stopOutcomes){const field=next.querySelector(`[data-stop-outcome="${caseNo}"]`);if(field)field.value=value;}
    for(const [caseNo,value] of bankAmounts){const field=next.querySelector(`[data-bank-amount="${caseNo}"]`);if(field)field.value=value;}
  }
  async function runPrecheck(button) {
    if(!current||button.disabled) return;
    const form=$('ccaConfirmForm'),claimNo=current.claimNo;
    const caseNo=button.dataset.bankCheck||button.dataset.stopCheck;
    const isBank=!!button.dataset.bankCheck;
    const outcome=form.querySelector(isBank?'[data-bank-outcome="'+caseNo+'"]':'[data-stop-outcome="'+caseNo+'"]').value;
    const amount=isBank?form.querySelector('[data-bank-amount="'+caseNo+'"]').value:undefined;
    button.disabled=true;
    button.innerHTML='<span class="material-icons-round cca-check-spin" aria-hidden="true">refresh</span>กำลังตรวจสอบ...';
    try {
      await new Promise(resolve=>setTimeout(resolve,500));
      const result=isBank?R.inspectBank(claimNo,caseNo,outcome,amount):R.stopQueued(claimNo,caseNo,outcome);
      refreshClaim(claimNo);
      if(current?.claimNo===claimNo && $('ccaConfirmForm')) refreshPreviewKeepingInput();
      alert(result.message,isBank&&outcome==='error'?'error':result.ready?'good':'warn');
    } catch(error) {
      if(current?.claimNo===claimNo && $('ccaConfirmForm')) refreshPreviewKeepingInput();
      alert(error.message,'error');
    }
  }
  function confirmRequest(e) {
    if(e.target.id!=='ccaConfirmForm') return; e.preventDefault();
    const data=new FormData(e.target), reason=String(data.get('reason')||''), detail=String(data.get('detail')||'');
    try {
      if(!reason.trim()) throw new Error(R.notice.reason);
      if(!detail.trim()) throw new Error(R.notice.detail);
      const scope=current.scope;
      const latest=R.getClaim(current.claimNo);
      if(latest?.demoStaleOnConfirm && !latest.demoStaleUsed) {
        latest.demoStaleUsed=true;
        const staleCase=latest.cases.find(c=>current.caseNos.includes(c.caseNo));
        if(staleCase) staleCase.paymentStatus='โอนไม่สำเร็จ';
      }
      if(current.caseNos.some((caseNo,i)=>{const c=latest?.cases.find(row=>row.caseNo===caseNo);return !c||caseSnapshot(c)!==current.snapshot[i];})) throw new Error(R.notice.changed);
      const submitButton=e.target.querySelector('#ccaConfirmButton');
      if(submitButton) submitButton.disabled=true;
      const result=R.request(current.claimNo,current.caseNos,reason,detail);
      refreshClaim(current.claimNo); showResult(result);
      alert(result.pending ? result.success ? R.notice.partial : R.notice.pending : result.claimStatus==='Close'?R.notice.claimDone : scope==='เฉพาะ Case' && result.success ? R.notice.caseDone : R.notice.received,result.pending?'warn':'good');
    } catch(error) {
      const submitButton=e.target.querySelector('#ccaConfirmButton');if(submitButton)submitButton.disabled=false;
      if(error.message===R.notice.saveFailed) {
        renderDemoExamples();
        current.retry={claimNo:current.claimNo,caseNos:current.caseNos,scope:current.scope,reason,detail};
        modal('ดำเนินการไม่สำเร็จ',`<div class="cca-result-hero failed"><span class="material-icons-round" aria-hidden="true">error_outline</span><div><strong>บันทึกคำขอไม่สำเร็จ</strong><p>ไม่สามารถบันทึกคำขอยกเลิกได้ กรุณาตรวจสอบข้อมูลและลองใหม่</p></div></div><p class="cca-result-retained">ข้อมูลที่กรอกไว้จะกลับมาเมื่อเลือก “กลับไปแก้ไข”</p><div class="cca-modal-actions"><button class="cca-btn primary" type="button" data-retry-confirm>กลับไปแก้ไข</button><button class="cca-btn" type="button" data-close>รับทราบ</button></div>`);
        alert(R.notice.saveFailed,'error');
        return;
      }
      if(error.message===R.notice.changed) {
        const claim=R.getClaim(current.claimNo),caseNos=current.caseNos.slice(),scope=current.scope;
        refreshClaim(current.claimNo);
        preview(claim,claim.cases.filter(c=>caseNos.includes(c.caseNo)),scope);
        $('ccaConfirmForm').elements.reason.value=reason;
        $('ccaConfirmForm').elements.detail.value=detail;
      }
      const form=$('ccaConfirmForm');
      let box=form.querySelector('.cca-form-error');
      if(!box){box=document.createElement('p');box.className='cca-form-error';box.setAttribute('role','alert');form.querySelector('.cca-modal-actions')?.before(box);}
      box.textContent=error.message; alert(error.message,'error');
      form.querySelector(!reason.trim()?'[name="reason"]':!detail.trim()?'[name="detail"]':'#ccaConfirmButton')?.focus();
    }
  }
  function showResult(result) {
    current=null;
    modal('ยกเลิกสำเร็จ',`<div class="cca-result-hero success"><span class="material-icons-round" aria-hidden="true">check_circle</span><div><strong>ยกเลิกสำเร็จ</strong><p>อัปเดตสถานะบนหน้าค้นหาแล้ว</p></div></div><div class="cca-result-grid"><span>ยกเลิกสำเร็จ <strong>${result.success} Case</strong></span>${result.refundCount?`<span>กรุณาติดตามคืนเงิน <strong>${money(result.refundAmount)} บาท</strong></span>`:''}${result.billingCount?`<span>กรุณาตรวจสอบและปรับปรุงรายการวางบิล <strong>${result.billingCount} Case</strong></span>`:''}</div><div class="cca-modal-list">${result.rows.map(r=>`<div><strong>${esc(r.caseNo)}</strong> ${badge(r.result)} <span>${esc(r.message)}</span></div>`).join('')}</div><div class="cca-modal-actions"><button class="cca-btn primary" data-close>ตกลง</button></div>`);
  }
  function renderDev() {
    $('ccaAuthToggle').textContent='สิทธิ์ยกเลิก Demo: '+(R.auth.canCancel?'อนุญาต':'ไม่อนุญาต');
    $('ccaAuthToggle').setAttribute('aria-pressed',String(R.auth.canCancel));
    const pending=catalog.flatMap(claim=>claim.cases.filter(c=>!isClosed(c)&&['รอโอน','อยู่ระหว่างการโอน'].includes(c.paymentStatus)).map(c=>({claim,c})));
    $('ccaDevQueue').innerHTML=pending.length?pending.map(({claim,c})=>`<div class="cca-dev-row"><strong>${claim.claimNo} / ${c.caseNo}</strong><span>PaymentStatus ${badge(c.paymentStatus)}</span><button class="cca-btn" type="button" data-dev="open-check" data-claim="${claim.claimNo}" data-case="${c.caseNo}">เปิดหน้าตรวจสอบ</button></div>`).join(''):'<p>ไม่มีรายการที่ต้องตรวจสอบ</p>';
    $('ccaNotifications').innerHTML=R.notifications.length?R.notifications.map(n=>`<div>${badge(n.team)} ${esc(n.text)}</div>`).join(''):'<p>ยังไม่มีการแจ้งเตือน</p>';
    $('ccaTasks').innerHTML=R.tasks.length?R.tasks.map(t=>`<div>${badge(t.type)} ${esc(t.caseNo)} · ${money(t.amount)} บาท</div>`).join(''):'<p>ยังไม่มีงานปรับปรุงวางบิล</p>';
  }
  function onDevAction(e) {
    const btn=e.target.closest('[data-dev]'); if(!btn) return;
    if(btn.dataset.dev==='auth-toggle'){R.auth.canCancel=!R.auth.canCancel;draw();alert(R.auth.canCancel?'เปิดสิทธิ์ยกเลิก Demo แล้ว':'ปิดสิทธิ์ยกเลิก Demo แล้ว','info');return;}
    if(btn.dataset.dev==='open-check') {
      const claim=R.getClaim(btn.dataset.claim);
      preview(claim,claim.cases.filter(c=>c.caseNo===btn.dataset.case),'เฉพาะ Case');
    }
  }
  function show() {
    if(typeof window.claimMoneyShowPage==='function') window.claimMoneyShowPage('claimCancellationPage','ยกเลิกเคลม','งานเคลม / ยกเลิกเคลม');
    else document.querySelectorAll('main .page, #monitorPage, #detailPage').forEach(p=>p.classList.add('hidden'));
    $('claimCancellationPage').classList.remove('hidden');
    $('pageTitle').textContent='ยกเลิกเคลม'; $('pageSubtitle').textContent='งานเคลม / ยกเลิกเคลม';
    $('claimWorkSubmenu').classList.remove('hidden'); $('menuClaimWork').setAttribute('aria-expanded','true');
    document.querySelectorAll('#claimWorkSubmenu button').forEach(b=>b.classList.toggle('cca-menu-active',b.id==='submenuClaimCancellation'));
    render(false); window.scrollTo(0,0);
  }
  $('submenuClaimCancellation').addEventListener('click',()=>{if(location.hash==='#claim-cancellation') show();else location.hash='claim-cancellation';});
  init();
  if(document.readyState==='complete') openDetailSnapshot();
  else window.addEventListener('load',openDetailSnapshot,{once:true});
})();
