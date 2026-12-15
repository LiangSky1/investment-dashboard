// 以虚构示例开始的滚动计划。设置和预算以元为单位，计算结果中的金额均为分。
(() => {
  'use strict';

  const storageKey = 'portfolio-demo.plan';
  const labels = Object.freeze(['示例基金甲', '示例基金乙', '示例基金丙', '示例股票']);
  const cashSnapshot = Object.freeze({total: 30000 * 100});
  const defaults = [630, 420, 210, 24, 18];
  const pad = n => String(n).padStart(2, '0');
  const cents = v => Math.round(v * 100);
  const validOpening = v => Number.isFinite(v) && v >= 0 && v <= 99999999.99 && cents(v) / 100 === v;

  function cleanLabels(input) {
    return labels.map((fallback, i) => {
      const value = Array.isArray(input) && typeof input[i] === 'string' ? input[i].trim() : '';
      return value && value.length <= 12 && !/\p{Cc}/u.test(value) ? value : fallback;
    });
  }

  function isExample(state) {
    return state.opening === cashSnapshot.total / 100 &&
      labels.every((name,i) => name === state.labels[i]) &&
      !Object.keys(state.override).length &&
      Object.values(state.params).every(row => row.every((v,i) => v === defaults[i]));
  }

  function today() {
    const d = new Date();
    return [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-');
  }

  function validRow(row) {
    return Array.isArray(row) && row.length === defaults.length &&
      row.every((v, i) => Number.isFinite(v) && v >= 0 &&
        (i === 3 ? Number.isInteger(v) && v <= 100000 : v <= 1000000 && cents(v) / 100 === v)) &&
      row[4] > 0 && row[3] * cents(row[4]) <= 100000000;
  }

  // Only accept active months and real dates. Array positions never identify saved months.
  function normalize(source) {
    const [year, month] = today().split('-').map(Number);
    const params = {}, override = {};
    for (let i = 0; i < 12; i++) {
      const last = new Date(Date.UTC(year, month + i, 0));
      const ym = last.toISOString().slice(0, 7);
      const row = source?.params?.[ym];
      // A saved plan never picks up demo contributions when another month rolls into view.
      params[ym] = validRow(row) ? row.slice() : source?.params ? [0, 0, 0, 0, 1] : defaults.slice();
      for (let d = 1; d <= last.getUTCDate(); d++) {
        const iso = ym + '-' + pad(d);
        const state = source?.override?.[iso];
        if ([0, 1, 2].includes(state)) override[iso] = state;
      }
    }
    const opening = validOpening(source?.opening) ? source.opening : cashSnapshot.total / 100;
    return {params, override, labels: cleanLabels(source?.labels), opening};
  }

  function load() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch {}
    return normalize(saved);
  }

  function spread(days, budget, field) {
    if (!days.length) return;
    const total = cents(budget);
    const unit = Math.floor(total / days.length);
    const extra = total % days.length;
    days.forEach((day, i) => { day[field] = unit + (i < extra ? 1 : 0); });
  }

  function calculate(source = load()) {
    const {params, override, opening: initial} = normalize(source);
    let cash = cents(initial);
    const months = Object.entries(params).map(([ym, [a, b, c, shares, price]], i) => {
      const [year, month] = ym.split('-').map(Number);
      const opening = cash;
      const end = new Date(Date.UTC(year, month, 0)).getUTCDate();
      const ds = Array.from({length: end}, (_, j) => {
        const d = j + 1, iso = ym + '-' + pad(d);
        const w = (new Date(Date.UTC(year, month - 1, d)).getUTCDay() + 6) % 7;
        const t = override[iso] ?? Number(w < 5);
        return {d, iso, w, t, a: 0, b: 0, c: 0, stock: 0, stockCost: 0};
      });
      const open = ds.filter(x => x.t);
      const available = open.filter(x => x.t === 1);
      spread(open, a, 'a');
      spread(available, b, 'b');
      spread(open, c, 'c');
      const buy = shares > 0 ? open[0] : undefined;
      if (buy) {
        buy.stock = shares;
        buy.stockCost = shares * cents(price);
      }
      for (const day of ds) {
        day.out = day.a + day.b + day.c + day.stockCost;
        cash -= day.out;
        day.cash = cash;
      }
      return {i, ym, ds, opening, cash, buy: buy?.d, count: open.length,
        us: available.length, actual: opening - cash};
    });
    return {months, min: cash};
  }

  window.InvestPlan = {labels, storageKey, cashSnapshot, today, load, calculate,
    validRow, validOpening, cleanLabels, isExample};
})();

