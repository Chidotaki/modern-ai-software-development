import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve, extname } from 'node:path';

// Serve the production bundle in the same process as the browser test.
const root = resolve('dist');
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/favicon.ico') { res.writeHead(204).end(); return; }
    const file = extname(pathname) ? resolve(root, `.${pathname}`) : resolve(root, 'index.html');
    if (!file.startsWith(root + '/') && !file.startsWith(root + '\\')) { res.writeHead(403).end(); return; }
    const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[extname(file)] || 'application/octet-stream';
    const bytes = await readFile(file);
    res.writeHead(200, { 'Content-Type': type }).end(bytes);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

// Isolated browser context: never changes the presenter's saved demo data.
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1600, height: 1100 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
const base = process.env.NEXOFLOW_URL || `http://127.0.0.1:${server.address().port}`;
const steps = [];
const pass = message => { steps.push(message); console.log(`PASS ${message}`); };
const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('nexoflow-pm-demo-v1')).state);
const snapshot = async () => { const s = await state(); return { tasks: s.tasks, projects: s.projects, undoStack: s.undoStack, redoStack: s.redoStack }; };
const go = async path => { await page.goto(base + path); await page.locator('main').waitFor(); };
const shot = async name => { await page.screenshot({ path: `screenshots/${name}.png`, fullPage: true, animations: 'disabled' }); };
const visible = async locator => { await locator.waitFor({ state: 'visible' }); };
const absent = async locator => assert.equal(await locator.count(), 0);
const rowText = async (code) => page.locator('tr').filter({ hasText: code }).first().innerText();
await mkdir('screenshots', { recursive: true });
try {
  await go('/dashboard');
  await page.getByRole('button', { name: 'Thành viên', exact: true }).click();
  const original = await snapshot();
  const initial = await state();
  const parents = new Set(initial.tasks.map(t => t.parentId).filter(Boolean));
  for (const user of initial.users) {
    await page.getByTestId('member-perspective-user-select').selectOption(user.id);
    const own = initial.tasks.filter(t => t.assigneeId === user.id && !t.isMilestone && !parents.has(t.id) && !['completed', 'cancelled'].includes(t.status));
    const expected = {
      active: own,
      overdue: own.filter(t => t.dueDate < '2026-11-07'),
      blocked: own.filter(t => t.status === 'blocked'),
      upcoming: own.filter(t => t.dueDate >= '2026-11-07' && t.dueDate <= '2026-11-14'),
    };
    for (const [filter, list] of Object.entries(expected)) {
      assert.equal(await page.getByTestId(`member-count-${filter}`).innerText(), String(list.length));
      await page.getByTestId(`member-kpi-${filter}`).click();
      const ids = await page.getByTestId('kpi-drilldown').locator('[data-testid^="kpi-task-"]').evaluateAll(nodes => nodes.map(n => n.dataset.testid.slice('kpi-task-'.length)));
      assert.deepEqual(ids.sort(), list.map(t => t.id).sort());
      for (const task of list) await visible(page.getByLabel(`Đổi trạng thái ${task.code}`, { exact: true }));
    }
    await absent(page.getByTestId('smart-impact-preview-panel'));
    await absent(page.getByTestId('action-center-undo-btn'));
    await absent(page.getByRole('button', { name: /Toàn bộ Danh mục/ }));
    await absent(page.getByRole('heading', { name: 'Tổng hợp Khối lượng Theo Nhân sự' }));
    await absent(page.getByRole('heading', { name: /Tình trạng Sức khỏe/ }));
    const issueIds = await page.locator('[data-testid^="member-status-select-"]').evaluateAll(nodes => nodes.map(n => n.dataset.testid.slice('member-status-select-'.length)));
    assert.ok(issueIds.every(id => initial.tasks.find(t => t.id === id)?.assigneeId === user.id));
  }
  pass('All 8 members: four KPI counts, exact drilldown task IDs, personal Action Center and no manager controls');
  await page.getByTestId('member-perspective-user-select').selectOption('u-lan');
  await page.getByTestId('member-kpi-active').click();
  await page.getByLabel('Đổi trạng thái MKT-204', { exact: true }).selectOption('review');
  assert.equal((await state()).tasks.find(t => t.id === 't-mkt-4').status, 'review');
  assert.deepEqual((await state()).tasks.filter(t => t.assigneeId !== 'u-lan'), initial.tasks.filter(t => t.assigneeId !== 'u-lan'));
  await page.getByLabel('Đổi trạng thái MKT-204', { exact: true }).selectOption('in_progress');
  await page.getByTestId('member-perspective-user-select').selectOption('u-binh');
  await absent(page.getByTestId('kpi-drilldown'));
  await page.getByTestId('member-kpi-active').click();
  await absent(page.getByLabel('Đổi trạng thái MKT-204', { exact: true }));
  pass('Own status updates, unchanged foreign tasks, stale drilldown cleared on selected-member switch');
  // Restore fixture in this isolated context after the status interaction.
  await page.evaluate(original => {
    const saved = JSON.parse(localStorage.getItem('nexoflow-pm-demo-v1'));
    Object.assign(saved.state, original, { currentUserId: 'u-lan' });
    localStorage.setItem('nexoflow-pm-demo-v1', JSON.stringify(saved));
  }, original);
  await page.reload();
  await shot('08-dashboard-member-role');
  await page.getByTestId('member-kpi-upcoming').click();
  await shot('22-member-upcoming-drilldown');
  await page.getByTestId('member-perspective-user-select').selectOption('u-binh');
  if (await page.getByTestId('toggle-all-issues-btn').count()) await page.getByTestId('toggle-all-issues-btn').click();
  const dueCard = page.locator('[data-testid^="action-issue-card-issue-personal-"]').filter({ hasText: 'Thiết lập cấu trúc chiến dịch Paid Ads' });
  await visible(dueCard);
  assert.ok((await dueCard.innerText()).includes('Sắp đến hạn'));
  assert.ok(!(await dueCard.innerText()).includes('Quá hạn'));
  await shot('23-member-due-soon-category');
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  await shot('24-member-mobile');
  await page.setViewportSize({ width: 1600, height: 1100 });
  pass('Due 08/11 is labeled Sắp đến hạn; member desktop and 390px layout captured without horizontal overflow');

  await page.getByTestId('switch-to-manager-btn').click();
  await visible(page.getByRole('button', { name: /Toàn bộ Danh mục/ }));
  await visible(page.getByRole('heading', { name: 'Tổng hợp Khối lượng Theo Nhân sự' }));
  await visible(page.getByTestId('action-center-undo-btn'));
  await shot('07-dashboard-portfolio');
  await page.getByRole('button', { name: /Theo Dự án/ }).click();
  await page.getByLabel('Chọn dự án xem tổng quan').selectOption('proj-web');
  await page.getByRole('button', { name: 'Thành viên', exact: true }).click();
  assert.equal(await page.getByTestId('member-count-active').innerText(), String(initial.tasks.filter(t => t.assigneeId === 'u-lan' && !t.isMilestone && !parents.has(t.id) && !['completed', 'cancelled'].includes(t.status)).length));
  await page.getByTestId('switch-to-manager-btn').click();
  await page.getByRole('button', { name: /Toàn bộ Danh mục/ }).click();
  pass('Manager portfolio charts/KPIs/coordination retained; prior project scope does not leak into member view');

  const before = await snapshot();
  const openReschedule = async () => {
    await page.getByTestId('open-resolution-issue-overdue-t-web-3').click();
    if (!(await page.getByLabel('Ngày bắt đầu đề xuất').isVisible())) await page.getByTestId('toggle-deep-impact-details').click();
    await page.getByLabel('Ngày bắt đầu đề xuất').fill('2026-11-07');
    await page.getByLabel('Hạn hoàn thành đề xuất').fill('2026-11-15');
    await visible(page.getByTestId('milestone-impact-WEB-M2'));
  };
  await openReschedule();
  assert.deepEqual(await snapshot(), before);
  await page.getByTestId('cancel-reschedule-preview-btn').click();
  assert.deepEqual(await snapshot(), before);
  await openReschedule();
  await shot('20-smart-impact-preview-reschedule');
  await page.getByTestId('confirm-reschedule-preview-btn').click();
  const applied = await snapshot();
  assert.equal(applied.tasks.find(t => t.id === 't-web-3').dueDate, '2026-11-15');
  assert.equal(applied.tasks.find(t => t.id === 't-web-ms2').dueDate, '2026-12-06');
  assert.equal(applied.projects.find(p => p.id === 'proj-web').endDate, '2026-12-06');
  await page.getByTestId('action-center-undo-btn').click();
  assert.deepEqual((await snapshot()).tasks, before.tasks);
  assert.deepEqual((await snapshot()).projects, before.projects);
  await page.getByTestId('action-center-redo-btn').click();
  assert.deepEqual((await snapshot()).tasks, applied.tasks);
  assert.deepEqual((await snapshot()).projects, applied.projects);
  pass('Reschedule Preview/Cancel are mutation-free; Apply/Undo/Redo restore exact task/project values');

  // Read rendered values in all five modules after the same applied operation.
  assert.ok((await page.locator('tr').filter({ hasText: '[WEB-01]' }).innerText()).includes('06/12/2026'));
  await go('/projects?view=list');
  assert.ok((await rowText('WEB-103')).includes('15/11/2026'));
  await shot('25-v5-projects-synced');
  await go('/reports');
  await page.getByLabel('Chọn dự án báo cáo').selectOption('proj-web');
  assert.ok((await rowText('WEB-103')).includes('15/11/2026'));
  assert.ok((await page.locator('main').innerText()).includes('06/12/2026'));
  await shot('26-v5-reports-synced');
  await go('/roadmap');
  const titles = await page.locator('[title]').evaluateAll(nodes => nodes.map(n => n.title));
  assert.ok(titles.some(t => t.includes('Thời gian:') && t.includes('06/12/2026')));
  assert.ok(titles.some(t => t.includes('Cột mốc:') && t.includes('06/12/2026')));
  await shot('27-v5-roadmap-synced');
  await go('/workload');
  const tuanRow = page.locator('tr').filter({ hasText: 'Hoàng Anh Tuấn' });
  assert.equal((await tuanRow.locator('td').nth(2).innerText()).trim(), '0h');
  await page.getByTitle('Tuần kế tiếp', { exact: true }).click();
  await tuanRow.click();
  await visible(page.getByRole('button', { name: 'Xây dựng Microservice Giỏ hàng & Đồng bộ Tồn kho Thời gian thực', exact: true }));
  assert.ok((await page.locator('main').innerText()).includes('Lịch: 07/11 – 15/11'));
  await shot('28-v5-workload-synced');
  pass('Shared schedule data rendered in Dashboard, Projects, Reports, Roadmap and Workload');

  await go('/dashboard');
  await page.getByTestId('action-center-undo-btn').click();
  assert.deepEqual((await snapshot()).tasks, before.tasks);
  if (await page.getByTestId('toggle-all-issues-btn').count()) await page.getByTestId('toggle-all-issues-btn').click();
  const reassignBefore = await snapshot();
  await page.getByTestId('open-resolution-issue-workload-u-lan').click();
  await page.getByTestId('tab-option-reassign').click();
  await page.getByTestId('reassign-member-select').selectOption('u-minh');
  await visible(page.getByTestId('cross-project-member-notice'));
  assert.deepEqual(await snapshot(), reassignBefore);
  await page.getByTestId('cancel-reassign-preview-btn').click();
  assert.deepEqual(await snapshot(), reassignBefore);
  await page.getByTestId('open-resolution-issue-workload-u-lan').click();
  await page.getByTestId('tab-option-reassign').click();
  await page.getByTestId('reassign-member-select').selectOption('u-minh');
  await shot('21-smart-impact-preview-reassign');
  await page.getByTestId('confirm-reassign-preview-btn').click();
  const reassigned = await snapshot();
  assert.equal(reassigned.tasks.find(t => t.id === 't-mkt-5').assigneeId, 'u-minh');
  assert.ok(reassigned.projects.find(p => p.id === 'proj-mkt').memberIds.includes('u-minh'));
  await page.getByTestId('action-center-undo-btn').click();
  assert.deepEqual((await snapshot()).tasks, reassignBefore.tasks);
  assert.deepEqual((await snapshot()).projects, reassignBefore.projects);
  await page.getByTestId('action-center-redo-btn').click();
  assert.deepEqual((await snapshot()).tasks, reassigned.tasks);
  assert.deepEqual((await snapshot()).projects, reassigned.projects);
  await go('/workload');
  assert.ok((await page.locator('tr').filter({ hasText: 'Nguyễn Phương Lan' }).innerText()).includes('28h'));
  await go('/dashboard');
  await page.getByTestId('action-center-undo-btn').click();
  assert.deepEqual((await snapshot()).tasks, before.tasks);
  assert.deepEqual((await snapshot()).projects, before.projects);
  await shot('19-action-center-overview');
  pass('Reassign Preview/Cancel/Apply/Undo/Redo includes cross-project membership and Workload refresh; fixture restored');
  await page.reload();
  assert.deepEqual((await snapshot()).tasks, before.tasks);
  assert.deepEqual((await snapshot()).projects, before.projects);
  pass('localStorage survives reload with restored task/project data');
  assert.deepEqual(errors, []);
  pass('Zero browser runtime/console errors');
  await writeFile('screenshots/v5-validation-results.json', JSON.stringify({ base, viewport: [1600, 1100], mobile: [390, 844], steps, errors }, null, 2));
} catch (e) {
  await shot('v5-validation-failure');
  console.error((await page.locator('body').innerText()).slice(-18000));
  throw e;
} finally {
  await browser.close();
  server.close();
}
