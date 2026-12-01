// Expense & income categories: the built-in set plus Mimi's own (state.customCategories).
// Records keep the category name, so renaming one updates its records and deleting one moves them to "Others".
import { getState, update } from './store.js';
import { uid } from './util.js';

export const BUILT_IN = {
  out: [
    ['Food', '🍛'], ['Groceries', '🛒'], ['Transport', '⛽'], ['Bills & Utilities', '💡'],
    ['Shopping', '🛍️'], ['Beauty & Self-care', '💅'], ['Health', '💊'], ['Entertainment', '🎬'],
    ['Education', '📚'], ['Family', '👨‍👩‍👧'], ['Charity', '🤲'], ['Kutu', '🤝'], ['Others', '📦'],
  ],
  in: [
    ['Salary', '💼'], ['Side income', '💸'], ['Kutu', '🤝'], ['Gift', '🎁'], ['Others', '📦'],
  ],
};
export const OTHERS = 'Others';
export const DEFAULT_EMOJI = '🏷️';

/** Her own categories of a type: { id, type, name, emoji }. */
export const ownCategories = (type, state = getState()) => (state.customCategories || []).filter((c) => c.type === type);

/** Every category of a type as [name, emoji]: built-in ones, then her own, with "Others" last. */
export function categories(type, state = getState()) {
  const base = BUILT_IN[type] || [];
  return [
    ...base.filter(([c]) => c !== OTHERS),
    ...ownCategories(type, state).map((c) => [c.name, c.emoji]),
    ...base.filter(([c]) => c === OTHERS),
  ];
}

export const catEmoji = (type, cat) => categories(type).find(([c]) => c === cat)?.[1] || '📦';

/** Why a name can't be used (empty / taken), or '' if it is fine. */
export function nameProblem(type, name, exceptId = null) {
  const n = name.trim().toLowerCase();
  if (!n) return 'Please type a name';
  const own = ownCategories(type).find((c) => c.id === exceptId);
  const taken = categories(type).some(([c]) => c.toLowerCase() === n && c !== own?.name);
  return taken ? `“${name.trim()}” already exists` : '';
}

/** Add a category; returns its name, or throws with a readable message. */
export function addCategory(type, name, emoji) {
  const problem = nameProblem(type, name);
  if (problem) throw new Error(problem);
  const cat = { id: uid(), type, name: name.trim(), emoji: emoji.trim() || DEFAULT_EMOJI };
  update((s) => { s.customCategories = [...(s.customCategories || []), cat]; });
  return cat.name;
}

/** Rename / re-emoji one of her categories; its records follow the new name. */
export function editCategory(id, name, emoji) {
  const cat = (getState().customCategories || []).find((c) => c.id === id);
  if (!cat) return;
  const problem = nameProblem(cat.type, name, id);
  if (problem) throw new Error(problem);
  const next = name.trim();
  update((s) => {
    s.txns.forEach((t) => { if (t.type === cat.type && t.category === cat.name) t.category = next; });
    Object.assign(s.customCategories.find((c) => c.id === id), { name: next, emoji: emoji.trim() || DEFAULT_EMOJI });
  });
}

/** Number of records in one of her categories. */
export function recordCount(id) {
  const cat = (getState().customCategories || []).find((c) => c.id === id);
  return cat ? getState().txns.filter((t) => t.type === cat.type && t.category === cat.name).length : 0;
}

/** Delete one of her categories; its records move to "Others". */
export function deleteCategory(id) {
  update((s) => {
    const cat = (s.customCategories || []).find((c) => c.id === id);
    if (!cat) return;
    s.txns.forEach((t) => { if (t.type === cat.type && t.category === cat.name) t.category = OTHERS; });
    s.customCategories = s.customCategories.filter((c) => c.id !== id);
  });
}
