(function (global) {
  "use strict";

  function number(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function calculate(finances, expenses, paidPaymentIds) {
    const payments = Array.isArray(finances.payments) ? finances.payments : [];
    const bags = Array.isArray(finances.bags) ? finances.bags : [];
    const entries = Array.isArray(expenses) ? expenses : [];
    const paid = new Set(paidPaymentIds || []);
    const committed = payments.reduce((sum, item) => sum + number(item.amount), 0);
    const variableBudget = bags.reduce((sum, item) => sum + number(item.budget), 0);
    const additionalSavings = bags
      .filter((item) => item.id === "extra-savings" || /ahorro/i.test(item.name || ""))
      .reduce((sum, item) => sum + number(item.budget), 0);
    const spentTotal = entries.reduce((sum, item) => sum + number(item.amount), 0);
    const paidTotal = payments
      .filter((item) => paid.has(item.id))
      .reduce((sum, item) => sum + number(item.amount), 0);
    const byBag = Object.fromEntries(
      bags.map((bag) => {
        const spent = entries
          .filter((entry) => entry.category === bag.id)
          .reduce((sum, entry) => sum + number(entry.amount), 0);
        return [bag.id, {
          budget: number(bag.budget),
          spent,
          available: number(bag.budget) - spent
        }];
      })
    );
    const usable = number(finances.monthlyIncome) - number(finances.automaticSavings);
    return {
      income: number(finances.monthlyIncome),
      automaticSavings: number(finances.automaticSavings),
      plannedSavings: number(finances.automaticSavings) + additionalSavings,
      usable,
      committed,
      variableBudget,
      spentTotal,
      paidTotal,
      availableAfterCommitted: usable - committed - spentTotal,
      unassigned: usable - committed - variableBudget,
      byBag
    };
  }

  function forMonth(expenses, monthKey) {
    return (Array.isArray(expenses) ? expenses : [])
      .filter((entry) => typeof entry.date === "string" && entry.date.startsWith(`${monthKey}-`));
  }

  function currency(value, code) {
    return new Intl.NumberFormat("es-PE", {
      style: "currency",
      currency: code || "PEN",
      minimumFractionDigits: 2
    }).format(number(value));
  }

  global.FinanceEngine = { calculate, currency, forMonth };
})(globalThis);
