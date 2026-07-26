(function () {
  "use strict";

  const Storage = globalThis.AppStorage;
  const Clock = globalThis.LimaClock;
  const Schedule = globalThis.ScheduleEngine;
  const Finance = globalThis.FinanceEngine;
  const Meals = globalThis.MealEngine;
  const Transfer = globalThis.ImportExport;

  const state = {
    data: null,
    now: new Date(),
    parts: Clock.getLimaParts(new Date()),
    route: "inicio",
    scheduleView: "week",
    selectedDay: Clock.getLimaParts(new Date()).weekday,
    amountsHidden: Storage.read("amounts-hidden", false),
    theme: Storage.read("theme", null) || (
      matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
    ),
    activityStatuses: Storage.read("activity-statuses", {}),
    minimums: Storage.read("minimums", {}),
    rescue: Storage.read("rescue", { active: false, date: null }),
    expenses: Storage.read("expenses", []),
    paidPayments: Storage.read("paid-payments", []),
    purchases: Storage.read("purchases", {}),
    exerciseDone: Storage.read("exercise-done", []),
    reviews: Storage.read("reviews", []),
    sundaySettings: Storage.read("sunday-settings", null)
  };

  const routeTitles = {
    inicio: ["Panel semanal", "Inicio"],
    horario: ["Tiempo y bloques", "Horario"],
    alimentacion: ["Comidas prácticas", "Alimentación"],
    finanzas: ["Control mensual", "Finanzas"],
    compras: ["Despensa y hogar", "Compras"],
    ejercicio: ["Movimiento sostenible", "Ejercicio"],
    revision: ["Cerrar y ajustar", "Revisión semanal"],
    manual: ["Criterios operativos", "Manual y reglas"],
    configuracion: ["Privacidad local", "Configuración"]
  };

  function node(tag, options, children) {
    const element = document.createElement(tag);
    const config = options || {};
    if (config.className) element.className = config.className;
    if (config.text !== undefined) element.textContent = String(config.text);
    if (config.dataset) Object.entries(config.dataset).forEach(([key, value]) => {
      element.dataset[key] = String(value);
    });
    if (config.attrs) Object.entries(config.attrs).forEach(([key, value]) => {
      if (value !== null && value !== undefined) element.setAttribute(key, String(value));
    });
    if (config.type) element.type = config.type;
    (children || []).forEach((child) => {
      if (child === null || child === undefined) return;
      element.append(child.nodeType ? child : document.createTextNode(String(child)));
    });
    return element;
  }

  function text(id, value) {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  }

  function todayKey() {
    return Clock.dateKey(state.now);
  }

  function monthKey() {
    return todayKey().slice(0, 7);
  }

  function weekKey() {
    const parts = state.parts;
    const daysSinceMonday = (parts.weekday + 6) % 7;
    const monday = new Date(Date.UTC(parts.year, parts.month - 1, parts.day - daysSinceMonday));
    return monday.toISOString().slice(0, 10);
  }

  function effectiveSundaySettings() {
    return state.sundaySettings || state.data.settings;
  }

  function sundayType() {
    return Schedule.resolveSundayType(effectiveSundaySettings(), todayKey());
  }

  function sundayLabel(type) {
    return type === "market" ? "Mercado" : "En casa";
  }

  function formatAmount(value) {
    return state.amountsHidden ? "••••" : Finance.currency(value, state.data.profile.currency);
  }

  function amountNode(value, className) {
    return node("span", {
      className: `${className || ""}${state.amountsHidden ? " amount-hidden" : ""}`.trim(),
      text: formatAmount(value)
    });
  }

  function showToast(message) {
    const toast = document.getElementById("toast");
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => { toast.hidden = true; }, 3200);
  }

  function categoryLabel(category) {
    return Schedule.categoryLabels[category] || category;
  }

  function statusFor(activityId) {
    return state.activityStatuses[`${weekKey()}:${activityId}`] || "Pendiente";
  }

  function statusSelect(activity) {
    const select = node("select", {
      className: "status-select",
      attrs: { "aria-label": `Estado de ${activity.title}` }
    });
    ["Pendiente", "Hecho", "Movido", "Omitido sin deuda"].forEach((status) => {
      const option = node("option", { text: status, attrs: { value: status } });
      option.selected = statusFor(activity.id) === status;
      select.append(option);
    });
    select.addEventListener("change", () => {
      state.activityStatuses[`${weekKey()}:${activity.id}`] = select.value;
      Storage.write("activity-statuses", state.activityStatuses);
    });
    return select;
  }

  function currentContext() {
    const day = state.parts.weekday;
    const minute = Clock.minutesNow(state.now);
    const type = sundayType();
    const current = Schedule.currentActivities(state.data.schedule, day, minute, type);
    const next = Schedule.findNextActivity(state.data.schedule, day, minute, type);
    return { day, minute, type, current, next };
  }

  function renderClock() {
    text("lima-date", Clock.formatDate(state.now, true));
    text("lima-time", Clock.formatTime(state.now));
  }

  function renderHome() {
    const context = currentContext();
    const primary = context.current.find((item) => item.layer === "primary") || context.current[0] || null;
    const secondary = context.current.filter((item) => item.layer === "secondary");
    const currentContainer = document.getElementById("current-activity");
    currentContainer.replaceChildren();

    if (primary) {
      const progress = Schedule.progress(primary, context.minute, context.day);
      currentContainer.append(
        node("div", { className: "activity-time" }, [
          node("strong", { text: `${primary.start}–${primary.end}` }),
          node("span", { text: `· ${progress.remainingMinutes} min restantes` })
        ]),
        node("h2", { text: primary.title }),
        node("p", {
          text: secondary.length
            ? `También: ${secondary.map((item) => item.title).join(", ")}`
            : (primary.notes || categoryLabel(primary.category))
        })
      );
      document.getElementById("current-progress").style.width = `${progress.elapsedPercent}%`;
      document.getElementById("current-progress-track").setAttribute(
        "aria-valuenow",
        String(Math.round(progress.elapsedPercent))
      );
      text("current-layer", secondary.length ? `${secondary.length + 1} actividades superpuestas` : "Actividad principal");
    } else {
      currentContainer.append(
        node("h2", { text: "Tiempo sin bloque" }),
        node("p", { text: "La agenda no tiene una actividad asignada en este momento." })
      );
      document.getElementById("current-progress").style.width = "0%";
      document.getElementById("current-progress-track").setAttribute("aria-valuenow", "0");
      text("current-layer", "Espacio disponible");
    }

    text("next-title", context.next ? context.next.title : "Sin actividad próxima");
    text(
      "next-time",
      context.next
        ? `${context.next.daysAhead ? Schedule.dayNames[context.next.day] + " · " : ""}${context.next.start}`
        : "—"
    );

    const todayActivities = Schedule.activitiesForDay(
      state.data.schedule,
      context.day,
      context.type
    );
    text("today-label", Clock.formatDate(state.now, false));
    text("today-count", `${todayActivities.length} ${todayActivities.length === 1 ? "bloque" : "bloques"}`);
    text("day-start", todayActivities[0]?.start || "—");
    text("day-end", todayActivities[todayActivities.length - 1]?.end || "—");
    const exercise = todayActivities.find((item) => item.category === "exercise");
    text("today-exercise", exercise ? exercise.title : "Recuperación");

    renderTodayAgenda(todayActivities, context);
    renderMinimums();
    renderRescue();
  }

  function renderTodayAgenda(activities, context) {
    const container = document.getElementById("today-agenda");
    container.replaceChildren();
    if (!activities.length) {
      container.append(node("p", { className: "empty-message", text: "No hay actividades para hoy." }));
      return;
    }
    const currentIds = context.current.map((item) => item.id);
    activities.forEach((activity) => {
      const status = Schedule.classifyActivity(activity, {
        day: context.day,
        minuteOfDay: context.minute,
        currentIds,
        nextId: context.next?.id
      });
      container.append(
        node("div", {
          className: `timeline-item ${status}`,
          dataset: { category: activity.category }
        }, [
          node("time", { className: "timeline-time", text: activity.start }),
          node("span", { className: "timeline-dot", attrs: { "aria-hidden": "true" } }),
          node("div", {}, [
            node("h3", { text: activity.title }),
            node("p", {
              text: `${activity.end} · ${categoryLabel(activity.category)}${activity.layer === "secondary" ? " · secundaria" : ""}`
            })
          ]),
          statusSelect(activity)
        ])
      );
    });
  }

  function renderMinimums() {
    const container = document.getElementById("minimums-list");
    const key = todayKey();
    const completed = state.minimums[key] || [];
    container.replaceChildren();
    state.data.minimums.forEach((item) => {
      const checkbox = node("input", { type: "checkbox", attrs: { value: item.id } });
      checkbox.checked = completed.includes(item.id);
      checkbox.addEventListener("change", () => {
        const next = new Set(state.minimums[key] || []);
        checkbox.checked ? next.add(item.id) : next.delete(item.id);
        state.minimums[key] = Array.from(next);
        Storage.write("minimums", state.minimums);
        text("minimums-count", `${next.size}/${state.data.minimums.length}`);
      });
      container.append(node("label", {}, [checkbox, node("span", { text: item.label })]));
    });
    text("minimums-count", `${completed.length}/${state.data.minimums.length}`);
  }

  function renderRescue() {
    const key = todayKey();
    if (state.rescue.date !== key) {
      state.rescue = { active: false, date: key };
      Storage.write("rescue", state.rescue);
    }
    const button = document.getElementById("rescue-toggle");
    const panel = document.getElementById("rescue-panel");
    button.setAttribute("aria-pressed", String(state.rescue.active));
    button.lastChild.textContent = state.rescue.active ? " Desactivar modo rescate" : " Activar modo rescate";
    panel.hidden = !state.rescue.active;
    const list = document.getElementById("rescue-list");
    list.replaceChildren(...state.data.manual.rescue.map((item) => node("li", { text: item })));
  }

  function renderSchedule() {
    const type = sundayType();
    text("sunday-current", sundayLabel(type));
    document.getElementById("schedule-day").value = String(state.selectedDay);
    renderLegend();
    const container = document.getElementById("schedule-view");
    container.replaceChildren();
    if (state.scheduleView === "week") renderWeekView(container, type);
    if (state.scheduleView === "day") renderDayView(container, state.selectedDay, type);
    if (state.scheduleView === "agenda") renderAgendaView(container, type);
  }

  function renderLegend() {
    const legend = document.getElementById("schedule-legend");
    const used = Array.from(new Set(state.data.schedule.map((item) => item.category)));
    legend.replaceChildren(...used.map((category) => node("span", {
      className: "legend-item",
      text: categoryLabel(category),
      dataset: { category }
    })));
  }

  function scheduleBlock(activity, context) {
    const status = Schedule.classifyActivity(activity, context);
    return node("article", {
      className: `schedule-block ${activity.layer === "secondary" ? "secondary" : ""} ${status}`,
      dataset: { category: activity.category }
    }, [
      node("time", { text: `${activity.start}–${activity.end}` }),
      node("strong", { text: activity.title }),
      activity.notes ? node("small", { text: activity.notes }) : null
    ]);
  }

  function renderWeekView(container, type) {
    const context = currentContext();
    const currentIds = context.current.map((item) => item.id);
    const week = node("div", { className: "week-view" });
    [1, 2, 3, 4, 5, 6, 0].forEach((day) => {
      const activities = Schedule.activitiesForDay(state.data.schedule, day, type);
      const column = node("section", {
        className: `day-column ${day === state.selectedDay ? "is-today" : ""}`
      });
      column.append(node("header", { className: "day-column-header" }, [
        node("span", { text: day === state.parts.weekday ? "Hoy" : "Día" }),
        node("strong", { text: day === 0 ? `Domingo · ${sundayLabel(type)}` : Schedule.dayNames[day] })
      ]));
      activities.forEach((activity) => column.append(scheduleBlock(activity, {
        day: context.day,
        minuteOfDay: context.minute,
        currentIds,
        nextId: context.next?.id
      })));
      week.append(column);
    });
    container.append(week);
  }

  function timelineForActivities(activities, context) {
    const list = node("div", { className: "timeline" });
    activities.forEach((activity) => {
      const status = Schedule.classifyActivity(activity, {
        day: context.day,
        minuteOfDay: context.minute,
        currentIds: context.current.map((item) => item.id),
        nextId: context.next?.id
      });
      list.append(node("div", {
        className: `timeline-item ${status}`,
        dataset: { category: activity.category }
      }, [
        node("time", { className: "timeline-time", text: activity.start }),
        node("span", { className: "timeline-dot", attrs: { "aria-hidden": "true" } }),
        node("div", {}, [
          node("h3", { text: activity.title }),
          node("p", { text: `${activity.end} · ${categoryLabel(activity.category)}${activity.notes ? " · " + activity.notes : ""}` })
        ]),
        statusSelect(activity)
      ]));
    });
    return list;
  }

  function renderDayView(container, day, type) {
    const activities = Schedule.activitiesForDay(state.data.schedule, day, type);
    const wrapper = node("div", { className: "daily-list" });
    wrapper.append(node("h2", {
      text: day === 0 ? `Domingo · ${sundayLabel(type)}` : Schedule.dayNames[day]
    }));
    wrapper.append(
      activities.length
        ? timelineForActivities(activities, currentContext())
        : node("p", { className: "empty-message", text: "No hay actividades para este día." })
    );
    container.append(wrapper);
  }

  function renderAgendaView(container, type) {
    const wrapper = node("div", { className: "agenda-list" });
    [1, 2, 3, 4, 5, 6, 0].forEach((day) => {
      const activities = Schedule.activitiesForDay(state.data.schedule, day, type);
      const group = node("section", { className: "agenda-day-group" });
      group.append(node("h3", {
        text: day === 0 ? `Domingo · ${sundayLabel(type)}` : Schedule.dayNames[day]
      }));
      group.append(timelineForActivities(activities, currentContext()));
      wrapper.append(group);
    });
    container.append(wrapper);
  }

  function renderMeals() {
    const meals = state.data.meals;
    const breakfastBank = document.getElementById("breakfast-bank");
    breakfastBank.replaceChildren(...meals.breakfasts.map((item) => {
      const card = node("article", { className: "meal-card" });
      card.append(
        node("div", { className: "meal-meta" }, [
          node("span", { text: item.minutes }),
          node("span", { text: `Saciedad ${item.satiety}` })
        ]),
        node("h3", { text: item.name }),
        node("ul", {}, item.components.map((component) => node("li", { text: component }))),
        node("small", { text: `Bebida: ${item.drink}` })
      );
      return card;
    }));
    document.getElementById("dinner-bank").replaceChildren(...meals.dinners.map((item) =>
      node("article", { className: "meal-card" }, [
        node("h3", { text: item.name }),
        node("p", { text: item.composition })
      ])
    ));
    document.getElementById("second-hierarchy").replaceChildren(
      ...meals.secondChoiceHierarchy.map((item) => node("li", { text: item }))
    );
    document.getElementById("storage-rules").replaceChildren(
      ...meals.storageRules.map((item) => node("li", { text: item }))
    );
    renderBreakfastResult();
  }

  function renderBreakfastResult() {
    const form = document.getElementById("breakfast-builder");
    const result = Meals.buildBreakfast(form);
    document.getElementById("breakfast-result").replaceChildren(
      node("strong", { text: result.title }),
      node("p", { text: result.description })
    );
  }

  function renderFinances() {
    const financeData = state.data.finances;
    const monthlyExpenses = Finance.forMonth(state.expenses, monthKey());
    const currentPaidIds = state.paidPayments
      .filter((marker) => marker.startsWith(`${monthKey()}:`))
      .map((marker) => marker.slice(monthKey().length + 1));
    const result = Finance.calculate(financeData, monthlyExpenses, currentPaidIds);
    const summary = document.getElementById("finance-summary");
    const metrics = [
      ["Ingreso mensual", result.income, ""],
      ["Comprometido", result.committed, ""],
      ["Gasto variable", result.spentTotal, ""],
      ["Ahorro planificado", result.plannedSavings, ""],
      ["Disponible estimado", result.availableAfterCommitted, "positive"]
    ];
    summary.replaceChildren(...metrics.map(([label, value, className]) =>
      node("article", { className: `finance-metric ${className}` }, [
        node("span", { text: label }),
        amountNode(value)
      ])
    ));

    const bags = document.getElementById("finance-bags");
    bags.replaceChildren(...financeData.bags.map((bag) => {
      const values = result.byBag[bag.id];
      const ratio = values.budget ? (values.spent / values.budget) * 100 : 0;
      const row = node("div", {
        className: `budget-row ${ratio >= 100 ? "over" : ratio >= 80 ? "warning" : ""}`
      });
      row.append(
        node("div", {}, [
          node("span", { text: bag.name }),
          node("strong", { text: `${formatAmount(values.available)} disponible` })
        ]),
        node("div", { className: "budget-bar" }, [
          node("span", { attrs: { style: `width:${Math.min(100, Math.max(0, ratio))}%` } })
        ])
      );
      return row;
    }));

    const paid = new Set(state.paidPayments);
    document.getElementById("payments-list").replaceChildren(...financeData.payments.map((payment) => {
      const paymentMarker = `${monthKey()}:${payment.id}`;
      const toggle = node("button", {
        type: "button",
        className: `payment-toggle ${paid.has(paymentMarker) ? "paid" : ""}`,
        text: paid.has(paymentMarker) ? "Pagado" : "Pendiente",
        attrs: { "aria-pressed": String(paid.has(paymentMarker)) }
      });
      toggle.addEventListener("click", () => {
        paid.has(paymentMarker) ? paid.delete(paymentMarker) : paid.add(paymentMarker);
        state.paidPayments = Array.from(paid);
        Storage.write("paid-payments", state.paidPayments);
        renderFinances();
      });
      return node("div", { className: "payment-item" }, [
        node("div", {}, [
          node("strong", { text: payment.name }),
          node("small", { text: `Vence: ${payment.due}` })
        ]),
        amountNode(payment.amount),
        toggle
      ]);
    }));

    const tbody = document.getElementById("expenses-table");
    tbody.replaceChildren(...monthlyExpenses
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((expense) => {
        const bag = financeData.bags.find((item) => item.id === expense.category);
        const remove = node("button", {
          type: "button",
          className: "delete-row",
          text: "Eliminar",
          attrs: { "aria-label": `Eliminar gasto ${expense.description}` }
        });
        remove.addEventListener("click", () => {
          state.expenses = state.expenses.filter((item) => item.id !== expense.id);
          Storage.write("expenses", state.expenses);
          renderFinances();
        });
        return node("tr", {}, [
          node("td", { text: expense.date }),
          node("td", { text: expense.description }),
          node("td", { text: bag?.name || "Sin categoría" }),
          node("td", { className: "numeric", text: formatAmount(expense.amount) }),
          node("td", {}, [remove])
        ]);
      }));
    document.getElementById("expenses-empty").hidden = monthlyExpenses.length > 0;
  }

  function renderExpenseCategories() {
    const select = document.getElementById("expense-category");
    select.replaceChildren(...state.data.finances.bags.map((bag) =>
      node("option", { text: bag.name, attrs: { value: bag.id } })
    ));
  }

  function renderPurchases() {
    const query = document.getElementById("purchase-search").value.trim().toLocaleLowerCase("es");
    const priority = document.getElementById("purchase-priority").value.toLocaleLowerCase("es");
    const perishability = document.getElementById("purchase-perishability").value.toLocaleLowerCase("es");
    const items = state.data.purchases.filter((item) => {
      const haystack = `${item.product} ${item.notes}`.toLocaleLowerCase("es");
      return (!query || haystack.includes(query))
        && (!priority || item.priority.toLocaleLowerCase("es") === priority)
        && (!perishability || item.perishability.toLocaleLowerCase("es").includes(perishability));
    });
    document.getElementById("purchases-table").replaceChildren(...items.map((item) => {
      const checkbox = node("input", {
        type: "checkbox",
        attrs: { "aria-label": `Marcar ${item.product} como comprado` }
      });
      checkbox.checked = Boolean(state.purchases[item.id]);
      checkbox.addEventListener("change", () => {
        state.purchases[item.id] = checkbox.checked;
        Storage.write("purchases", state.purchases);
        renderPurchases();
      });
      return node("tr", { className: checkbox.checked ? "purchase-done" : "" }, [
        node("td", {}, [checkbox]),
        node("td", { text: item.product }),
        node("td", { text: item.frequency }),
        node("td", { text: item.quantity }),
        node("td", { text: item.referencePrice }),
        node("td", {}, [node("span", { className: "perishability-badge", text: item.perishability })]),
        node("td", {}, [node("span", {
          className: "priority-badge",
          text: item.priority,
          dataset: { priority: item.priority.toLocaleLowerCase("es") }
        })]),
        node("td", { text: item.notes })
      ]);
    }));
  }

  function renderExercise() {
    const exercise = state.data.exercise;
    const done = new Set(state.exerciseDone);
    document.getElementById("exercise-week").replaceChildren(...[1, 2, 3, 4, 5, 6, 0].map((day) => {
      const entry = exercise.week.find((item) => item.day === day);
      return node("article", {
        className: `exercise-day ${day === state.parts.weekday ? "is-today" : ""} ${done.has(`${todayKey()}:${day}`) ? "done" : ""}`
      }, [
        node("span", { text: Schedule.dayNames[day] }),
        node("strong", { text: entry?.activity || "Recuperación" }),
        node("small", { text: entry?.duration || "Sin sesión" })
      ]);
    }));
    renderRoutine("routine-a", exercise.routineA);
    renderRoutine("routine-b", exercise.routineB);
    document.getElementById("exercise-warnings").replaceChildren(
      ...exercise.warnings.map((warning) => node("li", { text: warning }))
    );
    const isDone = done.has(`${todayKey()}:${state.parts.weekday}`);
    text("exercise-done", isDone ? "Sesión de hoy realizada ✓" : "Marcar sesión de hoy");
    document.getElementById("exercise-done").setAttribute("aria-pressed", String(isDone));
  }

  function renderRoutine(id, items) {
    document.getElementById(id).replaceChildren(...items.map((item) =>
      node("div", { className: "routine-row" }, [
        node("strong", { text: item.name }),
        node("span", { text: `${item.sets} series` }),
        node("span", { text: item.reps })
      ])
    ));
  }

  function renderReviews() {
    const history = document.getElementById("review-history");
    if (!state.reviews.length) {
      history.replaceChildren(node("p", { className: "empty-message", text: "Todavía no hay revisiones guardadas." }));
      return;
    }
    history.replaceChildren(...state.reviews.slice().reverse().map((review) =>
      node("article", { className: "review-entry" }, [
        node("time", { text: review.date }),
        node("h3", { text: review.oneAdjustment }),
        node("p", { text: `Energía ${review.energy || "—"}/10 · Sueño ${review.sleep || "—"} h · Ejercicio ${review.exercise || 0}` }),
        review.mainProblem ? node("p", { text: `Problema: ${review.mainProblem}` }) : null
      ])
    ));
  }

  function renderManual() {
    const manual = state.data.manual;
    document.getElementById("priorities-list").replaceChildren(
      ...manual.priorities.map((item) => node("li", { text: item }))
    );
    document.getElementById("block-types").replaceChildren(...manual.blockTypes.map((item) =>
      node("div", { className: "definition-item" }, [
        node("strong", { text: item.name }),
        node("span", { text: item.duration }),
        node("p", { text: item.use })
      ])
    ));
    document.getElementById("manual-rules-list").replaceChildren(
      ...manual.rules.map((item) => node("li", { text: item }))
    );
    document.getElementById("manual-rescue-list").replaceChildren(
      ...manual.rescue.map((item) => node("li", { text: item }))
    );
  }

  function renderSettings() {
    const settings = effectiveSundaySettings();
    document.getElementById("sunday-mode").value = settings.sundayMode;
    document.getElementById("sunday-start-date").value = settings.sundayStartDate;
    document.getElementById("sunday-start-type").value = settings.sundayStartType;
  }

  function renderAll() {
    renderHome();
    renderSchedule();
    renderMeals();
    renderExpenseCategories();
    renderFinances();
    renderPurchases();
    renderExercise();
    renderReviews();
    renderManual();
    renderSettings();
  }

  function route() {
    const candidate = location.hash.replace("#", "") || "inicio";
    state.route = routeTitles[candidate] ? candidate : "inicio";
    document.querySelectorAll("[data-page]").forEach((page) => {
      const active = page.id === state.route;
      page.hidden = !active;
      page.classList.toggle("active", active);
    });
    document.querySelectorAll("[data-route]").forEach((link) => {
      const active = link.dataset.route === state.route;
      link.classList.toggle("active", active);
      active ? link.setAttribute("aria-current", "page") : link.removeAttribute("aria-current");
    });
    text("section-eyebrow", routeTitles[state.route][0]);
    text("section-title", routeTitles[state.route][1]);
    document.title = `${routeTitles[state.route][1]} · Semana clara`;
    if (state.route === "horario") renderSchedule();
    requestAnimationFrame(() => globalThis.scrollTo({ top: 0, behavior: "auto" }));
    document.getElementById("main-content").focus({ preventScroll: true });
  }

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    const themeButton = document.getElementById("theme-toggle");
    themeButton.setAttribute("aria-pressed", String(state.theme === "dark"));
    themeButton.title = state.theme === "dark" ? "Usar tema claro" : "Usar tema oscuro";
  }

  function applyAmountsState() {
    const button = document.getElementById("amounts-toggle");
    button.setAttribute("aria-pressed", String(state.amountsHidden));
    button.title = state.amountsHidden ? "Mostrar montos" : "Ocultar montos";
    button.querySelector(".sr-only").textContent = button.title;
    if (state.data) renderFinances();
  }

  function localStateSnapshot() {
    return {
      activityStatuses: state.activityStatuses,
      minimums: state.minimums,
      rescue: state.rescue,
      expenses: state.expenses,
      paidPayments: state.paidPayments,
      purchases: state.purchases,
      exerciseDone: state.exerciseDone,
      reviews: state.reviews,
      sundaySettings: state.sundaySettings,
      theme: state.theme,
      amountsHidden: state.amountsHidden
    };
  }

  function applyLocalState(localState) {
    state.activityStatuses = localState.activityStatuses || {};
    state.minimums = localState.minimums || {};
    state.rescue = localState.rescue || { active: false, date: todayKey() };
    state.expenses = localState.expenses || [];
    state.paidPayments = localState.paidPayments || [];
    state.purchases = localState.purchases || {};
    state.exerciseDone = localState.exerciseDone || [];
    state.reviews = localState.reviews || [];
    state.sundaySettings = localState.sundaySettings || null;
    if (localState.theme === "light" || localState.theme === "dark") state.theme = localState.theme;
    state.amountsHidden = Boolean(localState.amountsHidden);
    Storage.write("activity-statuses", state.activityStatuses);
    Storage.write("minimums", state.minimums);
    Storage.write("rescue", state.rescue);
    Storage.write("expenses", state.expenses);
    Storage.write("paid-payments", state.paidPayments);
    Storage.write("purchases", state.purchases);
    Storage.write("exercise-done", state.exerciseDone);
    Storage.write("reviews", state.reviews);
    state.sundaySettings
      ? Storage.write("sunday-settings", state.sundaySettings)
      : Storage.remove("sunday-settings");
    Storage.write("theme", state.theme);
    Storage.write("amounts-hidden", state.amountsHidden);
  }

  function bindEvents() {
    addEventListener("hashchange", route);
    document.getElementById("theme-toggle").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      Storage.write("theme", state.theme);
      applyTheme();
    });
    document.getElementById("amounts-toggle").addEventListener("click", () => {
      state.amountsHidden = !state.amountsHidden;
      Storage.write("amounts-hidden", state.amountsHidden);
      applyAmountsState();
    });
    document.getElementById("rescue-toggle").addEventListener("click", () => {
      state.rescue = { active: !state.rescue.active, date: todayKey() };
      Storage.write("rescue", state.rescue);
      renderRescue();
    });
    document.querySelectorAll("[data-schedule-view]").forEach((button) => {
      button.addEventListener("click", () => {
        state.scheduleView = button.dataset.scheduleView;
        document.querySelectorAll("[data-schedule-view]").forEach((item) =>
          item.setAttribute("aria-pressed", String(item === button))
        );
        renderSchedule();
      });
    });
    document.getElementById("schedule-day").addEventListener("change", (event) => {
      state.selectedDay = Number(event.target.value);
      if (state.scheduleView === "week" && innerWidth <= 720) state.scheduleView = "day";
      document.querySelectorAll("[data-schedule-view]").forEach((item) =>
        item.setAttribute("aria-pressed", String(item.dataset.scheduleView === state.scheduleView))
      );
      renderSchedule();
    });
    document.getElementById("breakfast-builder").addEventListener("change", renderBreakfastResult);
    document.querySelectorAll("[data-manual-target]").forEach((link) => {
      link.addEventListener("click", (event) => {
        event.preventDefault();
        const target = document.getElementById(link.dataset.manualTarget);
        if (state.route !== "manual") location.hash = "manual";
        requestAnimationFrame(() => target?.scrollIntoView({ block: "start" }));
      });
    });

    const dialog = document.getElementById("expense-dialog");
    document.querySelectorAll("[data-dialog-close]").forEach((button) => {
      button.addEventListener("click", () => dialog.close());
    });
    document.getElementById("open-expense-form").addEventListener("click", () => {
      const form = document.getElementById("expense-form");
      form.reset();
      form.elements.date.value = todayKey();
      dialog.showModal();
    });
    document.getElementById("expense-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const values = new FormData(form);
      state.expenses.push({
        id: `expense-${Date.now()}`,
        date: String(values.get("date")),
        description: String(values.get("description")).trim(),
        category: String(values.get("category")),
        amount: Number(values.get("amount")),
        notes: String(values.get("notes") || "").trim()
      });
      Storage.write("expenses", state.expenses);
      dialog.close();
      renderFinances();
      showToast("Gasto guardado en este dispositivo.");
    });
    document.getElementById("clear-expenses").addEventListener("click", () => {
      const monthlyExpenses = Finance.forMonth(state.expenses, monthKey());
      if (!monthlyExpenses.length || !confirm("¿Eliminar los gastos del mes actual?")) return;
      state.expenses = state.expenses.filter((entry) => !entry.date.startsWith(`${monthKey()}-`));
      Storage.write("expenses", state.expenses);
      renderFinances();
    });
    ["purchase-search", "purchase-priority", "purchase-perishability"].forEach((id) => {
      document.getElementById(id).addEventListener(id === "purchase-search" ? "input" : "change", renderPurchases);
    });
    document.getElementById("exercise-done").addEventListener("click", () => {
      const marker = `${todayKey()}:${state.parts.weekday}`;
      const done = new Set(state.exerciseDone);
      done.has(marker) ? done.delete(marker) : done.add(marker);
      state.exerciseDone = Array.from(done);
      Storage.write("exercise-done", state.exerciseDone);
      renderExercise();
    });
    document.getElementById("review-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const values = Object.fromEntries(new FormData(event.currentTarget));
      const review = {
        id: `review-${Date.now()}`,
        date: todayKey(),
        sleep: values.sleep,
        energy: values.energy,
        shortBlocks: values.shortBlocks,
        longBlocks: values.longBlocks,
        exercise: values.exercise,
        variableSpend: values.variableSpend,
        savings: values.savings,
        mainProblem: String(values.mainProblem || "").trim(),
        oneAdjustment: String(values.oneAdjustment || "").trim()
      };
      state.reviews.push(review);
      Storage.write("reviews", state.reviews);
      event.currentTarget.reset();
      text("review-status", "Revisión guardada.");
      renderReviews();
    });

    ["sunday-mode", "sunday-start-date", "sunday-start-type"].forEach((id) => {
      document.getElementById(id).addEventListener("change", () => {
        state.sundaySettings = {
          sundayMode: document.getElementById("sunday-mode").value,
          sundayStartDate: document.getElementById("sunday-start-date").value,
          sundayStartType: document.getElementById("sunday-start-type").value
        };
        Storage.write("sunday-settings", state.sundaySettings);
        renderHome();
        renderSchedule();
      });
    });

    document.getElementById("data-import").addEventListener("change", async (event) => {
      const status = document.getElementById("import-status");
      try {
        const imported = await Transfer.parseFile(event.target.files[0]);
        Storage.savePersonalData(imported.data);
        state.data = imported.data;
        if (imported.isBackup) {
          applyLocalState(imported.localState);
        } else {
          state.sundaySettings = null;
          Storage.remove("sunday-settings");
        }
        renderAll();
        applyTheme();
        applyAmountsState();
        status.textContent = "Datos importados y guardados localmente.";
        showToast("Importación completada.");
      } catch (error) {
        status.textContent = error.message;
      } finally {
        event.target.value = "";
      }
    });
    document.getElementById("data-export").addEventListener("click", () => {
      Transfer.downloadJson({
        backupVersion: 1,
        exportedAt: new Date().toISOString(),
        data: state.data,
        localState: localStateSnapshot()
      }, `semana-clara-respaldo-completo-${todayKey()}.json`);
    });
    document.getElementById("restore-example").addEventListener("click", async () => {
      if (!confirm("¿Reemplazar los datos importados por el ejemplo anónimo?")) return;
      Storage.restoreExample();
      state.data = await Storage.loadExampleData();
      state.sundaySettings = null;
      Storage.remove("sunday-settings");
      renderAll();
      showToast("Datos de ejemplo restaurados.");
    });
    document.getElementById("delete-local-data").addEventListener("click", async () => {
      if (!confirm("¿Eliminar toda la información local de Semana clara?")) return;
      Storage.clearAll();
      state.data = await Storage.loadExampleData();
      state.activityStatuses = {};
      state.minimums = {};
      state.rescue = { active: false, date: todayKey() };
      state.expenses = [];
      state.paidPayments = [];
      state.purchases = {};
      state.exerciseDone = [];
      state.reviews = [];
      state.sundaySettings = null;
      renderAll();
      showToast("Datos locales eliminados.");
    });
  }

  async function init() {
    applyTheme();
    bindEvents();
    try {
      state.data = await Storage.loadData();
      const validation = Transfer.validateData(state.data);
      if (!validation.valid) throw new Error(validation.errors.join(" "));
      renderAll();
      applyAmountsState();
      route();
      Clock.start((now, parts) => {
        const previousKey = todayKey();
        state.now = now;
        state.parts = parts;
        renderClock();
        if (previousKey !== todayKey()) {
          state.selectedDay = parts.weekday;
          renderAll();
        } else {
          renderHome();
          if (state.route === "horario") renderSchedule();
        }
      });
    } catch (error) {
      renderClock();
      showToast(error.message);
      document.getElementById("current-activity").replaceChildren(
        node("h2", { text: "Importa tus datos" }),
        node("p", { text: "Abre Configuración y selecciona un archivo JSON válido." })
      );
      location.hash = "configuracion";
      route();
    }
  }

  init();
})();
