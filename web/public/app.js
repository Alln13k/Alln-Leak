let key = '';
const emptyState = () => ({ leaks: [], rules: [], commands: [], config: { values: {}, schema: {} }, audit: [] });
let state = emptyState();
const $ = id => document.getElementById(id);
async function request(body) {
  const response = await fetch('/api/control', { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'Erreur');
  return data;
}
async function run(action) {
  const buttons = [...document.querySelectorAll('button')];
  buttons.forEach(b => b.disabled = true);
  try { await action(); $('status').textContent = 'Synchronisé.'; }
  catch (e) { $('status').textContent = e.message; }
  finally { buttons.forEach(b => b.disabled = false); }
}
async function refresh() { state = await request(); render(); }
function button(text, fn) { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.onclick = () => run(fn); return b; }
function render() {
  $('leaks').replaceChildren();
  for (const leak of state.leaks.filter(l => JSON.stringify(l).toLowerCase().includes($('search').value.toLowerCase()))) {
    const a = document.createElement('article'); a.textContent = `${leak.title}\n${leak.category} · ${leak.tags.join(', ')}${leak.archived ? ' · Archivé' : ''}\n${leak.id}\n`;
    a.append(button('Modifier', async () => { for (const [k,v] of Object.entries(leak)) { const field = $('publication').elements.namedItem(k); if (field) field.value = Array.isArray(v) ? v.join(', ') : v; } preview(); $('publication').scrollIntoView(); }));
    for (const [action,label] of [['archive','Archiver'],['delete','Supprimer']]) a.append(button(label, async () => { if (!confirm(`${label} « ${leak.title} » ?`)) return; await request({ resource:'leaks',action,id:leak.id }); await refresh(); }));
    $('leaks').append(a);
  }
  $('rules').replaceChildren();
  state.rules.forEach((r, i) => {
    const a = document.createElement('article'); a.textContent = `${r.type} : ${r.value ?? ''} → ${r.roleId} · ${r.enabled ? 'Active' : 'Désactivée'}\n`;
    a.append(button(r.enabled ? 'Désactiver' : 'Activer', async () => { await request({resource:'rules',rules:state.rules.map((rule,n) => n === i ? {...rule,enabled:!rule.enabled} : rule)}); await refresh(); }));
    a.append(button('Modifier', async () => { for (const k of ['type','value','roleId']) $('rule').elements.namedItem(k).value = r[k] ?? ''; $('rule').scrollIntoView(); }));
    a.append(button('Supprimer', async () => { if (!confirm('Supprimer cette règle ? Les rôles déjà attribués seront conservés.')) return; await request({resource:'rules',rules:state.rules.filter((_, n) => n !== i)}); await refresh(); })); $('rules').append(a);
  });
  $('commands').replaceChildren();
  for (const command of state.commands) {
    const a = document.createElement('article');
    a.textContent = `/action nom:${command.name} · ${command.access} · ${command.enabled ? 'Activée' : 'Désactivée'}\n${command.response}\n`;
    a.append(button('Modifier', async () => {
      for (const [k,v] of Object.entries(command)) {
        const field = $('command').elements.namedItem(k);
        if (field.type === 'checkbox') field.checked = v; else field.value = v;
      }
      $('command').scrollIntoView();
    }));
    a.append(button('Supprimer', async () => { if (!confirm(`Supprimer la commande ${command.name} ?`)) return; await request({resource:'commands',commands:state.commands.filter(c => c.name !== command.name)}); await refresh(); }));
    $('commands').append(a);
  }
  $('config-fields').replaceChildren();
  for (const [name, meta] of Object.entries(state.config.schema)) {
    const label = document.createElement('label'); label.textContent = meta.label;
    const input = document.createElement('input'); input.name = name;
    input.type = meta.type === 'bool' ? 'checkbox' : meta.type === 'int' ? 'number' : 'text';
    if (meta.type === 'bool') input.checked = state.config.values[name]; else input.value = state.config.values[name] ?? '';
    if (meta.min !== undefined) input.min = meta.min;
    if (meta.max !== undefined) input.max = meta.max;
    if (meta.maxLength !== undefined) input.maxLength = meta.maxLength;
    if (['role','channel'].includes(meta.type)) input.placeholder = 'ID Discord, vide pour désactiver';
    label.append(input); $('config-fields').append(label);
  }
  $('bot-state').textContent = key ? `Bot ${state.ready ? 'connecté' : 'déconnecté'} · Serveur ${state.guildId ?? 'inconnu'}` : 'Non connecté';
  $('audit').replaceChildren();
  for (const event of [...state.audit].reverse().slice(0,30)) {
    const row = document.createElement('article'); row.textContent = `${new Date(event.at).toLocaleString('fr-FR')} · ${event.action} · ${event.result}`;
    $('audit').append(row);
  }
}
function preview() { const data = new FormData($('publication')); $('preview').textContent = `${data.get('title')}\n${data.get('description')}\n${data.get('category')} · ${data.get('tags')}\n${data.get('url')}`; }
$('login').onsubmit = e => { e.preventDefault(); key = $('key').value; $('key').value = ''; void run(refresh); };
$('logout').onclick = () => { key = ''; state = emptyState(); render(); $('publication').reset(); $('command').reset(); $('rule').reset(); preview(); $('status').textContent = 'Déconnecté.'; };
$('publication').oninput = preview;
$('publication').onsubmit = e => { e.preventDefault(); void run(async () => { const data = Object.fromEntries(new FormData(e.target)); data.tags = data.tags.split(',').map(t => t.trim()).filter(Boolean); await request({resource:'leaks',action:data.id ? 'edit' : 'create',...data}); e.target.reset(); preview(); await refresh(); }); };
$('rule').onsubmit = e => { e.preventDefault(); void run(async () => { const rule = {...Object.fromEntries(new FormData(e.target)),enabled:true}; await request({resource:'rules',rules:[...state.rules.filter(r => r.roleId !== rule.roleId),rule]}); e.target.reset(); await refresh(); }); };
$('command').onsubmit = e => {
  e.preventDefault(); void run(async () => {
    const form = e.target;
    const command = {name:form.elements.name.value,response:form.elements.response.value,access:form.elements.access.value,enabled:form.elements.enabled.checked,ephemeral:form.elements.ephemeral.checked};
    await request({resource:'commands',commands:[...state.commands.filter(c => c.name !== command.name),command]});
    form.reset(); await refresh();
  });
};
$('settings').onsubmit = e => {
  e.preventDefault(); void run(async () => {
    const patch = {};
    for (const [name,meta] of Object.entries(state.config.schema)) {
      const field = e.target.elements.namedItem(name);
      const value = meta.type === 'bool' ? field.checked : meta.type === 'int' ? Number(field.value) : ['role','channel'].includes(meta.type) && !field.value ? null : field.value;
      if (value !== state.config.values[name]) patch[name] = value;
    }
    if (Object.keys(patch).length) await request({resource:'config',patch});
    await refresh();
  });
};
$('refresh').onclick = () => run(refresh);
$('search').oninput = render;
