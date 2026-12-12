import { randomUUID } from 'node:crypto';
import { readStore, writeStore } from '../store.js';

export const getAudit = () => readStore('audit', []);
export function recordAudit(action, result, { actor = 'panel-admin', targetId } = {}) {
  // Never persist request bodies: they may contain private content or credentials.
  try {
    const entries = getAudit();
    entries.push({ id: randomUUID(), at: new Date().toISOString(), actor, action, result, ...(targetId ? { targetId } : {}) });
    writeStore('audit', entries.slice(-200));
  } catch (error) { console.error('[audit]', error.message); }
}
