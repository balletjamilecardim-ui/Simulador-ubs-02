import { useEffect, useState } from 'react';
import type { NpcId } from '@/types';
import type { UbsState } from '@/state/ubsState';
import type { CaseCriteria, CaseSummary } from '@/RecordModal';
import { useUbsState } from '@/state/useUbsState';
import {
  CHRONIC_CASES, logEntry, uid, professionalOf, resetUbsState, attendedCaseIds,
  awardTeamwork, TEAMWORK_MEDAL, teamworkMedalInfo,
} from '@/state/ubsState';
import { getCase } from '@/gameData';
import { Stethoscope, Users, UserRoundCheck, MapPin, Sparkles, NotebookText, Award, LogOut, UserRound, RotateCcw } from 'lucide-react';
import GameScreen from '@/GameScreen';
import OverviewPanel from '@/panels/OverviewPanel';
import { TeamPanel, FollowUpPanel, TerritoryPanel, CollectiveActionsPanel, RecordsPanel, ProgressPanel } from '@/panels/AreaPanels';

// Mensagem exibida após consultar as mensagens dos três profissionais (enfermeira, ACS e dentista)
const TEAMWORK_CONGRATS = 'Você provou que o médico da família brilha muito mais quando joga em time. Parabéns por estar construindo vínculos!';

function TeamworkCongrats({ state }: { state: UbsState }) {
  const [dismissed, setDismissed] = useState(false);
  const heardAll = (['enfermeira', 'acs', 'dentista'] as const).every((n) => state.teamHeard.includes(n));
  useEffect(() => {
    if (!heardAll) setDismissed(false);
  }, [heardAll]);
  if (!heardAll || dismissed) return null;
  return (
    <div className="mx-auto w-full max-w-6xl px-3 pt-3">
      <div className="flex items-start justify-between gap-3 rounded-2xl bg-emerald-50 p-4 ring-2 ring-emerald-300 shadow-sm">
        <p className="text-sm font-bold text-emerald-900 leading-relaxed">{TEAMWORK_CONGRATS}</p>
        <button
          onClick={() => setDismissed(true)}
          aria-label="Fechar mensagem"
          className="shrink-0 rounded-full bg-emerald-200/70 px-2.5 py-1 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-200"
        >
          OK
        </button>
      </div>
    </div>
  );
}

type AreaId = 'atendimentos' | 'equipe' | 'vinculo' | 'territorio' | 'coletivas' | 'registros' | 'progressao' | 'resumo';

const AREAS: { id: AreaId; label: string; icon: typeof Users }[] = [
  { id: 'atendimentos', label: 'Atendimentos', icon: Stethoscope },
  { id: 'equipe', label: 'Equipe de saúde', icon: Users },
  { id: 'vinculo', label: 'Vínculo e acompanhamento', icon: UserRoundCheck },
  { id: 'territorio', label: 'Território e visitas', icon: MapPin },
  { id: 'coletivas', label: 'Ações coletivas', icon: Sparkles },
  { id: 'registros', label: 'Registros', icon: NotebookText },
  { id: 'progressao', label: 'Progressão e conquistas', icon: Award },
];

interface Props {
  doctor: { name: string; gender: 'm' | 'f' };
  onExit: () => void;
  userKey: string;
}

