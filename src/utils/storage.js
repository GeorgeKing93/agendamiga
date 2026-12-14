import { migrateClientsFromAppointments } from './clients';

const STORAGE_KEY = 'agenda_estetica_data_v1';

export const DEFAULT_SERVICES = [
  { id: 'srv-1', name: 'Limpeza de Pele', price: 150, duration: 60 },
  { id: 'srv-2', name: 'Design de Sobrancelha', price: 55, duration: 30 },
  { id: 'srv-3', name: 'Extensão de Cílios', price: 180, duration: 90 },
  { id: 'srv-4', name: 'Drenagem Linfática', price: 130, duration: 60 },
  { id: 'srv-5', name: 'Massagem Relaxante', price: 140, duration: 60 },
  { id: 'srv-6', name: 'Peeling Facial', price: 160, duration: 45 },
];

export const PAYMENT_METHODS = [
  { id: 'pix', label: 'Pix' },
  { id: 'cartao', label: 'Cartão' },
  { id: 'dinheiro', label: 'Dinheiro' },
];

export const INITIAL_STATE = {
  profile: null,
  services: DEFAULT_SERVICES,
  clients: [],
  appointments: [],
  transactions: [],
};

export function loadAppData() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Estrutura inválida');
    }
    const appointments = Array.isArray(parsed.appointments) ? parsed.appointments : [];
    const clients = Array.isArray(parsed.clients)
      ? parsed.clients
      : migrateClientsFromAppointments(appointments);

    return {
      profile: parsed.profile ?? null,
      services: Array.isArray(parsed.services) && parsed.services.length > 0 ? parsed.services : DEFAULT_SERVICES,
      clients,
      appointments,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
  } catch {
    if (raw) {
      try {
        localStorage.setItem(`${STORAGE_KEY}_corrompido_${Date.now()}`, raw);
      } catch {
        // Ignora se não houver espaço para copiar o conteúdo corrompido
      }
    }
    return INITIAL_STATE;
  }
}

export function saveAppData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    console.error('Erro ao salvar dados localmente:', err);
    return false;
  }
}

export function generateId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function exportBackupJSON(data) {
  const payload = {
    app: 'Minha Agenda Estética',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `backup-agenda-estetica-${today}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
