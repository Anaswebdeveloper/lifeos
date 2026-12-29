(function () {
  'use strict';

  var S = window.LifeOSStore;
  var Life = window.LifeOS;

  // Page definition for Finance Tracker
  var def = {
    subtitle: 'Track accounts, transactions, and budgets',
    render: function (content, id) {
      var container = document.getElementById('page-root');
      container.innerHTML = '';

      var h1 = document.createElement('h1');
      h1.textContent = Life.TITLES.finance || 'Finance Tracker';
      container.appendChild(h1);

      var subtitle = document.createElement('p');
      subtitle.className = 'page-subtitle';
      subtitle.textContent = this.subtitle;
      container.appendChild(subtitle);

      var finance = S.get('finance', { accounts: [], txns: [], budgets: [] });

      // Accounts section
      var accountsSection = document.createElement('div');
      accountsSection.className = 'page-section';

      var accountsHeader = document.createElement('h2');
      accountsHeader.textContent = 'Accounts';
      accountsSection.appendChild(accountsHeader);

      if (finance.accounts.length === 0) {
        var empty = document.createElement('p');
        empty.className = 'empty-state';
        empty.textContent = 'No accounts added. Click below to add one.';
        accountsSection.appendChild(empty);
      } else {
        var ul = document.createElement('ul');
        ul.className = 'list-unstyled';
        finance.accounts.forEach(function (acct) {
          var li = document.createElement('li');
          li.className = 'list-item';
          li.innerHTML = '<strong>' + acct.name + '</strong> — ' + (acct.type || '—');
          ul.appendChild(li);
        });
        accountsSection.appendChild(ul);
      }

      var addAcctBtn = document.createElement('button');
      addAcctBtn.className = 'btn-secondary small';
      addAcctBtn.textContent = 'Add Account';
      addAcctBtn.onclick = function () {
        var name = prompt('Account name:');
        if (name) {
          var accts = S.get('finance', { accounts: [], txns: [], budgets: [] }).accounts;
          accts.push({ name: name, type: null });
          S.set('finance', { accounts: accts, txns: finance.txns, budgets: finance.budgets });
          LifeOS.reloadPage();
        }
      };
      accountsSection.appendChild(addAcctBtn);

      // Transactions section
      var txnsSection = document.createElement('div');
      txnsSection.className = 'page-section';

      var txnsHeader = document.createElement('h2');
      txnsHeader.textContent = 'Transactions';
      txnsSection.appendChild(txnsHeader);

      if (finance.txns.length === 0) {
        var empty2 = document.createElement('p');
        empty2.className = 'empty-state';
        empty2.textContent = 'No transactions yet.';
        txnsSection.appendChild(empty2);
      } else {
        var ul2 = document.createElement('ul');
        ul2.className = 'list-unstyled';
        finance.txns.forEach(function (txn) {
          var li = document.createElement('li');
          li.className = 'list-item';
          var date = txn.date ? new Date(txn.date).toLocaleDateString() : '—';
          li.innerHTML = '<span class="muted">' + date + '</span> ' + txn.description + ' — ' + (txn.amount > 0 ? '+' : '') + '$' + Math.abs(txn.amount).toFixed(2);
          ul2.appendChild(li);
        });
        txnsSection.appendChild(ul2);
      }

      var addTxnBtn = document.createElement('button');
      addTxnBtn.className = 'btn-secondary small';
      addTxnBtn.textContent = 'Add Transaction';
      addTxnBtn.onclick = function () {
        var desc = prompt('Transaction description:');
        var amt = prompt('Amount (number):');
        if (desc && amt !== null) {
          var txns = S.get('finance', { accounts: [], txns: [], budgets: [] }).txns;
          txns.push({ description: desc, amount: parseFloat(amt) });
          S.set('finance', { accounts: finance.accounts, txns: txns, budgets: finance.budgets });
          LifeOS.reloadPage();
        }
      };
      txnsSection.appendChild(addTxnBtn);

      // Budgets section
      var budgetsSection = document.createElement('div');
      budgetsSection.className = 'page-section';

      var budgetsHeader = document.createElement('h2');
      budgetsHeader.textContent = 'Budgets';
      budgetsSection.appendChild(budgetsHeader);

      if (finance.budgets.length === 0) {
        var empty3 = document.createElement('p');
        empty3.className = 'empty-state';
        empty3.textContent = 'No budgets set. Add a budget to set limits.';
        budgetsSection.appendChild(empty3);
      } else {
        var ul3 = document.createElement('ul');
        ul3.className = 'list-unstyled';
        finance.budgets.forEach(function (budget) {
          var li = document.createElement('li');
          li.className = 'list-item';
          li.innerHTML = '<strong>' + budget.category + '</strong> — Limit: $' + budget.limit.toFixed(2) + ' — Spent: $' + (budget.spent || 0).toFixed(2);
          ul3.appendChild(li);
        });
        budgetsSection.appendChild(ul3);
      }

      var addBudgetBtn = document.createElement('button');
      addBudgetBtn.className = 'btn-secondary small';
      addBudgetBtn.textContent = 'Add Budget';
      addBudgetBtn.onclick = function () {
        var cat = prompt('Budget category:');
        var lim = prompt('Limit amount:');
        if (cat && lim !== null) {
          var budgets = S.get('finance', { accounts: [], txns: [], budgets: [] }).budgets;
          budgets.push({ category: cat, limit: parseFloat(lim), spent: 0 });
          S.set('finance', { accounts: finance.accounts, txns: finance.txns, budgets: budgets });
          LifeOS.reloadPage();
        }
      };
      budgetsSection.appendChild(addBudgetBtn);

      container.appendChild(accountsSection);
      container.appendChild(txnsSection);
      container.appendChild(budgetsSection);
    }
  };

  Life.Page.register('finance', def);
})();