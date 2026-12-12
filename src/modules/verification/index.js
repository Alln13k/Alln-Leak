import { randomInt, randomUUID } from "node:crypto";
import {
  config,
  data,
  update,
  day,
  change,
  log,
  text,
  safe,
} from "../access.js";
export function condition(m, c, t, now = Date.now()) {
  if (now - m.user.createdTimestamp < c.age * day) return "young";
  if (now - m.joinedTimestamp < c.delay * 1000) return "wait";
  if (t?.count >= c.attempts && t.until > now) return "blocked";
  if (
    c.suspicion !== "ignore" &&
    ((c.avatar && !m.user.avatar) ||
      (c.words || "")
        .split(",")
        .some(
          (w) =>
            w.trim() &&
            m.user.username.toLowerCase().includes(w.trim().toLowerCase()),
        ))
  )
    return c.suspicion;
  return c.mode;
}
export const valid = (t, answer, now = Date.now()) =>
  !!t && t.until > now && t.answer === answer.trim().toLowerCase();
const field = (label, j) => ({
  type: 1,
  components: [
    {
      type: 4,
      custom_id: "q" + j,
      label: label.slice(0, 45),
      style: 1,
      max_length: 250,
      required: true,
    },
  ],
});
export async function verify(i) {
  const c = config().verification,
    [, action, id, token] = i.customId.split(":"),
    staff = ["yes", "no", "reject"].includes(action);
  const reply = (content) =>
    i.replied || i.deferred
      ? i.editReply({ content, allowedMentions: safe })
      : i.reply({ content, flags: 64, allowedMentions: safe });
  if (!c.enabled) return reply("Vérification inactive.");
  if (
    staff &&
    (!i.member.roles.cache.has(c.staff) || data().pending[id]?.token !== token)
  )
    return reply("Accès refusé ou demande déjà traitée.");
  if (action === "no")
    return i.showModal({
      title: "Motif du refus",
      custom_id: "verify:reject:" + id + ":" + token,
      components: [field("Raison", 0)],
    });
  const m = staff ? await i.guild.members.fetch(id) : i.member,
    u = m.id,
    d = data(),
    t = d.tries[u];
  const finish = async (key, extra = "") => {
    log("verification", u, key, c.mode);
    const content = text(c[key] || key, m) + extra;
    if (c.dm || staff)
      try {
        await m.send({ content, allowedMentions: safe });
        return reply("Résultat transmis en privé.");
      } catch {
        log("verification", u, "MP impossible", c.mode);
        if (staff) {
          update((x) => {
            x.pending[u] = { result: content };
          });
          return reply(
            "MP fermé. Résultat disponible via /verification-statut.",
          );
        }
      }
    return reply(content);
  };
  if (action === "reject")
    return finish("refusal", " · " + i.fields.getTextInputValue("q0")).then(
      () =>
        update((x) => {
          if (x.pending[u]?.token) delete x.pending[u];
        }),
    );
  if (m.roles.cache.has(c.verified)) {
    await change(m, c.unverified, false, "Vérification", "verification");
    return reply("Déjà vérifié.");
  }
  let mode = condition(m, c, t);
  if (["young", "wait", "blocked", "failure"].includes(mode))
    return finish(mode);
  if (!staff && d.pending[u]?.token) return reply(text(c.wait, m));
  let answers = "";
  if (!staff && ["captcha", "question", "form"].includes(mode)) {
    if (action === "open") {
      const a = randomInt(2, 30),
        b = randomInt(2, 30),
        nonce = randomUUID();
      const questions =
        mode === "form"
          ? c.questions.map((q) => q.label)
          : [mode === "captcha" ? a + " + " + b + " = ?" : c.question];
      update((x) => {
        x.tries[u] = {
          nonce,
          count: t?.until > Date.now() ? t.count : 0,
          answer:
            mode === "captcha"
              ? String(a + b)
              : (c.answer || "").trim().toLowerCase(),
          until: Date.now() + c.ttl * 1000,
        };
      });
      return i.showModal({
        title: "Vérification",
        custom_id: "verify:answer:" + nonce,
        components: questions.map(field),
      });
    }
    if (
      t?.nonce !== id ||
      t.until <= Date.now() ||
      (mode !== "form" && !valid(t, i.fields.getTextInputValue("q0")))
    ) {
      update((x) => {
        if (x.tries[u]) {
          x.tries[u].count++;
          x.tries[u].nonce = null;
        }
      });
      return finish("failure");
    }
    if (mode === "form")
      answers = c.questions
        .map((q, j) => q.label + " · " + i.fields.getTextInputValue("q" + j))
        .join("\n");
  }
  await i.deferReply({ flags: 64 });
  if (!staff && ["manual", "form"].includes(mode)) {
    const nonce = randomUUID();
    await i.guild.channels.cache
      .get(c.review)
      .send({
        content: "Demande de <@" + u + ">\n" + answers,
        allowedMentions: safe,
        components: [
          {
            type: 1,
            components: ["yes", "no"].map((k, j) => ({
              type: 2,
              style: j ? 4 : 3,
              label: j ? "Refuser" : "Accepter",
              custom_id: "verify:" + k + ":" + u + ":" + nonce,
            })),
          },
        ],
      });
    update((x) => {
      x.pending[u] = { token: nonce };
    });
    return finish("wait");
  }
  await change(m, c.verified, true, "Vérification", "verification");
  await change(m, c.unverified, false, "Vérification", "verification");
  update((x) => {
    x.verified[u] = { at: Date.now(), elapsed: Date.now() - m.joinedTimestamp };
    delete x.pending[u];
    delete x.tries[u];
  });
  return finish("success");
}
export async function overdue(m, c, now) {
  if (
    !c.kickDays ||
    !c.unverified ||
    !m.roles.cache.has(c.unverified) ||
    m.roles.cache.has(c.verified) ||
    m.user.bot
  )
    return;
  const deadline = m.joinedTimestamp + c.kickDays * day,
    warned = data().warnings[m.id];
  if (now < deadline - c.warningHours * 3600000) return;
  if (!warned) {
    try {
      await m.send({ content: text(c.warning, m), allowedMentions: safe });
    } catch {
      log("verification", m.id, "MP impossible", "Préavis");
      update((d) => {
        d.warnings[m.id] = -1;
      });
      return;
    }
    update((d) => {
      d.warnings[m.id] = now;
    });
    return;
  }
  if (warned < 0) return;
  if (
    now >= deadline &&
    now - warned >= c.warningHours * 3600000 &&
    m.kickable
  ) {
    await m.kick("Vérification expirée après avertissement");
    log("verification", m.id, "Expulsion", c.mode);
  }
}
