(function (global) {
  "use strict";

  const TIMEZONE = "America/Lima";
  const partsFormatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    weekday: "short"
  });
  const dateFormatter = new Intl.DateTimeFormat("es-PE", {
    timeZone: TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "long"
  });
  const shortDateFormatter = new Intl.DateTimeFormat("es-PE", {
    timeZone: TIMEZONE,
    weekday: "short",
    day: "numeric",
    month: "short"
  });

  const dayMap = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
  };

  function getLimaParts(date) {
    const source = date instanceof Date ? date : new Date(date || Date.now());
    const parts = Object.fromEntries(
      partsFormatter.formatToParts(source)
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, part.value])
    );
    return {
      year: Number(parts.year),
      month: Number(parts.month),
      day: Number(parts.day),
      weekday: dayMap[parts.weekday],
      hour: Number(parts.hour),
      minute: Number(parts.minute),
      second: Number(parts.second)
    };
  }

  function minutesNow(date) {
    const parts = getLimaParts(date);
    return parts.hour * 60 + parts.minute + parts.second / 60;
  }

  function dateKey(date) {
    const parts = getLimaParts(date);
    return [
      String(parts.year).padStart(4, "0"),
      String(parts.month).padStart(2, "0"),
      String(parts.day).padStart(2, "0")
    ].join("-");
  }

  function formatDate(date, short) {
    return (short ? shortDateFormatter : dateFormatter).format(date || new Date());
  }

  function formatTime(date) {
    const parts = getLimaParts(date);
    return `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
  }

  function start(onTick) {
    let timer = null;
    const tick = () => onTick(new Date(), getLimaParts(new Date()));
    tick();
    timer = global.setInterval(tick, 30000);
    return () => global.clearInterval(timer);
  }

  global.LimaClock = {
    timezone: TIMEZONE,
    getLimaParts,
    minutesNow,
    dateKey,
    formatDate,
    formatTime,
    start
  };
})(globalThis);
