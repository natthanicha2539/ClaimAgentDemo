'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(pathToFileURL(path.resolve(__dirname, 'index.html')).href);
    const branchTable = page.locator('.fm-card').filter({ has: page.getByRole('heading', { name: 'ยอดคงค้างรายสาขา' }) }).locator('table');
    const ownerTable = page.locator('.fm-card').filter({ has: page.getByRole('heading', { name: 'สรุปคงค้างตามพนักงาน' }) }).locator('table');
    assert.equal(await page.locator('#fmSearch').count(), 0);
    assert.deepEqual(await page.locator('#fmDateRange option').evaluateAll(options => options.map(option => option.value)), ['day','week','month']);
    assert.equal(await page.locator('#fmDateRange').inputValue(), 'day');
    assert.equal(await page.locator('#fundTrackingMenu .fm-nav-item').count(), 4);
    assert.equal(await page.locator('#fundTrackingMenu .fm-nav-item').filter({ hasText: 'Dashboard เคลม' }).count(), 0);
    assert.equal(await branchTable.locator('thead th').count(), 8);
    assert.equal((await branchTable.locator('tfoot th').nth(1).innerText()).trim(), '2');
    assert.equal((await branchTable.locator('tfoot th').nth(2).innerText()).trim(), '50,500.00');
    await page.locator('#fmType').selectOption('customer');
    assert.equal(await page.locator('.fm-kpi.hospital').count(), 1);
    await page.locator('[data-search]').click();
    assert.equal(await page.locator('.fm-kpi.hospital').count(), 0);
    assert.equal(await branchTable.locator('thead th').count(), 6);
    assert.equal((await branchTable.locator('tfoot th').nth(1).innerText()).trim(), '1');
    assert.equal((await branchTable.locator('tfoot th').nth(2).innerText()).trim(), '8,500.00');
    await page.locator('#fmType').selectOption('all');
    await page.locator('[data-search]').click();
    assert.equal((await branchTable.locator('tfoot th').nth(1).innerText()).trim(), '2');
    assert.equal((await branchTable.locator('tfoot th').nth(2).innerText()).trim(), '50,500.00');
    await page.locator('#fmBranch').selectOption('กรุงเทพมหานคร');
    assert.equal(await ownerTable.count(), 0);
    await page.locator('[data-search]').click();
    assert.equal(await ownerTable.locator('tbody tr').count(), 2);
    assert.equal((await ownerTable.locator('tfoot th').nth(1).innerText()).trim(), '1');
    await page.locator('[data-clear-filters]').click();
    await page.locator('#fmPerson').selectOption('U003');
    assert.equal(await ownerTable.count(), 0);
    await page.locator('[data-search]').click();
    assert.equal(await ownerTable.locator('tbody tr').count(), 1);
    assert.match(await ownerTable.locator('tbody tr').innerText(), /EMP003/);
    await page.locator('[data-clear-filters]').click();
    for (const [range, expected] of [['week','1'],['month','2']]) {
      await page.locator('#fmDateRange').selectOption(range);
      await page.locator('[data-search]').click();
      assert.equal((await page.locator('.fm-kpi.hospital .fm-pair b').first().innerText()).trim(), expected);
    }
    await page.locator('[data-clear-filters]').click();
    assert.equal(await page.locator('#fmDateRange').inputValue(), 'day');
    for (const account of ['supervisor-napa','manager-napa']) {
      await page.locator('#fmDemoAccount').selectOption(account);
      assert.equal(await ownerTable.locator('tbody tr').count(), 2);
      assert.match(await ownerTable.locator('tbody').innerText(), /EMP001[\s\S]*EMP002/);
      assert.equal(await branchTable.count(), 0);
      await page.locator('#fmPerson').selectOption('U002');
      assert.equal(await ownerTable.locator('tbody tr').count(), 2);
      await page.locator('[data-search]').click();
      assert.equal(await ownerTable.locator('tbody tr').count(), 1);
      assert.match(await ownerTable.locator('tbody').innerText(), /EMP002/);
    }
    await page.locator('#fmDemoAccount').selectOption('user-napa');
    assert.equal(await ownerTable.count(), 0);
    assert.equal(await page.getByRole('heading', { name: 'รายการเคลมของฉัน' }).count(), 1);
    assert.deepEqual(errors, []);
    console.log('All-branches range, claim type, menu, and employee summary passed');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
