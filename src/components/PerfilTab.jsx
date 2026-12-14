import { useState, useRef } from 'react';
import {
  Save,
  Download,
  Upload,
  Bell,
  Smartphone,
  CheckCircle2,
} from 'lucide-react';
import {
  maskPhoneBR,
  requestNotificationPermission,
} from '../utils/reminders';
import { exportBackupJSON } from '../utils/storage';

export default function PerfilTab({
  profile,
  appData,
  onUpdateProfile,
  onRestoreBackup,
}) {
  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [studioName, setStudioName] = useState(profile?.studioName || '');
  const [reminderMinutes, setReminderMinutes] = useState(
    String(profile?.reminderMinutes ?? 30)
  );
  const [savedMsg, setSavedMsg] = useState('');
  const [notifStatus, setNotifStatus] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const fileInputRef = useRef(null);

  const handleSave = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onUpdateProfile({
      ...profile,
      name: name.trim(),
      phone: phone.trim(),
      studioName: studioName.trim(),
      reminderMinutes: Number(reminderMinutes) || 30,
    });
    setSavedMsg('Dados atualizados!');
    setTimeout(() => setSavedMsg(''), 2500);
  };

  const handleEnableNotif = async () => {
    const res = await requestNotificationPermission();
    setNotifStatus(res);
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const restored = parsed?.data || parsed;
        if (restored && (restored.appointments || restored.profile)) {
          onRestoreBackup(restored);
          setSavedMsg('Backup restaurado com sucesso!');
          setTimeout(() => setSavedMsg(''), 3000);
        }
      } catch {
        alert('Arquivo de backup inválido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Cadastro / Perfil */}
      <div className="bg-white rounded-3xl p-4 border border-[#EFE8E3]">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E5F64] mb-3">
          Seus dados
        </h3>
        <form onSubmit={handleSave} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
              Seu nome
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
              Celular / WhatsApp
            </label>
            <input
              type="tel"
              inputMode="numeric"
              value={phone}
              onChange={(e) => setPhone(maskPhoneBR(e.target.value))}
              className="w-full h-11 px-3.5 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
              Nome do salão / estúdio (opcional)
            </label>
            <input
              type="text"
              value={studioName}
              onChange={(e) => setStudioName(e.target.value)}
              placeholder="Deixe vazio para usar seu nome"
              className="w-full h-11 px-3.5 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6E5F64] mb-1">
              Antecedência do alarme na agenda
            </label>
            <select
              value={reminderMinutes}
              onChange={(e) => setReminderMinutes(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-sm"
            >
              <option value="15">15 minutos antes</option>
              <option value="30">30 minutos antes</option>
              <option value="60">1 hora antes</option>
            </select>
          </div>

          <button
            type="submit"
            className="w-full h-11 rounded-xl bg-[#B85D6E] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>Salvar alterações</span>
          </button>

          {savedMsg && (
            <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>{savedMsg}</span>
            </p>
          )}
        </form>
      </div>

      {/* Notificações & Instalar como App */}
      <div className="bg-white rounded-3xl p-4 border border-[#EFE8E3] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Bell className="w-4 h-4 text-[#B85D6E]" />
            <div>
              <p className="text-sm font-bold text-[#2D2427]">Notificações no navegador</p>
              <p className="text-[11px] text-[#9B8B90]">
                Status:{' '}
                {notifStatus === 'granted'
                  ? 'Ativadas'
                  : notifStatus === 'denied'
                  ? 'Bloqueadas'
                  : 'Não ativadas'}
              </p>
            </div>
          </div>
          {notifStatus !== 'granted' && notifStatus !== 'unsupported' && (
            <button
              type="button"
              onClick={handleEnableNotif}
              className="px-3 py-1.5 rounded-xl bg-[#B85D6E]/10 text-[#B85D6E] text-xs font-semibold cursor-pointer"
            >
              Ativar
            </button>
          )}
        </div>

        <div className="p-3 rounded-2xl bg-[#FAF7F5] border border-[#EFE8E3] flex items-start gap-2.5">
          <Smartphone className="w-4 h-4 text-[#B85D6E] shrink-0 mt-0.5" />
          <div className="text-[11px] text-[#6E5F64] leading-relaxed">
            <strong className="text-[#2D2427]">Como instalar como aplicativo:</strong> no Chrome (Android) toque nos 3 pontinhos e em{' '}
            <em>"Adicionar à tela inicial"</em>. No iPhone (Safari), toque em <em>Compartilhar → Adicionar à Tela de Início</em>.
          </div>
        </div>
      </div>

      {/* Backup */}
      <div className="bg-white rounded-3xl p-4 border border-[#EFE8E3] space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E5F64]">
          Backup dos seus dados
        </h3>
        <p className="text-[11px] text-[#9B8B90]">
          Tudo fica salvo no seu celular. Faça um backup de vez em quando se for trocar de aparelho.
        </p>
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => exportBackupJSON(appData)}
            className="h-10 rounded-xl bg-[#2D2427] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-10 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-[#2D2427] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Restaurar</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
