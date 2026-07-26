(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.ScheduleEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const dayNames = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  const categoryLabels = {
    practice: "Prácticas",
    class: "Clases",
    research: "Investigación",
    study: "Bloque académico",
    meals: "Alimentación",
    exercise: "Ejercicio",
    home: "Hogar",
    rest: "Descanso",
    sleep: "Sueño",
    commute: "Traslado",
    care: "Cuidado",
    shopping: "Compras",
    planning: "Planificación"
  };

  function parseTime(value) {
    if (typeof value !== "string" || !/^\d{2}:\d{2}$/.test(value)) return NaN;
    const [hours, minutes] = value.split(":").map(Number);
    if (hours > 23 || minutes > 59) return NaN;
    return hours * 60 + minutes;
  }

  function interval(activity) {
    const start = parseTime(activity.start);
    let end = parseTime(activity.end);
    if (Number.isNaN(start) || Number.isNaN(end)) return { start: NaN, end: NaN };
    if (end <= start) end += 1440;
    return { start, end };
  }

  function matchesSunday(activity, sundayType) {
    return activity.day !== 0 || !activity.sundayType || activity.sundayType === sundayType;
  }

  function activitiesForDay(schedule, day, sundayType) {
    return schedule
      .filter((activity) => activity.day === day && matchesSunday(activity, sundayType))
      .slice()
      .sort((a, b) => {
        const startDiff = parseTime(a.start) - parseTime(b.start);
        if (startDiff) return startDiff;
        if (a.layer !== b.layer) return a.layer === "primary" ? -1 : 1;
        return a.title.localeCompare(b.title, "es");
      });
  }

  function isActive(activity, day, minuteOfDay) {
    const { start, end } = interval(activity);
    if (Number.isNaN(start)) return false;
    if (activity.day === day && minuteOfDay >= start && minuteOfDay < Math.min(end, 1440)) {
      return true;
    }
    const previousDay = (day + 6) % 7;
    return activity.day === previousDay && end > 1440 && minuteOfDay < end - 1440;
  }

  function currentActivities(schedule, day, minuteOfDay, sundayType) {
    return schedule
      .filter((activity) => matchesSunday(activity, sundayType))
      .filter((activity) => isActive(activity, day, minuteOfDay))
      .sort((a, b) => {
        if (a.layer !== b.layer) return a.layer === "primary" ? -1 : 1;
        return parseTime(a.start) - parseTime(b.start);
      });
  }

  function findNextActivity(schedule, day, minuteOfDay, sundayType) {
    for (let daysAhead = 0; daysAhead < 8; daysAhead += 1) {
      const candidateDay = (day + daysAhead) % 7;
      const threshold = daysAhead === 0 ? minuteOfDay : -1;
      const candidates = activitiesForDay(schedule, candidateDay, sundayType)
        .filter((activity) => activity.layer !== "secondary")
        .filter((activity) => parseTime(activity.start) > threshold);
      if (candidates.length) return { ...candidates[0], daysAhead };
    }
    return null;
  }

  function progress(activity, minuteOfDay, day) {
    if (!activity) return { elapsedPercent: 0, remainingMinutes: 0 };
    const { start, end } = interval(activity);
    let current = minuteOfDay;
    if (activity.day !== day && end > 1440) current += 1440;
    const duration = end - start;
    const elapsed = Math.max(0, Math.min(duration, current - start));
    return {
      elapsedPercent: duration ? Math.round((elapsed / duration) * 1000) / 10 : 0,
      remainingMinutes: Math.max(0, Math.ceil(end - current))
    };
  }

  function classifyActivity(activity, context) {
    const day = context.day;
    const minuteOfDay = context.minuteOfDay;
    if (context.currentIds && context.currentIds.includes(activity.id)) return "is-current";
    if (context.nextId === activity.id) return "is-next";
    if (activity.day === day) {
      const { end } = interval(activity);
      const comparableEnd = end > 1440 ? end : end;
      return comparableEnd <= minuteOfDay ? "is-past" : "is-future";
    }
    const distance = (activity.day - day + 7) % 7;
    return distance === 0 ? "is-future" : "is-future";
  }

  function dateToUtcDay(dateString) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateString || "")) return NaN;
    const [year, month, day] = dateString.split("-").map(Number);
    return Date.UTC(year, month - 1, day) / 86400000;
  }

  function getSundayType(dateString, startDate, startType) {
    const target = dateToUtcDay(dateString);
    const start = dateToUtcDay(startDate);
    if (Number.isNaN(target) || Number.isNaN(start)) return startType === "market" ? "market" : "home";
    const periods = Math.floor((target - start) / 14);
    const odd = ((periods % 2) + 2) % 2 === 1;
    const base = startType === "market" ? "market" : "home";
    return odd ? (base === "market" ? "home" : "market") : base;
  }

  function resolveSundayType(settings, dateString) {
    if (settings.sundayMode === "market" || settings.sundayMode === "home") {
      return settings.sundayMode;
    }
    return getSundayType(dateString, settings.sundayStartDate, settings.sundayStartType);
  }

  return {
    dayNames,
    categoryLabels,
    parseTime,
    interval,
    activitiesForDay,
    isActive,
    currentActivities,
    findNextActivity,
    progress,
    classifyActivity,
    getSundayType,
    resolveSundayType
  };
});
