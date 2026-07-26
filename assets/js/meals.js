(function (global) {
  "use strict";

  function buildBreakfast(form) {
    const formData = new FormData(form);
    const base = formData.get("base") || "Una base";
    const extras = formData.getAll("extra");
    const drink = formData.get("drink") || "Agua";
    const parts = [base].concat(extras);
    return {
      title: "Tu combinación",
      description: `${parts.join(" + ")}. Bebida: ${drink}.`
    };
  }

  global.MealEngine = { buildBreakfast };
})(globalThis);
