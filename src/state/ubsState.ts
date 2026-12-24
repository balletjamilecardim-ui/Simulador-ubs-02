import type { NpcId, TeamProfessionalId } from '@/types';
import { QUEUE } from '@/gameData';

export type TaskStatus = 'pendente' | 'em andamento' | 'concluída';

export interface TeamTaskRecord {
  id: string;
  caseId: string;
  patientName: string;
  professional: TeamProfessionalId;
  text: string;
  status: TaskStatus;
  complex?: boolean; // tarefa complexa abre atividade interativa antes de concluir
  priority?: 'alta' | 'media' | 'baixa';
  reason?: string; // motivo da solicitação manual
  origin?: 'manual' | 'automatica'; // solicitações manuais vs. geradas após atendimento
  result?: string; // preenchido quando concluída
  actionId?: string; // ação coletiva à qual a tarefa está vinculada (Passo 6)
  at: string;
  doneAt?: string;
}

// Similaridade entre tarefas: texto normalizado com stopwords em pt-BR
const TASK_STOPWORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'a', 'o', 'as', 'os', 'e', 'para', 'com', 'em', 'no', 'na', 'nos', 'nas', 'um', 'uma', 'que', 'por', 'ao', 'à', 'seu', 'sua']);

export function similarTaskTexts(a: string, b: string): boolean {
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const wordsA = norm(a).split(/\W+/).filter((w) => w.length > 2 && !TASK_STOPWORDS.has(w));
  const wordsB = norm(b).split(/\W+/).filter((w) => w.length > 2 && !TASK_STOPWORDS.has(w));
  if (wordsA.length === 0 || wordsB.length === 0) return false;
  const setB = new Set(wordsB);
  const shared = wordsA.filter((w) => setB.has(w)).length;
  return shared / Math.min(wordsA.length, wordsB.length) >= 0.6;
}

// Catálogo de profissionais — atribuições reais por categoria (Categ. CBO)
export const PROFESSIONALS: { id: TeamProfessionalId; name: string; role: string; duties: string; available: boolean }[] = [
  { id: 'medico', name: 'Médico(a) — você', role: 'Médico(a) da família (clínico)', duties: 'Consulta, diagnóstico, conduta, prescrição e orientações do atendimento.', available: true },
  { id: 'enfermeiro', name: 'Enf. Paula', role: 'Enfermeiro(a)', duties: 'Consultas de enfermagem, aferição de PA/glicemia, curativos, educação em saúde e grupos de autocuidado.', available: true },
  { id: 'tecnico', name: 'Tec. Ana (sala de procedimentos)', role: 'Técnico(a) de enfermagem', duties: 'Coleta de material para exames, verificação de sinais, aplicação de medicamentos na UBS.', available: true },
  { id: 'acs', name: 'ACS do território', role: 'Agente Comunitário de Saúde', duties: 'Visita domiciliar, busca ativa, acompanhamento de adesão, mapeamento do território e saneamento.', available: true },
  { id: 'dentista', name: 'Dent. Sandra', role: 'Cirurgião(ã)-dentista (eSB)', duties: 'Avaliação e tratamento odontológico, escuta de violência bucal, grupos de higiene oral.', available: true },
  { id: 'mental', name: 'eMulti / CAPS (saúde mental)', role: 'Equipe matricial de saúde mental', duties: 'Matriciamento de casos, apoio psicossocial, articulação CAPS/CRAS para cuidado em saúde mental.', available: true },
];

export function professionalOf(id: TeamProfessionalId) {
  return PROFESSIONALS.find((p) => p.id === id)!;
}

export type FollowSituation = 'regular' | 'atencao' | 'busca-ativa';

// Evolução registrada pelo jogador em um retorno do paciente
export interface EvolutionRecord {
  id: string;
  caseId: string;
  outcome: 'melhora' | 'persistencia' | 'piora';
  note: string;
  at: string;
}

export interface AttendanceRecord {
  id: string;
  caseId: string;
  patientName: string;
  score: number;
  susConfirmed: boolean;
  // resumo clínico do atendimento (preenchido na conclusão da consulta)
  diagnosis?: string; // diagnóstico ou hipótese escolhida
  conduct?: string; // conduta e orientações escolhidas
  problem: string; // problema de saúde identificado (queixa principal)
  // avaliação por 5 critérios (0-100 cada)
  criteria?: {
    anamnese: number;
    exameFisico: number;
    raciocinio: number;
    conduta: number;
    orientacoes: number;
  };
  at: string;
}

