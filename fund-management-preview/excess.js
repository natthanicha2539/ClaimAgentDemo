/* Excess recording and monitoring in the existing Fund Management shell. Demo state only. */
(function (root) {
  'use strict';
  var reasons = [
    'จ่ายสินไหมบางส่วนในรายการที่ไม่คุ้มครอง',
    'จ่ายสินไหมจากเอกสารที่ถูกแก้ไขหรือปลอมแปลง',
    'จ่ายเคลมซ้ำ,โอนเงินเคลมซ้ำ',
    'แจ้งโอนเงินผิดบัญชี,โอนผิดบัญชี',
    'ไม่เข้าเงื่อนไขความคุ้มครอง,ข้อยกเว้นของกรมธรรม์',
    'ไม่ส่งเอกสารตามกำหนด',
    'เอกสารไม่ครบถ้วนหรือไม่สมบูรณ์',
    'เอกสารสูญหาย',
    'เอกสารหมดอายุ/เบิกซ้ำเกิน 1 ปี',
    'จ่ายเพื่อสนับสนุนการตลาด',
    'จ่ายสินไหมกรณีพิเศษ (Ex Gratia) ตามความเห็นชอบของบริษัทประกัน',
    'จ่ายสินไหมเกินสิทธิความคุ้มครอง/วงเงินคุ้มครอง',
    'จ่ายโดยรับทราบข้อจำกัดความคุ้มครองล่วงหน้า'
  ];
  var notificationTypes = ['แจ้งโดยสาขา','บริษัทผู้รับประกันภัย','ฝ่ายตรวจสอบสินไหม'];
  var reasonDetails = {
    'ไม่เข้าเงื่อนไขความคุ้มครอง,ข้อยกเว้นของกรมธรรม์': ['ยังไม่พ้นระยะเวลารอคอย','ข้อยกเว้นของกรมธรรม์','โรคสลักหลังติดเงื่อนไข','ไม่มีความคุ้มครอง','เต็มสิทธิ์ความคุ้มครอง'],
    'จ่ายเพื่อสนับสนุนการตลาด': ['ยังไม่พ้นระยะเวลารอคอย','ข้อยกเว้นของกรมธรรม์','โรคสลักหลังติดเงื่อนไข','ไม่มีความคุ้มครอง','เต็มสิทธิ์ความคุ้มครอง','เกินระยะเวลาดำเนินการ','โรคที่เป็นมาก่อนการทำประกัน','เอกสารสูญหาย','แจ้งโอนเงินผิดบัญชี','แก้ไข,ปลอมแปลงเอกสาร','เอกสารหมดอายุ/เบิกล่าช้าเกิน 1 ปี','เกินบางส่วน,รายการไม่คุ้มครอง']
  };
  var paymentTypes = ['ชำระโดยหักเงิน','ชำระโดยหักแต้ม','หักโบนัส PA สาขา','ผลประกอบการสาขา','อื่นๆ'];
  var debtTypes = ['EL','EX'];
  var consentFilename = 'แบบฟอร์มใบยินยอมชำระเงินหรือแต้ม.pdf';
  var key = 'claimagent-fund-excess-v1';
  var model = root.ClaimAgentFundTrackingData;
  var context, selectedClaim = '', selectedCase = '', selectedRecordId = '', editingRecordId = '', searchQuery = '', searchError = '', formError = '', entrySearchView = false, activePage = '';
  var statusChoices = ['บันทึกแล้ว','รออนุมัติ','อนุมัติแล้ว','ยกเลิกแล้ว'];
  var statusLabels = {'บันทึกแล้ว':'บันทึกสำเร็จ','รออนุมัติ':'รอตรวจสอบ','อนุมัติแล้ว':'สำเร็จ','ยกเลิกแล้ว':'ยกเลิก'};
  function statusLabel(status){return statusLabels[status]||status;}
  var filters = defaultMonitorFilters();
  var draftFilters = Object.assign({}, filters, {statuses: filters.statuses.slice()});
  var dashboardRange = 'week';
  var dashboardDateDraft = {fromDate:filters.fromDate,toDate:filters.toDate};
  var dashboardDateApplied = {fromDate:filters.fromDate,toDate:filters.toDate};
  var approvalPageSize = 10, recordPageSize = 10, previewUrl = '', attachmentPreviewUrl = '', currentDialog = '', actionTooltipBound = false;
  var sortCollator = new Intl.Collator('th', {numeric:true, sensitivity:'base'});
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function detailChoices(reason,selected){return '<option value="">โปรดระบุ</option>'+(reasonDetails[reason]||[]).map(function(value){return '<option value="'+esc(value)+'"'+(value===selected?' selected':'')+'>'+esc(value)+'</option>';}).join('');}
  function reasonLabel(reason,detail){return String(reason||'')+(detail?' · '+detail:'');}
  function responsibleRows(record){
    if(record&&record.simpleOwnerPayment)return record.owner?[{employeeId:record.owner,paymentType:record.paymentType||'',paymentOther:record.paymentOther||''}]:[];
    if(Array.isArray(record&&record.debtItems)&&record.debtItems.length)return record.debtItems;
    return record&&record.owner?[{employeeId:record.owner,paymentType:record.paymentType||'',paymentOther:record.paymentOther||''}]:[];
  }
  function syncReasonDetail(reasonSelect,detailSelect,wrapper){
    if(!reasonSelect||!detailSelect||!wrapper)return;
    var selected=detailSelect.value,choices=reasonDetails[reasonSelect.value]||[];
    wrapper.hidden=!choices.length;
    detailSelect.disabled=!choices.length;
    detailSelect.required=!!choices.length;
    detailSelect.innerHTML=detailChoices(reasonSelect.value,choices.includes(selected)?selected:'');
  }
  function money(n) { return (Number(n || 0) / 100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}); }
  function icon(v) { return '<span class="material-icons-round" aria-hidden="true">'+v+'</span>'; }
  function bkk() { return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date()).replace(' ','T')+'+07:00'; }
  function displayDate(v) { return displayDateWithSeconds(v); }
  function displayDateWithSeconds(v) { if (!v) return ''; if(/^\d{4}-\d{2}-\d{2}$/.test(v))return v.slice(8,10)+'/'+v.slice(5,7)+'/'+(Number(v.slice(0,4))+543); var d=new Date(v); return Number.isNaN(d.valueOf())?String(v):new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(d); }
  function displayMonthYear(v){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(v||'')))return '';return new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',month:'long',year:'numeric'}).format(new Date(v+'-01T12:00:00Z'));}
  function firstInstallmentFromForm(form){
    var month=form.elements.firstInstallmentMonth&&form.elements.firstInstallmentMonth.value||'';
    var yearBE=Number(form.elements.firstInstallmentYearBE&&form.elements.firstInstallmentYearBE.value);
    return /^(0[1-9]|1[0-2])$/.test(month)&&Number.isInteger(yearBE)&&yearBE>=2500&&yearBE<=2700?String(yearBE-543)+'-'+month:'';
  }
  function defaultMonitorFilters(){
    var today=bkk().slice(0,10),from=new Date(today+'T00:00:00Z');
    from.setUTCDate(from.getUTCDate()-6);
    return {query:'',owner:'all',branch:'all',statuses:[],type:'all',fromDate:from.toISOString().slice(0,10),toDate:today,sort:'date',dir:'desc',page:1};
  }
  function rangeText(){
    function display(value){var parts=value.split('-');return parts[2]+'/'+parts[1]+'/'+(Number(parts[0])+543);}
    return display(filters.fromDate)+' ถึง '+display(filters.toDate);
  }
  function inRange(r){
    var recordDate=recordDateKey(r);
    return recordDate>=filters.fromDate&&recordDate<=filters.toDate;
  }
  function recordDateKey(r){
    var parsed=new Date(r.date),recordDate=Number.isNaN(parsed.valueOf())?String(r.date||'').slice(0,10):new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(parsed);
    return recordDate;
  }
  function inDashboardRange(r){
    if(dashboardRange==='all')return true;
    if(dashboardRange==='custom'){
      var selectedDate=recordDateKey(r);
      return selectedDate>=dashboardDateApplied.fromDate&&selectedDate<=dashboardDateApplied.toDate;
    }
    var today=bkk().slice(0,10),start=new Date(today+'T00:00:00Z');
    start.setUTCDate(start.getUTCDate()-(dashboardRange==='week'?6:dashboardRange==='month'?29:0));
    var date=recordDateKey(r);
    return date>=start.toISOString().slice(0,10)&&date<=today;
  }
  function person(id) { return model.people.find(function (p) { return p.id === id; }); }
  function availableOwners(){
    var current=context.person();
    return model.people.filter(function(p){return context.central()||(p.branch===current.branch&&(context.role()!=='clag_user'||p.id===current.id));});
  }
  function claimCreator(claimRecord){
    var raw=String(claimRecord&&claimRecord.createdBy||'').trim();
    return model.people.find(function(p){return p.id===claimRecord.createdById||p.id===claimRecord.creatorId||raw===p.id||raw===p.employeeCode||raw===p.name||raw.indexOf(p.employeeCode+' – ')===0||raw.indexOf(p.employeeCode+' - ')===0;});
  }
  function defaultRecordOwner(claimRecord,owners){
    var candidates=[claimCreator(claimRecord),person(claimRecord&&claimRecord.owner),context.person()];
    return candidates.find(function(p){return p&&owners.some(function(allowed){return allowed.id===p.id;});})||owners[0];
  }
  function caseRows() {
    var seen=new Set();
    return context.authorized().flatMap(function (row) {
      return [row].concat((row.cases||[]).map(function (item) { return Object.assign({},row,item,{cases:[]}); }));
    }).filter(function (row) {
      var key=row.id+'|'+row.cc;
      if(seen.has(key))return false;
      seen.add(key);
      return true;
    });
  }
  function claim(id,cc) {
    var matching=caseRows().find(function (row) { return (row.id===id||row.cc===id)&&(!cc||row.cc===cc); });
    if(matching)return matching;
    return (records.find(function (row) { return (row.claimId===id||row.cc===id)&&(!cc||row.cc===cc)&&row.claimSnapshot; })||{}).claimSnapshot;
  }
  function searchCases(query) {
    var value=String(query||'').trim().toLowerCase();
    return caseRows().filter(function (row) { return row.id.toLowerCase()===value || String(row.cc||'').toLowerCase()===value; });
  }
  function selectedClaimCase() { return selectedClaim&&selectedCase&&claim(selectedClaim,selectedCase); }
  function demoDate(daysAgo, time){
    var today=bkk().slice(0,10),day=new Date(today+'T00:00:00Z');
    day.setUTCDate(day.getUTCDate()-daysAgo);
    return day.toISOString().slice(0,10)+'T'+time+'+07:00';
  }
  function seed(){
    var statuses=['บันทึกแล้ว','รออนุมัติ','อนุมัติแล้ว','ยกเลิกแล้ว'];
    var monthlySequence={};
    return model.createDashboardClaims().filter(function(r){return r.payment==='paid';}).slice(0,10).map(function(r,i){
      var status=statuses[i%statuses.length],owner=person(r.owner),actor=owner?owner.employeeCode+' – '+owner.name:'';
      var requested=status==='รออนุมัติ'||status==='อนุมัติแล้ว',approved=status==='อนุมัติแล้ว',canceled=status==='ยกเลิกแล้ว';
      var day=Math.floor(i/2),date=demoDate(day,'09:00:00');
      var prefix='EX'+String(Number(date.slice(0,4))+543).slice(-2)+date.slice(5,7);
      var id=prefix+String(monthlySequence[prefix]=(monthlySequence[prefix]||0)+1).padStart(6,'0');
      return {id:id,demoSeedKey:'EX-CURRENT-DEMO-'+String(i+1).padStart(3,'0'),claimId:r.id,cc:r.cc||'CC'+r.id.slice(2),
        date:date,branch:r.branch,owner:r.owner,createdBy:actor,
        reason:reasons[i%reasons.length],note:'ข้อมูลตัวอย่างสำหรับสถานะ '+statusLabel(status),
        amountSatang:Math.min(r.amountSatang,(i+1)*87500),status:status,debtType:approved?(Math.floor(i/4)%2?'EX':'EL'):'',
        files:requested?[sampleFile(r.id,1)]:[],
        requestedAt:requested?demoDate(day,'09:30:00'):'',requestedBy:requested?actor:'',
        approvedAt:approved?demoDate(day,'10:00:00'):'',approvedBy:approved?'EMP002 – วิทยา สุขเกษม':'',
        insuredLimitDeductionSatang:approved?0:undefined,
        cancelReason:canceled?'บันทึกผิดรายการ':'',canceledAt:canceled?demoDate(day,'09:45:00'):'',
        canceledBy:canceled?actor:''};
    });
  }
  function sampleFile(id,n) { var bytes=asciiPdf('Sample attachment '+id+' / '+n); return {name:'Supporting_'+id+'_'+n+'.pdf',type:'application/pdf',size:bytes.length,data:'data:application/pdf;base64,'+btoa(String.fromCharCode.apply(null,bytes))}; }
  function asciiPdf(label) { var content='BT /F1 14 Tf 55 780 Td ('+label.replace(/[()\\]/g,'')+') Tj ET'; return basicPdf('/Type /Font /Subtype /Type1 /BaseFont /Helvetica',content); }
  function basicPdf(font,content) { var objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< '+font+' >>','<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream']; var out='%PDF-1.4\n',offsets=[0]; objects.forEach(function(o){offsets.push(out.length);out+=offsets.length-1+' 0 obj\n'+o+'\nendobj\n';});var x=out.length;out+='xref\n0 6\n0000000000 65535 f \n';offsets.slice(1).forEach(function(o){out+=String(o).padStart(10,'0')+' 00000 n \n';});out+='trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF';return new TextEncoder().encode(out); }
  function read(){
    try{
      var value=JSON.parse(localStorage.getItem(key));
      var stored=Array.isArray(value)?value:[];
      var normalized=stored.map(function(r){var legacy=r.status==='รอบันทึก'||r.status==='รอส่งอนุมัติ'||((r.status==='รออนุมัติ'||r.status==='อนุมัติแล้ว')&&!r.requestedAt&&!r.approvedAt);var item=legacy?Object.assign({},r,{status:'บันทึกแล้ว'}):r;return item.status==='อนุมัติแล้ว'&&item.insuredLimitDeductionSatang!==0?Object.assign({},item,{insuredLimitDeductionSatang:0}):item;});
      var changed=!Array.isArray(value)||normalized.some(function(r,i){return r!==stored[i];});
      seed().sort(function(left,right){return left.date.localeCompare(right.date);}).forEach(function(example){
        var existing=normalized.find(function(r){return r.demoSeedKey===example.demoSeedKey||r.id===example.demoSeedKey;});
        if(existing){
          if(existing.id===example.demoSeedKey){
            existing.id=root.ClaimAgentExcessReference.next(normalized,existing.date);
            existing.demoSeedKey=example.demoSeedKey;
            changed=true;
          }
          if(existing.demoSeedKey&&existing.status==='อนุมัติแล้ว'&&!existing.debtType){existing.debtType=example.debtType;changed=true;}
          return;
        }
        example.id=root.ClaimAgentExcessReference.next(normalized,example.date);
        normalized.push(example);changed=true;
      });
      if(changed)try{localStorage.setItem(key,JSON.stringify(normalized));}catch(_){}
      return normalized;
    }catch(_){}
    return seed();
  }
  var records=read();
  root.addEventListener?.('storage',function(event){
    if(event.key!==key)return;
    records=read();
    if(context&&activePage.indexOf('excess_')===0)context.render();
  });
  function transactionEvents(record){
    var originalAmount=record.approvalOriginalAmountSatang!=null?record.approvalOriginalAmountSatang:record.amountSatang;
    var originalReason=record.approvalOriginalReason||record.reason;
    var originalReasonDetail=record.approvalOriginalReasonDetail!==undefined?record.approvalOriginalReasonDetail:record.reasonDetail;
    var events=[{id:record.id+':record',reference:record.id,claimId:record.claimId,cc:record.cc,
      event:'บันทึกส่วนเกิน',at:record.recordedAt||record.date,amountSatang:originalAmount,reason:originalReason,reasonDetail:originalReasonDetail,
      actor:record.createdBy||'',owner:record.owner||'',note:record.note||'',tone:'record',status:statusLabel(record.status),statusTone:statusTone(record)}];
    if(record.approvedAt)events.push({id:record.id+':approve',reference:record.id,claimId:record.claimId,cc:record.cc,
      event:'อนุมัติส่วนเกิน',at:record.approvedAt,amountSatang:record.amountSatang,reason:record.reason,reasonDetail:record.reasonDetail,
      actor:record.approvedBy||'',owner:record.owner||'',note:record.approvalNote||'',insuredLimitDeductionSatang:0,tone:'approve',status:statusLabel(record.status),statusTone:statusTone(record)});
    return events;
  }
  function transactionsForClaim(claimId){
    var target=String(claimId||'').trim().toUpperCase();
    if(!target)return [];
    return records.filter(function(record){return String(record.claimId||'').toUpperCase()===target||String(record.cc||'').toUpperCase()===target;})
      .flatMap(transactionEvents).sort(function(left,right){return String(left.at||'').localeCompare(String(right.at||''));});
  }
  function transactionTable(events){
    var headings=['วันที่ทำรายการ','สถานะรายการ','ยอดเงินส่วนเกิน','สาเหตุ','ผู้ทำรายการ','พนักงานผู้รับผิดชอบ','หมายเหตุ'];
    var newestFirst=events.slice().sort(function(left,right){return (Date.parse(right.at)||0)-(Date.parse(left.at)||0);});
    return '<div class="ex-history-scroll" role="region" aria-label="ตารางประวัติการบันทึกส่วนเกิน" tabindex="0"><table class="ex-history-table"><thead><tr>'+headings.map(function(label,i){return '<th scope="col"'+(i===0?' aria-sort="descending"':'')+'>'+label+'</th>';}).join('')+'</tr></thead><tbody>'+newestFirst.map(function(item){
      var owner=person(item.owner),ownerLabel=owner?owner.employeeCode+' – '+owner.name:item.owner||'—';
      return '<tr class="ex-history-row-'+esc(item.tone)+'"><td class="ex-history-date"><time datetime="'+esc(item.at)+'">'+esc(displayDateWithSeconds(item.at))+'</time></td><td><span class="ex-history-status '+esc(item.statusTone||'recorded')+'">'+esc(item.status||'—')+'</span></td><td class="ex-history-amount">'+money(item.amountSatang)+' บาท</td><td>'+esc(reasonLabel(item.reason||'—',item.reasonDetail))+'</td><td>'+esc(item.actor||'—')+'</td><td>'+esc(ownerLabel)+'</td><td>'+esc(item.note||'—')+'</td></tr>';
    }).join('')+'</tbody></table></div>';
  }
  function transactionHistory(record){return transactionTable(transactionEvents(record));}
  function persist() { try { localStorage.setItem(key,JSON.stringify(records)); return true; } catch (_) { notice('พื้นที่เก็บข้อมูลในเบราว์เซอร์ไม่เพียงพอ'); return false; } }
  function inAccountScope(record){
    if(context.central())return true;
    var current=context.person();
    return context.role()==='clag_user' ? record.owner===current.id : record.branch===current.branch;
  }
  function normalizeMonitorFilter(target){
    var branches=context.central()?model.branches:[context.person().branch];
    if(!context.central())target.branch=context.person().branch;
    else if(target.branch!=='all'&&!branches.includes(target.branch))target.branch='all';
    var owners=model.people.filter(function(p){return (context.central()||p.branch===context.person().branch)&&(context.role()!=='clag_user'||p.id===context.person().id)&&(target.branch==='all'||p.branch===target.branch);});
    if(context.role()==='clag_user')target.owner=context.person().id;
    else if(target.owner!=='all'&&!owners.some(function(p){return p.id===target.owner;}))target.owner='all';
  }
  function scoped() {
    var ids=new Set(context.authorized().map(function(r){return r.id;}));
    return records.filter(function(record){return inAccountScope(record) && (ids.has(record.claimId)||!!record.claimSnapshot);});
  }
  function notice(s) { var n=document.getElementById('fmToast'); if(n){n.textContent=s;n.hidden=false;clearTimeout(notice.timer);notice.timer=setTimeout(function(){n.hidden=true;},4500);} }
  function card(title,body) { return '<section class="fm-card ex-card"><div class="fm-section-head"><h2>'+title+'</h2></div>'+body+'</section>'; }
  function field(label,value) { return '<div class="ex-data"><span>'+esc(label)+'</span><strong>'+esc(value == null ? '' : value)+'</strong></div>'; }
  function recordedAmount(r) { return records.filter(function(x){return x.claimId===r.id&&x.cc===r.cc&&x.status!=='ยกเลิกแล้ว';}).reduce(function(total,x){return total+x.amountSatang;},0); }
  function approverLabel(r) { return [r.approverCode,r.approvedBy].filter(Boolean).join(' – '); }
  function detailList(items,extraClass){
    return '<dl class="ex-detail-list '+(extraClass||'')+'">'+items.map(function(item){
      return '<div class="ex-detail-item'+(item[2]?' ex-detail-wide':'')+'"><dt>'+esc(item[0])+'</dt><dd>'+esc(item[1] == null || item[1] === '' ? '—' : item[1])+'</dd></div>';
    }).join('')+'</dl>';
  }
  function detailGroup(title,items,extraClass){return '<div class="ex-detail-group"><h4>'+esc(title)+'</h4>'+detailList(items,extraClass)+'</div>';}
  function claimDetails(r){
    var paid=r.payment==='paid'?r.amountSatang:0;
    return detailGroup('ข้อมูลเคลม',[
      ['ชื่อลูกค้า',r.insuredName],['ประเภทเคลม',r.type==='hospital'?'เคลมโรงพยาบาล':'เคลมลูกค้า'],
      ['ผลิตภัณฑ์',r.productCode],['เหตุการณ์เคลม',r.claimEvent],
      ['ประเภทความคุ้มครอง',r.coverageType],['ประเภทการรักษา',r.treatmentType],
      ['สถานพยาบาล',r.hospitalName||(r.type==='hospital'?r.hospital:'')],['เลขที่บัญชี',r.accountNumber]
    ])+detailGroup('ข้อมูลการเงิน',[
      ['ยอดเงินที่จ่าย',money(paid)+' บาท'],['ยอดเงินที่อนุมัติ',r.approvedSatang!=null?money(r.approvedSatang)+' บาท':''],
      ['ยอดเงินที่ได้รับจากบริษัทประกัน',r.insuranceReceivedSatang!=null?money(r.insuranceReceivedSatang)+' บาท':''],
      ['ยอดเงินที่บันทึกส่วนเกิน',money(recordedAmount(r))+' บาท']
    ],'ex-detail-money')+detailGroup('ผู้เกี่ยวข้อง',[
      ['ผู้สร้างรายการเคลม',r.createdBy],['สาขา/แผนก',r.branch+(r.department?' / '+r.department:'')],
      ['ผู้อนุมัติ',approverLabel(r)]
    ]);
  }
  function options(values,current) { return values.map(function(v){return '<option value="'+esc(v[0])+'"'+(v[0]===current?' selected':'')+'>'+esc(v[1])+'</option>';}).join(''); }
  function claimSummary(r) {
    var recorded=recordedAmount(r);
    function item(label,value,accent){return '<div class="ex-claim-item"><span>'+esc(label)+'</span><strong'+(accent?' class="ex-accent"':'')+'>'+esc(value==null?'':value)+'</strong></div>';}
    function row(items){return '<div class="ex-claim-row">'+items.join('')+'</div>';}
    return '<div class="ex-claim-grid">'+
      row([item('เลขที่ CL',r.id,true),item('เลขที่ CC',r.cc||'CC'+r.id.slice(2),true),item('ประเภทเคลม',r.type==='hospital'?'เคลมโรงพยาบาล':'เคลมลูกค้า')])+
      row([item('ผลิตภัณฑ์',r.productCode||'—'),item('เหตุการณ์เคลม',r.claimEvent||'—'),
        item('ประเภทความคุ้มครอง',r.coverageType||'—'),item('ประเภทการรักษา',r.treatmentType||'—')])+
      row([item('ยอดเงินที่จ่าย',money(r.payment==='paid'?r.amountSatang:0)+' บาท',true),
        item('ยอดเงินที่อนุมัติ',r.approvedSatang!=null?money(r.approvedSatang)+' บาท':''),
        item('ยอดเงินที่ได้รับจากบริษัทประกัน',r.insuranceReceivedSatang!=null?money(r.insuranceReceivedSatang)+' บาท':''),
        item('ยอดเงินที่บันทึกส่วนเกิน',money(recorded)+' บาท')])+
      row([item('ชื่อลูกค้า',r.insuredName||''),item('เลขที่บัญชี',r.accountNumber||''),
        item('สถานพยาบาล',r.hospitalName||(r.type==='hospital'?r.hospital:''))])+
      row([item('ผู้สร้างรายการเคลม',r.createdBy||''),item('สาขา/แผนก',r.branch+(r.department?' / '+r.department:'')),
        item('ผู้อนุมัติ',approverLabel(r))])+'</div>';
  }
  function claimSearchCard() {
    var allowed=context.authorized();
    if(editingRecordId){var editing=get(editingRecordId);return '<div class="ex-entry-back"><button type="button" class="fm-btn fm-outline" data-ex="backToMonitor">'+icon('arrow_back')+'กลับรายการบันทึกส่วนเกิน</button></div>'+card('แก้ไขรายการบันทึกส่วนเกิน','<p class="ex-search-description">เลขที่ CL / CC ของรายการเดิม</p><div class="ex-grid ex-search"><label>เลขที่ CL / CC<input value="'+esc(editing?editing.claimId+' / '+(editing.cc||''):searchQuery)+'" readonly aria-readonly="true"></label></div>');}
    return '<div class="ex-entry-back"><button type="button" class="fm-btn fm-outline" data-ex="backToMonitor">'+icon('arrow_back')+'กลับรายการบันทึกส่วนเกิน</button></div>'+card('ค้นหาเคลมเพื่อบันทึกส่วนเกิน','<p class="ex-search-description">ระบุเลขที่ CL หรือ CC ของเคลมที่ต้องการบันทึกส่วนเกิน</p><form id="exSearchForm" class="ex-grid ex-search"><label>เลขที่ CL / CC<input name="query" value="'+esc(searchQuery)+'" placeholder="เช่น CL26010001 หรือ CC26010001" required></label><button class="fm-btn fm-primary" type="submit">'+icon('search')+'ค้นหาเคลม</button></form><p class="ex-hint">ข้อมูลตัวอย่าง: '+esc(allowed.slice(0,3).map(function(x){return x.id;}).join(', '))+'</p><p class="ex-error" role="alert">'+esc(searchError)+'</p>');
  }
  function casePicker() {
    if(editingRecordId)return '';
    var cases=searchCases(searchQuery);
    if(cases.length<2)return '';
    return card('เลือกเลขที่ CC','<p class="ex-search-description">เลขที่ CL '+esc(selectedClaim)+' มี '+cases.length+' Case กรุณาเลือกเลขที่ CC ที่ต้องการบันทึกส่วนเกิน</p><div class="ex-case-list">'+cases.map(function (item) {
      return '<button type="button" class="ex-case-option'+(selectedCase===item.cc?' is-selected':'')+'" data-ex="selectCase" data-cc="'+esc(item.cc)+'" aria-pressed="'+(selectedCase===item.cc)+'"><strong>'+esc(item.cc)+'</strong><span>'+esc(item.type==='hospital'?'เคลมโรงพยาบาล':'เคลมลูกค้า')+' · ยอดเคลม '+money(item.amountSatang)+' บาท</span></button>';
    }).join('')+'</div>');
  }
  function consentFormFields(claimRecord,editing){
    var saved=editing||{};
    var fact=saved.factDetails||'';
    var count=saved.installmentCount||'',payment=saved.installmentAmountSatang?(saved.installmentAmountSatang/100).toFixed(2):'',first=saved.firstInstallment||bkk().slice(0,7);
    var firstMonth=first.slice(5,7),firstYearBE=Number(first.slice(0,4))+543;
    var monthNames=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
    var firstMonthOptions=monthNames.map(function(name,index){var number=String(index+1).padStart(2,'0');return '<option value="'+number+'"'+(number===firstMonth?' selected':'')+'>'+name+'</option>';}).join('');
    var paymentType=saved.paymentType||'',paymentOther=saved.paymentOther||'';
    return '<section class="ex-consent-section"><h3>ข้อมูลสำหรับแบบฟอร์มใบยินยอมชำระเงิน หรือ แต้ม</h3>'+
      '<div class="ex-entry-grid ex-consent-fields"><label class="ex-entry-full">รายละเอียดข้อเท็จจริง / เอกสารอ้างอิง<textarea name="factDetails" rows="3" placeholder="ระบุข้อเท็จจริงและเอกสารอ้างอิง (ถ้ามี)" '+(!claimRecord?'disabled':'')+'>'+esc(fact)+'</textarea></label></div>'+
      '<h4>วิธีชำระ / แผนการชำระ</h4><div class="ex-entry-grid ex-consent-fields"><label>ประเภทการชำระ<select name="paymentType" '+(!claimRecord?'disabled':'')+'><option value="">--- เลือก ---</option>'+options(paymentTypes.map(function(value){return [value,value];}),paymentType)+'</select></label><label class="ex-payment-other"'+(paymentType==='อื่นๆ'?'':' hidden')+'><span>โปรดระบุ<em>*</em></span><input name="paymentOther" value="'+esc(paymentOther)+'"'+(paymentType==='อื่นๆ'?' required':' disabled')+' placeholder="ระบุประเภทการชำระ"></label><label>จำนวนงวด<input name="installmentCount" type="number" min="1" step="1" inputmode="numeric" value="'+esc(count)+'" placeholder="ระบุเมื่อมีแผนชำระ" '+(!claimRecord?'disabled':'')+'></label><label>ยอดชำระต่องวด (บาท)<input name="installmentAmount" type="number" min="0.01" step="0.01" inputmode="decimal" value="'+esc(payment)+'" placeholder="0.00" '+(!claimRecord?'disabled':'')+'></label><label>เริ่มชำระงวดแรก (เดือน / ปี พ.ศ.)<span class="ex-month-year"><select name="firstInstallmentMonth" aria-label="เดือนที่เริ่มชำระงวดแรก" '+(!claimRecord?'disabled':'')+'>'+firstMonthOptions+'</select><input name="firstInstallmentYearBE" aria-label="ปี พ.ศ. ที่เริ่มชำระงวดแรก" type="number" min="2500" max="2700" step="1" inputmode="numeric" value="'+esc(firstYearBE)+'" '+(!claimRecord?'disabled':'')+'></span></label></div></section>';
  }
  function recordPage() {
    var r=selectedClaimCase();
    var editing=editingRecordId&&get(editingRecordId);
    var owners=availableOwners();
    var claimCard='<section class="fm-card ex-card ex-claim-card"><div class="ex-section-heading"><span class="ex-section-icon">'+icon('article')+'</span><div><h2>รายละเอียดเคลม</h2><p>ข้อมูลจากผลการค้นหา</p></div></div>'+(r?claimSummary(r):'<p class="ex-empty">ค้นหาเลขที่ CL / CC เพื่อแสดงรายละเอียดเคลม</p>')+'</section>';
    var reasonOptions=reasons.map(function(x){return '<option value="'+esc(x)+'"'+(editing&&editing.reason===x?' selected':'')+'>'+esc(x)+'</option>';}).join('');
    var detailRequired=!!(editing&&reasonDetails[editing.reason]);
    var reasonDetailField='<label id="exReasonDetailWrap" class="ex-entry-reason-detail"'+(detailRequired?'':' hidden')+'><span>รายละเอียดสาเหตุ <em>*</em></span><select name="reasonDetail"'+(detailRequired?' required':' disabled')+'>'+detailChoices(editing&&editing.reason,editing&&editing.reasonDetail)+'</select></label>';
    var owner=editing?person(editing.owner):r&&defaultRecordOwner(r,owners),ownerValue=owner?owner.employeeCode+' – '+owner.name:'';
    var ownerField='<label class="ex-entry-owner"><span>พนักงานผู้ทำรายการ/เจ้าของผลงาน <em>*</em></span><input name="recordOwner" list="exOwnerEmployees" autocomplete="off" required placeholder="ค้นหารหัสพนักงาน - ชื่อ สกุล" value="'+esc(ownerValue)+'" '+(!r?'disabled':context.role()==='clag_user'?'readonly':'')+'><datalist id="exOwnerEmployees">'+owners.map(function(p){return '<option value="'+esc(p.employeeCode+' – '+p.name)+'"></option>';}).join('')+'</datalist></label>';
    var amountField='<label class="ex-entry-amount"><span>ยอดเงินส่วนเกิน <em>*</em></span><input name="amount" type="number" min="0.01" step="0.01" inputmode="decimal" required placeholder="0.00" value="'+(editing?(editing.amountSatang/100).toFixed(2):'')+'" '+(!r?'disabled':'')+'></label>';
    var defaultNotificationType=editing&&editing.notificationType||(!context.central()?'แจ้งโดยสาขา':'');
    var notificationField='<label class="ex-entry-notification"><span>ประเภทการรับแจ้ง <em>*</em></span><select name="notificationType" required '+(!r?'disabled':'')+'><option value="">--- เลือก ---</option>'+options(notificationTypes.map(function(value){return [value,value];}),defaultNotificationType)+'</select></label>';
    var reasonField='<label class="ex-entry-reason"><span>สาเหตุการบันทึกส่วนเกิน <em>*</em></span><select name="reason" required '+(!r?'disabled':'')+'><option value="">กรุณาเลือกสาเหตุ</option>'+reasonOptions+'</select></label>';
    var noteField='<label class="ex-entry-full ex-entry-note">หมายเหตุ<textarea name="note" rows="3" placeholder="ระบุรายละเอียดเพิ่มเติม (ถ้ามี)" '+(!r?'disabled':'')+'>'+esc(editing?editing.note||'':'')+'</textarea></label>';
    var entryCard='<section class="fm-card ex-card ex-entry-card"><div class="ex-section-heading"><span class="ex-section-icon">'+icon('edit_note')+'</span><div><h2>รายละเอียดการบันทึกส่วนเกิน</h2><p>'+(editing?'แก้ไขข้อมูลรายการ '+esc(editing.id):'กรอกจำนวนเงิน สาเหตุ และผู้รับผิดชอบสำหรับรายการเคลมที่เลือก')+'</p></div></div>'+
      '<form id="exRecordForm"><div class="ex-entry-grid">'+notificationField+amountField+reasonField+reasonDetailField+ownerField+'</div>'+consentFormFields(r,editing)+'<div class="ex-entry-grid ex-entry-note-grid">'+noteField+'</div><p class="ex-error" role="alert">'+esc(formError)+'</p><div class="ex-entry-footer"><div class="ex-actions"><button type="button" class="fm-btn ex-print-btn" data-ex="print" '+(!r?'disabled':'')+'>'+icon('picture_as_pdf')+'พิมพ์แบบฟอร์ม</button><button type="button" class="fm-btn ex-clear-btn" data-ex="clear">'+icon('refresh')+(editing?'คืนค่าเดิม':'ล้างแบบฟอร์ม')+'</button><button type="submit" class="fm-btn ex-save-btn" '+(!r?'disabled':'')+'>'+icon('save')+(editing?'บันทึกการแก้ไข':'บันทึกส่วนเกิน')+'</button></div></div></form></section>';
    return claimCard+entryCard+card('ประวัติการบันทึกส่วนเกิน',r?history(r):'<p class="ex-empty">เลือกเคลมเพื่อดูประวัติการบันทึกส่วนเกิน</p>');
  }
  function history(r) { var list=scoped().filter(function(x){return x.claimId===r.id&&x.cc===r.cc;}); return list.length?transactionTable(list.map(function(x){return {event:'บันทึกส่วนเกิน',reference:x.id,at:x.date,amountSatang:x.amountSatang,reason:x.reason,reasonDetail:x.reasonDetail,actor:x.createdBy||'',owner:x.owner||'',note:x.note||'',tone:x.status==='ยกเลิกแล้ว'?'canceled':'record',status:statusLabel(x.status),statusTone:statusTone(x)};})):'<p class="ex-empty">ยังไม่มีประวัติการบันทึกส่วนเกินของเคลมนี้</p>'; }
  function sortValue(r,key) {
    var related=claim(r.claimId,r.cc),owner=person(r.owner);
    if(key==='claim')return r.claimId;
    if(key==='type')return related&&related.type==='hospital'?'เคลมโรงพยาบาล':'เคลมลูกค้า';
    if(key==='branch')return r.branch;
    if(key==='owner')return owner?owner.employeeCode+' – '+owner.name:'';
    if(key==='reason')return r.reason;
    if(key==='amount')return r.amountSatang;
    if(key==='debtType')return r.debtType||'';
    if(key==='status')return statusLabel(r.status);
    if(key==='files')return (r.files||[]).length;
    return r.date;
  }
  function filtered(source,approvalMode) {
    var q=filters.query.toLowerCase().trim();
    var list=source.filter(function(r){var p=person(r.owner);return (filters.branch==='all'||r.branch===filters.branch)&&(filters.owner==='all'||r.owner===filters.owner)&&(!filters.statuses.length||filters.statuses.includes(r.status))&&(!q||[r.claimId,r.cc,r.branch,p&&p.name,p&&p.employeeCode].some(function(v){return String(v||'').toLowerCase().includes(q); }));});
    var factor=filters.dir==='asc'?1:-1;
    list.sort(function(x,y){
      var left=sortValue(x,filters.sort),right=sortValue(y,filters.sort);
      var result=typeof left==='number'&&typeof right==='number'?left-right:sortCollator.compare(String(left||''),String(right||''));
      return result*factor || sortCollator.compare(x.id,y.id);
    });
    return list;
  }
  function sortHead(label,key,approvalMode,numeric){
    var className=numeric?' class="fm-num"':'';
    var selected=filters.sort===key,dir=selected?filters.dir:'',next=selected&&dir==='asc'?'จากมากไปน้อย':'จากน้อยไปมาก';
    return '<th'+className+(selected?' aria-sort="'+(dir==='asc'?'ascending':'descending')+'"':'')+'><button type="button" data-ex="sort" data-sort="'+key+'" aria-label="เรียง'+label+next+'" title="เรียง'+next+'">'+label+icon(selected?(dir==='asc'?'arrow_upward':'arrow_downward'):'unfold_more')+'</button></th>';
  }
  function statusFilter(approvalMode){
    var selected=draftFilters.statuses;
    var choices=[['all','ทั้งหมด']].concat((approvalMode?statusChoices.slice(1):statusChoices).map(function(value){return [value,statusLabel(value)];})).map(function(choice){
      var active=choice[0]==='all'?!selected.length:selected.includes(choice[0]);
      var tone=choice[0]==='all'?'all':choice[0]==='บันทึกแล้ว'?'recorded':choice[0]==='รออนุมัติ'?'waiting':choice[0]==='อนุมัติแล้ว'?'approved':'canceled';
      return '<button type="button" class="ex-status-chip ex-status-chip-'+tone+(active?' is-active':'')+'" data-ex="selectStatus" data-status="'+esc(choice[0])+'" aria-pressed="'+active+'">'+esc(choice[1])+'</button>';
    }).join('');
    return '<div class="ex-status-filter" role="group" aria-label="สถานะรายการ"><span class="ex-status-filter-label">'+icon('filter_alt')+'สถานะรายการ</span><div class="ex-status-chips">'+choices+'</div></div>';
  }
  function kpi(title,a,tone,symbol){return '<div class="ex-kpi ex-kpi-'+tone+'"><div class="ex-kpi-top"><span class="ex-kpi-icon">'+icon(symbol)+'</span><span class="ex-kpi-title">'+title+'</span></div><div class="ex-kpi-values"><div><small>จำนวนรายการ</small><strong>'+a.length.toLocaleString('en-US')+' <em>รายการ</em></strong></div><div><small>จำนวนเงิน</small><b>'+money(a.reduce(function(n,r){return n+r.amountSatang;},0))+' <em>บาท</em></b></div></div></div>';}
  function actionButton(name,iconName,color,id,actionName){return '<button type="button" class="ex-icon '+color+'" data-ex="'+actionName+'" data-id="'+esc(id)+'" data-tooltip="'+esc(name)+'" aria-label="'+esc(name)+' '+esc(id)+'">'+icon(iconName)+'</button>';}
  function hasFiles(r){return Array.isArray(r.files)&&r.files.length>0;}
  function requestAction(r){return '<button type="button" class="ex-icon amber" data-ex="requestApproval" data-id="'+esc(r.id)+'" data-tooltip="'+(hasFiles(r)?'ส่งตรวจสอบ':'แนบเอกสารก่อนส่งตรวจสอบ')+'" aria-label="'+(hasFiles(r)?'ส่งตรวจสอบ':'ต้องแนบเอกสารก่อนส่งตรวจสอบ')+' '+esc(r.id)+'"'+(hasFiles(r)?'':' disabled')+'>'+icon('send')+'</button>';}
  function canEdit(r){return activePage==='excess_record'&&r&&r.status==='บันทึกแล้ว';}
  function canRequest(r){return activePage==='excess_record'&&r&&r.status==='บันทึกแล้ว'&&context.role()!=='clag_claim';}
  function canApprove(r){return activePage==='excess_approval'&&r&&r.status==='รออนุมัติ'&&context.role()==='clag_claim';}
  function canCancel(r){return r&&(activePage==='excess_approval' ? context.role()==='clag_claim'&&r.status==='รออนุมัติ' : activePage==='excess_record'&&r.status==='บันทึกแล้ว');}
  function statusTone(r){return r.status==='ยกเลิกแล้ว'?'canceled':r.status==='รออนุมัติ'?'waiting':r.status==='อนุมัติแล้ว'?'approved':'recorded';}
  function monitorPage(approvalMode){var pageSize=approvalMode?approvalPageSize:recordPageSize;var all=scoped().filter(function(r){return inRange(r)&&(filters.type==='all'||(claim(r.claimId,r.cc)||{}).type===filters.type);}),source=approvalMode?all.filter(function(r){return ['รออนุมัติ','อนุมัติแล้ว','ยกเลิกแล้ว'].includes(r.status);}):all,list=filtered(source,approvalMode),pages=Math.max(1,Math.ceil(list.length/pageSize));filters.page=Math.min(filters.page,pages);var shown=list.slice((filters.page-1)*pageSize,filters.page*pageSize);var selectedFilters=draftFilters;var owners=model.people.filter(function(p){return (context.central()||(p.branch===context.person().branch&&(context.role()!=='clag_user'||p.id===context.person().id)))&&(selectedFilters.branch==='all'||p.branch===selectedFilters.branch);});var branches=context.central()?model.branches:[context.person().branch];
    var dashboardRows=approvalMode?[]:scoped().filter(inDashboardRange);
    var metrics='<div class="ex-kpis'+(approvalMode?' ex-kpis-approval':'')+'">'+(approvalMode?kpi('รอตรวจสอบ',source.filter(function(r){return r.status==='รออนุมัติ';}),'waiting','pending_actions')+kpi('สำเร็จ',source.filter(function(r){return r.status==='อนุมัติแล้ว';}),'approved','check_circle')+kpi('ยกเลิก',source.filter(function(r){return r.status==='ยกเลิกแล้ว';}),'canceled','cancel'):kpi('รายการบันทึกส่วนเกินทั้งหมด',dashboardRows,'all','inventory_2')+kpi(statusLabel('ยกเลิกแล้ว'),dashboardRows.filter(function(r){return r.status==='ยกเลิกแล้ว';}),'canceled','cancel'))+'</div>';
    var ownerChoices=context.role()==='clag_user'?owners.map(function(p){return [p.id,p.employeeCode+' – '+p.name];}):[['all','ทั้งหมด']].concat(owners.map(function(p){return [p.id,p.employeeCode+' – '+p.name];}));
    var branchChoices=context.central()?[['all','ทั้งหมด']].concat(branches.map(function(b){return [b,b];})):[[context.person().branch,context.person().branch]];
    var search=card('ค้นหาและกรองรายการ','<form id="exMonitorSearchForm"><div class="ex-grid ex-filters-record">'+
      '<label>จากวันที่<input id="exFromDate" type="date" value="'+esc(selectedFilters.fromDate)+'" required></label>'+
      '<label>ถึงวันที่<input id="exToDate" type="date" value="'+esc(selectedFilters.toDate)+'" required></label>'+
      '<label>ประเภทเคลม<select id="exClaimType">'+options([['all','ทั้งหมด'],['customer','เคลมลูกค้า'],['hospital','เคลมโรงพยาบาล']],selectedFilters.type)+'</select></label>'+
      '<label>เลขที่ CL / CC<input id="exQuery" value="'+esc(selectedFilters.query)+'" placeholder="ค้นหาเลขที่ CL / CC"></label>'+
      '<label>พนักงานผู้ทำรายการ/เจ้าของผลงาน<select id="exOwner"'+(context.role()==='clag_user'?' disabled':'')+'>'+options(ownerChoices,selectedFilters.owner)+'</select></label>'+
      '<label>สาขา<select id="exBranch"'+(context.central()?'':' disabled')+'>'+options(branchChoices,selectedFilters.branch)+'</select></label></div>'+statusFilter(approvalMode)+
      '<div class="ex-filter-actions"><button type="submit" class="fm-btn fm-primary">'+icon('search')+'ค้นหา</button><button type="button" class="fm-btn fm-outline" data-ex="clearMonitorFilters">'+icon('refresh')+'ล้างค่า</button></div></form>');
    var columns=[['วันที่บันทึก','date'],['เลขที่ CL / CC','claim'],['ประเภทเคลม','type'],['พนักงานผู้รับผิดชอบ','owner'],['สาเหตุการบันทึกส่วนเกิน','reason'],['ยอดเงินส่วนเกิน','amount',true]]
      .concat(approvalMode?[['ประเภทการตั้งหนี้','debtType']]:[])
      .concat([['สถานะ','status'],['เอกสารแนบ','files']]);
    var head='<div class="fm-tablewrap" tabindex="0"><table class="ex-table"><thead><tr>'+columns.map(function(column){return sortHead(column[0],column[1],approvalMode,column[2]);}).join('')+'<th>จัดการ</th></tr></thead><tbody>';
    var rows=shown.map(function(r){
      var p=person(r.owner),files=r.files||[];
      var actions=actionButton('ดูรายละเอียด','visibility','blue',r.id,'detail')+
        (canEdit(r)?actionButton('แก้ไข','edit','amber',r.id,'edit'):'')+
        (canRequest(r)?requestAction(r):'')+
        (canApprove(r)?actionButton('อนุมัติรายการ','check_circle','green',r.id,'approve'):'')+
        (canCancel(r)?actionButton('ยกเลิกรายการ','cancel','red',r.id,'cancel'):'')+
        actionButton('ดาวน์โหลดแบบฟอร์ม','download','blue',r.id,'download');
      var relatedClaim=claim(r.claimId,r.cc);
      return '<tr><td>'+esc(displayDateWithSeconds(r.date))+'</td><td>'+esc(r.claimId)+'<small>'+esc(r.cc||'')+'</small></td><td>'+esc(relatedClaim&&relatedClaim.type==='hospital'?'เคลมโรงพยาบาล':'เคลมลูกค้า')+'</td><td class="ex-owner">'+esc(p?p.employeeCode+' – '+p.name:'—')+'<small>'+esc(r.branch||'—')+'</small></td><td class="ex-reason">'+esc(reasonLabel(r.reason,r.reasonDetail))+'</td><td class="fm-num">'+money(r.amountSatang)+'</td>'+(approvalMode?'<td>'+esc(r.debtType||'—')+'</td>':'')+'<td><span class="ex-status '+statusTone(r)+'">'+esc(statusLabel(r.status))+'</span></td><td>'+files.length+' ไฟล์</td><td><div class="ex-row-actions">'+actions+'</div></td></tr>';
    }).join('');
    var footer='<div class="ex-pagination"><span>แสดง '+(list.length?(filters.page-1)*pageSize+1:0)+'–'+Math.min(filters.page*pageSize,list.length)+' จาก '+list.length+' รายการ</span><div><button class="fm-btn fm-outline" data-ex="prev" '+(filters.page===1?'disabled':'')+'>ก่อนหน้า</button><span>หน้า '+filters.page+' / '+pages+'</span><button class="fm-btn fm-outline" data-ex="next" '+(filters.page===pages?'disabled':'')+'>ถัดไป</button></div></div>';
    var emptyMessage=!all.length?'ไม่มีรายการในช่วงวันที่ที่เลือก ลองปรับจากวันที่หรือถึงวันที่':'ไม่พบรายการที่ตรงกับเงื่อนไข';
    var customDashboardDates=dashboardRange==='custom'?'<form id="exDashboardDateForm" class="ex-dashboard-date-form"><label for="exDashboardFromDate">จากวันที่<input id="exDashboardFromDate" type="date" value="'+esc(dashboardDateDraft.fromDate)+'" required></label><label for="exDashboardToDate">ถึงวันที่<input id="exDashboardToDate" type="date" value="'+esc(dashboardDateDraft.toDate)+'" required></label><button type="submit" class="fm-btn fm-outline">'+icon('search')+'แสดงข้อมูล</button></form>':'';
    var dashboardToolbar=approvalMode?'':'<div class="ex-dashboard-toolbar"><div class="ex-dashboard-controls"><label for="exDashboardRange">ช่วงข้อมูล<select id="exDashboardRange">'+options([['day','รายวัน'],['week','รายสัปดาห์'],['month','รายเดือน'],['all','ทั้งหมด'],['custom','กำหนดช่วงวันที่']],dashboardRange)+'</select></label>'+customDashboardDates+'</div><button type="button" class="fm-btn fm-primary" data-ex="startRecord">'+icon('add')+'บันทึกส่วนเกินใหม่</button></div>';
    return dashboardToolbar+metrics+search+card(approvalMode?'รายการส่วนเกินตามสถานะ':'รายการบันทึกส่วนเกิน',head+(rows||'<tr><td colspan="'+(columns.length+1)+'" class="fm-empty">'+emptyMessage+'</td></tr>')+'</tbody></table></div>'+footer); }
  function render(ctx,page){context=ctx;activePage=page;normalizeMonitorFilter(filters);normalizeMonitorFilter(draftFilters);if(page==='excess_approval'){return ctx.role()==='clag_claim'?monitorPage(true):card('อนุมัติส่วนเกิน','บัญชีนี้ไม่มีสิทธิ์เข้าถึงรายการส่วนเกิน');}var selectedRecord=selectedRecordId&&get(selectedRecordId);if(selectedRecord)return detail(selectedRecord,true);selectedRecordId='';return entrySearchView?claimSearchCard()+(selectedClaim?casePicker()+(selectedClaimCase()?recordPage():''):''):monitorPage(false);}
  function refresh(){ context.render(); }
  function get(id){return scoped().find(function(r){return r.id===id;});}
  var approvalOverlayTracked=false;
  function syncApprovalOverlay(){
    var overlay=document.querySelector('#fmModalRoot .ex-approval-overlay');
    if(!overlay||!window.frameElement)return;
    try{
      var frame=window.frameElement,rect=frame.getBoundingClientRect();
      var topbar=window.parent.document.querySelector('.topbar-shell');
      var visibleTop=Math.max(0,rect.top,topbar?topbar.getBoundingClientRect().bottom:0);
      var visibleBottom=Math.min(window.parent.innerHeight,rect.bottom);
      overlay.style.top=Math.max(0,visibleTop-rect.top)+'px';
      overlay.style.bottom=Math.max(0,rect.bottom-visibleBottom)+'px';
    }catch(_){overlay.style.top='';overlay.style.bottom='';}
  }
  function stopApprovalOverlayTracking(){
    if(!approvalOverlayTracked)return;
    window.parent.removeEventListener('scroll',syncApprovalOverlay,true);
    window.parent.removeEventListener('resize',syncApprovalOverlay);
    approvalOverlayTracked=false;
  }
  function dialog(html,extraClass){
    stopApprovalOverlayTracking();
    var approval=String(extraClass||'').includes('ex-workflow-approve');
    document.getElementById('fmModalRoot').innerHTML='<div class="fm-overlay ex-overlay'+(approval?' ex-approval-overlay':'')+'"><div class="fm-dialog ex-dialog '+(extraClass||'')+'" role="dialog" aria-modal="true" aria-labelledby="fmModalTitle">'+html+'</div></div>';
    if(approval&&window.frameElement){syncApprovalOverlay();window.parent.addEventListener('scroll',syncApprovalOverlay,true);window.parent.addEventListener('resize',syncApprovalOverlay);approvalOverlayTracked=true;}
    document.querySelector('.ex-dialog button,.ex-dialog input')?.focus();
  }
  function close(){stopApprovalOverlayTracking();document.getElementById('fmModalRoot').innerHTML='';currentDialog='';if(previewUrl){URL.revokeObjectURL(previewUrl);previewUrl='';}if(attachmentPreviewUrl){URL.revokeObjectURL(attachmentPreviewUrl);attachmentPreviewUrl='';}}
  function modalHeader(title,subtitle,symbol,tone){return '<div class="ex-modal-head '+(tone||'')+'"><span class="ex-modal-mark">'+icon(symbol)+'</span><div><h2 id="fmModalTitle">'+esc(title)+'</h2><p>'+esc(subtitle)+'</p></div><button type="button" class="ex-modal-close" data-ex="close" aria-label="ปิดหน้าต่าง">'+icon('close')+'</button></div>';}
  function modalSection(title,symbol,body){return '<section class="ex-modal-section"><h3>'+icon(symbol)+esc(title)+'</h3>'+body+'</section>';}
  function detail(r,asPage){
    if(!asPage)currentDialog=r.id;
    var c=claim(r.claimId,r.cc),p=person(r.owner),files=r.files||[];
    var summary='<div class="ex-detail-summary"><div><span>เลขที่ CL / CC</span><strong>'+esc(r.claimId)+' <small>/ '+esc(r.cc||'')+'</small></strong></div><div><span>ยอดเงินส่วนเกิน</span><strong>'+money(r.amountSatang)+' <small>บาท</small></strong></div><span class="ex-status '+statusTone(r)+'">'+esc(statusLabel(r.status))+'</span></div>';
    var entryItems=[
      ['วันที่บันทึก',displayDateWithSeconds(r.recordedAt||r.date)],['สาขา',r.branch],['ผู้ทำรายการ',r.createdBy],
      ['พนักงานผู้ทำรายการ/เจ้าของผลงาน',p?p.employeeCode+' – '+p.name:''],
      ['ประเภทการรับแจ้ง',r.notificationType||'–'],
      ['สาเหตุการบันทึกส่วนเกิน',r.reason,true]
    ];
    if(r.reasonDetail)entryItems.push(['รายละเอียดสาเหตุ',r.reasonDetail]);
    if(r.paymentType)entryItems.push(['ประเภทการชำระ',r.paymentType==='อื่นๆ'?r.paymentOther||'อื่นๆ':r.paymentType]);
    if(r.factDetails)entryItems.push(['รายละเอียดข้อเท็จจริง / เอกสารอ้างอิง',r.factDetails,true]);
    if(r.lineDescription)entryItems.push(['รายละเอียดรายการ',r.lineDescription]);
    if(r.treatmentPeriod)entryItems.push(['วันที่เข้ารับการรักษา',r.treatmentPeriod]);
    if(r.installmentCount)entryItems.push(['จำนวนงวด',String(r.installmentCount)],['ยอดชำระต่องวด',money(r.installmentAmountSatang)+' บาท'],['เริ่มชำระงวดแรก',displayMonthYear(r.firstInstallment)]);
    entryItems.push(['หมายเหตุ',r.note,true]);
    var entry=detailList(entryItems);
    var attachments='<ul class="ex-file-list">'+(files.map(function(f,i){return '<li><span class="ex-file-name">'+icon('description')+esc(f.name)+'</span><button type="button" class="fm-btn fm-outline" data-ex="file" data-id="'+esc(r.id)+'" data-index="'+i+'">'+icon('download')+'ดาวน์โหลด</button></li>';}).join('')||'<li class="ex-no-files">'+icon('folder_off')+'ยังไม่มีเอกสารแนบ</li>')+'</ul>';
    var upload=r.status==='ยกเลิกแล้ว'?'':'<div class="ex-upload-panel"><span class="ex-upload-title">แนบเอกสารเพิ่มเติม</span><div class="ex-upload-picker"><input id="exUpload" class="ex-upload-input" type="file" multiple accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx" aria-describedby="exUploadHint exUploadSelection"><label class="ex-upload-choose" for="exUpload">'+icon('upload_file')+'เลือกไฟล์</label><span id="exUploadSelection" class="ex-upload-selection" aria-live="polite">ยังไม่ได้เลือกไฟล์</span></div><p id="exUploadHint" class="ex-hint">PDF, รูปภาพ, Word, Excel · ไม่เกิน 1 MB ต่อไฟล์ใน Preview</p><button type="button" class="fm-btn fm-primary ex-upload-submit" data-ex="upload" data-id="'+esc(r.id)+'" disabled>'+icon('attach_file')+'แนบเอกสาร</button></div>';
    var approval='';
    if(r.requestedAt){
      var events=[['ผู้ส่งขอตรวจสอบ',r.requestedBy],['วันที่ส่งขอตรวจสอบ',displayDate(r.requestedAt)]];
      if(r.approvedAt)events.push(['ผู้ตรวจสอบ',r.approvedBy],['วันที่ตรวจสอบ',displayDate(r.approvedAt)]);
      if(r.approvedAt&&r.debtType)events.push(['ประเภทการตั้งหนี้',r.debtType]);
      if(r.approvalEditedAt)events.push(['สาเหตุก่อนตรวจสอบ',r.approvalOriginalReason,true],['ยอดเงินก่อนตรวจสอบ',money(r.approvalOriginalAmountSatang)+' บาท']);
      if(r.approvedAt&&r.approvalNote)events.push(['หมายเหตุ (เพิ่มเติม)',r.approvalNote,true]);
      approval=modalSection('ข้อมูลการตรวจสอบ','verified',detailList(events));
    }
    var canceled=r.status==='ยกเลิกแล้ว'?modalSection('ข้อมูลการยกเลิก','cancel',detailList([['เหตุผลการยกเลิก',r.cancelReason,true],['ผู้ยกเลิก',r.canceledBy],['วันที่ยกเลิกรายการ',displayDate(r.canceledAt)]])):'';
    var workflow=(canRequest(r)?'<button type="button" class="fm-btn ex-request-btn" data-ex="requestApproval" data-id="'+esc(r.id)+'"'+(hasFiles(r)?'':' disabled title="ต้องแนบเอกสารก่อนส่งตรวจสอบ"')+'>'+icon('send')+'ส่งตรวจสอบ</button>':'')+(canCancel(r)&&activePage==='excess_approval'?'<button type="button" class="fm-btn ex-confirm-cancel" data-ex="cancel" data-id="'+esc(r.id)+'">'+icon('cancel')+'ยกเลิกรายการ</button>':'')+(canApprove(r)?'<button type="button" class="fm-btn ex-approve-btn" data-ex="approve" data-id="'+esc(r.id)+'">'+icon('check_circle')+'อนุมัติรายการ</button>':'');
    var content=summary+(c?modalSection('รายละเอียดเคลม','article',claimDetails(c)):'')+modalSection('ข้อมูลการบันทึกส่วนเกิน','edit_note',entry)+approval+modalSection('ประวัติการทำรายการ','history',transactionHistory(r))+modalSection('เอกสารแนบ ('+files.length+' ไฟล์)','attach_file',attachments+upload+(canRequest(r)&&!hasFiles(r)?'<p class="ex-request-requirement" role="status">แนบเอกสารอย่างน้อย 1 ไฟล์ก่อนส่งตรวจสอบ</p>':''))+canceled;
    if(asPage)return '<div class="ex-entry-back"><button type="button" class="fm-btn fm-outline" data-ex="backFromDetail">'+icon('arrow_back')+'กลับรายการบันทึกส่วนเกิน</button></div><section class="fm-card ex-card ex-detail-page"><div class="ex-detail-page-head"><span class="ex-modal-mark">'+icon('assignment')+'</span><div><h2>รายละเอียดการบันทึกส่วนเกิน</h2><p>รายการ '+esc(r.id)+'</p></div></div><div class="ex-detail-page-body">'+content+'</div>'+(workflow?'<div class="ex-detail-page-footer">'+workflow+'</div>':'')+'</section>';
    dialog(modalHeader('รายละเอียดการบันทึกส่วนเกิน','ข้อมูลรายการและเอกสารแนบ','assignment','')+'<div class="ex-modal-body">'+content+'</div><div class="ex-modal-footer"><button type="button" class="fm-btn fm-outline" data-ex="close">ปิด</button>'+workflow+'</div>','ex-detail-dialog');
  }
  function cancel(r){
    if(!canCancel(r))return;
    currentDialog=r.id;
    dialog(modalHeader('ยกเลิกรายการ','ตรวจสอบรายการและระบุเหตุผลก่อนยืนยัน','cancel','ex-modal-danger')+'<div class="ex-modal-body"><div class="ex-cancel-summary"><span>รายการที่ต้องการยกเลิก</span><strong>'+esc(r.claimId)+' <small>/ '+esc(r.cc||'')+'</small></strong><div>ยอดเงินส่วนเกิน <b>'+money(r.amountSatang)+' บาท</b></div></div><label class="ex-cancel-label" for="exCancelReason"><span>เหตุผลการยกเลิก <em>*</em></span><textarea id="exCancelReason" rows="4" required placeholder="ระบุเหตุผลการยกเลิกรายการ"></textarea></label><p id="exCancelError" class="ex-error" role="alert"></p></div><div class="ex-modal-footer"><button type="button" class="fm-btn fm-outline" data-ex="close">กลับ</button><button type="button" class="fm-btn ex-confirm-cancel" data-ex="confirmCancel" data-id="'+esc(r.id)+'">'+icon('cancel')+'ยืนยันการยกเลิก</button></div>','ex-cancel-dialog');
  }
  function workflowDialog(r,approve){
    if(!(approve?canApprove(r):canRequest(r)))return;
    if(!approve&&!hasFiles(r)){notice('กรุณาแนบเอกสารก่อนส่งตรวจสอบ');return;}
    currentDialog=r.id;
    var title=approve?'อนุมัติรายการ':'ส่งตรวจสอบ',tone=approve?'ex-modal-approve':'ex-modal-request';
    var summary='<div class="ex-workflow-summary"><span>เลขที่ CL / CC</span><strong>'+esc(r.claimId)+' <small>/ '+esc(r.cc||'')+'</small></strong><div><span>ยอดเงินส่วนเกิน'+(approve?' (เดิม)':'')+'</span><b>'+money(r.amountSatang)+' บาท</b></div><div><span>สถานะปัจจุบัน</span><span class="ex-status '+statusTone(r)+'">'+esc(statusLabel(r.status))+'</span></div></div>';
    var edit=approve?'<section class="ex-approval-panel"><div class="ex-approval-panel-head"><h3>ข้อมูลสำหรับอนุมัติ</h3><p>ตรวจสอบข้อมูลและเลือกประเภทการตั้งหนี้ก่อนยืนยัน</p></div><div class="ex-approval-fields">'+
      '<label class="ex-approval-reason'+(reasonDetails[r.reason]?'':' ex-approval-wide')+'" for="exApproveReason"><span class="ex-field-name">สาเหตุการบันทึกส่วนเกิน <em>*</em></span><select id="exApproveReason" required>'+options(reasons.map(function(reason){return [reason,reason];}),r.reason)+'</select></label>'+
      '<label id="exApproveReasonDetailWrap" for="exApproveReasonDetail"'+(reasonDetails[r.reason]?'':' hidden')+'><span class="ex-field-name">รายละเอียดสาเหตุ <em>*</em></span><select id="exApproveReasonDetail"'+(reasonDetails[r.reason]?' required':' disabled')+'>'+detailChoices(r.reason,r.reasonDetail)+'</select></label>'+
      '<label for="exApproveAmount"><span class="ex-field-name">ยอดเงินส่วนเกิน (บาท) <em>*</em></span><input id="exApproveAmount" type="number" min="0.01" step="0.01" inputmode="decimal" required value="'+(r.amountSatang/100).toFixed(2)+'"></label>'+
      '<fieldset id="exApproveDebtType" class="ex-debt-type" role="radiogroup" aria-required="true"><legend><span class="ex-field-name">ประเภทการตั้งหนี้ <em>*</em></span></legend><div class="ex-debt-options">'+debtTypes.map(function(value){return '<label class="ex-debt-option"><input type="radio" name="exApproveDebtType" value="'+value+'"'+(r.debtType===value?' checked':'')+'><span class="ex-debt-option-content"><span class="ex-debt-option-title">'+value+'</span><span class="ex-debt-option-check material-icons-round" aria-hidden="true">check_circle</span></span></label>';}).join('')+'</div></fieldset>'+
      '<label class="ex-approval-note" for="exApproveNote"><span class="ex-field-name">หมายเหตุ (เพิ่มเติม)</span><textarea id="exApproveNote" rows="3" placeholder="ระบุหมายเหตุเพิ่มเติม (ถ้ามี)"></textarea></label></div><p id="exApproveError" class="ex-error" role="alert"></p></section>':'';
    var files=approve?'<section class="ex-approval-documents"><h3>'+icon('attach_file')+'เอกสารแนบ <span>'+((r.files||[]).length)+' ไฟล์</span></h3>'+
      ((r.files||[]).length?'<ul class="ex-approval-file-list">'+r.files.map(function(f,i){return '<li><span class="ex-file-name">'+icon('description')+esc(f.name)+'</span><button type="button" class="fm-btn fm-outline" data-ex="previewAttachment" data-id="'+esc(r.id)+'" data-index="'+i+'" aria-label="ดูเอกสาร '+esc(f.name)+'">'+icon('visibility')+'ดูเอกสาร</button></li>';}).join('')+'</ul>':'<p class="ex-empty">ยังไม่มีเอกสารแนบในรายการนี้</p>')+'<div id="exAttachmentPreview" class="ex-attachment-preview" aria-live="polite" hidden></div></section>':'';
    dialog(modalHeader(title,'ตรวจสอบรายการก่อนยืนยัน',approve?'check_circle':'send',tone)+'<div class="ex-modal-body">'+summary+edit+files+'</div><div class="ex-modal-footer"><button type="button" class="fm-btn fm-outline" data-ex="close">กลับ</button><button type="button" class="fm-btn '+(approve?'ex-approve-btn':'ex-request-btn')+'" data-ex="'+(approve?'confirmApprove':'confirmRequest')+'" data-id="'+esc(r.id)+'">'+icon(approve?'check_circle':'send')+esc(title)+'</button></div>','ex-workflow-dialog'+(approve?' ex-workflow-approve':''));
  }
  function previewAttachment(r,index){
    if(!r||!canApprove(r)||currentDialog!==r.id)return;
    var f=(r.files||[])[index],panel=document.getElementById('exAttachmentPreview');
    if(!f||!panel)return;
    try{
      if(attachmentPreviewUrl){URL.revokeObjectURL(attachmentPreviewUrl);attachmentPreviewUrl='';}
      var type=String(f.type||'').toLowerCase(),name=String(f.name||'').toLowerCase();
      var pdf=type==='application/pdf'||/\.pdf$/.test(name),image=/^image\/(png|jpeg)$/.test(type)||/\.(png|jpe?g)$/.test(name);
      attachmentPreviewUrl=URL.createObjectURL(new Blob([bytes(f)],{type:pdf?'application/pdf':image?(/\.png$/.test(name)?'image/png':'image/jpeg'):(f.type||'application/octet-stream')}));
      panel.hidden=false;
      panel.innerHTML='<div class="ex-attachment-preview-head"><strong>'+esc(f.name)+'</strong><button type="button" class="fm-btn fm-outline" data-ex="file" data-id="'+esc(r.id)+'" data-index="'+index+'">'+icon('download')+'ดาวน์โหลด</button></div>'+
        (pdf?'<iframe title="ตัวอย่างเอกสาร '+esc(f.name)+'" src="'+attachmentPreviewUrl+'#toolbar=0"></iframe>':image?'<img alt="ตัวอย่างเอกสาร '+esc(f.name)+'" src="'+attachmentPreviewUrl+'">':'<p>เบราว์เซอร์ไม่รองรับการแสดงตัวอย่างไฟล์ประเภทนี้ กดดาวน์โหลดเพื่อเปิดเอกสาร</p>');
    }catch(error){panel.hidden=false;panel.textContent='ไม่สามารถเปิดเอกสาร: '+error.message;}
  }
  function approveRecord(r){
    if(!canApprove(r)||currentDialog!==r.id)return;
    var reasonInput=document.getElementById('exApproveReason'),detailInput=document.getElementById('exApproveReasonDetail'),amountInput=document.getElementById('exApproveAmount'),debtTypeInput=document.getElementById('exApproveDebtType'),noteInput=document.getElementById('exApproveNote'),error=document.getElementById('exApproveError');
    if(!reasonInput||!amountInput||!debtTypeInput||!error)return;
    var selectedDebtType=debtTypeInput.querySelector('input[name="exApproveDebtType"]:checked');
    var reason=reasonInput.value,raw=amountInput.value.trim();
    if(!reasons.includes(reason)){error.textContent='กรุณาเลือกสาเหตุการบันทึกส่วนเกิน';return;}
    var reasonDetail=detailInput&&detailInput.value||'';
    if(reasonDetails[reason]&&!reasonDetails[reason].includes(reasonDetail)){error.textContent='กรุณาเลือกรายละเอียดสาเหตุ';return;}
    if(!reasonDetails[reason])reasonDetail='';
    if(!/^(?:\d+)(?:\.\d{1,2})?$/.test(raw)||Number(raw)<=0){error.textContent='กรุณาระบุยอดเงินส่วนเกินมากกว่า 0 และไม่เกิน 2 ตำแหน่งทศนิยม';return;}
    if(!selectedDebtType||!debtTypes.includes(selectedDebtType.value)){error.textContent='กรุณาเลือกประเภทการตั้งหนี้';return;}
    var amount=Math.round(Number(raw)*100),c=claim(r.claimId,r.cc);
    if(!Number.isSafeInteger(amount)||!c||amount>c.amountSatang){error.textContent='ยอดเงินส่วนเกินต้องไม่เกินยอดเงินเคลม';return;}
    var now=bkk(),patch={status:'อนุมัติแล้ว',approvedAt:now,approvedBy:actor(),reason:reason,reasonDetail:reasonDetail,amountSatang:amount,debtType:selectedDebtType.value,approvalNote:noteInput?noteInput.value.trim():'',insuredLimitDeductionSatang:0};
    if(reason!==r.reason||reasonDetail!==(r.reasonDetail||'')||amount!==r.amountSatang){patch.approvalOriginalReason=r.reason;patch.approvalOriginalReasonDetail=r.reasonDetail||'';patch.approvalOriginalAmountSatang=r.amountSatang;patch.approvalEditedAt=now;patch.approvalEditedBy=actor();}
    changeRecord(r,patch,'อนุมัติรายการแล้ว');
  }
  function actor(){var p=context.person();return p.employeeCode+' – '+p.name;}
  function changeRecord(r,patch,message){
    var old={};Object.keys(patch).forEach(function(key){old[key]=r[key];});Object.assign(r,patch);
    if(!persist()){Object.keys(patch).forEach(function(key){if(old[key]===undefined)delete r[key];else r[key]=old[key];});return;}
    close();refresh();notice(message);
  }
  function download(blob,name){var url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},30000);}
  function bytes(f){var s=f.data||'',i=s.indexOf(',');if(i<0)throw Error('ไม่มีข้อมูลไฟล์');var raw=atob(s.slice(i+1)),a=new Uint8Array(raw.length);for(var j=0;j<raw.length;j++)a[j]=raw.charCodeAt(j);return a;}
  function crc32(data){var c=0xffffffff;data.forEach(function(x){c^=x;for(var i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);});return(c^0xffffffff)>>>0;}
  function zip(files){var enc=new TextEncoder(),parts=[],dirs=[],offset=0;function w16(d,o,v){d.setUint16(o,v,true);}function w32(d,o,v){d.setUint32(o,v,true);}files.forEach(function(f,i){var data=bytes(f),name=enc.encode(String(f.name||('attachment_'+i)).replace(/[\\/]/g,'_')),crc=crc32(data),local=new Uint8Array(30+name.length),l=new DataView(local.buffer);w32(l,0,0x04034b50);w16(l,4,20);w16(l,6,0x0800);w32(l,14,crc);w32(l,18,data.length);w32(l,22,data.length);w16(l,26,name.length);local.set(name,30);parts.push(local,data);var dir=new Uint8Array(46+name.length),d=new DataView(dir.buffer);w32(d,0,0x02014b50);w16(d,4,20);w16(d,6,20);w16(d,8,0x0800);w32(d,16,crc);w32(d,20,data.length);w32(d,24,data.length);w16(d,28,name.length);w32(d,42,offset);dir.set(name,46);dirs.push(dir);offset+=local.length+data.length;});var size=dirs.reduce(function(n,d){return n+d.length;},0),tail=new Uint8Array(22),d=new DataView(tail.buffer);w32(d,0,0x06054b50);w16(d,8,files.length);w16(d,10,files.length);w32(d,12,size);w32(d,16,offset);return new Blob(parts.concat(dirs,[tail]),{type:'application/zip'});}
  function filesDownload(r){if(!r||!r.files||!r.files.length)return;try{if(r.files.length===1)download(new Blob([bytes(r.files[0])],{type:r.files[0].type||'application/octet-stream'}),r.files[0].name);else download(zip(r.files),'attachments_'+r.claimId+'.zip');}catch(e){notice('ดาวน์โหลดเอกสารไม่ได้: '+e.message);}}
  async function downloadExcessForm(r){
    if(!r)return;
    var c=claim(r.claimId,r.cc);
    if(!c){notice('ไม่พบข้อมูลเคลมสำหรับแบบฟอร์ม');return;}
    try{
      var creator=String(r.createdBy||'').split(/\s+[–-]\s+/);
      var creatorPerson=model.people.find(function(item){return item.employeeCode===creator[0];});
      var form={
        documentNo:r.id,preparedAt:r.date,notificationType:r.notificationType||'',actorCode:creator[0]||'',actorName:creator.slice(1).join(' – ')||'',
        actorBranch:creatorPerson?creatorPerson.branch:r.branch,product:c.productCode||'',
        referenceNo:c.documentRef||'',factDetails:r.factDetails||'',
        lineItem:r.cc||c.cc||'',treatmentDate:r.treatmentPeriod||c.treatmentDate||'',
        paymentMethod:responsibleRows(r).map(function(item){return item.paymentType==='อื่นๆ'?item.paymentOther||'อื่นๆ':item.paymentType;}).filter(Boolean).join(', '),
        cl:c.id,cc:r.cc||c.cc||'CC'+c.id.slice(2),paymentRef:c.paymentRef||'',
        insured:c.insuredName||'',school:c.school||c.hospitalName||'',paymentReason:r.lineDescription||c.paymentReason||'',
        excessReason:reasonLabel(r.reason,r.reasonDetail),paymentType:responsibleRows(r).map(function(item){return item.paymentType==='อื่นๆ'?item.paymentOther||'อื่นๆ':item.paymentType;}).join(', '),amount:(r.amountSatang/100).toFixed(2),note:r.note||'',installments:r.installmentCount||'',installmentAmount:r.installmentAmountSatang?((r.installmentAmountSatang/100).toFixed(2)):'',firstInstallment:displayMonthYear(r.firstInstallment),
        approver:{code:c.approverCode||'',name:c.approvedBy||'',position:c.approverPosition||'',branch:c.approverBranch||''},
        reviewer:{code:c.reviewApproverCode||'',name:c.reviewApprovedBy||'',position:c.reviewApproverPosition||'',branch:c.reviewApproverBranch||''},
        owner:person(r.owner)||null
      };
      var blob=await pdfFromCanvas(await root.FMExcessForm.draw(form));
      if(!blob)throw Error('สร้าง PDF ไม่สำเร็จ');
      download(blob,consentFilename);
    }catch(error){notice('ดาวน์โหลดแบบฟอร์มไม่ได้: '+error.message);}
  }
  function pdfFromCanvas(canvas){return new Promise(function(resolve){canvas.toBlob(function(jpeg){if(!jpeg){resolve(null);return;}jpeg.arrayBuffer().then(function(buffer){var data=new Uint8Array(buffer),enc=new TextEncoder(),pieces=[],length=0,positions=[0];function add(v){var b=typeof v==='string'?enc.encode(v):v;pieces.push(b);length+=b.length;}function obj(n,v){positions[n]=length;add(n+' 0 obj\n'+v+'\nendobj\n');}add('%PDF-1.4\n');obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>');positions[4]=length;add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+canvas.width+' /Height '+canvas.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+data.length+' >>\nstream\n');add(data);add('\nendstream\nendobj\n');var paint='q 595.28 0 0 841.89 0 0 cm /Im1 Do Q';obj(5,'<< /Length '+paint.length+' >>\nstream\n'+paint+'\nendstream');var x=length;add('xref\n0 6\n0000000000 65535 f \n');for(var i=1;i<=5;i++)add(String(positions[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF');resolve(new Blob(pieces,{type:'application/pdf'}));});},'image/jpeg',.88);});}
  async function printForm(){
    var r=selectedClaimCase(),f=document.getElementById('exRecordForm');
    if(!r||!f)return;
    try {
      var saved=editingRecordId&&get(editingRecordId);
      var ownerLabel=f.elements.recordOwner.value.trim(),p=model.people.find(function(item){return item.employeeCode+' – '+item.name===ownerLabel;});
      var chosenPayment=f.elements.paymentType.value==='อื่นๆ'?f.elements.paymentOther.value.trim()||'อื่นๆ':f.elements.paymentType.value;
      var form={
        preparedAt:bkk(),notificationType:f.elements.notificationType.value,actorCode:context.person().employeeCode,actorName:context.person().name,actorBranch:context.person().branch,
        product:r.productCode||'',referenceNo:r.documentRef||'',
        factDetails:f.elements.factDetails.value.trim(),
        lineItem:r.cc||'',treatmentDate:saved&&saved.treatmentPeriod||r.treatmentDate||'',paymentMethod:chosenPayment,
        cl:r.id,cc:r.cc||'CC'+r.id.slice(2),paymentRef:r.paymentRef||'',documentRef:r.documentRef||'',
        insured:r.insuredName||'',school:r.school||r.hospitalName||'',paymentReason:saved&&saved.lineDescription||r.paymentReason||'',
        excessReason:reasonLabel(f.elements.reason.value,f.elements.reasonDetail&&f.elements.reasonDetail.value),paymentType:chosenPayment,amount:f.elements.amount.value,note:f.elements.note.value,installments:f.elements.installmentCount.value,installmentAmount:f.elements.installmentAmount.value,firstInstallment:f.elements.installmentCount.value&&f.elements.installmentAmount.value?displayMonthYear(firstInstallmentFromForm(f)):'',
        approver:{code:r.approverCode||'',name:r.approvedBy||'',position:r.approverPosition||'',branch:r.approverBranch||''},
        reviewer:{code:r.reviewApproverCode||'',name:r.reviewApprovedBy||'',position:r.reviewApproverPosition||'',branch:r.reviewApproverBranch||''},
        owner:p||null
      };
      var canvas=await root.FMExcessForm.draw(form),blob=await pdfFromCanvas(canvas);
      if(!blob)throw Error('สร้าง PDF ไม่สำเร็จ');
      if(previewUrl)URL.revokeObjectURL(previewUrl);
      previewUrl=URL.createObjectURL(blob);currentDialog='pdf';
      dialog('<div class="ex-preview-header"><span class="ex-preview-mark">'+icon('description')+'</span><div><h2 id="fmModalTitle">ตัวอย่างแบบฟอร์มใบยินยอมชำระเงิน หรือ แต้ม</h2><p>ตรวจข้อมูลก่อนดาวน์โหลด · เอกสาร A4</p></div><button type="button" class="ex-preview-close" data-ex="close" title="ปิด Preview" aria-label="ปิด Preview">'+icon('close')+'</button></div><div class="ex-preview-body"><iframe class="ex-pdf" title="ตัวอย่าง PDF แบบฟอร์มใบยินยอมชำระเงิน หรือ แต้ม" src="'+previewUrl+'#toolbar=0&navpanes=0"></iframe></div><div class="ex-preview-footer"><button type="button" class="fm-btn fm-outline" data-ex="close">'+icon('close')+'ปิด Preview</button><button type="button" class="fm-btn fm-primary" data-ex="pdfDownload">'+icon('download')+'ดาวน์โหลด PDF</button></div>','ex-preview-dialog');
    } catch(error) { notice('ไม่สามารถแสดงตัวอย่างแบบฟอร์ม: '+error.message); }
  }
  function collectOwnerPayment(form){
    var label=form.elements.recordOwner.value.trim(),paymentType=form.elements.paymentType.value,other=form.elements.paymentOther.value.trim();
    var employee=availableOwners().find(function(p){return p.employeeCode+' – '+p.name===label;});
    if(!employee)return {error:'กรุณาเลือกพนักงานผู้ทำรายการ/เจ้าของผลงานจากรายชื่อ'};
    if(paymentType&&!paymentTypes.includes(paymentType))return {error:'ประเภทการชำระไม่ถูกต้อง'};
    if(paymentType==='อื่นๆ'&&!other)return {error:'กรุณาระบุประเภทการชำระอื่นๆ'};
    return {owner:employee.id,paymentType:paymentType,paymentOther:paymentType==='อื่นๆ'?other:''};
  }
  function consentValues(form){
    function value(name){return form.elements[name]&&form.elements[name].value||'';}
    var count=String(value('installmentCount')).trim(),payment=String(value('installmentAmount')).trim(),first=firstInstallmentFromForm(form);
    if((count||payment)&&(!count||!payment||!first))return {error:'กรุณาระบุจำนวนงวด ยอดชำระต่องวด และเริ่มชำระงวดแรกให้ครบ'};
    if(count&&(!/^\d+$/.test(count)||Number(count)<1||Number(count)>120||!/^\d+(?:\.\d{1,2})?$/.test(payment)||Number(payment)<=0||!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(first)))return {error:'กรุณาระบุแผนการชำระให้ถูกต้อง'};
    return {factDetails:String(value('factDetails')).trim(),installmentCount:count?Number(count):null,installmentAmountSatang:payment?Math.round(Number(payment)*100):null,firstInstallment:count?first:''};
  }
  function action(e){
    var b=e.target.closest('[data-ex]');if(!b)return;
    var a=b.dataset.ex,r=b.dataset.id&&get(b.dataset.id);
    if(a==='detail'&&r){if(activePage==='excess_record'){selectedRecordId=r.id;refresh();window.scrollTo(0,0);}else detail(r);}
    else if(a==='edit'&&canEdit(r)){editingRecordId=r.id;selectedRecordId='';entrySearchView=true;selectedClaim=r.claimId;selectedCase=r.cc;searchQuery=r.claimId;formError='';refresh();window.scrollTo(0,0);}
    else if(a==='selectCase'&&selectedClaim&&searchCases(searchQuery).some(function(item){return item.id===selectedClaim&&item.cc===b.dataset.cc;})){selectedCase=b.dataset.cc;formError='';refresh();window.scrollTo(0,0);}
    else if(a==='requestApproval'&&r)workflowDialog(r,false);
    else if(a==='approve'&&r)workflowDialog(r,true);
    else if(a==='confirmRequest'&&canRequest(r)){if(!hasFiles(r)){notice('กรุณาแนบเอกสารก่อนส่งตรวจสอบ');return;}changeRecord(r,{status:'รออนุมัติ',requestedAt:bkk(),requestedBy:actor()},'ส่งตรวจสอบแล้ว');}
    else if(a==='confirmApprove'&&canApprove(r))approveRecord(r);
    else if(a==='cancel')cancel(r);
    else if(a==='download')downloadExcessForm(r);
    else if(a==='close')close();
    else if(a==='startRecord'){editingRecordId='';entrySearchView=true;selectedClaim='';selectedCase='';searchQuery='';searchError='';formError='';refresh();document.querySelector('#exSearchForm input[name="query"]')?.focus();}
    else if(a==='backToMonitor'){editingRecordId='';entrySearchView=false;selectedClaim='';selectedCase='';searchQuery='';searchError='';formError='';refresh();}
    else if(a==='backFromDetail'){selectedRecordId='';refresh();}
    else if(a==='selectStatus'){
      var status=b.dataset.status;
      var approvalMode=activePage==='excess_approval',choices=approvalMode?statusChoices.slice(1):statusChoices;
      var selected=draftFilters.statuses;
      if(status==='all')selected=[];
      else if(choices.includes(status)){
        selected=selected.includes(status)?selected.filter(function(value){return value!==status;}):choices.filter(function(value){return value===status||selected.includes(value);});
        if(selected.length===choices.length)selected=[];
      }
      draftFilters.statuses=selected;
      refresh();
      Array.from(document.querySelectorAll('#fundTrackingPage [data-ex="selectStatus"]')).find(function(button){return button.dataset.status===status;})?.focus();
    }
    else if(a==='clear'){formError='';refresh();}
    else if(a==='clearMonitorFilters'){resetMonitorFilters();refresh();}
    else if(a==='sort'){filters.dir=filters.sort===b.dataset.sort&&filters.dir==='asc'?'desc':'asc';filters.sort=b.dataset.sort;filters.page=1;refresh();document.querySelector('#fundTrackingPage [data-ex="sort"][data-sort="'+filters.sort+'"]')?.focus();}
    else if(a==='prev'||a==='next'){filters.page+=a==='prev'?-1:1;refresh();}
    else if(a==='print')printForm();
    else if(a==='pdfDownload'&&previewUrl)fetch(previewUrl).then(function(res){return res.blob();}).then(function(blob){download(blob,consentFilename);});
    else if(a==='file'&&r){var f=r.files[Number(b.dataset.index)];if(f)download(new Blob([bytes(f)],{type:f.type||'application/octet-stream'}),f.name);}
    else if(a==='previewAttachment'&&r)previewAttachment(r,Number(b.dataset.index));
    else if(a==='upload'&&r)upload(r);
    else if(a==='confirmCancel'&&canCancel(r)){
      var reason=document.getElementById('exCancelReason').value.trim();
      if(!reason){document.getElementById('exCancelError').textContent='กรุณาระบุเหตุผลการยกเลิก';return;}
      changeRecord(r,{status:'ยกเลิกแล้ว',cancelReason:reason,canceledAt:bkk(),canceledBy:actor()},'ยกเลิกรายการแล้ว');
    }
  }
  function upload(r){if(r.status==='ยกเลิกแล้ว')return;var input=document.getElementById('exUpload'),files=Array.from(input.files||[]);if(!files.length){notice('กรุณาเลือกเอกสาร');return;}if(files.some(function(f){return f.size>1024*1024||!/^\.(pdf|png|jpe?g|docx?|xlsx?)$/i.test('.'+f.name.split('.').pop());})){notice('รองรับ PDF, รูปภาพ, Word, Excel ไม่เกิน 1 MB ต่อไฟล์');return;}Promise.all(files.map(function(f){return new Promise(function(resolve,reject){var reader=new FileReader();reader.onload=function(){resolve({name:f.name,type:f.type,size:f.size,data:reader.result});};reader.onerror=reject;reader.readAsDataURL(f);});})).then(function(items){var before=r.files.slice();r.files=r.files.concat(items);if(!persist()){r.files=before;return;}if(selectedRecordId!==r.id)detail(r);refresh();notice('แนบเอกสาร '+items.length+' ไฟล์แล้ว');}).catch(function(){notice('อ่านไฟล์ไม่สำเร็จ');});}
  function bindActionTooltips(){
    if(actionTooltipBound)return;
    actionTooltipBound=true;
    var tooltip=null,anchor=null;
    function target(e){var button=e.target&&e.target.closest&&e.target.closest('.ex-row-actions .ex-icon[data-tooltip]');return button&&document.getElementById('fundTrackingPage').contains(button)?button:null;}
    function hide(){
      if(anchor){var ids=(anchor.getAttribute('aria-describedby')||'').split(/\s+/).filter(function(id){return id&&id!=='exActionTooltip';});if(ids.length)anchor.setAttribute('aria-describedby',ids.join(' '));else anchor.removeAttribute('aria-describedby');}
      anchor=null;if(tooltip)tooltip.hidden=true;
    }
    function show(button){
      if(!button||button.disabled)return;
      hide();if(!tooltip){tooltip=document.createElement('div');tooltip.id='exActionTooltip';tooltip.setAttribute('role','tooltip');tooltip.hidden=true;document.body.appendChild(tooltip);}
      anchor=button;tooltip.textContent=button.dataset.tooltip;tooltip.hidden=false;
      var ids=(button.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);ids.push(tooltip.id);button.setAttribute('aria-describedby',Array.from(new Set(ids)).join(' '));
      var rect=button.getBoundingClientRect(),tip=tooltip.getBoundingClientRect();
      var zoom=Number.parseFloat(getComputedStyle(document.documentElement).zoom)||1;
      if(zoom>10)zoom/=100;
      var left=Math.max(8,Math.min(rect.left+(rect.width-tip.width)/2,window.innerWidth-tip.width-8));
      var top=rect.top>=tip.height+12?rect.top-tip.height-8:rect.bottom+8;
      tooltip.style.left=left/zoom+'px';tooltip.style.top=Math.max(8,Math.min(top,window.innerHeight-tip.height-8))/zoom+'px';
    }
    document.addEventListener('pointerover',function(e){var button=target(e);if(button&&button!==anchor)show(button);});
    document.addEventListener('pointerout',function(e){var button=target(e);if(button&&button===anchor&&!button.contains(e.relatedTarget))hide();});
    document.addEventListener('focusin',function(e){var button=target(e);if(button)show(button);});
    document.addEventListener('focusout',function(e){if(target(e)===anchor)hide();});
    document.addEventListener('click',hide);
    document.addEventListener('scroll',hide,true);
    document.addEventListener('keydown',function(e){if(e.key==='Escape')hide();});
    window.addEventListener('resize',hide);
  }
  function bind(ctx){
    context=ctx;bindActionTooltips();
    document.addEventListener('click',function(e){if(e.target.closest('[data-ex]'))action(e);});
    document.addEventListener('submit',function(e){
      if(e.target.id==='exDashboardDateForm'){
        e.preventDefault();
        var fromDate=e.target.querySelector('#exDashboardFromDate'),toDate=e.target.querySelector('#exDashboardToDate');
        toDate.setCustomValidity('');
        if(fromDate.value>toDate.value){toDate.setCustomValidity('ถึงวันที่ต้องไม่ก่อนจากวันที่');toDate.reportValidity();return;}
        dashboardDateDraft={fromDate:fromDate.value,toDate:toDate.value};
        dashboardDateApplied=Object.assign({},dashboardDateDraft);
        refresh();
      }else if(e.target.id==='exMonitorSearchForm'){
        e.preventDefault();
        var from=e.target.querySelector('#exFromDate'),to=e.target.querySelector('#exToDate');
        if(from.value>to.value){to.setCustomValidity('ถึงวันที่ต้องไม่ก่อนจากวันที่');to.reportValidity();return;}
        to.setCustomValidity('');
        normalizeMonitorFilter(draftFilters);
        filters=Object.assign({},draftFilters,{statuses:draftFilters.statuses.slice(),page:1});
        refresh();
      }else if(e.target.id==='exSearchForm'){
        e.preventDefault();
        var f=e.target,q=f.elements.query.value.trim();searchQuery=q;
        if(!q){selectedClaim='';selectedCase='';searchError='กรุณากรอกเลขที่ CL / CC';refresh();return;}
        var matches=searchCases(q);
        selectedClaim=matches[0]?.id||'';
        selectedCase=matches.length===1?matches[0].cc:'';
        searchError=matches.length?'':'ไม่พบรายการเคลมที่ตรงกับเงื่อนไขหรืออยู่นอกสิทธิ์';
        formError='';
        refresh();
      }else if(e.target.id==='exRecordForm'){
        e.preventDefault();
        var f=e.target,r=selectedClaimCase(),editing=editingRecordId&&get(editingRecordId),raw=f.elements.amount.value,reason=f.elements.reason.value,reasonDetail=f.elements.reasonDetail&&f.elements.reasonDetail.value||'',notificationType=f.elements.notificationType&&f.elements.notificationType.value||'';
        if(editingRecordId&&(!editing||!canEdit(editing)||editing.claimId!==selectedClaim||editing.cc!==selectedCase)){formError='รายการนี้ไม่สามารถแก้ไขได้แล้ว';document.querySelector('#exRecordForm .ex-error').textContent=formError;return;}
        if(!r||!/^(?:\d+)(?:\.\d{1,2})?$/.test(raw)||Number(raw)<=0||!reasons.includes(reason)){
          formError='กรุณากรอกยอดเงินและสาเหตุการบันทึกส่วนเกินให้ถูกต้อง';
          document.querySelector('#exRecordForm .ex-error').textContent=formError;return;
        }
        if(reasonDetails[reason]&&!reasonDetails[reason].includes(reasonDetail)){formError='กรุณาเลือกรายละเอียดสาเหตุ';document.querySelector('#exRecordForm .ex-error').textContent=formError;return;}
        if(!notificationTypes.includes(notificationType)){formError='กรุณาเลือกประเภทการรับแจ้ง';document.querySelector('#exRecordForm .ex-error').textContent=formError;return;}
        if(!reasonDetails[reason])reasonDetail='';
        var ownerPayment=collectOwnerPayment(f);
        if(ownerPayment.error){formError=ownerPayment.error;document.querySelector('#exRecordForm .ex-error').textContent=formError;return;}
        var consent=consentValues(f);
        if(consent.error){formError=consent.error;document.querySelector('#exRecordForm .ex-error').textContent=formError;return;}
        var amount=Math.round(Number(raw)*100);
        if(!Number.isSafeInteger(amount)||amount>r.amountSatang){
          formError='ยอดเงินส่วนเกินต้องไม่เกินยอดเงินที่จ่าย';
          document.querySelector('#exRecordForm .ex-error').textContent=formError;return;
        }
        if(editing){
          var before={amountSatang:editing.amountSatang,notificationType:editing.notificationType,reason:editing.reason,reasonDetail:editing.reasonDetail,paymentType:editing.paymentType,paymentOther:editing.paymentOther,note:editing.note,owner:editing.owner,simpleOwnerPayment:editing.simpleOwnerPayment,factDetails:editing.factDetails,lineDescription:editing.lineDescription,treatmentPeriod:editing.treatmentPeriod,installmentCount:editing.installmentCount,installmentAmountSatang:editing.installmentAmountSatang,firstInstallment:editing.firstInstallment};
          Object.assign(editing,{amountSatang:amount,notificationType:notificationType,reason:reason,reasonDetail:reasonDetail,paymentType:ownerPayment.paymentType,paymentOther:ownerPayment.paymentOther,note:f.elements.note.value.trim(),owner:ownerPayment.owner,simpleOwnerPayment:true},consent);
          if(!persist()){Object.assign(editing,before);return;}
          editingRecordId='';entrySearchView=false;selectedClaim='';selectedCase='';searchQuery='';formError='';
          refresh();notice('แก้ไขรายการส่วนเกินแล้ว');return;
        }
        var recordedAt=bkk();
        var entry=Object.assign({id:root.ClaimAgentExcessReference.next(records,recordedAt),claimId:r.id,cc:r.cc||'CC'+r.id.slice(2),date:recordedAt,branch:r.branch,owner:ownerPayment.owner,createdBy:actor(),notificationType:notificationType,reason:reason,reasonDetail:reasonDetail,paymentType:ownerPayment.paymentType,paymentOther:ownerPayment.paymentOther,simpleOwnerPayment:true,note:f.elements.note.value.trim(),amountSatang:amount,status:'บันทึกแล้ว',files:[],requestedAt:'',requestedBy:'',approvedAt:'',approvedBy:'',cancelReason:'',canceledAt:'',canceledBy:''},consent);
        records.unshift(entry);
        if(!persist()){records.shift();return;}
        entrySearchView=false;selectedClaim='';selectedCase='';searchQuery='';searchError='';formError='';resetMonitorFilters();
        refresh();notice('บันทึกส่วนเกินแล้ว');
      }
    });
    document.addEventListener('input',function(e){if(e.target.id==='exQuery')draftFilters.query=e.target.value;});
    document.addEventListener('change',function(e){if(e.target.name==='paymentType'&&e.target.form&&e.target.form.id==='exRecordForm'){var other=e.target.form.querySelector('.ex-payment-other'),input=other.querySelector('input');other.hidden=e.target.value!=='อื่นๆ';input.disabled=other.hidden;input.required=!other.hidden;if(other.hidden)input.value='';return;}if(e.target.name==='reason'&&e.target.form&&e.target.form.id==='exRecordForm'){syncReasonDetail(e.target,e.target.form.elements.reasonDetail,document.getElementById('exReasonDetailWrap'));return;}if(e.target.id==='exApproveReason'){var detailWrap=document.getElementById('exApproveReasonDetailWrap');syncReasonDetail(e.target,document.getElementById('exApproveReasonDetail'),detailWrap);e.target.closest('label').classList.toggle('ex-approval-wide',detailWrap.hidden);return;}if(e.target.id==='exUpload'){var chosen=Array.from(e.target.files||[]),label=document.getElementById('exUploadSelection'),button=document.querySelector('#fundTrackingPage .ex-detail-page .ex-upload-submit, #fmModalRoot .ex-upload-submit');if(label)label.textContent=chosen.length===1?chosen[0].name:chosen.length>1?'เลือกแล้ว '+chosen.length+' ไฟล์: '+chosen.map(function(file){return file.name;}).join(', '):'ยังไม่ได้เลือกไฟล์';if(button)button.disabled=!chosen.length;return;}if(e.target.id==='exDashboardRange'&&['day','week','month','all','custom'].includes(e.target.value)){dashboardRange=e.target.value;refresh();return;}if(e.target.id==='exDashboardFromDate'||e.target.id==='exDashboardToDate'){dashboardDateDraft[e.target.id==='exDashboardFromDate'?'fromDate':'toDate']=e.target.value;document.getElementById('exDashboardToDate').setCustomValidity('');return;}if(e.target.id==='exFromDate'||e.target.id==='exToDate'){draftFilters[e.target.id==='exFromDate'?'fromDate':'toDate']=e.target.value;document.getElementById('exToDate').setCustomValidity('');return;}var map={exClaimType:'type',exOwner:'owner',exBranch:'branch'};if(map[e.target.id]){draftFilters[map[e.target.id]]=e.target.value;if(e.target.id==='exBranch'){var selectedOwner=person(draftFilters.owner);if(selectedOwner&&draftFilters.branch!=='all'&&selectedOwner.branch!==draftFilters.branch)draftFilters.owner='all';refresh();}}});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&currentDialog)close();});
  }
  function resetMonitorFilters(){filters=defaultMonitorFilters();draftFilters=Object.assign({},filters,{statuses:filters.statuses.slice()});}
  function resetView(){entrySearchView=false;selectedClaim='';selectedCase='';selectedRecordId='';editingRecordId='';searchQuery='';searchError='';formError='';dashboardRange='week';resetMonitorFilters();dashboardDateDraft={fromDate:filters.fromDate,toDate:filters.toDate};dashboardDateApplied=Object.assign({},dashboardDateDraft);}
  root.FMExcess={render:render,bind:bind,resetView:resetView,resetMonitorFilters:resetMonitorFilters,rangeText:rangeText,reasons:reasons,records:function(){return records;},transactionsForClaim:transactionsForClaim,displayDate:displayDate};
})(window);
