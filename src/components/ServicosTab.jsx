import { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, MessageCircle, Sparkles, Users, Check, X } from 'lucide-react';
import { formatBRL, formatDateShortBR } from '../utils/reminders';

export default function ServicosTab({
  services,
  appointments,
  onSaveService,
  onDeleteService,
}) {
  const [subTab, setSubTab] = useState('servicos');
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [duration, setDuration] = useState('60');

  const clients = useMemo(() => {
    const map = new Map();
    appointments.forEach((apt) => {
      if (apt.status === 'cancelado') return;
      const key = apt.clientName.trim().toLowerCase();
      const existing = map.get(key) || {
        name: apt.clientName.trim(),
        phone: apt.clientPhone || '',
        visits: 0,
        totalSpent: 0,
        lastDate: apt.date,
      };
      existing.visits += 1;
      if (apt.status === 'pago') {
        existing.totalSpent += Number(apt.price) || 0;
      }
      if (!existing.phone && apt.clientPhone) existing.phone = apt.clientPhone;
      if (apt.date > existing.lastDate) existing.lastDate = apt.date;
      map.set(key, existing);
    });
    return Array.from(map.values()).sort((a, b) => b.visits - a.visits);
  }, [appointments]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setPrice('');
    setDuration('60');
    setShowForm(true);
  };

  const openEdit = (srv) => {
    setEditing(srv);
    setName(srv.name);
    setPrice(String(srv.price));
    setDuration(String(srv.duration));
    setShowForm(true);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const numericPrice = Number(String(price).replace(',', '.'));
    if (!name.trim() || Number.isNaN(numericPrice)) return;
    onSaveService({
      id: editing?.id,
      name: name.trim(),
      price: numericPrice,
      duration: Number(duration) || 60,
    });
    setShowForm(false);
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="grid grid-cols-2 gap-1.5 bg-white p-1.5 rounded-2xl border border-[#EFE8E3]">
        <button
          type="button"
          onClick={() => setSubTab('servicos')}
          className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'servicos'
              ? 'bg-[#B85D6E] text-white'
              : 'text-[#6E5F64]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Procedimentos ({services.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('clientes')}
          className={`h-9 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
            subTab === 'clientes'
              ? 'bg-[#B85D6E] text-white'
              : 'text-[#6E5F64]'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Clientes ({clients.length})</span>
        </button>
      </div>

      {subTab === 'servicos' ? (
        <>
          <button
            type="button"
            onClick={openNew}
            className="w-full h-11 rounded-2xl bg-[#B85D6E] text-white text-xs font-semibold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar procedimento</span>
          </button>

          <div className="space-y-2.5">
            {services.map((srv) => (
              <div
                key={srv.id}
                className="bg-white rounded-2xl p-3.5 border border-[#EFE8E3] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-sm text-[#2D2427]">{srv.name}</p>
                  <p className="text-xs text-[#9B8B90] mt-0.5">
                    {srv.duration} min ·{' '}
                    <span className="font-semibold text-[#B85D6E]">
                      {formatBRL(srv.price)}
                    </span>
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEdit(srv)}
                    className="w-9 h-9 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-[#6E5F64] flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteService(srv)}
                    className="w-9 h-9 rounded-xl bg-red-50 border border-red-100 text-red-500 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : clients.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 border border-[#EFE8E3] text-center">
          <p className="text-sm font-semibold text-[#2D2427]">
            Suas clientes aparecerão aqui
          </p>
          <p className="text-xs text-[#9B8B90] mt-1">
            Conforme você marca atendimentos na Agenda, a lista de clientes é montada automaticamente.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {clients.map((c) => {
            const digits = (c.phone || '').replace(/\D/g, '');
            const waUrl =
              digits.length >= 10
                ? `https://wa.me/${digits.startsWith('55') ? digits : `55${digits}`}`
                : null;
            return (
              <div
                key={c.name}
                className="bg-white rounded-2xl p-3.5 border border-[#EFE8E3] flex items-center justify-between gap-3"
              >
                <div>
                  <p className="font-bold text-sm text-[#2D2427]">{c.name}</p>
                  <p className="text-[11px] text-[#9B8B90] mt-0.5">
                    {c.visits} {c.visits === 1 ? 'atendimento' : 'atendimentos'} · Último:{' '}
                    {formatDateShortBR(c.lastDate)} · Pago: {formatBRL(c.totalSpent)}
                  </p>
                </div>
                {waUrl && (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0"
                    title="Chamar no WhatsApp"
                  >
                    <MessageCircle className="w-4 h-4" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end justify-center">
          <div className="w-full max-w-md bg-[#FAF7F5] rounded-t-3xl p-5 animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-[#2D2427]">
                {editing ? 'Editar Procedimento' : 'Novo Procedimento'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="w-8 h-8 rounded-full bg-white border border-[#EFE8E3] flex items-center justify-center text-[#6E5F64] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome do procedimento"
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6DCD6] text-sm"
                required
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Valor (R$)"
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6DCD6] text-sm font-semibold"
                  required
                />
                <select
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-white border border-[#E6DCD6] text-sm"
                >
                  <option value="30">30 min</option>
                  <option value="45">45 min</option>
                  <option value="60">1 hora</option>
                  <option value="90">1h 30min</option>
                  <option value="120">2 horas</option>
                </select>
              </div>
              <button
                type="submit"
                className="w-full h-12 rounded-2xl bg-[#B85D6E] text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Salvar procedimento</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