export interface VisitRecord {
  id: string;
  caseId: string;
  note: string;
  at: string;
}

 // Demanda de visita domiciliar identificada automaticamente (consulta médica) ou criada manualmente
export interface VisitDemandRecord {
  id: string;
  caseId: string;
  patientName: string;
  reason: string;
  origin: 'consulta' | 'manual';
  status: 'pendente' | 'encaminhada' | 'realizada';
  professional?: TeamProfessionalId; // para quem foi encaminhada
  taskId?: string; // tarefa correspondente na aba Equipe
  at: string;
}

// Faltosos marcados para busca ativa (caseIds)
export interface NoShowRecord {
  id: string;
  caseId: string;
  note: string;
  resolved: boolean;
  at: string;
  resolvedAt?: string;
}

export interface CollectiveActionRecord {
  id: string;
  kind: string;
  note: string;
  at: string;
}

// ===== Passo 6 — Ações coletivas e promoção da saúde =====
export type CollectivePlanStatus = 'planejada' | 'em andamento' | 'realizada';

// Necessidade coletiva identificada a partir dos dados dos outros módulos
export interface CollectiveSuggestion {
  needKey: string; // chave da necessidade (evita ações duplicadas para a mesma demanda)
  title: string;
  justification: string;
  objective: string;
  audience: string;
  priority: 'alta' | 'media' | 'baixa';
  caseId?: string; // caso de origem, quando aplicável
}

export interface CollectiveExecutionRecord {
  theme: string;
  guidance: string;
  audience: string;
  results: string;
  at: string;
}

// Ação coletiva planejada pela equipe (sugestão confirmada pelo jogador)
export interface CollectivePlanRecord {
  id: string;
  needKey: string;
  title: string;
  justification: string;
  objective: string;
  audience: string;
  priority: 'alta' | 'media' | 'baixa';
  professionals: TeamProfessionalId[];
  activityType: string;
  status: CollectivePlanStatus;
  taskIds: string[]; // tarefas correspondentes na aba Equipe
  execution?: CollectiveExecutionRecord;
  at: string;
  doneAt?: string;
}

export interface NoteRecord {
  id: string;
  text: string;
  at: string;
}

export interface PendingRecord {
  id: string;
  text: string;
  resolved: boolean;
  at: string;
}

export type ActivityKind = 'atendimento' | 'visita' | 'acao' | 'registro' | 'conquista' | 'pendente';

export interface ActivityEntry {
  id: string;
  kind: ActivityKind;
  text: string;
  at: string;
}

// Estado central compartilhado da UBS — persistido em uma única chave do localStorage
export interface UbsState {
  ubsName: string;
  phase: number; // 1..5 (regras de desbloqueio serão definidas depois)
  pc: number;
  attendances: AttendanceRecord[];
  teamHeard: NpcId[];
  visits: VisitRecord[];
  visitDemands: VisitDemandRecord[]; // demandas de visita domiciliar (pendências do território)
  noShows: NoShowRecord[]; // retornos perdidos — alimentam busca ativa e situação do paciente
  evolutions: EvolutionRecord[]; // evoluções registradas em retornos (melhora/persistência/piora)
  situations: Record<string, FollowSituation>; // caseId -> situação de acompanhamento
  collectiveActions: CollectiveActionRecord[];
  collectivePlans: CollectivePlanRecord[]; // ações coletivas planejadas/em andamento/realizadas
  notes: NoteRecord[];
  pendings: PendingRecord[];
  followUps: string[]; // caseIds em acompanhamento contínuo
  teamTasks: TeamTaskRecord[]; // tarefas da equipe multiprofissional
  achievements: string[];
  teamworkPoints: number; // progresso da medalha Trabalho em Equipe
  teamworkRewarded: string[]; // chaves das ações já pontuadas (evita recompensa duplicada)
  log: ActivityEntry[];
}

const STORAGE_KEY_BASE = 'ubs-central-state-v1';

function profileStorageKey(userKey: string | null): string {
  return userKey ? `${STORAGE_KEY_BASE}:${userKey}` : STORAGE_KEY_BASE;
}

export const TOTAL_PHASES = 5;

