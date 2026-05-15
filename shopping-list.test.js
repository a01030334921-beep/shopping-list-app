const { chromium } = require('playwright');
const path = require('path');

const FILE_URL = 'file:///' + path.resolve(__dirname, 'shopping-list.html').replace(/\\/g, '/');

let browser, page;
let passed = 0, failed = 0;

async function test(name, fn) {
  try {
    await fn();
    console.log(`  ✅ PASS: ${name}`);
    passed++;
  } catch (e) {
    console.log(`  ❌ FAIL: ${name}`);
    console.log(`         → ${e.message}`);
    failed++;
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg);
}

async function addItem(text) {
  await page.fill('#itemInput', text);
  await page.click('.btn-add');
}

async function getVisibleItems() {
  return page.$$eval('.item .item-text', els => els.map(el => el.textContent.trim()));
}

async function getStats() {
  return page.$eval('#stats', el => el.textContent.trim());
}

(async () => {
  browser = await chromium.launch({ headless: true });
  page = await browser.newPage();

  await page.goto(FILE_URL);
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  console.log('\n🛒 쇼핑 리스트 앱 자동 테스트\n');
  console.log('─────────────────────────────────');

  console.log('\n[1] 아이템 추가 기능');

  await test('입력창이 존재한다', async () => {
    const input = await page.$('#itemInput');
    assert(input !== null, '입력창을 찾을 수 없음');
  });

  await test('아이템 하나 추가 후 목록에 표시된다', async () => {
    await addItem('사과');
    const items = await getVisibleItems();
    assert(items.includes('사과'), `목록에 "사과" 없음. 실제: ${items}`);
  });

  await test('여러 아이템 추가 후 모두 표시된다', async () => {
    await addItem('바나나');
    await addItem('우유');
    const items = await getVisibleItems();
    assert(items.includes('바나나'), '"바나나" 없음');
    assert(items.includes('우유'), '"우유" 없음');
    assert(items.length === 3, `아이템 수 불일치: ${items.length}개 (기대: 3개)`);
  });

  await test('Enter 키로 아이템을 추가할 수 있다', async () => {
    await page.fill('#itemInput', '계란');
    await page.press('#itemInput', 'Enter');
    const items = await getVisibleItems();
    assert(items.includes('계란'), '"계란" 없음');
  });

  await test('빈 문자열은 추가되지 않는다', async () => {
    const before = await getVisibleItems();
    await page.fill('#itemInput', '   ');
    await page.click('.btn-add');
    const after = await getVisibleItems();
    assert(before.length === after.length, `빈 입력이 추가됨: ${after.length}개`);
  });

  await test('추가 후 입력창이 비워진다', async () => {
    await addItem('두부');
    const val = await page.$eval('#itemInput', el => el.value);
    assert(val === '', `입력창이 비워지지 않음: "${val}"`);
  });

  await test('통계에 총 아이템 수가 표시된다', async () => {
    const stats = await getStats();
    assert(stats.includes('5'), `통계에 5개가 표시되지 않음: "${stats}"`);
  });

  console.log('\n[2] 체크(완료) 기능');

  await test('체크박스 클릭 시 항목이 완료 상태가 된다', async () => {
    const checkboxes = await page.$$('.item input[type="checkbox"]');
    await checkboxes[0].click();
    const doneItems = await page.$$('.item.done');
    assert(doneItems.length === 1, `완료 항목이 1개가 아님: ${doneItems.length}개`);
  });

  await test('완료된 항목에 취소선이 표시된다', async () => {
    const doneText = await page.$('.item.done .item-text');
    assert(doneText !== null, '완료 항목의 텍스트 요소를 찾을 수 없음');
    const style = await doneText.evaluate(el => getComputedStyle(el).textDecoration);
    assert(style.includes('line-through'), `취소선 없음: "${style}"`);
  });

  await test('체크박스 재클릭 시 완료가 취소된다', async () => {
    const checkbox = await page.$('.item.done input[type="checkbox"]');
    await checkbox.click();
    const doneItems = await page.$$('.item.done');
    assert(doneItems.length === 0, `완료 취소 안됨: ${doneItems.length}개`);
  });

  await test('여러 항목 체크 시 통계가 업데이트된다', async () => {
    await page.locator('.item').nth(0).locator('input[type="checkbox"]').click();
    await page.locator('.item').nth(1).locator('input[type="checkbox"]').click();
    const stats = await getStats();
    assert(stats.includes('완료') && stats.includes('2'), `통계 업데이트 안됨: "${stats}"`);
  });

  console.log('\n[3] 삭제 기능');

  await test('✕ 버튼 클릭 시 해당 항목이 삭제된다', async () => {
    const before = await getVisibleItems();
    const firstItemText = before[0];
    await page.click('.item:first-child .btn-del');
    const after = await getVisibleItems();
    assert(!after.includes(firstItemText), `"${firstItemText}"가 삭제되지 않음`);
    assert(after.length === before.length - 1, `삭제 후 개수 불일치`);
  });

  await test('삭제 후 나머지 항목은 유지된다', async () => {
    const items = await getVisibleItems();
    assert(items.length > 0, '항목이 남아있어야 함');
  });

  await test('"완료 항목 모두 삭제" 버튼은 완료 항목이 있을 때 표시된다', async () => {
    const doneCount = await page.$$eval('.item.done', els => els.length);
    if (doneCount === 0) {
      await page.locator('.item').first().locator('input[type="checkbox"]').click();
    }
    const btn = await page.$('#clearBtn');
    const display = await btn.evaluate(el => el.style.display);
    assert(display !== 'none', '완료 항목 삭제 버튼이 표시되지 않음');
  });

  await test('완료 항목 모두 삭제 버튼이 완료 항목을 제거한다', async () => {
    const doneCount = await page.$$eval('.item.done', els => els.length);
    if (doneCount === 0) {
      await page.locator('.item').first().locator('input[type="checkbox"]').click();
    }
    page.once('dialog', d => d.accept());
    await page.locator('#clearBtn').click();
    const doneItems = await page.$$('.item.done');
    assert(doneItems.length === 0, `완료 항목이 남아있음: ${doneItems.length}개`);
  });

  console.log('\n[4] 필터 기능');

  await test('"미완료" 필터는 완료되지 않은 항목만 보여준다', async () => {
    const checkboxes = await page.$$('.item input[type="checkbox"]');
    if (checkboxes.length > 0) await checkboxes[0].click();
    await page.click('.filter-btn:nth-child(2)');
    const doneItems = await page.$$('.item.done');
    assert(doneItems.length === 0, `미완료 필터에 완료 항목 표시됨: ${doneItems.length}개`);
  });

  await test('"완료" 필터는 완료된 항목만 보여준다', async () => {
    await page.click('.filter-btn:nth-child(3)');
    const items = await page.$$('.item');
    const allDone = await Promise.all(items.map(el => el.evaluate(e => e.classList.contains('done'))));
    assert(allDone.every(Boolean), '완료 필터에 미완료 항목이 포함됨');
  });

  await test('"전체" 필터는 모든 항목을 보여준다', async () => {
    await page.click('.filter-btn:nth-child(1)');
    const all = await page.$$('.item');
    const done = await page.$$('.item.done');
    assert(all.length > done.length, '전체 필터에서 모든 항목이 표시되지 않음');
  });

  console.log('\n[5] localStorage 영속성');

  await test('새로고침 후에도 데이터가 유지된다', async () => {
    const before = await getVisibleItems();
    await page.reload();
    const after = await getVisibleItems();
    assert(JSON.stringify(before) === JSON.stringify(after),
      `새로고침 후 데이터 변경됨\n  이전: ${before}\n  이후: ${after}`);
  });

  console.log('\n─────────────────────────────────');
  console.log(`\n테스트 결과: ${passed + failed}개 중 ${passed}개 통과, ${failed}개 실패\n`);
  if (failed === 0) {
    console.log('모든 테스트를 통과했습니다! 🎉\n');
  } else {
    console.log(`${failed}개 테스트가 실패했습니다.\n`);
  }

  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
})();