import { randomUUID } from "node:crypto";
import { SlashCommandBuilder, PermissionFlagsBits as P } from "discord.js";
import {
  config,
  data,
  update,
  log,
  change,
  payload,
  metrics,
  queue,
  day,
  check,
} from "./access.js";
import { schemas, validate } from "./schema.js";
import { verify, overdue } from "./verification/index.js";
import {
  grant,
  reconcile,
  choose,
  components,
  simulate,
} from "./roles/index.js";
import { privacy, purge, observe } from "./presence/index.js";
import { writeStore, readStore } from "../store.js";
import { recordAudit } from "../services/audit.js";
const guild = (client) => client.guilds?.cache.get(process.env.GUILD_ID);
const names = {
  verification: "Vérification",
  roles: "Rôles",
  presence: "Statuts",
};
export function snapshot(client) {
  const g = guild(client),
    c = config(),
    d = data(),
    issues = [];
  if (g) {
    if (!g.members?.me?.permissions?.has(P.ManageRoles))
      issues.push(
        "Accorde Gérer les rôles au bot ou attends la synchronisation du serveur.",
      );
    for (const k of Object.keys(names))
      if (c[k].enabled)
        try {
          validate(g, k, c[k]);
        } catch (e) {
          issues.push(names[k] + " · " + e.message);
        }
    for (const [bit, label] of [
      [2, "Server Members"],
      [256, "Presence"],
    ])
      if (!client.options?.intents?.has(bit))
        issues.push("Active " + label + " dans Discord et dans le bot.");
  }
  return {
    config: c,
    schemas,
    names,
    metrics,
    issues,
    members: Array.from(g?.members?.cache?.values() || []).map((m) => ({
      id: m.id,
      name: m.displayName + " · @" + m.user.username,
    })),
    history: d.history,
    log: d.log,
    verified: d.verified,
    leases: d.leases,
    changes: readStore("access-changes", {}),
  };
}
async function publish(g, module, key, test = false, del = false) {
  const c = config()[module],
    v = module === "verification",
    p = v ? c : c.panels?.find((x) => x.key === key);
  if (!p || (!c.enabled && !del))
    throw Error("Active le module et enregistre le panneau.");
  const channel = g.channels.cache.get(p.channel),
    ref = v ? "verification" : key,
    old = data().messages[ref];
  const body = payload(p, g.members.me);
  body.components = test
    ? []
    : v
      ? [
          {
            type: 1,
            components: [
              {
                type: 2,
                style: 1,
                label: "Accepter",
                custom_id: "verify:open",
              },
            ],
          },
        ]
      : components(p);
  if (test) {
    await channel.send(body);
    return;
  }
  let message;
  if (old) {
    const previous = g.channels.cache.get(old.channel);
    if (previous)
      message = await previous.messages.fetch(old.id).catch((e) => {
        if (e.code !== 10008) throw e;
      });
    if (message && (del || old.channel !== p.channel)) {
      await message.delete();
      message = null;
    }
  }
  if (del) {
    update((d) => delete d.messages[ref]);
    return;
  }
  const sent = message ? await message.edit(body) : await channel.send(body);
  update((d) => {
    d.messages[ref] = { channel: p.channel, id: sent.id };
  });
  if (p.style === "reaction")
    for (const o of p.options) await sent.react(o.emoji);
}
export async function control(client, input) {
  const g = guild(client),
    { module: k, action, key } = input,
    c = config();
  if (!g || !Object.hasOwn(names, k)) throw Error("Module indisponible.");
  const member = () => g.members.cache.get(input.member);
  if (action === "save" || action === "restore") {
    const changes = readStore("access-changes", {});
    const next = validate(
      g,
      k,
      action === "save" ? input.value : changes[k]?.previous,
    );
    const combined = { ...c, [k]: next },
      roles = combined.roles,
      v = combined.verification;
    const reserved = new Set(
      [v.verified, v.unverified, v.staff, ...(roles.reserved || [])].filter(
        Boolean,
      ),
    );
    for (const p of roles.panels || [])
      for (const o of p.options)
        if (reserved.has(o.target))
          throw Error(
            "Un rôle réservé ou de vérification ne peut pas être en libre-service.",
          );
    const managed = new Set(
      [
        ...(roles.join || []),
        ...(roles.bots || []),
        roles.senior,
        roles.after,
        ...(roles.rules || []).flatMap((r) => [r.target, r.old]),
        ...(roles.panels || []).flatMap((p) => p.options.map((o) => o.target)),
      ].filter(Boolean),
    );
    for (const r of combined.presence.rules || []) {
      if (managed.has(r.target) || reserved.has(r.target))
        throw Error("Ce rôle est déjà réservé ou géré par une autre règle.");
      managed.add(r.target);
    }
    for (const p of next.panels || [])
      if (
        !p.key ||
        (!c.roles.panels?.some((x) => x.key === p.key) && action === "save")
      )
        p.key = randomUUID();
    if (k === "roles")
      for (const p of c.roles.panels || [])
        if (!next.panels.some((x) => x.key === p.key) && data().messages[p.key])
          await publish(g, k, p.key, false, true);
    changes[k] = {
      at: Date.now(),
      actor: "panel-admin",
      previous: c[k].enabled === undefined ? null : c[k],
    };
    writeStore("access-changes", changes);
    writeStore("access", { ...c, [k]: next });
    update((d) => {
      if (k === "verification") {
        d.tries = {};
        d.warnings = {};
        d.pending = {};
      }
      if (k === "presence") {
        d.grace = {};
        d.alerts = {};
        if (!next.history) d.history = {};
        else purge(d, next.days);
      }
      if (k === "roles") d.seen = {};
    });
    sweep();
  } else if (action === "simulate") {
    if (!member()) throw Error("Choisis un membre.");
    return {
      message:
        simulate(member(), c.roles)
          .map(
            (r) =>
              r.type +
              " → " +
              (r.matched === null ? "inconnu" : r.matched ? "oui" : "non") +
              " · " +
              r.action,
          )
          .join("\n") || "Aucune règle.",
    };
  } else if (action === "grant" || action === "remove") {
    if (
      k !== "roles" ||
      !c.roles.enabled ||
      !c.roles.reserved.includes(input.role) ||
      !member() ||
      !Number.isInteger(input.minutes) ||
      input.minutes < 0 ||
      input.minutes > 5256000
    )
      throw Error("Vérifie le membre, le rôle réservé et la durée.");
    if (action === "grant")
      await grant(member(), input.role, input.minutes, "Attribution manuelle");
    else {
      await change(member(), input.role, false, "Retrait manuel");
      update((d) => delete d.leases[input.member + ":" + input.role]);
    }
  } else if (action === "diagnostic") {
    validate(g, k, c[k]);
    return {
      message:
        snapshot(client).issues.join("\n") ||
        "Configuration valide. Vérifie les intents dans le portail Discord.",
    };
  } else if (["publish", "test", "delete"].includes(action) && k !== "presence")
    await publish(g, k, key, action === "test", action === "delete");
  else throw Error("Action inconnue.");
  recordAudit(k + ":" + action, "success");
  return { ok: true };
}
const commands = {
  verifier: "Relancer la vérification",
  "verification-statut": "Consulter ma vérification",
  "role-panel": "Envoyer un panneau enregistré",
  "roles-regles": "Tester les règles sur un membre",
  statut: "Gérer la confidentialité de ma présence",
  presence: "Consulter les présences enregistrées",
};
const limits = new Map();
export function command(name) {
  const builder = new SlashCommandBuilder()
    .setName(name)
    .setDescription(commands[name])
    .setDMPermission(false);
  const staff = !["statut", "verification-statut"].includes(name);
  if (staff) builder.setDefaultMemberPermissions(P.ManageGuild);
  if (["verifier", "presence", "roles-regles"].includes(name))
    builder.addUserOption((o) =>
      o.setName("membre").setDescription("Membre").setRequired(true),
    );
  if (name === "role-panel")
    builder.addIntegerOption((o) =>
      o
        .setName("numero")
        .setDescription("Numéro du panneau")
        .setMinValue(1)
        .setRequired(true),
    );
  if (name === "statut")
    builder.addStringOption((o) =>
      o
        .setName("action")
        .setDescription("Préférence")
        .addChoices(
          ...["voir", "arrêter", "reprendre", "purger"].map((value) => ({
            value,
            name: value,
          })),
        ),
    );
  return {
    data: builder,
    execute: async (i) => {
      const uid = i.user.id,
        module = name.startsWith("verif")
          ? "verification"
          : name.startsWith("role")
            ? "roles"
            : "presence",
        c = config()[module],
        policy = c[name]?.[0],
        m = i.options.getMember("membre") || i.member;
      const reply = (content) =>
        i.editReply({
          content: content.slice(0, 1900),
          allowedMentions: { parse: [] },
        });
      await i.deferReply({ flags: 64 });
      if (
        name !== "statut" &&
        (!c.enabled ||
          (policy?.allowed && !i.member.roles.cache.has(policy.allowed)) ||
          (staff &&
            !policy?.allowed &&
            !i.memberPermissions.has(P.ManageGuild)))
      )
        return reply("Module inactif ou accès refusé.");
      if (
        ["verifier", "presence", "roles-regles"].includes(name) &&
        !i.options.getMember("membre")
      )
        return reply("Membre introuvable.");
      if (limits.get(uid + name) > Date.now())
        return reply("Patiente avant de recommencer.");
      limits.set(uid + name, Date.now() + (policy?.cooldown ?? 3) * 1000);
      if (name === "statut") {
        const action = i.options.getString("action") || "voir";
        if (action !== "voir") {
          privacy(uid, action);
          recordAudit("confidentialité:" + action, "success", { actor: uid });
        }
        return reply(
          "Historique " +
            (data().out[uid] || !c.history ? "inactif" : "actif") +
            " · " +
            (c.days || 7) +
            " jours. Seuls les états et horaires sont conservés. Arrêter coupe le suivi et efface les données.\n" +
            history(uid),
        );
      }
      if (name === "presence") return reply(history(m.id));
      if (name === "verification-statut")
        return reply(
          data().pending[uid]?.result ||
            (i.member.roles.cache.has(c.verified)
              ? "Vérifié"
              : data().pending[uid]
                ? "En attente"
                : "À vérifier"),
        );
      if (name === "verifier") {
        await change(m, c.verified, false, "Relance", "verification");
        await change(m, c.unverified, true, "Relance", "verification");
        update((d) => {
          for (const field of ["verified", "pending", "warnings", "tries"])
            delete d[field][m.id];
        });
      } else if (name === "roles-regles")
        return reply(
          (
            await control(i.client, {
              module,
              action: "simulate",
              member: m.id,
            })
          ).message,
        );
      else
        await publish(
          i.guild,
          module,
          c.panels[i.options.getInteger("numero") - 1]?.key,
        );
      recordAudit(name, "success", { actor: uid, targetId: m.id });
      return reply("Action effectuée.");
    },
  };
}
function history(uid) {
  return (
    data()
      .history[uid]?.slice(-15)
      .map((e) => new Date(e.at).toLocaleString("fr-FR") + " · " + e.status)
      .join("\n") || "Aucun historique."
  );
}
export async function interaction(i) {
  if (i.customId.startsWith("verify:")) {
    if (
      i.customId === "verify:open" &&
      i.message.id !== data().messages.verification?.id
    )
      return i.reply({ content: "Panneau expiré.", flags: 64 });
    return verify(i);
  }
  await i.deferReply({ flags: 64 });
  const [, key, id] = i.customId.split(":"),
    c = config().roles,
    p = c.panels?.find((x) => x.key === key);
  if (data().messages[key]?.id !== i.message.id)
    return i.editReply("Panneau expiré.");
  return queue(() => choose(i.member, p, i.values || [id], c)).then(
    (content) => i.editReply({ content, allowedMentions: { parse: [] } }),
    () => i.editReply("Accès refusé, rôle incompatible ou limite atteinte."),
  );
}
let sweep = () => {};
export function start(client) {
  let closed = false;
  const pending = new Map();
  function enqueue(m, join = false) {
    if (
      !m ||
      m.guild.id !== process.env.GUILD_ID ||
      closed ||
      !Object.values(config()).some((x) => x.enabled)
    )
      return;
    if (pending.has(m.id)) {
      pending.get(m.id).join ||= join;
      return;
    }
    const entry = { join };
    pending.set(m.id, entry);
    queue(async () => {
      pending.delete(m.id);
      if (closed) return;
      const c = config(),
        v = c.verification;
      metrics.events++;
      if (v.enabled && !m.user.bot) {
        if (entry.join) {
          update((d) => {
            delete d.verified[m.id];
            delete d.warnings[m.id];
          });
          if (!m.roles.cache.has(v.verified))
            await change(m, v.unverified, true, "Arrivée", "verification");
        }
        await overdue(m, v, Date.now());
      }
      if (c.roles.enabled) await reconcile(m, c.roles);
      if (c.presence.enabled) await observe(m, c.presence);
    }).catch(() => {});
  }
  sweep = () => {
    const c = config();
    if (c.presence.days) update((d) => purge(d, c.presence.days));
    if (c.verification.enabled)
      for (const [uid, t] of Object.entries(data().tries))
        if (t.until < Date.now()) {
          update((d) => delete d.tries[uid]);
          if (t.nonce) log("verification", uid, "Abandon", c.verification.mode);
        }
    if (Object.values(c).some((x) => x.enabled))
      guild(client)?.members.cache.forEach((m) => enqueue(m));
  };
  const reaction = (r, u, remove) => {
    if (u.bot || r.message.guildId !== process.env.GUILD_ID) return;
    queue(async () => {
      const c = config().roles,
        p = c.panels?.find(
          (p) =>
            p.style === "reaction" &&
            data().messages[p.key]?.id === r.message.id,
        );
      const o = p?.options.find((x) => x.emoji === r.emoji.name);
      if (o)
        await choose(
          await r.message.guild.members.fetch(u.id),
          p,
          [o.target],
          c,
          remove,
        );
    }).catch(() => {});
  };
  const handlers = {
    guildMemberAdd: (m) => enqueue(m, true),
    guildMemberUpdate: (_, m) => enqueue(m),
    presenceUpdate: (_, p) => enqueue(p.member),
    messageReactionAdd: (r, u) => reaction(r, u, false),
    messageReactionRemove: (r, u) => reaction(r, u, true),
  };
  for (const [k, fn] of Object.entries(handlers)) client.on(k, fn);
  sweep();
  const timer = setInterval(sweep, 30000);
  timer.unref();
  return () => {
    closed = true;
    clearInterval(timer);
    sweep = () => {};
    for (const [k, fn] of Object.entries(handlers)) client.off(k, fn);
  };
}
