'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');

const app = readFileSync(join(__dirname, '../docs/app.js'), 'utf8');
function dashboard() {
  const brief = structuredClone(require('../docs/brief.json'));
  for (const row of brief.items) row.title = '原榜剧目「' + row.rank + '」';
  const nodes = new Map();
  const noop = () => {};
  function get(id) {
    if (!nodes.has(id)) nodes.set(id, {
      addEventListener: noop, classList: {toggle: noop}, style: {setProperty: noop},
      parentElement: {}, querySelector: get, showModal() { this.open = true; }
    });
    return nodes.get(id);
  }
  get('brief').textContent = JSON.stringify(brief);
  const context = vm.createContext({
    URL, AbortSignal, location: new URL('https://example.org/'),
    window: {addEventListener: noop, scrollTo: noop},
    document: {getElementById: get, querySelector: get, querySelectorAll: () => [], addEventListener: noop},
    CSS: {supports: () => false}, matchMedia: () => ({matches: true}),
    setInterval: noop, requestAnimationFrame: noop,
    fetch: async () => ({ok: true, json: async () => structuredClone(brief)})
  });
  vm.runInContext(app, context);
  const formatHeat = vm.runInContext('wan', context);
  function cards() {
    const html = get('posters').innerHTML;
    const buttons = [...html.matchAll(/<button\b[^>]*data-open="(\d+)"[^>]*>([\s\S]*?)<\/button>/g)];
    assert.deepEqual(buttons.map(b => Number(b[1])), [1, 2, 3]);
    assert.doesNotMatch(html, /<img\b|--art\d/);
    for (const [i, button] of buttons.entries()) {
      const row = brief.items[i];
      assert.ok(button[2].includes(row.title));
      if (row.heat !== null) assert.ok(button[2].includes(formatHeat(row.heat)));
    }
    return html;
  }
  function details(rank) {
    vm.runInContext('details(data.items[' + (rank-1) + '])', context);
    assert.equal(get('dialogTitle').textContent, brief.items[rank-1].title);
    get('detail').open = false;
    const html = get('body').innerHTML;
    assert.doesNotMatch(html, /来源未提供播放量|缺少上[次期]名次|无法判断涨跌|<img\b|--art\d/);
    return html;
  }
  return {brief, cards, details, refresh: () => vm.runInContext('load()', context)};
}

test('a new top three replaces the old cards; the former leader is now fourth', async () => {
  const {brief, cards, details, refresh} = dashboard();
  cards();
  const old = brief.items[0].title;
  brief.items[3].title = old;
  brief.items[3].change = -3;
  for (const row of brief.items.slice(0, 3)) {
    row.title = '换榜作品-' + row.rank;
    row.heat = (999 - row.rank) * 10000;
    row.change = null;
  }
  brief.date = new Date(Date.parse(brief.date) + 86400000).toISOString().slice(0, 10);
  brief.checked = new Date(Date.parse(brief.checked) + 86400000).toISOString();
  await refresh();
  assert.ok(!cards().includes(old));
  assert.doesNotMatch(details(1), /上期排名/);
  assert.match(details(4), /上期[^0-9]*1\b/);
});

test('two entries trade positions without changing the edition', async () => {
  const {brief, cards, details, refresh} = dashboard();
  const [a,b] = brief.items;
  [a.title,b.title] = ['甲作品', '乙作品'];
  await refresh();
  cards();
  [a.title,b.title] = [b.title,a.title];
  a.change = 1;
  b.change = -1;
  await refresh();
  cards();
  assert.match(details(1), /上期[^0-9]*2\b/);
  assert.match(details(2), /上期[^0-9]*1\b/);
});
