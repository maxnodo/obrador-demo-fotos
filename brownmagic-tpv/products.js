// Precio por caja en céntimos. Los dos últimos incrementos son de 1 €.
export const boxes = Array.from({ length: 25 }, (_, i) => {
  const size = i + 6;
  return {
    size,
    id: `caja-${size}`,
    name: `Caja de ${size}`,
    category: "Cajas",
    price: size <= 28 ? 1000 + i * 150 : size === 29 ? 4400 : 4500,
    image: size <= 9 ? "caja-6" : size <= 21 ? "caja-12" : "caja-30",
  };
});

const coffees = [
  ["espresso", "Espresso", 220, false],
  ["espresso-doble", "Espresso doble", 290, false],
  ["cortado", "Cortado", 240, true],
  ["americano", "Americano", 240, false],
  ["cafe-con-leche", "Café con leche", 270, true],
  ["cappuccino", "Cappuccino", 290, true],
].map(([id, name, price, withMilk]) => ({
  id,
  name,
  price,
  withMilk,
  coffee: true,
  category: "Bebidas",
}));

export const milks = [
  { id: "solo", name: "Sin leche", extra: 0 },
  { id: "entera", name: "Entera", extra: 0 },
  { id: "sin-lactosa", name: "Sin lactosa", extra: 0 },
  { id: "avena", name: "Avena", extra: 40 },
  { id: "almendra", name: "Almendra", extra: 40 },
];

export function coffeeOptions(coffee) {
  return milks.filter((m) => !coffee.withMilk || m.id !== "solo");
}

// IDs estables para que el ticket y las ventas anteriores sobrevivan a la actualización.
export function coffeeLine(coffee, decaf, milk) {
  const standard = milk.id === (coffee.withMilk ? "entera" : "solo") && !decaf;
  const attributes = [
    decaf ? "Descafeinado" : "",
    milk.id === "solo" ? "" : milk.name,
  ].filter(Boolean);
  return {
    id: standard
      ? coffee.id
      : [coffee.id, decaf ? "descafeinado" : "normal", milk.id].join(":"),
    image: coffee.id,
    name: [coffee.name, ...attributes].join(" · "),
    price: coffee.price + milk.extra + (decaf ? 20 : 0),
  };
}

export const coffeeLines = coffees.flatMap((coffee) =>
  coffeeOptions(coffee).flatMap((milk) => [
    coffeeLine(coffee, false, milk),
    coffeeLine(coffee, true, milk),
  ]),
);

export const products = [
  {
    id: "the-original",
    name: "The Original",
    category: "Galletas",
    price: 180,
  },
  {
    id: "white-lady",
    name: "White Lady",
    category: "Galletas",
    price: 180,
  },
  {
    id: "black-magic",
    name: "Black Magic",
    category: "Galletas",
    price: 180,
  },
  {
    id: "la-diabla",
    name: "La Diabla",
    category: "Galletas",
    price: 180,
  },
  {
    id: "la-supreme",
    name: "La Supreme",
    category: "Galletas",
    price: 180,
  },
  {
    id: "la-citrica",
    name: "La Cítrica",
    category: "Galletas",
    price: 180,
  },
  ...boxes.filter((box) => ["caja-6", "caja-12", "caja-30"].includes(box.id)),
  ...coffees,
  {
    id: "chocolate-caliente",
    name: "Chocolate caliente",
    category: "Bebidas",
    price: 300,
  },
];