// Casos crônicos que entram em acompanhamento contínuo após o atendimento
export const CHRONIC_CASES = new Set(['jose', 'raimundo', 'camila']);

export const ACHIEVEMENTS: { id: string; name: string; description: string }[] = [
  { id: 'primeiro-atendimento', name: 'Primeiro acolhimento', description: 'Conclua seu primeiro atendimento na UBS.' },
  { id: 'plantao-completo', name: 'Plantão completo', description: 'Atenda todos os pacientes da fila.' },
  { id: 'equipe-em-sintonia', name: 'Equipe em sintonia', description: 'Registre escuta com a enfermagem, o ACS e a odontologia.' },
  { id: 'vigilancia-em-dia', name: 'Vigilância em dia', description: 'Conclua uma ficha de notificação.' },
  { id: 'educador-em-saude', name: 'Educador em saúde', description: 'Realize uma ação coletiva.' },
];

// Medalha Trabalho em Equipe: consultar enfermeiro(a), dentista e ACS durante os
// atendimentos e encaminhar corretamente atividades na aba Equipe. Uma única medalha
// concentra todo o progresso; cada ação pontua uma única vez.
export const TEAMWORK_MEDAL = {
  id: 'trabalho-em-equipe',
  name: 'Trabalho em Equipe',
  goal: 60,
  heardPoints: 10,
  referralPoints: 10,
} as const;

export interface TeamworkMedalInfo {
  points: number;
  goal: number;
  unlocked: boolean;
}

export function teamworkMedalInfo(state: UbsState): TeamworkMedalInfo {
  const points = state.teamworkPoints ?? 0;
  return { points, goal: TEAMWORK_MEDAL.goal, unlocked: points >= TEAMWORK_MEDAL.goal };
}

// Concede pontos da medalha uma única vez por chave de ação (id da ação).
// Devolve o novo estado, quantos pontos entraram e se a medalha desbloqueou agora.
export function awardTeamwork(
  state: UbsState,
  actionKey: string,
  points: number,
): { state: UbsState; gained: number; unlockedNow: boolean } {
  const rewarded = state.teamworkRewarded ?? [];
  if (rewarded.includes(actionKey) || points <= 0) return { state, gained: 0, unlockedNow: false };
  const before = state.teamworkPoints ?? 0;
  const after = before + points;
  const wasUnlocked = before >= TEAMWORK_MEDAL.goal;
  return {
    state: {
      ...state,
      teamworkPoints: after,
      teamworkRewarded: [...rewarded, actionKey],
      achievements: after >= TEAMWORK_MEDAL.goal && !state.achievements.includes(TEAMWORK_MEDAL.id)
        ? [...state.achievements, TEAMWORK_MEDAL.id]
        : state.achievements,
      log: [
        logEntry('conquista', `Trabalho em Equipe: +${points} pts${after >= TEAMWORK_MEDAL.goal && !wasUnlocked ? ' — medalha desbloqueada!' : ''}`),
        ...state.log,
      ],
    },
    gained: points,
    unlockedNow: after >= TEAMWORK_MEDAL.goal && !wasUnlocked,
  };
}

export function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function logEntry(kind: ActivityKind, text: string): ActivityEntry {
  return { id: uid(), kind, text, at: new Date().toISOString() };
}

export function defaultUbsState(): UbsState {
  return {
    ubsName: 'UBS Bem Viver',
    phase: 1,
    pc: 0,
    attendances: [],
    teamHeard: [],
    visits: [],
    visitDemands: [],
    noShows: [],
    evolutions: [],
    situations: {},
    collectiveActions: [],
    collectivePlans: [],
    notes: [],
    pendings: [],
    followUps: [],
    teamTasks: [],
    achievements: [],
    teamworkPoints: 0,
    teamworkRewarded: [],
    log: [],
  };
}

export function loadUbsState(userKey: string | null = null): UbsState {
  try {
    const raw = localStorage.getItem(profileStorageKey(userKey));
    if (!raw) return defaultUbsState();
    const parsed = { ...defaultUbsState(), ...(JSON.parse(raw) as Partial<UbsState>) };
    // migração: tarefas salvas antes do quadro multiprofissional não têm status/professional
    const validStatuses = new Set(['pendente', 'em andamento', 'concluída']);
    const validPros = new Set(PROFESSIONALS.map((p) => p.id));
    parsed.teamTasks = (parsed.teamTasks ?? []).map((t) => ({
      ...t,
      professional: validPros.has(t.professional) ? t.professional : 'acs',
      status: validStatuses.has(t.status) ? t.status : 'pendente',
    }));
    return parsed;
  } catch {
    return defaultUbsState();
  }
}

