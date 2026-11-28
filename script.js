import { deleteTransaction, formatAmount, parseAmount, readStoredData, saveTransaction, summarize } from './ledger.mjs';


let transactions = [];
let budgets = { housing: 0, food: 0, transport: 0, entertainment: 0, other: 0 };
let savingsGoal = 0;
let editingId = null;
let storageWritable = true;
let chartInstance = null; 
let overviewChartInstance = null; 
let trendChartInstance = null; 

const categories = {
    housing: { name: 'Housing & Utilities', icon: 'home', color: '#8b5cf6' },
    food: { name: 'Food & Dining', icon: 'restaurant', color: '#f59e0b' },
    transport: { name: 'Transportation', icon: 'directions_car', color: '#3b82f6' },
    entertainment: { name: 'Entertainment', icon: 'movie', color: '#ec4899' },
    salary: { name: 'Salary / Income', icon: 'payments', color: '#10b981' },
    other: { name: 'Other', icon: 'more_horiz', color: '#94a3b8' }
};

const navLinks = document.querySelectorAll('.nav-item');
const tabPanes = document.querySelectorAll('.tab-pane');

for (let i = 0; i < navLinks.length; i++) {
    navLinks[i].addEventListener('click', function(e) {
        e.preventDefault();
        
        for (let j = 0; j < navLinks.length; j++) {
            navLinks[j].classList.remove('active');
            tabPanes[j].classList.remove('active');
        }

        this.classList.add('active');
        
        let selectedTab = this.getAttribute('data-tab');
        document.getElementById('tab-' + selectedTab).classList.add('active');
    });
}

const form = document.getElementById('transaction-form');
const status = document.getElementById('transaction-status');
const submitButton = form.querySelector('[type="submit"]');
const cancelEdit = document.getElementById('cancel-edit');
const storageStatus = document.getElementById('storage-status');
const storageKey = 'financeAppData';

function exitEdit() {
    editingId = null;
    submitButton.textContent = 'Add Transaction';
    cancelEdit.hidden = true;
    form.reset();
    resetCategoryOptions();
}

cancelEdit.addEventListener('click', () => {
    exitEdit();
    status.textContent = 'Edit canceled.';
});

form.addEventListener('submit', (event) => {
    event.preventDefault();
    const type = form.querySelector('[name="type"]:checked').value;
    try {
        transactions = saveTransaction(transactions, editingId || crypto.randomUUID(), {
            type,
            category: document.getElementById('category').value,
            amount: document.getElementById('amount').value,
            description: document.getElementById('description').value
        }, new Date().toLocaleDateString('en-IN'));
    } catch (error) {
        status.textContent = error.message;
        return;
    }
    status.textContent = editingId ? 'Transaction updated.' : 'Transaction added.';
    exitEdit();
    saveData();
    updateUI();
});

const typeRadios = document.getElementsByName('type');
for (let i = 0; i < typeRadios.length; i++) {
    typeRadios[i].addEventListener('change', function() {
        resetCategoryOptions(this.value);
    });
}

function resetCategoryOptions(selectedType = 'expense') {
    const categorySelect = document.getElementById('category');
    const options = categorySelect.options;
    const noteGroup = document.getElementById('note-group');
    const noteInput = document.getElementById('description');

    if (selectedType === 'income') {
        noteGroup.style.display = 'none';
        noteInput.removeAttribute('required');
    } else {
        noteGroup.style.display = 'flex';
        noteInput.setAttribute('required', 'true');
    }

    for (let i = 1; i < options.length; i++) {
        const val = options[i].value;
        const available = selectedType === 'income' ? val === 'salary' || val === 'other' : val !== 'salary';
        options[i].hidden = !available;
        options[i].disabled = !available;
    }
    categorySelect.selectedIndex = 0;
}
resetCategoryOptions('expense');

const transactionLists = [document.getElementById('transaction-list'), document.getElementById('recent-transaction-list')];
for (let i = 0; i < transactionLists.length; i++) {
    transactionLists[i].addEventListener('click', function(e) {
        const button = e.target.closest('button[data-id]');
        if (!button) return;
        const { id, action } = button.dataset;
        if (action === 'delete') {
            transactions = deleteTransaction(transactions, id);
            if (editingId === id) exitEdit();
            saveData();
            updateUI();
            this.querySelector('button[data-id]')?.focus();
            return;
        }
        const entry = transactions.find((transaction) => transaction.id === id);
        if (!entry) return;
        editingId = id;
        document.querySelector('[data-tab="transactions"]').click();
        form.querySelector('[name="type"][value="' + entry.type + '"]').checked = true;
        resetCategoryOptions(entry.type);
        document.getElementById('amount').value = formatAmount(entry.amountCents);
        document.getElementById('category').value = entry.category;
        document.getElementById('description').value = entry.description;
        submitButton.textContent = 'Save Changes';
        cancelEdit.hidden = false;
        status.textContent = 'Editing transaction.';
        document.getElementById('amount').focus();
    });
}

