import { useEffect, useMemo, useRef, useState } from 'react';
import type { ClinicalCase, NpcId } from '@/types';
import { ANAMNESIS_CATEGORIES, MICROAREAS, NO_ANSWERS, PHYSICAL_SYSTEMS } from '@/types';
import {
  ClipboardList, Stethoscope, FlaskConical, FileCheck2, CheckCircle2, XCircle,
  Activity, Info, Search, MapPin, HeartPulse, FileText, Award, X, ShieldCheck, Smile, MessageCircleHeart,
} from 'lucide-react';

interface Props {
  kase: ClinicalCase;
  onTeamBlockOpen: (npc: NpcId) => void;
  onClose: () => void;
  onFinish: (caseId: string, score: number, susConfirmed: boolean, criteria: CaseCriteria, summary: CaseSummary) => void;
}

export interface CaseCriteria {
  anamnese: number;
  exameFisico: number;
  raciocinio: number;
  conduta: number;
  orientacoes: number;
}

// Resumo clínico registrado no histórico do paciente ao concluir a consulta
export interface CaseSummary {
  problem: string;
  diagnosis: string;
  conduct: string;
}

type TabId = 'resumo' | 'anamnese' | 'fisico' | 'exames' | 'diagnostico' | 'orientacoes';

const TABS: { id: TabId; label: string; icon: typeof ClipboardList }[] = [
  { id: 'resumo', label: 'Resumo & Território', icon: FileText },
  { id: 'anamnese', label: 'Anamnese', icon: ClipboardList },
  { id: 'fisico', label: 'Exame Físico', icon: Stethoscope },
  { id: 'exames', label: 'Exames da UBS', icon: FlaskConical },
  { id: 'diagnostico', label: 'Diagnóstico e Conduta', icon: FileCheck2 },
  { id: 'orientacoes', label: 'Orientações', icon: MessageCircleHeart },
];

function ScoreBadge({ score }: { score: number }) {
  const tone =
    score >= 90 ? 'from-emerald-400 to-teal-400'
    : score >= 70 ? 'from-amber-300 to-yellow-400'
    : 'from-rose-400 to-red-400';
  return (
    <div className={`flex items-center gap-1.5 rounded-full bg-gradient-to-r ${tone} px-3.5 py-1 text-white shadow`}>
      <Award className="h-4 w-4" />
      <span className="text-sm font-extrabold tabular-nums">{score}</span>
      <span className="text-xs font-bold opacity-90">/100 pts</span>
    </div>
  );
}

