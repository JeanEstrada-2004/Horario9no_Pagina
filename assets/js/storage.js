(function (global) {
  "use strict";

  const PREFIX = "semana-clara:";
  const memoryFallback = new Map();

  function key(name) {
    return PREFIX + name;
  }

  function read(name, fallback) {
    try {
      const value = global.localStorage.getItem(key(name));
      return value === null ? fallback : JSON.parse(value);
    } catch (error) {
      return memoryFallback.has(name) ? memoryFallback.get(name) : fallback;
    }
  }

  function write(name, value) {
    try {
      global.localStorage.setItem(key(name), JSON.stringify(value));
    } catch (error) {
      memoryFallback.set(name, value);
    }
    return value;
  }

  function remove(name) {
    try {
      global.localStorage.removeItem(key(name));
    } catch (error) {
      memoryFallback.delete(name);
    }
  }

  function clearAll() {
    try {
      Object.keys(global.localStorage)
        .filter((item) => item.startsWith(PREFIX))
        .forEach((item) => global.localStorage.removeItem(item));
    } catch (error) {
      memoryFallback.clear();
    }
  }

  function parseFrameData() {
    const frame = document.getElementById("example-data-frame");
    if (!frame || !frame.contentDocument) return null;
    const body = frame.contentDocument.body;
    if (!body) return null;
    const raw = (body.innerText || body.textContent || "").trim();
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function waitForFrameData(timeoutMs) {
    return new Promise((resolve) => {
      const immediate = parseFrameData();
      if (immediate) {
        resolve(immediate);
        return;
      }
      const frame = document.getElementById("example-data-frame");
      if (!frame) {
        resolve(null);
        return;
      }
      let settled = false;
      const finish = (data) => {
        if (settled) return;
        settled = true;
        resolve(data);
      };
      frame.addEventListener("load", () => finish(parseFrameData()), { once: true });
      global.setTimeout(() => finish(parseFrameData()), timeoutMs);
    });
  }

  async function loadExampleData() {
    try {
      const response = await fetch("./data/example-data.json", { cache: "no-store" });
      if (response.ok) return await response.json();
    } catch (error) {
      // file:// blocks fetch in some browsers; the hidden iframe is the local fallback.
    }
    const frameData = await waitForFrameData(1800);
    if (frameData) return frameData;
    throw new Error("No se pudo cargar example-data.json. Importa un JSON desde Configuración.");
  }

  async function loadData() {
    const imported = read("personal-data", null);
    if (imported) return imported;
    return loadExampleData();
  }

  function savePersonalData(data) {
    return write("personal-data", data);
  }

  function restoreExample() {
    remove("personal-data");
  }

  global.AppStorage = {
    prefix: PREFIX,
    read,
    write,
    remove,
    clearAll,
    loadData,
    loadExampleData,
    savePersonalData,
    restoreExample
  };
})(globalThis);
