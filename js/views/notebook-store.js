/** Entrades del quadern de laboratori (només al navegador). */
import { store, save } from '../state.js';

export function addNotebookEntry(data) {
  const e = {
    id: `q${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    date: new Date().toISOString().slice(0, 10),
    title: data.title || 'Pràctica', source: data.source || '',
    objective: '', hypothesis: '', material: '', observations: '', conclusions: '', calculations: '',
    ...data,
  };
  store.notebook.entries.unshift(e);
  save();
  return e;
}
