// Expense & income records.
import { getState, upsert, remove, find } from '../store.js';
import { esc, rm, rmStat, today, monthKey, fmtMonth, shiftMonth, fmtDateLong, relDays } from '../util.js';
import { openSheet, confirmSheet, toast, formData, icon } from '../ui.js';
import {
  BUILT_IN, DEFAULT_EMOJI, categories, ownCategories, catEmoji,
  addCategory, editCategory, deleteCategory, recordCount,
} from '../categories.js';

const NEW_CAT = '__new';

let month = monthKey(today());
let filter = 'all'; // all | out | in

export const txnsInMonth = (key) => getState().txns.filter((t) => monthKey(t.date) === key);

export function totals(list) {
  let out = 0, inc = 0;
  for (const t of list) t.type === 'in' ? (inc += +t.amount) : (out += +t.amount);
  return { out, in: inc, balance: inc - out };
}

export function byCategory(list, type = 'out') {
  const map = new Map();
  for (const t of list) if (t.type === type) map.set(t.category, (map.get(t.category) || 0) + +t.amount);
  return [...map].sort((a, b) => b[1] - a[1]);
}

/** Horizontal bars for the category breakdown (one series, one colour). */
export function categoryBars(rows, type = 'out') {
  if (!rows.length) return '<p class="muted small">No records yet.</p>';
  const max = rows[0][1];
  const sum = rows.reduce((a, [, v]) => a + v, 0);
  return `<ul class="hbars">${rows.map(([cat, v]) => `
    <li title="${esc(cat)}: ${rm(v)} (${Math.round((v / sum) * 100)}%)">
      <span class="hb-label">${catEmoji(type, cat)} ${esc(cat)}</span>
      <span class="hb-track"><span class="hb-fill" style="width:${Math.max(2, (v / max) * 100)}%"></span></span>
      <span class="hb-val">${rm(v)}</span>
    </li>`).join('')}</ul>`;
}

export function txnRow(t) {
  return `<button class="list-item txn" data-txn="${t.id}">
    <span class="emoji-badge">${catEmoji(t.type, t.category)}</span>
    <span class="grow">
      <span class="li-title">${esc(t.note || t.category)}</span>
      <span class="li-sub">${esc(t.category)}${t.link ? ' · auto' : ''}</span>
    </span>
    <span class="amount ${t.type}">${t.type === 'in' ? '+' : '−'}${rm(t.amount)}</span>
  </button>`;
}

export function bindTxnRows(root) {
  root.querySelectorAll('[data-txn]').forEach((el) =>
    el.addEventListener('click', () => openTxnForm(find('txns', el.dataset.txn))));
}

