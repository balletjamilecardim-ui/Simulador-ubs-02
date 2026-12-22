import { useMemo } from 'react';
import type { UbsState } from '@/state/ubsState';
import { TOTAL_PHASES, attendedCaseIds, patientStatus, followSituationOf, SITUATION_META } from '@/state/ubsState';
import { CASES, getCase } from '@/gameData';
import { ClipboardCheck, ClipboardList, Users, UserRoundCheck, MapPin, Sparkles, NotebookText, AlertCircle, Stethoscope, Activity } from 'lucide-react';

const PHASE_NAMES = ['Fase 1 — Acolhimento', 'Fase 2 — Consultório', 'Fase 3 — Território', 'Fase 4 — Equipe', 'Fase 5 — Rede'];

interface Props {
  state: UbsState;
}

function StatCard({ icon: Icon, label, value, tone }: { icon: typeof Users; label: string; value: string | number; tone: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 shadow-sm">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${tone} text-white shadow-sm`}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="text-lg font-extrabold leading-tight text-slate-800 tabular-nums">{value}</p>
      </div>
    </div>
  );
}

const KIND_META: Record<string, { label: string; tone: string }> = {
  atendimento: { label: 'Atendimento', tone: 'bg-emerald-100 text-emerald-700' },
  visita: { label: 'Visita', tone: 'bg-sky-100 text-sky-700' },
  acao: { label: 'Ação coletiva', tone: 'bg-amber-100 text-amber-700' },
  registro: { label: 'Registro', tone: 'bg-slate-100 text-slate-600' },
  conquista: { label: 'Conquista', tone: 'bg-yellow-100 text-yellow-700' },
  pendente: { label: 'Pendência', tone: 'bg-rose-100 text-rose-700' },
};

export default function OverviewPanel({ state }: Props) {
  const attended = attendedCaseIds(state);
  const following = state.followUps.filter((id) => !attended.includes(id) === false);
  const openPendings = state.pendings.filter((p) => !p.resolved);
  const teamCount = state.teamHeard.length;

  const patients = useMemo(
    () =>
      CASES.map((c) => ({
        id: c.id,
        name: getCase(c.id).name,
        status: patientStatus(state, c.id),
      situation: followSituationOf(state, c.id),
      attended: attended.includes(c.id),
      })),
    [state],
  );

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
      {/* identificação da unidade e fase */}
      <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200 shadow-sm">
        <div className="bg-gradient-to-r from-teal-400 to-emerald-400 px-5 py-4 text-white">
          <h2 className="text-lg font-extrabold">{state.ubsName}</h2>
          <p className="text-xs font-semibold opacity-90">Painel inicial da unidade</p>
        </div>
        <div className="p-4">
          <div className="flex items-center gap-3 rounded-2xl bg-teal-50 p-3.5 ring-1 ring-teal-100">
            <Sparkles className="h-5 w-5 shrink-0 text-teal-600" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-extrabold text-teal-800">{PHASE_NAMES[state.phase - 1] ?? `Fase ${state.phase}`}</p>
                <p className="text-xs font-extrabold text-teal-600">
                  Fase {state.phase} de {TOTAL_PHASES}
                </p>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-teal-100">
                <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 transition-all" style={{ width: `${(state.phase / TOTAL_PHASES) * 100}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* indicadores simples alimentados pelo estado central */}
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3">
        <StatCard icon={Sparkles} label="Pontos de Cuidado" value={state.pc} tone="from-amber-300 to-yellow-400" />
        <StatCard icon={ClipboardCheck} label="Pacientes atendidos" value={attended.length} tone="from-emerald-400 to-teal-400" />
        <StatCard icon={UserRoundCheck} label="Em acompanhamento" value={state.followUps.length} tone="from-sky-400 to-blue-400" />
        <StatCard icon={AlertCircle} label="Pendências da unidade" value={openPendings.length} tone="from-rose-400 to-red-400" />
        <StatCard icon={Users} label="Profissionais ouvidos" value={`${teamCount}/3`} tone="from-teal-400 to-cyan-400" />
        <StatCard icon={MapPin} label="Visitas realizadas" value={state.visits.length} tone="from-indigo-400 to-blue-400" />
        <StatCard icon={ClipboardList} label="Tarefas da equipe em aberto" value={state.teamTasks.filter((t) => t.status !== 'concluída').length} tone="from-fuchsia-400 to-pink-400" />
      </div>

      {/* situação dos pacientes */}
      <div className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 shadow-sm">
        <p className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-teal-600">
          <Stethoscope className="h-4 w-4" /> Pacientes da unidade
        </p>
        <div className="space-y-1.5">
          {patients.map((p) => (
            <div key={p.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 ring-1 ring-slate-100">
              <span className="text-sm font-bold text-slate-700">{p.name}</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                  p.situation === 'regular' && p.attended
                    ? 'bg-emerald-100 text-emerald-700'
                    : SITUATION_META[p.situation].tone
                }`}
              >
                {p.attended ? SITUATION_META[p.situation].label : 'na fila'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* pendências */}
      <div className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 shadow-sm">
        <p className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-rose-500">
          <AlertCircle className="h-4 w-4" /> Pendências da unidade
        </p>
        {openPendings.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhuma pendência registrada até agora.</p>
        ) : (
          <div className="space-y-1.5">
            {openPendings.map((p) => (
              <div key={p.id} className="rounded-xl bg-rose-50 px-3.5 py-2 text-sm text-rose-900 ring-1 ring-rose-100">
                {p.text}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* diário de atividades */}
      <div className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 shadow-sm">
        <p className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-teal-600">
          <Activity className="h-4 w-4" /> Resumo das atividades
        </p>
        {state.log.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhuma atividade registrada ainda. Os atendimentos, visitas e ações aparecerão aqui.</p>
        ) : (
          <div className="space-y-1.5">
            {state.log
              .slice()
              .reverse()
              .slice(0, 12)
              .map((entry) => {
                const meta = KIND_META[entry.kind] ?? KIND_META.registro;
                return (
                  <div key={entry.id} className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3.5 py-2 ring-1 ring-slate-100">
                    <span className={`mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${meta.tone}`}>{meta.label}</span>
                    <span className="text-sm text-slate-600 leading-snug">{entry.text}</span>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      <p className="flex items-center gap-1.5 px-1 text-xs text-slate-400">
        <NotebookText className="h-3.5 w-3.5" /> Este painel é alimentado automaticamente pelo seu jogo. Realize atendimentos para vê-lo preencher.
      </p>
    </div>
  );
}
