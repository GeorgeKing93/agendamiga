export function formatBRL(value) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number(value) || 0);
}

export function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function addDaysISO(baseISO, days) {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const offset = dt.getTimezoneOffset() * 60000;
  return new Date(dt.getTime() - offset).toISOString().slice(0, 10);
}

export function formatDateShortBR(isoDate) {
  if (!isoDate) return '';
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}

export function formatDateFullBR(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
  });
}

export function getWeekdayShort(isoDate) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
}

export function maskPhoneBR(value) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export const WHATS_MESSAGE_TOKENS = [
  { token: '{cliente}', label: 'Nome da cliente' },
  { token: '{procedimento}', label: 'Procedimento' },
  { token: '{data}', label: 'Data' },
  { token: '{hora}', label: 'Hora' },
  { token: '{estudio}', label: 'Nome do estúdio' },
];

export const DEFAULT_WHATS_MESSAGE =
  'Olá {cliente}! Passando para lembrar do seu atendimento de *{procedimento}* no dia *{data}* às *{hora}* ({estudio}). Qualquer imprevisto me avise!';

export function renderWhatsMessage(template, appointment, profile) {
  const studio = profile?.studioName?.trim() || profile?.name || 'nosso estúdio';
  const values = {
    '{cliente}': appointment.clientName || '',
    '{procedimento}': appointment.serviceName || '',
    '{data}': formatDateShortBR(appointment.date),
    '{hora}': appointment.time || '',
    '{estudio}': studio,
  };
  return (template?.trim() || DEFAULT_WHATS_MESSAGE).replace(
    /\{cliente\}|\{procedimento\}|\{data\}|\{hora\}|\{estudio\}/g,
    (token) => values[token] ?? token
  );
}

export function getWhatsAppUrl(appointment, profile) {
  const digits = (appointment.clientPhone || '').replace(/\D/g, '');
  const phone = digits.startsWith('55') ? digits : `55${digits}`;
  const msg = renderWhatsMessage(profile?.whatsMessage, appointment, profile);
  const encoded = encodeURIComponent(msg);
  return digits.length >= 10
    ? `https://wa.me/${phone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

function toICSDateTime(isoDate, timeStr) {
  const [y, m, d] = isoDate.split('-');
  const [hh, mm] = (timeStr || '09:00').split(':');
  return `${y}${m}${d}T${hh}${mm}00`;
}

function addMinutesToTime(isoDate, timeStr, minutesToAdd) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  const dt = new Date(y, m - 1, d, hh, mm, 0);
  dt.setMinutes(dt.getMinutes() + (Number(minutesToAdd) || 60));
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
}

export function downloadAppointmentICS(appointment, reminderMinutes = 30) {
  const start = toICSDateTime(appointment.date, appointment.time);
  const end = addMinutesToTime(appointment.date, appointment.time, appointment.duration || 60);
  const summary = `${appointment.serviceName} - ${appointment.clientName}`;
  const description = `Cliente: ${appointment.clientName}\\nValor: ${formatBRL(appointment.price)}${appointment.clientPhone ? `\\nTel: ${appointment.clientPhone}` : ''}`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Minha Agenda Estetica//PT-BR',
    'BEGIN:VEVENT',
    `UID:${appointment.id}@agendaestetica`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    `TRIGGER:-PT${reminderMinutes}M`,
    'ACTION:DISPLAY',
    `DESCRIPTION:Atendimento em ${reminderMinutes} min: ${summary}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `atendimento-${appointment.date}-${appointment.time.replace(':', '')}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function getGoogleCalendarUrl(appointment) {
  const start = toICSDateTime(appointment.date, appointment.time);
  const end = addMinutesToTime(appointment.date, appointment.time, appointment.duration || 60);
  const text = encodeURIComponent(`${appointment.serviceName} - ${appointment.clientName}`);
  const details = encodeURIComponent(
    `Cliente: ${appointment.clientName}\nValor: ${formatBRL(appointment.price)}${appointment.clientPhone ? `\nWhatsApp: ${appointment.clientPhone}` : ''}`
  );
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&dates=${start}/${end}&details=${details}`;
}

export async function requestNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return await Notification.requestPermission();
}

export function getNextFullHour() {
  const now = new Date();
  const nextHour = now.getHours() + 1;
  if (nextHour >= 24) return '23:30';
  return `${String(nextHour).padStart(2, '0')}:00`;
}

export function getCurrentHHMM() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function timeToMinutes(hhmm) {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(totalMins) {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMins));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function findTimeConflict(appointments, { date, time, duration, ignoreId }) {
  const startA = timeToMinutes(time);
  const endA = startA + (Number(duration) || 60);

  return (
    appointments.find((apt) => {
      if (apt.status === 'cancelado') return false;
      if (ignoreId && apt.id === ignoreId) return false;
      if (apt.date !== date) return false;
      const startB = timeToMinutes(apt.time);
      const endB = startB + (Number(apt.duration) || 60);
      return startA < endB && startB < endA;
    }) || null
  );
}
