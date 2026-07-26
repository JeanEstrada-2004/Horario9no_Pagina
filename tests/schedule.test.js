"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Schedule = require("../assets/js/schedule.js");

const baseSchedule = [
  { id: "monday-main", day: 1, start: "08:00", end: "10:00", title: "Principal", category: "practice", layer: "primary", notes: "" },
  { id: "monday-overlap", day: 1, start: "08:30", end: "08:45", title: "Secundaria", category: "meals", layer: "secondary", notes: "" },
  { id: "monday-next", day: 1, start: "10:30", end: "11:30", title: "Siguiente", category: "study", layer: "primary", notes: "" },
  { id: "tuesday-first", day: 2, start: "07:00", end: "08:00", title: "Mañana", category: "class", layer: "primary", notes: "" }
];

test("detecta la actividad actual con start <= hora < end", () => {
  assert.deepEqual(
    Schedule.currentActivities(baseSchedule, 1, Schedule.parseTime("08:00"), "home").map((item) => item.id),
    ["monday-main"]
  );
  assert.equal(
    Schedule.currentActivities(baseSchedule, 1, Schedule.parseTime("10:00"), "home").length,
    0
  );
});

test("encuentra la siguiente actividad del mismo día", () => {
  const next = Schedule.findNextActivity(baseSchedule, 1, Schedule.parseTime("09:15"), "home");
  assert.equal(next.id, "monday-next");
  assert.equal(next.daysAhead, 0);
});

test("cambia al siguiente día al terminar la agenda", () => {
  const next = Schedule.findNextActivity(baseSchedule, 1, Schedule.parseTime("23:00"), "home");
  assert.equal(next.id, "tuesday-first");
  assert.equal(next.daysAhead, 1);
});

test("alterna domingos cada 14 días", () => {
  assert.equal(Schedule.getSundayType("2026-07-19", "2026-07-19", "home"), "home");
  assert.equal(Schedule.getSundayType("2026-08-02", "2026-07-19", "home"), "market");
  assert.equal(Schedule.getSundayType("2026-08-16", "2026-07-19", "home"), "home");
});

test("mantiene eventos superpuestos principal y secundario", () => {
  const current = Schedule.currentActivities(baseSchedule, 1, Schedule.parseTime("08:35"), "home");
  assert.deepEqual(current.map((item) => item.id), ["monday-main", "monday-overlap"]);
});

test("una actividad que termina a medianoche no invade el día siguiente", () => {
  const schedule = [
    { id: "late", day: 5, start: "23:00", end: "00:00", title: "Cierre", category: "sleep", layer: "primary", notes: "" }
  ];
  assert.equal(Schedule.currentActivities(schedule, 5, Schedule.parseTime("23:59"), "home")[0].id, "late");
  assert.equal(Schedule.currentActivities(schedule, 6, Schedule.parseTime("00:00"), "home").length, 0);
});

test("una actividad nocturna puede cruzar correctamente al día siguiente", () => {
  const schedule = [
    { id: "overnight", day: 5, start: "23:30", end: "00:30", title: "Viaje", category: "commute", layer: "primary", notes: "" }
  ];
  assert.equal(Schedule.currentActivities(schedule, 6, Schedule.parseTime("00:15"), "home")[0].id, "overnight");
  assert.equal(Schedule.currentActivities(schedule, 6, Schedule.parseTime("00:30"), "home").length, 0);
});
