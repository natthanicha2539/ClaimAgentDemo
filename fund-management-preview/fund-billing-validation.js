/* ตั้งเบิกกองทุน: pure demo business rules and XLSX export. Amounts are satang. */
(function(root){
  'use strict';
  function satang(value){var n=Number(value);return Number.isFinite(n)?Math.max(0,Math.round(n)):0;}
  function snapshot(row,entry){
    entry=entry||{};
    var transfer=satang(row.latestTransferSatang??row.amountSatang);
    var billed=satang(entry.billedSatang??(entry.status==='ตั้งเบิกแล้ว'?row.amountSatang:0));
    var inFlight=satang(row.inFlightBillingSatang)+satang(entry.inFlightSatang);
    return {transfer:transfer,billed:billed,inFlight:inFlight,outstanding:Math.max(0,transfer-billed-inFlight),
      approved:satang(row.billingApprovedSatang??row.approvedSatang),claimStatus:row.claimStatus,
      paAppStatus:row.paAppStatus,cancelled:row.cancelled===true||row.claimStatus==='ยกเลิก',
      refundStatus:row.refundStatus,attachments:row.attachments,insuranceStatus:row.insuranceStatus};
  }
  function eligible(row,entry){var s=snapshot(row,entry);return row.payment==='paid'&&s.claimStatus==='อนุมัติ'&&s.outstanding>0;}
  function validate(row,entry){
    var s=snapshot(row,entry),reasons=[];
    if(s.approved!==s.transfer)reasons.push('ยอดอนุมัติไม่ตรงกับยอดเงินโอน');
    if(row.productCode==='PA'&&s.paAppStatus!=='อนุมัติกรมธรรม์')reasons.push('สถานะกรมธรรม์ PA ไม่ถูกต้อง');
    if(s.cancelled)reasons.push('รายการเคลมถูกยกเลิก');
    if(s.refundStatus==='คืนเงิน')reasons.push('รายการอยู่ในสถานะคืนเงิน');
    if(!Array.isArray(s.attachments)||s.attachments.length===0)reasons.push('ไม่พบเอกสารแนบ');
    if(s.insuranceStatus==='รออนุมัติ')reasons.push('บริษัทประกันอยู่ระหว่างรออนุมัติ');
    return {id:row.id,caseNo:row.cc||row.id,insuredName:row.insuredName||'',type:row.type==='hospital'?'เคลมโรงพยาบาล':'เคลมลูกค้า',amountSatang:s.outstanding,reasons:reasons,passed:reasons.length===0};
  }
  function validateGroup(rows,ledger){var items=rows.map(function(row){return validate(row,ledger[row.id]);});return {items:items,total:items.length,failed:items.filter(function(item){return !item.passed;}).length};}
  function xml(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c];});}
  function xlsxBlob(items){
    var labels=['เลขที่ Case','ชื่อผู้เอาประกัน','ประเภทเคลม','ยอดรอตั้งเบิก (บาท)','สาเหตุที่ไม่ผ่าน'];
    function cell(ref,value,numeric){return numeric?'<c r="'+ref+'" s="1"><v>'+(satang(value)/100).toFixed(2)+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t>'+xml(value)+'</t></is></c>';}
    var lines=['<row r="1">'+labels.map(function(label,i){return cell('ABCDE'[i]+'1',label,false);}).join('')+'</row>'];
    items.filter(function(item){return !item.passed;}).forEach(function(item,i){var row=i+2,values=[item.caseNo,item.insuredName,item.type,item.amountSatang,item.reasons.join('; ')];lines.push('<row r="'+row+'">'+values.map(function(value,j){return cell('ABCDE'[j]+row,value,j===3);}).join('')+'</row>');});
    var files={
      '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
      '_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="ไม่ผ่าน" sheetId="1" r:id="rId1"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
      'xl/styles.xml':'<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Sarabun"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf fontId="0" fillId="0" borderId="0" xfId="0"/><xf fontId="0" fillId="0" borderId="0" numFmtId="4" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>',
      'xl/worksheets/sheet1.xml':'<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+lines.join('')+'</sheetData></worksheet>'
    };
    var encoder=new TextEncoder(),parts=[],directory=[],offset=0;
    function crc(bytes){var c=0xffffffff;bytes.forEach(function(byte){c^=byte;for(var i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);});return(c^0xffffffff)>>>0;}
    function u16(view,index,value){view.setUint16(index,value,true);}function u32(view,index,value){view.setUint32(index,value,true);}
    Object.keys(files).forEach(function(path){var name=encoder.encode(path),data=encoder.encode(files[path]),check=crc(data),local=new Uint8Array(30+name.length),view=new DataView(local.buffer);u32(view,0,0x04034b50);u16(view,4,20);u16(view,6,0x0800);u32(view,14,check);u32(view,18,data.length);u32(view,22,data.length);u16(view,26,name.length);local.set(name,30);parts.push(local,data);var dir=new Uint8Array(46+name.length),d=new DataView(dir.buffer);u32(d,0,0x02014b50);u16(d,4,20);u16(d,6,20);u16(d,8,0x0800);u32(d,16,check);u32(d,20,data.length);u32(d,24,data.length);u16(d,28,name.length);u32(d,42,offset);dir.set(name,46);directory.push(dir);offset+=local.length+data.length;});
    var size=directory.reduce(function(n,part){return n+part.length;},0),tail=new Uint8Array(22),end=new DataView(tail.buffer);u32(end,0,0x06054b50);u16(end,8,directory.length);u16(end,10,directory.length);u32(end,12,size);u32(end,16,offset);return new Blob(parts.concat(directory,[tail]),{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  root.FMFundBillingValidation={snapshot:snapshot,eligible:eligible,validate:validate,validateGroup:validateGroup,xlsxBlob:xlsxBlob};
})(window);
