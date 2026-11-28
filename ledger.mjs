export const expenseCategories = ['housing', 'food', 'transport', 'entertainment', 'other'];
export const incomeCategories = ['salary', 'other'];

export function parseAmount(value) {
    const match = typeof value === 'string' && /^(\d{1,14})(?:\.(\d{1,2}))?$/.exec(value.trim());
    if (!match) return null;

    const cents = Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
    return Number.isSafeInteger(cents) ? cents : null;
}

export function formatAmount(cents) {
    const integer = BigInt(cents);
    const absolute = integer < 0n ? -integer : integer;
    return (integer < 0n ? '-' : '') + String(absolute / 100n) + '.' + String(absolute % 100n).padStart(2, '0');
}

export function validateTransaction({ type, category, amount, description }) {
    const allowed = type === 'expense' ? expenseCategories : type === 'income' ? incomeCategories : [];
    const amountCents = parseAmount(amount);
    const note = typeof description === 'string' ? description.trim() : '';
    if (!allowed.includes(category)) throw new Error('Choose a category for this transaction type.');
    if (amountCents === null || amountCents === 0) throw new Error('Enter a positive amount with up to two decimal places.');
    if ((type === 'expense' && !note) || note.length > 200) throw new Error('Enter a note of up to 200 characters.');
    return { type, category, amountCents, description: note || 'Income' };
}

export function saveTransaction(entries, id, changes, date) {
    const validated = validateTransaction(changes);
    const existing = entries.find((entry) => entry.id === id);
    if (!existing) return [...entries, { ...validated, id, date }];
    return entries.map((entry) => entry.id === id ? { ...entry, ...validated } : entry);
}

export function deleteTransaction(entries, id) {
    return entries.filter((entry) => entry.id !== id);
}

export function readStoredData(raw) {
    const stored = raw ? JSON.parse(raw) : {};
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)
        || (stored.transactions !== undefined && !Array.isArray(stored.transactions))) {
        throw new Error('Invalid stored data.');
    }

    const transactions = (stored.transactions ?? []).map((entry) => {
        if (!entry || typeof entry.id !== 'string' || typeof entry.date !== 'string') throw new Error('Invalid stored transaction.');
        const category = entry.category === 'salary' && entry.type === 'expense' ? 'other'
            : entry.type === 'income' && !incomeCategories.includes(entry.category) ? 'other' : entry.category;
        const amount = Number.isSafeInteger(entry.amountCents) && entry.amountCents >= 0
            ? formatAmount(entry.amountCents)
            : typeof entry.amount === 'number' && Number.isFinite(entry.amount) ? entry.amount.toFixed(2) : '';
        const description = typeof entry.description === 'string' ? entry.description.slice(0, 200) : 'Imported transaction';
        return saveTransaction([], entry.id, { type: entry.type, category, amount, description }, entry.date)[0];
    });
    if (new Set(transactions.map(({ id }) => id)).size !== transactions.length) throw new Error('Duplicate stored transaction IDs.');

    const legacyCents = (value) => typeof value === 'number' && Number.isFinite(value) ? parseAmount(value.toFixed(2)) ?? 0 : 0;
    const toCents = (value) => stored.version === 2
        ? (Number.isSafeInteger(value) && value >= 0 ? value : 0)
        : legacyCents(value);
    const budgets = Object.fromEntries(expenseCategories.map((category) => [category, toCents(stored.budgets?.[category])]));
    return { transactions, budgets, savingsGoal: toCents(stored.savingsGoal) };
}

export function summarize(entries) {
    let income = 0n;
    let expense = 0n;
    const categories = Object.fromEntries(expenseCategories.map((category) => [category, 0n]));
    const trend = [];
    for (const entry of entries) {
        const amount = BigInt(entry.amountCents);
        if (entry.type === 'income') income += amount;
        else {
            expense += amount;
            categories[entry.category] += amount;
        }
        trend.push(income - expense);
    }
    return { income, expense, balance: income - expense, categories, trend };
}
