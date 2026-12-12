const form = document.getElementById("catalog-search");
const items = document.getElementById("catalog-items");
const status = document.getElementById("catalog-status");
let page = 1;
let controller;
let version = 0;

function safeLink(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
function resourceCard(item) {
  const article = document.createElement("article");
  article.className = "resource-card";
  const category = document.createElement("p");
  category.className = "eyebrow";
  category.textContent = item.category;
  const title = document.createElement("h3");
  title.textContent = item.title;
  const description = document.createElement("p");
  description.className = "resource-description";
  description.textContent = item.description;
  const tags = document.createElement("div");
  tags.className = "tags";
  for (const tag of item.tags) {
    const badge = document.createElement("span");
    badge.textContent = tag;
    tags.append(badge);
  }
  article.append(category, title, description, tags);
  const url = safeLink(item.url);
  if (url) {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.className = "resource-link";
    link.textContent = "Ouvrir la ressource ↗";
    article.append(link);
  }
  const date = document.createElement("time");
  date.dateTime = item.updatedAt;
  date.textContent = new Date(item.updatedAt).toLocaleDateString("fr-FR");
  article.append(date);
  return article;
}
async function load() {
  controller?.abort();
  controller = new AbortController();
  const current = ++version;
  const query = new URLSearchParams(new FormData(form));
  query.set("page", page);
  query.set("limit", 12);
  status.textContent = "Chargement des ressources…";
  document.getElementById("previous").disabled = true;
  document.getElementById("next").disabled = true;
  try {
    const response = await fetch(`/api/catalog?${query}`, {
      signal: controller.signal,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Catalogue indisponible.");
    if (current !== version) return;
    items.replaceChildren(...data.items.map(resourceCard));
    status.textContent = data.total
      ? ""
      : "Aucune ressource ne correspond à cette recherche.";
    document.getElementById("total").textContent =
      `${data.total} ressource${data.total > 1 ? "s" : ""}`;
    document.getElementById("page").textContent =
      `Page ${page} / ${Math.max(1, Math.ceil(data.total / 12))}`;
    const select = form.elements.namedItem("category");
    const selected = select.value;
    select.replaceChildren(
      new Option("Toutes les catégories", ""),
      ...data.categories.map((category) => new Option(category, category)),
    );
    select.value = selected;
    document.getElementById("previous").disabled = page <= 1;
    document.getElementById("next").disabled = page * 12 >= data.total;
  } catch (error) {
    if (error.name === "AbortError" || current !== version) return;
    status.textContent = error.message;
    items.replaceChildren();
    document.getElementById("total").textContent = "Catalogue indisponible";
  }
}
form.onsubmit = (event) => {
  event.preventDefault();
  page = 1;
  void load();
};
document.getElementById("previous").onclick = () => {
  page = Math.max(1, page - 1);
  void load();
};
document.getElementById("next").onclick = () => {
  page++;
  void load();
};
void load();
