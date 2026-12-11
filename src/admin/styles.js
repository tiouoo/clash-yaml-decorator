export const adminStyles = `
:root {
  color-scheme: light;
  --surface: #fff;
  --background: #f7f7f8;
  --elevated: #fff;
  --hover: #f0f0f3;
  --selected: #ededf7;
  --accent: #6965b9;
  --accent-hover: #807bc9;
  --primary-text: #fff;
  --text: #303036;
  --muted: #72727e;
  --border: #e5e5e9;
  --danger: #c33239;
}
:root[data-theme="dark"] {
  color-scheme: dark;
  --surface: #242427;
  --background: #202023;
  --elevated: #2a2a2e;
  --hover: #303035;
  --selected: #34323f;
  --accent: #b0a9df;
  --accent-hover: #c3bdeb;
  --primary-text: #202023;
  --text: #dedee3;
  --muted: #a2a2ae;
  --border: #39393f;
  --danger: #ff858b;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  min-width: 320px;
  background: var(--background);
  color: var(--text);
  font: 14px/1.57 system-ui, "Microsoft YaHei", sans-serif;
}
h1, h2, p { margin: 0; }
h2 { font-size: 16px; font-weight: 600; }
.muted { color: var(--muted); font-size: 12px; }
[hidden] { display: none !important; }

.proxy-page { max-width: 1540px; margin: auto; padding: 30px 30px 54px; }

button, input, select, textarea { font: inherit; }
button, input, select, textarea {
  min-width: 0;
  min-height: 32px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--surface);
  color: var(--text);
}
button { padding: 3px 14px; color: var(--muted); cursor: pointer; white-space: nowrap; }
button:hover { background: var(--hover); color: var(--text); }
button.primary { background: var(--accent); border-color: var(--accent); color: var(--primary-text); }
button.primary:hover { background: var(--accent-hover); border-color: var(--accent-hover); }
button.text { border-color: transparent; background: transparent; }
button.text:hover { background: var(--hover); }
button.danger { color: var(--danger); }
button:disabled, input:disabled, select:disabled { opacity: .45; cursor: default; }
button.small { min-height: 24px; border-radius: 8px; padding: 0 7px; font-size: 13px; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
input, select, textarea { width: 100%; padding: 3px 11px; }
:is(input:not([type="checkbox"]), select, textarea):focus {
  outline: none;
  border-color: var(--accent);
}
input::placeholder, textarea::placeholder { color: var(--muted); }
input[type="checkbox"] { width: auto; min-height: 0; accent-color: var(--accent); }
textarea { resize: vertical; min-height: 180px; }
button > span { margin-right: 5px; }
.actions, .card-tools { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.card-tools { gap: 4px; }
.page-heading, .section-title, .pagination {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}


.overview-row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 18px;
  margin: 24px 0;
}
.overview, .subscription-info {
  padding: 18px 24px;
  border-radius: 16px;
}
.subscription-info {
  min-width: 0;
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--muted);
  font-size: 12px;
}
.subscription-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 20px;
}
.subscription-heading { justify-content: space-between; }
.subscription-heading strong { color: var(--text); font-weight: 600; }
.subscription-info progress {
  display: block;
  width: 100%;
  height: 6px;
  margin: 10px 0;
  appearance: none;
  border: 0;
  border-radius: 999px;
  background: var(--selected);
}
.subscription-info progress::-webkit-progress-bar { border-radius: inherit; background: var(--selected); }
.subscription-info progress::-webkit-progress-value { border-radius: inherit; background: var(--accent); }
.subscription-info progress::-moz-progress-bar { border-radius: inherit; background: var(--accent); }

.overview {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-content: center;
  text-align: center;
  gap: 16px;
  background: var(--selected);
  border: 1px solid var(--accent);
}
.overview > div > span { color: var(--muted); font-size: 12px; }
.overview strong { display: block; font-size: 30px; font-weight: 600; }
.panel { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; }
.link-grid, .rule-grid, .group-grid { display: grid; }
.link-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.link-card, .group-section { padding: 24px; }
.link-title { display: flex; align-items: center; gap: 10px; }
.link-title .tag { margin-left: auto; }
.tag {
  padding: 0 7px;
  border: 1px solid var(--border);
  border-radius: 6px;
  color: var(--muted);
  font-size: 12px;
  white-space: nowrap;
}
.link-field { margin-top: 18px; background: var(--background); font-size: 12px; }
.link-actions { gap: 8px; margin-top: 16px; }
.link-actions .danger { margin-left: auto; }
.rules-section { margin-top: 36px; }
.count {
  margin-left: 6px;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--selected);
  color: var(--accent);
  font-size: 12px;
}
.filters {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) 180px 140px;
  gap: 12px;
  margin: 22px 0 18px;
}
.rule-grid, .group-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 16px; }
.rule-card { display: flex; flex-direction: column; padding: 20px 20px 0; }
.rule-card:hover { border-color: var(--accent); box-shadow: 0 6px 24px #00000005; }
.rule-card.inactive { background: var(--background); }
.rule-card.inactive h3 { color: var(--muted); }
.rule-top, .rule-footer, .group-item { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.rule-top .tag { border-color: transparent; color: var(--accent); background: var(--selected); font-size: 10px; line-height: 22px; }
.switch-label { display: flex; align-items: center; gap: 7px; color: var(--muted); font-size: 11px; white-space: nowrap; }
button.switch { width: 28px; min-height: 16px; padding: 1px; border: 0; border-radius: 10px; background: var(--muted); }
.switch::before { content: ""; display: block; width: 12px; height: 12px; margin: 0 1px; border-radius: 50%; background: white; }
button.switch[aria-checked="true"] { background: var(--accent); }
.switch[aria-checked="true"]::before { margin-left: auto; }
.rule-card h3 { margin: 20px 0 6px; font-size: 17px; line-height: 1.5; font-weight: 600; overflow-wrap: anywhere; }
.rule-note { min-height: 36px; color: var(--muted); font-size: 12px; overflow-wrap: anywhere; }
.rule-target { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin: 16px 0; color: var(--muted); font-size: 12px; }
.rule-target strong { color: var(--accent); font-weight: 500; overflow-wrap: anywhere; }
.rule-footer { margin-top: auto; border-top: 1px solid var(--border); padding: 10px 0; }
.pagination { margin-top: 20px; color: var(--muted); font-size: 12px; }
.page-number { padding: 2px 7px; border: 1px solid var(--border); border-radius: 6px; color: var(--accent); }
.empty { grid-column: 1/-1; padding: 40px; text-align: center; color: var(--muted); }
.group-section { margin-top: 30px; }
.group-grid { gap: 12px; margin-top: 22px; }
.group-item { border: 1px solid var(--border); border-radius: 10px; padding: 14px; }
.group-item strong { display: block; overflow-wrap: anywhere; font-weight: 500; }
.group-item span { font-size: 11px; color: var(--muted); }
.group-item .card-tools { flex-shrink: 0; }

dialog {
  width: min(520px, calc(100% - 32px));
  max-height: 90dvh;
  padding: 20px 24px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--elevated);
  color: var(--text);
  box-shadow: 0 8px 24px #00000024;
}
dialog::backdrop { background: #0006; }
dialog.wide { width: min(900px, calc(100% - 32px)); }
.fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 16px; margin: 24px 0 18px; }
.field { display: flex; flex-direction: column; gap: 7px; color: var(--muted); font-size: 12px; }
.field > :is(input, select, textarea) { font-size: 14px; }
.full { grid-column: 1/-1; }
.check { display: flex; align-items: center; gap: 10px; }
.help { color: var(--muted); font-size: 12px; }
.footer { display: flex; justify-content: flex-end; gap: 10px; margin-top: 20px; }
pre { padding: 20px; border-radius: 12px; background: var(--background); overflow: auto; max-height: 65vh; font-family: inherit; font-size: 12px; }
.notice {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%);
  max-width: calc(100% - 32px);
  padding: 10px 16px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--elevated);
  color: var(--accent);
  box-shadow: 0 8px 24px #00000024;
}
.notice.error { color: var(--danger); }

@media (min-width: 1600px) {
  .rule-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}
@media (max-width: 1200px) {
  .rule-grid, .group-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .proxy-page { padding: 28px 24px 54px; }
  .link-grid { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 640px) {
  .proxy-page { padding: 24px 16px; }
  .page-heading { flex-wrap: wrap; }
  .overview-row { grid-template-columns: minmax(0, 1fr); gap: 12px; margin: 20px 0; }
  .overview, .subscription-info { padding: 16px 18px; }
  .overview { gap: 8px; }
  .section-title { align-items: flex-start; flex-direction: column; }
  .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .filters input { grid-column: 1/-1; }
  .rule-grid, .group-grid, .fields { grid-template-columns: minmax(0, 1fr); }
  .link-card, .group-section { padding: 18px; }
  .link-actions .danger { margin-left: 0; }
}
`;