// This local display control does not encrypt browser storage.
if (typeof document !== 'undefined') {
  const viewerKey = 'portfolio-demo.viewer';
  const gate = document.createElement('dialog');
  gate.id = 'unlock';
  gate.setAttribute('aria-labelledby', 'unlockTitle');
  gate.style.cssText = 'width:min(390px,92vw);padding:24px;border:1px solid var(--line,var(--rule));border-radius:14px;background:var(--panel);color:var(--ink)';
  gate.innerHTML = `
    <form>
      <strong id="unlockTitle" style="font-size:17px"></strong>
      <p style="margin:10px 0;line-height:1.6">初始持仓和计划均为虚构示例。查看密码仅控制本浏览器的金额显示，本地数据未加密。请使用专门的演示密码。</p>
      <input type="password" aria-label="查看密码" required maxlength="128" autocomplete="off" style="width:100%;padding:9px">
      <input type="password" aria-label="再次输入查看密码" placeholder="再次输入查看密码" maxlength="128" autocomplete="off" style="width:100%;padding:9px;margin-top:9px">
      <div role="alert" style="color:var(--warn,#c44c42);min-height:27px;font-size:13px;padding-top:5px"></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;flex-wrap:wrap">
        <button type="button">取消</button>
        <button type="button">仅查看演示</button>
        <button type="submit" style="background:#087c70;color:white;border:0;border-radius:6px;padding:8px 14px"></button>
      </div>
    </form>`;
  document.body.append(gate);
  const form = gate.querySelector('form');
  const [field, repeat] = gate.querySelectorAll('input');
  const [cancel, demo, submit] = gate.querySelectorAll('button');
  const error = gate.querySelector('[role=alert]');
  let record, success, abort, attempt = 0;

  function readRecord() {
    try { return localStorage.getItem(viewerKey); } catch { return null; }
  }

  function configure() {
    record = readRecord();
    const setup = record === null;
    form.reset();
    error.textContent = '';
    gate.querySelector('strong').textContent = setup ? '设置本地查看密码' : '查看金额';
    field.placeholder = setup ? '设置查看密码' : '输入查看密码';
    repeat.style.display = demo.style.display = setup ? '' : 'none';
    repeat.required = setup;
    submit.textContent = setup ? '设置并查看' : '显示金额';
    submit.disabled = false;
    field.focus();
  }

  window.askPassword = (yes, no) => {
    if (gate.open) return;
    success = yes;
    abort = no;
    configure();
    gate.showModal();
    field.focus();
  };

  function reveal() {
    if (readRecord() !== record) {
      configure();
      error.textContent = '查看设置已更改，请重试。';
      return;
    }
    abort = null;
    gate.close();
    form.reset();
    success?.();
  }

  cancel.onclick = () => gate.close();
  gate.onclose = () => {
    ++attempt;
    form.reset();
    abort?.();
  };
  demo.onclick = () => { if (record === null) reveal(); };

  form.onsubmit = async e => {
    e.preventDefault();
    if (submit.disabled) return;
    const setup = record === null;
    if (setup && (field.value.trim().length === 0 || field.value !== repeat.value)) {
      error.textContent = '请两次输入相同的非空密码。';
      repeat.focus();
      return;
    }
    const seq = ++attempt;
    submit.disabled = true;
    error.textContent = '正在处理…';
    try {
      const saved = setup ? null : JSON.parse(record);
      const salt = setup ? crypto.getRandomValues(new Uint8Array(16)) : Uint8Array.from(saved.salt);
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(field.value),
        'PBKDF2', false, ['deriveBits']);
      const bits = await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt, iterations:600000}, key, 256);
      if (seq !== attempt || !gate.open) return;
      const digest = btoa(String.fromCharCode(...new Uint8Array(bits)));
      if (record !== readRecord()) {
        configure();
        error.textContent = '查看设置已更改，请重试。';
        return;
      }
      if (setup) {
        const next = JSON.stringify({salt: Array.from(salt), digest});
        localStorage.setItem(viewerKey, next);
        record = next;
      } else if (saved.digest !== digest) {
        field.value = '';
        error.textContent = '密码错误，请重试。';
        field.focus();
        return;
      }
      reveal();
    } catch {
      if (seq === attempt) error.textContent = setup
        ? '本地密码不可用，可选择仅查看演示。'
        : '无法读取本地查看设置，请检查浏览器存储。';
    } finally {
      if (seq === attempt) submit.disabled = false;
    }
  };
}
