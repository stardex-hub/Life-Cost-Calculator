/* ===== Life Cost Calculator — app.js ===== */

(function () {
  'use strict';

  // ——— DOM refs ———
  const $ = id => document.getElementById(id);

  const salary       = $('salary');
  const workDays     = $('work-days');
  const workHours    = $('work-hours');
  const incomePerDay = $('income-per-day');
  const incomePerHour= $('income-per-hour');

  const extraList    = $('extra-income-list');
  const addExtraBtn  = $('add-extra-income');
  const extraTotal   = $('extra-income-total');

  const expensesList = $('expenses-list');
  const addExpenseBtn= $('add-expense');
  const expensesTotal= $('expenses-total');

  const toggleIncome = $('toggle-income');
  const toggleRemainder = $('toggle-remainder');
  const foodPct      = $('food-pct');
  const funPct       = $('fun-pct');
  const foodPctVal   = $('food-pct-val');
  const funPctVal    = $('fun-pct-val');
  const foodAmount   = $('food-amount');
  const funAmount    = $('fun-amount');

  const investPct    = $('invest-pct');
  const investPctVal = $('invest-pct-val');
  const investAmount = $('invest-amount');
  const goalsList    = $('goals-list');
  const addGoalBtn   = $('add-goal');

  const itemPrice    = $('item-price');
  const lifeHours    = $('life-hours');
  const lifeDays     = $('life-days');

  const btnExport    = $('btn-export');
  const exportToast  = $('export-toast');

  // ——— State ———
  let budgetBase = 'income'; // 'income' | 'remainder'

  // ——— Helpers ———
  const fmt = n => {
    if (n == null || isNaN(n)) return '—';
    return Math.round(n).toLocaleString('ru-RU') + ' ₽';
  };

  const fmtShort = n => {
    if (n == null || isNaN(n)) return '—';
    return n.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
  };

  const FREQ_MULT = { month: 1, year: 1 / 12, week: 4.33, day: 30 };

  // ——— Dynamic row creation ———
  function createExtraRow(data = {}) {
    const row = document.createElement('div');
    row.className = 'dynamic-row';
    row.innerHTML = `
      <input type="text" placeholder="Источник" value="${data.name || ''}">
      <input type="number" placeholder="Сумма / мес" min="0" value="${data.amount || ''}">
      <button class="btn-remove" title="Удалить">×</button>`;
    row.querySelector('.btn-remove').addEventListener('click', () => {
      row.style.opacity = '0';
      row.style.transform = 'translateX(20px)';
      setTimeout(() => { row.remove(); recalc(); }, 250);
    });
    row.querySelectorAll('input').forEach(i => i.addEventListener('input', recalc));
    return row;
  }

  function createExpenseRow(data = {}) {
    const row = document.createElement('div');
    row.className = 'dynamic-row';
    row.innerHTML = `
      <input type="text" placeholder="Название" value="${data.name || ''}">
      <input type="number" placeholder="Сумма" min="0" value="${data.amount || ''}">
      <select>
        <option value="month"${data.freq === 'month' ? ' selected' : ''}>/ мес</option>
        <option value="year"${data.freq === 'year' ? ' selected' : ''}>/ год</option>
        <option value="week"${data.freq === 'week' ? ' selected' : ''}>/ нед</option>
        <option value="day"${data.freq === 'day' ? ' selected' : ''}>/ день</option>
      </select>
      <button class="btn-remove" title="Удалить">×</button>`;
    row.querySelector('.btn-remove').addEventListener('click', () => {
      row.style.opacity = '0';
      row.style.transform = 'translateX(20px)';
      setTimeout(() => { row.remove(); recalc(); }, 250);
    });
    row.querySelectorAll('input, select').forEach(i => i.addEventListener('input', recalc));
    row.querySelector('select').addEventListener('change', recalc);
    return row;
  }

  function createGoalRow(data = {}) {
    const row = document.createElement('div');
    row.className = 'dynamic-row';
    row.innerHTML = `
      <input type="text" placeholder="Цель" value="${data.name || ''}">
      <input type="number" placeholder="Сумма" min="0" value="${data.amount || ''}">
      <span class="goal-timeline">—</span>
      <button class="btn-remove" title="Удалить">×</button>`;
    row.querySelector('.btn-remove').addEventListener('click', () => {
      row.style.opacity = '0';
      row.style.transform = 'translateX(20px)';
      setTimeout(() => { row.remove(); recalc(); }, 250);
    });
    row.querySelectorAll('input').forEach(i => i.addEventListener('input', recalc));
    return row;
  }

  // ——— Add buttons ———
  addExtraBtn.addEventListener('click', () => { extraList.appendChild(createExtraRow()); });
  addExpenseBtn.addEventListener('click', () => { expensesList.appendChild(createExpenseRow()); });
  addGoalBtn.addEventListener('click', () => { goalsList.appendChild(createGoalRow()); });

  // ——— Toggle ———
  toggleIncome.addEventListener('click', () => { setBase('income'); });
  toggleRemainder.addEventListener('click', () => { setBase('remainder'); });

  function setBase(base) {
    budgetBase = base;
    toggleIncome.classList.toggle('active', base === 'income');
    toggleRemainder.classList.toggle('active', base === 'remainder');
    recalc();
  }

  // ——— Slider styling ———
  function styleRange(el) {
    const pct = ((el.value - el.min) / (el.max - el.min)) * 100;
    el.style.background = `linear-gradient(to right, var(--accent) ${pct}%, #e0e0e5 ${pct}%)`;
  }

  [foodPct, funPct, investPct].forEach(el => {
    el.addEventListener('input', () => { styleRange(el); recalc(); });
    styleRange(el);
  });

  // ——— Main calculation ———
  function recalc() {
    // 1) Income
    const sal = parseFloat(salary.value) || 0;
    const wd  = parseFloat(workDays.value) || 5;
    const wh  = parseFloat(workHours.value) || 8;

    const workDaysMonth = wd * 4.33;
    const workHoursMonth = workDaysMonth * wh;
    const perDay  = workDaysMonth > 0 ? sal / workDaysMonth : 0;
    const perHour = workHoursMonth > 0 ? sal / workHoursMonth : 0;

    incomePerDay.textContent  = fmt(perDay);
    incomePerHour.textContent = fmt(perHour);

    // 2) Extra income
    let extraSum = 0;
    extraList.querySelectorAll('.dynamic-row').forEach(row => {
      const v = parseFloat(row.querySelector('input[type="number"]').value) || 0;
      extraSum += v;
    });
    extraTotal.textContent = fmt(extraSum);

    const totalIncome = sal + extraSum;

    // 3) Expenses
    let expensesSum = 0;
    expensesList.querySelectorAll('.dynamic-row').forEach(row => {
      const v = parseFloat(row.querySelector('input[type="number"]').value) || 0;
      const f = row.querySelector('select').value;
      expensesSum += v * (FREQ_MULT[f] || 1);
    });
    expensesTotal.textContent = fmt(expensesSum);

    const remainder = totalIncome - expensesSum;
    const base = budgetBase === 'income' ? totalIncome : Math.max(remainder, 0);

    // 4) Budget sliders
    const fPct = parseFloat(foodPct.value);
    const ePct = parseFloat(funPct.value);
    foodPctVal.textContent = fPct + '%';
    funPctVal.textContent  = ePct + '%';
    const foodAmt = base * fPct / 100;
    const funAmt  = base * ePct / 100;
    foodAmount.textContent = fmt(foodAmt);
    funAmount.textContent  = fmt(funAmt);

    // 5) Invest
    const iPct = parseFloat(investPct.value);
    investPctVal.textContent = iPct + '%';
    const investAmt = base * iPct / 100;
    investAmount.textContent = fmt(investAmt);

    // 6) Goals
    goalsList.querySelectorAll('.dynamic-row').forEach(row => {
      const amt = parseFloat(row.querySelector('input[type="number"]').value) || 0;
      const tl  = row.querySelector('.goal-timeline');
      if (investAmt > 0 && amt > 0) {
        const months = amt / investAmt;
        if (months < 1) {
          tl.textContent = Math.ceil(months * 30) + ' дн.';
        } else if (months < 24) {
          tl.textContent = months.toFixed(1) + ' мес.';
        } else {
          tl.textContent = (months / 12).toFixed(1) + ' лет';
        }
      } else {
        tl.textContent = '—';
      }
    });

    // 7) Life cost (uses total income, not just salary)
    const totalPerDay  = workDaysMonth > 0 ? totalIncome / workDaysMonth : 0;
    const totalPerHour = workHoursMonth > 0 ? totalIncome / workHoursMonth : 0;

    const price = parseFloat(itemPrice.value) || 0;
    if (totalPerHour > 0 && price > 0) {
      lifeHours.textContent = fmtShort(price / totalPerHour);
      lifeDays.textContent  = fmtShort(price / totalPerDay);
    } else {
      lifeHours.textContent = '—';
      lifeDays.textContent  = '—';
    }

    // 8) Summary (totalPerDay and totalPerHour already computed above)
    const freeRemainder = totalIncome - expensesSum - foodAmt - funAmt - investAmt;

    $('sum-total-income').textContent = fmt(totalIncome);
    $('sum-income-day').textContent   = fmt(totalPerDay);
    $('sum-income-hour').textContent  = fmt(totalPerHour);
    $('sum-expenses').textContent     = fmt(expensesSum);
    $('sum-food').textContent         = fmt(foodAmt);
    $('sum-fun').textContent          = fmt(funAmt);
    $('sum-invest').textContent       = fmt(investAmt);
    $('sum-free').textContent         = fmt(freeRemainder);

    // Budget bar
    if (totalIncome > 0) {
      const pExp  = Math.max((expensesSum / totalIncome) * 100, 0);
      const pFood = Math.max((foodAmt / totalIncome) * 100, 0);
      const pFun  = Math.max((funAmt / totalIncome) * 100, 0);
      const pInv  = Math.max((investAmt / totalIncome) * 100, 0);
      const pFree = Math.max(100 - pExp - pFood - pFun - pInv, 0);

      $('bar-expenses').style.width = pExp + '%';
      $('bar-food').style.width     = pFood + '%';
      $('bar-fun').style.width      = pFun + '%';
      $('bar-invest').style.width   = pInv + '%';
      $('bar-free').style.width     = pFree + '%';
    } else {
      ['bar-expenses','bar-food','bar-fun','bar-invest','bar-free'].forEach(id => {
        $(id).style.width = '0%';
      });
    }

    saveState();
  }

  // ——— Inputs → recalc ———
  [salary, workDays, workHours, itemPrice].forEach(el => {
    el.addEventListener('input', recalc);
  });

  // ——— Export ———
  btnExport.addEventListener('click', () => {
    const lines = [];
    lines.push('═══ LIFE COST CALCULATOR ═══');
    lines.push('');
    lines.push('▸ ДОХОД');
    lines.push('  Зарплата:        ' + fmt(parseFloat(salary.value) || 0));
    lines.push('  В день:          ' + incomePerDay.textContent);
    lines.push('  В час:           ' + incomePerHour.textContent);

    const extras = [];
    extraList.querySelectorAll('.dynamic-row').forEach(row => {
      const name = row.querySelector('input[type="text"]').value || '—';
      const amt  = row.querySelector('input[type="number"]').value || '0';
      extras.push('  • ' + name + ': ' + fmt(parseFloat(amt)));
    });
    if (extras.length) {
      lines.push('');
      lines.push('▸ ДОП. ДОХОД');
      lines.push(...extras);
      lines.push('  Итого: ' + extraTotal.textContent);
    }

    lines.push('');
    lines.push('▸ ОБЯЗАТЕЛЬНЫЕ РАСХОДЫ');
    expensesList.querySelectorAll('.dynamic-row').forEach(row => {
      const name = row.querySelector('input[type="text"]').value || '—';
      const amt  = row.querySelector('input[type="number"]').value || '0';
      const freq = row.querySelector('select');
      const freqText = freq.options[freq.selectedIndex].text;
      lines.push('  • ' + name + ': ' + fmt(parseFloat(amt)) + ' ' + freqText);
    });
    lines.push('  Итого / мес: ' + expensesTotal.textContent);

    lines.push('');
    lines.push('▸ БЮДЖЕТ (от ' + (budgetBase === 'income' ? 'дохода' : 'остатка') + ')');
    lines.push('  Еда:          ' + foodPctVal.textContent + ' = ' + foodAmount.textContent);
    lines.push('  Развлечения:  ' + funPctVal.textContent + ' = ' + funAmount.textContent);

    lines.push('');
    lines.push('▸ ИНВЕСТИЦИИ');
    lines.push('  ' + investPctVal.textContent + ' = ' + investAmount.textContent + ' / мес');

    const goals = [];
    goalsList.querySelectorAll('.dynamic-row').forEach(row => {
      const name = row.querySelector('input[type="text"]').value || '—';
      const amt  = row.querySelector('input[type="number"]').value || '0';
      const tl   = row.querySelector('.goal-timeline').textContent;
      goals.push('  • ' + name + ': ' + fmt(parseFloat(amt)) + ' → ' + tl);
    });
    if (goals.length) {
      lines.push('');
      lines.push('▸ ЦЕЛИ');
      lines.push(...goals);
    }

    lines.push('');
    lines.push('▸ СВОДКА');
    lines.push('  Общий доход:     ' + $('sum-total-income').textContent);
    lines.push('  Свободный ост.:  ' + $('sum-free').textContent);
    lines.push('');
    lines.push('═══════════════════════════');

    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      exportToast.classList.add('show');
      setTimeout(() => exportToast.classList.remove('show'), 2000);
    });
  });

  // ——— localStorage ———
  function getState() {
    const readRows = (container) => {
      const rows = [];
      container.querySelectorAll('.dynamic-row').forEach(row => {
        const name = row.querySelector('input[type="text"]').value;
        const amount = row.querySelector('input[type="number"]').value;
        const sel = row.querySelector('select');
        const obj = { name, amount };
        if (sel) obj.freq = sel.value;
        rows.push(obj);
      });
      return rows;
    };

    return {
      salary: salary.value,
      workDays: workDays.value,
      workHours: workHours.value,
      extraIncomes: readRows(extraList),
      expenses: readRows(expensesList),
      budgetBase,
      foodPct: foodPct.value,
      funPct: funPct.value,
      investPct: investPct.value,
      goals: readRows(goalsList),
      itemPrice: itemPrice.value,
    };
  }

  function saveState() {
    try { localStorage.setItem('lcc_state', JSON.stringify(getState())); } catch(e) {}
  }

  function loadState() {
    let s;
    try { s = JSON.parse(localStorage.getItem('lcc_state')); } catch(e) {}
    if (!s) return;

    salary.value   = s.salary || '';
    workDays.value = s.workDays || '5';
    workHours.value= s.workHours || '8';
    itemPrice.value= s.itemPrice || '';

    (s.extraIncomes || []).forEach(d => extraList.appendChild(createExtraRow(d)));
    (s.expenses || []).forEach(d => expensesList.appendChild(createExpenseRow(d)));
    (s.goals || []).forEach(d => goalsList.appendChild(createGoalRow(d)));

    if (s.budgetBase) setBase(s.budgetBase);
    if (s.foodPct) { foodPct.value = s.foodPct; styleRange(foodPct); }
    if (s.funPct)  { funPct.value = s.funPct; styleRange(funPct); }
    if (s.investPct) { investPct.value = s.investPct; styleRange(investPct); }
  }

  // ——— Init ———
  loadState();
  recalc();
})();
