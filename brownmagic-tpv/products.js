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
  {
    id: "espresso",
    name: "Espresso",
    category: "Bebidas",
    price: 220,
  },
  {
    id: "chocolate-caliente",
    name: "Chocolate caliente",
    category: "Bebidas",
    price: 349,
  },
];
