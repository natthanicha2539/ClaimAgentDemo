/* แจ้งเคลม PH: ตัวอย่างคำค้นในหน้า Demo */
(function () {
  'use strict';

  const byId = id => document.getElementById(id);
  const panel = byId('claimPhDemoExamples');
  const buttons = byId('claimPhDemoButtons');
  if (!panel || !buttons) return;

  function getSamples() {
    if (typeof claimMonitorRows === 'undefined') return [];
    const phRows = claimMonitorRows.filter(row => row.product === 'PH');
    const idRow = phRows.find(row => row.appId === '003067' && row.idCard);
    const appRow = phRows.find(row => row.appId === '012345');
    const nameRow = phRows.find(row => row.appId === '003067' && row.claimHistory?.length);
    return [
      { label: 'เลขบัตรประชาชน', type: 'เลขบัตรประชาชนผู้เอาประกัน/Passport', row: idRow, value: idRow?.idCard },
      { label: 'AppID', type: 'AppID', row: appRow, value: appRow?.appId },
      { label: 'ชื่อ - นามสกุล', type: 'ชื่อ - นามสกุล ผู้เอาประกัน', row: nameRow, value: nameRow?.name }
    ].filter(sample => sample.row && sample.value);
  }

  function render() {
    buttons.replaceChildren();
    getSamples().forEach(sample => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'claim-ph-demo-button';
      button.dataset.searchType = sample.type;
      button.dataset.searchValue = sample.value;
      const label = document.createElement('span');
      label.className = 'claim-ph-demo-type';
      label.textContent = sample.label;
      const value = document.createElement('strong');
      value.className = 'claim-ph-demo-value';
      value.textContent = sample.value;
      const name = document.createElement('small');
      name.textContent = sample.row.name;
      button.append(label, value, name);
      buttons.append(button);
    });
    panel.hidden = document.documentElement.dataset.claimAgentMode !== 'demo'
      || byId('claimContextProduct')?.value !== 'PH'
      || byId('claimMonitorPage')?.dataset.entryMode !== 'customer'
      || !buttons.childElementCount;
  }

  buttons.addEventListener('click', event => {
    const button = event.target.closest('button[data-search-type]');
    if (!button || panel.hidden || byId('claimContextProduct')?.value !== 'PH') return;
    const type = byId('claimSearchType');
    const keyword = byId('claimKeyword');
    const form = byId('claimSearchForm');
    if (!type || !keyword || !form) return;
    type.value = button.dataset.searchType;
    type.dispatchEvent(new Event('change', { bubbles: true }));
    keyword.value = button.dataset.searchValue;
    keyword.dispatchEvent(new Event('input', { bubbles: true }));
    if (typeof form.requestSubmit === 'function') form.requestSubmit();
    else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });

  byId('claimContextProduct')?.addEventListener('change', render);
  render();
})();
