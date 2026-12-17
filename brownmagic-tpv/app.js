import {
  boxes,
  products,
  coffeeLines,
  coffeeLine,
  coffeeOptions,
} from "./products.js";
import { icon } from "./icons.js";

const $ = (selector) => document.querySelector(selector);
const money = (cents) => (cents / 100).toFixed(2).replace(".", ",") + " €";
const sum = (rows) => rows.reduce((acc, row) => acc + row.total, 0);
const pad = (n) => String(n).padStart(2, "0");
function dayKey(date = new Date()) {
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join("-");
}
const methods = ["Efectivo", "Tarjeta", "Bizum"];
const tones = [
  "#fae8cf",
  "#f8e9de",
  "#efdfda",
  "#f7ded6",
  "#f5e7cc",
  "#faf0cb",
  "#f2e7d6",
  "#f2e7d6",
  "#f2e7d6",
  "#eae5d8",
  "#f3e4d3",
  "#f7e5cd",
  "#ece4da",
  "#f2e7d6",
  "#f7ebe0",
  "#f1e0d6",
];
const coffeesById = new Map(
  products.filter((p) => p.coffee).map((p) => [p.id, p]),
);
const catalog = new Map(
  [...products, ...boxes, ...coffeeLines].map((p) => [p.id, p]),
);
const localKey = "brownmagic-demo-v1";
const cloudKey = "brownmagic-private-v1";
let storageKey = localKey;
let state = { cart: {}, sales: [], drawers: {} };
try {
  if (localStorage.getItem(cloudKey)) storageKey = cloudKey;
  const previous = JSON.parse(localStorage.getItem(storageKey));
  if (previous && Array.isArray(previous.sales) && previous.cart)
    state = previous;
} catch {
  $("#warning").hidden = false;
}
state.drawers ??= {};
const linked = !!state.device;
const readOnly = linked && !state.write;
const apiKey =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzkzODk3OTY3LCJleHAiOjE5NTE1Nzc5Njd9.Z7RfBYa3cso070F0ofImLGqWcxUoyRKrPhS7eiuh2sA";
const endpoint = "https://wa-api.otronodo.com/rest/v1/rpc/bm_tpv_sync";
let blocked = false;
let syncing = false,
  status = linked ? "Conectando" : "Conectar";
