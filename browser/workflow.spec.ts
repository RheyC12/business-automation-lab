import {test,expect} from '@playwright/test';

test('dashboard validates workflows, deduplicates, retries, replays and adapts to mobile',async({page})=>{
  await page.goto('/');
  await page.getByRole('button',{name:/Run workflow/}).click();
  await expect(page.locator('#resultHeading')).toContainText('completed');
  await expect(page.locator('#records')).toContainText('Northstar Robotics');
  await expect(page.locator('#notifications')).toContainText('maya@example.test');
  await expect(page.locator('#timeline')).toContainText('simulated CRM write');
  await page.screenshot({path:'screenshots/dashboard.png',fullPage:true});
  await page.getByRole('button',{name:/Run workflow/}).click();
  await expect(page.locator('#resultBadge')).toHaveText('DUPLICATE');
  await page.locator('#company').fill('Conflicting Synthetic Company');
  await page.getByRole('button',{name:/Run workflow/}).click();
  await expect(page.locator('#resultBadge')).toHaveText('CONFLICT');

  await page.getByRole('button',{name:/Meeting assistant/}).click();
  await page.getByRole('button',{name:/Run workflow/}).click();
  await expect(page.locator('#timeline')).toContainText('passed validation');
  await page.getByRole('button',{name:/Customer support/}).click();
  await page.locator('#message').fill('Please help me with lunar logistics availability.');
  await page.getByRole('button',{name:/Run workflow/}).click();
  await expect(page.locator('#output')).toContainText('"escalated": true');

  await page.getByRole('button',{name:/Failure recovery/}).click();
  await page.locator('#scenario').selectOption('replay-once');
  await page.getByRole('button',{name:/Run workflow/}).click();
  await expect(page.locator('#resultBadge')).toHaveText('FAILED');
  await expect(page.locator('#timeline')).toContainText('scheduled delay');
  await expect(page.locator('#output')).toContainText('"attempts": 3');
  await page.getByRole('button',{name:'Replay'}).click();
  await expect(page.locator('#resultBadge')).toHaveText('RECOVERED');
  await expect.poll(async()=>await (await page.request.get('/api/failed_jobs')).json()).toHaveLength(0);
  await page.reload();
  await expect(page.locator('#records')).toContainText('Northstar Robotics');
  await expect(page.locator('#notifications')).toContainText('maya@example.test');
  await page.locator('.historyview').first().click();
  await expect(page.locator('#resultHeading')).toContainText('Execution detail');
  await expect(page.locator('#replayPanel')).toBeVisible();
  await expect(page.locator('#replays')).toContainText('success');

  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:'screenshots/dashboard-mobile.png',fullPage:true});
  const columns=await page.locator('.panel').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(1);
  await expect(page.getByRole('button',{name:/Run workflow/})).toBeVisible();
});
