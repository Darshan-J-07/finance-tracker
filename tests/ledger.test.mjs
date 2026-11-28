import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deleteTransaction, formatAmount, parseAmount, readStoredData, saveTransaction, summarize, validateTransaction } from '../ledger.mjs';

const expense = { type: 'expense', category: 'food', amount: '12.50', description: 'Lunch' };
const income = { type: 'income', category: 'salary', amount: '25.75', description: '' };
const save = (entries, id, value, date = '29/11/2026') => saveTransaction(entries, id, value, date);

test('rejects a zero-value transaction', () => assert.throws(() => validateTransaction({ ...expense, amount: '0.00' })));
test('rejects negative amounts', () => assert.throws(() => validateTransaction({ ...expense, amount: '-0.01' })));
test('adds decimal inputs exactly', () => {
    const entries = save(save([], 'a', { ...expense, amount: '0.10' }), 'b', { ...expense, amount: '0.20' });
    assert.equal(summarize(entries).expense, 30n);
});
test('handles the largest safe transaction and aggregates beyond one safe integer', () => {
    const max = '90071992547409.91';
    assert.equal(parseAmount(max), Number.MAX_SAFE_INTEGER);
    assert.equal(parseAmount('90071992547409.92'), null);
    const entries = save(save([], 'a', { ...income, amount: max }), 'b', { ...income, amount: max });
    assert.equal(formatAmount(summarize(entries).balance), '180143985094819.82');
});
test('rejects invalid text, excess precision, categories, and missing notes', () => {
    for (const amount of ['', 'NaN', '10rupees', '1e3', '0.001']) assert.equal(parseAmount(amount), null);
    assert.throws(() => validateTransaction({ ...expense, category: 'salary' }));
    assert.throws(() => validateTransaction({ ...expense, description: '   ' }));
});
test('deletes only the selected transaction', () => {
    const entries = save(save([], 'a', expense), 'b', income);
    assert.deepEqual(deleteTransaction(entries, 'a'), [entries[1]]);
    assert.equal(entries.length, 2);
});
test('edits the original record while preserving ID and date', () => {
    const entries = save([], 'a', expense);
    const edited = save(entries, 'a', income, '30/11/2026');
    assert.deepEqual(edited, [{ ...validateTransaction(income), id: 'a', date: '29/11/2026' }]);
    assert.equal(entries[0].description, 'Lunch');
});
test('calculates exact totals and preserves negative running balance', () => {
    const result = summarize(save(save([], 'a', expense), 'b', income));
    assert.deepEqual([result.income, result.expense, result.balance], [2575n, 1250n, 1325n]);
    assert.deepEqual(result.trend, [-1250n, 1325n]);
});
test('counts only expenses in category totals', () => {
    const result = summarize(save(save([], 'a', { ...expense, category: 'other' }), 'b', { ...income, category: 'other' }));
    assert.deepEqual(result.categories, { housing: 0n, food: 0n, transport: 0n, entertainment: 0n, other: 1250n });
});
test('summarizes an empty ledger', () => {
    const result = summarize([]);
    assert.deepEqual([result.income, result.expense, result.balance, result.trend], [0n, 0n, 0n, []]);
});
test('reads legacy rupee storage and round trips integer data', () => {
    const legacy = readStoredData(JSON.stringify({
        transactions: [{ ...expense, amount: 12.50, id: 'a', date: '29/11/2026' }],
        budgets: { food: 10.25 },
        savingsGoal: 125.20
    }));
    assert.equal(legacy.transactions[0].amountCents, 1250);
    assert.equal(legacy.budgets.food, 1025);
    assert.equal(legacy.savingsGoal, 12520);
    assert.deepEqual(readStoredData(JSON.stringify({ ...legacy, version: 2 })), legacy);
});
test('rejects malformed or unsupported stored records', () => {
    assert.throws(() => readStoredData('broken JSON'));
    assert.throws(() => readStoredData('{"transactions":[null]}'));
});
