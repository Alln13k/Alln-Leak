const $ = (id) => document.getElementById(id);
const ui = window.AllnUI ?? {
  notify() {},
  confirm: async () => false,
  transition: (fn) => fn(),
  loading() {},
  count: (element, total, suffix) => {
    element.textContent = `${total} ${suffix}`;
  },
  preview() {},
  connection() {},
};
const field = (form, name) => $(form).elements.namedItem(name);
const emptyState = () => ({
  leaks: [],
  rules: [],
  commands: [],
  config: { values: {}, schema: {} },
  audit: [],
});
let state = emptyState(),
  key = "",
  generation = 0,
  busy = false,
  expiry;

async function request(body, resource = "state") {
  const current = generation;
  const response = await fetch(`/api/control?resource=${resource}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(25000),
  });
  const data = await response.json();
  if (current !== generation) throw new Error("Session terminée.");
  if (!response.ok) throw new Error(data.error ?? "Action impossible.");
  return data;
}
async function run(action) {
  if (busy) return;
  busy = true;
  document.body.setAttribute("aria-busy", "true");
  $("status").textContent = "Synchronisation en cours…";
  ui.loading(true);
  document
    .querySelectorAll("button")
    .forEach((button) => (button.disabled = true));
  try {
    const result = await action();
    $("status").textContent =
      result === false
        ? "Action annulée."
        : key
          ? "Synchronisé avec le bot."
          : "Session terminée.";
    if (result !== false) ui.notify($("status").textContent);
  } catch (error) {
    $("status").textContent =
      error.name === "TimeoutError"
        ? "Le bot met trop de temps à répondre. Réessayez."
        : error.message;
    ui.notify($("status").textContent, "error");
  } finally {
    busy = false;
    ui.loading(false);
    document.body.removeAttribute("aria-busy");
    document
      .querySelectorAll("button")
      .forEach((button) => (button.disabled = false));
  }
}
function showView() {
  const wanted = location.hash.slice(1) || "publications";
  const id = [
    "publications",
    "commands",
    "roles",
    "settings",
    "activity",
  ].includes(wanted)
    ? wanted
    : "publications";
  ui.transition(() => {
    for (const view of document.querySelectorAll(".view"))
      view.hidden = view.id !== id;
    for (const link of document.querySelectorAll(".sidebar nav a")) {
      if (link.hash === `#${id}`) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
  });
}
function showSession(connected) {
  $("login-section").hidden = connected;
  $("admin-content").hidden = !connected;
  $("logout").hidden = !connected;
  $("refresh").hidden = !connected;
  showView();
}
function logout() {
  generation++;
  key = "";
  state = emptyState();
  $("community").replaceChildren();
  $("access").replaceChildren();
  field("publication", "channels")?.replaceChildren();
  clearTimeout(expiry);
  for (const id of ["publication", "command", "rule", "config-form"])
    $(id).reset();
  for (const id of [
    "leaks",
    "command-list",
    "rule-list",
    "config-fields",
    "audit",
  ])
    $(id).replaceChildren();
  $("bot-state").textContent = "Connexion requise";
  ui.connection(false);
  $("status").textContent = "Déconnecté.";
  showSession(false);
  preview();
}
async function refresh() {
  state = await request();
  render();
}
function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}
function button(text, action, kind = "secondary") {
  const element = node("button", text, kind);
  element.type = "button";
  element.onclick = () => void run(action);
  return element;
}
function tags(values) {
  const group = node("div", undefined, "tags");
  for (const value of values) group.append(node("span", value));
  return group;
}
function resetPublication() {
  $("publication").reset();
  field("publication", "id").value = "";
  $("publication-heading").textContent = "Nouvelle publication";
  $("publication").querySelector("button").textContent = "Publier sur Discord";
  preview();
}
function renderLeaks() {
  const categories = [
    ...new Set(state.leaks.map((leak) => leak.category)),
  ].sort();
  const selected = $("category-filter").value;
  $("category-filter").replaceChildren(
    new Option("Toutes", ""),
    ...categories.map((category) => new Option(category, category)),
  );
  $("category-filter").value = selected;
  $("categories").replaceChildren(
    ...categories.map((category) => new Option(category, category)),
  );
  const q = $("search").value.toLowerCase(),
    category = $("category-filter").value,
    archive = $("archive-filter").value;
  const leaks = state.leaks
    .filter(
      (leak) =>
        JSON.stringify([leak.title, leak.description, leak.tags])
          .toLowerCase()
          .includes(q) &&
        (!category || leak.category === category) &&
        (archive === "all" || leak.archived === (archive === "archived")),
    )
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  ui.count(
    $("leak-count"),
    state.leaks.length,
    `publication${state.leaks.length > 1 ? "s" : ""}`,
  );
  $("leaks").replaceChildren();
  for (const leak of leaks) {
    const article = node("article", undefined, "resource-card");
    article.append(
      node(
        "p",
        `${leak.category} · ${leak.archived ? "Archivé" : { public: "Public", staff: "Équipe", premium: "Premium" }[leak.visibility] || "Membres"}`,
        "eyebrow",
      ),
      node("h3", leak.title),
      node("p", leak.description, "resource-description"),
      tags(leak.tags),
    );
    const stats = state.social?.stats?.[leak.id];
    if (stats)
      article.append(
        node("p", stats.views + " vues · " + stats.clicks + " ouvertures"),
      );
    if (leak.draft || leak.scheduled)
      article.append(
        node(
          "p",
          leak.draft
            ? "Brouillon"
            : "Prévu le " + new Date(leak.scheduled).toLocaleString("fr-FR"),
        ),
      );
    const actions = node("div", undefined, "form-actions");
    actions.append(
      button("Modifier", async () => {
        for (const name of [
          "id",
          "title",
          "description",
          "category",
          "url",
          "visibility",
        ])
          field("publication", name).value =
            leak[name] ?? (name === "visibility" ? "members" : "");
        field("publication", "tags").value = leak.tags.join(", ");
        const f = $("publication").elements;
        if (f.channels) {
          f.image.value = leak.image || "";
          f.thumbnail.value = leak.thumbnail || "";
          f.links.value = (leak.links || []).join("\n");
          f.draft.checked = !!leak.draft;
          f.confirmDuplicate.checked = false;
          const date = new Date(leak.scheduled);
          f.scheduled.value = leak.scheduled
            ? new Date(+date - date.getTimezoneOffset() * 60000)
                .toISOString()
                .slice(0, 16)
            : "";
          for (const o of f.channels.options)
            o.selected = (leak.channels || [leak.channelId]).includes(o.value);
        }
        $("publication-heading").textContent = "Modifier la publication";
        $("publication").querySelector("button").textContent =
          "Enregistrer sur Discord";
        preview();
        $("publication").scrollIntoView({ behavior: "smooth" });
      }),
    );
    for (const [action, label] of [
      [
        leak.archived ? "restore" : "archive",
        leak.archived ? "Restaurer" : "Archiver",
      ],
      ["delete", "Supprimer"],
    ])
      actions.append(
        button(
          label,
          async () => {
            if (!(await ui.confirm(`${label} « ${leak.title} » sur Discord ?`)))
              return false;
            await request({ resource: "leaks", action, id: leak.id });
            if (field("publication", "id").value === leak.id)
              resetPublication();
            await refresh();
          },
          action === "delete" ? "danger" : "secondary",
        ),
      );
    article.append(actions);
    if (state.community)
      actions.append(
        button(
          leak.messageId
            ? leak.pinned
              ? "Désépingler"
              : "Épingler"
            : "Publier maintenant",
          async () => {
            if (!(await ui.confirm("Confirmer cette action sur Discord ?")))
              return false;
            await request({
              resource: "leaks",
              action: leak.messageId ? "pin" : "publish",
              id: leak.id,
            });
            await refresh();
          },
        ),
      );
    $("leaks").append(article);
  }
  if (!leaks.length)
    $("leaks").append(
      node("p", "Aucune publication pour ces filtres.", "empty"),
    );
}
function fillForm(form, item) {
  for (const [name, value] of Object.entries(item)) {
    const input = field(form, name);
    if (!input) continue;
    if (input.type === "checkbox") input.checked = value;
    else input.value = value;
  }
  $(form).scrollIntoView({ behavior: "smooth" });
}
function renderCommands() {
  $("command-list").replaceChildren();
  for (const command of state.commands) {
    const card = node("article", undefined, "item-card");
    card.append(
      node(
        "p",
        `${command.access} · ${command.enabled ? "Activée" : "Désactivée"}`,
        "eyebrow",
      ),
      node("h3", `/action nom:${command.name}`),
      node("p", command.response),
    );
    card.append(
      button("Modifier", async () =>
        fillForm("command", { ...command, previousName: command.name }),
      ),
      button(
        "Supprimer",
        async () => {
          if (!(await ui.confirm(`Supprimer la commande ${command.name} ?`)))
            return false;
          await request({
            resource: "commands",
            commands: state.commands.filter(
              (item) => item.name !== command.name,
            ),
          });
          await refresh();
        },
        "danger",
      ),
    );
    $("command-list").append(card);
  }
  if (!state.commands.length)
    $("command-list").append(
      node(
        "p",
        "Votre première commande commence dans le formulaire.",
        "empty",
      ),
    );
}
function renderRules() {
  const directory = state.directory?.roles || [];
  if (directory.length) {
    const old = field("rule", "roleId");
    const select = node("select");
    select.name = "roleId";
    select.required = true;
    select.add(new Option("Sélectionner un rôle", ""));
    for (const r of directory) select.add(new Option(r.name, r.id));
    select.value = old.value;
    const label = old.closest("label");
    label.replaceChildren(document.createTextNode("Rôle à attribuer"), select);
    ruleHelp();
  }
  $("rule-list").replaceChildren();
  for (const rule of state.rules) {
    const card = node("article", undefined, "item-card");
    card.append(
      node("p", rule.enabled ? "Activée" : "Désactivée", "eyebrow"),
      node(
        "h3",
        `${rule.type} → ${directory.find((r) => r.id === rule.roleId)?.name || "Rôle indisponible"}`,
      ),
      node("p", rule.value || "Boost actif"),
    );
    card.append(
      button("Modifier", async () => {
        fillForm("rule", { ...rule, previousRoleId: rule.roleId });
        ruleHelp();
      }),
      button(rule.enabled ? "Désactiver" : "Activer", async () => {
        await request({
          resource: "rules",
          rules: state.rules.map((item) =>
            item.roleId === rule.roleId
              ? { ...item, enabled: !item.enabled }
              : item,
          ),
        });
        await refresh();
      }),
      button(
        "Supprimer",
        async () => {
          if (
            !(await ui.confirm(
              "Supprimer la règle ? Les rôles déjà attribués sont conservés.",
            ))
          )
            return false;
          await request({
            resource: "rules",
            rules: state.rules.filter((item) => item.roleId !== rule.roleId),
          });
          await refresh();
        },
        "danger",
      ),
    );
    $("rule-list").append(card);
  }
  if (!state.rules.length)
    $("rule-list").append(
      node("p", "Aucune règle automatique configurée.", "empty"),
    );
  const sync = state.roleSync;
  $("role-status").textContent = sync
    ? `Synchronisation ${sync.running ? "active" : "arrêtée"} · Dernier passage : ${sync.lastSync ? new Date(sync.lastSync).toLocaleString("fr-FR") : "en attente"}${sync.lastError ? ` · ${sync.lastError}` : ""}`
    : "Synchronisation au démarrage, aux événements et toutes les cinq minutes.";
}
function renderSettings() {
  $("config-fields").replaceChildren();
  for (const [name, meta] of Object.entries(state.config.schema)) {
    const label = node("label", meta.label);
    const input = node(
      ["json", "roleList", "channelList"].includes(meta.type)
        ? "textarea"
        : "input",
    );
    input.name = name;
    if (["json", "roleList", "channelList"].includes(meta.type))
      input.value = JSON.stringify(state.config.values[name], null, 2);
    else if (meta.type === "bool") {
      input.type = "checkbox";
      input.checked = state.config.values[name];
      label.className = "check";
    } else {
      input.type = meta.type === "int" ? "number" : "text";
      input.value = state.config.values[name] ?? "";
    }
    if (meta.min !== undefined) input.min = meta.min;
    if (meta.max !== undefined) input.max = meta.max;
    if (meta.maxLength !== undefined) input.maxLength = meta.maxLength;
    if (["role", "channel"].includes(meta.type))
      input.placeholder = "ID Discord, vide pour désactiver";
    label.append(input);
    $("config-fields").append(label);
  }
}
function renderAudit() {
  $("audit").replaceChildren();
  for (const event of [...state.audit].reverse()) {
    const row = node("article", undefined, "audit-row");
    row.append(
      node("time", new Date(event.at).toLocaleString("fr-FR")),
      node("strong", event.action),
      node("span", event.actor),
      node(
        "span",
        event.result,
        event.result === "success" ? "success" : "failure",
      ),
    );
    $("audit").append(row);
  }
  if (!state.audit.length)
    $("audit").append(node("p", "Le journal est encore vide.", "empty"));
}
function renderCommunity() {
  const root = $("community"),
    c = state.community,
    d = state.directory;
  root.replaceChildren();
  if (!c) return;
  const f = $("publication").elements;
  const select = (items, multiple = false) => {
    const s = node("select");
    s.multiple = multiple;
    if (!multiple) s.add(new Option("Aucun", ""));
    for (const item of items) {
      const o = new Option(item.name, item.id);
      if (item.hexColor) o.style.color = item.hexColor;
      s.add(o);
    }
    return s;
  };
  if (!f.channels) {
    const advanced = node("details");
    advanced.append(node("summary", "Diffusion avancée"));
    for (const [key, label, type] of [
      ["channels", "Salons de diffusion · par défaut si vide", "multiple"],
      ["image", "Image HTTPS", "url"],
      ["thumbnail", "Miniature HTTPS", "url"],
      ["links", "Liens supplémentaires, un par ligne", "textarea"],
      ["scheduled", "Programmer en heure locale", "datetime-local"],
      ["draft", "Conserver en brouillon", "checkbox"],
      ["confirmDuplicate", "Autoriser un doublon", "checkbox"],
    ]) {
      const l = node("label", label),
        el =
          type === "multiple"
            ? select([], true)
            : node(type === "textarea" ? "textarea" : "input");
      if (el.tagName === "INPUT") el.type = type;
      el.name = key;
      l.append(el);
      advanced.append(l);
    }
    $("publication").querySelector(".form-actions").before(advanced);
    f.visibility.add(new Option("Équipe", "staff"));
    f.visibility.add(new Option("Premium", "premium"));
  }
  const selected = [...f.channels.selectedOptions].map((o) => o.value);
  f.channels.replaceChildren(...select(d.channels, true).options);
  for (const o of f.channels.options) o.selected = selected.includes(o.value);
  const section = (label) => {
    const el = node("details");
    el.append(node("summary", label));
    root.append(el);
    return el;
  };
  const group = section("Catalogue et diffusion"),
    welcome = section("Bienvenue, départs et boosts"),
    requests = section("Demandes et sauvegardes");
  if (!d.membersIntent)
    welcome.append(
      node("p", "Intent Membres indisponible. Vérifie le portail Discord."),
    );
  const inputs = {};
  function add(parent, key, label, type) {
    const l = node("label", label),
      el =
        type === "roles" || type === "channels"
          ? select(d[type])
          : node(type === "textarea" ? "textarea" : "input");
    if (el.tagName === "INPUT") el.type = type;
    if (type === "checkbox") el.checked = !!c[key];
    else el.value = c[key] ?? (type === "number" ? 0 : "");
    inputs[key] = el;
    l.append(el);
    parent.append(l);
  }
  const fields = (p, type, labels) =>
    Object.entries(labels).forEach(([k, v]) => add(p, k, v, type));
  fields(group, "checkbox", { catalogue: "Activer le catalogue" });
  fields(group, "roles", {
    premium: "Rôle premium",
    staff: "Rôle équipe",
    allowedRole: "Rôle autorisé pour les nouvelles commandes",
  });
  fields(group, "channels", {
    alerts: "Signalements",
    digest: "Sélection hebdomadaire",
    allowedChannel: "Salon autorisé pour les nouvelles commandes",
  });
  fields(group, "number", {
    cooldown: "Délai entre deux utilisations en secondes",
  });
  fields(welcome, "checkbox", {
    accueil: "Activer les modèles avancés à la place du texte classique",
    dm: "Bienvenue en message privé",
    embed: "Utiliser un embed",
    random: "Choix aléatoire des modèles",
    invites: "Suivre les invitations",
  });
  fields(welcome, "channels", {
    welcome: "Arrivées",
    departure: "Départs",
    boost: "Boosts",
  });
  fields(welcome, "textarea", {
    templates: "Bienvenue · un modèle par ligne",
    goodbye: "Texte de départ",
    thanks: "Remerciement pour un boost",
    fields: "Champs · nom | valeur par ligne",
  });
  fields(welcome, "text", {
    title: "Titre",
    author: "Auteur",
    color: "Couleur #ffffff",
    footer: "Pied de page",
    image: "Image HTTPS",
    thumbnail: "Miniature HTTPS",
    button: "Libellé du bouton",
    buttonUrl: "Lien HTTPS du bouton",
  });
  fields(welcome, "number", {
    delay: "Suppression après X secondes · 0 pour conserver",
  });
  fields(group, "checkbox", {
    checkLinks: "Vérifier automatiquement les liens HTTPS",
  });
  fields(welcome, "checkbox", { card: "Joindre une carte de bienvenue" });
  fields(welcome, "roles", {
    reward: "Récompense · rôle sans permission globale",
  });
  fields(welcome, "number", {
    threshold: "Invitations requises · 0 pour désactiver",
  });
  const access = section("Accès par commande"),
    policies = {};
  for (const name of [
    "publier",
    "leak",
    "recherche",
    "favoris",
    "avis",
    "demander",
    "suivre",
    "collection",
    "invitations",
  ]) {
    const line = node("details");
    line.append(node("summary", "/" + name));
    access.append(line);
    const active = node("input");
    active.type = "checkbox";
    active.checked = !!c.policies?.[name];
    const l = node("label", "Personnaliser cette commande");
    l.append(active);
    line.append(l);
    const role = select(d.roles),
      channel = select(d.channels),
      delay = node("input");
    delay.type = "number";
    delay.min = "0";
    delay.max = "86400";
    const config = c.policies?.[name] || c;
    role.value = config.allowedRole || "";
    channel.value = config.allowedChannel || "";
    delay.value = config.cooldown ?? 2;
    for (const [text, input] of [
      ["Rôle autorisé", role],
      ["Salon autorisé", channel],
      ["Délai en secondes", delay],
    ]) {
      const label = node("label", text);
      label.append(input);
      line.append(label);
    }
    policies[name] = () =>
      active.checked
        ? {
            allowedRole: role.value,
            allowedChannel: channel.value,
            cooldown: Number(delay.value),
          }
        : undefined;
  }
  access.append(
    button("Enregistrer les accès", () =>
      post({
        patch: {
          policies: Object.fromEntries(
            Object.entries(policies).map(([name, value]) => [name, value()]),
          ),
        },
      }),
    ),
  );
  fields(welcome, "color", { background: "Fond de la carte" });
  inputs.background.value = c.background || "#181818";
  const preview = node("pre");
  welcome.append(preview);
  const render = () => {
    preview.textContent = [
      "Aperçu Discord",
      ...["author", "title", "templates", "fields", "footer", "button"].map(
        (k) => inputs[k].value,
      ),
    ]
      .filter(Boolean)
      .join("\n")
      .replaceAll("{mention}", "@Alex")
      .replaceAll("{guild}", "ALLN LEAK")
      .replaceAll("{count}", "128")
      .replaceAll("{user}", "Alex");
    preview.style.borderColor = /^#[a-f0-9]{6}$/i.test(inputs.color.value)
      ? inputs.color.value
      : "white";
  };
  welcome.oninput = render;
  render();
  const post = async (data) => {
    await request({ resource: "community", ...data });
    await refresh();
  };
  for (const p of [group, welcome])
    p.append(
      button("Enregistrer", () =>
        post({
          patch: Object.fromEntries(
            Object.entries(inputs)
              .filter(([, e]) => p.contains(e))
              .map(([k, e]) => [
                k,
                e.type === "checkbox"
                  ? e.checked
                  : e.type === "number"
                    ? Number(e.value)
                    : e.value,
              ]),
          ),
        }),
      ),
    );
  welcome.append(
    button("Tester le modèle enregistré", () => post({ action: "test" })),
  );
  for (const [id, r] of Object.entries(state.social.requests)) {
    requests.append(
      node("p", r.title + " · " + r.votes.length + " votes · " + r.status),
    );
    for (const status of ["En cours", "Ajoutée", "Refusée"])
      requests.append(
        button(status, () => post({ action: "status", id, status })),
      );
  }
  for (const ext of ["json", "csv"])
    requests.append(
      button("Exporter " + ext.toUpperCase(), async () => {
        const keys = [...new Set(state.leaks.flatMap(Object.keys))];
        const csv = (v) =>
          '"' +
          String(typeof v === "object" ? JSON.stringify(v) : (v ?? ""))
            .replace(/^[=+@-]/, "'$&")
            .replaceAll('"', '""') +
          '"';
        const content =
          ext === "json"
            ? JSON.stringify(state.leaks, null, 2)
            : [
                keys.join(","),
                ...state.leaks.map((x) => keys.map((k) => csv(x[k])).join(",")),
              ].join("\r\n");
        const a = node("a");
        a.href = URL.createObjectURL(new Blob([content]));
        a.download = "catalogue." + ext;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }),
    );
  const upload = node("input");
  upload.type = "file";
  upload.accept = ".json";
  requests.append(
    upload,
    button("Importer en brouillons", async () => {
      const rows = JSON.parse(await upload.files[0].text());
      if (
        !Array.isArray(rows) ||
        !(await ui.confirm("Créer " + rows.length + " brouillons ?"))
      )
        return false;
      for (const {
        title,
        description,
        tags,
        category,
        visibility,
        url,
        image,
        thumbnail,
        links,
      } of rows)
        await request({
          resource: "leaks",
          action: "create",
          title,
          description,
          tags,
          category,
          visibility,
          url,
          image,
          thumbnail,
          links,
          draft: true,
          confirmDuplicate: true,
        });
      await refresh();
    }),
  );
}
let accessTab = "health";
function renderAccess() {
  const root = $("access"),
    a = state.access;
  root.replaceChildren();
  if (!a) {
    root.append(
      node("p", "Mets à jour le bot pour accéder aux modules.", "help"),
    );
    return;
  }
  const nav = node("div", undefined, "form-actions"),
    area = node("div"),
    status = node("p", "", "help");
  root.append(nav, status, area);
  const names = { health: "État des modules", ...a.names },
    k = accessTab;
  let dirty = false;
  for (const [id, title] of Object.entries(names)) {
    const link = node("button", title, id === k ? "" : "secondary");
    link.type = "button";
    link.setAttribute("aria-pressed", String(id === k));
    link.onclick = async () => {
      if (!dirty || (await ui.confirm("Abandonner les modifications ?"))) {
        accessTab = id;
        renderAccess();
      }
    };
    nav.append(link);
  }
  const members = a.members,
    roles = state.directory.roles,
    channels = state.directory.channels;
  const label = (list, id) =>
    list.find((x) => x.id === id)?.name || "Introuvable";
  function picker(parent, title, list, multiple = false, initial = "") {
    const group = node("div"),
      search = node("input"),
      select = node("select");
    search.type = "search";
    search.placeholder = "Rechercher · " + title;
    search.setAttribute("aria-label", search.placeholder);
    select.multiple = multiple;
    select.setAttribute("aria-label", title);
    if (!multiple) select.add(new Option("Aucun", ""));
    for (const x of list) {
      const o = new Option(x.name, x.id);
      o.selected = multiple ? initial.includes(x.id) : initial === x.id;
      select.add(o);
    }
    search.oninput = () => {
      for (const o of select.options)
        o.hidden =
          !!o.value &&
          !o.text.toLowerCase().includes(search.value.toLowerCase());
    };
    group.append(node("p", title, "help"), search, select);
    parent.append(group);
    return () =>
      multiple ? [...select.selectedOptions].map((o) => o.value) : select.value;
  }
  function action(parent, title, module, op, extra = () => ({})) {
    parent.append(
      button(title, async () => {
        if (dirty && op !== "save")
          throw Error("Enregistre les modifications avant cette action.");
        if (
          ["restore", "delete", "remove", "grant", "publish", "test"].includes(
            op,
          ) &&
          !(await ui.confirm(title + " ?"))
        )
          return false;
        const result = await request({
          resource: "access",
          module,
          action: op,
          ...extra(),
        });
        if (result.message) {
          status.textContent = result.message;
          return;
        }
        dirty = false;
        await refresh();
      }),
    );
  }
  for (const issue of a.issues) area.append(node("p", issue, "help"));
  if (k === "health") {
    area.append(
      node(
        "p",
        a.metrics.events +
          " traitements · " +
          a.metrics.queued +
          " en attente · " +
          a.metrics.errors +
          " erreurs",
      ),
    );
    for (const [id, title] of Object.entries(a.names)) {
      const card = node("article", undefined, "item-card"),
        change = a.changes[id];
      card.append(
        node("h2", title),
        node(
          "p",
          (a.config[id].enabled ? "Actif" : "Inactif") +
            (change
              ? " · " +
                new Date(change.at).toLocaleString("fr-FR") +
                " · " +
                change.actor
              : ""),
        ),
      );
      if (change)
        action(
          card,
          a.config[id].enabled ? "Désactiver" : "Activer",
          id,
          "save",
          () => ({
            value: { ...a.config[id], enabled: !a.config[id].enabled },
          }),
        );
      action(card, "Tester la configuration", id, "diagnostic");
      if (change?.previous) action(card, "Version précédente", id, "restore");
      area.append(card);
    }
    return;
  }
  const editor = node("div", undefined, "editor"),
    bar = node("div", undefined, "form-actions"),
    notice = node("strong", "");
  area.append(node("h2", names[k]), editor, bar);
  const changed = () => {
    dirty = true;
    notice.textContent = "Modifications non enregistrées";
  };
  function build(parent, schema, values = {}) {
    const getters = {};
    if (values.key) getters.key = () => values.key;
    for (const [key, def] of Object.entries(schema)) {
      if (Array.isArray(def)) {
        const section = node("details"),
          list = node("div"),
          entries = new Map();
        section.append(node("summary", def[0]), list);
        parent.append(section);
        function append(value = {}) {
          const item = node("article", undefined, "item-card");
          list.append(item);
          entries.set(item, build(item, def[1], value));
          if (key === "panels" && value.key)
            for (const [op, title] of [
              ["test", "Tester"],
              ["publish", "Envoyer / mettre à jour"],
              ["delete", "Supprimer sur Discord"],
            ])
              action(item, title, k, op, () => ({ key: value.key }));
          if (!def[2])
            item.append(
              button("Retirer de la configuration", async () => {
                item.remove();
                entries.delete(item);
                changed();
                return false;
              }),
            );
        }
        for (const v of values[key] || (def[2] ? [{}] : [])) append(v);
        if (!def[2])
          section.append(
            button("Ajouter · " + def[0], async () => {
              append();
              changed();
              return false;
            }),
          );
        getters[key] = () => Array.from(entries.values(), (read) => read());
        continue;
      }
      const [title, type = "text", fallback = ""] = def.split("|"),
        initial = values[key] ?? fallback;
      if (
        [
          "channel",
          "member",
          "members",
          "role",
          "roles",
          "target",
          "targets",
        ].includes(type)
      ) {
        getters[key] = picker(
          parent,
          title,
          type === "channel"
            ? channels
            : type.startsWith("member")
              ? members
              : roles,
          type.endsWith("s"),
          initial,
        );
        continue;
      }
      const l = node("label", title),
        input = node(
          type.includes(":")
            ? "select"
            : type === "area"
              ? "textarea"
              : "input",
        );
      if (type.includes(":"))
        for (const item of type.split(",")) {
          const [v, t] = item.split(":");
          input.add(new Option(t, v));
        }
      if (input.tagName === "INPUT")
        input.type = type === "bool" ? "checkbox" : type;
      if (type === "number") input.min = "0";
      if (type === "bool") input.checked = !!initial;
      else if (initial !== "") input.value = initial;
      getters[key] = () =>
        type === "bool"
          ? input.checked
          : type === "number"
            ? Number(input.value)
            : input.value;
      l.append(input);
      parent.append(l);
    }
    const read = () =>
      Object.fromEntries(
        Object.entries(getters).map(([field, get]) => [field, get()]),
      );
    if (schema.embed) {
      const preview = node("article", undefined, "discord-preview");
      parent.append(preview);
      const paint = () => {
        const v = read();
        preview.replaceChildren(
          node("p", "Aperçu Discord · ALLN"),
          node("h3", v.embed ? v.title : ""),
          node(
            "p",
            (v.message || "Bienvenue")
              .replaceAll("{mention}", "@Alex")
              .replaceAll("{guild}", "ALLN")
              .replaceAll("{count}", "128"),
          ),
        );
        if (v.embed) {
          for (const f of v.fields)
            preview.append(node("strong", f.name), node("p", f.value));
          preview.append(node("p", v.footer, "help"));
        }
        if (v.options)
          preview.append(tags(v.options.map((o) => o.emoji + " " + o.label)));
      };
      parent.addEventListener("input", paint);
      paint();
    }
    return read;
  }
  const read = build(editor, a.schemas[k], a.config[k]);
  editor.addEventListener("input", (e) => {
    if (e.target.type !== "search") changed();
  });
  bar.append(notice);
  action(bar, "Enregistrer " + names[k], k, "save", () => ({ value: read() }));
  if (k === "verification") {
    action(bar, "Tester dans le salon", k, "test");
    action(bar, "Envoyer / mettre à jour", k, "publish");
    const results = a.log.filter(
        (x) =>
          x.module === k &&
          ["success", "failure", "blocked", "young", "refusal"].includes(
            x.result,
          ),
      ),
      times = Object.values(a.verified);
    area.append(
      node(
        "p",
        "Réussite · " +
          (results.length
            ? Math.round(
                (results.filter((x) => x.result === "success").length * 100) /
                  results.length,
              ) + " %"
            : "—") +
          " · Durée moyenne · " +
          (times.length
            ? Math.round(
                times.reduce((s, x) => s + x.elapsed, 0) / times.length / 1000,
              ) + " s"
            : "—") +
          " · Abandons · " +
          a.log.filter((x) => x.result === "Abandon").length,
      ),
    );
  }
  if (k === "roles") {
    const member = picker(area, "Membre", members),
      role = picker(
        area,
        "Rôle réservé",
        roles.filter((x) => a.config.roles.reserved?.includes(x.id)),
      ),
      minutes = node("input");
    minutes.type = "number";
    minutes.min = 0;
    minutes.placeholder = "Minutes · 0 pour permanent";
    area.append(minutes);
    action(area, "Simuler sur ce membre", k, "simulate", () => ({
      member: member(),
    }));
    for (const [op, title] of [
      ["grant", "Attribuer"],
      ["remove", "Retirer"],
    ])
      action(area, title, k, op, () => ({
        member: member(),
        role: role(),
        minutes: Number(minutes.value),
      }));
  }
  if (k === "presence") {
    area.append(
      node(
        "p",
        "Historique facultatif des états et horaires · " +
          (a.config[k].days || 7) +
          " jours. /statut permet de refuser ou purger le suivi. Aucune activité textuelle enregistrée.",
      ),
    );
    const history = node("div"),
      member = picker(history, "Historique par membre", members),
      chart = node("div");
    history.append(chart);
    area.append(history);
    history.onchange = () => {
      const rows = a.history[member()] || [],
        hours = Array(24).fill(0);
      let total = 0;
      for (const [index, row] of rows.entries()) {
        if (row.status !== "offline") {
          let start = row.at,
            end = rows[index + 1]?.at || Date.now();
          total += end - start;
          while (start < end) {
            const date = new Date(start),
              next = Math.min(end, start + 3600000 - (start % 3600000));
            hours[date.getHours()] += next - start;
            start = next;
          }
        }
      }
      chart.replaceChildren(
        node("p", Math.round(total / 60000) + " minutes de présence estimée"),
      );
      hours.forEach((v, h) => {
        if (v) {
          const meter = node("meter");
          meter.max = Math.max(...hours);
          meter.value = v;
          chart.append(
            node("p", h + " h · " + Math.round(v / 60000) + " min"),
            meter,
          );
        }
      });
      for (const row of rows.slice(-100).reverse())
        chart.append(
          node(
            "p",
            new Date(row.at).toLocaleString("fr-FR") + " · " + row.status,
          ),
        );
    };
  }
  const filter = node("input"),
    list = node("div", undefined, "item-list");
  filter.placeholder = "Filtrer par membre, rôle ou résultat";
  const rows = () =>
    a.log
      .filter((x) => x.module === k)
      .map((x) => [
        new Date(x.at).toLocaleString("fr-FR"),
        label(members, x.uid),
        x.role ? label(roles, x.role) : "",
        x.result,
        x.reason,
      ])
      .filter((row) =>
        row.join(" ").toLowerCase().includes(filter.value.toLowerCase()),
      );
  filter.oninput = () =>
    list.replaceChildren(
      ...rows()
        .slice(0, 100)
        .map((row) => node("p", row.join(" · "))),
    );
  area.append(
    node("h2", "Journal"),
    filter,
    button("Exporter CSV", async () => {
      const csv = rows()
        .map((row) =>
          row
            .map(
              (v) =>
                '"' + v.replace(/^[=+@-]/, "'$&").replaceAll('"', '""') + '"',
            )
            .join(";"),
        )
        .join("\r\n");
      const link = node("a");
      link.href = URL.createObjectURL(new Blob([csv]));
      link.download = k + ".csv";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }),
    list,
  );
  filter.oninput();
}
function render() {
  renderAccess();
  renderCommunity();
  renderLeaks();
  renderCommands();
  renderRules();
  renderSettings();
  renderAudit();
  $("bot-state").textContent =
    `${state.ready ? "Bot connecté" : "Bot déconnecté"} · ${state.guildId ?? "Serveur inconnu"}`;
  ui.connection(state.ready);
}
function preview() {
  $("preview-title").textContent =
    field("publication", "title").value || "Titre de la publication";
  $("preview-description").textContent =
    field("publication", "description").value ||
    "La description de votre ressource apparaîtra ici.";
  $("preview-category").textContent =
    field("publication", "category").value || "CATÉGORIE";
  $("preview-tags").replaceChildren(
    ...tags(
      field("publication", "tags")
        .value.split(",")
        .map((value) => value.trim())
        .filter(Boolean),
    ).childNodes,
  );
  $("preview-url").textContent = field("publication", "url").value;
}
function ruleHelp() {
  const type = field("rule", "type").value;
  let value = field("rule", "value");
  if (state.directory?.roles?.length) {
    const old = value;
    value = node(["role", "status", "tag"].includes(type) ? "select" : "input");
    value.name = "value";
    if (type === "role")
      for (const r of state.directory.roles)
        value.add(new Option(r.name, r.id));
    if (type === "tag") value.add(new Option("Ce serveur", state.guildId));
    if (type === "status")
      for (const [id, title] of Object.entries({
        online: "En ligne",
        idle: "Inactif",
        dnd: "Ne pas déranger",
        offline: "Hors ligne",
      }))
        value.add(new Option(title, id));
    if (
      old.value &&
      (value.tagName === "INPUT" ||
        [...value.options].some((o) => o.value === old.value))
    )
      value.value = old.value;
    old.replaceWith(value);
  }
  value.disabled = type === "boost";
  value.required = type !== "boost";
  $("rule-help").textContent = {
    customStatus:
      "Texte recherché dans le statut personnalisé, sans tenir compte de la casse.",
    activity: "Texte recherché dans le nom des activités Discord.",
    status:
      "Valeurs : online, idle, dnd ou offline. Une présence indisponible est ignorée.",
    tag: "Le membre doit afficher le tag du serveur.",
    role: "Le rôle requis doit être indépendant des rôles cibles.",
    boost: "Le rôle est attribué pendant que le membre booste le serveur.",
  }[type];
}

