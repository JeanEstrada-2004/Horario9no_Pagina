"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const Schedule = require("../assets/js/schedule.js");
require("../assets/js/clock.js");
require("../assets/js/finances.js");
require("../assets/js/import-export.js");

const Clock = global.LimaClock;
const Finance = global.FinanceEngine;
const Transfer = global.ImportExport;
const root = path.resolve(__dirname, "..");
const example = JSON.parse(fs.readFileSync(path.join(root, "data/example-data.json"), "utf8"));
const schedule = example.schedule;

function idsAt(day, time, sundayType = "home") {
  return Schedule.currentActivities(schedule, day, Schedule.parseTime(time), sundayType)
    .map((item) => item.id);
}

test("caso 1: antes de la primera actividad no hay actual y sí siguiente", () => {
  assert.deepEqual(idsAt(1, "06:00"), []);
  assert.equal(Schedule.findNextActivity(schedule, 1, Schedule.parseTime("06:00"), "home").id, "mon-01");
});

test("casos 2 y 3: prácticas y merienda superpuesta", () => {
  assert.deepEqual(idsAt(1, "10:00"), ["mon-04"]);
  assert.deepEqual(idsAt(1, "11:10"), ["mon-04", "mon-05"]);
});

test("casos 4 y 5: clase presencial y cena dentro de clase virtual", () => {
  assert.deepEqual(idsAt(1, "17:30"), ["mon-09"]);
  assert.deepEqual(idsAt(1, "20:00"), ["mon-10", "mon-11"]);
});

test("caso 6: entre actividades no hay actual y la próxima es correcta", () => {
  const minute = Schedule.parseTime("16:50");
  assert.deepEqual(Schedule.currentActivities(schedule, 1, minute, "home"), []);
  assert.equal(Schedule.findNextActivity(schedule, 1, minute, "home").id, "mon-09");
});

test("caso 7: después de la última actividad avanza al día siguiente", () => {
  const next = Schedule.findNextActivity(schedule, 1, Schedule.parseTime("23:30"), "home");
  assert.equal(next.day, 2);
  assert.equal(next.daysAhead, 1);
});

test("caso 8: el cambio de sábado a domingo usa la variante indicada", () => {
  const market = Schedule.findNextActivity(schedule, 6, Schedule.parseTime("23:30"), "market");
  const home = Schedule.findNextActivity(schedule, 6, Schedule.parseTime("23:30"), "home");
  assert.equal(market.id, "sun-market-01");
  assert.equal(home.id, "sun-home-01");
});

test("casos 9 y 10: domingo de mercado y domingo en casa", () => {
  assert.deepEqual(idsAt(0, "09:30", "market"), ["sun-market-02"]);
  assert.deepEqual(idsAt(0, "09:45", "home"), ["sun-home-02"]);
});

test("caso 11: el cambio de mes se calcula con la fecha de Lima", () => {
  assert.equal(Clock.dateKey(new Date("2026-08-01T04:30:00Z")), "2026-07-31");
  assert.equal(Clock.dateKey(new Date("2026-08-01T05:30:00Z")), "2026-08-01");
});

test("caso 12: la zona del dispositivo no cambia la hora de Lima", () => {
  const parts = Clock.getLimaParts(new Date("2026-07-25T03:30:00Z"));
  assert.deepEqual(
    { year: parts.year, month: parts.month, day: parts.day, weekday: parts.weekday, hour: parts.hour, minute: parts.minute },
    { year: 2026, month: 7, day: 24, weekday: 5, hour: 22, minute: 30 }
  );
});

test("estados, porcentaje, restante y evento secundario son coherentes", () => {
  const minute = Schedule.parseTime("10:07");
  const current = Schedule.currentActivities(schedule, 1, minute, "home");
  const next = Schedule.findNextActivity(schedule, 1, minute, "home");
  const practice = schedule.find((item) => item.id === "mon-04");
  const before = schedule.find((item) => item.id === "mon-03");
  const future = schedule.find((item) => item.id === "mon-08");
  const progress = Schedule.progress(practice, minute, 1);
  const context = {
    day: 1,
    minuteOfDay: minute,
    currentIds: current.map((item) => item.id),
    nextId: next.id
  };
  assert.equal(Schedule.classifyActivity(before, context), "is-past");
  assert.equal(Schedule.classifyActivity(practice, context), "is-current");
  assert.equal(Schedule.classifyActivity(next, context), "is-next");
  assert.equal(Schedule.classifyActivity(future, context), "is-future");
  assert.equal(progress.elapsedPercent, 25);
  assert.equal(progress.remainingMinutes, 180);
  assert.equal(schedule.find((item) => item.id === "mon-05").layer, "secondary");
});

test("finanzas separa meses, calcula bolsas y admite un mes vacío", () => {
  const expenses = [
    { id: "a", date: "2026-07-12", category: "food", amount: 10 },
    { id: "b", date: "2026-08-02", category: "food", amount: 12 }
  ];
  assert.equal(Finance.forMonth(expenses, "2026-07").length, 1);
  assert.equal(Finance.forMonth(expenses, "2026-09").length, 0);
  const result = Finance.calculate(example.finances, Finance.forMonth(expenses, "2026-07"), []);
  assert.equal(result.spentTotal, 10);
  assert.equal(result.byBag.food.spent, 10);
  assert.ok(result.plannedSavings > example.finances.automaticSavings);
  assert.ok(result.unassigned >= 0);
});

test("la validación rechaza valores financieros negativos", () => {
  const invalid = structuredClone(example);
  invalid.finances.payments[0].amount = -1;
  const result = Transfer.validateData(invalid);
  assert.equal(result.valid, false);
  assert.match(result.errors.join(" "), /no negativo/);
});

test("el respaldo completo incluye y valida el estado local", () => {
  const backup = {
    backupVersion: 1,
    exportedAt: "2026-07-25T00:00:00.000Z",
    data: example,
    localState: {
      activityStatuses: {},
      minimums: {},
      rescue: { active: false, date: "2026-07-25" },
      expenses: [],
      paidPayments: [],
      purchases: {},
      exerciseDone: [],
      reviews: [],
      sundaySettings: null,
      theme: "dark",
      amountsHidden: true
    }
  };
  assert.equal(Transfer.validateBackup(backup).valid, true);
  backup.localState.activityStatuses["2026-W30:mon-01"] = "<script>";
  backup.localState.expenses.push({
    id: "expense-negative",
    date: "2026-07-25",
    description: "Prueba",
    category: example.finances.bags[0].id,
    amount: -1,
    notes: ""
  });
  const invalid = Transfer.validateBackup(backup);
  assert.equal(invalid.valid, false);
  assert.match(invalid.errors.join(" "), /estado no válido|no negativo/);
});

test("GitHub Pages usa recursos relativos y todos existen", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const resources = Array.from(
    html.matchAll(/(?:src|href)="([^"#]+)"/g),
    (match) => match[1]
  ).filter((value) => !/^(?:https?:|mailto:|data:)/.test(value));
  resources.forEach((resource) => {
    assert.equal(resource.startsWith("/"), false, `${resource} no debe ser absoluto`);
    const clean = resource.replace(/^\.\//, "");
    assert.equal(fs.existsSync(path.join(root, clean)), true, `${resource} no existe`);
  });
  assert.equal(fs.existsSync(path.join(root, ".nojekyll")), true);
  assert.match(fs.readFileSync(path.join(root, "README.md"), "utf8"), /GitHub Pages/);
});
