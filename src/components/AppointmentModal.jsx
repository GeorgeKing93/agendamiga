import { useState, useEffect, useRef } from 'react';
import { X, Calendar, Clock, User, Phone, DollarSign, Check, AlertTriangle, ChevronDown } from 'lucide-react';
import { PAYMENT_METHODS } from '../utils/storage';
import {
  findTimeConflict,
  getCurrentHHMM,
  getNextFullHour,
  maskPhoneBR,
  minutesToTime,
  timeToMinutes,
  todayISO,
} from '../utils/reminders';

export default function AppointmentModal({
  isOpen,
  onClose,
  onSave,
  services,
  appointments = [],
  existingClients,
  initialDate,
  editingAppointment,
}) {
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [serviceName, setServiceName] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('60');
  const [date, setDate] = useState(initialDate || todayISO());
  const [time, setTime] = useState('09:00');
  const [paymentMethod, setPaymentMethod] = useState('pix');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [pendingWarnings, setPendingWarnings] = useState([]);
  const [showClientList, setShowClientList] = useState(false);
  const [showServiceList, setShowServiceList] = useState(false);
  const serviceDropdownRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    if (editingAppointment) {
      setClientName(editingAppointment.clientName || '');
      setClientPhone(editingAppointment.clientPhone || '');
      setServiceId(editingAppointment.serviceId || '');
      setServiceName(editingAppointment.serviceName || '');
      setPrice(String(editingAppointment.price ?? ''));
      setDuration(String(editingAppointment.duration ?? 60));
      setDate(editingAppointment.date || todayISO());
      setTime(editingAppointment.time || getNextFullHour());
      setPaymentMethod(editingAppointment.paymentMethod || 'pix');
      setNotes(editingAppointment.notes || '');
    } else {
      const firstService = services[0];
      setClientName('');
      setClientPhone('');
      setServiceId(firstService?.id || '');
      setServiceName(firstService?.name || '');
      setPrice(firstService ? String(firstService.price) : '');
      setDuration(firstService ? String(firstService.duration) : '60');
      setDate(initialDate || todayISO());
      setTime(getNextFullHour());
      setPaymentMethod('pix');
      setNotes('');
    }
    setError('');
    setPendingWarnings([]);
    setShowClientList(false);
    setShowServiceList(false);
  }, [isOpen, editingAppointment, initialDate, services]);

  useEffect(() => {
    if (!showServiceList) return;
    const handlePointerDownOutside = (event) => {
      if (
        serviceDropdownRef.current &&
        !serviceDropdownRef.current.contains(event.target)
      ) {
        setShowServiceList(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDownOutside);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside);
    };
  }, [showServiceList]);

  if (!isOpen) return null;

  const selectedService = services.find(
    (srv) => srv.id === serviceId && srv.name === serviceName
  );

  const handleSelectService = (srv) => {
    setServiceId(srv.id);
    setServiceName(srv.name);
    setPrice(String(srv.price));
    setDuration(String(srv.duration));
    setPendingWarnings([]);
    setShowServiceList(false);
  };

  const handleClientNameChange = (val) => {
    setClientName(val);
    setError('');
    const matched = existingClients.find(
      (c) => c.name.toLowerCase() === val.trim().toLowerCase()
    );
    if (matched?.phone && !clientPhone) {
      setClientPhone(matched.phone);
    }
  };

  const normalizeText = (txt) =>
    String(txt || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const filteredClients = (existingClients || [])
    .filter((c) => {
      const q = normalizeText(clientName);
      if (!q) return true;
      return normalizeText(c.name).includes(q);
    })
    .sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const handleSelectClient = (client) => {
    setClientName(client.name);
    setClientPhone(client.phone ? maskPhoneBR(client.phone) : '');
    setError('');
    setShowClientList(false);
  };

  const commitSave = (numericPrice) => {
    onSave({
      ...(editingAppointment || {}),
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim(),
      serviceId,
      serviceName: serviceName.trim(),
      price: numericPrice,
      duration: Number(duration) || 60,
      date,
      time,
      paymentMethod,
      notes: notes.trim(),
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!clientName.trim()) {
      setError('Informe o nome da cliente.');
      return;
    }
    if (!serviceName.trim()) {
      setError('Escolha ou digite o procedimento.');
      return;
    }
    const numericPrice = Number(String(price).replace(',', '.'));
    if (Number.isNaN(numericPrice) || numericPrice < 0) {
      setError('Informe um valor válido.');
      return;
    }

    const today = todayISO();
    if (!date || date < today) {
      setError('Não é possível agendar em uma data passada.');
      setPendingWarnings([]);
      return;
    }

    const warnings = [];
    if (date === today && time < getCurrentHHMM()) {
      warnings.push(`O horário ${time} de hoje já passou.`);
    }

    const conflict = findTimeConflict(appointments, {
      date,
      time,
      duration: Number(duration) || 60,
      ignoreId: editingAppointment?.id,
    });
    if (conflict) {
      const endStr = minutesToTime(
        timeToMinutes(conflict.time) + (Number(conflict.duration) || 60)
      );
      warnings.push(
        `Conflito de horário com ${conflict.clientName} (${conflict.time}–${endStr}).`
      );
    }

    if (warnings.length > 0) {
      setPendingWarnings(warnings);
      return;
    }

    commitSave(numericPrice);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end justify-center">
      <div className="w-full max-w-md bg-[#FAF7F5] rounded-t-3xl max-h-[92dvh] flex flex-col animate-slide-up shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-[#EFE8E3]">
          <h2 className="font-display text-xl font-bold text-[#2D2427]">
            {editingAppointment ? 'Editar Atendimento' : 'Novo Atendimento'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white border border-[#EFE8E3] flex items-center justify-center text-[#6E5F64] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {/* Cliente */}
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
                Nome da cliente *
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#9B8B90] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => {
                    handleClientNameChange(e.target.value);
                    setShowClientList(true);
                  }}
                  onFocus={() => setShowClientList(true)}
                  onBlur={() =>
                    setTimeout(() => setShowClientList(false), 150)
                  }
                  placeholder="Ex: Maria Clara"
                  autoComplete="off"
                  className="w-full h-11 pl-10 pr-10 rounded-xl bg-white border border-[#E6DCD6] text-sm focus:outline-none focus:border-[#B85D6E]"
                />
                {(existingClients || []).length > 0 && (
                  <button
                    type="button"
                    aria-label="Ver clientes cadastradas"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      setShowClientList((v) => !v);
                    }}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg text-[#9B8B90] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${showClientList ? 'rotate-180' : ''}`}
                    />
                  </button>
                )}
                {showClientList && filteredClients.length > 0 && (
                  <div className="absolute z-20 left-0 right-0 mt-1.5 max-h-52 overflow-y-auto rounded-xl bg-white border border-[#E6DCD6] shadow-lg">
                    {filteredClients.map((c) => (
                      <button
                        key={c.id || c.name}
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelectClient(c);
                        }}
                        className="w-full text-left px-3.5 py-2.5 hover:bg-[#FAF7F5] cursor-pointer border-b border-[#F3ECE8] last:border-b-0"
                      >
                        <span className="block text-sm font-semibold text-[#2D2427]">
                          {c.name}
                        </span>
                        <span className="block text-[11px] text-[#9B8B90]">
                          {c.phone || 'Sem WhatsApp cadastrado'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {(existingClients || []).length > 0 && (
                <p className="text-[11px] text-[#9B8B90] mt-1">
                  Toque na setinha ou comece a digitar para escolher uma
                  cliente já cadastrada — o WhatsApp vem junto.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
                WhatsApp da cliente (opcional, para lembrete)
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-[#9B8B90] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="tel"
                  inputMode="numeric"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(maskPhoneBR(e.target.value))}
                  placeholder="(11) 99999-9999"
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-white border border-[#E6DCD6] text-sm focus:outline-none focus:border-[#B85D6E]"
                />
              </div>
            </div>
          </div>

          {/* Procedimento */}
          <div>
            <label className="block text-xs font-semibold text-[#6E5F64] mb-1.5">
              Procedimento *
            </label>
            <div className="relative" ref={serviceDropdownRef}>
              <button
                type="button"
                aria-expanded={showServiceList}
                aria-haspopup="listbox"
                onClick={() => setShowServiceList((v) => !v)}
                className={`w-full h-11 px-3.5 rounded-xl bg-white border text-sm flex items-center justify-between gap-2 cursor-pointer transition ${
                  showServiceList ? 'border-[#B85D6E]' : 'border-[#E6DCD6]'
                }`}
              >
                <span
                  className={`truncate ${
                    selectedService
                      ? 'text-[#2D2427] font-medium'
                      : 'text-[#9B8B90]'
                  }`}
                >
                  {selectedService
                    ? `${selectedService.name} · R$ ${selectedService.price}`
                    : 'Selecione o procedimento'}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#9B8B90] shrink-0 transition-transform ${
                    showServiceList ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showServiceList && (
                <div
                  role="listbox"
                  className="absolute z-20 left-0 right-0 mt-1.5 max-h-52 overflow-y-auto rounded-xl bg-white border border-[#E6DCD6] shadow-lg"
                >
                  {services.length === 0 ? (
                    <p className="px-3.5 py-3 text-xs text-[#9B8B90]">
                      Nenhum procedimento cadastrado.
                    </p>
                  ) : (
                    services.map((srv) => {
                      const active =
                        serviceId === srv.id && serviceName === srv.name;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => handleSelectService(srv)}
                          className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer border-b border-[#F3ECE8] last:border-b-0 transition ${
                            active ? 'bg-[#FAF7F5]' : 'hover:bg-[#FAF7F5]'
                          }`}
                        >
                          <div className="min-w-0">
                            <span
                              className={`block text-sm font-semibold truncate ${
                                active ? 'text-[#B85D6E]' : 'text-[#2D2427]'
                              }`}
                            >
                              {srv.name}
                            </span>
                            <span className="block text-[11px] text-[#9B8B90]">
                              R$ {srv.price} · {srv.duration} min
                            </span>
                          </div>
                          {active && (
                            <Check className="w-4 h-4 text-[#B85D6E] shrink-0" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
            <input
              type="text"
              value={serviceName}
              onChange={(e) => {
                setServiceName(e.target.value);
                setServiceId('');
              }}
              placeholder="Ou digite outro procedimento"
              className="w-full h-10 px-3.5 mt-2 rounded-xl bg-white border border-[#E6DCD6] text-sm focus:outline-none focus:border-[#B85D6E]"
            />
          </div>

          {/* Data e Hora */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
                Data
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-[#9B8B90] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setError('');
                    setPendingWarnings([]);
                  }}
                  className="w-full h-11 pl-9 pr-2.5 rounded-xl bg-white border border-[#E6DCD6] text-sm focus:outline-none focus:border-[#B85D6E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
                Horário
              </label>
              <div className="relative">
                <Clock className="w-4 h-4 text-[#9B8B90] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="time"
                  value={time}
                  onChange={(e) => {
                    setTime(e.target.value);
                    setError('');
                    setPendingWarnings([]);
                  }}
                  className="w-full h-11 pl-9 pr-2.5 rounded-xl bg-white border border-[#E6DCD6] text-sm focus:outline-none focus:border-[#B85D6E]"
                />
              </div>
            </div>
          </div>

          {/* Valor e Duração */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
                Valor (R$)
              </label>
              <div className="relative">
                <DollarSign className="w-4 h-4 text-[#9B8B90] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0,00"
                  className="w-full h-11 pl-9 pr-3 rounded-xl bg-white border border-[#E6DCD6] text-sm font-semibold focus:outline-none focus:border-[#B85D6E]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
                Duração (min)
              </label>
              <select
                value={duration}
                onChange={(e) => {
                  setDuration(e.target.value);
                  setPendingWarnings([]);
                }}
                className="w-full h-11 px-3 rounded-xl bg-white border border-[#E6DCD6] text-sm focus:outline-none focus:border-[#B85D6E]"
              >
                <option value="30">30 min</option>
                <option value="45">45 min</option>
                <option value="60">1 hora</option>
                <option value="90">1h 30min</option>
                <option value="120">2 horas</option>
              </select>
            </div>
          </div>

          {/* Forma de Pagamento */}
          <div>
            <label className="block text-xs font-semibold text-[#6E5F64] mb-1.5">
              Forma de pagamento prevista
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const active = paymentMethod === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`h-10 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      active
                        ? 'bg-[#2D2427] text-white border-[#2D2427]'
                        : 'bg-white text-[#6E5F64] border-[#E6DCD6]'
                    }`}
                  >
                    {pm.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
              Observação (opcional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex: pele sensível, retorno..."
              className="w-full h-10 px-3.5 rounded-xl bg-white border border-[#E6DCD6] text-sm focus:outline-none focus:border-[#B85D6E]"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-100 px-3 py-2 rounded-xl">
              {error}
            </p>
          )}

          {pendingWarnings.length > 0 ? (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3.5 space-y-3">
              <div className="flex items-start gap-2 text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  {pendingWarnings.map((w, idx) => (
                    <p key={idx} className="font-semibold">
                      {w}
                    </p>
                  ))}
                  <p className="text-amber-800">Salvar mesmo assim?</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPendingWarnings([])}
                  className="h-10 rounded-xl bg-white border border-amber-200 text-amber-900 text-xs font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    commitSave(Number(String(price).replace(',', '.')))
                  }
                  className="h-10 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Salvar mesmo assim
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-1 pb-4">
              <button
                type="submit"
                className="w-full h-12 rounded-2xl bg-[#B85D6E] hover:bg-[#A34D5E] text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#B85D6E]/20 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>{editingAppointment ? 'Salvar alterações' : 'Confirmar agendamento'}</span>
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