export function openTxnForm(existing, defaults = {}) {
  const t = existing || { type: 'out', amount: '', category: 'Food', date: today(), note: '', ...defaults };
  const catOptions = (type) => {
    const list = categories(type);
    // Keep a record's category even if it isn't in the list any more.
    if (t.category && t.type === type && !list.some(([c]) => c === t.category)) list.unshift([t.category, catEmoji(type, t.category)]);
    return list.map(([c, e]) => `<option value="${esc(c)}" ${c === t.category ? 'selected' : ''}>${e} ${esc(c)}</option>`).join('')
      + `<option value="${NEW_CAT}">＋ New category…</option>`;
  };

  openSheet({
    title: existing ? 'Edit record' : 'New record',
    body: `
      <form class="form" id="txnForm">
        <div class="segmented" role="radiogroup">
          <label><input type="radio" name="type" value="out" ${t.type === 'out' ? 'checked' : ''}><span>${icon('arrowUp')} Expense</span></label>
          <label><input type="radio" name="type" value="in" ${t.type === 'in' ? 'checked' : ''}><span>${icon('arrowDown')} Income</span></label>
        </div>
        <label class="field amount-field">
          <span>Amount (RM)</span>
          <input name="amount" type="number" inputmode="decimal" step="0.01" min="0.01" required value="${esc(t.amount)}" placeholder="0.00">
        </label>
        <div class="field">
          <label class="label" for="txnCategory">Category</label>
          <select name="category" id="txnCategory">${catOptions(t.type)}</select>
          <div class="row gap" id="newCat" hidden>
            <input class="emoji-input" id="newCatEmoji" value="${DEFAULT_EMOJI}" maxlength="4" aria-label="New category emoji">
            <input class="grow" id="newCatName" maxlength="24" placeholder="New category name" aria-label="New category name">
            <button type="button" class="btn" data-add-cat>${icon('plus')} Add</button>
          </div>
        </div>
        <label class="field"><span>Date</span>
          <input name="date" type="date" required value="${esc(t.date)}">
        </label>
        <label class="field"><span>Note</span>
          <input name="note" type="text" maxlength="120" value="${esc(t.note)}" placeholder="e.g. Nasi lemak + iced tea">
        </label>
        ${t.link ? '<p class="hint">This record was created automatically from a kutu group.</p>' : ''}
        <div class="row gap mt">
          ${existing ? `<button type="button" class="btn ghost danger-text" data-del>${icon('trash')} Delete</button>` : ''}
          <button class="btn primary grow" type="submit">${icon('check')} Save</button>
        </div>
      </form>`,
    onMount(root, close) {
      const form = root.querySelector('#txnForm');
      const newCat = root.querySelector('#newCat');
      const newName = root.querySelector('#newCatName');
      const showNewCat = () => {
        newCat.hidden = form.category.value !== NEW_CAT;
        if (!newCat.hidden) newName.focus();
      };
      /** Create the typed category and select it; false (with a message) if it can't be made. */
      const createCat = () => {
        try {
          t.category = addCategory(t.type, newName.value, root.querySelector('#newCatEmoji').value);
        } catch (err) { toast(err.message); newName.focus(); return false; }
        form.category.innerHTML = catOptions(t.type);
        newName.value = '';
        newCat.hidden = true;
        toast(`Category “${t.category}” added 💕`);
        return true;
      };
      form.category.addEventListener('change', () => {
        if (form.category.value !== NEW_CAT) t.category = form.category.value;
        showNewCat();
      });
      root.querySelector('[data-add-cat]').addEventListener('click', createCat);
      newName.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); createCat(); } });
      form.querySelectorAll('[name=type]').forEach((r) => r.addEventListener('change', () => {
        t.type = r.value;
        t.category = categories(r.value)[0][0];
        form.category.innerHTML = catOptions(r.value);
        showNewCat();
      }));
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (form.category.value === NEW_CAT && !createCat()) return;
        const d = formData(form);
        upsert('txns', { ...(existing || {}), ...d, amount: Math.round(parseFloat(d.amount) * 100) / 100 });
        month = monthKey(d.date);
        close();
        toast(existing ? 'Record updated' : 'Record saved 💕');
      });
      root.querySelector('[data-del]')?.addEventListener('click', async () => {
        close();
        if (await confirmSheet('Delete this record?')) { remove('txns', existing.id); toast('Record deleted'); }
      });
    },
  });
}

// ---------- Manage categories ----------
function openCategoryManager(type = 'out') {
  const draw = () => {
    const own = ownCategories(type);
    return own.length ? own.map((c) => `
      <li class="list-row" data-cat="${c.id}">
        <input class="emoji-input" value="${esc(c.emoji)}" maxlength="4" aria-label="Emoji for ${esc(c.name)}" data-emoji>
        <input class="grow" value="${esc(c.name)}" maxlength="24" aria-label="Category name" data-name>
        <button type="button" class="icon-btn sm" data-del-cat aria-label="Delete ${esc(c.name)}">${icon('trash')}</button>
      </li>`).join('') : '<li class="muted small">No categories of your own yet — add one below.</li>';
  };
  const builtIns = (type) => BUILT_IN[type].map(([c, e]) => `${e} ${esc(c)}`).join(' · ');

  openSheet({
    title: 'My categories',
    body: `
      <div class="segmented" role="radiogroup" aria-label="Category type">
        <label><input type="radio" name="catType" value="out" ${type === 'out' ? 'checked' : ''}><span>${icon('arrowUp')} Expense</span></label>
        <label><input type="radio" name="catType" value="in" ${type === 'in' ? 'checked' : ''}><span>${icon('arrowDown')} Income</span></label>
      </div>
      <ul class="lists-edit mt" id="catsEdit">${draw()}</ul>
      <div class="row gap mt">
        <input class="emoji-input" id="newEmoji" value="${DEFAULT_EMOJI}" maxlength="4" aria-label="New category emoji">
        <input class="grow" id="newCatName" maxlength="24" placeholder="New category name" aria-label="New category name">
        <button type="button" class="btn" data-add-cat>${icon('plus')} Add</button>
      </div>
      <p class="hint mt">Renaming a category updates its old records too. Deleting one moves its records to Others.</p>
      <p class="hint mt" id="builtIns">Always there: ${builtIns(type)}</p>
      <button class="btn primary block mt" data-close>Done</button>`,
    onMount(root, close) {
      const ul = root.querySelector('#catsEdit');
      const redraw = () => {
        ul.innerHTML = draw();
        root.querySelector('#builtIns').innerHTML = `Always there: ${builtIns(type)}`;
      };
      root.querySelectorAll('[name=catType]').forEach((r) => r.addEventListener('change', () => { type = r.value; redraw(); }));
      ul.addEventListener('change', (e) => {
        const li = e.target.closest('[data-cat]');
        if (!li) return;
        try {
          editCategory(li.dataset.cat, li.querySelector('[data-name]').value, li.querySelector('[data-emoji]').value);
        } catch (err) { toast(err.message); }
        redraw();
      });
      ul.addEventListener('click', async (e) => {
        const btn = e.target.closest('[data-del-cat]');
        if (!btn) return;
        const id = btn.closest('[data-cat]').dataset.cat;
        const n = recordCount(id);
        if (!n) { deleteCategory(id); redraw(); toast('Category deleted'); return; }
        // Records would move: confirm first, then come back here.
        close();
        if (await confirmSheet(`${n} record${n === 1 ? '' : 's'} in this category will move to Others.`)) { deleteCategory(id); toast('Category deleted'); }
        openCategoryManager(type);
      });
      const add = () => {
        try {
          addCategory(type, root.querySelector('#newCatName').value, root.querySelector('#newEmoji').value);
        } catch (err) { toast(err.message); return; }
        root.querySelector('#newCatName').value = '';
        root.querySelector('#newEmoji').value = DEFAULT_EMOJI;
        redraw();
      };
      root.querySelector('[data-add-cat]').addEventListener('click', add);
      root.querySelector('#newCatName').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    },
  });
}

