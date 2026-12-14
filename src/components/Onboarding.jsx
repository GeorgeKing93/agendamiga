import { useState } from 'react';
import { Sparkles, ArrowRight, Bell } from 'lucide-react';
import { maskPhoneBR, requestNotificationPermission } from '../utils/reminders';

export default function Onboarding({ onComplete }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [studioName, setStudioName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Digite seu nome para começar.');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Digite um WhatsApp/celular válido com DDD.');
      return;
    }

    await requestNotificationPermission().catch(() => {});

    onComplete({
      name: name.trim(),
      phone: phone.trim(),
      studioName: studioName.trim(),
      reminderMinutes: 30,
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F5] flex flex-col justify-between px-5 py-8 max-w-md mx-auto">
      <div className="mt-4">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#B85D6E]/10 text-[#B85D6E] text-xs font-semibold mb-5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>100% gratuito · Sem mensalidade</span>
        </div>

        <h1 className="font-display text-3xl font-bold text-[#2D2427] leading-tight">
          Sua agenda e seu caixa, juntos no celular.
        </h1>
        <p className="text-sm text-[#6E5F64] mt-2.5 leading-relaxed">
          Configure seus dados uma única vez e comece a marcar seus atendimentos em segundos.
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6E5F64] mb-1.5">
              Seu nome *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="Ex: Ana Paula"
              className="w-full h-12 px-4 rounded-2xl bg-white border border-[#E6DCD6] text-[#2D2427] placeholder:text-[#B3A4A9] focus:outline-none focus:border-[#B85D6E] focus:ring-2 focus:ring-[#B85D6E]/15 transition"
              autoFocus
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#6E5F64] mb-1.5">
              Seu celular / WhatsApp *
            </label>
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => {
                setPhone(maskPhoneBR(e.target.value));
                setError('');
              }}
              placeholder="(11) 99999-9999"
              className="w-full h-12 px-4 rounded-2xl bg-white border border-[#E6DCD6] text-[#2D2427] placeholder:text-[#B3A4A9] focus:outline-none focus:border-[#B85D6E] focus:ring-2 focus:ring-[#B85D6E]/15 transition"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#6E5F64]">
                Nome do salão ou estúdio
              </label>
              <span className="text-[11px] text-[#9B8B90]">Opcional</span>
            </div>
            <input
              type="text"
              value={studioName}
              onChange={(e) => setStudioName(e.target.value)}
              placeholder="Se atender com seu nome, pode deixar vazio"
              className="w-full h-12 px-4 rounded-2xl bg-white border border-[#E6DCD6] text-[#2D2427] placeholder:text-[#B3A4A9] focus:outline-none focus:border-[#B85D6E] focus:ring-2 focus:ring-[#B85D6E]/15 transition"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-100 px-3.5 py-2.5 rounded-xl">
              {error}
            </p>
          )}

          <div className="flex items-start gap-2.5 bg-white/80 border border-[#EFE8E3] rounded-2xl p-3.5 text-xs text-[#6E5F64]">
            <Bell className="w-4 h-4 text-[#B85D6E] shrink-0 mt-0.5" />
            <span>
              Seus dados ficam salvos direto no seu celular. Você também pode enviar cada horário para o alarme da agenda do telefone com 1 toque.
            </span>
          </div>

          <button
            type="submit"
            className="w-full h-13 mt-2 rounded-2xl bg-[#B85D6E] hover:bg-[#A34D5E] active:scale-[0.99] text-white font-semibold text-base flex items-center justify-center gap-2 shadow-lg shadow-[#B85D6E]/25 transition cursor-pointer"
          >
            <span>Começar agora</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </form>
      </div>

      <p className="text-center text-[11px] text-[#9B8B90] mt-6">
        Você pode alterar esses dados depois na aba Perfil.
      </p>
    </div>
  );
}