export default function GameShell({ doctor, onExit, userKey }: Props) {
  const [area, setArea] = useState<AreaId>('atendimentos');
  const [state, update] = useUbsState();
  const [confirmReset, setConfirmReset] = useState(false);

  const resetProfile = () => {
    update(() => resetUbsState(userKey));
    setConfirmReset(false);
  };

  // consultou os três profissionais dentro do prontuário? (uma única vez por caso)
  const heardAllForCase = (prev: UbsState, caseId: string) =>
    (['enfermeira', 'acs', 'dentista'] as const).every((n) => prev.teamHeard.includes(n));

  const handleCaseFinished = (caseId: string, score: number, susConfirmed: boolean, criteria: CaseCriteria, summary: CaseSummary) => {
    const kase = getCase(caseId);
    const patientName = kase.name;
    const now = new Date().toISOString();
    const heardAll = heardAllForCase(state, caseId);
    update((prev) => {
      // medalha Trabalho em Equipe: consultar os três profissionais ao concluir um caso
      let next: UbsState = prev;
      if (heardAll) {
        const award = awardTeamwork(next, `heard-all:${caseId}`, TEAMWORK_MEDAL.heardPoints);
        next = award.state;
      }
      const log = [...prev.log];
      const pendings = [...prev.pendings];
      const teamTasks = [...prev.teamTasks];

      // necessidades de retorno (crônicos ou casos com followUp definido)
      const needsFollowUp = (CHRONIC_CASES.has(caseId) || kase.needsReturn === true) && !prev.followUps.includes(caseId);
      if (needsFollowUp && kase.followUp) {
        pendings.unshift({ id: uid(), text: `Retorno de ${patientName.split(' ')[0]}: ${kase.followUp}`, resolved: false, at: now });
        log.unshift(logEntry('pendente', `Necessidade de retorno registrada para ${patientName.split(' ')[0]}.`));
      }

      // tarefas para outros profissionais (respeitando atribuições; sem duplicar as já realizadas)
      const existing = new Set(prev.teamTasks.map((t) => `${t.caseId}|${t.text}`));
      for (const t of kase.teamTasks ?? []) {
        if (existing.has(`${caseId}|${t.task}`)) continue;
        teamTasks.unshift({ id: uid(), caseId, patientName, professional: t.professional, text: t.task, complex: t.complex, status: 'pendente', at: now });
        log.unshift(logEntry('registro', `Tarefa para ${professionalOf(t.professional).role}: ${t.task}.`));
      }

      log.unshift(logEntry('atendimento', `${patientName}: atendimento concluído com pontuação ${score}/100.`));

      // demanda de visita domiciliar identificada na consulta (sem cadastro manual)
      let visitDemands = [...next.visitDemands];
      if (kase.homeVisitReason) {
        const hasEquivalent = visitDemands.some((d) => d.caseId === caseId && d.reason === kase.homeVisitReason && d.status !== 'realizada');
        if (!hasEquivalent) {
          visitDemands.unshift({
            id: uid(),
            caseId,
            patientName,
            reason: kase.homeVisitReason,
            origin: 'consulta',
            status: 'pendente',
            at: now,
          });
          log.unshift(logEntry('pendente', `Necessidade de visita domiciliar identificada na consulta de ${patientName.split(' ')[0]}: ${kase.homeVisitReason}`));
        }
      }

      return {
        ...next,
        // PC conforme a qualidade das decisões (até 5 por atendimento impecável)
        pc: next.pc + Math.round(score / 20),
        attendances: [
          { id: uid(), caseId, patientName, score, susConfirmed, criteria, problem: summary.problem, diagnosis: summary.diagnosis, conduct: summary.conduct, at: now },
          ...next.attendances,
        ],
        followUps: needsFollowUp ? [...next.followUps, caseId] : next.followUps,
        teamTasks,
        visitDemands,
        pendings,
        log,
      };
    });
  };

  const pendingTeamTasks = state.teamTasks.filter((t) => t.status !== 'concluída').length;

  const handleTeamHeard = (npc: NpcId) => {
    update((prev) =>
      prev.teamHeard.includes(npc) ? prev : { ...prev, teamHeard: [...prev.teamHeard, npc] },
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-sky-100 via-teal-50 to-emerald-50">
      <header className="bg-white/85 px-3 py-2.5 text-slate-700 shadow-md shadow-slate-200/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-x-4 gap-y-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-inner">
              <UserRound className="h-5 w-5" />
            </div>
            <button onClick={() => setArea('resumo')} className="min-w-0 text-left" title="Abrir painel inicial da UBS">
              <p className="truncate text-sm font-extrabold text-slate-800">{doctor.name}</p>
              <p className="truncate text-xs font-semibold text-teal-600 hover:text-teal-700">{state.ubsName} — painel da unidade</p>
            </button>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-extrabold text-amber-700 ring-1 ring-amber-200">{state.pc} PC</span>
            <button
              onClick={() => setConfirmReset((v) => !v)}
              title="Reiniciar perfil desta conta"
              aria-label="Reiniciar perfil"
              className="rounded-2xl bg-slate-100 p-2.5 text-slate-500 shadow-sm transition hover:bg-amber-100 hover:text-amber-600"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button onClick={onExit} aria-label="Encerrar plantão" className="rounded-2xl bg-slate-100 hover:bg-red-100 hover:text-red-500 text-slate-500 p-2.5 transition shadow-sm">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* navegação principal: 7 áreas */}
      <nav className="sticky top-0 z-40 bg-white border-b-2 border-slate-100 shadow-sm">
        <div className="mx-auto flex max-w-6xl overflow-x-auto">
          {AREAS.map((a) => {
            const Icon = a.icon;
            const active = area === a.id;
            const badge = a.id === 'equipe' && pendingTeamTasks > 0 ? pendingTeamTasks : null;
            return (
              <button
                key={a.id}
                onClick={() => setArea(a.id)}
                className={`relative flex min-w-fit flex-1 items-center justify-center gap-1.5 px-3 py-2.5 text-[11px] md:text-sm font-bold transition ${
                  active ? 'text-teal-600 bg-teal-50 border-b-4 border-teal-400' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <span className="relative">
                  <Icon className="h-4 w-4" />
                  {badge !== null && (
                    <span
                      title={`${badge} tarefa(s) pendente(s) na equipe`}
                      className="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold leading-none text-white ring-2 ring-white animate-badge-in"
                    >
                      {badge > 9 ? '9+' : badge}
                    </span>
                  )}
                </span>
                {a.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* confirmação de reinício de perfil */}
      {confirmReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-200">
            <p className="text-lg font-extrabold text-slate-800">Reiniciar perfil?</p>
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">
              Isso apaga PC, atendimentos, tarefas e registros <strong>desta conta</strong>. As outras contas não são afetadas. Essa ação não pode ser desfeita.
            </p>
            <div className="mt-4 flex gap-2">
              <button onClick={resetProfile} className="flex-1 rounded-2xl bg-rose-500 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-rose-600 active:scale-[0.98]">
                Sim, apagar e recomeçar
              </button>
              <button onClick={() => setConfirmReset(false)} className="flex-1 rounded-2xl bg-slate-100 px-4 py-2.5 text-sm font-extrabold text-slate-500 transition hover:bg-slate-200">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-1 flex-col">
        {/* mensagem pós-consulta aos três profissionais (uma vez por sessão de plantão) */}
        <TeamworkCongrats state={state} />
        {area === 'atendimentos' && (
          <GameScreen
            key={`game-${attendedCaseIds(state).join(',')}`}
            doctor={doctor}
            onExit={onExit}
            onCaseFinished={handleCaseFinished}
            onTeamHeard={handleTeamHeard}
            embedded
            initialCompleted={attendedCaseIds(state)}
          />
        )}
        {area === 'equipe' && <TeamPanel state={state} update={update} />}
        {area === 'vinculo' && <FollowUpPanel state={state} update={update} />}
        {area === 'territorio' && <TerritoryPanel state={state} update={update} />}
        {area === 'coletivas' && <CollectiveActionsPanel state={state} update={update} />}
        {area === 'registros' && <RecordsPanel state={state} update={update} />}
        {area === 'progressao' && <ProgressPanel state={state} update={update} teamwork={teamworkMedalInfo(state)} />}
        {area === 'resumo' && <OverviewPanel state={state} />}
      </div>
    </div>
  );
}