function persist() {
  if (linked && blocked) return false;
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    $("#warning").hidden = true;
    return true;
  } catch {
    $("#warning").hidden = false;
    return false;
  }
}
function showStatus(text) {
  status = text;
  for (const el of document.querySelectorAll("[data-sync]")) {
    el.textContent = text;
    el.classList.toggle("synced", text === "Al día" || text === "Solo lectura");
  }
}
function record(kind, day, value) {
  if (linked)
    state.outbox.push({
      uid: crypto.randomUUID(),
      kind,
      day,
      value: structuredClone(value),
    });
  persist();
  if (linked) syncNow();
}
async function rpc(device, rev, events) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { apikey: apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({
      device_key: device,
      after_revision: rev,
      changes: events,
    }),
    signal: AbortSignal.timeout(18000),
    cache: "no-store",
    credentials: "omit",
  });
  if (!response.ok)
    throw new Error(
      [401, 403].includes(response.status)
        ? "Acceso denegado"
        : response.status === 404
          ? "Servicio pendiente"
          : "Revisar conexión",
    );
  return response.json();
}
function applyEvent(target, { kind, day, value }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Error();
  if (kind === "sale") {
    if (
      !Number.isSafeInteger(value.id) ||
      value.day !== day ||
      !/^\d\d:\d\d$/.test(value.time) ||
      !value.rows.every(
        (r) =>
          Number.isSafeInteger(r.qty) &&
          Object.values(r.mix || {}).every(Number.isSafeInteger),
      )
    )
      throw Error();
    if (!target.sales.some((s) => s.id === value.id)) target.sales.push(value);
  } else if (kind === "void") {
    const sale = target.sales.find((s) => s.id === value.id);
    if (sale) sale.void = true;
  } else if (["drawer", "reopen"].includes(kind)) target.drawers[day] = value;
  else throw Error();
}
async function exchange(target) {
  let more,
    changed = false;
  do {
    const sent = target.outbox.slice(0, 40);
    const res = await rpc(target.device, target.rev, sent);
    target.write = res.write;
    for (const { rev, event } of res.changes) {
      applyEvent(target, event);
      target.rev = rev;
      changed = true;
    }
    target.outbox.splice(0, sent.length);
    more = target.rev < res.latest || target.outbox.length;
  } while (more);
  // New events may have been queued during a request.
  if (changed) target.sales.sort((a, b) => a.id - b.id);
  return changed;
}
async function syncNow() {
  if (!linked || syncing || blocked) return;
  syncing = true;
  showStatus("Sincronizando");
  try {
    const changed = await exchange(state);
    if (changed && !persist()) throw Error();
    showStatus(readOnly ? "Solo lectura" : "Al día");
    if (changed && !$("#day").hidden && !modal.open) drawDay();
  } catch (err) {
    for (const e of state.outbox) applyEvent(state, e);
    if (state.outbox.length) persist();
    showStatus(
      state.outbox.length
        ? "Pendientes · " + state.outbox.length
        : err.message === "Acceso denegado"
          ? "Acceso denegado"
          : "Sin conexión",
    );
  } finally {
    syncing = false;
  }
}
function connection() {
  const title = `<div class="between"><h2 id="modal-title">${linked ? "Histórico privado" : "Conectar dispositivo"}</h2>${closeButton}</div>`;
  if (linked) {
    show(
      title +
        `<p>${readOnly ? "Consulta de ventas y cierres" : "Caja de Juan"} · ${status}</p>
 <p>${state.outbox.length ? "Quedan cambios por enviar. No borres los datos de este navegador." : "Las ventas se consultan en Mi día. Este navegador conserva el acceso y una copia local."}</p>
 <button class="primary" id="retry">Actualizar ahora</button>
 <button class="secondary" id="logout" ${state.outbox.length || syncing || Object.keys(state.cart).length ? "disabled" : ""}>Desvincular dispositivo</button>`,
      "link-box",
    );
    $("#retry").onclick = () => {
      modal.close();
      syncNow();
    };
    $("#logout").onclick = () =>
      ask(
        "¿Desvincular dispositivo?",
        "Se quitará la copia privada de este navegador. Guardá tu clave para volver a entrar.",
        "Desvincular",
        () => {
          blocked = true;
          localStorage.removeItem(cloudKey);
          location.reload();
        },
      );
    return;
  }
  const local = state.sales.length || Object.keys(state.drawers).length;
  show(
    title +
      `<p>Para registrar ventas, pegá la clave de caja de Juan. Para ver el histórico, usá la clave de consulta. El acceso se guarda en este navegador.</p>
 <label>Clave privada<input type="password" id="device" placeholder="Pegá tu clave aquí" autocomplete="off" spellcheck="false"></label>
 ${local ? `<label class="import"><input type="checkbox" id="import">Importar las ${state.sales.length} ventas locales y los fondos y cierres de este navegador. Solo si son reales y el histórico está vacío.</label>` : ""}
 <p>La demo se conserva por separado. Usá la clave de caja en una sola tablet.</p>
 <output id="link-error" role="status"></output><button class="primary" id="link">Conectar</button>`,
    "link-box",
  );
  const submit = $("#link"),
    error = $("#link-error");
  submit.onclick = async () => {
    const device = $("#device").value.trim();
    if (!/^[a-f0-9]{64}$/.test(device)) {
      error.textContent = "Revisá la clave privada.";
      return;
    }
    const migrate = $("#import")?.checked;
    const target = {
      cart: {},
      sales: [],
      drawers: {},
      device,
      rev: 0,
      outbox: [],
    };
    submit.disabled = true;
    error.textContent = "Consultando el histórico…";
    try {
      await exchange(target);
      if (!modal.open || !submit.isConnected) return;
      if (migrate) {
        if (!target.write || target.rev !== 0) {
          error.textContent =
            "Importación cancelada. Usá la clave de caja con un histórico vacío o desmarcá la importación.";
          return;
        }
        const add = (kind, day, value) => {
          const event = { kind, day, value, uid: crypto.randomUUID() };
          target.outbox.push(event);
          applyEvent(target, event);
        };
        for (const s of state.sales) add("sale", s.day, s);
        for (const [day, value] of Object.entries(state.drawers))
          add("drawer", day, value);
      }
      localStorage.setItem(cloudKey, JSON.stringify(target));
      location.reload();
    } catch (e) {
      error.textContent =
        (["Acceso denegado", "Servicio pendiente"].includes(e.message)
          ? e.message
          : "No se pudo conectar o guardar el histórico") +
        ". La demo sigue disponible.";
    } finally {
      submit.disabled = false;
    }
  };
}
const modal = $("#modal");
let category = "Todos",
  payment = 0,
  input = "",
  replace = false,
  pending = false,
  selectedDay = dayKey();
const flavors = products.filter((p) => p.category === "Galletas");
const units = (mix) => Object.values(mix).reduce((a, b) => a + b, 0);
const recipeKey = (id, mix) =>
  id +
  ":" +
  flavors
    .filter((f) => mix[f.id])
    .map((f) => f.id + "=" + mix[f.id])
    .join(",");
function cartLine(key, qty) {
  // Plain product IDs include old boxes, for which the recipe is unknown.
  if (catalog.has(key))
    return { id: key, qty, total: catalog.get(key).price * qty };
  const [id, recipe] = key.split(":");
  const box = catalog.get(id);
  if (!box?.size || !recipe) return null;
  const mix = Object.fromEntries(
    recipe.split(",").map((entry) => {
      const [flavor, count] = entry.split("=");
      return [flavor, Number(count)];
    }),
  );
  if (
    recipeKey(id, mix) !== key ||
    !Object.values(mix).every((n) => Number.isInteger(n) && n > 0) ||
    units(mix) !== box.size
  )
    return null;
  return { id, qty, total: box.price * qty, mix };
}
const basket = () =>
  Object.entries(state.cart)
    .map(([key, qty]) => cartLine(key, qty))
    .filter(Boolean);
