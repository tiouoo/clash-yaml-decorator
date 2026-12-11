import { adminStyles } from "./admin-styles.js";

export function adminHtml(nonce) {
  return String.raw`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>代理装饰配置</title>
<style nonce="${nonce}">
${adminStyles}
</style>
</head>
<body>
<main class="proxy-page" aria-label="代理装饰配置">
  <div class="page-heading">
    <div class="actions">
      <button id="refresh">刷新</button><button id="preview">配置预览</button><button id="settings">订阅设置</button><button id="theme" type="button">切换主题</button>
      <span class="muted" id="status" role="status">加载中…</span>
    </div>
  </div>
  <div class="overview-row">
    <section class="overview" aria-label="规则概览">
      <div><span>规则总数</span><strong id="total">0</strong></div>
      <div><span>正在生效</span><strong id="active">0</strong></div>
      <div><span>自定义分组</span><strong id="groupCount">0</strong></div>
    </section>
    <section class="subscription-info" aria-label="订阅用量">
      <p class="muted" id="subscriptionStatus" role="status">正在获取订阅信息…</p>
      <div id="subscriptionDetails" hidden>
        <div class="subscription-heading"><strong id="trafficBalance"></strong><span id="subscriptionExpiry"></span></div>
        <progress id="trafficProgress" aria-label="剩余流量比例" max="100" hidden></progress>
        <p id="trafficUsed"></p>
      </div>
    </section>
  </div>
  <section class="link-grid" aria-label="链接管理">
    <article class="panel link-card">
      <div class="link-title"><h2><label for="proxyUrl">配置文件订阅</label></h2><span class="tag">订阅链接</span></div>
      <input class="link-field" id="proxyUrl" readonly placeholder="等待加载链接…">
      <div class="actions link-actions"><button data-copy="proxyUrl">复制链接</button><button id="openProxy">下载配置</button><button class="text danger" data-reset="proxy">重置访问路径</button></div>
    </article>
    <article class="panel link-card">
      <div class="link-title"><h2><label for="adminUrl">管理页面入口</label></h2><span class="tag">管理入口</span></div>
      <input class="link-field" id="adminUrl" readonly placeholder="等待加载链接…">
      <div class="actions link-actions"><button data-copy="adminUrl">复制链接</button><button class="text danger" data-reset="admin">重置入口</button></div>
    </article>
  </section>
  <section class="rules-section">
    <div class="section-title"><h2>分流规则 <span class="count" id="count">0</span></h2><div class="actions"><button id="import">批量添加</button><button class="primary" id="addRule"><span aria-hidden="true">＋</span>添加规则</button></div></div>
    <div class="filters">
      <input type="search" id="search" aria-label="搜索规则" placeholder="搜索规则、分组或备注…">
      <select id="filterTarget" aria-label="筛选分组"><option value="">所有分组</option></select>
      <select id="filterEnabled" aria-label="筛选状态"><option value="">所有状态</option><option value="1">已启用</option><option value="0">已停用</option></select>
    </div>
    <div id="rules" class="rule-grid"><p class="panel empty">正在加载规则…</p></div>
    <div class="pagination"><span id="pageInfo"></span><div class="actions" id="pageControls" hidden><button class="text small" id="prev" aria-label="上一页" title="上一页">‹</button><span class="page-number" id="pageNumber"></span><button class="text small" id="next" aria-label="下一页" title="下一页">›</button></div></div>
  </section>
  <section class="panel group-section">
    <div class="section-title"><h2>分组管理</h2><button id="addGroup"><span aria-hidden="true">＋</span>添加分组</button></div>
    <div id="groups" class="group-grid"></div>
  </section>
</main>
<dialog id="ruleDialog"><form id="ruleForm">
  <h2 id="ruleTitle">添加规则</h2><input type="hidden" name="id">
  <div class="fields">
    <label class="field">类型<select name="rule_type" id="ruleType"></select></label>
    <label class="field">目标分组<select name="target" id="ruleTarget"></select></label>
    <label class="field full">规则值<input name="value" maxlength="500" placeholder="example.com" required></label>
    <label class="field">附加参数<select name="extra"><option value="">无</option><option value="no-resolve">no-resolve</option></select></label>
    <label class="field">备注<input name="note" maxlength="120"></label>
    <label class="check full"><input type="checkbox" name="enabled" checked>启用</label>
  </div><div class="footer"><button type="button" data-close="ruleDialog">取消</button><button type="submit" class="primary">保存</button></div>
</form></dialog>
<dialog id="importDialog"><form id="importForm"><h2>批量添加</h2><div class="fields"><label class="field">类型<select name="rule_type" id="importType"></select></label><label class="field">目标分组<select name="target" id="importTarget"></select></label><label class="field full">规则值<textarea name="text" required placeholder="example.com&#10;example.org"></textarea></label></div><p class="help">每行一条规则值，重复项自动跳过。</p><div class="footer"><button type="button" data-close="importDialog">取消</button><button type="submit" class="primary">添加</button></div></form></dialog>
<dialog id="groupDialog" aria-labelledby="groupTitle"><form id="groupForm"><h2 id="groupTitle">添加分组</h2><input type="hidden" name="id"><div class="fields"><label class="field full">分组名称<input name="name" maxlength="64" required></label></div><div class="footer"><button type="button" data-close="groupDialog">取消</button><button type="submit" class="primary">保存分组</button></div></form></dialog>
<dialog id="previewDialog" class="wide"><h2>配置预览</h2><pre id="yaml"></pre><div class="footer"><button data-close="previewDialog">关闭</button></div></dialog>
<dialog id="settingsDialog" aria-labelledby="settingsTitle"><form id="settingsForm" autocomplete="off">
  <h2 id="settingsTitle">订阅设置</h2>
  <div class="fields">
    <label class="field full">上游订阅 URL<input name="url" type="password" maxlength="4096" spellcheck="false"></label>
    <label class="field full">User-Agent<input name="userAgent" maxlength="256"></label>
    <label class="field full">节点名前缀<input name="nodeNamePrefixes" placeholder="Premium,Standard"></label>
    <label class="field">请求超时（毫秒）<input name="timeoutMs" type="number" min="1000" max="60000" required></label>
    <label class="field">每页规则数<input name="pageSize" type="number" min="1" max="200" required></label>
    <label class="field full">下载文件名<input name="fileName" maxlength="85" required></label>
    <label class="field full">Clash 基础配置（JSON）<textarea name="baseConfig" maxlength="32768" rows="8" spellcheck="false" required></textarea></label>
  </div>
  <div class="footer"><button type="button" data-close="settingsDialog">取消</button><button type="submit" class="primary">保存</button></div>
</form></dialog>
<div id="notice" class="notice" role="alert" hidden></div>
<script nonce="${nonce}">
const $ = (id) => document.getElementById(id);
const apiBase = location.pathname.replace(/\/+$/, '') + '/api/';
let state = { rules: [], groups: [], links: {}, meta: { pageSize: 50, ruleTypes: [] } };
let page = 1, busy = false, noticeTimer;
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const element = (form, name) => form.elements.namedItem(name);

const theme = document.documentElement.dataset;
theme.theme = localStorage.getItem('oink-theme') ||
  (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
$('theme').addEventListener('click', () => {
  theme.theme = theme.theme === 'dark' ? 'light' : 'dark';
  localStorage.setItem('oink-theme', theme.theme);
});

function notify(message, error = false) {
  const notice = $('notice');
  notice.textContent = message;
  notice.className = 'notice' + (error ? ' error' : '');
  const dialog = document.querySelector('dialog[open]');
  (dialog || document.body).append(notice);
  notice.hidden = false;
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice.hidden = true; }, error ? 8000 : 3000);
}

async function api(path, method = 'GET', body) {
  const response = await fetch(apiBase + path, {
    method, cache: 'no-store', credentials: 'same-origin',
    ...(method === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }),
  });
  const isJson = response.headers.get('Content-Type')?.includes('application/json');
  const result = isJson ? await response.json() : await response.text();
  if (!response.ok) throw new Error(response.status === 404 ? '链接已失效，请使用新入口。' : result.error || '请求失败');
  return result;
}

async function perform(action, button) {
  if (busy) return;
  busy = true;
  if (button) button.disabled = true;
  try { await action(); } catch (error) { notify(error.message || '操作失败', true); }
  finally { busy = false; if (button) button.disabled = false; }
}

function options(select, items, all) {
  const value = select.value;
  select.innerHTML = (all ? '<option value="">所有分组</option>' : '') + items.map((s) => '<option value="' + esc(s) + '">' + esc(s) + '</option>').join('');
  if (items.includes(value)) select.value = value;
}

async function load() {
  $('status').textContent = '加载中…';
  try {
    state = await api('state');
    $('adminUrl').value = state.links.adminUrl;
    $('proxyUrl').value = state.links.proxyUrl;
    const targets = [...state.meta.builtinTargets, ...state.groups.map((g) => g.name)];
    options($('filterTarget'), targets, true);
    options($('ruleTarget'), targets);
    options($('importTarget'), targets);
    options($('ruleType'), state.meta.ruleTypes);
    options($('importType'), state.meta.ruleTypes.filter((type) => type !== 'MATCH'));
    $('count').textContent = $('total').textContent = state.rules.length;
    $('active').textContent = state.rules.filter((rule) => rule.enabled).length;
    $('groupCount').textContent = state.groups.length;
    $('groups').innerHTML = state.groups.map((g) =>
      '<div class="group-item"><div><strong>' + esc(g.name) + '</strong><span>' + g.rule_count + ' 条规则</span></div>' +
      '<div class="card-tools"><button class="text small" data-group-edit="' + g.id + '">修改</button>' +
      '<button class="text small danger" data-group-delete="' + g.id + '">删除</button></div></div>'
    ).join('') || '<p class="muted">暂无自定义分组</p>';
    renderRules();
    $('status').textContent = '';
  } catch (error) { $('status').textContent = '加载失败'; throw error; }
}

const bytes = (value) => {
  if (value == null) return '—';
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return value.toLocaleString('zh-CN', { maximumFractionDigits: 2 }) + ' ' + units[unit];
};
const expiryFormat = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'short', timeStyle: 'medium', timeZone: 'Asia/Shanghai',
});

async function loadSubscriptionInfo() {
  const status = $('subscriptionStatus');
  try {
    const info = await api('subscription-info');
    const { remaining, total, used, expire } = info;
    const available = [remaining, total, used, expire].some((value) => value != null);
    $('subscriptionDetails').hidden = !available;
    status.hidden = available;
    status.textContent = '上游未提供订阅信息';
    $('trafficBalance').textContent = '剩余 ' + bytes(remaining) + ' / ' + bytes(total);
    $('subscriptionExpiry').textContent = expire
      ? '到期 ' + expiryFormat.format(expire * 1000)
      : '到期时间未提供';
    const progress = $('trafficProgress');
    progress.hidden = !(total > 0 && remaining != null);
    if (!progress.hidden) progress.value = remaining / total * 100;
    $('trafficUsed').textContent = '已用 ' + bytes(used);
  } catch {
    $('subscriptionDetails').hidden = true;
    status.hidden = false;
    status.textContent = '订阅信息暂不可用';
  }
}

function renderRules() {
  const query = $('search').value.trim().toLowerCase();
  const target = $('filterTarget').value, enabled = $('filterEnabled').value;
  const rows = state.rules.filter((r) => (!target || r.target === target) && (enabled === '' || String(r.enabled) === enabled) && [r.rule_type, r.value, r.target, r.note].some((value) => String(value).toLowerCase().includes(query)));
  const pages = Math.max(1, Math.ceil(rows.length / state.meta.pageSize));
  page = Math.max(1, Math.min(page, pages));
  const movable = state.rules.filter((r) => r.rule_type !== 'MATCH');
  $('rules').innerHTML = rows.slice((page - 1) * state.meta.pageSize, page * state.meta.pageSize).map((r) => {
    const index = movable.findIndex((item) => item.id === r.id);
    const value = esc(r.value || '所有剩余流量');
    return '<article class="panel rule-card' + (r.enabled ? '' : ' inactive') + '">' +
      '<div class="rule-top"><span class="tag">' + esc(r.rule_type) + '</span><div class="switch-label">' +
      (r.enabled ? '已启用' : '已停用') + '<button class="switch" role="switch" aria-checked="' +
      Boolean(r.enabled) + '" aria-label="启停规则 ' + value + '" data-toggle="' + r.id + '"></button></div></div>' +
      '<h3 title="' + value + '">' + value + '</h3><p class="rule-note">' +
      esc(r.note || (r.rule_type === 'MATCH' ? '最终兜底策略' : '暂无备注')) + '</p>' +
      '<div class="rule-target"><span>目标分组</span><strong>' + esc(r.target) + '</strong>' +
      (r.extra ? '<small>' + esc(r.extra) + '</small>' : '') + '</div>' +
      '<div class="rule-footer"><button class="text small" data-edit="' + r.id + '">编辑</button>' +
      '<div class="card-tools"><button class="text small" data-up="' + r.id + '" aria-label="上移规则" title="上移规则"' +
      (index <= 0 ? ' disabled' : '') + '>↑</button><button class="text small" data-down="' + r.id +
      '" aria-label="下移规则" title="下移规则"' + (index < 0 || index === movable.length - 1 ? ' disabled' : '') +
      '>↓</button><button class="text small danger" data-delete="' + r.id + '">删除</button></div></div></article>';
  }).join('') || '<p class="panel empty">没有匹配的规则</p>';
  $('pageInfo').textContent = '共 ' + rows.length + ' 条匹配规则';
  $('pageNumber').textContent = page + ' / ' + pages;
  $('pageControls').hidden = pages === 1;
  $('prev').disabled = page === 1;
  $('next').disabled = page === pages;
}

function ruleFields() {
  const form = $('ruleForm'), type = element(form, 'rule_type').value;
  const value = element(form, 'value'), extra = element(form, 'extra');
  value.disabled = type === 'MATCH';
  value.required = type !== 'MATCH';
  extra.disabled = !['IP-CIDR', 'IP-CIDR6', 'IP-ASN', 'GEOIP'].includes(type);
  if (extra.disabled) extra.value = '';
}

function editRule(rule) {
  const form = $('ruleForm');
  form.reset();
  const values = rule || { id: '', rule_type: 'DOMAIN-SUFFIX', value: '', target: state.groups[0]?.name || 'DIRECT', extra: '', note: '', enabled: 1 };
  for (const name of ['id', 'rule_type', 'value', 'target', 'extra', 'note']) element(form, name).value = values[name];
  element(form, 'enabled').checked = Boolean(values.enabled);
  $('ruleTitle').textContent = rule ? '编辑规则' : '添加规则';
  ruleFields();
  $('ruleDialog').showModal();
}

function editGroup(group) {
  const form = $('groupForm');
  element(form, 'id').value = group?.id ?? '';
  element(form, 'name').value = group?.name ?? '';
  $('groupTitle').textContent = group ? '修改分组' : '添加分组';
  $('groupDialog').showModal();
}

$('ruleType').addEventListener('change', ruleFields);
$('addRule').addEventListener('click', () => editRule());
$('addGroup').addEventListener('click', () => editGroup());
function refresh() {
  loadSubscriptionInfo();
  return load();
}

$('refresh').addEventListener('click', (e) => perform(refresh, e.currentTarget));
$('preview').addEventListener('click', (e) => perform(async () => {
  $('yaml').textContent = await api('preview');
  $('previewDialog').showModal();
}, e.currentTarget));
$('settings').addEventListener('click', (e) => perform(async () => {
  const form = $('settingsForm');
  const settings = await api('subscription-settings');
  for (const name of ['url', 'userAgent', 'timeoutMs', 'pageSize', 'fileName']) {
    element(form, name).value = settings[name];
  }
  element(form, 'nodeNamePrefixes').value = settings.nodeNamePrefixes.join(', ');
  element(form, 'baseConfig').value = JSON.stringify(settings.baseConfig, null, 2);
  $('settingsDialog').showModal();
}, e.currentTarget));
$('settingsForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  perform(async () => {
    const values = Object.fromEntries(new FormData(form));
    let baseConfig;
    try { baseConfig = JSON.parse(values.baseConfig); } catch { throw new Error('Clash 基础配置的 JSON 格式不正确'); }
    await api('subscription-settings', 'PATCH', {
      ...values,
      nodeNamePrefixes: values.nodeNamePrefixes.split(','),
      timeoutMs: Number(values.timeoutMs),
      pageSize: Number(values.pageSize),
      baseConfig,
    });
    $('settingsDialog').close();
    await refresh();
    notify('订阅设置已保存');
  }, event.submitter);
});
$('settingsDialog').addEventListener('close', () => $('settingsForm').reset());
$('openProxy').addEventListener('click', () => { if (state.links.proxyUrl) location.assign(state.links.proxyUrl); });
$('import').addEventListener('click', () => { $('importForm').reset(); $('importType').value = 'DOMAIN-SUFFIX'; $('importDialog').showModal(); });
for (const id of ['search', 'filterTarget', 'filterEnabled']) $(id).addEventListener(id === 'search' ? 'input' : 'change', () => { page = 1; renderRules(); });
$('prev').addEventListener('click', () => { page--; renderRules(); });
$('next').addEventListener('click', () => { page++; renderRules(); });

document.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const d = button.dataset;
  if (d.close) { if (!busy) $(d.close).close(); return; }
  if (d.copy) return perform(async () => {
    const input = $(d.copy);
    if (!input.value) return;
    try { await navigator.clipboard.writeText(input.value); notify('已复制'); }
    catch { input.focus(); input.select(); notify('请手动复制选中的链接'); }
  }, button);
  if (d.reset) return perform(async () => {
    if (!confirm('重置后旧链接立即失效，是否继续？')) return;
    const result = await api('reset/' + d.reset, 'POST');
    if (d.reset === 'admin') location.replace(result.url);
    else { state.links.proxyUrl = result.url; $('proxyUrl').value = result.url; location.assign(result.url); }
  }, button);
  if (d.edit) return editRule(state.rules.find((r) => r.id === Number(d.edit)));
  if (d.groupEdit) return editGroup(state.groups.find((g) => g.id === Number(d.groupEdit)));
  if (d.toggle || d.delete || d.up || d.down || d.groupDelete) perform(async () => {
    if (d.toggle) {
      const rule = state.rules.find((r) => r.id === Number(d.toggle));
      await api('rules/' + rule.id, 'PATCH', { enabled: !rule.enabled });
    } else if (d.up || d.down) {
      await api('rules/move', 'POST', { id: Number(d.up || d.down), direction: d.up ? -1 : 1 });
    } else {
      if (!confirm(d.groupDelete ? '删除这个分组？' : '删除这条规则？')) return;
      await api((d.groupDelete ? 'groups/' : 'rules/') + (d.groupDelete || d.delete), 'DELETE');
    }
    await load();
  }, button);
});

$('ruleForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  perform(async () => {
    const id = element(form, 'id').value;
    const body = Object.fromEntries(['rule_type', 'value', 'target', 'extra', 'note'].map((name) => [name, element(form, name).value]));
    body.enabled = element(form, 'enabled').checked;
    await api(id ? 'rules/' + id : 'rules', id ? 'PATCH' : 'POST', body);
    $('ruleDialog').close();
    await load(); notify('已保存');
  }, event.submitter);
});
$('importForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  perform(async () => {
    const result = await api('rules/import', 'POST', Object.fromEntries(new FormData(form)));
    $('importDialog').close();
    await load(); notify('已添加 ' + result.added + ' 条，跳过 ' + result.skipped + ' 条');
  }, event.submitter);
});
$('groupForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  perform(async () => {
    const id = element(form, 'id').value;
    await api(id ? 'groups/' + id : 'groups', id ? 'PATCH' : 'POST', { name: element(form, 'name').value });
    $('groupDialog').close();
    await load();
  }, event.submitter);
});
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('cancel', (event) => { if (busy) event.preventDefault(); });
perform(refresh);
</script>
</body>
</html>`;
}