export default {
  title: 'Expenses',
  fab: () => openTxnForm(),
  render() {
    const all = txnsInMonth(month);
    const tot = totals(all);
    const list = all
      .filter((t) => filter === 'all' || t.type === filter)
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''));

    const groups = new Map();
    for (const t of list) (groups.get(t.date) || groups.set(t.date, []).get(t.date)).push(t);

    return `
      <div class="month-nav">
        <button class="icon-btn" data-month="-1" aria-label="Previous month">${icon('left')}</button>
        <strong>${fmtMonth(month)}</strong>
        <button class="icon-btn" data-month="1" aria-label="Next month">${icon('right')}</button>
      </div>

      <section class="stats three">
        <div class="stat"><span class="stat-label">Spent</span><span class="stat-val out">${rmStat(tot.out)}</span></div>
        <div class="stat"><span class="stat-label">Income</span><span class="stat-val in">${rmStat(tot.in)}</span></div>
        <div class="stat"><span class="stat-label">Balance</span><span class="stat-val ${tot.balance < 0 ? 'out' : ''}">${rmStat(tot.balance)}</span></div>
      </section>

      <section class="card">
        <div class="row between"><h3 class="card-title">Spending by category</h3><button class="link" data-cats>${icon('edit')} Categories</button></div>
        ${categoryBars(byCategory(all, 'out'))}
      </section>

      <div class="chips">
        ${[['all', 'All'], ['out', 'Expenses'], ['in', 'Income']].map(([k, l]) =>
          `<button class="chip ${filter === k ? 'on' : ''}" data-filter="${k}">${l}</button>`).join('')}
      </div>

      ${list.length ? [...groups].map(([date, items]) => {
        const dayOut = items.filter((t) => t.type === 'out').reduce((a, t) => a + +t.amount, 0);
        return `<section class="day-group">
          <div class="day-head"><span>${fmtDateLong(date)} <span class="muted">· ${relDays(date)}</span></span>${dayOut ? `<span class="muted">${rm(dayOut)}</span>` : ''}</div>
          <div class="list">${items.map(txnRow).join('')}</div>
        </section>`;
      }).join('') : `<div class="empty">
          <div class="empty-emoji">🧾</div>
          <p>No records for ${fmtMonth(month)}.</p>
          <button class="btn primary" data-add>${icon('plus')} Add record</button>
        </div>`}
    `;
  },
  mount(root, rerender) {
    root.querySelectorAll('[data-month]').forEach((b) => b.addEventListener('click', () => {
      month = shiftMonth(month, +b.dataset.month); rerender();
    }));
    root.querySelectorAll('[data-filter]').forEach((b) => b.addEventListener('click', () => {
      filter = b.dataset.filter; rerender();
    }));
    root.querySelector('[data-add]')?.addEventListener('click', () => openTxnForm());
    root.querySelector('[data-cats]').addEventListener('click', () => openCategoryManager());
    bindTxnRows(root);
  },
};
