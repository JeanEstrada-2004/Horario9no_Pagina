"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

require("../assets/js/import-export.js");

const root = path.resolve(__dirname, "..");

test("los archivos JSON entregados cumplen el esquema", () => {
  ["data/example-data.json", "data/personal-data.template.json"].forEach((relativePath) => {
    const data = JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
    const result = global.ImportExport.validateData(data);
    assert.equal(result.valid, true, `${relativePath}: ${result.errors.join(" ")}`);
  });
});

test("el ejemplo no repite identificadores de actividades", () => {
  const data = JSON.parse(fs.readFileSync(path.join(root, "data/example-data.json"), "utf8"));
  const ids = data.schedule.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("el presupuesto ficticio no asigna más dinero del disponible", () => {
  const data = JSON.parse(fs.readFileSync(path.join(root, "data/example-data.json"), "utf8"));
  const usable = data.finances.monthlyIncome - data.finances.automaticSavings;
  const payments = data.finances.payments.reduce((sum, item) => sum + item.amount, 0);
  const bags = data.finances.bags.reduce((sum, item) => sum + item.budget, 0);
  assert.ok(usable - payments - bags >= 0);
});

test("los identificadores HTML no se repiten y las referencias JavaScript existen", () => {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const javascript = fs.readFileSync(path.join(root, "assets/js/app.js"), "utf8");
  const ids = Array.from(html.matchAll(/\bid="([^"]+)"/g), (match) => match[1]);
  const duplicates = ids.filter((id, index) => ids.indexOf(id) !== index);
  const references = Array.from(
    javascript.matchAll(/getElementById\("([^"]+)"\)/g),
    (match) => match[1]
  );
  const missing = Array.from(new Set(references.filter((id) => !ids.includes(id))));
  assert.deepEqual(Array.from(new Set(duplicates)), []);
  assert.deepEqual(missing, []);
});