const needsRecipe = (row) => catalog.get(row.id)?.size && !row.mix;
function recipeText(row) {
  if (!row.mix) return needsRecipe(row) ? "Sin desglose de sabores" : "";
  return flavors
    .filter((f) => row.mix[f.id])
    .map((f) => row.mix[f.id] + " × " + f.name)
    .join(" · ");
}
function flavorTotals(rows) {
  const counts = flavors.map((f) => ({ ...f, loose: 0, boxed: 0 }));
  let unknown = 0;
  for (const row of rows) {
    if (needsRecipe(row)) unknown += catalog.get(row.id).size * row.qty;
    for (const f of counts) {
      if (row.id === f.id) f.loose += row.qty;
      f.boxed += (row.mix?.[f.id] || 0) * row.qty;
    }
  }
  return { counts, unknown };
}
const picture = (p) => `assets/${p.image ?? p.id}.webp`;
const button = (key, value, label, cls = "") =>
  `<button class="${cls}" data-${key}="${value}">${label}</button>`;
const closeButton = `<button class="square" aria-label="Cerrar" data-close>${icon("x")}</button>`;
function show(content, cls = "") {
  modal.className = cls;
  modal.innerHTML = content;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
}
function ask(title, body, action, accept) {
  show(
    `<div class="between"><h2 id="modal-title">${title}</h2>${closeButton}</div><p>${body}</p><button class="primary" id="accept">${action}</button>`,
  );
  $("#accept").onclick = () => {
    modal.close();
    accept();
  };
}
function drawGrid() {
  $("#filters").innerHTML = ["Todos", "Galletas", "Cajas", "Bebidas"]
    .map(
      (c, i) =>
        `<button data-category="${c}" class="${c === category ? "active" : ""}" aria-pressed="${c === category}">${icon(["layout-grid", "cookie", "package", "coffee"][i])}${c}</button>`,
    )
    .join("");
  $("#grid").innerHTML = products
    .map((p, i) =>
      category === "Todos" || p.category === category
        ? `<button class="product" data-add="${p.id}" style="--tone:${tones[i]}" aria-label="Añadir ${p.name}, ${money(p.price)}">
      <span class="photo"><img alt="" data-kind="${p.category}" src="${picture(p)}"><span class="badge" hidden></span></span>
      <span class="details"><b>${p.name}</b><span>${money(p.price)}</span>${icon("plus")}</span>
    </button>`
        : "",
    )
    .join("");
  const lastBox = $('[data-add="caja-30"]');
  lastBox?.insertAdjacentHTML(
    "afterend",
    `
    <button id="box-picker" aria-haspopup="dialog">
      ${icon("package")}<b>Elegir caja</b><span>6 a 30 galletas</span>
    </button>`,
  );
  $("#grid").scrollTop = 0;
  drawCart();
}
function chooseBox() {
  show(
    `<div class="between"><h2 id="modal-title">Galletas por caja</h2>${closeButton}</div>
    <p>Elegí el tamaño y después los sabores.</p>
    <div class="sizes">${boxes
      .map(
        (box) =>
          `<button data-size="${box.id}" aria-label="Añadir ${box.name}, ${money(box.price)}">
        <b>${box.size}</b><span>${money(box.price)}</span>
      </button>`,
      )
      .join("")}</div>`,
    "box-dialog",
  );
}
function chooseFlavors(box, editingKey) {
  const prior = editingKey && cartLine(editingKey, state.cart[editingKey]);
  const mix = { ...prior?.mix };
  show(
    `<div class="between"><h2 id="modal-title">${box.name} · ${money(box.price)}</h2>${closeButton}</div>
    <div class="mix-progress"><strong id="remaining" aria-live="polite"></strong><progress max="${box.size}" value="0"></progress>
    <button id="restart-mix">Reiniciar</button></div>
    <div class="flavor-list">${flavors
      .map(
        (f) => `
      <div class="flavor" data-flavor="${f.id}">
        <div><img src="${picture(f)}" alt=""><b>${f.name}</b></div>
        <div class="mix-actions">
          <button data-change="-1" aria-label="Restar ${f.name}">${icon("minus")}</button>
          <strong>0</strong>
          <button data-change="1" aria-label="Sumar ${f.name}">${icon("plus")}</button>
        </div>
        <button data-fill aria-label="Completar con ${f.name}">Completar</button>
      </div>`,
      )
      .join("")}</div>
    <button class="primary" id="save-box" disabled>${prior ? "Guardar una caja" : "Añadir caja"}</button>`,
    "mix-dialog",
  );
  const cards = modal.querySelectorAll("[data-flavor]");
  function refresh() {
    const left = box.size - units(mix);
    $("#remaining").textContent =
      left === 0
        ? "Caja completa"
        : left === 1
          ? "Falta 1 galleta"
          : `Faltan ${left} galletas`;
    modal.querySelector("progress").value = box.size - left;
    $("#save-box").disabled = left !== 0;
    $("#restart-mix").disabled = left === box.size;
    for (const card of cards) {
      const qty = mix[card.dataset.flavor] || 0;
      card.classList.toggle("chosen", qty > 0);
      card.querySelector("strong").textContent = qty;
      card.querySelector('[data-change="-1"]').disabled = !qty;
      card.querySelector('[data-change="1"]').disabled = !left;
      const fill = card.querySelector("[data-fill]");
      fill.disabled = !left;
      fill.textContent = left ? "Completar +" + left : "Completar";
    }
  }
  for (const card of cards)
    card.onclick = (event) => {
      const btn = event.target.closest("button");
      if (!btn || btn.disabled) return;
      const id = card.dataset.flavor;
      const delta = btn.hasAttribute("data-fill")
        ? box.size - units(mix)
        : Number(btn.dataset.change);
      mix[id] = (mix[id] || 0) + delta;
      refresh();
    };
  $("#restart-mix").onclick = () => {
    for (const f of flavors) mix[f.id] = 0;
    refresh();
  };
  $("#save-box").onclick = () => {
    if (!modal.open || units(mix) !== box.size) return;
    const key = recipeKey(box.id, mix);
    if (key !== editingKey) {
      if ((state.cart[key] || 0) >= 999) {
        $("#remaining").textContent = "Máximo de 999 cajas iguales";
        return;
      }
      if (prior && --state.cart[editingKey] === 0)
        delete state.cart[editingKey];
      adjust(key, 1);
    }
    modal.close();
    revealLine(key);
  };
  refresh();
}
function revealLine(key) {
  const row = $("#lines").querySelector(`[data-more="${key}"]`);
  row?.closest(".line").scrollIntoView({ block: "nearest" });
}
function chooseCoffee(coffee) {
  const options = coffeeOptions(coffee);
  const option = (key, id, label, extra, selected) =>
    `<button data-${key}="${id}" aria-pressed="${selected}">${label}<small>${extra ? "+" + money(extra) : "Incluido"}</small></button>`;
  show(
    `<div class="between"><div class="coffee-title"><img src="${picture(coffee)}" alt=""><h2 id="modal-title">${coffee.name}</h2></div>${closeButton}</div>
    <h3>Café</h3>
    <div class="choices" role="group" aria-label="Tipo de café">
      ${option("decaf", "no", "Normal", 0, true)}${option("decaf", "yes", "Descafeinado", 20, false)}
    </div>
    <h3>Leche o bebida vegetal</h3>
    <div class="choices" role="group" aria-label="Leche o bebida vegetal">
      ${options.map((m, i) => option("milk", m.id, m.name, m.extra, i === 0)).join("")}
    </div>
    <button id="add-coffee" class="primary"></button>`,
    "coffee-dialog",
  );

  let decaf = false,
    milk = options[0];
  const refresh = () => {
    const line = coffeeLine(coffee, decaf, milk);
    $("#add-coffee").textContent = "Añadir · " + money(line.price);
    $("#add-coffee").dataset.variant = line.id;
  };
  modal.querySelectorAll(".choices button").forEach((btn) => {
    btn.onclick = () => {
      for (const other of btn.parentElement.children)
        other.setAttribute("aria-pressed", String(other === btn));
      if (btn.dataset.milk)
        milk = options.find((m) => m.id === btn.dataset.milk);
      else decaf = btn.dataset.decaf === "yes";
      refresh();
    };
  });
  refresh();
}
function drawCart() {
  const rows = basket(),
    total = sum(rows),
    count = rows.reduce((n, r) => n + r.qty, 0);
  document.querySelectorAll("[data-add]").forEach((btn) => {
    const base = btn.dataset.add;
    const n = rows.reduce(
      (qty, row) =>
        qty + (row.id === base || row.id.startsWith(base + ":") ? row.qty : 0),
      0,
    );
    btn.classList.toggle("is-added", n > 0);
    const badge = btn.querySelector(".badge");
    badge.hidden = !n;
    badge.textContent = n;
  });
  const list = $("#lines"),
    offset = list.scrollTop;
  list.innerHTML =
    rows
      .map((row) => {
        const { id, qty, total, mix } = row;
        const key = mix ? recipeKey(id, mix) : id;
        const p = catalog.get(id);
        return `<div class="line"><img class="thumb" alt="" src="${picture(p)}"><div class="line-main">
      <div class="between"><b>${p.name}</b><strong>${money(total)}</strong></div>
      ${
        p.size
          ? `<div class="mix-detail">${qty > 1 && mix ? "Por caja · " : ""}${recipeText(row)}</div>
       <button class="edit-box" data-edit-box="${key}">${!mix ? "Elegir sabores" : qty > 1 ? "Editar una caja" : "Editar sabores"}</button>`
          : ""
      }
      <div class="stepper">
        <button data-less="${key}" aria-label="Restar ${p.name}">${icon(qty === 1 ? "trash-2" : "minus")}</button>
        <span>${qty}</span><button data-more="${key}" aria-label="Sumar ${p.name}">${icon("plus")}</button>
        <span class="each">${money(p.price)}/ud.</span>
      </div></div></div>`;
      })
      .join("") ||
    `<div class="empty-state">${icon("receipt-text")}<b>Tu ticket está vacío</b><span>Tocá un producto para empezar la venta.</span></div>`;
  list.scrollTop = offset;
  $("#count").textContent = count + (count === 1 ? " artículo" : " artículos");
  $("#subtotal").textContent = money(total);
  $("#total").textContent = money(total);
  $("#pay").disabled = $("#empty").disabled = !count;
}
function adjust(id, by) {
  const qty = (state.cart[id] || 0) + by;
  if (qty <= 0) delete state.cart[id];
  else if (qty <= 999) state.cart[id] = qty;
  persist();
  drawCart();
}
function parseCents(value) {
  const [whole, fraction = ""] = value.split(",");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
function updateCash() {
  const change = parseCents(input) - sum(basket());
  const field = $("#received");
  if (field.value !== input) field.value = input;
  const result = $("#change");
  result.classList.toggle("short", !!input && change < 0);
  result.innerHTML = !input
    ? "Vuelto a entregar<strong>—</strong>"
    : (change < 0 ? "Faltan" : "Vuelto a entregar") +
      "<strong>" +
      money(Math.abs(change)) +
      "</strong>";
  $("#confirm").disabled = change < 0;
}
function paymentDialog() {
  const total = sum(basket());
  if (!total) return;
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "erase"];
  const shortcuts = [5, 10, 20, 50, 100, 200, 500]
    .filter((n) => n * 100 > total)
    .slice(0, 3);
  const title = `<div class="between"><h2 id="modal-title">Cobrar venta</h2>${closeButton}</div>
    <div class="methods">${methods.map((m, i) => button("method", i, icon(["banknote", "credit-card", "smartphone"][i]) + m, i === payment ? "active" : "")).join("")}</div>`;
  const confirm = `<button id="confirm" class="primary">Confirmar venta ${icon("check")}</button>`;
  show(
    title +
      (payment === 0
        ? `<div class="pay-layout">
      <div class="cash"><div class="quick">${button("bill", total, "Exacto")}${shortcuts.map((n) => button("bill", n * 100, n + " €")).join("")}</div>
      <div class="keypad">${keys.map((k) => (k === "erase" ? `<button data-key="erase" aria-label="Borrar cifra">${icon("delete")}</button>` : button("key", k, k))).join("")}</div></div>
      <div class="pay-info">
        <div class="between">Total <strong>${money(total)}</strong></div>
        <label class="cash-entry">¿Con cuánto paga?
          <span><input id="received" type="text" inputmode="none" autocomplete="off" placeholder="0,00" aria-label="¿Con cuánto paga?" /> €</span>
        </label>
        <div class="change" id="change" aria-live="polite"></div>${confirm}
      </div></div>`
        : `<div class="change">Total en ${methods[payment]}<strong>${money(total)}</strong></div><p>Se registrará la forma de pago. No se realizará un cargo real.</p>${confirm}`),
    "payment",
  );
  if (!payment) {
    const field = $("#received");
    field.oninput = () => {
      const value = field.value.replace(".", ",");
      if (validCash(value)) {
        input = value.replace(/^,/, "0,");
        replace = false;
      }
      updateCash();
    };
    field.onfocus = () => {
      field.select();
      replace = true;
    };
    updateCash();
    field.focus({ preventScroll: true });
  }
}
const validCash = (value) => /^\d{0,7}(,\d{0,2})?$/.test(value);
function enter(key) {
  if (key === "erase") {
    input = input.slice(0, -1);
  } else {
    if (replace) input = "";
    const candidate = (input + key)
      .replace(/^,/, "0,")
      .replace(/^0+(?=\d)/, "");
    if (validCash(candidate)) input = candidate;
  }
  replace = false;
  updateCash();
}
function confirmSale() {
  if (checkClosed()) return;
  if (pending) return;
  const rows = basket(),
    total = sum(rows),
    cash = payment === 0,
    paid = cash ? parseCents(input) : total;
  if (!rows.length || paid < total || rows.some(needsRecipe)) return;
  pending = true;
  const time = new Date();
  state.sales.push({
    id: time.getTime(),
    day: dayKey(time),
    time: pad(time.getHours()) + ":" + pad(time.getMinutes()),
    rows,
    total,
    paid,
    method: payment,
  });
  state.cart = {};
  const sale = state.sales.at(-1);
  record("sale", sale.day, sale);
  drawCart();
  show(
    `${icon("circle-check")}<h2 id="modal-title">Venta registrada</h2><p>${methods[payment]} · ${money(total)}${linked ? "" : " · Demo"}</p>
  ${cash ? `<div class="change">Vuelto a entregar<strong>${money(paid - total)}</strong></div>Recibido ${money(paid)}` : ""}
  <button class="primary" data-close>Nueva venta ${icon("arrow-right")}</button>`,
    "ok",
  );
}
const salesOnDay = () => state.sales.filter((s) => s.day === selectedDay);
function variance(delta) {
  if (!delta) return "Caja cuadrada";
  return (delta < 0 ? "Faltan " : "Sobran ") + money(Math.abs(delta));
}
function drawerPanel(cash) {
  const entry = state.drawers[selectedDay];
  if (!entry) {
    return `<div class="drawer"><div><b>Fondo inicial</b><small>Indicá con cuánto efectivo empezó la jornada.</small></div>
      <button class="primary" id="open-day">Abrir caja</button></div>`;
  }
  const { opening, closed, counted } = entry;
  const expected = opening + cash;
  return `<div class="drawer">
    <div><b>${closed ? "Caja cerrada" : "Caja abierta"}</b>
      <small>Fondo ${money(opening)} + ventas en efectivo ${money(cash)}</small></div>
    <div>Efectivo esperado<strong id="expected">${money(expected)}</strong></div>
    ${counted != null ? `<div>Contado ${money(counted)}<b class="${counted === expected ? "" : "discrepancy"}">${variance(counted - expected)}</b></div>` : ""}
    <div class="drawer-actions">${closed ? '<button class="secondary" id="reopen-day">Reabrir caja</button>' : '<button class="secondary" id="open-day">Editar fondo</button><button class="primary" id="close-day">Cerrar caja</button>'}</div>
    </div>`;
}
function drawerDialog(closing, cash, label) {
  const day = selectedDay;
  const entry = state.drawers[day];
  const expected = (entry?.opening ?? 0) + cash;
  const title = closing ? "Cerrar caja" : entry ? "Editar fondo" : "Abrir caja";
  show(
    `<div class="between"><h2 id="modal-title">${title} · ${label}</h2>${closeButton}</div>
  ${
    closing
      ? `<p>Fondo inicial ${money(entry.opening)} + ventas en efectivo ${money(cash)}</p>
    <div class="change">Debería haber en caja<strong>${money(expected)}</strong></div>`
      : "<p>Incluí únicamente el dinero que había antes de la primera venta. Si empezaste sin efectivo, ingresá 0.</p>"
  }
  <label for="drawer-value">${closing ? "Efectivo contado (opcional)" : "¿Con cuánto efectivo empezaste?"}</label>
  <div class="cash-entry"><input id="drawer-value" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${!closing && entry ? (entry.opening / 100).toFixed(2).replace(".", ",") : ""}"> €</div>
  <output id="balance" aria-live="polite"></output>
  <button class="primary" id="save-drawer">${closing ? "Confirmar cierre" : "Guardar fondo"}</button>`,
    "drawer-form",
  );
  const field = $("#drawer-value"),
    save = $("#save-drawer"),
    balance = $("#balance");
  function check() {
    const raw = field.value.trim().replace(".", ",");
    const valid = validCash(raw) && /\d/.test(raw);
    const value = valid ? parseCents(raw) : null;
    save.disabled = !valid && !(closing && !raw);
    balance.textContent =
      raw && !valid
        ? "Usá un importe positivo o cero, con hasta dos decimales."
        : closing && valid
          ? variance(value - expected)
          : "";
    balance.classList.toggle(
      "discrepancy",
      !!raw && (!valid || (closing && value !== expected)),
    );
    return value;
  }
  field.oninput = check;
  check();
  save.onclick = () => {
    const value = check();
    if (save.disabled) return;
    state.drawers[day] = closing
      ? { ...entry, closed: true, counted: value }
      : { opening: value };
    record("drawer", day, state.drawers[day]);
    modal.close();
    drawDay();
  };
}
function checkClosed() {
  if (!state.drawers[dayKey()]?.closed) return false;
  ask(
    "Caja cerrada",
    "Para registrar otra venta, reabrí la caja desde Mi día. El ticket queda guardado.",
    "Ir a Mi día",
    () => navigate("day"),
  );
  return true;
}
function drawDay() {
  const all = salesOnDay(),
    active = all.filter((s) => !s.void);
  const { counts, unknown } = flavorTotals(active.flatMap((s) => s.rows));
  const cookieCount =
    unknown + counts.reduce((n, f) => n + f.loose + f.boxed, 0);
  const breakdown = [...catalog.values()]
    .map((p) => [
      p.name,
      active
        .flatMap((s) => s.rows)
        .reduce((n, r) => n + (r.id === p.id ? r.qty : 0), 0),
    ])
    .filter((r) => r[1])
    .sort((a, b) => b[1] - a[1]);
  const label =
    selectedDay === dayKey()
      ? "Hoy"
      : new Date(selectedDay + "T12:00:00").toLocaleDateString("es-ES", {
          dateStyle: "medium",
        });
  const cash = sum(active.filter((s) => s.method === 0));
  $("#day").innerHTML =
    `<div class="toolbar"><h1>Mi día</h1><div class="datebar">
    <button class="square" aria-label="Día anterior" data-shift="-1">${icon("chevron-left")}</button>
    <button data-shift="0">${icon("calendar-days")}${label}</button>
    <button class="square" aria-label="Día siguiente" data-shift="1" ${selectedDay === dayKey() ? "disabled" : ""}>${icon("chevron-right")}</button>
    <button class="secondary" id="csv" ${all.length ? "" : "disabled"}>${icon("download")} CSV</button></div></div>
    <div class="cloud-tools"><button class="demo" data-sync></button><label>Ver fecha <input id="history-date" type="date" value="${selectedDay}" max="${dayKey()}"></label></div>
    ${drawerPanel(cash)}
    <div class="metrics">${["Total vendido", ...methods]
      .map((name, i) => {
        const part =
          i === 0 ? active : active.filter((s) => s.method === i - 1);
        return `<div class="metric">${name}<strong>${money(sum(part))}</strong>${part.length} ${part.length === 1 ? "venta" : "ventas"}</div>`;
      })
      .join("")}</div>
    <div class="flavor-report">
      <div class="between"><h3>Galletas por sabor</h3><b id="cookie-count">${cookieCount} en total</b></div>
      <div class="flavor-counts">${counts
        .map(
          (f) => `<div data-count="${f.id}">
        <img src="${picture(f)}" alt=""><div><b>${f.name}</b><small>Sueltas ${f.loose} · En cajas ${f.boxed}</small></div>
        <strong>${f.loose + f.boxed}</strong></div>`,
        )
        .join("")}</div>
      ${unknown ? `<p>Sin desglose de sabor: ${unknown} galletas de cajas anteriores.</p>` : ""}
    </div>
    <div class="history"><section><h3>Historial de ventas</h3>${
      all
        .reverse()
        .map(
          (s) =>
            `<details><summary>${s.time} · ${methods[s.method]} <strong>${s.void ? "Anulada" : money(s.total)}</strong></summary>
        <ul>${s.rows.map((r) => `<li>${r.qty} × ${catalog.get(r.id)?.name ?? "Producto anterior"} · ${money(r.total)}${recipeText(r) ? `<br>${r.qty > 1 && r.mix ? "Por caja · " : ""}${recipeText(r)}` : ""}</li>`).join("")}</ul>
        ${s.method === 0 ? `<p>Recibido ${money(s.paid)} · Vuelto ${money(s.paid - s.total)}</p>` : ""}
        ${s.void || state.drawers[selectedDay]?.closed ? "" : button("void", s.id, "Anular venta", "danger")}</details>`,
        )
        .join("") || "<p>No hay ventas para este día.</p>"
    }
    </section><section><h3>Productos vendidos</h3>${breakdown.map(([p, n]) => `<div class="between">${p}<b>× ${n}</b></div>`).join("") || "<p>Acá aparecerán las unidades vendidas.</p>"}</section></div>
    <div class="history"><p>${linked ? "Histórico privado de Brown Magic. Tocá el estado de conexión para actualizarlo." : "La demo se guarda en este navegador. Tocá Conectar para acceder al histórico privado."}</p></div>`;
  showStatus(status);
  $("#history-date").onchange = (e) => {
    const day = e.target.value;
    if (day && day <= dayKey()) {
      selectedDay = day;
      drawDay();
    }
  };
  if (readOnly) {
    document
      .querySelectorAll("#open-day,#close-day,#reopen-day,[data-void]")
      .forEach((b) => b.remove());
    return;
  }
  if ($("#open-day"))
    $("#open-day").onclick = () => drawerDialog(false, cash, label);
  if ($("#close-day"))
    $("#close-day").onclick = () => drawerDialog(true, cash, label);
  if ($("#reopen-day"))
    $("#reopen-day").onclick = () =>
      ask(
        "¿Reabrir caja?",
        "Se conservarán el fondo y las ventas. Tendrás que volver a hacer el cierre y el recuento.",
        "Reabrir caja",
        () => {
          state.drawers[selectedDay] = {
            opening: state.drawers[selectedDay].opening,
          };
          record("reopen", selectedDay, state.drawers[selectedDay]);
          drawDay();
        },
      );
}
function exportDay() {
  const amount = (n) => (n / 100).toFixed(2).replace(".", ",");
  const csv = [
    [
      "Fecha;Hora;Estado;Método;Total;Recibido;Cambio;Productos",
      ...flavors.map((f) => f.name),
      "Sin desglose",
    ].join(";"),
    ...salesOnDay().map((s) => {
      const { counts, unknown } = flavorTotals(s.void ? [] : s.rows);
      return [
        s.day,
        s.time,
        s.void ? "Anulada" : "Registrada",
        methods[s.method],
        amount(s.total),
        amount(s.paid),
        amount(s.paid - s.total),
        s.rows
          .map(
            (r) =>
              r.qty +
              " x " +
              (catalog.get(r.id)?.name ?? "Producto anterior") +
              (r.mix ? " (" + recipeText(r) + " por caja)" : ""),
          )
          .join(" | "),
        ...counts.map((f) => f.loose + f.boxed),
        unknown,
      ].join(";");
    }),
  ].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "brown-magic-" + selectedDay + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function navigate(page) {
  $("#sale").hidden = page !== "sale";
  $("#day").hidden = page !== "day";
  document
    .querySelectorAll("[data-go]")
    .forEach((b) => b.classList.toggle("active", b.dataset.go === page));
  if (page === "day") {
    selectedDay = dayKey();
    drawDay();
  }
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  const d = b.dataset;
  if ("sync" in d) {
    connection();
    return;
  }
  if (d.go) navigate(readOnly ? "day" : d.go);
  if (readOnly && (d.void || b.id === "pay" || b.id === "confirm")) return;
  if (d.category) {
    category = d.category;
    drawGrid();
  }
  if (b.id === "box-picker") chooseBox();
  if (d.add && coffeesById.has(d.add)) {
    chooseCoffee(coffeesById.get(d.add));
    return;
  }
  if (d.editBox) {
    const row = cartLine(d.editBox, state.cart[d.editBox]);
    chooseFlavors(catalog.get(row.id), d.editBox);
    return;
  }
  const box = catalog.get(d.size || d.add);
  if (box?.size) {
    chooseFlavors(box);
    return;
  }
  if (d.variant) modal.close();
  const added = d.variant || d.add;
  if (added || d.more || d.less) {
    adjust(added || d.more || d.less, d.less ? -1 : 1);
    if (added) revealLine(added);
  }
  if (b.id === "empty")
    ask(
      "¿Vaciar la venta?",
      "Se quitarán los productos de este ticket.",
      "Vaciar venta",
      () => {
        state.cart = {};
        persist();
        drawCart();
      },
    );
  if (b.id === "pay") {
    if (checkClosed()) return;
    const unfinished = basket().find(needsRecipe);
    if (unfinished) {
      chooseFlavors(catalog.get(unfinished.id), unfinished.id);
      return;
    }
    pending = false;
    payment = 0;
    input = "";
    replace = false;
    paymentDialog();
  }
  if ("close" in d) modal.close();
  if (d.method) {
    payment = Number(d.method);
    paymentDialog();
  }
  if (d.bill) {
    input = (Number(d.bill) / 100).toFixed(2).replace(".", ",");
    replace = true;
    updateCash();
  }
  if (d.key) enter(d.key);
  if (b.id === "confirm") confirmSale();
  if (d.shift) {
    const date = new Date(selectedDay + "T12:00:00");
    date.setDate(date.getDate() + Number(d.shift));
    selectedDay = d.shift === "0" ? dayKey() : dayKey(date);
    drawDay();
  }
  if (d.void)
    ask(
      "¿Anular esta venta?",
      "Quedará en el historial y se descontará del total del día.",
      "Anular venta",
      () => {
        state.sales.find((s) => s.id === Number(d.void)).void = true;
        record("void", selectedDay, { id: Number(d.void) });
        drawDay();
      },
    );
  if (b.id === "csv") exportDay();
  if (b.id === "full") {
    const task = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen();
    task.catch(() => ($("#full").hidden = true));
  }
});
document.addEventListener("fullscreenchange", () => {
  $("#full").innerHTML = icon(
    document.fullscreenElement ? "minimize" : "maximize",
  );
  $("#full").ariaLabel = document.fullscreenElement
    ? "Salir de pantalla completa"
    : "Pantalla completa";
});
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
$("#full").hidden = !document.fullscreenEnabled;
if (readOnly) $('[data-go="sale"]').hidden = true;
navigate(readOnly ? "day" : "sale");
drawGrid();
showStatus(status);