export function saveUbsState(state: UbsState, userKey: string | null = null) {
  try {
    localStorage.setItem(profileStorageKey(userKey), JSON.stringify(state));
  } catch {
    /* armazenamento indisponível: segue em memória */
  }
}

// Apaga o save da conta logada (botão "Reiniciar perfil") e devolve o estado padrão
export function resetUbsState(userKey: string): UbsState {
  try {
    localStorage.removeItem(profileStorageKey(userKey));
  } catch {
    /* armazenamento indisponível */
  }
  return defaultUbsState();
}

// Avalia conquistas sobre o estado e devolve o estado atualizado (com log das novas)
export function checkAchievements(state: UbsState): UbsState {
  const attended = new Set(attendedCaseIds(state));
  const unlocked = new Set(state.achievements);
  const log = [...state.log];
  const add = (id: string, cond: boolean) => {
    if (cond && !unlocked.has(id)) {
      unlocked.add(id);
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (def) log.push(logEntry('conquista', `Conquista desbloqueada: ${def.name}.`));
    }
  };
  add('primeiro-atendimento', attended.size >= 1);
  add('plantao-completo', QUEUE.every((id) => attended.has(id)));
  add('equipe-em-sintonia', state.teamHeard.length >= 3);
  add('vigilancia-em-dia', state.attendances.some((a) => a.susConfirmed));
  add('educador-em-saude', state.collectiveActions.length >= 1);
  if (unlocked.size === state.achievements.length) return state;
  return { ...state, achievements: [...unlocked], log };
}

export function attendedCaseIds(state: UbsState): string[] {
  return Array.from(new Set(state.attendances.map((a) => a.caseId)));
}

export type PatientStatus = 'fila' | 'atendido' | 'acompanhamento';

export function patientStatus(state: UbsState, caseId: string): PatientStatus {
  if (state.followUps.includes(caseId)) return 'acompanhamento';
  if (attendedCaseIds(state).includes(caseId)) return 'atendido';
  return 'fila';
}

// ===== Vínculo e acompanhamento longitudinal =====

export const SITUATION_META: Record<FollowSituation, { label: string; tone: string; description: string }> = {
  regular: { label: 'Regular', tone: 'bg-emerald-100 text-emerald-700', description: 'Acompanhamento adequado, sem pendências importantes.' },
  atencao: { label: 'Em atenção', tone: 'bg-amber-100 text-amber-700', description: 'Necessita acompanhamento ou reavaliação pela equipe.' },
  'busca-ativa': { label: 'Busca ativa', tone: 'bg-rose-100 text-rose-700', description: 'Faltoso — a equipe precisa localizar o paciente.' },
};

// Situação do paciente derivada do histórico real (não é uma pontuação):
// faltoso marcado > piora/persistência pendente > tarefa em aberto/followUp > regular
export function followSituationOf(state: UbsState, caseId: string): FollowSituation {
  if ((state.situations[caseId] as FollowSituation | undefined) === 'busca-ativa') return 'busca-ativa';
  if (state.noShows.some((n) => n.caseId === caseId && !n.resolved)) return 'busca-ativa';
  const lastEvo = state.evolutions.filter((e) => e.caseId === caseId).slice(-1)[0];
  if (lastEvo?.outcome === 'piora' || lastEvo?.outcome === 'persistencia') return 'atencao';
  if (state.situations[caseId] === 'regular') return 'regular';
  const hasOpenTask = state.teamTasks.some((t) => t.caseId === caseId && t.status !== 'concluída');
  if (hasOpenTask || state.followUps.includes(caseId)) return 'atencao';
  return 'regular';
}

// Problema de saúde identificado no paciente (queixa da consulta mais recente)
export function problemOf(state: UbsState, caseId: string): string | null {
  const a = state.attendances.filter((x) => x.caseId === caseId).slice(-1)[0];
  return a?.problem ?? null;
}

