import { check, regex } from "./access.js";
const toggle = "Activer le module|bool",
  embed = {
    channel: "Salon|channel",
    message: "Message ou description|area",
    embed: "Utiliser un embed|bool",
    title: "Titre",
    color: "Couleur|color|#eeeeee",
    image: "Image HTTPS",
    footer: "Pied de page",
    fields: ["Champs", { name: "Nom", value: "Valeur" }],
  };
const condition = {
  type: "Condition|custom:Statut personnalisé,game:Jeu,stream:Stream,spotify:Spotify,activity:Activité,presence:Présence,tag:Tag du serveur",
  operator:
    "Comparaison|contains:Contient,start:Commence par,end:Se termine par,equal:Égal,regex:Expression limitée",
  value: "Texte recherché",
  status:
    "Présence|online:En ligne,idle:Inactif,dnd:Ne pas déranger,offline:Hors ligne",
};
const exclusions = {
  members: "Membres exclus|members",
  exclusions: "Rôles exclus|roles",
};
const command = {
  allowed: "Rôle autorisé|role",
  cooldown: "Délai entre commandes (s)|number|3",
};
export const schemas = {
  verification: {
    enabled: toggle,
    ...embed,
    verified: "Vérifié|target",
    unverified: "Non vérifié|target",
    mode: "Mode|simple:Bouton,captcha:Calcul,question:Question,form:Formulaire,manual:Validation manuelle",
    question: "Question",
    answer: "Réponse attendue",
    questions: ["Formulaire", { label: "Question" }],
    review: "Salon de revue|channel",
    staff: "Équipe de revue|role",
    age: "Âge minimum du compte (jours)|number",
    delay: "Délai avant accès (s)|number",
    attempts: "Tentatives|number|3",
    ttl: "Validité (s)|number|120",
    avatar: "Signaler les comptes sans avatar|bool",
    words: "Pseudos suspects, séparés par des virgules",
    suspicion: "Action|ignore:Ignorer,failure:Bloquer,manual:Revue humaine",
    kickDays: "Expulser après (jours, 0 désactive)|number",
    warningHours: "Préavis en heures|number|24",
    warning: "Avertissement|area|Merci de terminer la vérification.",
    dm: "Envoyer en privé|bool",
    success: "Succès|area|Bienvenue {mention} !",
    failure: "Échec|area|Vérification échouée ou expirée.",
    blocked: "Tentatives épuisées|area|Réessaie plus tard.",
    young: "Compte récent|area|Compte trop récent.",
    wait: "Attente|area|Vérification en attente.",
    refusal: "Refus|area|Demande refusée.",
    verifier: ["/verifier", command, 1],
    "verification-statut": ["/verification-statut", command, 1],
  },
  roles: {
    enabled: toggle,
    ...exclusions,
    join: "Rôles à l’arrivée|targets",
    bots: "Rôles des bots|targets",
    delay: "Délai d’arrivée (s)|number",
    days: "Ancienneté (jours)|number",
    senior: "Rôle ancienneté|target",
    after: "Après vérification|target",
    invites: [
      "Invitations",
      { code: "Code invitation", target: "Rôle|target" },
    ],
    panels: [
      "Panneaux",
      {
        ...embed,
        style: "Présentation|buttons:Boutons,menu:Menu,reaction:Réactions",
        unique: "Choix unique|bool",
        limit: "Limite|number|1",
        required: "Rôle requis|role",
        confirm: "Confirmation|area|Rôles mis à jour.",
        options: [
          "Choix",
          {
            target: "Rôle|target",
            label: "Libellé",
            emoji: "Emoji Unicode",
            description: "Description",
            exclusive: "Incompatible avec|roles",
            minutes: "Durée en minutes (0 permanent)|number",
          },
        ],
      },
    ],
    simulation: "Simuler les règles automatiques|bool",
    rules: [
      "SI / ALORS",
      {
        ...condition,
        type:
          condition.type +
          ",role:A le rôle,absent:N’a pas le rôle,age:Ancienneté,invite:Invité par,boost:Boost",
        source: "Rôle source|role",
        days: "Ancienneté (jours)|number",
        inviter: "Invité par|member",
        action:
          "Action|give:Donner,remove:Retirer,replace:Remplacer,send:Envoyer un message",
        target: "Rôle cible|target",
        old: "Ancien rôle|target",
        channel: "Destination|channel",
        message: "Message|area",
        priority: "Priorité|number",
      },
    ],
    reserved: "Rôles réservés|targets",
    reminder: "Rappel avant expiration (min)|number",
    "role-panel": ["/role-panel", command, 1],
    "roles-regles": ["/roles-regles", command, 1],
  },
  presence: {
    enabled: toggle,
    ...exclusions,
    rules: [
      "Règles de statut",
      {
        ...condition,
        target: "Rôle|target",
        auto: "Retirer automatiquement|bool",
        grace: "Grâce (s)|number",
      },
    ],
    channel: "Journal|channel",
    notice: "Notification|area|{user} · {role}",
    history: "Conserver les changements de présence|bool",
    days: "Rétention en jours|number|7",
    watch: "Membres surveillés|members",
    alert: "Salon des alertes|channel",
    minutes: "Minutes hors ligne|number|10",
    statut: ["/statut", command, 1],
    presence: ["/presence", command, 1],
  },
};
export function validate(g, module, input) {
  const assert = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  function parse(schema, obj) {
    const out = {};
    for (const [k, s] of Object.entries(schema)) {
      const v = obj[k];
      if (Array.isArray(s)) {
        assert(Array.isArray(v) && v.length <= (s[2] || 25), "Liste invalide");
        out[k] = v.map((x) => parse(s[1], x));
        continue;
      }
      const [label, t = "text"] = s.split("|");
      if (t === "bool") assert(typeof v === "boolean", label);
      else if (t === "number")
        assert(Number.isInteger(v) && v >= 0 && v <= 5256000, label);
      else if (
        [
          "targets",
          "roles",
          "members",
          "target",
          "role",
          "member",
          "channel",
        ].includes(t)
      ) {
        const ids = t.endsWith("s") ? v : v ? [v] : [];
        assert(Array.isArray(ids) && ids.length <= 100, label);
        for (const id of ids) {
          if (t.startsWith("target")) check(g, id);
          else if (t === "channel")
            assert(
              g.channels.cache.get(id)?.isTextBased(),
              label + " introuvable",
            );
          else
            assert(
              (t.startsWith("member") ? g.members : g.roles).cache.has(id),
              label + " introuvable",
            );
        }
      } else if (t.includes(":"))
        assert(
          t.split(",").some((o) => o.split(":")[0] === v),
          label,
        );
      else
        assert(
          typeof v === "string" && v.length <= (t === "area" ? 1800 : 250),
          label,
        );
      out[k] = v;
    }
    if (obj.key && /^[a-f0-9-]{36}$/.test(obj.key)) out.key = obj.key;
    if (out.image)
      assert(new URL(out.image).protocol === "https:", "Image HTTPS requise");
    if (out.color)
      assert(/^#[a-f0-9]{6}$/i.test(out.color), "Couleur invalide");
    return out;
  }
  const c = parse(schemas[module], input);
  if (module === "verification" && c.enabled) {
    assert(
      c.verified &&
        c.verified !== c.unverified &&
        c.channel &&
        c.ttl &&
        c.attempts,
      "Vérifie les rôles, le salon, les tentatives et la durée.",
    );
    if (c.mode === "question")
      assert(c.question && c.answer.trim(), "Question et réponse requises");
    if (c.mode === "form")
      assert(
        c.questions.length &&
          c.questions.length <= 5 &&
          c.questions.every((q) => q.label),
        "Une à cinq questions requises",
      );
    if (["manual", "form"].includes(c.mode) || c.suspicion === "manual")
      assert(c.staff && c.review, "Revue et rôle staff requis");
    if (c.kickDays)
      assert(
        c.unverified && c.warningHours && c.warning,
        "Préavis et rôle non vérifié requis",
      );
  }
  if (c.history)
    assert(c.days >= 1 && c.days <= 90, "Rétention entre 1 et 90 jours");
  for (const p of c.panels || []) {
    assert(
      p.channel &&
        p.limit &&
        p.options.length &&
        p.options.every(
          (o) =>
            o.label &&
            o.label.length <= 80 &&
            o.target &&
            o.description.length <= 100 &&
            (p.style !== "reaction" || o.emoji),
        ),
      "Salon, limite, libellé et rôle requis",
    );
    assert(
      new Set(p.options.map((o) => o.target)).size === p.options.length,
      "Rôle en double",
    );
    if (p.style === "reaction")
      assert(
        p.options.length <= 20 &&
          new Set(p.options.map((o) => o.emoji)).size === p.options.length,
        "Utilise des emojis différents",
      );
  }
  const targets = new Set();
  for (const r of c.rules || []) {
    if (r.operator === "regex") regex(r.value);
    if (["custom", "game", "activity"].includes(r.type))
      assert(r.value.trim(), "Saisis le texte à rechercher.");
    if (["role", "absent"].includes(r.type))
      assert(r.source, "Rôle source requis");
    if (r.type === "invite") assert(r.inviter, "Inviteur requis");
    if (r.action === "send")
      assert(r.channel && r.message, "Message et salon requis");
    else {
      assert(r.target, "Rôle cible requis");
      targets.add(r.target);
    }
    if (r.action === "replace") {
      assert(r.old && r.old !== r.target, "Ancien rôle distinct requis");
      targets.add(r.old);
    }
  }
  for (const r of c.rules || [])
    assert(!targets.has(r.source), "Règle circulaire");
  return c;
}