function startConnection() {
  syncNow();
  window.addEventListener("online", syncNow);
  setInterval(() => {
    if (!document.hidden && !modal.open) syncNow();
  }, 30000);
  window.addEventListener("storage", (e) => {
    if (e.key === cloudKey && !e.newValue) location.reload();
  });
}
if (linked) {
  if (navigator.locks) {
    document.body.inert = true;
    navigator.locks.request(cloudKey, { ifAvailable: true }, (lock) => {
      document.body.inert = false;
      if (!lock) {
        blocked = true;
        document.body.innerHTML =
          '<main class="duplicate"><h2>TPV abierto en otra pestaña</h2><p>Usá la pestaña que ya está abierta o cerrala antes de continuar acá.</p><button class="primary" id="reload">Volver a intentar</button></main>';
        $("#reload").onclick = () => location.reload();
        return;
      }
      startConnection();
      return new Promise((resolve) =>
        window.addEventListener(
          "pagehide",
          () => {
            blocked = true;
            resolve();
          },
          { once: true },
        ),
      );
    });
    window.addEventListener("pageshow", (e) => {
      if (e.persisted) location.reload();
    });
  } else startConnection();
} else {
  window.addEventListener("storage", (e) => {
    if (e.key === cloudKey && e.newValue) location.reload();
  });
}
if (new URLSearchParams(location.search).has("conectar")) {
  history.replaceState(null, "", location.pathname);
  if (!linked) connection();
}
if (
  "serviceWorker" in navigator &&
  window.isSecureContext &&
  location.protocol !== "file:"
)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
