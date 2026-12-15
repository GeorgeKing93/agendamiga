import { useState, useEffect, useMemo, useRef } from 'react';
import {
  CalendarDays,
  Wallet,
  Sparkles,
  UserCircle2,
  BellRing,
  X,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import {
  loadAppData,
  saveAppData,
  generateId,
  DEFAULT_SERVICES,
} from './utils/storage';
import {
  todayISO,
  formatBRL,
  formatDateShortBR,
  downloadAppointmentICS,
  getGoogleCalendarUrl,
} from './utils/reminders';
import {
  migrateClientsFromAppointments,
  upsertClientFromAppointment,
} from './utils/clients';
import Onboarding from './components/Onboarding';
import AgendaTab from './components/AgendaTab';
import FinanceiroTab from './components/FinanceiroTab';
import ServicosTab from './components/ServicosTab';
import PerfilTab from './components/PerfilTab';
import AppointmentModal from './components/AppointmentModal';
import ConfirmDialog from './components/ConfirmDialog';

const TABS = [
  { id: 'agenda', label: 'Agenda', icon: CalendarDays },
  { id: 'financeiro', label: 'Financeiro', icon: Wallet },
  { id: 'servicos', label: 'Serviços', icon: Sparkles },
  { id: 'perfil', label: 'Perfil', icon: UserCircle2 },
];

export default function App() {
  const [data, setData] = useState(() => loadAppData());
  const [activeTab, setActiveTab] = useState('agenda');
  const [selectedDate, setSelectedDate] = useState(() => todayISO());
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState(null);
  const [toast, setToast] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [saveError, setSaveError] = useState(false);
  const notifiedIdsRef = useRef(new Set());

  useEffect(() => {
    if (!toast) return;
    const ms = toast.aptForAlarm ? 12000 : toast.onUndo ? 6000 : 3500;
    const timer = setTimeout(() => {
      setToast((curr) => (curr?.id === toast.id ? null : curr));
    }, ms);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const ok = saveAppData(data);
    setSaveError(!ok);
  }, [data]);

  // Lembrete via Web Notification enquanto o app estiver aberto
  useEffect(() => {
    if (!data.profile) return;
    const checkReminders = () => {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
        return;
      }
      const today = todayISO();
      const now = new Date();
      const leadMs = (data.profile.reminderMinutes || 30) * 60 * 1000;

      data.appointments.forEach((apt) => {
        if (apt.status !== 'agendado' || apt.date !== today) return;
        if (notifiedIdsRef.current.has(apt.id)) return;

        const [hh, mm] = (apt.time || '09:00').split(':').map(Number);
        const aptTime = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          hh,
          mm,
          0
        );
        const diff = aptTime.getTime() - now.getTime();
        if (diff > 0 && diff <= leadMs) {
          notifiedIdsRef.current.add(apt.id);
          const title = `Atendimento em breve (${apt.time})`;
          const options = {
            body: `${apt.clientName} · ${apt.serviceName}`,
            icon: '/icon.svg',
          };
          try {
            if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
              navigator.serviceWorker.ready
                .then((reg) => reg.showNotification(title, options))
                .catch(() => {});
            } else {
              new Notification(title, options);
            }
          } catch {
            // Alguns navegadores mobile não permitem new Notification() direto
          }
        }
      });
    };

    checkReminders();
    const timer = setInterval(checkReminders, 30000);
    return () => clearInterval(timer);
  }, [data.appointments, data.profile]);

  const existingClients = useMemo(() => {
    return data.clients.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone || '',
    }));
  }, [data.clients]);

  if (!data.profile) {
    return (
      <Onboarding
        onComplete={(profile) =>
          setData((prev) => ({
            ...prev,
            profile,
          }))
        }
      />
    );
  }

  const headerTitle =
    data.profile.studioName?.trim() || `Olá, ${data.profile.name.split(' ')[0]}`;

  const handleSaveAppointment = (aptPayload) => {
    if (aptPayload.id) {
      const updatedAptForAlarm = { ...aptPayload };
      setData((prev) => {
        const { clients: nextClients, clientId } = upsertClientFromAppointment(
          prev.clients,
          {
            clientName: aptPayload.clientName,
            clientPhone: aptPayload.clientPhone,
          }
        );
        const updatedApt = {
          ...aptPayload,
          clientId: clientId || aptPayload.clientId || null,
        };
        return {
          ...prev,
          clients: nextClients,
          appointments: prev.appointments.map((a) =>
            a.id === aptPayload.id ? updatedApt : a
          ),
        };
      });
      setToast({
        id: generateId('toast'),
        message: 'Agendamento atualizado!',
        aptForAlarm: updatedAptForAlarm,
      });
    } else {
      const createdId = generateId('apt');
      const createdAptForAlarm = {
        ...aptPayload,
        id: createdId,
        status: 'agendado',
      };
      setData((prev) => {
        const { clients: nextClients, clientId } = upsertClientFromAppointment(
          prev.clients,
          {
            clientName: aptPayload.clientName,
            clientPhone: aptPayload.clientPhone,
          }
        );
        const savedRecord = {
          ...aptPayload,
          id: createdId,
          clientId,
          status: 'agendado',
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          clients: nextClients,
          appointments: [...prev.appointments, savedRecord],
        };
      });
      setToast({
        id: generateId('toast'),
        message: 'Agendamento salvo!',
        aptForAlarm: createdAptForAlarm,
      });
    }
    setSelectedDate(aptPayload.date);
    setModalOpen(false);
    setEditingAppointment(null);
  };

  const handleMarkPaid = (id) => {
    setData((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === id
          ? { ...a, status: 'pago', paidAt: new Date().toISOString() }
          : a
      ),
    }));
    setToast({
      id: generateId('toast'),
      message: 'Atendimento marcado como pago!',
    });
  };

  const handleRestoreStatus = (id) => {
    setData((prev) => ({
      ...prev,
      appointments: prev.appointments.map((a) =>
        a.id === id ? { ...a, status: 'agendado', paidAt: null } : a
      ),
    }));
    setToast({
      id: generateId('toast'),
      message: 'Atendimento voltou para agendado.',
    });
  };

  const handleDeleteAppointment = (apt) => {
    setConfirmDialog({
      title: 'Excluir agendamento?',
      description: `${apt.clientName} · ${apt.serviceName} em ${formatDateShortBR(apt.date)} às ${apt.time}.`,
      onConfirm: () => {
        setData((prev) => ({
          ...prev,
          appointments: prev.appointments.filter((a) => a.id !== apt.id),
        }));
        setConfirmDialog(null);
        setToast({
          id: generateId('toast'),
          message: `Agendamento de ${apt.clientName} excluído.`,
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              appointments: prev.appointments.some((a) => a.id === apt.id)
                ? prev.appointments
                : [...prev.appointments, apt],
            }));
            setToast({
              id: generateId('toast'),
              message: 'Agendamento restaurado!',
            });
          },
        });
      },
    });
  };

  const handleAddTransaction = (tx) => {
    setData((prev) => ({
      ...prev,
      transactions: [
        ...prev.transactions,
        { ...tx, id: generateId('tx'), createdAt: new Date().toISOString() },
      ],
    }));
    setToast({
      id: generateId('toast'),
      message: tx.type === 'despesa' ? 'Despesa lançada!' : 'Entrada lançada!',
    });
  };

  const handleDeleteTransaction = (item) => {
    setConfirmDialog({
      title: 'Excluir lançamento?',
      description: `${item.title} (${formatBRL(item.amount)}) em ${formatDateShortBR(item.date)}.`,
      onConfirm: () => {
        const deletedId = item.id;
        let removedTx = null;
        setData((prev) => {
          removedTx = prev.transactions.find((t) => t.id === deletedId) || null;
          return {
            ...prev,
            transactions: prev.transactions.filter((t) => t.id !== deletedId),
          };
        });
        setConfirmDialog(null);
        setToast({
          id: generateId('toast'),
          message: 'Lançamento excluído.',
          onUndo: () => {
            if (!removedTx) return;
            setData((prev) => ({
              ...prev,
              transactions: prev.transactions.some((t) => t.id === removedTx.id)
                ? prev.transactions
                : [...prev.transactions, removedTx],
            }));
            setToast({
              id: generateId('toast'),
              message: 'Lançamento restaurado!',
            });
          },
        });
      },
    });
  };

  const handleSaveService = (srv) => {
    setData((prev) => {
      if (srv.id) {
        return {
          ...prev,
          services: prev.services.map((s) => (s.id === srv.id ? srv : s)),
        };
      }
      return {
        ...prev,
        services: [...prev.services, { ...srv, id: generateId('srv') }],
      };
    });
    setToast({
      id: generateId('toast'),
      message: srv.id ? 'Procedimento atualizado!' : 'Procedimento adicionado!',
    });
  };

  const handleUpdateClient = (clientId, { name, phone }) => {
    setData((prev) => ({
      ...prev,
      clients: prev.clients.map((c) =>
        c.id === clientId
          ? { ...c, name, phone, updatedAt: new Date().toISOString() }
          : c
      ),
      appointments: prev.appointments.map((a) =>
        a.clientId === clientId
          ? { ...a, clientName: name, clientPhone: phone }
          : a
      ),
    }));
    setToast({
      id: generateId('toast'),
      message: 'Cliente atualizada!',
    });
  };

  const handleDeleteClient = (client, stats) => {
    const hasApts = stats?.totalLinked > 0;
    setConfirmDialog({
      title: 'Excluir cliente?',
      description: hasApts
        ? `${client.name} possui ${stats.totalLinked} ${stats.totalLinked === 1 ? 'agendamento' : 'agendamentos'} na Agenda. Os agendamentos e o financeiro serão mantidos; apenas o contato será removido da lista de Clientes.`
        : `Remover o contato de ${client.name} da lista de Clientes?`,
      onConfirm: () => {
        setData((prev) => ({
          ...prev,
          clients: prev.clients.filter((c) => c.id !== client.id),
        }));
        setConfirmDialog(null);
        setToast({
          id: generateId('toast'),
          message: `Cliente "${client.name}" excluída.`,
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              clients: prev.clients.some((c) => c.id === client.id)
                ? prev.clients
                : [...prev.clients, client],
            }));
            setToast({
              id: generateId('toast'),
              message: 'Cliente restaurada!',
            });
          },
        });
      },
    });
  };

  const handleDeleteService = (srv) => {
    setConfirmDialog({
      title: 'Excluir procedimento?',
      description: `${srv.name} (${formatBRL(srv.price)} · ${srv.duration} min).`,
      onConfirm: () => {
        setData((prev) => ({
          ...prev,
          services: prev.services.filter((s) => s.id !== srv.id),
        }));
        setConfirmDialog(null);
        setToast({
          id: generateId('toast'),
          message: `Procedimento "${srv.name}" excluído.`,
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              services: prev.services.some((s) => s.id === srv.id)
                ? prev.services
                : [...prev.services, srv],
            }));
            setToast({
              id: generateId('toast'),
              message: 'Procedimento restaurado!',
            });
          },
        });
      },
    });
  };

  return (
    <div className="min-h-dvh bg-[#FAF7F5] max-w-md mx-auto flex flex-col relative">
      {/* Cabeçalho */}
      <header className="sticky top-0 z-20 bg-[#FAF7F5]/90 backdrop-blur-md px-5 pt-4 pb-3 border-b border-[#EFE8E3]/80">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#B85D6E]">
              {activeTab === 'agenda' && 'Sua Agenda'}
              {activeTab === 'financeiro' && 'Controle Financeiro'}
              {activeTab === 'servicos' && 'Serviços & Clientes'}
              {activeTab === 'perfil' && 'Configurações'}
            </p>
            <h1 className="font-display text-xl font-bold text-[#2D2427] leading-tight">
              {headerTitle}
            </h1>
          </div>
          <div className="w-10 h-10 rounded-2xl bg-[#B85D6E]/12 text-[#B85D6E] font-display font-bold text-lg flex items-center justify-center">
            {data.profile.name.charAt(0).toUpperCase()}
          </div>
        </div>
      </header>

      {/* Alerta visível se falhar ao salvar no aparelho */}
      {saveError && (
        <div
          role="alert"
          className="mx-4 mt-3 p-3 rounded-2xl bg-red-600 text-white text-xs font-semibold shadow-lg"
        >
          Não consegui salvar neste aparelho. Exporte um backup na aba Perfil.
        </div>
      )}

      {/* Aviso temporário de feedback + ações rápidas */}
      {toast && (
        <div
          role="status"
          className="mx-4 mt-3 p-3 rounded-2xl bg-[#2D2427] text-white shadow-lg animate-slide-up"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {toast.aptForAlarm ? (
                <BellRing className="w-4 h-4 text-[#E6A4B0] shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <p className="text-xs font-medium truncate">{toast.message}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {toast.onUndo && (
                <button
                  type="button"
                  onClick={toast.onUndo}
                  className="px-2.5 py-1 rounded-lg bg-[#B85D6E] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Desfazer</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                className="text-white/60 hover:text-white cursor-pointer"
                aria-label="Fechar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {toast.aptForAlarm && (
            <>
              <p className="text-[11px] text-white/80 mt-2 leading-snug">
                Quer ser lembrada mesmo com o app fechado? Adicione este
                atendimento à agenda do celular:
              </p>
              <div className="flex gap-2 mt-2">
              <button
                type="button"
                onClick={() => {
                  downloadAppointmentICS(
                    toast.aptForAlarm,
                    data.profile.reminderMinutes || 30
                  );
                  setToast(null);
                }}
                className="flex-1 h-8 rounded-xl bg-[#B85D6E] text-white text-[11px] font-semibold cursor-pointer"
              >
                Baixar p/ Agenda (.ics)
              </button>
              <a
                href={getGoogleCalendarUrl(toast.aptForAlarm)}
                target="_blank"
                rel="noreferrer"
                onClick={() => setToast(null)}
                className="flex-1 h-8 rounded-xl bg-white/15 text-white text-[11px] font-semibold flex items-center justify-center"
              >
                Google Agenda
              </a>
              </div>
            </>
          )}
        </div>
      )}

      {/* Conteúdo principal */}
      <main className="flex-1 px-4 pt-4">
        {activeTab === 'agenda' && (
          <AgendaTab
            profile={data.profile}
            appointments={data.appointments}
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            onNewAppointment={() => {
              setEditingAppointment(null);
              setModalOpen(true);
            }}
            onEditAppointment={(apt) => {
              setEditingAppointment(apt);
              setModalOpen(true);
            }}
            onMarkPaid={handleMarkPaid}
            onRestoreStatus={handleRestoreStatus}
            onDeleteAppointment={handleDeleteAppointment}
          />
        )}

        {activeTab === 'financeiro' && (
          <FinanceiroTab
            appointments={data.appointments}
            transactions={data.transactions}
            onAddTransaction={handleAddTransaction}
            onDeleteTransaction={handleDeleteTransaction}
          />
        )}

        {activeTab === 'servicos' && (
          <ServicosTab
            services={data.services}
            clients={data.clients}
            appointments={data.appointments}
            onSaveService={handleSaveService}
            onDeleteService={handleDeleteService}
            onDeleteClient={handleDeleteClient}
            onUpdateClient={handleUpdateClient}
          />
        )}

        {activeTab === 'perfil' && (
          <PerfilTab
            profile={data.profile}
            appData={data}
            onUpdateProfile={(profile) =>
              setData((prev) => ({ ...prev, profile }))
            }
            onRestoreBackup={(restored) => {
              const restoredAppointments = Array.isArray(restored.appointments)
                ? restored.appointments
                : [];
              const restoredClients = Array.isArray(restored.clients)
                ? restored.clients
                : migrateClientsFromAppointments(restoredAppointments);
              setData({
                profile: restored.profile || data.profile,
                services:
                  Array.isArray(restored.services) && restored.services.length > 0
                    ? restored.services
                    : DEFAULT_SERVICES,
                clients: restoredClients,
                appointments: restoredAppointments,
                transactions: Array.isArray(restored.transactions)
                  ? restored.transactions
                  : [],
              });
            }}
          />
        )}
      </main>

      {/* Barra inferior mobile */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 flex justify-center pointer-events-none">
        <div className="w-full max-w-md bg-white/95 backdrop-blur-md border-t border-[#EFE8E3] px-2 py-2 grid grid-cols-4 gap-1 pointer-events-auto pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition cursor-pointer ${
                  active ? 'text-[#B85D6E] bg-[#B85D6E]/8' : 'text-[#9B8B90]'
                }`}
              >
                <Icon className="w-5 h-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="text-[11px] font-semibold mt-0.5">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modal de agendamento */}
      <AppointmentModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingAppointment(null);
        }}
        onSave={handleSaveAppointment}
        services={data.services}
        appointments={data.appointments}
        existingClients={existingClients}
        initialDate={selectedDate}
        editingAppointment={editingAppointment}
      />

      <ConfirmDialog
        isOpen={Boolean(confirmDialog)}
        title={confirmDialog?.title}
        description={confirmDialog?.description}
        onCancel={() => setConfirmDialog(null)}
        onConfirm={() => confirmDialog?.onConfirm?.()}
      />
    </div>
  );
}
