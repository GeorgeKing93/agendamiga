import { useState, useMemo } from 'react';
import {
  Plus,
  Calendar as CalendarIcon,
  CheckCircle2,
  MessageCircle,
  BellRing,
  Pencil,
  Trash2,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  addDaysISO,
  downloadAppointmentICS,
  formatBRL,
  formatDateFullBR,
  getGoogleCalendarUrl,
  getWeekdayShort,
  getWhatsAppUrl,
  todayISO,
} from '../utils/reminders';
import { PAYMENT_METHODS } from '../utils/storage';

const STATUS_BADGE = {
  agendado: { label: 'Agendado', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
  pago: { label: 'Pago', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  cancelado: { label: 'Cancelado', cls: 'bg-stone-100 text-stone-500 border-stone-200' },
};

export default function AgendaTab({
  profile,
  appointments,
  selectedDate,
  onSelectDate,
  onNewAppointment,
  onEditAppointment,
  onMarkPaid,
  onRestoreStatus,
  onDeleteAppointment,
}) {
  const [calendarMenuId, setCalendarMenuId] = useState(null);
  const today = todayISO();

  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDaysISO(today, i));
  }, [today]);

  const dayAppointments = useMemo(() => {
    return appointments
      .filter((a) => a.date === selectedDate)
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  }, [appointments, selectedDate]);

  const dayTotals = useMemo(() => {
    const active = dayAppointments.filter((a) => a.status !== 'cancelado');
    const paid = active
      .filter((a) => a.status === 'pago')
      .reduce((sum, a) => sum + (Number(a.price) || 0), 0);
    const pending = active
      .filter((a) => a.status === 'agendado')
      .reduce((sum, a) => sum + (Number(a.price) || 0), 0);
    return { count: active.length, paid, pending };
  }, [dayAppointments]);

  const getPaymentLabel = (id) =>
    PAYMENT_METHODS.find((p) => p.id === id)?.label || 'Pix';

  return (
    <div className="space-y-4 pb-24">
      {/* Seletor rápido de dias */}
      <div className="bg-white rounded-3xl p-3.5 border border-[#EFE8E3] shadow-xs">
        <div className="flex items-center justify-between mb-2.5 px-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#6E5F64] capitalize">
            {formatDateFullBR(selectedDate)}
          </span>
          <label className="relative inline-flex items-center gap-1.5 text-xs font-semibold text-[#B85D6E] bg-[#B85D6E]/10 px-2.5 py-1.5 rounded-xl cursor-pointer">
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>Outro dia</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onSelectDate(e.target.value)}
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {weekDays.map((iso) => {
            const isSelected = iso === selectedDate;
            const hasItems = appointments.some(
              (a) => a.date === iso && a.status !== 'cancelado'
            );
            const dayNum = iso.split('-')[2];
            return (
              <button
                key={iso}
                type="button"
                onClick={() => onSelectDate(iso)}
                className={`flex flex-col items-center py-2 rounded-2xl transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#B85D6E] text-white shadow-sm'
                    : 'bg-[#FAF7F5] text-[#2D2427] hover:bg-[#F3ECE7]'
                }`}
              >
                <span
                  className={`text-[10px] uppercase font-semibold ${
                    isSelected ? 'text-white/85' : 'text-[#9B8B90]'
                  }`}
                >
                  {iso === today ? 'Hoje' : getWeekdayShort(iso)}
                </span>
                <span className="text-sm font-bold mt-0.5">{dayNum}</span>
                <span
                  className={`w-1.5 h-1.5 rounded-full mt-1 ${
                    hasItems
                      ? isSelected
                        ? 'bg-white'
                        : 'bg-[#B85D6E]'
                      : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Resumo do dia */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="bg-white rounded-2xl p-3 border border-[#EFE8E3]">
          <p className="text-[11px] font-medium text-[#9B8B90]">Atendimentos</p>
          <p className="text-lg font-bold text-[#2D2427] mt-0.5">{dayTotals.count}</p>
        </div>
        <div className="bg-white rounded-2xl p-3 border border-[#EFE8E3]">
          <p className="text-[11px] font-medium text-[#9B8B90]">Recebido</p>
          <p className="text-base font-bold text-emerald-600 mt-0.5 truncate">
            {formatBRL(dayTotals.paid)}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-3 border border-[#EFE8E3]">
          <p className="text-[11px] font-medium text-[#9B8B90]">A receber</p>
          <p className="text-base font-bold text-amber-600 mt-0.5 truncate">
            {formatBRL(dayTotals.pending)}
          </p>
        </div>
      </div>

      {/* Lista de atendimentos */}
      {dayAppointments.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 border border-[#EFE8E3] text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#B85D6E]/10 text-[#B85D6E] flex items-center justify-center mx-auto mb-3">
            <Sparkles className="w-6 h-6" />
          </div>
          <p className="font-semibold text-[#2D2427]">Nenhum horário marcado</p>
          <p className="text-xs text-[#9B8B90] mt-1">
            Toque no botão + abaixo para agendar uma cliente em segundos.
          </p>
          <button
            type="button"
            onClick={onNewAppointment}
            className="mt-4 px-5 py-2.5 rounded-xl bg-[#B85D6E] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Marcar atendimento</span>
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {dayAppointments.map((apt) => {
            const badge = STATUS_BADGE[apt.status] || STATUS_BADGE.agendado;
            const showCalMenu = calendarMenuId === apt.id;
            return (
              <div
                key={apt.id}
                className={`bg-white rounded-3xl p-4 border border-[#EFE8E3] shadow-xs transition ${
                  apt.status === 'cancelado' ? 'opacity-60' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="px-3 py-2 rounded-2xl bg-[#FAF7F5] border border-[#EFE8E3] text-center min-w-[66px]">
                      <p className="text-sm font-bold text-[#2D2427]">{apt.time}</p>
                      <p className="text-[10px] text-[#9B8B90]">{apt.duration || 60} min</p>
                    </div>
                    <div>
                      <h3 className="font-bold text-[#2D2427] text-base leading-snug">
                        {apt.clientName}
                      </h3>
                      <p className="text-xs font-medium text-[#B85D6E]">
                        {apt.serviceName}
                      </p>
                      {apt.notes && (
                        <p className="text-[11px] text-[#9B8B90] mt-0.5">{apt.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block text-[10px] font-semibold px-2.5 py-0.5 rounded-full border ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                    <p className="text-sm font-bold text-[#2D2427] mt-1">
                      {formatBRL(apt.price)}
                    </p>
                    <p className="text-[10px] text-[#9B8B90]">
                      {getPaymentLabel(apt.paymentMethod)}
                    </p>
                  </div>
                </div>

                {/* Ações rápidas */}
                <div className="flex flex-wrap items-center gap-2 mt-3.5 pt-3 border-t border-[#F4EEEA]">
                  {apt.status === 'agendado' && (
                    <button
                      type="button"
                      onClick={() => onMarkPaid(apt.id)}
                      className="flex-1 min-w-[120px] h-9 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Receber / Pago</span>
                    </button>
                  )}

                  {apt.status === 'pago' && (
                    <button
                      type="button"
                      onClick={() => onRestoreStatus(apt.id)}
                      className="h-9 px-3 rounded-xl bg-[#FAF7F5] text-[#6E5F64] text-xs font-semibold flex items-center gap-1.5 border border-[#E6DCD6] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Voltar p/ Agendado</span>
                    </button>
                  )}

                  <a
                    href={getWhatsAppUrl(apt, profile)}
                    target="_blank"
                    rel="noreferrer"
                    className="h-9 px-3 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-1.5"
                    title="Enviar lembrete no WhatsApp"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>

                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMenuId(showCalMenu ? null : apt.id)
                    }
                    className="h-9 px-3 rounded-xl bg-[#FAF7F5] text-[#2D2427] border border-[#E6DCD6] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    title="Notificar na agenda do celular"
                  >
                    <BellRing className="w-3.5 h-3.5 text-[#B85D6E]" />
                    <span>Alarme</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditAppointment(apt)}
                    className="w-9 h-9 rounded-xl bg-[#FAF7F5] text-[#6E5F64] border border-[#E6DCD6] flex items-center justify-center cursor-pointer"
                    title="Editar"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteAppointment(apt)}
                    className="w-9 h-9 rounded-xl bg-red-50 text-red-600 border border-red-100 flex items-center justify-center cursor-pointer"
                    title="Excluir"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {showCalMenu && (
                  <div className="mt-2.5 p-2.5 rounded-2xl bg-[#FAF7F5] border border-[#EFE8E3] flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#6E5F64] font-medium">
                      Notificar no celular:
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          downloadAppointmentICS(apt, profile?.reminderMinutes || 30);
                          setCalendarMenuId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-[#2D2427] text-white text-[11px] font-semibold cursor-pointer"
                      >
                        Agenda do Celular (.ics)
                      </button>
                      <a
                        href={getGoogleCalendarUrl(apt)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => setCalendarMenuId(null)}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E6DCD6] text-[#2D2427] text-[11px] font-semibold"
                      >
                        Google Agenda
                      </a>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Botão flutuante para agendar */}
      <button
        type="button"
        onClick={onNewAppointment}
        aria-label="Novo agendamento"
        className="fixed bottom-22 right-4 sm:right-[calc(50%-210px)] z-30 w-14 h-14 rounded-2xl bg-[#B85D6E] hover:bg-[#A34D5E] active:scale-95 text-white shadow-xl shadow-[#B85D6E]/35 flex items-center justify-center transition cursor-pointer"
      >
        <Plus className="w-7 h-7" />
      </button>
    </div>
  );
}
