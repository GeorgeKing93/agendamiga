export function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length >= 12 && digits.startsWith('55')) {
    return digits.slice(2);
  }
  return digits;
}

export function normalizeName(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function makeClientId(seedIndex = 0) {
  return `cli-${Date.now()}-${seedIndex}-${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Deriva clientes únicos a partir de agendamentos (migração idempotente para dados ou backups antigos).
 * Deduplica por WhatsApp normalizado quando disponível (>= 8 dígitos); caso contrário por nome normalizado.
 */
export function migrateClientsFromAppointments(appointments = []) {
  const result = [];
  const byPhone = new Map();
  const byName = new Map();

  appointments.forEach((apt, idx) => {
    const cleanName = String(apt.clientName || '').trim();
    if (!cleanName) return;
    const cleanPhone = String(apt.clientPhone || '').trim();
    const normPhone = normalizePhone(cleanPhone);
    const normName = normalizeName(cleanName);
    const ts = apt.createdAt || new Date().toISOString();

    if (normPhone.length >= 8) {
      const existing = byPhone.get(normPhone);
      if (existing) {
        existing.name = cleanName;
        existing.phone = cleanPhone;
        existing.updatedAt = ts;
        return;
      }
      // Se já existia sem telefone com mesmo nome, enriquece com o telefone
      const namelessPhoneMatch = byName.get(normName);
      if (namelessPhoneMatch && normalizePhone(namelessPhoneMatch.phone).length < 8) {
        namelessPhoneMatch.phone = cleanPhone;
        namelessPhoneMatch.updatedAt = ts;
        byPhone.set(normPhone, namelessPhoneMatch);
        return;
      }
      const created = {
        id: makeClientId(idx),
        name: cleanName,
        phone: cleanPhone,
        createdAt: ts,
        updatedAt: ts,
      };
      result.push(created);
      byPhone.set(normPhone, created);
      if (!byName.has(normName)) byName.set(normName, created);
    } else {
      const existing = byName.get(normName);
      if (existing) {
        existing.updatedAt = ts;
        return;
      }
      const created = {
        id: makeClientId(idx),
        name: cleanName,
        phone: '',
        createdAt: ts,
        updatedAt: ts,
      };
      result.push(created);
      byName.set(normName, created);
    }
  });

  return result;
}

/**
 * Cria ou atualiza o cadastro da cliente ao salvar um agendamento.
 * Preserva registros existentes em caso de ambiguidade (múltiplas correspondências).
 */
export function upsertClientFromAppointment(clients = [], { clientName, clientPhone }) {
  const cleanName = String(clientName || '').trim();
  const cleanPhone = String(clientPhone || '').trim();
  if (!cleanName) return { clients, clientId: null };

  const normPhone = normalizePhone(cleanPhone);
  const normName = normalizeName(cleanName);
  const now = new Date().toISOString();

  if (normPhone.length >= 8) {
    const phoneMatches = clients.filter(
      (c) => normalizePhone(c.phone) === normPhone
    );

    if (phoneMatches.length === 1) {
      const target = phoneMatches[0];
      const updated = clients.map((c) =>
        c.id === target.id
          ? { ...c, name: cleanName, phone: cleanPhone, updatedAt: now }
          : c
      );
      return { clients: updated, clientId: target.id };
    }

    if (phoneMatches.length > 1) {
      // Ambiguidade real: preserva todos os registros sem sobrescrever nem apagar
      return { clients, clientId: phoneMatches[0].id };
    }

    // Sem match por telefone: verifica se existe exatamente 1 cliente com mesmo nome e sem telefone
    const nameNoPhoneMatches = clients.filter(
      (c) =>
        normalizeName(c.name) === normName &&
        normalizePhone(c.phone).length < 8
    );
    if (nameNoPhoneMatches.length === 1) {
      const target = nameNoPhoneMatches[0];
      const updated = clients.map((c) =>
        c.id === target.id
          ? { ...c, name: cleanName, phone: cleanPhone, updatedAt: now }
          : c
      );
      return { clients: updated, clientId: target.id };
    }

    const created = {
      id: makeClientId(),
      name: cleanName,
      phone: cleanPhone,
      createdAt: now,
      updatedAt: now,
    };
    return { clients: [...clients, created], clientId: created.id };
  }

  // Sem telefone informado: busca por nome normalizado
  const nameMatches = clients.filter((c) => normalizeName(c.name) === normName);
  if (nameMatches.length === 1) {
    const target = nameMatches[0];
    const updated = clients.map((c) =>
      c.id === target.id ? { ...c, updatedAt: now } : c
    );
    return { clients: updated, clientId: target.id };
  }

  if (nameMatches.length > 1) {
    return { clients, clientId: nameMatches[0].id };
  }

  const created = {
    id: makeClientId(),
    name: cleanName,
    phone: '',
    createdAt: now,
    updatedAt: now,
  };
  return { clients: [...clients, created], clientId: created.id };
}

export function appointmentBelongsToClient(apt, client) {
  if (apt.clientId && client.id && apt.clientId === client.id) return true;
  const cPhone = normalizePhone(client.phone);
  const aPhone = normalizePhone(apt.clientPhone);
  if (cPhone.length >= 8 && aPhone.length >= 8) {
    return cPhone === aPhone;
  }
  return normalizeName(apt.clientName) === normalizeName(client.name);
}

export function getClientAppointmentStats(client, appointments = []) {
  let visits = 0;
  let totalSpent = 0;
  let lastDate = '';
  let totalLinked = 0;

  appointments.forEach((apt) => {
    if (!appointmentBelongsToClient(apt, client)) return;
    totalLinked += 1;
    if (apt.status === 'cancelado') return;
    visits += 1;
    if (apt.status === 'pago') {
      totalSpent += Number(apt.price) || 0;
    }
    if (!lastDate || apt.date > lastDate) {
      lastDate = apt.date;
    }
  });

  return { visits, totalSpent, lastDate, totalLinked };
}
