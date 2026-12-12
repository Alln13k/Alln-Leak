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
        `${leak.category} · ${leak.archived ? "Archivé" : leak.visibility === "public" ? "Public" : "Membres"}`,
        "eyebrow",
      ),
      node("h3", leak.title),
      node("p", leak.description, "resource-description"),
      tags(leak.tags),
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
  $("rule-list").replaceChildren();
  for (const rule of state.rules) {
    const card = node("article", undefined, "item-card");
    card.append(
      node("p", rule.enabled ? "Activée" : "Désactivée", "eyebrow"),
      node("h3", `${rule.type} → ${rule.roleId}`),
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
function render() {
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
  const value = field("rule", "value");
  value.disabled = type === "boost";
  value.required = type !== "boost";
  $("rule-help").textContent = {
    customStatus:
      "Texte recherché dans le statut personnalisé, sans tenir compte de la casse.",
    activity: "Texte recherché dans le nom des activités Discord.",
    status:
      "Valeurs : online, idle, dnd ou offline. Une présence indisponible est ignorée.",
    tag: "ID de la guilde dont le membre doit afficher le tag. Vérification REST périodique.",
    role: "ID du rôle que le membre doit déjà posséder. Il doit être indépendant des rôles cibles.",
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