export default function RecordModal({ kase, onTeamBlockOpen, onClose, onFinish }: Props) {
  const [tab, setTab] = useState<TabId>('resumo');
  const [score, setScore] = useState(100);
  const [asked, setAsked] = useState<Set<string>>(new Set());
  const [examined, setExamined] = useState<Set<number>>(new Set());
  const [ordered, setOrdered] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [openCats, setOpenCats] = useState<Set<number>>(new Set());
  const [diagPick, setDiagPick] = useState<number | null>(null);
  const [condPick, setCondPick] = useState<number | null>(null);
  const [susDone, setSusDone] = useState(false);
  const [fichaForm, setFichaForm] = useState({ tipo: '', agravo: '', prazo: '', criterio: '', local: '', acao: '' });

  function Field({ label, children }: { label: string; children: React.ReactNode }) {
    return (
      <label className="block">
        <span className="mb-1 block text-[11px] font-extrabold uppercase tracking-wide text-slate-400">{label}</span>
        {children}
      </label>
    );
  }
  const [diagSearch, setDiagSearch] = useState('');
  const [openBlocks, setOpenBlocks] = useState<Set<string>>(new Set());

  const openTeamBlock = (id: string, npc: NpcId) => {
    if (openBlocks.has(id)) return;
    const nextBlocks = new Set(openBlocks).add(id);
    setOpenBlocks(nextBlocks);
    onTeamBlockOpen(npc);
    // medalhinha: feedback ao consultar um profissional da equipe
    const required = ['triagem', 'acs', ...(kase.dental ? ['dental'] : [])];
    const heardAllNow = required.every((b) => nextBlocks.has(b));
    showMedalToast(
      'gold',
      heardAllNow
        ? TEAMWORK_CONGRATS_MSG
        : 'Você consultou um profissional da equipe. Isso vale pontos para a medalha Trabalho em Equipe!',
    );
  };
  const [orientPick, setOrientPick] = useState<number | null>(null);
  const [teamBlockNotice, setTeamBlockNotice] = useState<string | null>(null);
  const [penaltyNotice, setPenaltyNotice] = useState<string[]>([]);

  // medalhinha flutuante: mensagem rápida estilo medalha (equipe ou erro)
  const [medalToast, setMedalToast] = useState<{ tone: 'gold' | 'rose'; text: string } | null>(null);
  const medalTimer = useRef<number | null>(null);
  const showMedalToast = (tone: 'gold' | 'rose', text: string) => {
    setMedalToast({ tone, text });
    if (medalTimer.current) window.clearTimeout(medalTimer.current);
    medalTimer.current = window.setTimeout(() => setMedalToast(null), 4200);
  };
  useEffect(() => () => {
    if (medalTimer.current) window.clearTimeout(medalTimer.current);
  }, []);

  // mensagens e regras da medalha Trabalho em Equipe
  const TEAMWORK_BLOCK_MSG = 'Sabia que existem outras salas além da sua? Os profissionais lá dentro até respondem quando você chama e sabem acolher e resolver problemas. Volte e peça ajuda!';
  const TEAMWORK_CONGRATS_MSG = 'Você provou que o médico da família brilha muito mais quando joga em time. Parabéns por estar construindo vínculos!';
  const requiredBlocks = ['triagem', 'acs', ...(kase.dental ? ['dental'] : [])];
  const allTeamHeard = requiredBlocks.every((b) => openBlocks.has(b));

  const done = diagPick !== null && condPick !== null;
  const correctAll = done && kase.diagnosis[diagPick!].correct && kase.conduct[condPick!].correct;
  const micro = MICROAREAS[kase.microarea];

  const diagSuggestions = useMemo(() => {
    const q = diagSearch.trim().toLowerCase();
    if (!q) return [];
    return kase.diagnosis.map((d, i) => ({ i, text: d.text })).filter((d) => d.text.toLowerCase().includes(q));
  }, [diagSearch, kase.diagnosis]);

  const diagResolved = diagPick !== null;

  const filteredCats = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ANAMNESIS_CATEGORIES;
    return ANAMNESIS_CATEGORIES.map((c) => ({
      ...c,
      questions: c.questions.filter((question) => question.toLowerCase().includes(q)),
    })).filter((c) => c.questions.length > 0 || c.name.toLowerCase().includes(q));
  }, [search]);

  const answerOf = (catId: number, q: string) =>
    kase.anamnesis[`${catId}:${q}`] ?? kase.categoryFallback[catId] ?? NO_ANSWERS[0];

  const ask = (catId: number, q: string) => {
    const key = `${catId}:${q}`;
    if (asked.has(key)) return;
    setAsked((prev) => new Set(prev).add(key));
    setScore((s) => Math.max(0, s - 2));
  };

  const examine = (id: number, cost: number) => {
    if (examined.has(id)) return;
    setExamined((prev) => new Set(prev).add(id));
    setScore((s) => Math.max(0, s - cost));
  };

  const orderExam = (id: string) => {
    if (ordered.has(id)) return;
    setOrdered((prev) => new Set(prev).add(id));
    setScore((s) => Math.max(0, s - 2));
  };

  const fichaTipos = ['FIN (notificação padrão)', 'FII (investigação por agravo)', 'Ficha de Surto', 'Notificação Negativa'];
  const fichaAgravos = ['Arboviroses (Dengue/Chikungunya/Zika)', 'Violência Interpessoal/Autoprovocada', 'ISTs (Sífilis/HIV/Hepatites)', 'Tuberculose', 'Hanseníase', 'Acidente de Trabalho/Biológico', 'Intoxicação Exógena/Animais Peçonhentos', 'Surto de Doença Diarreica Aguda'];
  const fichaPrazos = ['Imediata (24h)', 'Semanal'];
  const fichaLocais = ['Casa', 'Trabalho', 'Escola', 'Área de foco'];
  const fichaAcoes = ['Visita domiciliar', 'Vacinação de bloqueio', 'Encaminhamento à UPA', 'Acionar rede de proteção', 'Controle vetorial no território'];
  const fichaCompleta = Object.values(fichaForm).every((v) => v !== '');

  const correctIdx = kase.diagnosis.findIndex((d) => d.correct);
  const correctOrientation = kase.orientation.find((o) => o.correct);

  const evaluate = () => {
    const keyIds = kase.keyPhysical ?? [];
    const keyExamined = keyIds.filter((id) => examined.has(id)).length;
    const totalQs = Object.keys(kase.anamnesis).length;
    const answered = Object.keys(kase.anamnesis).filter((key) => asked.has(key)).length;
    // sem prêmio por excesso: só o que o caso responde conta; exames fora dos pertinentes não somam
    const criteria: CaseCriteria = {
      anamnese: totalQs === 0 ? 100 : Math.round((answered / totalQs) * 100),
      exameFisico: keyIds.length === 0 ? 100 : Math.round((keyExamined / keyIds.length) * 100),
      raciocinio: diagPick !== null && kase.diagnosis[diagPick].correct ? 100 : 0,
      conduta: condPick !== null && kase.conduct[condPick].correct ? 100 : 0,
      orientacoes: orientPick !== null && kase.orientation[orientPick].correct ? 100 : 0,
    };
    const finalScore = Math.round(
      criteria.anamnese * 0.25 +
      criteria.exameFisico * 0.2 +
      criteria.raciocinio * 0.25 +
      criteria.conduta * 0.2 +
      criteria.orientacoes * 0.1,
    );
    return { criteria, finalScore };
  };

  const finish = () => {
    // bloqueia a finalização se as mensagens dos profissionais não foram abertas
    if (!allTeamHeard) {
      setTeamBlockNotice(TEAMWORK_BLOCK_MSG);
      return;
    }
    setTeamBlockNotice(null);
    const { criteria, finalScore } = evaluate();
    const summary: CaseSummary = {
      problem: kase.complaint,
      diagnosis: kase.diagnosis[diagPick ?? correctIdx]?.text ?? '',
      conduct: kase.conduct[condPick ?? kase.conduct.findIndex((c) => c.correct)]?.text ?? '',
    };
    onFinish(kase.id, finalScore, susDone || !kase.susForm, criteria, summary);
  };

  const unansweredQs = kase.anamnesis && Object.keys(kase.anamnesis).filter((key) => !asked.has(key));
  const unexamined = PHYSICAL_SYSTEMS.filter((s) => !examined.has(s.id));
  const correctConduct = kase.conduct.find((c) => c.correct);
  const diseaseExplain = kase.diagnosis.find((d) => d.correct)?.feedback ?? '';

  const pickDiagnosis = (i: number) => {
    if (diagPick !== null) return;
    setDiagPick(i);
    if (!kase.diagnosis[i].correct) {
      // desconto único, sem segundas tentativas: diagnóstico incorreto
      setScore((s) => Math.max(0, s - 30));
      setPenaltyNotice((p) => [...p, 'Diagnóstico incorreto: -30 pontos.']);
      showMedalToast('rose', 'Diagnóstico incorreto: -30 pontos.');
    }
  };

  const pickConduct = (i: number) => {
    if (condPick !== null) return;
    setCondPick(i);
    if (!kase.conduct[i].correct) {
      // desconto único por decisão: conduta incorreta
      setScore((s) => Math.max(0, s - 30));
      setPenaltyNotice((p) => [...p, 'Conduta incorreta: -30 pontos.']);
      showMedalToast('rose', 'Conduta incorreta: -30 pontos.');
    }
  };

  // avaliação exibida na tela final (mesma usada no finish)
  const finalEval = done && orientPick !== null ? evaluate() : null;
  const caseFullyDone = finalEval !== null;
  const CRITERION_LABELS: { key: keyof CaseCriteria; label: string }[] = [
    { key: 'anamnese', label: 'Anamnese' },
    { key: 'exameFisico', label: 'Exame físico' },
    { key: 'raciocinio', label: 'Raciocínio clínico' },
    { key: 'conduta', label: 'Conduta' },
    { key: 'orientacoes', label: 'Orientações ao paciente' },
  ];

  const findingOf = (sysId: number) => kase.physical[sysId] ?? 'Sem alterações.';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 backdrop-blur-sm p-2 md:p-6" role="dialog" aria-modal="true">
      <div className="flex h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl bg-slate-50 shadow-2xl ring-1 ring-slate-200">
        {/* header */}
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-teal-400 to-emerald-400 px-5 py-3.5 text-white">
          <div className="min-w-0">
            <h2 className="text-lg leading-tight font-extrabold">Prontuário Eletrônico</h2>
            <p className="text-sm font-semibold text-emerald-50/90 truncate">{kase.name}, {kase.age}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ScoreBadge score={score} />
            <button onClick={onClose} aria-label="Fechar" className="rounded-full bg-white/20 hover:bg-white/35 p-2 transition">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* tabs */}
        <div className="flex overflow-x-auto bg-white border-b-2 border-slate-100">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex min-w-fit flex-1 items-center justify-center gap-1.5 px-3 py-2.5 text-xs md:text-sm font-bold transition ${
                  active ? 'text-teal-600 bg-teal-50 border-b-4 border-teal-400' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* medalhinha flutuante (equipe ou erro) */}
        {medalToast && (
          <div className="pointer-events-none fixed left-1/2 top-6 z-[60] -translate-x-1/2 px-2">
            <div
              className={`flex items-start gap-3 rounded-full py-2.5 pl-3 pr-5 shadow-2xl ring-2 ${
                medalToast.tone === 'gold' ? 'bg-gradient-to-r from-amber-100 to-yellow-50 ring-amber-400' : 'bg-gradient-to-r from-rose-100 to-red-50 ring-rose-400'
              }`}>
              <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow ${
                medalToast.tone === 'gold' ? 'bg-gradient-to-br from-amber-300 to-yellow-500' : 'bg-gradient-to-br from-rose-400 to-red-500'
              }`}>
                {medalToast.tone === 'gold' ? <Award className="h-5 w-5" /> : <XCircle className="h-5 w-5" />}
              </span>
              <p className={`max-w-xs text-sm font-extrabold leading-snug ${medalToast.tone === 'gold' ? 'text-amber-900' : 'text-rose-900'}`}>
                {medalToast.text}
              </p>
            </div>
          </div>
        )}

        {/* body */}
        <div className="flex-1 overflow-y-auto p-4 md:p-6">
          {/* aviso: tentou finalizar sem consultar as mensagens da equipe */}
          {teamBlockNotice && (
            <div className="mb-4 flex items-start justify-between gap-3 rounded-2xl bg-amber-50 p-4 ring-2 ring-amber-300">
              <p className="text-sm font-bold text-amber-900 leading-relaxed">{teamBlockNotice}</p>
              <button onClick={() => setTeamBlockNotice(null)} aria-label="Fechar aviso" className="shrink-0 rounded-full bg-amber-200/70 px-2.5 py-1 text-xs font-extrabold text-amber-800 transition hover:bg-amber-200">OK</button>
            </div>
          )}
          {/* RESUMO */}
          {tab === 'resumo' && (
            <div className="space-y-4">
              <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 shadow-sm">
                <p className="text-xs font-extrabold uppercase tracking-wide text-teal-600 mb-1">Queixa principal</p>
                <p className="text-lg font-extrabold text-slate-800 leading-snug">"{kase.complaint}"</p>
                <div className="mt-3 flex items-start gap-2 rounded-2xl bg-sky-50 p-3 text-sm text-slate-600 ring-1 ring-sky-100">
                  <Info className="h-4 w-4 mt-0.5 shrink-0 text-sky-500" />
                  <span><strong className="text-sky-700">Como chegou:</strong> {kase.arrivedHow}</span>
                </div>
              </div>

              {/* TRIAGEM — recolhida até abrir */}
              <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 shadow-sm">
                <p className="text-xs font-extrabold uppercase tracking-wide text-teal-600 mb-3 flex items-center gap-1.5">
                  <HeartPulse className="h-4 w-4" /> Triagem da Enfermagem (Enf. Paula)
                </p>
                {openBlocks.has('triagem') ? (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    {[
                      { label: 'PA', value: kase.triage.pa },
                      { label: 'FC', value: kase.triage.fc },
                      { label: 'FR', value: kase.triage.fr },
                      { label: 'Temperatura', value: kase.triage.tax },
                      { label: 'SatO2', value: kase.triage.sat },
                    ].map((v) => (
                      <div key={v.label} className="rounded-2xl bg-slate-50 p-3 text-center ring-1 ring-slate-100">
                        <p className="text-[10px] font-extrabold uppercase tracking-wide text-slate-400">{v.label}</p>
                        <p className="mt-0.5 text-sm font-extrabold text-slate-700 leading-tight">{v.value}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <button
                    onClick={() => openTeamBlock('triagem', 'enfermeira')}
                    className="w-full rounded-2xl bg-gradient-to-r from-sky-400 to-sky-500 hover:from-sky-500 hover:to-sky-600 px-4 py-2.5 text-sm font-extrabold text-white transition active:scale-[0.98]"
                  >
                    Abrir triagem e sinais vitais
                  </button>
                )}
              </div>

              {/* MICROÁREA / ACS — recolhida até abrir */}
              <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-teal-600 flex items-center gap-1.5">
                    <MapPin className="h-4 w-4" /> {micro.name}
                  </p>
                  {openBlocks.has('acs') && <span className={`rounded-full px-3 py-1 text-xs font-extrabold ring-2 ${micro.riscoTone}`}>Risco: {micro.risco}</span>}
                </div>
                <p className="text-sm font-extrabold text-slate-700">{micro.acs}</p>
                {openBlocks.has('acs') ? (
                  <div className="mt-3 rounded-2xl bg-emerald-50 p-3.5 ring-1 ring-emerald-100">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-emerald-600 mb-1">O que a(o) {micro.acs} relata deste paciente</p>
                    <p className="text-sm text-slate-600 leading-relaxed">{kase.acsNote}</p>
                  </div>
                ) : (
                  <button
                    onClick={() => openTeamBlock('acs', 'acs')}
                    className="mt-2 w-full rounded-2xl bg-gradient-to-r from-green-400 to-green-500 hover:from-green-500 hover:to-green-600 px-4 py-2.5 text-sm font-extrabold text-white transition active:scale-[0.98]"
                  >
                    Abrir relato do ACS / contexto do território
                  </button>
                )}
              </div>

              {/* ODONTOLOGIA — recolhida até abrir */}
              {kase.dental && (
                <div className="rounded-3xl bg-white p-5 ring-1 ring-slate-200 shadow-sm">
                  <p className="text-xs font-extrabold uppercase tracking-wide text-pink-500 mb-3 flex items-center gap-1.5">
                    <Smile className="h-4 w-4" /> Odontologia (eSB — Dent. Sandra)
                  </p>
                  {openBlocks.has('dental') ? (
                    <p className="text-sm text-slate-600">{kase.dental}</p>
                  ) : (
                    <button
                      onClick={() => openTeamBlock('dental', 'dentista')}
                      className="w-full rounded-2xl bg-gradient-to-r from-pink-400 to-rose-400 hover:from-pink-500 hover:to-rose-500 px-4 py-2.5 text-sm font-extrabold text-white transition active:scale-[0.98]"
                    >
                      Abrir avaliação odontológica
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ANAMNESE */}
          {tab === 'anamnese' && (
            <div className="space-y-3">
              <div className="sticky top-0 z-10 -m-1 mb-2 rounded-2xl bg-white/95 p-2 shadow-sm ring-1 ring-slate-100 backdrop-blur">
                <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 ring-1 ring-slate-200">
                  <Search className="h-4 w-4 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar pergunta ou categoria..."
                    className="w-full bg-transparent py-2.5 text-sm text-slate-700 placeholder:text-slate-300 focus:outline-none"
                  />
                </div>
                <p className="mt-1.5 px-2 text-xs text-slate-400 flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5" /> Cada pergunta custa 2 pontos. Investigue com direcionamento!
                </p>
              </div>

              {filteredCats.map((cat) => {
                const open = openCats.has(cat.id);
                const catAsked = cat.questions.filter((q) => asked.has(`${cat.id}:${q}`)).length;
                return (
                  <div key={cat.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm">
                    <button
                      onClick={() =>
                        setOpenCats((prev) => {
                          const next = new Set(prev);
                          if (next.has(cat.id)) next.delete(cat.id);
                          else next.add(cat.id);
                          return next;
                        })
                      }
                      className="flex w-full items-center justify-between px-4 py-3 font-extrabold text-slate-700 hover:bg-teal-50 transition"
                    >
                      <span className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-teal-100 text-xs text-teal-700">{cat.id}</span>
                        {cat.name}
                      </span>
                      <span className="flex items-center gap-2">
                        {catAsked > 0 && (
                          <span className="rounded-full bg-teal-100 px-2 py-0.5 text-xs font-extrabold text-teal-700">{catAsked}/{cat.questions.length}</span>
                        )}
                        <span className={`transition-transform text-slate-400 ${open ? 'rotate-180' : ''}`}>▾</span>
                      </span>
                    </button>
                    {open && (
                      <div className="border-t border-slate-100 p-2 space-y-1.5">
                        {cat.questions.map((q) => {
                          const key = `${cat.id}:${q}`;
                          const isAsked = asked.has(key);
                          return (
                            <div key={key} className="rounded-xl bg-slate-50 ring-1 ring-slate-100">
                              <button
                                onClick={() => ask(cat.id, q)}
                                disabled={isAsked}
                                className={`w-full px-3.5 py-2.5 text-left text-sm font-bold transition ${
                                  isAsked ? 'text-slate-400 cursor-default' : 'text-slate-600 hover:text-teal-700 hover:bg-teal-50/60 rounded-xl'
                                }`}
                              >
                                {q}
                              </button>
                              {isAsked && (
                                <p className="border-t border-dashed border-slate-200 px-3.5 py-2.5 text-sm text-slate-600 italic">
                                  {answerOf(cat.id, q)}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
              {filteredCats.length === 0 && (
                <p className="py-8 text-center text-sm text-slate-400">Nenhuma pergunta encontrada para "{search}".</p>
              )}
            </div>
          )}

          {/* EXAME FÍSICO */}
          {tab === 'fisico' && (
            <div className="space-y-3">
              <p className="text-sm text-slate-500 flex items-center gap-2">
                <Info className="h-4 w-4" /> Sistemas gerais custam 2 pontos; mais invasivos/detalhados custam 3.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {PHYSICAL_SYSTEMS.map((sys) => {
                  const open = examined.has(sys.id);
                  return (
                    <div key={sys.id} className="overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200 shadow-sm">
                      <button
                        onClick={() => examine(sys.id, sys.cost)}
                        className={`flex w-full items-center justify-between px-4 py-3 font-bold transition ${
                          open ? 'bg-teal-50 text-teal-700' : 'text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <Activity className="h-4 w-4" />
                          {sys.name}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${open ? 'bg-teal-100 text-teal-700' : 'bg-slate-100 text-slate-400'}`}>
                          {open ? 'examinado' : `-${sys.cost} pts`}
                        </span>
                      </button>
                      {open && <p className="border-t border-slate-100 px-4 py-3 text-sm text-slate-600">{findingOf(sys.id)}</p>}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* EXAMES */}
          {tab === 'exames' && (
            <div className="space-y-3">
              <p className="text-sm text-slate-500 flex items-center gap-2">
                <Info className="h-4 w-4" /> Solicite os exames disponíveis na UBS — o resultado sai na hora (2 pontos cada).
              </p>
              {kase.exams.map((ex) => (
                <div key={ex.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-slate-700">{ex.name}</span>
                    <button
                      onClick={() => orderExam(ex.id)}
                      disabled={ordered.has(ex.id)}
                      className={`rounded-full px-4 py-1.5 text-sm font-bold transition shadow-sm ${
                        ordered.has(ex.id)
                          ? 'bg-slate-100 text-slate-400 cursor-default'
                          : 'bg-gradient-to-r from-sky-400 to-teal-400 text-white hover:from-sky-500 hover:to-teal-500'
                      }`}
                    >
                      {ordered.has(ex.id) ? 'Solicitado' : 'Solicitar'}
                    </button>
                  </div>
                  {ordered.has(ex.id) && (
                    <p className={`mt-3 rounded-2xl px-3.5 py-2.5 text-sm ring-1 border-l-4 ${
                      ex.highlight
                        ? 'bg-amber-50 border-amber-400 text-amber-900 ring-amber-100'
                        : 'bg-slate-50 border-slate-300 text-slate-600 ring-slate-100'
                    }`}>
                      {ex.result}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* DIAGNÓSTICO E CONDUTA */}
          {tab === 'diagnostico' && (
            <div className="space-y-6">
              <div>
                <h3 className="font-extrabold text-slate-800 mb-3">1. Feche o diagnóstico:</h3>
                {diagPick === null && (
                  <div className="mb-3">
                    <div className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 ring-1 ring-slate-200">
                      <Search className="h-4 w-4 text-slate-400" />
                      <input
                        value={diagSearch}
                        onChange={(e) => setDiagSearch(e.target.value)}
                        placeholder="Digite a hipótese diagnóstica..."
                        className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-300 focus:outline-none"
                      />
                    </div>
                    {diagSuggestions.length > 0 && (
                      <div className="mt-1.5 space-y-1">
                        {diagSuggestions.map((s) => (
                          <button
                            key={s.i}
                            onClick={() => pickDiagnosis(s.i)}
                            className="w-full rounded-xl bg-teal-50 px-3.5 py-2 text-left text-sm font-bold text-teal-800 ring-1 ring-teal-200 hover:bg-teal-100 transition"
                          >
                            {s.text}
                          </button>
                        ))}
                      </div>
                    )}
                    {diagSearch.trim() !== '' && diagSuggestions.length === 0 && (
                      <p className="mt-1.5 px-1 text-xs text-slate-400">Nenhuma hipótese corresponde à busca.</p>
                    )}
                  </div>
                )}
                <div className="space-y-2">
                  {kase.diagnosis.map((c, i) => {
                    const picked = diagPick === i;
                    const show = diagPick !== null;
                    return (
                      <button
                        key={i}
                        onClick={() => pickDiagnosis(i)}
                        disabled={diagResolved}
                        className={`w-full rounded-2xl border-2 px-4 py-3 text-left text-sm transition ${
                          show
                            ? c.correct ? 'border-emerald-300 bg-emerald-50' : picked ? 'border-rose-300 bg-rose-50' : 'border-slate-100 bg-white opacity-50'
                            : 'border-slate-200 bg-white hover:border-teal-300 hover:shadow-sm'
                        }`}
                      >
                        <span className="font-bold">{c.text}</span>
                        {show && (c.correct
                          ? <span className="ml-2 inline text-emerald-500"><CheckCircle2 className="inline h-4 w-4" /></span>
                          : picked ? <span className="ml-2 inline text-rose-500"><XCircle className="inline h-4 w-4" /></span> : null)}
                      </button>
                    );
                  })}
                </div>
                {diagPick !== null && (
                  <p className={`mt-2 rounded-2xl p-3.5 text-sm ${kase.diagnosis[diagPick].correct ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200' : 'bg-rose-50 text-rose-900 ring-1 ring-rose-200'}`}>
                    {kase.diagnosis[diagPick].feedback}
                  </p>
                )}
              </div>

              <div>
                <h3 className="font-extrabold text-slate-800 mb-3">2. Escolha a conduta / prescrição:</h3>
                {diagPick === null && (
                  <p className="mb-3 rounded-2xl bg-slate-100 p-3 text-sm font-bold text-slate-500 ring-1 ring-slate-200">
                    Resolva o diagnóstico primeiro para liberar as opções de conduta.
                  </p>
                )}
                <div className={diagPick === null ? 'pointer-events-none space-y-2 opacity-40' : 'space-y-2'}>
                  {kase.conduct.map((c, i) => {
                    const picked = condPick === i;
                    const show = condPick !== null;
                    return (
                      <button
                        key={i}
                        onClick={() => pickConduct(i)}
                        disabled={condPick !== null}
                        className={`w-full rounded-2xl border-2 px-4 py-3 text-left text-sm transition ${
                          show
                            ? c.correct ? 'border-emerald-300 bg-emerald-50' : picked ? 'border-rose-300 bg-rose-50' : 'border-slate-100 bg-white opacity-50'
                            : 'border-slate-200 bg-white hover:border-teal-300 hover:shadow-sm'
                        }`}
                      >
                        <span className="font-bold">{c.text}</span>
                        {show && (c.correct
                          ? <span className="ml-2 inline text-emerald-500"><CheckCircle2 className="inline h-4 w-4" /></span>
                          : picked ? <span className="ml-2 inline text-rose-500"><XCircle className="inline h-4 w-4" /></span> : null)}
                        {show && c.correct && c.meds && (
                          <span className="mt-2.5 flex flex-wrap gap-1.5">
                            {c.meds.map((m) => (
                              <span key={m.name} className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 ring-1 ring-emerald-300 align-middle">
                                {m.name}
                              </span>
                            ))}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                {condPick !== null && (
                  <p className={`mt-2 rounded-2xl p-3.5 text-sm ${kase.conduct[condPick].correct ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200' : 'bg-rose-50 text-rose-900 ring-1 ring-rose-200'}`}>
                    {kase.conduct[condPick].feedback}
                  </p>
                )}
              </div>

              {done && (
                <>
                  <p className="rounded-2xl bg-teal-50 p-3.5 text-sm font-bold text-teal-800 ring-1 ring-teal-200">
                    Diagnóstico e conduta registrados. Vá para a aba <strong>Orientações</strong> para conversar com o(a) paciente e finalizar o atendimento.
                  </p>
                  {penaltyNotice.map((msg, i) => (
                    <p key={i} className="rounded-2xl bg-rose-50 p-3.5 text-sm font-bold text-rose-900 ring-1 ring-rose-200">{msg}</p>
                  ))}
                </>
              )}
            </div>
          )}

          {/* ORIENTAÇÕES AO PACIENTE + AVALIAÇÃO FINAL */}
          {tab === 'orientacoes' && (
            <div className="space-y-4">
              <div>
                <h3 className="font-extrabold text-slate-800 mb-1">Orientações ao(à) paciente:</h3>
                <p className="mb-3 text-sm text-slate-500">
                  Última etapa da consulta: o que você vai explicar para {kase.name.split(' ')[0]} levar para casa?
                </p>
                {diagPick === null || condPick === null ? (
                  <p className="rounded-2xl bg-slate-100 p-3 text-sm font-bold text-slate-500 ring-1 ring-slate-200">
                    Feche o diagnóstico e a conduta na aba anterior para liberar as orientações.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {kase.orientation.map((o, i) => {
                      const picked = orientPick === i;
                      const show = orientPick !== null;
                      return (
                        <button
                          key={i}
                          onClick={() => setOrientPick(i)}
                          disabled={orientPick !== null}
                          className={`w-full rounded-2xl border-2 px-4 py-3 text-left text-sm transition ${
                            show
                              ? o.correct ? 'border-emerald-300 bg-emerald-50' : picked ? 'border-rose-300 bg-rose-50' : 'border-slate-100 bg-white opacity-50'
                              : 'border-slate-200 bg-white hover:border-teal-300 hover:shadow-sm'
                          }`}
                        >
                          <span className="font-bold">{o.text}</span>
                          {show && (o.correct
                            ? <span className="ml-2 inline text-emerald-500"><CheckCircle2 className="inline h-4 w-4" /></span>
                            : picked ? <span className="ml-2 inline text-rose-500"><XCircle className="inline h-4 w-4" /></span> : null)}
                        </button>
                      );
                    })}
                  </div>
                )}
                {orientPick !== null && (
                  <p className={`mt-2 rounded-2xl p-3.5 text-sm ${kase.orientation[orientPick].correct ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200' : 'bg-rose-50 text-rose-900 ring-1 ring-rose-200'}`}>
                    {kase.orientation[orientPick].feedback}
                  </p>
                )}
              </div>

              {/* FICHA SUS (se pendente, aparece aqui também) */}
              {done && kase.susForm && !susDone && (
                <div className="rounded-3xl bg-white p-5 ring-2 ring-teal-300 shadow-sm">
                  {allTeamHeard && (
                    <p className="mb-3 rounded-2xl bg-emerald-50 p-3.5 text-sm font-bold text-emerald-900 ring-1 ring-emerald-200">{TEAMWORK_CONGRATS_MSG}</p>
                  )}
                  <p className="text-xs font-extrabold uppercase tracking-wide text-teal-600 mb-3 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4" /> {kase.susForm.title} — preencha os 6 campos
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="1. Identificação rápida">
                      <input readOnly value={`${kase.name.split(' ')[0]}, ${kase.age}, ${kase.sprite.gender === 'f' ? 'Fem' : 'Masc'}, Microárea ${kase.microarea}`} className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600 ring-1 ring-slate-200" />
                    </Field>
                    <Field label="2. Tipo de ficha">
                      <select value={fichaForm.tipo} onChange={(e) => setFichaForm((f) => ({ ...f, tipo: e.target.value }))} className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400">
                        <option value="">Selecione...</option>
                        {fichaTipos.map((t) => <option key={t}>{t}</option>)}
                      </select>
                    </Field>
                    <Field label="Agravo / Suspeita">
                      <select value={fichaForm.agravo} onChange={(e) => setFichaForm((f) => ({ ...f, agravo: e.target.value }))} className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400">
                        <option value="">Selecione...</option>
                        {fichaAgravos.map((t) => <option key={t}>{t}</option>)}
                      </select>
                    </Field>
                    <Field label="3. Prazo">
                      <select value={fichaForm.prazo} onChange={(e) => setFichaForm((f) => ({ ...f, prazo: e.target.value }))} className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400">
                        <option value="">Selecione...</option>
                        {fichaPrazos.map((t) => <option key={t}>{t}</option>)}
                      </select>
                    </Field>
                    <Field label="4. Critério / Evidência">
                      <input value={fichaForm.criterio} onChange={(e) => setFichaForm((f) => ({ ...f, criterio: e.target.value }))} placeholder="Sintoma-chave, teste rápido ou sinal de alarme" className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400" />
                    </Field>
                    <Field label="5. Local provável / circunstância">
                      <select value={fichaForm.local} onChange={(e) => setFichaForm((f) => ({ ...f, local: e.target.value }))} className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400">
                        <option value="">Selecione...</option>
                        {fichaLocais.map((t) => <option key={t}>{t}</option>)}
                      </select>
                    </Field>
                    <Field label="6. Ação disparada">
                      <select value={fichaForm.acao} onChange={(e) => setFichaForm((f) => ({ ...f, acao: e.target.value }))} className="w-full rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200 focus:outline-teal-400">
                        <option value="">Selecione...</option>
                        {fichaAcoes.map((t) => <option key={t}>{t}</option>)}
                      </select>
                    </Field>
                  </div>
                  <button
                    onClick={() => fichaCompleta && setSusDone(true)}
                    disabled={!fichaCompleta}
                    className={`mt-3 w-full rounded-2xl px-4 py-2.5 font-extrabold text-white transition active:scale-[0.98] ${
                      fichaCompleta
                        ? 'bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-500 hover:to-emerald-500'
                        : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {fichaCompleta ? 'Confirmar Ficha SUS' : 'Preencha os 6 campos para concluir'}
                  </button>
                </div>
              )}

              {done && kase.susForm && susDone && (
                <p className="rounded-2xl bg-teal-50 p-3.5 text-sm font-bold text-teal-800 ring-1 ring-teal-200">
                  Ficha registrada — {kase.susForm.feedback}
                </p>
              )}

              {caseFullyDone && finalEval && (
                <div className={`rounded-3xl p-5 ${correctAll ? 'bg-emerald-50 ring-2 ring-emerald-200' : 'bg-amber-50 ring-2 ring-amber-200'}`}>
                  <p className="font-extrabold text-slate-700">
                    {correctAll
                      ? 'Atendimento concluído! Diagnóstico, conduta e orientações adequados.'
                      : 'Atendimento registrado. Revise o caso e a explicação clínica abaixo.'}
                  </p>
                  <div className="mt-3 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200">
                    <Award className="h-5 w-5 text-amber-500" />
                    <span className="text-sm font-extrabold text-slate-700">Pontuação final do atendimento: {finalEval.finalScore}/100</span>
                  </div>
                  {penaltyNotice.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {penaltyNotice.map((msg, i) => (
                        <p key={i} className="rounded-2xl bg-rose-50 p-3.5 text-sm font-bold text-rose-900 ring-1 ring-rose-200">{msg}</p>
                      ))}
                    </div>
                  )}
                  <button
                    onClick={finish}
                    className="mt-3 w-full rounded-2xl bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-500 hover:to-emerald-500 px-4 py-3 font-extrabold text-white transition active:scale-[0.98]"
                  >
                    Encerrar atendimento
                  </button>

                  {/* Avaliação pelos 5 critérios */}
                  <div className="mt-4 space-y-2 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-teal-600">Avaliação do atendimento</p>
                    {CRITERION_LABELS.map(({ key, label }) => {
                      const v = finalEval.criteria[key];
                      const tone = v >= 80 ? 'bg-emerald-400' : v >= 50 ? 'bg-amber-400' : 'bg-rose-400';
                      return (
                        <div key={key}>
                          <div className="flex items-center justify-between text-xs font-bold text-slate-600">
                            <span>{label}</span>
                            <span className="tabular-nums">{v}%</span>
                          </div>
                          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div className={`h-full rounded-full ${tone} transition-all duration-500`} style={{ width: `${v}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Tela final do caso: aprendizado e lacunas */}
                  <div className="mt-4 space-y-2.5 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                    <p className="text-xs font-extrabold uppercase tracking-wide text-teal-600">Sobre esta doença</p>
                    <p className="text-sm text-slate-600 leading-relaxed">{diseaseExplain}</p>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-teal-600 pt-1">Resumo da conduta adequada</p>
                    <p className="text-sm text-slate-600 leading-relaxed">{correctConduct?.feedback}</p>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-teal-600 pt-1">Orientação adequada</p>
                    <p className="text-sm text-slate-600 leading-relaxed">{correctOrientation?.feedback}</p>
                    {kase.followUp && (
                      <>
                        <p className="text-xs font-extrabold uppercase tracking-wide text-teal-600 pt-1">Acompanhamento deste caso</p>
                        <p className="text-sm text-slate-600 leading-relaxed">{kase.followUp}</p>
                      </>
                    )}
                    {(unansweredQs.length > 0 || unexamined.length > 0) && (
                      <>
                        <p className="text-xs font-extrabold uppercase tracking-wide text-amber-600 pt-1">O que faltou explorar neste caso</p>
                        {unansweredQs.length > 0 && (
                          <p className="text-sm text-slate-600 leading-relaxed">
                            <strong>Anamnese:</strong> você não perguntou sobre {unansweredQs.slice(0, 4).map((k) => `"${k.split(':')[1]}"`).join(', ')}{unansweredQs.length > 4 ? ' e outros temas' : ''}.
                          </p>
                        )}
                        {unexamined.length > 0 && (
                          <p className="text-sm text-slate-600 leading-relaxed">
                            <strong>Exame físico:</strong> {unexamined.map((s) => s.name).join(', ')} ficaram sem avaliar.
                          </p>
                        )}
                        <p className="rounded-xl bg-teal-50 p-3 text-xs text-teal-800 ring-1 ring-teal-100">
                          <strong>Sugestão prática:</strong> no próximo caso parecido, priorize essas perguntas e esses sistemas — custam poucos pontos e evitam diagnósticos perdidos.
                        </p>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
