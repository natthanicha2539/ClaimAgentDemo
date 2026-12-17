/* Fund requisition preview, scoped to the existing Fund Management shell. */
(function(root){
  'use strict';
  var model=root.ClaimAgentFundTrackingData;
  var validation=root.FMFundBillingValidation;
  if(!model||!validation)return;
  var storageKey='claimagent-fund-billing-preview-v1';
  var filters={type:'customer',product:'all',branch:'all',officer:'all',searchBy:'claim',query:'',status:'pending'};
  var selected=new Set(),context=null,modalOpen=false,bound=false,validationResult=null,validationFilter='all',submissionIds=null;
  function read(){
    try{var value=JSON.parse(localStorage.getItem(storageKey));if(value&&typeof value==='object'&&!Array.isArray(value))return value;}catch(_){}
    return {'CL26010012':{status:'ตั้งเบิกแล้ว',sentAt:'2026-11-18T10:00:00+07:00',sentBy:'EMP001 – นภา วัฒนกุล'}};
  }
  var ledger=read();
  function esc(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function icon(name){return '<span class="material-icons-round" aria-hidden="true">'+name+'</span>';}
  function money(satang){return (Number(satang||0)/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});}
  function person(id){return model.people.find(function(p){return p.id===id;});}
  function pendingEligible(row){return validation.eligible(row,ledger[row.id]);}
  function currentStatus(row){return pendingEligible(row)?'รอตั้งเบิก':ledger[row.id]?.status==='ตั้งเบิกแล้ว'?'ตั้งเบิกแล้ว':'';}
  function amountToBill(row){var state=validation.snapshot(row,ledger[row.id]);return currentStatus(row)==='รอตั้งเบิก'?state.outstanding:state.billed;}
  function eligible(){return context.authorized().filter(function(row){return row.payment==='paid';});}
  function visibleBase(){
    var query=filters.query.trim().toLocaleLowerCase();
    return eligible().filter(function(row){
      var searchValue=filters.searchBy==='case'?row.cc:filters.searchBy==='hospital'?(row.hospitalName||row.hospital):filters.searchBy==='insured'?row.insuredName:row.id;
      return currentStatus(row)&&row.type===filters.type&&(filters.product==='all'||row.productCode===filters.product)&&
        (filters.branch==='all'||row.branch===filters.branch)&&(filters.officer==='all'||row.owner===filters.officer)&&
        (!query||String(searchValue||'').toLocaleLowerCase().includes(query));
    }).sort(function(a,b){return String(a.approvalDate||a.claimDate||'').localeCompare(String(b.approvalDate||b.claimDate||''));});
  }
  function visibleRows(){return visibleBase().filter(function(row){return filters.status==='all'||(filters.status==='pending'?currentStatus(row)==='รอตั้งเบิก':currentStatus(row)==='ตั้งเบิกแล้ว');});}
  function selectedRows(){return eligible().filter(function(row){return pendingEligible(row)&&selected.has(row.id);});}
  function option(value,label,current){return '<option value="'+esc(value)+'"'+(value===current?' selected':'')+'>'+esc(label)+'</option>';}
  function reset(){filters={type:'customer',product:'all',branch:'all',officer:'all',searchBy:'claim',query:'',status:'pending'};selected.clear();validationResult=null;submissionIds=null;}
  function summaryCard(title,value,unit,symbol,tone){return '<article class="fb-summary-card fb-'+tone+'"><div><span>'+esc(title)+'</span><strong>'+esc(value)+'</strong><small>'+esc(unit)+'</small></div><span class="fb-summary-icon">'+icon(symbol)+'</span></article>';}
  function render(ctx){
    context=ctx;
    var allowed=new Set(eligible().filter(pendingEligible).map(function(row){return row.id;}));
    selected.forEach(function(id){if(!allowed.has(id))selected.delete(id);});
    var base=visibleBase(),pending=base.filter(function(row){return currentStatus(row)==='รอตั้งเบิก';}),rows=visibleRows(),chosen=selectedRows();
    var branches=Array.from(new Set(eligible().filter(function(row){return row.type===filters.type;}).map(function(row){return row.branch;}))).sort();
    var officers=model.people.filter(function(p){return eligible().some(function(row){return row.type===filters.type&&row.owner===p.id&&(filters.branch==='all'||row.branch===filters.branch);});});
    var search='<section class="fm-card fb-search"><div class="fm-section-head"><div><h2>'+icon('manage_search')+'การค้นหารายการ</h2><p>ค้นหาเคลมที่จ่ายแล้วตามสิทธิ์ของบัญชีปัจจุบัน</p></div></div><div class="fb-search-grid"><div class="fb-type-field"><span>ประเภทการเคลม</span><div class="fb-segments" role="group" aria-label="ประเภทการเคลม"><button type="button" data-fb="type" data-value="customer" aria-pressed="'+(filters.type==='customer')+'" class="'+(filters.type==='customer'?'active':'')+'">เคลมลูกค้า</button><button type="button" data-fb="type" data-value="hospital" aria-pressed="'+(filters.type==='hospital')+'" class="'+(filters.type==='hospital'?'active':'')+'">เคลมโรงพยาบาล</button></div></div>'+ 
      '<label>ผลิตภัณฑ์<select id="fbProduct">'+option('all','ทั้งหมด',filters.product)+option('PH','PH',filters.product)+option('PA','PA',filters.product)+'</select></label>'+ 
      '<label>สาขาเมื่อเคลม<select id="fbBranch">'+option('all','ทุกสาขา',filters.branch)+branches.map(function(branch){return option(branch,branch,filters.branch);}).join('')+'</select></label>'+ 
      '<label>ผู้ทำรายการ<select id="fbOfficer">'+option('all','ทั้งหมด',filters.officer)+officers.map(function(p){return option(p.id,p.employeeCode+' – '+p.name,filters.officer);}).join('')+'</select></label>'+ 
      '<label>สถานะ<select id="fbStatus">'+option('pending','รอตั้งเบิก',filters.status)+option('done','ตั้งเบิกแล้ว',filters.status)+option('all','ทั้งหมด',filters.status)+'</select></label>'+ 
      '<form id="fbSearchForm" class="fb-query"><label>ค้นหาจาก<select id="fbSearchBy">'+option('claim','เลขที่ CL',filters.searchBy)+option('case','เลขที่ Case',filters.searchBy)+option('hospital','ชื่อสถานพยาบาล',filters.searchBy)+option('insured','ชื่อผู้เอาประกัน',filters.searchBy)+'</select></label><label>คำค้นหา<input id="fbQuery" type="search" value="'+esc(filters.query)+'" placeholder="เช่น CL26010001"></label><button type="submit" class="fm-btn fm-primary">'+icon('search')+'ค้นหา</button></form></div></section>';
    var selection='<section class="fb-selection" aria-label="รายการที่เลือกสำหรับตั้งเบิก"><div class="fb-selection-title">'+icon('fact_check')+'รายการที่เลือกสำหรับตั้งเบิก</div><div class="fb-selection-values"><div><small>จำนวนรายการที่เลือก</small><strong>'+chosen.length+' <span>รายการ</span></strong></div><div><small>จำนวนเงินตามรายการที่เลือก</small><strong>'+money(chosen.reduce(function(sum,row){return sum+validation.snapshot(row,ledger[row.id]).outstanding;},0))+' <span>บาท</span></strong></div></div><button type="button" class="fm-btn fm-primary fb-confirm" data-fb="confirm"'+(chosen.length?'':' disabled')+'>'+icon('task_alt')+'ยืนยันตั้งเบิก</button></section>';
    var allPending=rows.filter(function(row){return currentStatus(row)==='รอตั้งเบิก';});
    var head='<tr><th><input id="fbSelectAll" type="checkbox" aria-label="เลือกรายการรอตั้งเบิกทั้งหมดที่แสดง"'+(allPending.length&&allPending.every(function(row){return selected.has(row.id);})?' checked':'')+(allPending.length?'':' disabled')+'></th>'+(filters.type==='customer'?'<th>วันที่แจ้งเคลม</th><th>วันที่อนุมัติเคลม</th>':'<th>วันที่อนุมัติเคลม</th>')+'<th>เลขที่ Case</th>'+(filters.type==='hospital'?'<th>ชื่อสถานพยาบาล</th>':'')+'<th>ผู้อนุมัติ</th><th class="fm-num">จำนวนเงินตั้งเบิก</th><th>ชื่อบริษัทประกัน</th><th>สถานะ</th><th>ดำเนินการ</th></tr>';
    var cols=9;
    var body=rows.map(function(row){var pendingRow=currentStatus(row)==='รอตั้งเบิก',status=currentStatus(row);return '<tr><td><input type="checkbox" class="fb-row-check" value="'+esc(row.id)+'" aria-label="เลือกตั้งเบิก '+esc(row.cc||row.id)+'"'+(selected.has(row.id)?' checked':'')+(pendingRow?'':' disabled')+'></td>'+(filters.type==='customer'?'<td>'+esc(row.claimDate||'—')+'</td><td>'+esc(row.approvalDate||'—')+'</td>':'<td>'+esc(row.approvalDate||'—')+'</td>')+'<td><strong>'+esc(row.cc||'—')+'</strong><small>'+esc(row.id)+'</small></td>'+(filters.type==='hospital'?'<td>'+esc(row.hospitalName||row.hospital||'—')+'</td>':'')+'<td>'+esc([row.approverCode,row.approvedBy].filter(Boolean).join(' – ')||'—')+'</td><td class="fm-num"><strong>'+money(amountToBill(row))+'</strong></td><td>'+esc(row.insurerName||'—')+'</td><td><span class="fb-status '+(pendingRow?'pending':'done')+'">'+status+'</span></td><td><button type="button" class="fb-detail-button" data-fb="detail" data-id="'+esc(row.id)+'" title="ดูรายละเอียด" aria-label="ดูรายละเอียด '+esc(row.cc||row.id)+'">'+icon('visibility')+'</button></td></tr>';}).join('');
    var table='<section class="fm-card fb-list"><div class="fm-section-head"><div><h2>รายการตั้งเบิกกองทุน</h2><p>เรียงตามวันที่อนุมัติเคลมจากเก่าสุดไปล่าสุด · '+rows.length+' รายการ</p></div></div><div class="fm-tablewrap" tabindex="0"><table class="fb-table"><thead>'+head+'</thead><tbody>'+(body||'<tr><td colspan="'+cols+'" class="fm-empty">ไม่พบรายการตามเงื่อนไขที่ค้นหา</td></tr>')+'</tbody></table></div></section>';
    return '<div class="fb-page"><div class="fb-summary">'+summaryCard('จำนวนรายการรอตั้งเบิก',pending.length,'รายการ','pending_actions','count')+summaryCard('จำนวนเงินรอตั้งเบิก',money(pending.reduce(function(sum,row){return sum+validation.snapshot(row,ledger[row.id]).outstanding;},0)),'บาท','payments','amount')+'</div>'+search+selection+table+'</div>';
  }
  function refresh(){if(context)context.render();}
  function close(){if(modalOpen){document.getElementById('fmModalRoot').innerHTML='';modalOpen=false;}validationResult=null;submissionIds=null;}
  function open(html,wide){modalOpen=true;document.getElementById('fmModalRoot').innerHTML='<div class="fm-overlay"><div class="fm-dialog fb-dialog'+(wide?' fb-validation-dialog':'')+'" role="dialog" aria-modal="true" aria-labelledby="fmModalTitle">'+html+'</div></div>';document.querySelector('.fb-dialog button')?.focus();}
  function detail(id){var row=eligible().find(function(item){return item.id===id;});if(!row)return;var entry=ledger[id]||{};function field(label,value){return '<div><span>'+esc(label)+'</span><strong>'+esc(value||'—')+'</strong></div>';}
    open('<div class="fb-modal-head"><span class="fb-modal-icon">'+icon('description')+'</span><div><h2 id="fmModalTitle">รายละเอียดตั้งเบิกกองทุน</h2><p>'+esc(row.id)+' / '+esc(row.cc||'—')+'</p></div><button type="button" data-fb="close" aria-label="ปิดหน้าต่าง">'+icon('close')+'</button></div><div class="fb-modal-body"><div class="fb-detail-grid">'+field('ชื่อผู้เอาประกัน',row.insuredName)+field('ผลิตภัณฑ์',row.productCode)+field('สถานพยาบาล',row.hospitalName||row.hospital)+field('สาขาเมื่อเคลม',row.branch)+field('วันที่แจ้งเคลม',row.claimDate)+field('วันที่อนุมัติเคลม',row.approvalDate)+field('ผู้ทำรายการ',person(row.owner)?person(row.owner).employeeCode+' – '+person(row.owner).name:'')+field('ผู้อนุมัติ',[row.approverCode,row.approvedBy].filter(Boolean).join(' – '))+field('ชื่อบริษัทประกัน',row.insurerName)+field('สถานะ',currentStatus(row))+field('จำนวนเงินตั้งเบิก',money(amountToBill(row))+' บาท')+(entry.sentAt?field('วันที่ตั้งเบิก',entry.sentAt):'')+(entry.sentBy?field('ผู้ตั้งเบิก',entry.sentBy):'')+'</div></div><div class="fb-modal-footer"><button type="button" class="fm-btn fm-outline" data-fb="close">ปิด</button></div>');
  }
  function showValidation(){
    if(!validationResult)return;
    var result=validationResult,items=validationFilter==='failed'?result.items.filter(function(item){return !item.passed;}):result.items;
    var rows=items.map(function(item){return '<tr><td><strong>'+esc(item.caseNo)+'</strong></td><td>'+esc(item.insuredName||'—')+'</td><td>'+esc(item.type)+'</td><td class="fm-num">'+money(item.amountSatang)+'</td><td class="fb-failure-reasons">'+(item.reasons.length?item.reasons.map(esc).join('<br>'):'—')+'</td><td><span class="fb-check-status '+(item.passed?'pass':'fail')+'">'+(item.passed?'ผ่าน':'ไม่ผ่าน')+'</span></td></tr>';}).join('')||'<tr><td colspan="6" class="fm-empty">ไม่พบรายการตามตัวกรอง</td></tr>';
    open('<div class="fb-modal-head"><span class="fb-modal-icon">'+icon('fact_check')+'</span><div><h2 id="fmModalTitle">ผลการตรวจสอบทุกรายการ</h2><p>ตรวจสอบข้อมูลล่าสุดก่อนยืนยันตั้งเบิก</p></div><button type="button" data-fb="close" aria-label="ปิดหน้าต่าง">'+icon('close')+'</button></div><div class="fb-modal-body"><div class="fb-validation-summary"><div><span>ทั้งหมด</span><strong>'+result.total+'</strong><small>Case</small></div><div><span>ไม่ผ่าน</span><strong>'+result.failed+'</strong><small>Case</small></div></div><div class="fb-validation-toolbar"><strong>ผลการตรวจสอบ</strong><div role="group" aria-label="กรองผลการตรวจสอบ"><button type="button" data-fb="validation-filter" data-value="all" aria-pressed="'+(validationFilter==='all')+'">ทั้งหมด</button><button type="button" data-fb="validation-filter" data-value="failed" aria-pressed="'+(validationFilter==='failed')+'">ไม่ผ่าน</button></div></div><div class="fm-tablewrap fb-validation-table-wrap" tabindex="0"><table><thead><tr><th>เลขที่ Case</th><th>ชื่อผู้เอาประกัน</th><th>ประเภทเคลม</th><th class="fm-num">ยอดรอตั้งเบิก (บาท)</th><th>สาเหตุที่ไม่ผ่าน</th><th>ผลการตรวจสอบ</th></tr></thead><tbody>'+rows+'</tbody></table></div></div><div class="fb-modal-footer"><button type="button" class="fm-btn fm-outline" data-fb="close">ปิด</button><button type="button" class="fm-btn fm-outline" data-fb="validation-export"'+(result.failed?'':' disabled')+'>Export Excel</button><button type="button" class="fm-btn fm-primary" data-fb="validation-continue"'+(result.total===result.failed?' disabled':'')+'>'+icon('task_alt')+(result.failed&&result.failed<result.total?'ส่งเฉพาะรายการที่ผ่าน ('+(result.total-result.failed)+')':'ยืนยันตั้งเบิก')+'</button></div>',true);
  }
  function confirm(){var rows=selectedRows();if(!rows.length)return;submissionIds=null;validationResult=validation.validateGroup(rows,ledger);validationFilter=validationResult.failed?'failed':'all';showValidation();}
  function continueAfterValidation(){
    if(!validationResult||validationResult.total===validationResult.failed)return;
    var rows=selectedRows(),ids=new Set(validationResult.items.map(function(item){return item.id;}));
    if(rows.length!==ids.size||rows.some(function(row){return !ids.has(row.id);})){close();refresh();return;}
    var latest=validation.validateGroup(rows,ledger);
    if(JSON.stringify(latest.items)!==JSON.stringify(validationResult.items)){validationResult=latest;validationFilter=latest.failed?'failed':'all';showValidation();return;}
    submissionIds=new Set(latest.items.filter(function(item){return item.passed;}).map(function(item){return item.id;}));
    originalConfirm(rows.filter(function(row){return submissionIds.has(row.id);}));
  }
  function originalConfirm(rows){
    var total=rows.reduce(function(sum,row){return sum+validation.snapshot(row,ledger[row.id]).outstanding;},0);
    open('<div class="fb-modal-head"><span class="fb-modal-icon">'+icon('fact_check')+'</span><div><h2 id="fmModalTitle">ยืนยันตั้งเบิกกองทุน</h2><p>ตรวจสอบรายการที่เลือกก่อนยืนยัน</p></div><button type="button" data-fb="close" aria-label="ปิดหน้าต่าง">'+icon('close')+'</button></div><div class="fb-modal-body"><div class="fb-confirm-summary"><div><small>จำนวนรายการ</small><strong>'+rows.length+' รายการ</strong></div><div><small>จำนวนเงินตั้งเบิก</small><strong>'+money(total)+' บาท</strong></div></div><div class="fm-tablewrap" tabindex="0"><table><thead><tr><th>เลขที่ CL</th><th>เลขที่ Case</th><th>ผลิตภัณฑ์</th><th class="fm-num">จำนวนเงินตั้งเบิก</th></tr></thead><tbody>'+rows.map(function(row){return '<tr><td>'+esc(row.id)+'</td><td>'+esc(row.cc||'—')+'</td><td>'+esc(row.productCode||'—')+'</td><td class="fm-num">'+money(validation.snapshot(row,ledger[row.id]).outstanding)+'</td></tr>';}).join('')+'</tbody></table></div></div><div class="fb-modal-footer"><button type="button" class="fm-btn fm-outline" data-fb="close">กลับ</button><button type="button" class="fm-btn fm-primary" data-fb="submit">'+icon('task_alt')+'ยืนยันตั้งเบิก</button></div>');
  }
  function exportFailures(){
    if(!validationResult||!validationResult.failed)return;
    var blob=validation.xlsxBlob(validationResult.items),url=URL.createObjectURL(blob),link=document.createElement('a');
    link.href=url;link.download='fund_billing_failed_'+new Date().toISOString().slice(0,10)+'.xlsx';document.body.appendChild(link);link.click();link.remove();setTimeout(function(){URL.revokeObjectURL(url);},30000);
  }
  function submit(){
    var selectedNow=selectedRows(),ids=new Set((validationResult?.items||[]).map(function(item){return item.id;}));
    if(!submissionIds||!submissionIds.size||selectedNow.length!==ids.size||selectedNow.some(function(row){return !ids.has(row.id);})){close();refresh();return;}
    var latestGroup=validation.validateGroup(selectedNow,ledger);
    if(JSON.stringify(latestGroup.items)!==JSON.stringify(validationResult.items)){submissionIds=null;validationResult=latestGroup;validationFilter=latestGroup.failed?'failed':'all';showValidation();return;}
    var rows=selectedNow.filter(function(row){return submissionIds.has(row.id);});
    if(!rows.length)return;
    var before=JSON.stringify(ledger),amounts=rows.map(function(row){return validation.snapshot(row,ledger[row.id]).outstanding;}),total=amounts.reduce(function(sum,n){return sum+n;},0);
    var now=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date()).replace(' ','T')+'+07:00';
    var actor=context.person(),name=actor.employeeCode+' – '+actor.name;
    rows.forEach(function(row,i){var state=validation.snapshot(row,ledger[row.id]),old=ledger[row.id]||{};ledger[row.id]={...old,status:'ตั้งเบิกแล้ว',billedSatang:state.billed+amounts[i],claimOutstandingSatang:Math.max(0,state.transfer-state.billed-amounts[i]-state.inFlight),sentAt:now,sentBy:name};});
    try{localStorage.setItem(storageKey,JSON.stringify(ledger));}catch(_){ledger=JSON.parse(before);context.notify('บันทึกข้อมูลตั้งเบิกใน Browser ไม่สำเร็จ');return;}
    selected.clear();close();refresh();context.notify('ตั้งเบิกกองทุนสำเร็จ '+rows.length+' รายการ · '+money(total)+' บาท');
  }
  function bind(){if(bound)return;bound=true;document.addEventListener('click',function(event){var button=event.target.closest('[data-fb]');if(!button)return;var action=button.dataset.fb;if(action==='type'){filters.type=button.dataset.value==='hospital'?'hospital':'customer';filters.product='all';filters.branch='all';filters.officer='all';selected.clear();refresh();}else if(action==='detail')detail(button.dataset.id);else if(action==='confirm')confirm();else if(action==='submit')submit();else if(action==='validation-continue')continueAfterValidation();else if(action==='validation-export')exportFailures();else if(action==='validation-filter'){validationFilter=button.dataset.value==='failed'?'failed':'all';showValidation();}else if(action==='close')close();});document.addEventListener('change',function(event){var target=event.target,map={fbProduct:'product',fbBranch:'branch',fbOfficer:'officer',fbStatus:'status',fbSearchBy:'searchBy'};if(map[target.id]){filters[map[target.id]]=target.value;if(target.id==='fbBranch')filters.officer='all';selected.clear();refresh();}else if(target.id==='fbSelectAll'){visibleRows().filter(function(row){return currentStatus(row)==='รอตั้งเบิก';}).forEach(function(row){if(target.checked)selected.add(row.id);else selected.delete(row.id);});refresh();}else if(target.classList.contains('fb-row-check')){if(target.checked)selected.add(target.value);else selected.delete(target.value);refresh();}});document.addEventListener('submit',function(event){if(event.target.id!=='fbSearchForm')return;event.preventDefault();filters.query=document.getElementById('fbQuery').value.trim();selected.clear();refresh();});document.addEventListener('keydown',function(event){if(event.key==='Escape')close();});}
  root.FMFundBilling={render:render,bind:bind,reset:reset,close:close,state:function(){return ledger;}};
})(window);
