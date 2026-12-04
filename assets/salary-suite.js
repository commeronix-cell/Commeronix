/**
 * COMMERONIX - SALARY & PAY CONVERSION SUITE ENGINE
 * Pure client-side gross pay calculation engines with unrounded internal precision,
 * input validation, URL state sharing, and clipboard copy support.
 */

(function (global) {
  'use strict';

  /**
   * Formats a numeric amount using the selected currency symbol.
   * @param {number} amount
   * @param {string} symbol
   * @param {number} decimals
   * @returns {string}
   */
  function formatMoney(amount, symbol = '$', decimals = 2) {
    if (!Number.isFinite(amount)) return `${symbol}0.00`;
    const absVal = Math.abs(amount);
    const formatted = absVal.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    const prefix = symbol.length > 1 ? `${symbol} ` : symbol;
    return (amount < 0 ? '-' : '') + prefix + formatted;
  }

  /**
   * Computes gross pay breakdown from annual salary (unrounded internally).
   * @param {object} params
   * @returns {object}
   */
  function computeFromAnnual({
    annualSalary,
    hoursPerWeek = 40,
    weeksPerYear = 52,
    unpaidWeeks = 0,
    daysPerWeek = 5
  }) {
    const effectiveWeeks = weeksPerYear - unpaidWeeks;
    const annualHours = hoursPerWeek * effectiveWeeks;
    const hourly = annualHours > 0 ? annualSalary / annualHours : 0;
    const weekly = effectiveWeeks > 0 ? annualSalary / effectiveWeeks : 0;
    const daily = effectiveWeeks > 0 && daysPerWeek > 0 ? annualSalary / (effectiveWeeks * daysPerWeek) : 0;
    const biweekly = annualSalary / 26;
    const semimonthly = annualSalary / 24;
    const monthly = annualSalary / 12;

    return {
      annual: annualSalary,
      monthly,
      semimonthly,
      biweekly,
      weekly,
      daily,
      hourly,
      effectiveWeeks,
      annualHours
    };
  }

  /**
   * Computes gross pay breakdown from hourly rate.
   */
  function computeFromHourly({
    hourlyRate,
    hoursPerWeek = 40,
    weeksPerYear = 52,
    unpaidWeeks = 0,
    daysPerWeek = 5
  }) {
    const effectiveWeeks = weeksPerYear - unpaidWeeks;
    const annualHours = hoursPerWeek * effectiveWeeks;
    const annualSalary = hourlyRate * annualHours;
    return computeFromAnnual({
      annualSalary,
      hoursPerWeek,
      weeksPerYear,
      unpaidWeeks,
      daysPerWeek
    });
  }

  /**
   * Computes overtime pay and blended hourly rate.
   */
  function computeOvertime({
    regularRate,
    regularHours,
    overtimeHours,
    multiplier = 1.5
  }) {
    const regularPay = regularRate * regularHours;
    const overtimeRate = regularRate * multiplier;
    const overtimePay = overtimeRate * overtimeHours;
    const totalPay = regularPay + overtimePay;
    const totalHours = regularHours + overtimeHours;
    const blendedRate = totalHours > 0 ? totalPay / totalHours : 0;

    return {
      regularPay,
      overtimeRate,
      overtimePay,
      totalPay,
      totalHours,
      blendedRate
    };
  }

  /**
   * Copies text to clipboard and triggers global toast if available.
   */
  function copyText(text, successMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        if (typeof global.showToast === 'function') {
          global.showToast(successMsg);
        }
      }).catch(() => fallbackCopy(text, successMsg));
    } else {
      fallbackCopy(text, successMsg);
    }
  }

  function fallbackCopy(text, successMsg) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      if (typeof global.showToast === 'function') {
        global.showToast(successMsg);
      }
    } catch (e) {
      // Ignore copy failure
    }
    document.body.removeChild(ta);
  }

  function getCurrencyInfo(selectEl) {
    if (!selectEl) return { code: 'USD', symbol: '$' };
    const opt = selectEl.options[selectEl.selectedIndex];
    return {
      code: selectEl.value || 'USD',
      symbol: (opt && opt.getAttribute('data-symbol')) || '$'
    };
  }

  function updatePrefixSymbols(symbol) {
    document.querySelectorAll('.currency-prefix-symbol').forEach((el) => {
      el.textContent = symbol;
    });
  }

  function showAlert(alertEl, message) {
    if (!alertEl) return;
    if (message) {
      alertEl.textContent = message;
      alertEl.style.display = 'block';
    } else {
      alertEl.textContent = '';
      alertEl.style.display = 'none';
    }
  }

  /**
   * Initializes standard single-pay-period calculators:
   * 'salary-to-hourly' | 'hourly-to-salary' | 'weekly-salary' | 'monthly-salary' | 'biweekly-pay'
   */
  function initStandardSalaryApp(mode) {
    const form = document.getElementById('salary-calc-form');
    if (!form) return;

    const currencyEl = document.getElementById('calc-currency');
    const amountEl = document.getElementById('calc-amount');
    const hoursEl = document.getElementById('calc-hours-week');
    const weeksEl = document.getElementById('calc-weeks-year');
    const unpaidEl = document.getElementById('calc-unpaid-weeks');
    const daysEl = document.getElementById('calc-days-week');
    const alertEl = document.getElementById('salary-alert');
    const resetBtn = document.getElementById('calc-reset-btn');
    const copyBtn = document.getElementById('calc-copy-btn');
    const shareBtn = document.getElementById('calc-share-btn');

    const defaults = {
      currency: amountEl.getAttribute('data-default-currency') || 'USD',
      amount: amountEl.getAttribute('data-default') || '60000',
      hours: hoursEl ? (hoursEl.getAttribute('data-default') || '40') : '40',
      weeks: weeksEl ? (weeksEl.getAttribute('data-default') || '52') : '52',
      unpaid: unpaidEl ? (unpaidEl.getAttribute('data-default') || '0') : '0',
      days: daysEl ? (daysEl.getAttribute('data-default') || '5') : '5'
    };

    // Apply URL query parameters if present
    const params = new URLSearchParams(window.location.search);
    if (params.has('currency') && currencyEl) {
      const targetCurr = params.get('currency').toUpperCase();
      if ([...currencyEl.options].some((o) => o.value === targetCurr)) {
        currencyEl.value = targetCurr;
      }
    }
    if (params.has('amount')) amountEl.value = params.get('amount');
    else if (params.has('salary') && mode === 'salary-to-hourly') amountEl.value = params.get('salary');
    if (params.has('hours') && hoursEl) hoursEl.value = params.get('hours');
    if (params.has('weeks') && weeksEl) weeksEl.value = params.get('weeks');
    if (params.has('unpaid') && unpaidEl) unpaidEl.value = params.get('unpaid');
    if (params.has('days') && daysEl) daysEl.value = params.get('days');

    let lastResults = null;

    function calculate() {
      const { code, symbol } = getCurrencyInfo(currencyEl);
      updatePrefixSymbols(symbol);

      const amount = parseFloat(amountEl.value);
      const hoursPerWeek = hoursEl ? parseFloat(hoursEl.value) : 40;
      const weeksPerYear = weeksEl ? parseFloat(weeksEl.value) : 52;
      const unpaidWeeks = unpaidEl ? parseFloat(unpaidEl.value || '0') : 0;
      const daysPerWeek = daysEl ? parseFloat(daysEl.value) : 5;

      // Validation
      if (Number.isNaN(amount) || amount < 0) {
        showAlert(alertEl, 'Please enter a valid non-negative pay amount.');
        return;
      }
      if (Number.isNaN(hoursPerWeek) || hoursPerWeek <= 0 || hoursPerWeek > 168) {
        showAlert(alertEl, 'Working hours per week must be between 0.1 and 168.');
        return;
      }
      if (Number.isNaN(weeksPerYear) || weeksPerYear < 1 || weeksPerYear > 52) {
        showAlert(alertEl, 'Working weeks per year must be between 1 and 52.');
        return;
      }
      if (Number.isNaN(unpaidWeeks) || unpaidWeeks < 0 || unpaidWeeks >= weeksPerYear) {
        showAlert(alertEl, 'Unpaid vacation weeks must be 0 or less than total working weeks per year.');
        return;
      }
      if (Number.isNaN(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) {
        showAlert(alertEl, 'Working days per week must be between 1 and 7.');
        return;
      }

      showAlert(alertEl, '');

      const effectiveWeeks = weeksPerYear - unpaidWeeks;
      let res;
      if (mode === 'hourly-to-salary') {
        res = computeFromHourly({ hourlyRate: amount, hoursPerWeek, weeksPerYear, unpaidWeeks, daysPerWeek });
      } else if (mode === 'weekly-salary') {
        res = computeFromAnnual({ annualSalary: amount * effectiveWeeks, hoursPerWeek, weeksPerYear, unpaidWeeks, daysPerWeek });
      } else if (mode === 'monthly-salary') {
        res = computeFromAnnual({ annualSalary: amount * 12, hoursPerWeek, weeksPerYear, unpaidWeeks, daysPerWeek });
      } else if (mode === 'biweekly-pay') {
        res = computeFromAnnual({ annualSalary: amount * 26, hoursPerWeek, weeksPerYear, unpaidWeeks, daysPerWeek });
      } else {
        res = computeFromAnnual({ annualSalary: amount, hoursPerWeek, weeksPerYear, unpaidWeeks, daysPerWeek });
      }

      lastResults = { ...res, symbol, code, hoursPerWeek, weeksPerYear, unpaidWeeks, daysPerWeek };

      const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.textContent = val;
      };

      setVal('res-hourly', formatMoney(res.hourly, symbol));
      setVal('res-daily', formatMoney(res.daily, symbol));
      setVal('res-weekly', formatMoney(res.weekly, symbol));
      setVal('res-biweekly', formatMoney(res.biweekly, symbol));
      setVal('res-semimonthly', formatMoney(res.semimonthly, symbol));
      setVal('res-monthly', formatMoney(res.monthly, symbol));
      setVal('res-annual', formatMoney(res.annual, symbol));
      setVal('res-annual-hours', `${res.annualHours.toLocaleString('en-US', { maximumFractionDigits: 2 })} hrs`);
      setVal('res-effective-weeks', `${res.effectiveWeeks.toLocaleString('en-US', { maximumFractionDigits: 2 })} wks`);
    }

    [currencyEl, amountEl, hoursEl, weeksEl, unpaidEl, daysEl].forEach((el) => {
      if (!el) return;
      el.addEventListener('input', calculate);
      el.addEventListener('change', calculate);
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (currencyEl) currencyEl.value = defaults.currency;
        amountEl.value = defaults.amount;
        if (hoursEl) hoursEl.value = defaults.hours;
        if (weeksEl) weeksEl.value = defaults.weeks;
        if (unpaidEl) unpaidEl.value = defaults.unpaid;
        if (daysEl) daysEl.value = defaults.days;
        calculate();
        if (typeof global.showToast === 'function') {
          global.showToast('Calculator reset to default values.');
        }
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        if (!lastResults) return;
        const r = lastResults;
        const summary = [
          `Commeronix Gross Pay Breakdown (${r.code})`,
          `Hourly Wage: ${formatMoney(r.hourly, r.symbol)}`,
          `Daily Pay (${r.daysPerWeek}d/wk): ${formatMoney(r.daily, r.symbol)}`,
          `Weekly Pay: ${formatMoney(r.weekly, r.symbol)}`,
          `Biweekly Pay (26/yr): ${formatMoney(r.biweekly, r.symbol)}`,
          `Semimonthly Pay (24/yr): ${formatMoney(r.semimonthly, r.symbol)}`,
          `Monthly Pay (12/yr): ${formatMoney(r.monthly, r.symbol)}`,
          `Annual Salary: ${formatMoney(r.annual, r.symbol)}`,
          `Schedule: ${r.hoursPerWeek} hrs/wk × ${r.effectiveWeeks} wks/yr (${r.annualHours.toLocaleString('en-US')} hrs/yr)`
        ].join('\n');
        copyText(summary, 'Pay breakdown copied to clipboard!');
      });
    }

    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        const url = new URL(window.location.href.split('?')[0]);
        if (currencyEl) url.searchParams.set('currency', currencyEl.value);
        url.searchParams.set('amount', amountEl.value);
        if (hoursEl) url.searchParams.set('hours', hoursEl.value);
        if (weeksEl) url.searchParams.set('weeks', weeksEl.value);
        if (unpaidEl && unpaidEl.value !== '0') url.searchParams.set('unpaid', unpaidEl.value);
        if (daysEl) url.searchParams.set('days', daysEl.value);
        copyText(url.toString(), 'Shareable calculation link copied!');
      });
    }

    calculate();
  }

  /**
   * Initializes Overtime Pay Calculator
   */
  function initOvertimeApp() {
    const form = document.getElementById('overtime-calc-form');
    if (!form) return;

    const currencyEl = document.getElementById('calc-currency');
    const rateEl = document.getElementById('ot-regular-rate');
    const regHoursEl = document.getElementById('ot-regular-hours');
    const otHoursEl = document.getElementById('ot-overtime-hours');
    const multEl = document.getElementById('ot-multiplier');
    const alertEl = document.getElementById('salary-alert');
    const resetBtn = document.getElementById('calc-reset-btn');
    const copyBtn = document.getElementById('calc-copy-btn');

    let lastRes = null;

    function calculate() {
      const { code, symbol } = getCurrencyInfo(currencyEl);
      updatePrefixSymbols(symbol);

      const regularRate = parseFloat(rateEl.value);
      const regularHours = parseFloat(regHoursEl.value);
      const overtimeHours = parseFloat(otHoursEl.value);
      const multiplier = parseFloat(multEl.value);

      if (Number.isNaN(regularRate) || regularRate < 0) {
        showAlert(alertEl, 'Please enter a valid non-negative hourly rate.');
        return;
      }
      if (Number.isNaN(regularHours) || regularHours < 0 || Number.isNaN(overtimeHours) || overtimeHours < 0) {
        showAlert(alertEl, 'Regular and overtime hours must be 0 or greater.');
        return;
      }
      if (Number.isNaN(multiplier) || multiplier < 1) {
        showAlert(alertEl, 'Overtime multiplier must be at least 1.0x.');
        return;
      }

      showAlert(alertEl, '');
      const res = computeOvertime({ regularRate, regularHours, overtimeHours, multiplier });
      lastRes = { ...res, symbol, code, regularRate, regularHours, overtimeHours, multiplier };

      document.getElementById('res-total-pay').textContent = formatMoney(res.totalPay, symbol);
      document.getElementById('res-regular-pay').textContent = formatMoney(res.regularPay, symbol);
      document.getElementById('res-overtime-pay').textContent = formatMoney(res.overtimePay, symbol);
      document.getElementById('res-overtime-rate').textContent = formatMoney(res.overtimeRate, symbol);
      document.getElementById('res-blended-rate').textContent = formatMoney(res.blendedRate, symbol);
      document.getElementById('res-total-hours').textContent = `${res.totalHours.toLocaleString('en-US', { maximumFractionDigits: 2 })} hrs`;
    }

    [currencyEl, rateEl, regHoursEl, otHoursEl, multEl].forEach((el) => {
      if (!el) return;
      el.addEventListener('input', calculate);
      el.addEventListener('change', calculate);
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (currencyEl) currencyEl.value = 'USD';
        rateEl.value = '25';
        regHoursEl.value = '40';
        otHoursEl.value = '8';
        multEl.value = '1.5';
        calculate();
        if (typeof global.showToast === 'function') global.showToast('Overtime calculator reset.');
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        if (!lastRes) return;
        const r = lastRes;
        const text = [
          `Commeronix Overtime Pay Breakdown (${r.code})`,
          `Total Gross Pay: ${formatMoney(r.totalPay, r.symbol)}`,
          `Regular Pay (${r.regularHours} hrs @ ${formatMoney(r.regularRate, r.symbol)}): ${formatMoney(r.regularPay, r.symbol)}`,
          `Overtime Pay (${r.overtimeHours} hrs @ ${formatMoney(r.overtimeRate, r.symbol)}): ${formatMoney(r.overtimePay, r.symbol)}`,
          `Blended Hourly Rate: ${formatMoney(r.blendedRate, r.symbol)}`
        ].join('\n');
        copyText(text, 'Overtime breakdown copied to clipboard!');
      });
    }

    calculate();
  }

  /**
   * Initializes Side-by-Side Salary Comparison Calculator
   */
  function initComparisonApp() {
    const form = document.getElementById('compare-calc-form');
    if (!form) return;

    const currencyEl = document.getElementById('calc-currency');
    const alertEl = document.getElementById('salary-alert');
    const resetBtn = document.getElementById('calc-reset-btn');
    const copyBtn = document.getElementById('calc-copy-btn');

    const fields = ['a-type', 'a-amount', 'a-hours', 'a-weeks', 'a-bonus', 'b-type', 'b-amount', 'b-hours', 'b-weeks', 'b-bonus'];
    let lastComp = null;

    function readOffer(prefix) {
      const type = document.getElementById(`${prefix}-type`).value;
      const amount = parseFloat(document.getElementById(`${prefix}-amount`).value);
      const hours = parseFloat(document.getElementById(`${prefix}-hours`).value);
      const weeks = parseFloat(document.getElementById(`${prefix}-weeks`).value);
      const bonus = parseFloat(document.getElementById(`${prefix}-bonus`).value || '0');
      return { type, amount, hours, weeks, bonus };
    }

    function calculate() {
      const { code, symbol } = getCurrencyInfo(currencyEl);
      updatePrefixSymbols(symbol);

      const a = readOffer('a');
      const b = readOffer('b');

      if ([a.amount, b.amount, a.bonus, b.bonus].some((v) => Number.isNaN(v) || v < 0)) {
        showAlert(alertEl, 'Please enter valid non-negative pay and bonus amounts.');
        return;
      }
      if ([a.hours, b.hours].some((v) => Number.isNaN(v) || v <= 0 || v > 168)) {
        showAlert(alertEl, 'Working hours per week must be between 0.1 and 168.');
        return;
      }
      if ([a.weeks, b.weeks].some((v) => Number.isNaN(v) || v < 1 || v > 52)) {
        showAlert(alertEl, 'Working weeks per year must be between 1 and 52.');
        return;
      }

      showAlert(alertEl, '');

      const calcOffer = (o) => {
        const annualHours = o.hours * o.weeks;
        const baseAnnual = o.type === 'hourly' ? o.amount * annualHours : o.amount;
        const totalAnnual = baseAnnual + o.bonus;
        const effectiveHourly = annualHours > 0 ? totalAnnual / annualHours : 0;
        const monthly = totalAnnual / 12;
        return { totalAnnual, effectiveHourly, monthly, annualHours };
      };

      const resA = calcOffer(a);
      const resB = calcOffer(b);
      const annualDiff = resB.totalAnnual - resA.totalAnnual;
      const hourlyDiff = resB.effectiveHourly - resA.effectiveHourly;

      lastComp = { resA, resB, annualDiff, hourlyDiff, symbol, code };

      document.getElementById('res-a-annual').textContent = formatMoney(resA.totalAnnual, symbol);
      document.getElementById('res-a-hourly').textContent = formatMoney(resA.effectiveHourly, symbol);
      document.getElementById('res-a-monthly').textContent = formatMoney(resA.monthly, symbol);

      document.getElementById('res-b-annual').textContent = formatMoney(resB.totalAnnual, symbol);
      document.getElementById('res-b-hourly').textContent = formatMoney(resB.effectiveHourly, symbol);
      document.getElementById('res-b-monthly').textContent = formatMoney(resB.monthly, symbol);

      const winnerEl = document.getElementById('res-winner-summary');
      if (Math.abs(hourlyDiff) < 0.005) {
        winnerEl.textContent = 'Both offers provide virtually identical effective hourly compensation.';
      } else if (hourlyDiff > 0) {
        const pct = resA.effectiveHourly > 0 ? ((hourlyDiff / resA.effectiveHourly) * 100).toFixed(1) : '0.0';
        winnerEl.textContent = `Offer B pays ${formatMoney(hourlyDiff, symbol)}/hr more (+${pct}%) and ${formatMoney(annualDiff, symbol)}/yr (${annualDiff >= 0 ? 'more' : 'less'} annually).`;
      } else {
        const pct = resB.effectiveHourly > 0 ? ((Math.abs(hourlyDiff) / resB.effectiveHourly) * 100).toFixed(1) : '0.0';
        winnerEl.textContent = `Offer A pays ${formatMoney(Math.abs(hourlyDiff), symbol)}/hr more (+${pct}%) and ${formatMoney(Math.abs(annualDiff), symbol)}/yr (${annualDiff <= 0 ? 'more' : 'less'} annually).`;
      }
    }

    if (currencyEl) currencyEl.addEventListener('change', calculate);
    fields.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', calculate);
        el.addEventListener('change', calculate);
      }
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (currencyEl) currencyEl.value = 'USD';
        document.getElementById('a-type').value = 'annual';
        document.getElementById('a-amount').value = '65000';
        document.getElementById('a-hours').value = '40';
        document.getElementById('a-weeks').value = '52';
        document.getElementById('a-bonus').value = '0';
        document.getElementById('b-type').value = 'hourly';
        document.getElementById('b-amount').value = '35';
        document.getElementById('b-hours').value = '40';
        document.getElementById('b-weeks').value = '50';
        document.getElementById('b-bonus').value = '2000';
        calculate();
        if (typeof global.showToast === 'function') global.showToast('Comparison reset to defaults.');
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        if (!lastComp) return;
        const c = lastComp;
        const text = [
          `Commeronix Salary Comparison (${c.code})`,
          `Offer A: ${formatMoney(c.resA.totalAnnual, c.symbol)}/yr (${formatMoney(c.resA.effectiveHourly, c.symbol)}/hr)`,
          `Offer B: ${formatMoney(c.resB.totalAnnual, c.symbol)}/yr (${formatMoney(c.resB.effectiveHourly, c.symbol)}/hr)`
        ].join('\n');
        copyText(text, 'Comparison summary copied to clipboard!');
      });
    }

    calculate();
  }

  // Auto-detect and initialize on DOMContentLoaded (browser only)
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      const appEl = document.querySelector('[data-salary-mode]');
      if (!appEl) return;
      const mode = appEl.getAttribute('data-salary-mode');
      if (mode === 'overtime') {
        initOvertimeApp();
      } else if (mode === 'compare') {
        initComparisonApp();
      } else {
        initStandardSalaryApp(mode);
      }
    });
  }

  // Export pure functions for automated unit testing in Node.js
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      computeFromAnnual,
      computeFromHourly,
      computeOvertime,
      formatMoney
    };
  } else {
    global.CommeronixSalary = {
      computeFromAnnual,
      computeFromHourly,
      computeOvertime,
      formatMoney
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