function updateUI() {
    let listEl = document.getElementById('transaction-list');
    let recentListEl = document.getElementById('recent-transaction-list');
    
    listEl.innerHTML = '';
    recentListEl.innerHTML = '';

    const { income, expense, balance, categories: spent, trend } = summarize(transactions);
    const chartAmount = (cents) => Number(cents) / 100;

    const today = new Date();
    document.getElementById('reports-date').textContent = today.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });

    if (transactions.length === 0) {
        listEl.innerHTML = '<li class="empty-state">No transactions recorded.</li>';
        recentListEl.innerHTML = '<li class="empty-state">No recent activity.</li>';
    } else {
        for (let i = transactions.length - 1; i >= 0; i--) {
            let t = transactions[i];

            const li = buildTransactionItem(t);
            listEl.appendChild(li);

            if (transactions.length - i <= 5) {
                recentListEl.appendChild(li.cloneNode(true));
            }
        }
    }

    document.getElementById('total-balance').textContent = '₹' + formatAmount(balance);
    document.getElementById('total-income').textContent = '+₹' + formatAmount(income);
    document.getElementById('total-expense').textContent = '-₹' + formatAmount(expense);

    renderChart(Object.fromEntries(Object.entries(spent).map(([category, amount]) => [category, chartAmount(amount)])));
    renderOverviewChart(chartAmount(income), chartAmount(expense));
    renderTrendChart(transactions.map((entry) => entry.date), trend.map(chartAmount));
    renderBudget(spent);
    updateSavingsUI(balance);
}

function buildTransactionItem(t) {
    const li = document.createElement('li');
    li.className = 'transaction-item ' + (t.type === 'income' ? 'income-item' : 'expense-item');
    const cat = categories[t.category] || categories.other;
    li.innerHTML = `
        <div class="t-info">
            <div class="t-icon" style="background:${cat.color}22; color:${cat.color}">
                <span class="material-symbols-rounded">${cat.icon}</span>
            </div>
            <div class="t-details">
                <h4></h4>
                <p>${cat.name}</p>
            </div>
        </div>
        <div class="t-action">
            <span class="t-amount">${t.type==='income'?'+':'-'}₹${formatAmount(t.amountCents)}</span>
            <button type="button" class="delete-btn edit-btn" data-action="edit" aria-label="Edit transaction"><span class="material-symbols-rounded" aria-hidden="true">edit</span></button>
            <button type="button" class="delete-btn" data-action="delete" aria-label="Delete transaction"><span class="material-symbols-rounded" aria-hidden="true">delete</span></button>
        </div>
    `;
    li.querySelector('h4').textContent = t.description;
    li.querySelector('.t-details p').append(' • ', t.date);
    for (const button of li.querySelectorAll('[data-action]')) button.dataset.id = t.id;
    return li;
}

function renderChart(graphData) {
    const ctx = document.getElementById('expenseChart');
    if (!ctx || typeof Chart === 'undefined') return;
    
    const labels = [];
    const datavals = [];
    const colors = [];

    for (let key in graphData) {
        if(graphData[key] > 0) {
            labels.push(categories[key].name);
            datavals.push(graphData[key]);
            colors.push(categories[key].color);
        }
    }

    if (chartInstance !== null) { chartInstance.destroy(); }
    
    chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{ data: datavals, backgroundColor: colors, borderWidth: 0 }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%',
            plugins: { legend: { position: 'right', labels: { color: '#94a3b8', font: { family: 'Outfit', size: 12 } } } }
        }
    });
}

function renderOverviewChart(income, expense) {
    const ctx = document.getElementById('overviewChart');
    if (!ctx || typeof Chart === 'undefined') return;

    if (overviewChartInstance !== null) { overviewChartInstance.destroy(); }

    overviewChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Overview'],
            datasets: [
                { label: 'Income', data: [income], backgroundColor: '#10b981', borderRadius: 8 },
                { label: 'Expense', data: [expense], backgroundColor: '#f43f5e', borderRadius: 8 }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
                x: { grid: { display: false }, ticks: { display: false } }
            },
            plugins: { legend: { position: 'top', labels: { color: '#94a3b8', font: { family: 'Outfit' } } } }
        }
    });
}

