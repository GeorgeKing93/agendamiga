import { useState, useRef } from 'react';
import {
  Save,
  Download,
  Upload,
  Bell,
  Smartphone,
  CheckCircle2,
  MessageCircle,
  Pencil,
  RotateCcw,
} from 'lucide-react';
import {
  maskPhoneBR,
  requestNotificationPermission,
  DEFAULT_WHATS_MESSAGE,
  WHATS_MESSAGE_TOKENS,
  renderWhatsMessage,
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
  const [whatsMessage, setWhatsMessage] = useState(
    profile?.whatsMessage?.trim() || DEFAULT_WHATS_MESSAGE
  );
  const [editingWhats, setEditingWhats] = useState(false);
  const [whatsDraft, setWhatsDraft] = useState('');
  const [whatsError, setWhatsError] = useState('');
  const [whatsSavedMsg, setWhatsSavedMsg] = useState('');
  const [backupError, setBackupError] = useState('');
  const [pendingRestore, setPendingRestore] = useState(null);
  const [notifStatus, setNotifStatus] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );
  const fileInputRef = useRef(null);

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua);
  const isSafariIOS =
    isIOS && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
  const isInstalled =
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true);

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

  const openWhatsEditor = () => {
    setWhatsDraft(whatsMessage);
    setWhatsError('');
    setEditingWhats(true);
  };

  const insertWhatsToken = (token) => {
    setWhatsDraft((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${token}`);
  };

  const saveWhatsMessage = () => {
    const missing = WHATS_MESSAGE_TOKENS.filter(
      ({ token }) => !whatsDraft.includes(token)
    );
    if (!whatsDraft.trim()) {
      setWhatsError('A mensagem não pode ficar vazia.');
      return;
    }
    if (missing.length > 0) {
      setWhatsError(
        `Falta ${missing.map(({ token }) => token).join(', ')} na mensagem. As partes entre chaves são preenchidas automaticamente e não podem ser apagadas — toque nos botões acima para colocá-las de volta.`
      );
      return;
    }
    const value = whatsDraft.trim();
    setWhatsMessage(value);
    onUpdateProfile({ ...profile, whatsMessage: value });
    setEditingWhats(false);
    setWhatsError('');
    setWhatsSavedMsg('Mensagem do WhatsApp atualizada!');
    setTimeout(() => setWhatsSavedMsg(''), 3000);
  };

  const handleEnableNotif = async () => {
    const res = await requestNotificationPermission();
    setNotifStatus(res);
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupError('');
    setPendingRestore(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const restored = parsed?.data || parsed;
        const isValid =
          restored &&
          typeof restored === 'object' &&
          !Array.isArray(restored) &&
          restored.profile &&
          typeof restored.profile.name === 'string' &&
          restored.profile.name.trim().length > 0 &&
          Array.isArray(restored.appointments) &&
          Array.isArray(restored.transactions) &&
          Array.isArray(restored.services) &&
          (restored.clients === undefined || Array.isArray(restored.clients));

        if (!isValid) {
          setBackupError(
            'Arquivo inválido. Escolha um backup exportado por este aplicativo.'
          );
          return;
        }
        setPendingRestore(restored);
      } catch {
        setBackupError('Não foi possível ler este arquivo. Verifique se é um JSON de backup válido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const confirmRestore = () => {
    if (!pendingRestore) return;
    onRestoreBackup(pendingRestore);
    setPendingRestore(null);
    setBackupError('');
    setSavedMsg('Backup restaurado com sucesso!');
    setTimeout(() => setSavedMsg(''), 3500);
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

        <p className="text-[11px] text-[#6E5F64] leading-relaxed">
          O aviso aparece enquanto o app estiver aberto. Para ser lembrada com o app fechado, use o botão de agenda (.ics/Google Agenda) ao salvar o atendimento.
        </p>

        <div className="p-3 rounded-2xl bg-[#FAF7F5] border border-[#EFE8E3] flex items-start gap-2.5">
          <Smartphone className="w-4 h-4 text-[#B85D6E] shrink-0 mt-0.5" />
          <div className="text-[11px] text-[#6E5F64] leading-relaxed">
            {isInstalled ? (
              <>
                <strong className="text-[#2D2427]">App instalado ✓</strong>{' '}
                Você já está usando o aplicativo instalado neste aparelho.
              </>
            ) : isIOS && !isSafariIOS ? (
              <>
                <strong className="text-[#2D2427]">Como instalar no iPhone:</strong>{' '}
                pelo Chrome do iPhone não dá — a Apple só permite pelo{' '}
                <em>Safari</em>. Abra <em>agendamiga.netlify.app</em> no
                Safari, toque em <em>Compartilhar</em> (quadrado com seta) e
                em <em>"Adicionar à Tela de Início"</em>. Atenção: os dados
                ficam salvos neste navegador; para levar sua agenda, exporte
                o backup aqui embaixo e restaure no app instalado.
              </>
            ) : isIOS ? (
              <>
                <strong className="text-[#2D2427]">Como instalar no iPhone:</strong>{' '}
                toque em <em>Compartilhar</em> (quadrado com seta, embaixo) e
                em <em>"Adicionar à Tela de Início"</em>, depois em{' '}
                <em>Adicionar</em>. O ícone aparece na tela inicial como um
                aplicativo.
              </>
            ) : (
              <>
                <strong className="text-[#2D2427]">Como instalar como aplicativo:</strong>{' '}
                no Chrome (Android) toque nos 3 pontinhos e em{' '}
                <em>"Adicionar à tela inicial"</em>. No iPhone, abra no Safari
                e toque em <em>Compartilhar → Adicionar à Tela de Início</em>.
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mensagem do WhatsApp */}
      <div className="bg-white rounded-3xl p-4 border border-[#EFE8E3] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E5F64] flex items-center gap-1.5">
            <MessageCircle className="w-4 h-4 text-[#B85D6E]" />
            Mensagem do WhatsApp
          </h3>
          {!editingWhats && (
            <button
              type="button"
              onClick={openWhatsEditor}
              className="px-3 py-1.5 rounded-xl bg-[#B85D6E]/10 text-[#B85D6E] text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" /> Editar
            </button>
          )}
        </div>
        <p className="text-[11px] text-[#9B8B90] leading-relaxed">
          É o texto que vai pronto quando você toca em lembrar a cliente pelo
          WhatsApp. As partes entre chaves {'{ }'} são preenchidas
          automaticamente com os dados do atendimento.
        </p>

        {!editingWhats ? (
          <>
            <div className="p-3 rounded-2xl bg-[#FAF7F5] border border-[#EFE8E3] text-xs text-[#2D2427] leading-relaxed whitespace-pre-wrap break-words">
              {renderWhatsMessage(
                whatsMessage,
                {
                  clientName: 'Maria',
                  serviceName: 'Limpeza de pele',
                  date: '2026-12-20',
                  time: '14:00',
                },
                { ...profile, studioName: studioName || profile?.studioName, name: name || profile?.name }
              )}
            </div>
            <p className="text-[10px] text-[#9B8B90]">Exemplo de como a cliente recebe.</p>
            {whatsSavedMsg && (
              <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>{whatsSavedMsg}</span>
              </p>
            )}
          </>
        ) : (
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {WHATS_MESSAGE_TOKENS.map(({ token, label }) => (
                <button
                  key={token}
                  type="button"
                  onClick={() => insertWhatsToken(token)}
                  title={label}
                  className="px-2 py-1 rounded-lg bg-[#B85D6E]/10 text-[#B85D6E] text-[11px] font-semibold cursor-pointer"
                >
                  {token}
                </button>
              ))}
            </div>
            <textarea
              value={whatsDraft}
              onChange={(e) => setWhatsDraft(e.target.value)}
              rows={5}
              className="w-full px-3.5 py-3 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-sm leading-relaxed"
            />
            <p className="text-[11px] text-[#6E5F64] leading-relaxed">
              Edite o texto do seu jeito, mas <strong>não apague nem altere as
              partes entre chaves</strong> — é nelas que o app coloca o nome da
              cliente, o procedimento, a data, a hora e o estúdio.
            </p>
            {whatsError && (
              <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-100 px-3 py-2 rounded-xl">
                {whatsError}
              </p>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => { setEditingWhats(false); setWhatsError(''); }}
                className="h-10 rounded-xl bg-[#FAF7F5] border border-[#E6DCD6] text-[#2D2427] text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={saveWhatsMessage}
                className="h-10 rounded-xl bg-[#B85D6E] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Salvar mensagem
              </button>
            </div>
            <button
              type="button"
              onClick={() => { setWhatsDraft(DEFAULT_WHATS_MESSAGE); setWhatsError(''); }}
              className="w-full h-10 rounded-xl bg-[#B85D6E]/10 border border-[#B85D6E]/30 text-[#B85D6E] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Voltar ao texto padrão
            </button>
          </div>
        )}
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

        {backupError && (
          <p className="text-xs font-medium text-[#DC2626] bg-red-50 border border-red-100 px-3 py-2 rounded-xl">
            {backupError}
          </p>
        )}

        {pendingRestore && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5">
            <p className="text-xs font-semibold text-amber-950 leading-relaxed">
              Restaurar backup com {pendingRestore.appointments.length}{' '}
              {pendingRestore.appointments.length === 1 ? 'agendamento' : 'agendamentos'}
              {Array.isArray(pendingRestore.clients)
                ? `, ${pendingRestore.clients.length} ${pendingRestore.clients.length === 1 ? 'cliente' : 'clientes'}`
                : ''}{' '}
              e {pendingRestore.transactions.length}{' '}
              {pendingRestore.transactions.length === 1 ? 'lançamento' : 'lançamentos'}? Isso substitui os dados atuais deste aparelho.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="h-9 rounded-xl bg-white border border-amber-200 text-amber-900 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmRestore}
                className="h-9 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer"
              >
                Restaurar
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
