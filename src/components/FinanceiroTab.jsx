import { useState, useMemo } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Clock,
  Plus,
  Trash2,
  X,
  Wallet,
  ChevronLeft,
  ChevronRight,
  CalendarCheck,
} from 'lucide-react';
import {
  addDaysISO,
  formatBRL,
  formatDateShortBR,
  todayISO,
} from '../utils/reminders';
import { PAYMENT_METHODS } from '../utils/storage';

const PERIODS = [
  { id: 'hoje', label: 'Hoje' },
  { id: 'semana', label: '7 dias' },
  { id: 'mes', label: 'Mês' },
  { id: 'ano', label: 'Ano' },
  { id: 'tudo', label: 'Tudo' },
];

function shiftMonth(ym, delta) {
  const [y, m] = ym.split('-').map(Number);
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

const MONTH_OPTIONS = [
  { value: '01', label: 'Janeiro' },
  { value: '02', label: 'Fevereiro' },
  { value: '03', label: 'Março' },
  { value: '04', label: 'Abril' },
  { value: '05', label: 'Maio' },
  { value: '06', label: 'Junho' },
  { value: '07', label: 'Julho' },
  { value: '08', label: 'Agosto' },
  { value: '09', label: 'Setembro' },
  { value: '10', label: 'Outubro' },
  { value: '11', label: 'Novembro' },
  { value: '12', label: 'Dezembro' },
];

export default function FinanceiroTab({
  appointments,
  transactions,
  onAddTransaction,
  onDeleteTransaction,
}) {
  const today = todayISO();
  const [period, setPeriod] = useState('mes');
  const [selectedMonth, setSelectedMonth] = useState(() => today.slice(0, 7));
  const [customMode, setCustomMode] = useState(null); // 'dia' | 'mes' | 'ano'
  const [customDay, setCustomDay] = useState(today);
  const [customMonth, setCustomMonth] = useState(() => today.slice(0, 7));
  const [customYear, setCustomYear] = useState(() => today.slice(0, 4));
  const [showModal, setShowModal] = useState(false);
  const [txType, setTxType] = useState('despesa');
  const [txDesc, setTxDesc] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDate, setTxDate] = useState(today);
  const [txPayment, setTxPayment] = useState('pix');

  const weekStart = addDaysISO(today, -6);

  const isInPeriod = (isoDate) => {
    if (!isoDate) return false;
    if (period === 'hoje') return isoDate === today;
    if (period === 'semana') return isoDate >= weekStart && isoDate <= today;
    if (period === 'mes') return isoDate.startsWith(selectedMonth);
    if (period === 'ano') return isoDate.startsWith(today.slice(0, 4));
    if (period === 'custom') {
      if (customMode === 'dia') return isoDate === customDay;
      if (customMode === 'mes') return isoDate.startsWith(customMonth);
      if (customMode === 'ano') return isoDate.startsWith(customYear);
      return true;
    }
    return true;
  };

  const summary = useMemo(() => {
    const paidApts = appointments.filter(
      (a) => a.status === 'pago' && isInPeriod(a.date)
    );
    const pendingApts = appointments.filter(
      (a) => a.status === 'agendado' && isInPeriod(a.date)
    );
    const periodTxs = transactions.filter((t) => isInPeriod(t.date));

    const aptIncome = paidApts.reduce((s, a) => s + (Number(a.price) || 0), 0);
    const extraIncome = periodTxs
      .filter((t) => t.type === 'receita')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);
    const totalReceived = aptIncome + extraIncome;

    const totalPending = pendingApts.reduce((s, a) => s + (Number(a.price) || 0), 0);
    const totalExpenses = periodTxs
      .filter((t) => t.type === 'despesa')
      .reduce((s, t) => s + (Number(t.amount) || 0), 0);

    const byMethod = { pix: 0, cartao: 0, dinheiro: 0 };
    paidApts.forEach((a) => {
      const m = a.paymentMethod || 'pix';
      byMethod[m] = (byMethod[m] || 0) + (Number(a.price) || 0);
    });
    periodTxs
      .filter((t) => t.type === 'receita')
      .forEach((t) => {
        const m = t.paymentMethod || 'pix';
        byMethod[m] = (byMethod[m] || 0) + (Number(t.amount) || 0);
      });

    const entries = [
      ...paidApts.map((a) => ({
        id: a.id,
        source: 'apt',
        type: 'receita',
        title: `${a.serviceName} · ${a.clientName}`,
        date: a.date,
        time: a.time,
        amount: Number(a.price) || 0,
        paymentMethod: a.paymentMethod || 'pix',
      })),
      ...periodTxs.map((t) => ({
        id: t.id,
        source: 'manual',
        type: t.type,
        title: t.description,
        date: t.date,
        time: '',
        amount: Number(t.amount) || 0,
        paymentMethod: t.paymentMethod || 'pix',
      })),
    ].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

    return {
      totalReceived,
      totalPending,
      totalExpenses,
      netProfit: totalReceived - totalExpenses,
      paidCount: paidApts.length,
      pendingCount: pendingApts.length,
      byMethod,
      entries,
    };
  }, [appointments, transactions, period, today, selectedMonth, weekStart, customMode, customDay, customMonth, customYear]);

  const handleSaveTx = (e) => {
    e.preventDefault();
    const val = Number(String(txAmount).replace(',', '.'));
    if (!txDesc.trim() || Number.isNaN(val) || val <= 0) return;
    onAddTransaction({
      type: txType,
      description: txDesc.trim(),
      amount: val,
      date: txDate,
      paymentMethod: txPayment,
    });
    setTxDesc('');
    setTxAmount('');
    setShowModal(false);
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Card principal Lucro */}
      <div className="sticky top-2 z-30 bg-[#2D2427] text-white rounded-3xl p-5 shadow-lg">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-white/70">Lucro líquido no período</span>
          <Wallet className="w-4 h-4 text-[#E6A4B0]" />
        </div>
        <p className="font-display text-3xl font-bold mt-1">
          {formatBRL(summary.netProfit)}
        </p>

        <div className="mt-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-medium text-white/90">
          <CalendarCheck className="w-3.5 h-3.5 text-[#E6A4B0]" />
          <span>
            {summary.paidCount}{' '}
            {summary.paidCount === 1 ? 'atendimento pago' : 'atendimentos pagos'}
            {summary.pendingCount > 0
              ? ` · ${summary.pendingCount} agendado(s)`
              : ''}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-white/10">
          <div>
            <p className="text-[11px] text-white/65 flex items-center gap-1">
              <TrendingUp className="w-3 h-3 text-emerald-400" />
              Recebido
            </p>
            <p className="text-sm font-bold text-emerald-300 mt-0.5">
              {formatBRL(summary.totalReceived)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/65 flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-300" />
              A receber
            </p>
            <p className="text-sm font-bold text-amber-200 mt-0.5">
              {formatBRL(summary.totalPending)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-white/65 flex items-center gap-1">
              <TrendingDown className="w-3 h-3 text-rose-400" />
              Despesas
            </p>
            <p className="text-sm font-bold text-rose-300 mt-0.5">
              {formatBRL(summary.totalExpenses)}
            </p>
          </div>
        </div>
      </div>

      {/* Filtro de período */}
      <div className="grid grid-cols-5 gap-1.5 bg-white p-1.5 rounded-2xl border border-[#EFE8E3]">
        {PERIODS.map((p) => {
          const active = period === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => { setPeriod(p.id); setCustomMode(null); }}
              className={`h-9 rounded-xl text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[#B85D6E] text-white shadow-xs'
                  : 'text-[#6E5F64] hover:bg-[#FAF7F5]'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Seletor de mês quando "Por mês" está ativo */}
      {period === 'mes' && (() => {
        const [selYear, selMonth] = selectedMonth.split('-');
        const currentYear = Number(today.slice(0, 4));
        const dataYears = [
          ...appointments.map((a) => Number(a.date?.slice(0, 4))),
          ...transactions.map((t) => Number(t.date?.slice(0, 4))),
        ].filter((y) => !Number.isNaN(y) && y > 2000);
        const startYear = Math.min(currentYear - 2, ...dataYears);
        const yearOptions = [];
        for (let y = startYear; y <= currentYear; y++) {
          yearOptions.push(String(y));
        }
        if (!yearOptions.includes(selYear)) {
          yearOptions.push(selYear);
          yearOptions.sort();
        }
        return (
          <div className="bg-white rounded-2xl p-2 border border-[#EFE8E3] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
              className="w-9 h-9 rounded-xl bg-[#FAF7F5] text-[#2D2427] flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex-1 grid grid-cols-2 gap-1.5">
              <select
                value={selMonth}
                onChange={(e) => setSelectedMonth(`${selYear}-${e.target.value}`)}
                aria-label="Selecionar mês"
                className="h-9 px-2.5 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-xs font-bold text-[#2D2427] focus:outline-none focus:border-[#B85D6E] cursor-pointer"
              >
                {MONTH_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={selYear}
                onChange={(e) => setSelectedMonth(`${e.target.value}-${selMonth}`)}
                aria-label="Selecionar ano"
                className="h-9 px-2.5 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-xs font-bold text-[#2D2427] focus:outline-none focus:border-[#B85D6E] cursor-pointer"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
              className="w-9 h-9 rounded-xl bg-[#FAF7F5] text-[#2D2427] flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Próximo mês"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        );
      })()}

      {/* Outra data: dia, mês ou ano específico */}
      <div className="bg-white rounded-2xl p-2 border border-[#EFE8E3]">
        <button
          type="button"
          onClick={() => setPeriod(period === 'custom' ? 'mes' : 'custom')}
          className={`w-full h-9 rounded-xl text-xs font-semibold cursor-pointer ${period === 'custom' ? 'bg-[#B85D6E] text-white' : 'bg-[#FAF7F5] text-[#6E5F64]'}`}
        >
          Outra data
        </button>
        {period === 'custom' && (
          <div className="mt-2 space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              {[['dia','Um dia'],['mes','Um mês'],['ano','Um ano']].map(([id,label]) => (
                <button key={id} type="button" onClick={() => setCustomMode(id)}
                  className={`h-9 rounded-xl text-xs font-semibold cursor-pointer ${customMode === id ? 'bg-[#2D2427] text-white' : 'bg-[#FAF7F5] text-[#6E5F64]'}`}>
                  {label}
                </button>
              ))}
            </div>
            {customMode === 'dia' && (
              <input type="date" value={customDay} onChange={(e) => setCustomDay(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-sm" />
            )}
            {customMode === 'mes' && (
              <input type="month" value={customMonth} onChange={(e) => setCustomMonth(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-sm" />
            )}
            {customMode === 'ano' && (
              <input type="number" min="2020" max="2100" value={customYear} onChange={(e) => setCustomYear(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-sm" />
            )}
          </div>
        )}
      </div>

      {/* Botão lançar gasto ou entrada extra */}
      <button
        type="button"
        onClick={() => setShowModal(true)}
        className="w-full h-12 rounded-2xl bg-[#B85D6E] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md active:scale-[0.99] cursor-pointer"
      >
        <Plus className="w-5 h-5" />
        <span>+ Lançar despesa ou entrada extra</span>
      </button>

      {/* Extrato */}
      <div className="bg-white rounded-3xl p-4 border border-[#EFE8E3]">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E5F64] mb-3">
          Movimentações ({summary.entries.length})
        </h3>
        {summary.entries.length === 0 ? (
          <p className="text-xs text-[#9B8B90] text-center py-5">
            Nenhum valor recebido ou lançado neste período ainda.
          </p>
        ) : (
          <div className="divide-y divide-[#F4EEEA]">
            {summary.entries.map((item) => (
              <div
                key={item.id}
                className="py-2.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#2D2427] truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[#9B8B90]">
                    {formatDateShortBR(item.date)}
                    {item.time ? ` · ${item.time}` : ''} ·{' '}
                    {PAYMENT_METHODS.find((p) => p.id === item.paymentMethod)?.label || 'Pix'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-sm font-bold ${
                      item.type === 'despesa' ? 'text-rose-600' : 'text-emerald-600'
                    }`}
                  >
                    {item.type === 'despesa' ? '- ' : '+ '}
                    {formatBRL(item.amount)}
                  </span>
                  {item.source === 'manual' && (
                    <button
                      type="button"
                      onClick={() => onDeleteTransaction(item)}
                      className="w-7 h-7 rounded-lg bg-red-50 text-red-500 flex items-center justify-center cursor-pointer"
                      title="Excluir lançamento"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recebimentos por forma de pagamento */}
      <div className="bg-white rounded-3xl p-4 border border-[#EFE8E3]">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E5F64] mb-3">
          Recebido por forma de pagamento
        </h3>
        <div className="space-y-2.5">
          {PAYMENT_METHODS.map((pm) => {
            const val = summary.byMethod[pm.id] || 0;
            const pct =
              summary.totalReceived > 0
                ? Math.round((val / summary.totalReceived) * 100)
                : 0;
            return (
              <div key={pm.id}>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-semibold text-[#2D2427]">{pm.label}</span>
                  <span className="font-bold text-[#2D2427]">
                    {formatBRL(val)}{' '}
                    <span className="text-[#9B8B90] font-normal">({pct}%)</span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#FAF7F5] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#B85D6E] transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Lançamento */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end justify-center">
          <div className="w-full max-w-md bg-[#FAF7F5] rounded-t-3xl p-5 animate-slide-up">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-bold text-[#2D2427]">
                Novo Lançamento
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-full bg-white border border-[#EFE8E3] flex items-center justify-center text-[#6E5F64] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTx} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTxType('despesa')}
                  className={`h-10 rounded-xl text-xs font-semibold border cursor-pointer ${
                    txType === 'despesa'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-[#6E5F64] border-[#E6DCD6]'
                  }`}
                >
                  Despesa (Saída)
                </button>
                <button
                  type="button"
                  onClick={() => setTxType('receita')}
                  className={`h-10 rounded-xl text-xs font-semibold border cursor-pointer ${
                    txType === 'receita'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-[#6E5F64] border-[#E6DCD6]'
                  }`}
                >
                  Entrada Extra
                </button>
              </div>

              <input
                type="text"
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
                placeholder={
                  txType === 'despesa'
                    ? 'Ex: Compra de cremes / descartáveis'
                    : 'Ex: Venda de produto home care'
                }
                className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6DCD6] text-sm"
                required
              />

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="Valor R$"
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E6DCD6] text-sm font-semibold"
                  required
                />
                <input
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-white border border-[#E6DCD6] text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setTxPayment(pm.id)}
                    className={`h-9 rounded-xl text-xs font-semibold border cursor-pointer ${
                      txPayment === pm.id
                        ? 'bg-[#2D2427] text-white border-[#2D2427]'
                        : 'bg-white text-[#6E5F64] border-[#E6DCD6]'
                    }`}
                  >
                    {pm.label}
                  </button>
                ))}
              </div>

              <button
                type="submit"
                className="w-full h-12 rounded-2xl bg-[#B85D6E] text-white font-semibold text-sm cursor-pointer"
              >
                Salvar lançamento
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
