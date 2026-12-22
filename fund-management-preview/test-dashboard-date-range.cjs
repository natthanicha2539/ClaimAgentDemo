'use strict';
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' });
  try {
    for (const [view, expected] of [
      ['customer_dashboard', { day: 1, week: 3, month: 4, all: 5 }],
      ['hospital_dashboard', { day: 1, week: 3, month: 5, all: 5 }]
    ]) {
      const page = await browser.newPage();
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.goto(pathToFileURL(path.resolve(__dirname, 'index.html')).href + '?account=fund&view=' + view);
      assert.equal(await page.locator('.fm-detail-tab').count(), 0);
      assert.equal(await page.locator('[data-reset]').count(), 0);
      assert.equal(await page.locator('#fmSearch').count(), 0);
      assert.equal(await page.locator('[data-search]').count(), 1);
      assert.equal(await page.locator('[data-clear-filters]').count(), 1);
      assert.equal(await page.locator('#fmDateRange').inputValue(), 'day');
      async function paidCount() { return Number(await page.locator('.fm-kpi.success .fm-pair b').first().innerText()); }
      assert.equal(await paidCount(), expected.day);
      for (const range of ['week', 'month', 'all']) {
        const before = await paidCount();
        await page.locator('#fmDateRange').selectOption(range);
        assert.equal(await paidCount(), before);
        await page.locator('[data-search]').click();
        assert.equal(await paidCount(), expected[range]);
        if (view === 'hospital_dashboard') assert.equal(Number(await page.locator('.fm-kpi.hospital .fm-pair b').first().innerText()), range === 'all' ? 2 : 0);
      }
      await page.locator('[data-clear-filters]').click();
      assert.equal(await page.locator('#fmDateRange').inputValue(), 'day');
      assert.equal(await paidCount(), expected.day);
      assert.deepEqual(errors, []);
      await page.close();
    }
    const branchPage = await browser.newPage();
    await branchPage.goto(pathToFileURL(path.resolve(__dirname, 'index.html')).href + '?account=user-napa&view=customer_dashboard');
    assert.equal(await branchPage.locator('.fm-detail-tab').count(), 4);
    assert.equal(await branchPage.locator('#fmSearch').count(), 0);
    await branchPage.close();
    console.log('Customer and hospital dashboard date ranges and redundant tabs passed');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