// Se o último registro do paciente for piora/persistência e ainda não houver
// tarefa em aberto para reavaliação médica, sinaliza a necessidade.
export function needsReevaluation(state: UbsState, caseId: string): boolean {
  const lastEvo = state.evolutions.filter((e) => e.caseId === caseId).slice(-1)[0];
  if (!lastEvo || (lastEvo.outcome !== 'piora' && lastEvo.outcome !== 'persistencia')) return false;
  return !state.teamTasks.some(
    (t) => t.caseId === caseId && t.professional === 'medico' && t.status !== 'concluída',
  );
}

// ===== Passo 6 — motor de sugestões de ações coletivas =====
// Gera sugestões a partir dos dados reais dos módulos: atendimentos (diagnósticos),
// território (demandas de visita), acompanhamento (evoluções piora/persistência) e
// escuta da equipe. Só sugere o que tem justificativa concreta nos dados.

const DIAGNOSIS_RULES: { keywords: string[]; needKey: string; title: string; objective: string; audience: string; priority: 'alta' | 'media' | 'baixa' }[] = [
  {
    keywords: ['hipertens', 'pressão'],
    needKey: 'grupo-hipertensos',
    title: 'Grupo de hipertensos',
    objective: 'Melhorar o controle da pressão arterial dos usuários da microárea por meio de educação em saúde e autocuidado.',
    audience: 'Pacientes com hipertensão acompanhados pela equipe',
    priority: 'alta',
  },
  {
    keywords: ['diabet', 'glicemia'],
    needKey: 'educacao-diabetes',
    title: 'Ação educativa sobre diabetes',
    objective: 'Apoiar o controle glicêmico e a adesão ao tratamento das pessoas com diabetes do território.',
    audience: 'Pacientes com diabetes e pré-diabetes da microárea',
    priority: 'media',
  },
  {
    keywords: ['ansiedade', 'violência', 'saúde mental', 'transtorno de ansiedade'],
    needKey: 'rodada-saude-mental',
    title: 'Roda de conversa em saúde mental',
    objective: 'Fortalecer vínculos e rede de proteção para usuários expostos a sofrimento psíquico e violência.',
    audience: 'Moradores do território em situação de vulnerabilidade psicosocial',
    priority: 'alta',
  },
  {
    keywords: ['tuberculose', 'tosse'],
    needKey: 'educacao-tb',
    title: 'Ação educativa sobre tuberculose',
    objective: 'Reduzir abandono do tratamento e esclarecer contatos sobre transmissão e investigação.',
    audience: 'Familiares e contatos de casos de tuberculose',
    priority: 'alta',
  },
  {
    keywords: ['dengue', 'arbovirose'],
    needKey: 'campanha-dengue',
    title: 'Campanha de prevenção de arboviroses',
    objective: 'Mobilizar a comunidade para eliminação de focos de água parada e redução de casos febris.',
    audience: 'Comunidade do território, especialmente áreas com focos identificados',
    priority: 'alta',
  },
  {
    keywords: ['infecção urinária', 'cistite', 'itu'],
    needKey: 'educacao-saude-mulher',
    title: 'Ação educativa sobre saúde da mulher',
    objective: 'Orientar sobre higiene, hidratação e prevenção de infecções urinárias de repetição.',
    audience: 'Mulheres da microárea em idade fértil',
    priority: 'media',
  },
  {
    keywords: ['saúde do homem'],
    needKey: 'roda-saude-homem',
    title: 'Roda de conversa — saúde do homem',
    objective: 'Ampliar o acesso dos homens aos serviços de atenção primária e ao autocuidado.',
    audience: 'Homens adultos do território',
    priority: 'baixa',
  },
];

