// Menu photos are hosted with the app, so no external image server is required.
export function normalizeMealName(name: string) {
  return name.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function mealImage(name: string, _category: string) {
  const slug = normalizeMealName(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${import.meta.env.BASE_URL}images/${slug}.webp`;
}
