/* A4 excess form drawing, based on the supplied blank workbook and document layout.
   Source fields that are absent from the demo claim remain empty. */
(function (root) {
  'use strict';
  var FONT = '"TH Sarabun New", Sarabun, sans-serif';
  var ink = '#101820', blue = '#35a9e4', pale = '#c9ebf9';
  function bahtWords(value) {
    if (value === '' || value == null || !Number.isFinite(Number(value))) return '';
    var amount = Math.round(Number(value) * 100), whole = Math.floor(amount / 100), satang = amount % 100;
    var digits = ['ศูนย์','หนึ่ง','สอง','สาม','สี่','ห้า','หก','เจ็ด','แปด','เก้า'];
    var places = ['','สิบ','ร้อย','พัน','หมื่น','แสน'];
    function six(n) {
      if (!n) return '';
      var s = String(n), out = '';
      for (var i = 0; i < s.length; i++) {
        var d = Number(s[i]), place = s.length - i - 1;
        if (!d) continue;
        if (place === 1 && d === 1) out += 'สิบ';
        else if (place === 1 && d === 2) out += 'ยี่สิบ';
        else if (place === 0 && d === 1 && s.length > 1) out += 'เอ็ด';
        else out += digits[d] + places[place];
      }
      return out;
    }
    function all(n) { if (n < 1000000) return six(n); return all(Math.floor(n / 1000000)) + 'ล้าน' + six(n % 1000000); }
    return (whole ? all(whole) : digits[0]) + 'บาท' + (satang ? six(satang) + 'สตางค์' : 'ถ้วน');
  }
  async function draw(record) {
    await document.fonts.load('24px "TH Sarabun New"');
    await document.fonts.load('bold 26px "TH Sarabun New"');
    var logo = await new Promise(function(resolve,reject){
      var image = new Image();
      image.onload=function(){resolve(image);};
      image.onerror=function(){reject(new Error('โหลดโลโก้สยามสไมล์ไม่สำเร็จ'));};
      image.src=root.FMExcessLogo;
    });
    var canvas = document.createElement('canvas'); canvas.width = 1240; canvas.height = 1754;
    var g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,1240,1754);
    g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 1.4;
    function txt(s,x,y,size,weight,align,max,color) {
      g.font = (weight === 'bold' ? 'bold ' : '') + size + 'px ' + FONT;
      g.textAlign = align || 'left'; g.fillStyle = color || ink;
      g.fillText(String(s || ''),x,y,max); g.textAlign = 'left';
    }
    function rule(x1,y1,x2,y2,dotted) { g.beginPath(); g.setLineDash(dotted?[2,3]:[]); g.moveTo(x1,y1); g.lineTo(x2,y2); g.stroke(); g.setLineDash([]); }
    function bar(label,y) { g.fillStyle=pale;g.fillRect(32,y,1176,42);txt(label,38,y+29,26,'bold'); }
    function field(label,value,y,end) { txt(label,52,y,25);txt(':',310,y,25);txt(value || '',330,y,25,'',undefined,(end||760)-330);rule(328,y+5,end||760,y+5,true); }
    function wrap(s,x,y,width,size,lineHeight,maxLines) {
      var text=String(s||''); if(!text)return;
      g.font=size+'px '+FONT;var words=Array.from(text),line='',lines=0;
      words.forEach(function(ch){if(g.measureText(line+ch).width>width&&line){txt(line,x,y+lines*lineHeight,size);line=ch;lines++;}else line+=ch;});
      if(line&&lines<maxLines)txt(line,x,y+lines*lineHeight,size);
    }
    // Use the supplied Siam Smile logo in the form header.
    g.fillStyle=blue;g.fillRect(32,32,1176,100);g.fillStyle='#fff';g.fillRect(42,38,94,88);
    g.drawImage(logo,45,38,88,88);
    txt('ใบแจ้งความประสงค์ และยินยอมให้หักค่าสินไหมทดแทน กรณีไม่สามารถให้ความคุ้มครองได้',668,78,29,'bold','center',1050,'#fff');
    txt('(ส่วนเกินสินไหมทดแทน)',668,111,29,'bold','center',undefined,'#fff');g.strokeStyle=blue;g.lineWidth=3;rule(32,136,1208,136);g.strokeStyle=ink;g.lineWidth=1.4;
    bar('ข้อมูลสินไหมทดแทน',145);
    field('เลขที่สินไหมฯ (CL)',record.cl,213,750);
    field('เลขที่รายการสินไหมฯ (CC)',record.cc,245,750);
    field('เลขที่การจ่ายสินไหมฯ',record.paymentRef,277,750);
    // The document-set reference is not part of this form; close its former row.
    g.translate(0,-32);
    field('ชื่อ สกุล ผู้เอาประกันภัย',record.insured,341,750);
    field('โรงเรียน (กรณี PA นักเรียน)',record.school,373,750);
    txt('สาเหตุที่จ่าย',52,407,25);txt(':',310,407,25);rule(328,414,1165,414,true);rule(328,447,1165,447,true);wrap(record.paymentReason,330,408,825,24,30,2);
    txt('สาเหตุที่บันทึกส่วนเกิน',52,477,25);txt(':',310,477,25);rule(328,484,1165,484,true);rule(328,517,1165,517,true);wrap(record.excessReason,330,478,825,24,30,2);
    txt('จำนวนเงินส่วนเกิน',52,552,25);txt(':',310,552,25);txt(record.amount !== '' ? Number(record.amount).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}) : '',330,552,25);rule(328,559,570,559,true);txt('บาท',580,552,25);txt('(',635,552,25);txt(record.amount !== '' ? bahtWords(record.amount) : '',650,552,24,'',undefined,470);txt(')',1145,552,25);rule(650,559,1135,559,true);
    // Two approver columns, each kept blank where the claim source has no value.
    g.fillStyle=pale;g.fillRect(32,575,1176,42);txt('ผู้อนุมัติจ่ายเงินค่าสินไหมทดแทน',320,604,25,'bold','center');txt('ผู้อนุมัติการสอบทานรายการค่าสินไหมทดแทน',910,604,25,'bold','center');
    [['รหัสพนักงาน','code'],['ชื่อ สกุล พนักงาน','name'],['ตำแหน่ง','position'],['สาขา','branch']].forEach(function(item,i){var y=647+i*43;txt(item[0],63,y,23);txt(':',279,y,23);txt((record.approver||{})[item[1]]||'',297,y,23,'',undefined,245);rule(295,y+6,550,y+6,true);txt(item[0],628,y,23);txt(':',856,y,23);txt((record.reviewer||{})[item[1]]||'',875,y,23,'',undefined,270);rule(873,y+6,1165,y+6,true);});
    bar('ประเภทการตั้งหนี้',817);
    txt(record.debtType||'',260,846,22,'bold',undefined,410);
    txt('ประเภทการชำระ: '+(record.paymentType||''),685,846,22,'bold',undefined,500);
    // Four grouped headers and all fourteen workbook columns.
    var left=45,top=870,widths=[80,250,51,51,51,51,51,51,89,98,60,89,175];
    var x=[left];widths.forEach(function(w){x.push(x[x.length-1]+w);});var right=x[x.length-1];
    g.strokeStyle='#172028';g.lineWidth=1.3;g.strokeRect(left,top,right-left,350);rule(left,top+43,right,top+43);rule(left,top+135,right,top+135);
    [2,4,9].forEach(function(i){rule(x[i],top,x[i],top+43);});
    for(var j=1;j<x.length-1;j++)rule(x[j],top+43,x[j],top+350);
    for(var k=1;k<=7;k++)rule(left,top+135+k*30.7,right,top+135+k*30.7);
    txt('ผู้รับผิดชอบ',(x[0]+x[2])/2,top+29,22,'bold','center');
    txt('สถานะผู้รับผิดชอบ',(x[2]+x[4])/2,top+29,18,'bold','center',x[4]-x[2]-4);
    txt('ประเภทการชำระ',(x[4]+x[9])/2,top+29,22,'bold','center');
    txt('จำนวนเงิน งวดชำระ',(x[9]+x[13])/2,top+29,22,'bold','center');
    var headers=[['รหัส','พนักงาน'],['ชื่อ - สกุล / สาขา'],['ผู้ทำ','ผิด'],['ร่วม','รับผิดชอบ'],['แต้ม','(ส่วนตัว)'],['เงิน','เดือน'],['โบนัส','สาขา'],['แต้ม','สาขา'],['ผลประกอบ','การสาขา'],['จำนวนเงิน/แต้ม'],['จำนวน','งวด'],['งวดละ','(แต้ม/บาท)'],['ลงชื่อรับรอง']];
    // The source has thirteen visible subdivisions beneath the grouped header.
    var headerXs=[0,1,2,3,4,5,6,7,8,9,10,11,12];
    headers.forEach(function(parts,i){var col=headerXs[i],cx=(x[col]+x[col+1])/2;parts.forEach(function(t,z){txt(t,cx,top+85+(z-(parts.length-1)/2)*21,Math.min(20,widths[col]>70?20:18),'bold','center',widths[col]-5);});});
    if(record.owner){txt(record.owner.employeeCode||'',x[0]+4,top+158,19,'',undefined,widths[0]-6);txt((record.owner.name||'')+(record.owner.branch?' / '+record.owner.branch:''),x[1]+5,top+158,20,'',undefined,widths[1]-9);}
    if(record.amount!=='')txt(Number(record.amount).toLocaleString('en-US',{minimumFractionDigits:2}),x[9]+4,top+158,20,'',undefined,widths[9]-8);
    g.strokeStyle=ink;
    bar('หมายเหตุ :',1234);
    txt('1. ให้เป็นไปตามประกาศเงื่อนไขการเบิกสินไหมส่วนเกิน ฉบับที่ ปก.กต.2563/012',52,1297,23);
    txt('2. โปรดทำเครื่องหมาย ☑ สถานะผู้รับผิดชอบ ประเภทการชำระให้ถูกต้อง',52,1328,23);
    txt('3. โปรดระบุรายละเอียด จำนวนเงินและงวดชำระให้ถูกต้อง และลงชื่อรับรองให้ความยินยอม',52,1359,23);
    if(record.note)wrap('หมายเหตุเพิ่มเติม: '+record.note,52,1390,1120,21,25,2);
    var signatures=['พนักงานผู้รับผิดชอบ','พนักงานผู้รับผิดชอบ','พนักงานผู้รับผิดชอบ','หัวหน้าสายงาน','ผู้บริหารสาขา','ประธานสาขา'];
    signatures.forEach(function(name,i){var col=i%3,row=Math.floor(i/3),sx=62+col*390,sy=1460+row*150;txt('ลงชื่อ ........................................',sx,sy,21);txt('(                                      )',sx+15,sy+29,20);txt(name,sx+150,sy+57,21,'bold','center');txt('วันที่ ................................ 25........',sx,sy+86,20);});
    return canvas;
  }
  root.FMExcessForm=Object.freeze({draw:draw,bahtWords:bahtWords});
})(window);
