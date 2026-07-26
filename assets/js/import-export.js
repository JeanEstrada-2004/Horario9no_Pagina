(function (global) {
  "use strict";

  const forbiddenKeys = new Set(["__proto__", "prototype", "constructor"]);
  const timePattern = /^\d{2}:\d{2}$/;
  const idPattern = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,79}$/;
  const categoryPattern = /^[a-z][a-z0-9-]{0,31}$/;

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function hasForbiddenKey(value) {
    if (!value || typeof value !== "object") return false;
    if (Array.isArray(value)) return value.some(hasForbiddenKey);
    return Object.keys(value).some((key) => forbiddenKeys.has(key) || hasForbiddenKey(value[key]));
  }

  function validTime(value) {
    if (!timePattern.test(value || "")) return false;
    const [hour, minute] = value.split(":").map(Number);
    return hour <= 23 && minute <= 59;
  }

  function requireArray(value, path, errors) {
    if (!Array.isArray(value)) {
      errors.push(`${path} debe ser una lista.`);
      return [];
    }
    return value;
  }

  function validateData(data) {
    const errors = [];
    if (!isObject(data)) return { valid: false, errors: ["El archivo debe contener un objeto JSON."] };
    if (hasForbiddenKey(data)) errors.push("El JSON contiene claves no permitidas.");
    if (data.schemaVersion !== 1) errors.push("schemaVersion debe ser 1.");

    if (!isObject(data.profile)) {
      errors.push("Falta profile.");
    } else {
      if (data.profile.timezone !== "America/Lima") errors.push("profile.timezone debe ser America/Lima.");
      if (typeof data.profile.displayName !== "string" || data.profile.displayName.length > 80) {
        errors.push("profile.displayName debe ser texto de hasta 80 caracteres.");
      }
      if (typeof data.profile.currency !== "string" || data.profile.currency.length !== 3) {
        errors.push("profile.currency debe ser un código de tres letras.");
      }
    }

    if (!isObject(data.settings)) {
      errors.push("Falta settings.");
    } else {
      if (!["auto", "market", "home"].includes(data.settings.sundayMode)) {
        errors.push("settings.sundayMode no es válido.");
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.settings.sundayStartDate || "")) {
        errors.push("settings.sundayStartDate debe usar AAAA-MM-DD.");
      }
      if (!["market", "home"].includes(data.settings.sundayStartType)) {
        errors.push("settings.sundayStartType no es válido.");
      }
    }

    const ids = new Set();
    const schedule = requireArray(data.schedule, "schedule", errors);
    if (schedule.length > 1000) errors.push("schedule excede el máximo de 1000 actividades.");
    schedule.forEach((activity, index) => {
      const path = `schedule[${index}]`;
      if (!isObject(activity)) {
        errors.push(`${path} debe ser un objeto.`);
        return;
      }
      if (!idPattern.test(activity.id || "")) errors.push(`${path}.id no es válido.`);
      if (ids.has(activity.id)) errors.push(`${path}.id está repetido.`);
      ids.add(activity.id);
      if (!Number.isInteger(activity.day) || activity.day < 0 || activity.day > 6) {
        errors.push(`${path}.day debe estar entre 0 y 6.`);
      }
      if (!validTime(activity.start) || !validTime(activity.end)) {
        errors.push(`${path} tiene una hora inválida.`);
      }
      if (activity.start === activity.end) errors.push(`${path} no puede durar 24 horas.`);
      if (typeof activity.title !== "string" || !activity.title.trim() || activity.title.length > 140) {
        errors.push(`${path}.title debe tener entre 1 y 140 caracteres.`);
      }
      if (!categoryPattern.test(activity.category || "")) errors.push(`${path}.category no es válida.`);
      if (!["primary", "secondary"].includes(activity.layer)) errors.push(`${path}.layer no es válido.`);
      if (typeof activity.notes !== "string" || activity.notes.length > 500) {
        errors.push(`${path}.notes debe ser texto de hasta 500 caracteres.`);
      }
      if (activity.day === 0 && activity.sundayType && !["market", "home"].includes(activity.sundayType)) {
        errors.push(`${path}.sundayType no es válido.`);
      }
    });

    ["minimums", "purchases"].forEach((field) => requireArray(data[field], field, errors));
    ["meals", "finances", "exercise", "manual"].forEach((field) => {
      if (!isObject(data[field])) errors.push(`Falta ${field}.`);
    });

    if (isObject(data.meals)) {
      ["breakfasts", "dinners", "secondChoiceHierarchy", "storageRules"].forEach((field) => {
        requireArray(data.meals[field], `meals.${field}`, errors);
      });
      if (!isObject(data.meals.sundayRules)) errors.push("Falta meals.sundayRules.");
    }

    if (isObject(data.finances)) {
      if (!Number.isFinite(Number(data.finances.monthlyIncome)) || Number(data.finances.monthlyIncome) < 0) {
        errors.push("finances.monthlyIncome debe ser un número no negativo.");
      }
      const payments = requireArray(data.finances.payments, "finances.payments", errors);
      const bags = requireArray(data.finances.bags, "finances.bags", errors);
      payments.forEach((item, index) => {
        if (!isObject(item) || !idPattern.test(item.id || "")) {
          errors.push(`finances.payments[${index}].id no es válido.`);
        }
        if (!Number.isFinite(Number(item.amount)) || Number(item.amount) < 0) {
          errors.push(`finances.payments[${index}].amount debe ser no negativo.`);
        }
      });
      bags.forEach((item, index) => {
        if (!isObject(item) || !idPattern.test(item.id || "")) {
          errors.push(`finances.bags[${index}].id no es válido.`);
        }
        if (!Number.isFinite(Number(item.budget)) || Number(item.budget) < 0) {
          errors.push(`finances.bags[${index}].budget debe ser no negativo.`);
        }
      });
    }

    if (isObject(data.exercise)) {
      ["week", "routineA", "routineB", "warnings"].forEach((field) => {
        requireArray(data.exercise[field], `exercise.${field}`, errors);
      });
    }

    if (isObject(data.manual)) {
      ["priorities", "blockTypes", "rules", "rescue"].forEach((field) => {
        requireArray(data.manual[field], `manual.${field}`, errors);
      });
    }

    return { valid: errors.length === 0, errors: errors.slice(0, 20), data };
  }

  function validateLocalState(localState, data) {
    const errors = [];
    if (!isObject(localState)) return { valid: false, errors: ["localState debe ser un objeto."] };
    const bagIds = new Set((data.finances?.bags || []).map((item) => item.id));
    const allowedStatuses = new Set(["Pendiente", "Hecho", "Movido", "Omitido sin deuda"]);
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const expenses = requireArray(localState.expenses, "localState.expenses", errors);
    if (expenses.length > 5000) errors.push("localState.expenses excede el máximo de 5000 registros.");
    expenses.forEach((expense, index) => {
      const path = `localState.expenses[${index}]`;
      if (!isObject(expense)) {
        errors.push(`${path} debe ser un objeto.`);
        return;
      }
      if (!idPattern.test(expense.id || "")) errors.push(`${path}.id no es válido.`);
      if (!datePattern.test(expense.date || "")) errors.push(`${path}.date no es válida.`);
      if (typeof expense.description !== "string" || !expense.description.trim() || expense.description.length > 100) {
        errors.push(`${path}.description no es válida.`);
      }
      if (!bagIds.has(expense.category)) errors.push(`${path}.category no existe.`);
      if (!Number.isFinite(Number(expense.amount)) || Number(expense.amount) < 0) {
        errors.push(`${path}.amount debe ser no negativo.`);
      }
      if (typeof expense.notes !== "string" || expense.notes.length > 160) {
        errors.push(`${path}.notes no es válida.`);
      }
    });
    ["paidPayments", "exerciseDone"].forEach((field) => {
      const values = requireArray(localState[field], `localState.${field}`, errors);
      if (values.length > 5000) errors.push(`localState.${field} excede el máximo de 5000 elementos.`);
      values.forEach((value, index) => {
        if (typeof value !== "string" || value.length > 200) {
          errors.push(`localState.${field}[${index}] no es válido.`);
        }
      });
    });
    const reviews = requireArray(localState.reviews, "localState.reviews", errors);
    if (reviews.length > 500) errors.push("localState.reviews excede el máximo de 500 revisiones.");
    reviews.forEach((review, index) => {
      const path = `localState.reviews[${index}]`;
      if (!isObject(review) || !idPattern.test(review.id || "") || !datePattern.test(review.date || "")) {
        errors.push(`${path} no es válido.`);
        return;
      }
      ["sleep", "energy", "shortBlocks", "longBlocks", "exercise", "variableSpend", "savings"].forEach((field) => {
        if (typeof review[field] !== "string" || review[field].length > 40) {
          errors.push(`${path}.${field} no es válido.`);
        }
      });
      ["mainProblem", "oneAdjustment"].forEach((field) => {
        if (typeof review[field] !== "string" || review[field].length > 300) {
          errors.push(`${path}.${field} no es válido.`);
        }
      });
    });
    ["activityStatuses", "minimums", "purchases"].forEach((field) => {
      if (!isObject(localState[field])) {
        errors.push(`localState.${field} debe ser un objeto.`);
      } else if (Object.keys(localState[field]).length > 10000) {
        errors.push(`localState.${field} excede el máximo de 10000 elementos.`);
      }
    });
    if (isObject(localState.activityStatuses)) {
      Object.values(localState.activityStatuses).forEach((status) => {
        if (!allowedStatuses.has(status)) errors.push("localState.activityStatuses contiene un estado no válido.");
      });
    }
    if (isObject(localState.minimums)) {
      Object.values(localState.minimums).forEach((values) => {
        if (!Array.isArray(values) || values.some((value) => typeof value !== "string" || value.length > 100)) {
          errors.push("localState.minimums contiene un valor no válido.");
        }
      });
    }
    if (isObject(localState.purchases) && Object.values(localState.purchases).some((value) => typeof value !== "boolean")) {
      errors.push("localState.purchases solo admite valores booleanos.");
    }
    if (!isObject(localState.rescue)
      || typeof localState.rescue.active !== "boolean"
      || (localState.rescue.date !== null && !datePattern.test(localState.rescue.date || ""))) {
      errors.push("localState.rescue no es válido.");
    }
    if (!["light", "dark"].includes(localState.theme)) errors.push("localState.theme no es válido.");
    if (typeof localState.amountsHidden !== "boolean") errors.push("localState.amountsHidden debe ser booleano.");
    if (localState.sundaySettings !== null && localState.sundaySettings !== undefined) {
      if (!isObject(localState.sundaySettings)) {
        errors.push("localState.sundaySettings debe ser un objeto o null.");
      } else if (
        !["auto", "market", "home"].includes(localState.sundaySettings.sundayMode)
        || !datePattern.test(localState.sundaySettings.sundayStartDate || "")
        || !["market", "home"].includes(localState.sundaySettings.sundayStartType)
      ) {
        errors.push("localState.sundaySettings no es válido.");
      }
    }
    return { valid: errors.length === 0, errors: errors.slice(0, 20) };
  }

  function validateBackup(backup) {
    if (!isObject(backup) || backup.backupVersion !== 1 || !isObject(backup.data)) {
      return { valid: false, errors: ["El respaldo no tiene un formato compatible."] };
    }
    if (hasForbiddenKey(backup)) {
      return { valid: false, errors: ["El respaldo contiene claves no permitidas."] };
    }
    const dataResult = validateData(backup.data);
    if (!dataResult.valid) return dataResult;
    const localResult = validateLocalState(backup.localState, backup.data);
    return {
      valid: localResult.valid,
      errors: localResult.errors,
      data: backup.data,
      localState: backup.localState
    };
  }

  function downloadJson(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    global.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  async function parseFile(file) {
    if (!file) throw new Error("Selecciona un archivo JSON.");
    if (file.size > 5 * 1024 * 1024) throw new Error("El archivo supera el límite de 5 MB.");
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch (error) {
      throw new Error("El archivo no contiene JSON válido.");
    }
    if (data.backupVersion === 1) {
      const backupResult = validateBackup(data);
      if (!backupResult.valid) throw new Error(backupResult.errors.join(" "));
      return {
        data: backupResult.data,
        localState: backupResult.localState,
        isBackup: true
      };
    }
    const result = validateData(data);
    if (!result.valid) throw new Error(result.errors.join(" "));
    return { data: result.data, localState: null, isBackup: false };
  }

  global.ImportExport = {
    validateData,
    validateLocalState,
    validateBackup,
    parseFile,
    downloadJson
  };
})(globalThis);