export function collectiveSuggestions(state: UbsState): CollectiveSuggestion[] {
  const suggestions: CollectiveSuggestion[] = [];
  const seen = new Set<string>();
  const diagnoses = state.attendances
    .map((a) => `${a.diagnosis ?? ''} ${a.problem ?? ''}`)
    .join(' ')
    .toLowerCase();

  // regras por diagnóstico/problemada registrada
  for (const rule of DIAGNOSIS_RULES) {
    if (seen.has(rule.needKey)) continue;
    const matched = rule.keywords.filter((k) => diagnoses.includes(k));
    if (matched.length === 0) continue;
    seen.add(rule.needKey);
    suggestions.push({
      needKey: rule.needKey,
      title: rule.title,
      justification: `Identificado nos atendimentos da unidade: ${matched.join(', ')} — constatado no diagnóstico/queixa de pacientes atendidos.`,
      objective: rule.objective,
      audience: rule.audience,
      priority: rule.priority,
    });
  }

  // território: demandas de visita de origem consulta (dificuldade de locomoção/locomoção/acamada)
  const immobile = (state.visitDemands ?? []).filter((d) => /locomoção|acamad/i.test(d.reason));
  if (immobile.length > 0 && !seen.has('grupo-acamados')) {
    seen.add('grupo-acamados');
    const names = Array.from(new Set(immobile.map((d) => d.patientName.split(' ')[0]))).join(', ');
    suggestions.push({
      needKey: 'grupo-acamados',
      title: 'Cuidado a pessoas acamadas e com dificuldade de locomoção',
      justification: `O território apresenta pacientes com dificuldade de locomoção/acamados (registrados nas visitas: ${names}).`,
      objective: 'Organizar cuidados domiciliares e apoio à família de pessoas acamadas do território.',
      audience: 'Pessoas acamadas ou com dificuldade de locomoção e suas famílias',
      priority: 'alta',
    });
  }

  // acompanhamento: piora/persistência em casos crônicos
  const worsening = state.evolutions.filter((e) => e.outcome === 'piora' || e.outcome === 'persistencia');
  if (worsening.length > 0 && !seen.has('grupo-adesao-cronicos')) {
    seen.add('grupo-adesao-cronicos');
    suggestions.push({
      needKey: 'grupo-adesao-cronicos',
      title: 'Grupo de adesão ao tratamento de condições crônicas',
      justification: `Registradas ${worsening.length} evolução(ões) de piora ou persistência no acompanhamento — indica dificuldade de adesão ao tratamento.`,
      objective: 'Reforçar adesão ao tratamento e autocuidado de usuários com condição crônica.',
      audience: 'Usuários em acompanhamento contínuo com piora ou persistência',
      priority: 'media',
    });
  }

  // faltosos em retorno — busca ativa e vínculo
  if (state.noShows.some((n) => !n.resolved) && !seen.has('acao-vinculo-faltosos')) {
    seen.add('acao-vinculo-faltosos');
    suggestions.push({
      needKey: 'acao-vinculo-faltosos',
      title: 'Ação de vínculo e acolhimento de faltosos',
      justification: 'Pacientes faltosos em retorno permanecem sem resolução — sinal de barreiras de acesso ou vínculo frágil.',
      objective: 'Reconduzir faltosos ao cuidado e fortalecer o vínculo com a unidade.',
      audience: 'Pacientes que faltaram a retornos agendados',
      priority: 'media',
    });
  }

  // escuta da equipe: se os três profissionais foram ouvidos, sugere integração
  if (state.teamHeard.length >= 3 && !seen.has('integracao-equipe')) {
    seen.add('integracao-equipe');
    suggestions.push({
      needKey: 'integracao-equipe',
      title: 'Reunião de compartilhamento de casos da equipe',
      justification: 'A equipe foi consultada nos atendimentos e há casos em comum para compartilhar — apoia o matriciamento e o cuidado integral.',
      objective: 'Alinhar condutas e encaminhamentos entre médicos, enfermagem, ACS e odontologia.',
      audience: 'Profissionais da equipe da UBS',
      priority: 'baixa',
    });
  }

  // não sugere necessidade que já tenha ação planejada ou em andamento (evita duplicidade)
  const activeNeeds = new Set((state.collectivePlans ?? []).filter((p) => p.status !== 'realizada').map((p) => p.needKey));
  return suggestions.filter((s) => !activeNeeds.has(s.needKey));
}

// Situação da ação coletiva a partir do estado das tarefas vinculadas
export function collectiveActionStatus(state: UbsState, plan: CollectivePlanRecord): CollectivePlanStatus {
  if (plan.status === 'realizada') return 'realizada';
  if (!plan.taskIds || plan.taskIds.length === 0) return plan.status;
  const tasks = (state.teamTasks ?? []).filter((t) => plan.taskIds.includes(t.id));
  if (tasks.length === 0) return plan.status;
  if (tasks.every((t) => t.status === 'concluída')) return 'realizada';
  if (tasks.some((t) => t.status === 'em andamento' || t.status === 'concluída')) return 'em andamento';
  return plan.status;
}
