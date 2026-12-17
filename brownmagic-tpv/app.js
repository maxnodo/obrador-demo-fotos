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
const storageKey = "brownmagic-demo-v1";
let state = { cart: {}, sales: [] };
try {
  const previous = JSON.parse(localStorage.getItem(storageKey));
  if (previous && Array.isArray(previous.sales) && previous.cart)
    state = previous;
} catch {
  $("#warning").hidden = false;
}
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    $("#warning").hidden = true;
  } catch {
    $("#warning").hidden = false;
  }
}
const modal = $("#modal");
let category = "Todos",
  payment = 0,
  input = "",
  replace = false,
  pending = false,
  selectedDay = dayKey();
const basket = () =>
  Object.entries(state.cart)
    .filter(([id]) => catalog.has(id))
    .map(([id, qty]) => ({ id, qty, total: catalog.get(id).price * qty }));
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
    <p>Tocá una cantidad para añadir una caja al ticket.</p>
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
      .map(({ id, qty, total }) => {
        const p = catalog.get(id);
        return `<div class="line"><img class="thumb" alt="" src="${picture(p)}"><div class="line-main">
      <div class="between"><b>${p.name}</b><strong>${money(total)}</strong></div>
      <div class="stepper">
        <button data-less="${id}" aria-label="Restar ${p.name}">${icon(qty === 1 ? "trash-2" : "minus")}</button>
        <span>${qty}</span><button data-more="${id}" aria-label="Sumar ${p.name}">${icon("plus")}</button>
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
function received() {
  const [whole, fraction = ""] = input.split(",");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
function updateCash() {
  const change = received() - sum(basket());
  $("#received").textContent = (input || "0") + " €";
  $("#change").classList.toggle("short", change < 0);
  $("#change").innerHTML =
    (change < 0 ? "Faltan" : "Devolver") +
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
        <div class="between">Recibido <strong id="received"></strong></div>
        <div class="change" id="change" aria-live="polite"></div>${confirm}
      </div></div>`
        : `<div class="change">Total en ${methods[payment]}<strong>${money(total)}</strong></div><p>Solo se registrará la forma de pago en esta demo. No se realizará un cargo real.</p>${confirm}`),
    "payment",
  );
  if (!payment) updateCash();
}
function enter(key) {
  if (key === "erase") {
    input = input.slice(0, -1);
  } else {
    if (replace) input = "";
    const candidate = (input + key)
      .replace(/^,/, "0,")
      .replace(/^0+(?=\d)/, "");
    if (/^\d{0,7}(,\d{0,2})?$/.test(candidate)) input = candidate;
  }
  replace = false;
  updateCash();
}
function confirmSale() {
  if (pending) return;
  const rows = basket(),
    total = sum(rows),
    cash = payment === 0,
    paid = cash ? received() : total;
  if (!rows.length || paid < total) return;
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
  persist();
  drawCart();
  show(
    `${icon("circle-check")}<h2 id="modal-title">Venta registrada</h2><p>${methods[payment]} · ${money(total)} · Demo</p>
  ${cash ? `<div class="change">Devolver<strong>${money(paid - total)}</strong></div>Recibido ${money(paid)}` : ""}
  <button class="primary" data-close>Nueva venta ${icon("arrow-right")}</button>`,
    "ok",
  );
}
const salesOnDay = () => state.sales.filter((s) => s.day === selectedDay);
function drawDay() {
  const all = salesOnDay(),
    active = all.filter((s) => !s.void);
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
  $("#day").innerHTML =
    `<div class="toolbar"><h1>Mi día</h1><div class="datebar">
    <button class="square" aria-label="Día anterior" data-shift="-1">${icon("chevron-left")}</button>
    <button data-shift="0">${icon("calendar-days")}${label}</button>
    <button class="square" aria-label="Día siguiente" data-shift="1" ${selectedDay === dayKey() ? "disabled" : ""}>${icon("chevron-right")}</button>
    <button class="secondary" id="csv" ${all.length ? "" : "disabled"}>${icon("download")} CSV</button></div></div>
    <div class="metrics">${["Total vendido", ...methods]
      .map((name, i) => {
        const part =
          i === 0 ? active : active.filter((s) => s.method === i - 1);
        return `<div class="metric">${name}<strong>${money(sum(part))}</strong>${part.length} ${part.length === 1 ? "venta" : "ventas"}</div>`;
      })
      .join("")}</div>
    <div class="history"><section><h3>Historial de ventas</h3>${
      all
        .reverse()
        .map(
          (s) =>
            `<details><summary>${s.time} · ${methods[s.method]} <strong>${s.void ? "Anulada" : money(s.total)}</strong></summary>
        <ul>${s.rows.map((r) => `<li>${r.qty} × ${catalog.get(r.id).name} · ${money(r.total)}</li>`).join("")}</ul>
        ${s.method === 0 ? `<p>Recibido ${money(s.paid)} · Cambio ${money(s.paid - s.total)}</p>` : ""}
        ${s.void ? "" : button("void", s.id, "Anular venta", "danger")}</details>`,
        )
        .join("") || "<p>No hay ventas para este día.</p>"
    }
    </section><section><h3>Productos vendidos</h3>${breakdown.map(([p, n]) => `<div class="between">${p}<b>× ${n}</b></div>`).join("") || "<p>Acá aparecerán las unidades vendidas.</p>"}</section></div>
    <div class="history"><p>Las ventas de prueba se guardan en este navegador. Exportá el CSV antes de borrar los datos del dispositivo.</p></div>`;
}
function exportDay() {
  const amount = (n) => (n / 100).toFixed(2).replace(".", ",");
  const csv = [
    "Fecha;Hora;Estado;Método;Total;Recibido;Cambio;Productos",
    ...salesOnDay().map((s) =>
      [
        s.day,
        s.time,
        s.void ? "Anulada" : "Registrada",
        methods[s.method],
        amount(s.total),
        amount(s.paid),
        amount(s.paid - s.total),
        s.rows.map((r) => r.qty + " x " + catalog.get(r.id).name).join(" | "),
      ].join(";"),
    ),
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
  if (d.go) navigate(d.go);
  if (d.category) {
    category = d.category;
    drawGrid();
  }
  if (b.id === "box-picker") chooseBox();
  if (d.add && coffeesById.has(d.add)) {
    chooseCoffee(coffeesById.get(d.add));
    return;
  }
  if (d.size || d.variant) modal.close();
  const added = d.size || d.variant || d.add;
  if (added || d.more || d.less) {
    adjust(added || d.more || d.less, d.less ? -1 : 1);
    if (added) {
      const row = $("#lines").querySelector(`[data-more="${added}"]`);
      row?.closest(".line").scrollIntoView({ block: "nearest" });
    }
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
        persist();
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
navigate("sale");
drawGrid();
if (
  "serviceWorker" in navigator &&
  window.isSecureContext &&
  location.protocol !== "file:"
)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
