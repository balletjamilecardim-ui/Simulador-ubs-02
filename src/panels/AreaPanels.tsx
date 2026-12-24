import { useState } from 'react';
import type { TeamProfessionalId } from '@/types';
import { ACHIEVEMENTS, PROFESSIONALS, professionalOf, attendedCaseIds, uid, logEntry, similarTaskTexts, SITUATION_META, followSituationOf, problemOf, needsReevaluation, awardTeamwork, TEAMWORK_MEDAL, teamworkMedalInfo, collectiveSuggestions, collectiveActionStatus } from '@/state/ubsState';
import type { UbsState, TeamTaskRecord, VisitDemandRecord, CollectivePlanRecord, CollectiveSuggestion } from '@/state/ubsState';
import type { FollowSituation, EvolutionRecord } from '@/state/ubsState';
import { CASES, getCase } from '@/gameData';
import {
  Award, CheckCircle2, Stethoscope, ClipboardList, Activity, Lock, Users, UserRoundCheck,
  MapPin, Sparkles, NotebookText, Plus, Flag, Search, Clock, PlayCircle, ChevronDown, Wrench,
} from 'lucide-react';

interface PanelProps {
  state: UbsState;
  update: (updater: (prev: UbsState) => UbsState) => void;
}

function PanelShell({ icon: Icon, title, empty, children }: { icon: typeof Users; title: string; empty?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 shadow-sm">
      <p className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-teal-600">
        <Icon className="h-4 w-4" /> {title}
      </p>
      {children}
      {empty}
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="text-sm text-slate-400">{text}</p>;
}

// Resultados realistas por tarefa (informações que voltam para o histórico do paciente)
const RESULT_FOR_TASK: Record<string, string> = {
  'Organizar caixa de remédios e visita domiciliar para adesão ao tratamento': 'ACS visitou o domicílio: caixa de remédios reorganizada com horários marcados; Sr. José relatou que agora consegue pegar os medicamentos na UBS. Adesão em acompanhamento.',
  'Aferir PA nas consultas de enfermagem e reavaliar adesão': 'PA de 142/88 mmHg na consulta de enfermagem. Enf. Paula reforçou a importância do uso diário da medicação e agendou retorno em 15 dias.',
  'Busca ativa de casos febris na rua e mutirão de limpeza dos focos': 'ACS identificou 3 novos casos febris na rua e o mutirão eliminou 7 focos de água parada. Resultados enviados para vigilância.',
  'Acionar vigilância sobre qualidade da água na Vila Nova': 'Vigilância sanitária coletou amostras da cacimba: água imprópria para consumo. Dado registrado no histórico e comunicado à comunidade.',
  'Educação em saúde sobre higiene e hidratação na consulta de enfermagem': 'Enf. Paula realizou orientação sobre higiene, hidratação e pausas para urinar no trabalho. Dona Maria demonstrou compreensão do plano de prevenção.',
  'Acompanhamento domiciliar semanal e apoio ao plano de segurança': 'ACS Rosângela realizou visita semanal: plano de segurança revisado com Camila, com contatos de emergência acessíveis. Situação monitorada sem agravamento.',
  'Matriciamento do caso na eMulti/CAPS e construção do plano terapêutico': 'eMulti/CAPS realizou matriciamento: Camila iniciou acompanhamento psicológico no CAPS e plano terapêutico singular construído em conjunto com a família.',
  'TDO quinzenal e investigação dos 5 contatos domiciliares (neto de 4 anos prioritário)': 'TDO em andamento com adesão total. Os 5 contatos foram investigados: neto de 4 anos com prova tubergínica positiva, já em avaliação pelo serviço.',
  'Acompanhamento de efeitos adversos do RIPE nas consultas de enfermagem': 'Enf. Paula identificou náusea leve, sem necessidade de suspensão. Orientado uso após alimentação. Esquema RIPE mantido sem interrupções.',
  'Coleta de escarro para controle de cura mensal': 'Coleta de escarro realizada: BAAR negativo no 2º mês de tratamento. Evolução compatível com cura, conforme cronograma do RIPE.',
};

function resultFor(text: string): string {
  return RESULT_FOR_TASK[text] ?? 'Atividade concluída sem intercorrências; informações registradas no histórico do paciente.';
}

// Atividade interativa das tarefas complexas: passos que o jogador executa em sequência
const COMPLEX_STEPS: Record<string, string[]> = {
  'Organizar caixa de remédios e visita domiciliar para adesão ao tratamento': [
    'Visitar o domicílio do Sr. José e verificar os medicamentos que ele tem em casa.',
    'Organizar a caixa de remédios com os horários de cada dose do dia.',
    'Explicar a importância de não parar o anti-hipertensivo e agendar a retirada mensal na UBS.',
  ],
  'Busca ativa de casos febris na rua e mutirão de limpeza dos focos': [
    'Percorrer a rua e investigar casas com pessoas com febre na última semana.',
    'Mapear focos de água parada nas palafitas e quintais.',
    'Organizar o mutirão de limpeza com a comunidade e registrar os focos eliminados.',
  ],
  'Acompanhamento domiciliar semanal e apoio ao plano de segurança': [
    'Fazer a visita semanal à Camila e escutar como está a situação de casa e da rua.',
    'Revisar o plano de segurança com ela (contatos de emergência, para onde ir em crise).',
    'Registrar a situação e comunicar o médico se houver agravamento.',
  ],
  'Matriciamento do caso na eMulti/CAPS e construção do plano terapêutico': [
    'Discutir o caso de Camila com a equipe da eMulti/CAPS.',
    'Avaliar a necessidade de acompanhamento psicológico no CAPS.',
    'Construir o Plano Terapêutico Singular em conjunto com a paciente e a família.',
  ],
  'TDO quinzenal e investigação dos 5 contatos domiciliares (neto de 4 anos prioritário)': [
    'Acompanhar a toma supervisionada dos medicamentos do Sr. Raimundo (TDO).',
    'Visitar o domicílio e investigar os 5 contatos, começando pelo neto de 4 anos.',
    'Encaminhar os contatos sintomáticos para baciloscopia na UBS.',
  ],
  'Coleta de escarro para controle de cura mensal': [
    'Orientar o Sr. Raimundo sobre a coleta correta do escarro (junto, pela manhã).',
    'Coletar a amostra e encaminhar ao laboratório.',
    'Registrar o resultado no prontuário e comunicar a equipe de enfermagem.',
  ],
};

function stepsFor(t: TeamTaskRecord): string[] {
  return COMPLEX_STEPS[t.text] ?? [
    `Planejar a atividade: ${t.text}`,
    'Executar a atividade com o(a) paciente no território/UBS.',
    'Registrar as informações obtidas para a equipe.',
  ];
}

const PRIORITY_META: Record<string, string> = {
  alta: 'bg-rose-100 text-rose-700',
  media: 'bg-amber-100 text-amber-700',
  baixa: 'bg-slate-100 text-slate-500',
};

function priorityOf(t: TeamTaskRecord): keyof typeof PRIORITY_META {
  if (t.priority) return t.priority;
  if (t.caseId === 'raimundo' || t.caseId === 'jose') return 'alta';
  if (t.caseId === 'camila') return 'media';
  return 'baixa';
}

// ===== Equipe de saúde: cada profissional é uma central de execução =====
export function TeamPanel({ state, update }: PanelProps) {
  const [selectedPro, setSelectedPro] = useState<TeamProfessionalId | null>(null);
  const [activeTask, setActiveTask] = useState<TeamTaskRecord | null>(null); // atividade aberta (tarefa complexa)
  const [stepDone, setStepDone] = useState<Set<number>>(new Set());
  const [simpleConfirm, setSimpleConfirm] = useState<TeamTaskRecord | null>(null); // resumo da tarefa simples
  const [caseId, setCaseId] = useState('');
  const [taskText, setTaskText] = useState('');
  const [taskPro, setTaskPro] = useState('');
  const [taskReason, setTaskReason] = useState('');
  const [dupInfo, setDupInfo] = useState<{ kind: 'pendente' | 'concluída'; task: TeamTaskRecord } | null>(null);
  const [showHistory, setShowHistory] = useState(false);

  const attended = attendedCaseIds(state);

  const completeTask = (t: TeamTaskRecord) => {
    const now = new Date().toISOString();
    const result = resultFor(t.text);
    update((prev) => {
      // medalha Trabalho em Equipe: encaminhamento adequado executado (uma única vez por tarefa)
      const award = awardTeamwork(prev, `referral-done:${t.id}`, TEAMWORK_MEDAL.referralPoints);
      let next: UbsState = {
        ...award.state,
        teamTasks: award.state.teamTasks.map((x) => (x.id === t.id ? { ...x, status: 'concluída', result, doneAt: now } : x)),
        pc: award.state.pc + 1,
        log: [logEntry('registro', `Tarefa concluída (${professionalOf(t.professional).role}): ${t.text} — registrado no histórico do paciente.`), ...award.state.log],
      };
      // Passo 6: tarefa vinculada a uma ação coletiva atualiza a ação automaticamente, sem confirmação duplicada
      if (t.actionId) {
        const plan = next.collectivePlans.find((p) => p.id === t.actionId);
        if (plan && plan.status !== 'realizada') {
          const linked = next.teamTasks.filter((x) => plan.taskIds.includes(x.id));
          if (linked.length > 0 && linked.every((x) => x.status === 'concluída')) {
            const execution = {
              theme: plan.title,
              guidance: 'Orientações realizadas pelos profissionais responsáveis durante as atividades da ação.',
              audience: plan.audience,
              results: result,
              at: now,
            };
            next = {
              ...next,
              collectivePlans: next.collectivePlans.map((p) => (p.id === plan.id ? { ...p, status: 'realizada' as const, execution, doneAt: now } : p)),
              collectiveActions: [{ id: uid(), kind: plan.activityType, note: `${plan.title} — ${result}`, at: now }, ...next.collectiveActions],
              notes: [{ id: uid(), text: `Ação coletiva realizada — ${plan.title} (${plan.activityType}). Objetivo: ${plan.objective} Público: ${plan.audience} Resultados: ${result}`, at: now }, ...next.notes],
              log: [logEntry('acao', `Ação coletiva realizada: ${plan.title}. Registrada na caderneta da unidade.`), ...next.log],
            };
          } else if (plan.status === 'planejada') {
            next = { ...next, collectivePlans: next.collectivePlans.map((p) => (p.id === plan.id ? { ...p, status: 'em andamento' as const } : p)) };
          }
        }
      }
      return next;
    }));
    setActiveTask(null);
    setSimpleConfirm(null);
    setStepDone(new Set());
  };

  const startTask = (t: TeamTaskRecord) => {
    // pendente -> em andamento, e abre a atividade (complexa) ou o resumo (simples) direto
    update((prev) => ({
      ...prev,
      teamTasks: prev.teamTasks.map((x) => (x.id === t.id && x.status === 'pendente' ? { ...x, status: 'em andamento' } : x)),
      collectivePlans: t.actionId
        ? prev.collectivePlans.map((p) => (p.id === t.actionId && p.status === 'planejada' ? { ...p, status: 'em andamento' as const } : p))
        : prev.collectivePlans,
      log: [logEntry('registro', `Tarefa em andamento (${professionalOf(t.professional).role}): ${t.text}`), ...prev.log],
    }));
    setStepDone(new Set());
    if (t.complex) setActiveTask(t);
    else setSimpleConfirm(t);
  };

  const addTask = (force = false) => {
    const text = taskText.trim();
    const reason = taskReason.trim();
    if (!caseId || !taskPro || !text || !reason) return;
    // consulta o histórico do paciente: atividade semelhante pendente bloqueia; concluída pede confirmação
    const similar = state.teamTasks.find((t) => t.caseId === caseId && similarTaskTexts(t.text, text));
    if (similar && similar.status !== 'concluída') {
      setDupInfo({ kind: 'pendente', task: similar });
      return;
    }
    if (similar && !force) {
      setDupInfo({ kind: 'concluída', task: similar });
      return;
    }
    const patientName = getCase(caseId).name;
    update((prev) => {
      // medalha Trabalho em Equipe: encaminhar corretamente um profissional para acompanhar paciente
      const award = awardTeamwork(prev, `referral:${caseId}|${taskPro}|${text}`, TEAMWORK_MEDAL.referralPoints);
      return {
        ...award.state,
        teamTasks: [
          { id: uid(), caseId, patientName, professional: taskPro as TeamProfessionalId, text, reason, origin: 'manual', status: 'pendente', at: new Date().toISOString() },
          ...award.state.teamTasks,
        ],
        log: [logEntry('registro', `Solicitação manual a ${professionalOf(taskPro as TeamProfessionalId).role} para ${patientName.split(' ')[0]}: ${text} — motivo: ${reason}`), ...award.state.log],
      };
    });
    setTaskText('');
    setTaskReason('');
    setCaseId('');
    setTaskPro('');
    setDupInfo(null);
  };

  const openTasks = (pid: TeamProfessionalId, filter: (t: TeamTaskRecord) => boolean) =>
    state.teamTasks.filter((t) => t.professional === pid && filter(t));

  // ===== Central de execução de um profissional selecionado =====
  if (selectedPro) {
    const prof = professionalOf(selectedPro);
    const pendentes = openTasks(selectedPro, (t) => t.status === 'pendente');
    const andamento = openTasks(selectedPro, (t) => t.status === 'em andamento');
    const concluidas = openTasks(selectedPro, (t) => t.status === 'concluída');

    const TaskCard = ({ t }: { t: TeamTaskRecord }) => {
      const prio = priorityOf(t);
      return (
        <div className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${PRIORITY_META[prio]}`}>prioridade {prio}</span>
              {t.complex && <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-700">atividade interativa</span>}
              {t.origin === 'manual' && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-extrabold text-sky-700">solicitação manual</span>}
              {t.status === 'em andamento' && <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-extrabold text-sky-700">em andamento</span>}
            </div>
            {t.status !== 'concluída' && (
              <button onClick={() => startTask(t)} className="btn-cartoon px-3.5 py-1.5 text-xs">
                Realizar atividade
              </button>
            )}
          </div>
          <p className="mt-2 text-sm font-extrabold text-slate-700">{t.text}</p>
          <p className="mt-0.5 text-xs text-slate-500">
            Paciente: <strong>{t.patientName}</strong> — situação: {t.status}
          </p>
          {t.reason && <p className="mt-1 text-xs text-slate-500"><strong>Motivo:</strong> {t.reason}</p>}
          {t.status === 'concluída' && t.result && (
            <p className="mt-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900 ring-1 ring-emerald-100">{t.result}</p>
          )}
        </div>
      );
    };

    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
        {/* cabeçalho do profissional */}
        <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200 shadow-sm">
          <div className="bg-gradient-to-r from-teal-400 to-emerald-400 px-5 py-4 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold">{prof.name}</h2>
                <p className="text-xs font-semibold opacity-90">{prof.role}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-white/25 px-3 py-1 text-xs font-extrabold">{pendentes.length} pendente(s)</span>
                <button onClick={() => { setSelectedPro(null); setActiveTask(null); setSimpleConfirm(null); }} className="rounded-full bg-white/25 hover:bg-white/40 px-3 py-1 text-xs font-extrabold transition">
                  Voltar
                </button>
              </div>
            </div>
          </div>
          <p className="px-5 py-3 text-xs text-slate-500 leading-snug"><strong>Atribuições:</strong> {prof.duties}</p>
        </div>

        {/* ATIVIDADE ABERTA (tarefa complexa): passos interativos */}
        {activeTask && (
          <PanelShell icon={Wrench} title="Atividade em execução">
            <p className="text-sm font-extrabold text-slate-700">{activeTask.text}</p>
            <p className="text-xs text-slate-500">Paciente: <strong>{activeTask.patientName}</strong></p>
            <div className="mt-3 space-y-2">
              {stepsFor(activeTask).map((s, i) => {
                const done = stepDone.has(i);
                return (
                  <button
                    key={i}
                    onClick={() => !done && setStepDone((prev) => new Set(prev).add(i))}
                    disabled={done}
                    className={`flex w-full items-start gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-sm ring-1 transition ${
                      done ? 'bg-emerald-50 text-emerald-800 ring-emerald-200' : 'bg-slate-50 text-slate-600 ring-slate-200 hover:bg-teal-50 hover:ring-teal-200'
                    }`}
                  >
                    <span className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${done ? 'bg-emerald-400 text-white' : 'bg-slate-300 text-white'}`}>
                      {done ? '✓' : i + 1}
                    </span>
                    {s}
                  </button>
                );
              })}
            </div>
            {stepDone.size === stepsFor(activeTask).length && (
              <div className="mt-3 rounded-2xl bg-emerald-50 p-3.5 ring-1 ring-emerald-200">
                <p className="text-sm font-bold text-emerald-900">Atividade finalizada. O sistema registra a conclusão automaticamente.</p>
                <button onClick={() => completeTask(activeTask)} className="btn-cartoon mt-2 w-full px-4 py-2.5 text-sm">
                  Finalizar tarefa
                </button>
              </div>
            )}
          </PanelShell>
        )}

        {/* RESUMO (tarefa simples): informações + execução direta */}
        {simpleConfirm && !activeTask && (
          <PanelShell icon={PlayCircle} title="Atividade rápida">
            <p className="text-sm font-extrabold text-slate-700">{simpleConfirm.text}</p>
            <p className="mt-1 text-xs text-slate-500">
              Paciente: <strong>{simpleConfirm.patientName}</strong> — {professionalOf(simpleConfirm.professional).duties}
            </p>
            <p className="mt-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600 ring-1 ring-slate-200">
              {resultFor(simpleConfirm.text)}
            </p>
            <div className="mt-3 flex gap-2">
              <button onClick={() => completeTask(simpleConfirm)} className="btn-cartoon flex-1 px-4 py-2.5 text-sm">
                Confirmar execução
              </button>
              <button onClick={() => setSimpleConfirm(null)} className="rounded-2xl bg-slate-100 px-4 py-2.5 text-sm font-extrabold text-slate-500 hover:bg-slate-200 transition">
                Deixar pendente
              </button>
            </div>
          </PanelShell>
        )}

        {/* pendentes e em andamento */}
        <PanelShell icon={Clock} title={`Tarefas pendentes (${pendentes.length + andamento.length})`}>
          {pendentes.length + andamento.length === 0 ? (
            <Empty text="Nenhuma tarefa pendente para este profissional." />
          ) : (
            <div className="space-y-2">
              {[...andamento, ...pendentes].map((t) => <TaskCard key={t.id} t={t} />)}
            </div>
          )}
        </PanelShell>

        {/* histórico de concluídas */}
        <PanelShell icon={CheckCircle2} title={`Concluídas (${concluidas.length})`}>
          {concluidas.length === 0 ? (
            <Empty text="Nenhuma tarefa concluída ainda por este profissional." />
          ) : (
            <div className="space-y-2">
              {concluidas.map((t) => <TaskCard key={t.id} t={t} />)}
            </div>
          )}
        </PanelShell>
      </div>
    );
  }

  // ===== Lista de profissionais (centrais) =====
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
      <PanelShell icon={Users} title="Profissionais da equipe — selecione para executar tarefas">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {PROFESSIONALS.map((p) => {
            const open = state.teamTasks.filter((t) => t.professional === p.id && t.status !== 'concluída').length;
            const done = state.teamTasks.filter((t) => t.professional === p.id && t.status === 'concluída').length;
            return (
              <button
                key={p.id}
                onClick={() => setSelectedPro(p.id)}
                className="rounded-2xl bg-slate-50 p-3.5 text-left ring-1 ring-slate-100 transition hover:ring-2 hover:ring-teal-300 hover:bg-teal-50/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-slate-700">{p.name}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${p.available ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-400'}`}>
                    {p.available ? 'disponível' : 'indisponível'}
                  </span>
                </div>
                <p className="text-xs font-bold text-teal-600">{p.role}</p>
                <p className="mt-1 text-xs text-slate-500 leading-snug">{p.duties}</p>
                <div className="mt-2 flex items-center gap-1.5">
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${open > 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-400'}`}>
                    {open} pendente(s)
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">{done} concluída(s)</span>
                  <ChevronDown className="ml-auto h-4 w-4 -rotate-90 text-slate-300" />
                </div>
              </button>
            );
          })}
        </div>
      </PanelShell>

      {/* solicitar participação (com prioridade) */}
      <PanelShell icon={Plus} title="Solicitar participação de profissional">
        <p className="mb-3 text-xs text-slate-500">
          Solicite tarefas com base nas necessidades reais dos pacientes atendidos, respeitando as atribuições de cada categoria.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Paciente</span>
            <select value={caseId} onChange={(e) => setCaseId(e.target.value)} className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400">
              <option value="">Selecione...</option>
              {CASES.filter((c) => attended.includes(c.id)).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Profissional</span>
            <select value={taskPro} onChange={(e) => setTaskPro(e.target.value)} className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400">
              <option value="">Selecione...</option>
              {PROFESSIONALS.filter((p) => p.id !== 'medico' && p.available).map((p) => (
                <option key={p.id} value={p.id}>{p.name} — {p.role}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-2">
          <input
            value={taskText}
            onChange={(e) => setTaskText(e.target.value)}
            placeholder="Atividade solicitada (ex.: verificar condições de adesão ao tratamento no domicílio...)"
            className="w-full rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400"
          />
          <textarea
            value={taskReason}
            onChange={(e) => setTaskReason(e.target.value)}
            rows={2}
            placeholder="Motivo da solicitação — nova necessidade no acompanhamento, retorno do paciente à UBS, piora ou persistência do problema..."
            className="mt-2 w-full resize-none rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400"
          />
        </div>
        {dupInfo && (
          <div className={`mt-2 rounded-2xl px-3.5 py-3 ring-1 ${dupInfo.kind === 'pendente' ? 'bg-amber-50 ring-amber-200' : 'bg-sky-50 ring-sky-200'}`}>
            {dupInfo.kind === 'pendente' ? (
              <>
                <p className="text-sm font-extrabold text-amber-800">Este paciente já tem uma atividade semelhante pendente.</p>
                <p className="mt-1 text-xs text-amber-700">"{dupInfo.task.text}" — solicitada a {professionalOf(dupInfo.task.professional).role}. Evite duplicar a mesma necessidade; acompanhe a tarefa existente na central do profissional.</p>
              </>
            ) : (
              <>
                <p className="text-sm font-extrabold text-sky-800">O paciente recebeu este acompanhamento anteriormente.</p>
                <p className="mt-1 text-xs text-sky-700">"{dupInfo.task.text}" foi concluída por {professionalOf(dupInfo.task.professional).role}. Se há necessidade clínica nova (retorno, piora ou persistência do problema), você pode solicitar uma nova atividade.</p>
                <div className="mt-2.5 flex gap-2">
                  <button onClick={() => addTask(true)} className="btn-cartoon flex-1 px-4 py-2 text-xs">Mesmo assim, solicitar nova atividade</button>
                  <button onClick={() => setDupInfo(null)} className="rounded-2xl bg-white px-4 py-2 text-xs font-extrabold text-slate-500 ring-1 ring-slate-200 hover:bg-slate-50 transition">Cancelar</button>
                </div>
              </>
            )}
          </div>
        )}
        <div className="mt-2 flex gap-2">
          <button
            onClick={() => addTask()}
            disabled={!caseId || !taskPro || !taskText.trim() || !taskReason.trim()}
            className={`btn-cartoon flex flex-1 items-center justify-center gap-1.5 px-4 py-2.5 text-sm ${!caseId || !taskPro || !taskText.trim() || !taskReason.trim() ? 'opacity-40 cursor-not-allowed' : ''}`}
          >
            <Plus className="h-4 w-4" /> Solicitar atividade
          </button>
        </div>
      </PanelShell>
    </div>
  );
}

// ===== Vínculo e acompanhamento longitudinal =====
const OUTCOME_META: Record<EvolutionRecord['outcome'], { label: string; tone: string }> = {
  melhora: { label: 'Melhora', tone: 'bg-emerald-100 text-emerald-700' },
  persistencia: { label: 'Persistência', tone: 'bg-amber-100 text-amber-700' },
  piora: { label: 'Piora', tone: 'bg-rose-100 text-rose-700' },
};

// Linha do histórico longitudinal do paciente, mesclando todos os registros existentes
interface HistoryLine {
  kind: string;
  tone: string;
  text: string;
  at: string;
}

function buildPatientHistory(state: UbsState, caseId: string): HistoryLine[] {
  const lines: HistoryLine[] = [];
  for (const a of state.attendances.filter((x) => x.caseId === caseId)) {
    lines.push({ kind: 'Consulta', tone: 'bg-emerald-100 text-emerald-700', text: `Consulta realizada — problema: ${a.problem}${a.diagnosis ? `; diagnóstico/hipótese: ${a.diagnosis}` : ''}${a.conduct ? `; conduta: ${a.conduct}` : ''} (${a.score}/100)`, at: a.at });
  }
  for (const t of state.teamTasks.filter((x) => x.caseId === caseId)) {
    const pro = professionalOf(t.professional);
    if (t.status === 'concluída') {
      lines.push({ kind: 'Acompanhamento', tone: 'bg-teal-100 text-teal-700', text: `${t.text} — realizado por ${pro.role}${t.result ? `: ${t.result}` : ''}`, at: t.doneAt ?? t.at });
    } else {
      lines.push({ kind: 'Encaminhamento', tone: 'bg-amber-100 text-amber-700', text: `${t.text} — encaminhado para ${pro.role} (${t.status})`, at: t.at });
    }
  }
  for (const v of state.visits.filter((x) => x.caseId === caseId)) {
    lines.push({ kind: 'Visita', tone: 'bg-sky-100 text-sky-700', text: `Visita domiciliar: ${v.note}`, at: v.at });
  }
  for (const e of state.evolutions.filter((x) => x.caseId === caseId)) {
    lines.push({ kind: OUTCOME_META[e.outcome].label, tone: OUTCOME_META[e.outcome].tone, text: `Retorno/evolução: ${e.note}`, at: e.at });
  }
  for (const n of state.noShows.filter((x) => x.caseId === caseId)) {
    lines.push({ kind: 'Falta', tone: 'bg-rose-100 text-rose-700', text: `Falta em retorno: ${n.note}${n.resolved ? ' (localizado pela equipe)' : ' — busca ativa em andamento'}`, at: n.resolvedAt ?? n.at });
  }
  return lines.sort((a, b) => (a.at < b.at ? 1 : -1));
}

export function FollowUpPanel({ state, update }: PanelProps) {
  const [search, setSearch] = useState('');
  const [situationFilter, setSituationFilter] = useState<'todas' | FollowSituation>('todas');
  const [openCaseId, setOpenCaseId] = useState<string | null>(null);
  const [evoOutcome, setEvoOutcome] = useState<EvolutionRecord['outcome'] | ''>('');
  const [evoNote, setEvoNote] = useState('');
  const [noShowNote, setNoShowNote] = useState('');

  const attended = attendedCaseIds(state);

  // lista de pacientes com situação derivada do histórico
  const patients = CASES.map((k) => ({
    id: k.id,
    name: getCase(k.id).name,
    age: getCase(k.id).age,
    situation: followSituationOf(state, k.id),
    attended: attended.includes(k.id),
    problem: problemOf(state, k.id),
  }));

  const filtered = patients.filter((p) => {
    if (situationFilter !== 'todas' && p.situation !== situationFilter) return false;
    const q = search.trim().toLowerCase();
    if (q && !p.name.toLowerCase().includes(q)) return false;
    return true;
  });

  const openPatient = openCaseId ? patients.find((p) => p.id === openCaseId) : null;
  const openHistory = openCaseId ? buildPatientHistory(state, openCaseId) : [];

  const registerEvolution = () => {
    if (!openCaseId || !evoOutcome) return;
    const outcome = evoOutcome as EvolutionRecord['outcome'];
    const note = evoNote.trim() || OUTCOME_META[outcome].label + ' registrada pela equipe.';
    const patientName = getCase(openCaseId).name;
    update((prev) => {
      let next: UbsState = {
        ...prev,
        evolutions: [...prev.evolutions, { id: uid(), caseId: openCaseId, outcome, note, at: new Date().toISOString() }],
        situations: { ...prev.situations, [openCaseId]: outcome === 'melhora' ? 'regular' : 'atencao' },
        log: [logEntry('registro', 'Evolução de ' + patientName.split(' ')[0] + ': ' + OUTCOME_META[outcome].label.toLowerCase() + ' — ' + note), ...prev.log],
      };
      // piora/persistência: encaminha para nova avaliação médica, sem duplicar tarefa em aberto
      if ((outcome === 'piora' || outcome === 'persistencia') && needsReevaluation(next, openCaseId)) {
        next = {
          ...next,
          teamTasks: [
            {
              id: uid(),
              caseId: openCaseId,
              patientName,
              professional: 'medico' as TeamProfessionalId,
              text: 'Nova avaliação médica: reavaliar ' + (problemOf(prev, openCaseId)?.toLowerCase() ?? 'quadro clínico') + ' após ' + OUTCOME_META[outcome].label.toLowerCase() + ' no retorno',
              origin: 'automatica' as const,
              status: 'pendente' as const,
              at: new Date().toISOString(),
            },
            ...next.teamTasks,
          ],
          log: [logEntry('registro', 'Nova avaliação médica encaminhada para ' + patientName.split(' ')[0] + '.'), ...next.log],
        };
      }
      return next;
    });
    setEvoOutcome('');
    setEvoNote('');
  };

  const registerNoShow = () => {
    if (!openCaseId) return;
    const note = noShowNote.trim() || 'Paciente faltou ao retorno agendado.';
    const patientName = getCase(openCaseId).name;
    update((prev) => ({
      ...prev,
      noShows: [...prev.noShows, { id: uid(), caseId: openCaseId, note, resolved: false, at: new Date().toISOString() }],
      situations: { ...prev.situations, [openCaseId]: 'busca-ativa' as const },
      // busca ativa é atribuição do ACS; sem duplicar se já houver uma em aberto
      teamTasks: prev.teamTasks.some((t) => t.caseId === openCaseId && t.professional === 'acs' && t.status !== 'concluída' && t.text.includes('Busca ativa'))
        ? prev.teamTasks
        : [
            { id: uid(), caseId: openCaseId, patientName, professional: 'acs' as TeamProfessionalId, text: 'Busca ativa: localizar ' + patientName.split(' ')[0] + ' no território — faltou ao retorno (' + note + ')', origin: 'automatica' as const, status: 'pendente' as const, at: new Date().toISOString() },
            ...prev.teamTasks,
          ],
      log: [logEntry('pendente', 'Falta em retorno registrada para ' + patientName.split(' ')[0] + ': busca ativa acionada com o ACS.'), ...prev.log],
    }));
    setNoShowNote('');
  };

  // ===== Perfil individual do paciente =====
  if (openPatient) {
    const situation = followSituationOf(state, openPatient.id);
    const pendingTasks = state.teamTasks.filter((t) => t.caseId === openPatient.id && t.status !== 'concluída');
    const doneTasks = state.teamTasks.filter((t) => t.caseId === openPatient.id && t.status === 'concluída');
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
        {/* cabeçalho do paciente */}
        <div className="overflow-hidden rounded-3xl bg-white ring-1 ring-slate-200 shadow-sm">
          <div className="bg-gradient-to-r from-teal-400 to-emerald-400 px-5 py-4 text-white">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-lg font-extrabold">{openPatient.name}</h2>
                <p className="text-xs font-semibold opacity-90">{openPatient.age}</p>
              </div>
              <span className="rounded-full bg-white/25 px-3 py-1 text-xs font-extrabold">{SITUATION_META[situation].label}</span>
              <button onClick={() => { setOpenCaseId(null); setEvoOutcome(''); setEvoNote(''); setNoShowNote(''); }} className="rounded-full bg-white/25 hover:bg-white/40 px-3 py-1 text-xs font-extrabold transition">
                Voltar
              </button>
            </div>
          </div>
          <p className="px-5 py-3 text-xs text-slate-500 leading-snug">
            <strong>Problema identificado:</strong> {openPatient.problem ?? 'Nenhum atendimento registrado ainda.'}
          </p>
        </div>

        {/* situação de acompanhamento */}
        <PanelShell icon={UserRoundCheck} title="Situação de acompanhamento">
          <p className={'inline-block rounded-full px-3 py-1 text-xs font-extrabold ' + SITUATION_META[situation].tone}>{SITUATION_META[situation].label}</p>
          <p className="mt-1.5 text-xs text-slate-500">{SITUATION_META[situation].description}</p>
        </PanelShell>

        {/* histórico longitudinal */}
        <PanelShell icon={NotebookText} title="Histórico do paciente">
          {openHistory.length === 0 ? (
            <Empty text="Nenhum registro ainda. Atenda o paciente para iniciar o histórico." />
          ) : (
            <div className="space-y-1.5">
              {openHistory.map((h, i) => (
                <div key={h.at + '-' + i} className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3.5 py-2 ring-1 ring-slate-100">
                  <span className={'mt-0.5 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ' + h.tone}>{h.kind}</span>
                  <span className="text-sm text-slate-600 leading-snug">{h.text}</span>
                </div>
              ))}
            </div>
          )}
        </PanelShell>

        {/* tarefas e encaminhamentos do paciente */}
        <PanelShell icon={ClipboardList} title="Tarefas e encaminhamentos">
          {pendingTasks.length + doneTasks.length === 0 ? (
            <Empty text="Nenhuma tarefa ou encaminhamento para este paciente." />
          ) : (
            <div className="space-y-1.5">
              {pendingTasks.map((t) => (
                <div key={t.id} className="rounded-xl bg-amber-50 px-3.5 py-2 ring-1 ring-amber-100">
                  <p className="text-sm font-bold text-amber-900">{t.text}</p>
                  <p className="text-xs text-amber-700">{professionalOf(t.professional).role} — {t.status}{t.reason ? ' · motivo: ' + t.reason : ''}</p>
                </div>
              ))}
              {doneTasks.map((t) => (
                <div key={t.id} className="rounded-xl bg-emerald-50 px-3.5 py-2 ring-1 ring-emerald-100">
                  <p className="text-sm font-bold text-emerald-900">{t.text}</p>
                  <p className="text-xs text-emerald-700">concluída por {professionalOf(t.professional).role}{t.result ? ' — ' + t.result : ''}</p>
                </div>
              ))}
            </div>
          )}
        </PanelShell>

        {/* registrar retorno: evolução do quadro */}
        <PanelShell icon={Stethoscope} title="Registrar retorno do paciente">
          <p className="mb-2.5 text-xs text-slate-500">O paciente retornou à UBS? Registre a evolução do problema — a situação e os encaminhamentos se ajustam ao registro.</p>
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(OUTCOME_META) as EvolutionRecord['outcome'][]).map((o) => (
              <button
                key={o}
                onClick={() => setEvoOutcome(o)}
                className={'rounded-2xl px-3 py-2.5 text-xs font-extrabold ring-1 transition ' + (evoOutcome === o ? OUTCOME_META[o].tone + ' ring-2 ring-offset-1' : 'bg-slate-50 text-slate-500 ring-slate-200 hover:bg-slate-100')}
              >
                {OUTCOME_META[o].label}
              </button>
            ))}
          </div>
          <textarea
            value={evoNote}
            onChange={(e) => setEvoNote(e.target.value)}
            rows={2}
            placeholder="Descrição da evolução (ex.: PA controlada com medicação regular; paciente relata melhora dos sintomas...)"
            className="mt-2 w-full resize-none rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400"
          />
          <button
            onClick={registerEvolution}
            disabled={!evoOutcome}
            className={'btn-cartoon mt-2 w-full px-4 py-2.5 text-sm ' + (!evoOutcome ? 'opacity-40 cursor-not-allowed' : '')}
          >
            Registrar evolução
          </button>
        </PanelShell>

        {/* registrar falta em retorno: aciona busca ativa */}
        <PanelShell icon={MapPin} title="Paciente faltou ao retorno">
          <p className="mb-2.5 text-xs text-slate-500">Registre a falta para acionar a busca ativa com o ACS do território.</p>
          <input
            value={noShowNote}
            onChange={(e) => setNoShowNote(e.target.value)}
            placeholder="Observação (ex.: não compareceu ao retorno de 15 dias...)"
            className="w-full rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400"
          />
          <button onClick={registerNoShow} className="btn-cartoon mt-2 w-full px-4 py-2.5 text-sm">
            Registrar falta e acionar busca ativa
          </button>
        </PanelShell>
      </div>
    );
  }

  // ===== Lista de pacientes =====
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
      <PanelShell icon={UserRoundCheck} title="Acompanhamento dos pacientes">
        <div className="mb-3 flex items-center gap-2 rounded-xl bg-slate-50 px-3 ring-1 ring-slate-200">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar paciente pelo nome..."
            className="w-full bg-transparent py-2.5 text-sm text-slate-700 placeholder:text-slate-300 focus:outline-none"
          />
        </div>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(['todas', 'regular', 'atencao', 'busca-ativa'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSituationFilter(s)}
              className={'rounded-full px-3 py-1 text-xs font-extrabold transition ' + (
                situationFilter === s
                  ? (s === 'todas' ? 'bg-teal-500 text-white' : SITUATION_META[s].tone)
                  : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
              )}
            >
              {s === 'todas' ? 'Todas' : SITUATION_META[s].label}
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          {filtered.map((p) => (
            <button
              key={p.id}
              onClick={() => setOpenCaseId(p.id)}
              className="flex w-full items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-left ring-1 ring-slate-100 transition hover:bg-teal-50/60 hover:ring-teal-200"
            >
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-slate-700">{p.name}</span>
                {p.problem && <span className="block truncate text-xs text-slate-400">{p.problem}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                {!p.attended && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold text-slate-400">na fila</span>}
                <span className={'rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ' + SITUATION_META[p.situation].tone}>{SITUATION_META[p.situation].label}</span>
                <ChevronDown className="h-4 w-4 -rotate-90 text-slate-300" />
              </span>
            </button>
          ))}
          {filtered.length === 0 && <Empty text="Nenhum paciente encontrado com esses critérios." />}
        </div>
      </PanelShell>
    </div>
  );
}

// ===== Território e visitas domiciliares =====
export function TerritoryPanel({ state, update }: PanelProps) {
  const [note, setNote] = useState('');
  const [visitCase, setVisitCase] = useState('');
  const [demandPro, setDemandPro] = useState<Record<string, string>>({}); // demandaId -> profissional escolhido
  const attended = attendedCaseIds(state);
  const addVisit = () => {
    const text = note.trim();
    if (!text) return;
    update((prev) => ({
      ...prev,
      visits: [{ id: uid(), caseId: visitCase, note: text, at: new Date().toISOString() }, ...prev.visits],
      log: [logEntry('visita', `Visita domiciliar registrada${visitCase ? ` (${getCase(visitCase).name.split(' ')[0]})` : ''}: ${text}`), ...prev.log],
    }));
    setNote('');
    setVisitCase('');
  };

  // encaminha a demanda ao profissional escolhido: cria tarefa na aba Equipe e marca como encaminhada
  const forwardDemand = (d: VisitDemandRecord) => {
    const pro = demandPro[d.id];
    if (!pro || pro === 'medico') return;
    const patientName = d.patientName;
    const taskText = `Visita domiciliar: ${d.reason}`;
    const taskId = uid();
    update((prev) => ({
      ...prev,
      teamTasks: [
        { id: taskId, caseId: d.caseId, patientName, professional: pro as TeamProfessionalId, text: taskText, reason: d.reason, origin: 'automatica' as const, status: 'pendente' as const, at: new Date().toISOString() },
        ...prev.teamTasks,
      ],
      visitDemands: prev.visitDemands.map((x) => (x.id === d.id ? { ...x, status: 'encaminhada', professional: pro as TeamProfessionalId, taskId } : x)),
      log: [logEntry('registro', `Visita domiciliar de ${patientName.split(' ')[0]} encaminhada para ${professionalOf(pro as TeamProfessionalId).role}.`), ...prev.log],
    }));
    setDemandPro((prev) => ({ ...prev, [d.id]: '' }));
  };

  const demands = state.visitDemands ?? [];
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
      {/* demandas de visita identificadas automaticamente */}
      <PanelShell icon={MapPin} title="Demandas de visita domiciliar">
        <p className="mb-2.5 text-xs text-slate-500">Necessidades identificadas durante as consultas. Encaminhe ao profissional adequado para executar a visita.</p>
        {demands.length === 0 ? (
          <Empty text="Nenhuma demanda de visita pendente. Elas surgem automaticamente após consultas que identificam a necessidade." />
        ) : (
          <div className="space-y-2">
            {demands.map((d) => {
              const linked = d.taskId ? (state.teamTasks ?? []).find((t) => t.id === d.taskId) : undefined;
              return (
                <div key={d.id} className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[10px] font-extrabold text-sky-700">Origem: {d.origin === 'consulta' ? 'consulta médica' : 'registro manual'}</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${d.status === 'pendente' ? 'bg-amber-100 text-amber-700' : d.status === 'encaminhada' ? 'bg-sky-100 text-sky-700' : 'bg-emerald-100 text-emerald-700'}`}>{d.status}</span>
                  </div>
                  <p className="mt-2 text-sm font-extrabold text-slate-700">Paciente: {d.patientName}</p>
                  <p className="mt-0.5 text-sm text-slate-600"><strong>Motivo:</strong> {d.reason}</p>
                  {d.status === 'pendente' && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      <select
                        value={demandPro[d.id] ?? ''}
                        onChange={(e) => setDemandPro((prev) => ({ ...prev, [d.id]: e.target.value }))}
                        className="flex-1 min-w-40 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400"
                      >
                        <option value="">Encaminhar para...</option>
                        {PROFESSIONALS.filter((p) => p.id !== 'medico' && p.available).map((p) => (
                          <option key={p.id} value={p.id}>{p.name} — {p.role}</option>
                        ))}
                      </select>
                      <button
                        onClick={() => forwardDemand(d)}
                        disabled={!demandPro[d.id] || demandPro[d.id] === 'medico'}
                        className={`btn-cartoon px-4 py-2 text-xs ${!demandPro[d.id] || demandPro[d.id] === 'medico' ? 'opacity-40 cursor-not-allowed' : ''}`}
                      >
                        <Plus className="mr-1 inline h-3.5 w-3.5" /> Encaminhar
                      </button>
                    </div>
                  )}
                  {linked && (
                    <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500 ring-1 ring-slate-100">
                      Tarefa na central de {professionalOf(d.professional!).role}: {linked.status}. Conclua pela aba Equipe.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </PanelShell>

      <PanelShell icon={MapPin} title="Visitas domiciliares realizadas">
        <div className="mb-3 grid gap-2 sm:grid-cols-2">
          <select value={visitCase} onChange={(e) => setVisitCase(e.target.value)} className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400">
            <option value="">Sem paciente vinculado</option>
            {CASES.filter((c) => attended.includes(c.id)).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Registrar visita domiciliar (ex.: visita à casa do Sr. José)..."
            className="w-full rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400"
          />
        </div>
        <button onClick={addVisit} className="btn-cartoon mb-3 flex w-full items-center justify-center gap-1.5 px-4 py-2.5 text-sm sm:w-auto">
          <Plus className="h-4 w-4" /> Registrar
        </button>
        {state.visits.length === 0 ? (
          <Empty text="Nenhuma visita domiciliar registrada ainda." />
        ) : (
          <div className="space-y-1.5">
            {state.visits.map((v) => (
              <div key={v.id} className="rounded-xl bg-sky-50 px-3.5 py-2.5 text-sm text-sky-900 ring-1 ring-sky-100">
                <MapPin className="mr-1.5 inline h-3.5 w-3.5 text-sky-500" />
                {v.note}
              </div>
            ))}
          </div>
        )}
      </PanelShell>
    </div>
  );
}

// ===== Passo 6 — Central de ações coletivas e promoção da saúde =====
const ACTIVITY_TYPES = ['Grupo de educação em saúde', 'Roda de conversa', 'Campanha no território', 'Oficina prática', 'Mutirão', 'Reunião de equipe'];

const STATUS_TONE: Record<string, string> = {
  planejada: 'bg-sky-100 text-sky-700',
  'em andamento': 'bg-amber-100 text-amber-700',
  realizada: 'bg-emerald-100 text-emerald-700',
};

export function CollectiveActionsPanel({ state, update }: PanelProps) {
  // planejamento aberto: sugestão sendo confirmada
  const [planning, setPlanning] = useState<CollectiveSuggestion | null>(null);
  const [planPros, setPlanPros] = useState<Set<string>>(new Set());
  const [planType, setPlanType] = useState('');
  // execução aberta: ação planejada sendo realizada (registro final da atividade)
  const [executing, setExecuting] = useState<CollectivePlanRecord | null>(null);
  const [execTheme, setExecTheme] = useState('');
  const [execGuidance, setExecGuidance] = useState('');
  const [execAudience, setExecAudience] = useState('');
  const [execResults, setExecResults] = useState('');
  const [showDone, setShowDone] = useState(false);

  const suggestions = collectiveSuggestions(state);
  const plans = state.collectivePlans ?? [];
  const active = plans.filter((p) => p.status !== 'realizada');
  const donePlans = plans.filter((p) => p.status === 'realizada');

  const startPlanning = (s: CollectiveSuggestion) => {
    setPlanning(s);
    setPlanPros(new Set());
    setPlanType('');
  };

  const togglePro = (pid: string) => {
    setPlanPros((prev) => {
      const next = new Set(prev);
      if (next.has(pid)) next.delete(pid);
      else next.add(pid);
      return next;
    });
  };

  const confirmPlan = () => {
    if (!planning || planPros.size === 0 || !planType) return;
    const now = new Date().toISOString();
    const pros = Array.from(planPros) as TeamProfessionalId[];
    update((prev) => {
      const planId = uid();
      // uma tarefa por profissional selecionado, respeitando as atribuições de cada categoria
      const taskIds = pros.map(() => uid());
      const newTasks: TeamTaskRecord[] = pros.map((pid, i) => ({
        id: taskIds[i],
        caseId: 'acao-coletiva',
        patientName: planning.title,
        professional: pid,
        text: `Ação coletiva (${planType}): ${planning.title}`,
        reason: planning.justification,
        origin: 'automatica' as const,
        status: 'pendente' as const,
        actionId: planId,
        at: now,
      }));
      const plan: CollectivePlanRecord = {
        id: planId,
        needKey: planning.needKey,
        title: planning.title,
        justification: planning.justification,
        objective: planning.objective,
        audience: planning.audience,
        priority: planning.priority,
        professionals: pros,
        activityType: planType,
        status: 'planejada',
        taskIds,
        at: now,
      };
      return {
        ...prev,
        teamTasks: [...newTasks, ...prev.teamTasks],
        collectivePlans: [plan, ...prev.collectivePlans],
        log: [logEntry('acao', `Ação coletiva planejada: ${planning.title} (${planType}) — responsáveis: ${pros.map((p) => professionalOf(p).role).join(', ')}.`), ...prev.log],
      };
    });
    setPlanning(null);
    setPlanPros(new Set());
    setPlanType('');
  };

  // execução direta pela central (além do acompanhamento automático via tarefas da Equipe)
  const openExecution = (p: CollectivePlanRecord) => {
    setExecuting(p);
    setExecTheme(p.title);
    setExecGuidance('');
    setExecAudience(p.audience);
    setExecResults('');
  };

  const confirmExecution = () => {
    if (!executing || !execTheme.trim() || !execResults.trim()) return;
    const now = new Date().toISOString();
    update((prev) => ({
      ...prev,
      collectivePlans: prev.collectivePlans.map((p) =>
        p.id === executing.id
          ? {
              ...p,
              status: 'realizada' as const,
              doneAt: now,
              execution: { theme: execTheme.trim(), guidance: execGuidance.trim() || 'Orientações realizadas pela equipe durante a atividade.', audience: execAudience.trim() || p.audience, results: execResults.trim(), at: now },
            }
          : p,
      ),
      // tarefas vinculadas são concluídas junto, sem confirmação duplicada
      teamTasks: prev.teamTasks.map((t) => (executing.taskIds.includes(t.id) && t.status !== 'concluída' ? { ...t, status: 'concluída' as const, result: execResults.trim(), doneAt: now } : t)),
      collectiveActions: [{ id: uid(), kind: executing.activityType, note: `${executing.title} — ${execResults.trim()}`, at: now }, ...prev.collectiveActions],
      notes: [{ id: uid(), text: `Ação coletiva realizada — ${executing.title} (${executing.activityType}). Objetivo: ${executing.objective} Público: ${execAudience.trim() || executing.audience} Resultados: ${execResults.trim()}`, at: now }, ...prev.notes],
      log: [logEntry('acao', `Ação coletiva realizada: ${executing.title}. Registrada na caderneta da unidade.`), ...prev.log],
    }));
    setExecuting(null);
  };

  // ===== Tela de planejamento =====
  if (planning) {
    const validPros = PROFESSIONALS.filter((p) => p.id !== 'medico' && p.available);
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
        <PanelShell icon={Sparkles} title="Planejar ação coletiva">
          <p className="text-lg font-extrabold text-slate-800">{planning.title}</p>
          <div className="mt-3 space-y-2 text-sm text-slate-600">
            <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 ring-1 ring-amber-100"><strong>Justificativa:</strong> {planning.justification}</p>
            <p className="rounded-xl bg-teal-50 px-3.5 py-2.5 ring-1 ring-teal-100"><strong>Objetivo:</strong> {planning.objective}</p>
            <p className="rounded-xl bg-sky-50 px-3.5 py-2.5 ring-1 ring-sky-100"><strong>Público-alvo:</strong> {planning.audience}</p>
            <p><span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${PRIORITY_META[planning.priority]}`}>prioridade {planning.priority}</span></p>
          </div>
          <p className="mt-4 mb-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Profissionais responsáveis (respeitando as atribuições de cada categoria)</p>
          <div className="grid gap-1.5 sm:grid-cols-2">
            {validPros.map((p) => (
              <button
                key={p.id}
                onClick={() => togglePro(p.id)}
                className={`rounded-xl px-3.5 py-2.5 text-left text-sm ring-1 transition ${planPros.has(p.id) ? 'bg-teal-50 ring-2 ring-teal-300' : 'bg-slate-50 ring-slate-200 hover:bg-teal-50/50'}`}
              >
                <span className="font-bold text-slate-700">{p.name}</span>
                <span className="block text-xs text-slate-500">{p.role}: {p.duties}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 mb-1.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Tipo de atividade</p>
          <select value={planType} onChange={(e) => setPlanType(e.target.value)} className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400">
            <option value="">Selecione...</option>
            {ACTIVITY_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <div className="mt-4 flex gap-2">
            <button onClick={confirmPlan} disabled={planPros.size === 0 || !planType} className={`btn-cartoon flex-1 px-4 py-2.5 text-sm ${planPros.size === 0 || !planType ? 'opacity-40 cursor-not-allowed' : ''}`}>
              Confirmar planejamento
            </button>
            <button onClick={() => setPlanning(null)} className="rounded-2xl bg-slate-100 px-4 py-2.5 text-sm font-extrabold text-slate-500 hover:bg-slate-200 transition">Cancelar</button>
          </div>
        </PanelShell>
      </div>
    );
  }

  // ===== Tela de execução (registro final da atividade) =====
  if (executing) {
    const pros = executing.professionals.map((p) => professionalOf(p).role).join(', ');
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
        <PanelShell icon={PlayCircle} title="Executar ação coletiva">
          <p className="text-lg font-extrabold text-slate-800">{executing.title}</p>
          <p className="mt-1 text-xs text-slate-500">Profissionais envolvidos: <strong>{pros}</strong></p>
          <div className="mt-3 space-y-2">
            <label className="block">
              <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Tema abordado</span>
              <input value={execTheme} onChange={(e) => setExecTheme(e.target.value)} className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Orientações realizadas</span>
              <textarea value={execGuidance} onChange={(e) => setExecGuidance(e.target.value)} rows={2} placeholder="Ex.: orientação sobre higiene, uso de medicação, prevenção..." className="w-full resize-none rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Público participante</span>
              <input value={execAudience} onChange={(e) => setExecAudience(e.target.value)} className="w-full rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400" />
            </label>
            <label className="block">
              <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-slate-400">Resultados alcançados</span>
              <textarea value={execResults} onChange={(e) => setExecResults(e.target.value)} rows={2} placeholder="Ex.: 12 participantes; 5 focos eliminados; grupo agendado..." className="w-full resize-none rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400" />
            </label>
          </div>
          <div className="mt-4 flex gap-2">
            <button onClick={confirmExecution} disabled={!execTheme.trim() || !execResults.trim()} className={`btn-cartoon flex-1 px-4 py-2.5 text-sm ${!execTheme.trim() || !execResults.trim() ? 'opacity-40 cursor-not-allowed' : ''}`}>
              Concluir ação
            </button>
            <button onClick={() => setExecuting(null)} className="rounded-2xl bg-slate-100 px-4 py-2.5 text-sm font-extrabold text-slate-500 hover:bg-slate-200 transition">Voltar</button>
          </div>
        </PanelShell>
      </div>
    );
  }

  // ===== Central: sugestões + planejadas/em andamento + realizadas =====
  const PlanCard = ({ p }: { p: CollectivePlanRecord }) => {
    const liveStatus = collectiveActionStatus(state, p);
    const linked = (state.teamTasks ?? []).filter((t) => p.taskIds.includes(t.id));
    return (
      <div className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${PRIORITY_META[p.priority]}`}>prioridade {p.priority}</span>
          <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${STATUS_TONE[liveStatus] ?? 'bg-slate-100 text-slate-500'}`}>{liveStatus}</span>
        </div>
        <p className="mt-2 text-sm font-extrabold text-slate-700">{p.title}</p>
        <p className="mt-0.5 text-xs text-slate-500">{p.activityType} — {p.audience}</p>
        <p className="mt-1 text-xs text-slate-500"><strong>Objetivo:</strong> {p.objective}</p>
        <p className="mt-1 text-xs text-slate-500"><strong>Justificativa:</strong> {p.justification}</p>
        <p className="mt-1 text-xs text-slate-500"><strong>Responsáveis:</strong> {p.professionals.map((pr) => professionalOf(pr).role).join(', ')}</p>
        {linked.length > 0 && (
          <p className="mt-1 text-xs text-slate-500">
            Tarefas na Equipe: {linked.filter((t) => t.status === 'concluída').length}/{linked.length} concluída(s) — o andamento da ação acompanha as tarefas automaticamente.
          </p>
        )}
        {p.execution && (
          <div className="mt-2 rounded-xl bg-emerald-50 px-3.5 py-2.5 ring-1 ring-emerald-100">
            <p className="text-xs font-extrabold text-emerald-700">Registro da execução</p>
            <p className="text-xs text-slate-600"><strong>Tema:</strong> {p.execution.theme}</p>
            {p.execution.guidance && <p className="text-xs text-slate-600"><strong>Orientações:</strong> {p.execution.guidance}</p>}
            <p className="text-xs text-slate-600"><strong>Público:</strong> {p.execution.audience}</p>
            <p className="text-xs text-slate-600"><strong>Resultados:</strong> {p.execution.results}</p>
          </div>
        )}
        {liveStatus !== 'realizada' && (
          <button onClick={() => openExecution(p)} className="btn-cartoon mt-2.5 w-full px-4 py-2 text-xs">
            Executar ação (registrar atividade)
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
      <PanelShell icon={Sparkles} title="Necessidades coletivas identificadas (sugestões do sistema)">
        <p className="mb-2.5 text-xs text-slate-500">Sugestões geradas a partir dos atendimentos, do acompanhamento e do território. Planeje apenas as que julgar prioritárias — nenhuma é obrigatória.</p>
        {suggestions.length === 0 ? (
          <Empty text="Nenhuma nova necessidade coletiva identificada nos dados atuais." />
        ) : (
          <div className="space-y-2">
            {suggestions.map((s) => (
              <div key={s.needKey} className="rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-extrabold text-slate-700">{s.title}</p>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${PRIORITY_META[s.priority]}`}>prioridade {s.priority}</span>
                </div>
                <p className="mt-1 text-xs text-slate-600"><strong>Justificativa:</strong> {s.justification}</p>
                <p className="mt-0.5 text-xs text-slate-600"><strong>Público-alvo:</strong> {s.audience}</p>
                <button onClick={() => startPlanning(s)} className="btn-cartoon mt-2 px-4 py-1.5 text-xs">
                  Planejar ação
                </button>
              </div>
            ))}
          </div>
        )}
      </PanelShell>

      <PanelShell icon={Clock} title={`Planejadas e em andamento (${active.length})`}>
        {active.length === 0 ? (
          <Empty text="Nenhuma ação planejada ainda." />
        ) : (
          <div className="space-y-2">{active.map((p) => <PlanCard key={p.id} p={p} />)}</div>
        )}
      </PanelShell>

      <PanelShell icon={CheckCircle2} title={`Realizadas (${donePlans.length})`}>
        <button onClick={() => setShowDone((v) => !v)} className="mb-2 text-xs font-extrabold text-teal-600 hover:text-teal-700">
          {showDone ? 'Ocultar histórico' : 'Ver histórico de ações realizadas'}
        </button>
        {!showDone ? null : donePlans.length === 0 ? (
          <Empty text="Nenhuma ação coletiva realizada ainda." />
        ) : (
          <div className="space-y-2">{donePlans.map((p) => <PlanCard key={p.id} p={p} />)}</div>
        )}
      </PanelShell>
    </div>
  );
}

// ===== Registros =====
export function RecordsPanel({ state, update }: PanelProps) {
  const [text, setText] = useState('');
  const addNote = () => {
    const t = text.trim();
    if (!t) return;
    update((prev) => ({
      ...prev,
      notes: [{ id: uid(), text: t, at: new Date().toISOString() }, ...prev.notes],
      log: [logEntry('registro', 'Novo registro na caderneta da unidade.'), ...prev.log],
    }));
    setText('');
  };
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
      <PanelShell icon={NotebookText} title="Caderneta de registros">
        <div className="mb-3 flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Escreva um registro da unidade..."
            className="w-full rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400"
          />
          <button onClick={addNote} className="btn-cartoon flex shrink-0 items-center gap-1.5 px-4 py-2.5 text-sm">
            <Plus className="h-4 w-4" /> Salvar
          </button>
        </div>
        {state.notes.length === 0 ? (
          <Empty text="Nenhum registro salvo ainda." />
        ) : (
          <div className="space-y-1.5">
            {state.notes.map((n) => (
              <div key={n.id} className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600 ring-1 ring-slate-100">
                {n.text}
              </div>
            ))}
          </div>
        )}
      </PanelShell>
    </div>
  );
}

// ===== Progressão e conquistas =====
export function ProgressPanel({ state, teamwork }: PanelProps & { teamwork?: { points: number; goal: number; unlocked: boolean } }) {
  const tw = teamwork ?? { points: state.teamworkPoints ?? 0, goal: TEAMWORK_MEDAL.goal, unlocked: (state.teamworkPoints ?? 0) >= TEAMWORK_MEDAL.goal };
  const twPct = Math.min(100, Math.round((tw.points / tw.goal) * 100));
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
      <PanelShell icon={Award} title="Conquistas desbloqueadas">
        <div className="grid gap-2.5 sm:grid-cols-2">
          {ACHIEVEMENTS.map((a) => {
            const unlocked = state.achievements.includes(a.id);
            return (
              <div key={a.id} className={`rounded-2xl p-3.5 ring-1 ${unlocked ? 'bg-amber-50 ring-amber-200' : 'bg-slate-50 ring-slate-100'}`}>
                <div className="flex items-center gap-2">
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${unlocked ? 'bg-gradient-to-br from-amber-300 to-yellow-400 text-white' : 'bg-slate-200 text-slate-400'}`}>
                    {unlocked ? <Award className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  </span>
                  <p className={`text-sm font-extrabold ${unlocked ? 'text-amber-800' : 'text-slate-500'}`}>{a.name}</p>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 leading-snug">{a.description}</p>
              </div>
            );
          })}
        </div>
      </PanelShell>
      {/* Medalha Trabalho em Equipe: progresso único das ações de equipe */}
      <PanelShell icon={Users} title="Medalha Trabalho em Equipe">
        <div className={`rounded-2xl p-4 ring-1 ${tw.unlocked ? 'bg-amber-50 ring-amber-200' : 'bg-teal-50 ring-teal-100'}`}>
          <div className="flex items-center justify-between gap-2">
            <p className={`text-sm font-extrabold ${tw.unlocked ? 'text-amber-800' : 'text-teal-800'}`}>
              {tw.unlocked ? 'Medalha desbloqueada: Trabalho em Equipe!' : 'Trabalho em Equipe'}
            </p>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-extrabold text-slate-600 ring-1 ring-slate-200 tabular-nums">
              {tw.points}/{tw.goal} pts
            </span>
          </div>
          <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white ring-1 ring-slate-200">
            <div className={`h-full rounded-full transition-all duration-500 ${tw.unlocked ? 'bg-gradient-to-r from-amber-300 to-yellow-400' : 'bg-gradient-to-r from-teal-400 to-emerald-400'}`} style={{ width: `${twPct}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500 leading-snug">
            Consulte a enfermagem, a odontologia e o ACS durante os atendimentos e encaminhe corretamente profissionais para acompanhar pacientes na aba Equipe. Cada ação pontua uma única vez.
          </p>
        </div>
      </PanelShell>
      <PanelShell icon={Flag} title="Progresso na carreira">
        <div className="flex items-center gap-3 rounded-2xl bg-teal-50 p-3.5 ring-1 ring-teal-100">
          <Sparkles className="h-5 w-5 shrink-0 text-teal-600" />
          <div>
            <p className="text-sm font-extrabold text-teal-800">Pontos de Cuidado acumulados: {state.pc}</p>
            <p className="text-xs text-teal-600">Cada atendimento bem concluído soma PC para a unidade.</p>
          </div>
        </div>
      </PanelShell>
    </div>
  );
}

// Painel de atendimentos: espelha a fila do jogo com o estado central
export function AttendancePanel({ state }: PanelProps) {
  const attended = attendedCaseIds(state);
  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 p-3 md:p-4">
      <PanelShell icon={ClipboardList} title="Fila de hoje">
        <div className="space-y-1.5">
          {CASES.map((c) => {
            const done = attended.includes(c.id);
            return (
              <div key={c.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2 ring-1 ring-slate-100">
                <span className="text-sm font-bold text-slate-700">{getCase(c.id).name}</span>
                {done ? (
                  <span className="flex items-center gap-1 text-sm font-extrabold text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" /> atendido
                  </span>
                ) : (
                  <span className="text-xs font-extrabold uppercase text-slate-400">na fila — atenda no mapa</span>
                )}
              </div>
            );
          })}
        </div>
      </PanelShell>
      <p className="flex items-center gap-1.5 px-1 text-xs text-slate-400">
        <Activity className="h-3.5 w-3.5" /> Para atender, volte à aba "Atendimentos" e use o mapa da UBS.
      </p>
    </div>
  );
}