function renderTrendChart(labels, data) {
    const ctx = document.getElementById('trendChart');
    if (!ctx || typeof Chart === 'undefined') return;

    if (trendChartInstance !== null) { trendChartInstance.destroy(); }

    if(labels.length === 0) {
        labels = [new Date().toLocaleDateString('en-IN')];
        data = [0];
    }

    trendChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Balance',
                data: data,
                borderColor: '#0ea5e9', 
                backgroundColor: 'rgba(14, 165, 233, 0.1)',
                borderWidth: 3,
                pointBackgroundColor: '#0ea5e9',
                pointHoverRadius: 6,
                pointRadius: 4,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
                x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
            },
            plugins: { legend: { display: false } }
        }
    });
}

function renderBudget(spentData) {
    const budgetList = document.getElementById('budget-list');
    if (!budgetList) return;
    budgetList.innerHTML = '';

    for (let cat in budgets) {
        let limit = budgets[cat];
        let spent = spentData[cat] || 0n;
        let percentage = limit > 0 ? (Number(spent) / limit) * 100 : 0;
        if (percentage > 100) percentage = 100;
        
        let c = categories[cat];
        let barColor = spent > limit && limit > 0 ? '#ef4444' : c.color;

        let div = document.createElement('div');
        div.className = 'budget-item';
        div.innerHTML = `
            <div class="budget-header">
                <div class="budget-info">
                    <div class="budget-icon" style="background:${c.color}22; color:${c.color}">
                        <span class="material-symbols-rounded">${c.icon}</span>
                    </div>
                    <div>
                        <h4 style="font-size:0.95rem; font-weight:500;">${c.name}</h4>
                        <p style="font-size:0.8rem; color:#94a3b8;">₹${formatAmount(spent)} spent</p>
                    </div>
                </div>
                <div>
                   <input type="number" class="budget-limit-input" min="0" step="0.01" aria-label="${c.name} budget limit" data-cat="${cat}" value="${limit > 0 ? formatAmount(limit) : ''}" placeholder="Set Limit ₹">
                </div>
            </div>
            <div class="budget-progress">
                <div class="budget-fill" style="width:${percentage}%; background:${barColor}"></div>
            </div>
        `;
        budgetList.appendChild(div);
    }
}

document.getElementById('budget-list').addEventListener('change', function(e) {
    if (e.target.classList.contains('budget-limit-input')) {
        let cat = e.target.getAttribute('data-cat');
        const amount = e.target.value === '' ? 0 : parseAmount(e.target.value);
        if (amount === null || e.target.validity.badInput) {
            e.target.value = budgets[cat] ? formatAmount(budgets[cat]) : '';
            storageStatus.textContent = 'Enter a nonnegative budget with up to two decimal places.';
            return;
        }
        budgets[cat] = amount;
        saveData();
        updateUI(); 
    }
});

document.getElementById('savings-goal-input').addEventListener('change', function(e) {
    const amount = e.target.value === '' ? 0 : parseAmount(e.target.value);
    if (amount === null || e.target.validity.badInput) {
        e.target.value = savingsGoal ? formatAmount(savingsGoal) : '';
        storageStatus.textContent = 'Enter a nonnegative savings goal with up to two decimal places.';
        return;
    }
    savingsGoal = amount;
    saveData();
    updateUI(); 
});

function updateSavingsUI(currentBalance) {
    let saved = currentBalance > 0n ? currentBalance : 0n;
    let percentage = savingsGoal > 0 ? (Number(saved) / savingsGoal) * 100 : 0;
    
    let visualPercentage = percentage > 100 ? 100 : percentage;

    document.getElementById('savings-current').textContent = '₹' + formatAmount(saved) + ' Saved';
    document.getElementById('savings-target').textContent = 'Target: ₹' + formatAmount(savingsGoal);
    document.getElementById('savings-percentage').textContent = percentage.toFixed(1) + '% Achieved';
    document.getElementById('savings-fill').style.width = visualPercentage + '%';
    
    if (percentage >= 100 && savingsGoal > 0) {
        document.getElementById('savings-fill').style.background = '#8b5cf6'; 
    } else {
        document.getElementById('savings-fill').style.background = '#10b981'; 
    }
}

function saveData() {
    if (!storageWritable) return;
    try {
        localStorage.setItem(storageKey, JSON.stringify({ version: 2, transactions, budgets, savingsGoal }));
        storageStatus.textContent = '';
    } catch {
        storageStatus.textContent = 'Browser storage is unavailable. Changes may be lost on reload.';
    }
}

function loadData() {
    try {
        ({ transactions, budgets, savingsGoal } = readStoredData(localStorage.getItem(storageKey)));
        document.getElementById('savings-goal-input').value = savingsGoal > 0 ? formatAmount(savingsGoal) : '';
    } catch {
        storageWritable = false;
        storageStatus.textContent = 'Saved data could not be read. It has been preserved. Changes in this session are temporary.';
    }
}

loadData();
updateUI();