$("login").onsubmit = (event) => {
  event.preventDefault();
  void run(async () => {
    key = $("key").value;
    $("key").value = "";
    generation++;
    try {
      await refresh();
    } catch (error) {
      key = "";
      throw error;
    }
    showSession(true);
    clearTimeout(expiry);
    expiry = setTimeout(logout, 30 * 60_000);
  });
};
$("logout").onclick = logout;
$("refresh").onclick = () => void run(refresh);
$("publication").oninput = () => {
  preview();
  ui.preview();
};
$("cancel-publication").onclick = resetPublication;
$("publication").onsubmit = (event) => {
  event.preventDefault();
  void run(async () => {
    const data = Object.fromEntries(new FormData(event.target));
    if (state.community) {
      data.channels = new FormData(event.target).getAll("channels");
      data.links = data.links
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean);
      data.scheduled = data.scheduled
        ? new Date(data.scheduled).toISOString()
        : null;
      data.draft = !!data.draft;
      data.confirmDuplicate = !!data.confirmDuplicate;
      if (data.draft && data.scheduled)
        throw Error("Choisis un brouillon ou une programmation.");
    }
    data.tags = data.tags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    await request({
      resource: "leaks",
      action: data.id ? "edit" : "create",
      ...data,
    });
    resetPublication();
    await refresh();
  });
};
$("command").onsubmit = (event) => {
  event.preventDefault();
  void run(async () => {
    const data = Object.fromEntries(new FormData(event.target));
    const command = {
      name: data.name,
      response: data.response,
      access: data.access,
      enabled: field("command", "enabled").checked,
      ephemeral: field("command", "ephemeral").checked,
    };
    if (
      state.commands.some(
        (item) => item.name === command.name && item.name !== data.previousName,
      )
    )
      throw new Error("Ce nom est déjà utilisé.");
    await request({
      resource: "commands",
      commands: [
        ...state.commands.filter((item) => item.name !== data.previousName),
        command,
      ],
    });
    event.target.reset();
    field("command", "previousName").value = "";
    await refresh();
  });
};
$("rule").onsubmit = (event) => {
  event.preventDefault();
  void run(async () => {
    const data = Object.fromEntries(new FormData(event.target));
    const rule = {
      type: data.type,
      value: data.value ?? "",
      roleId: data.roleId,
      enabled: field("rule", "enabled").checked,
    };
    if (
      state.rules.some(
        (item) =>
          item.roleId === rule.roleId && item.roleId !== data.previousRoleId,
      )
    )
      throw new Error("Ce rôle cible est déjà utilisé.");
    await request({
      resource: "rules",
      rules: [
        ...state.rules.filter((item) => item.roleId !== data.previousRoleId),
        rule,
      ],
    });
    event.target.reset();
    field("rule", "previousRoleId").value = "";
    ruleHelp();
    await refresh();
  });
};
$("cancel-command").onclick = () => {
  $("command").reset();
  field("command", "previousName").value = "";
};
$("cancel-rule").onclick = () => {
  $("rule").reset();
  field("rule", "previousRoleId").value = "";
  ruleHelp();
};
field("rule", "type").onchange = ruleHelp;
$("config-form").onsubmit = (event) => {
  event.preventDefault();
  void run(async () => {
    const patch = {};
    for (const [name, meta] of Object.entries(state.config.schema)) {
      const input = field("config-form", name);
      const value =
        meta.type === "bool"
          ? input.checked
          : meta.type === "int"
            ? Number(input.value)
            : ["json", "roleList", "channelList"].includes(meta.type)
              ? JSON.parse(input.value)
              : ["role", "channel"].includes(meta.type) && !input.value
                ? null
                : input.value;
      if (JSON.stringify(value) !== JSON.stringify(state.config.values[name]))
        patch[name] = value;
    }
    if (Object.keys(patch).length) await request({ resource: "config", patch });
    await refresh();
  });
};
$("refresh-audit").onclick = () =>
  void run(async () => {
    state.audit = (await request(null, "audit")).items.reverse();
    renderAudit();
  });
for (const id of ["search", "category-filter", "archive-filter"])
  $(id).addEventListener("input", renderLeaks);
window.addEventListener("hashchange", showView);
showSession(false);
preview();
ruleHelp();
