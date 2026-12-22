import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MapEntity, NpcId } from '@/types';
import { NPCS, QUEUE, getCase } from '@/gameData';
import type { CaseCriteria, CaseSummary } from '@/RecordModal';
import { SEATS, NPC_POS, DOCTOR_START, CADEIRA_PACIENTE, RECEPCAO_PORTA, CORREDOR_CENTRO, MEDICO_PORTA, pctRoom, type Pt } from '@/gameMap';
import { type Dir } from '@/sprites';
import { UserRound, CheckCircle2, LogOut, Stethoscope, Lock } from 'lucide-react';
import RecordModal from '@/RecordModal';
import NpcDialog from '@/NpcDialog';
import GameScene, { type Camera } from '@/GameScene';

// passo constante de caminhada em % da planta
const STEP = 5;
const near = (a: Pt, b: Pt, tol = 4) => Math.hypot(a.x - b.x, a.y - b.y) <= tol;

function stepTowardPoint(p: Pt, dest: Pt): Pt {
  if (!p) return dest ? { ...dest } : { x: 50, y: 50 };
  if (!dest) return p;
  const dx = dest.x - p.x;
  const dy = dest.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d <= STEP) return dest;
  return { x: p.x + (dx / d) * STEP, y: p.y + (dy / d) * STEP };
}

function dirOfStep(from: Pt, to: Pt): Dir {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'right' : 'left';
  return dy >= 0 ? 'down' : 'up';
}

interface Props {
  doctor: { name: string; gender: 'm' | 'f' };
  onExit: () => void;
  // modo embutido: rodando dentro da área "Atendimentos" do shell
  embedded?: boolean;
  onCaseFinished?: (caseId: string, score: number, susConfirmed: boolean, criteria: CaseCriteria, summary: CaseSummary) => void;
  onTeamHeard?: (npc: NpcId) => void;
  // pacientes já concluídos no save da conta (retoma a fila do próximo pendente)
  initialCompleted?: string[];
}

type Phase = 'idle' | 'calling' | 'walking' | 'inConsult' | 'leaving';

const TEST_RESULTS: Record<string, string> = {
  jose: 'Testes rápidos sem alterações relevantes para o quadro do Sr. José. Veja os exames oficiais no prontuário.',
  lucas: 'Teste Rápido Dengue (NS1): POSITIVO / Reagente. Compatível com fase aguda.',
  maria: 'Teste Rápido de Gravidez: NEGATIVO.',
  camila: 'Testes rápidos sem alterações. O caso de Camila é de saúde mental — veja ECG e TSH no prontuário.',
  raimundo: 'Teste Rápido HIV: Não reagente. Baciloscopia e TRM-TB disponíveis no prontuário.',
};

export default function GameScreen({ doctor, onExit, embedded = false, onCaseFinished, onTeamHeard, initialCompleted = [] }: Props) {
  const [pos, setPos] = useState<Pt>(DOCTOR_START);
  const [dir, setDir] = useState<Dir>('down');
  const [walking, setWalking] = useState(false);
  const [clickTarget, setClickTarget] = useState<{ x: number; y: number } | null>(null);
  const [nearId, setNearId] = useState<string | null>(null);
  const [nearRoom, setNearRoom] = useState('');
  const [openRecord, setOpenRecord] = useState<string | null>(null);
  const [openNpc, setOpenNpc] = useState<NpcId | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [testResults, setTestResults] = useState<Record<string, string>>({});

  const [queueIdx, setQueueIdx] = useState(() => {
    // retoma a fila do primeiro paciente ainda NÃO concluído no save da conta
    const done = new Set(initialCompleted);
    const idx = QUEUE.findIndex((id) => !done.has(id));
    return idx === -1 ? QUEUE.length : idx;
  });
  const [finished, setFinished] = useState<Set<string>>(() => new Set(initialCompleted));
  const [scores, setScores] = useState<Record<string, number>>({});
  const [phase, setPhase] = useState<Phase>('idle');
  const [patientPos, setPatientPos] = useState<Record<string, Pt>>({});
  const [walkingIds, setWalkingIds] = useState<string[]>([]);
  const [jumpId, setJumpId] = useState<string | null>(null);
  const jumpTimer = useRef<number | null>(null);
  const [balloon, setBalloon] = useState<{ id: string; text: string } | null>(null);
  const balloonTimer = useRef<number | null>(null);
  const [camera, setCamera] = useState<Camera>('mapa');

  // câmera: zoom no consultório durante o atendimento, mapa inteiro fora dele
  useEffect(() => {
    if (phase === 'inConsult') setCamera('consultorio');
    else if (phase === 'idle' || phase === 'leaving') setCamera('mapa');
  }, [phase]);

  // zona do piso a partir do clique (x%, y% da planta)
  const zoneAt = (x: number, y: number): Camera => {
    if (x >= 46 && x <= 62 && y >= 34 && y <= 64) return 'corredor';
    if (x >= 58 && y >= 58) return 'consultorio';
    if (x >= 58) return 'odontologia';
    if (x < 58 && y < 55) return 'enfermagem';
    return 'recepcao';
  };

  // clicar no piso: caminha até o ponto e aplica zoom suave na zona clicada
  const handleGroundClick = useCallback(
    (x: number, y: number) => {
      if (openRecordRef.current) return;
      startWalkToRef.current(x, y);
      setCamera(zoneAt(x, y));
    },
    [],
  );

  const showBalloon = useCallback((id: string, text: string) => {
    setBalloon({ id, text });
    if (balloonTimer.current) window.clearTimeout(balloonTimer.current);
    balloonTimer.current = window.setTimeout(() => setBalloon(null), 2600);
  }, []);

  const activeQueue = QUEUE;

  const markFinished = useCallback((pid: string) => {
    setFinished((prev) => new Set(prev).add(pid));
  }, []);

  const entities = useMemo(
    () => [
      ...NPCS.map((n) => ({ ...n, x: NPC_POS[n.id]?.x ?? 50, y: NPC_POS[n.id]?.y ?? 50 })),
      ...activeQueue.map((id, i) => {
        const seat = SEATS[i % SEATS.length];
        return { id, kind: 'patient' as const, name: getCase(id).name, x: seat.x, y: seat.y, sprite: getCase(id).sprite };
      }),
    ],
    [activeQueue],
  );

  // entities + posições dinâmicas dos pacientes (% da planta)
  const liveEntities: MapEntity[] = useMemo(() => {
    return entities.map((e) => {
      if (e.kind !== 'patient') return e;
      if (finished.has(e.id)) {
        // saiu da UBS (fora da cena)
        return { ...e, x: -20, y: -20 };
      }
      if (patientPos[e.id]) return { ...e, ...patientPos[e.id] };
      const seatIdx = activeQueue.indexOf(e.id);
      const seat = SEATS[seatIdx % SEATS.length];
      return { ...e, x: seat.x, y: seat.y };
    });
  }, [entities, finished, patientPos, activeQueue]);

  const liveRef = useRef(liveEntities);
  liveRef.current = liveEntities;

  const toastTimer = useRef<number | null>(null);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3000);
  }, []);

  const currentId = queueIdx < activeQueue.length ? activeQueue[queueIdx] : null;
  const currentPatient = currentId ? liveEntities.find((e) => e.id === currentId) ?? null : null;
  // Prontuário só destrava com o paciente sentado na cadeira do consultório e médico por perto
  const canOpenRecord =
    phase === 'inConsult' &&
    !!currentPatient &&
    near(currentPatient, CADEIRA_PACIENTE, 3) &&
    near(pos, currentPatient, 18);

  // fila de waypoints: recepcaoPorta -> corredorCentro -> medicoPorta -> cadeiraPaciente
  const CALL_PATH = [RECEPCAO_PORTA, CORREDOR_CENTRO, MEDICO_PORTA, CADEIRA_PACIENTE];

  const walkPatientTo = useCallback(
    (pid: string, path: Pt[], onArrive: () => void) => {
      setWalkingIds((prev) => [...prev, pid]);
      let i = 0;
      const walkLeg = () => {
        const dest = path[i];
        if (!dest) return;
        const legTimer = window.setInterval(() => {
          setPatientPos((prevPos) => {
            const seatIdx = Math.max(0, activeQueue.indexOf(pid)) % SEATS.length;
            const cur = prevPos[pid] ?? SEATS[seatIdx];
            if (!cur) {
              window.clearInterval(legTimer);
              return prevPos;
            }
            const next = stepTowardPoint(cur, dest);
            setDir(dirOfStep(cur, next));
            if (next === dest) {
              window.clearInterval(legTimer);
              i += 1;
              if (i >= path.length) {
                setWalkingIds((w) => w.filter((w2) => w2 !== pid));
                onArrive();
              } else {
                window.setTimeout(walkLeg, 60);
              }
            }
            return { ...prevPos, [pid]: next };
          });
        }, 90);
      };
      walkLeg();
    },
    [activeQueue],
  );

  const callNextPatient = useCallback(() => {
    const idx = queueIdxRef.current;
    if (idx >= activeQueue.length) {
      showToast('Não há mais pacientes na fila hoje.');
      return;
    }
    const pid = activeQueue[idx];
    setPhase('calling');
    showToast(`Chamando ${getCase(pid).name} para o consultório...`);
    walkPatientTo(pid, CALL_PATH, () => {
      setPhase('inConsult');
      showToast('Paciente no consultório. Toque nele(a) para iniciar o atendimento.');
    });
  }, [showToast, walkPatientTo, activeQueue]);

  // caminhada do jogador por clique/toque: passos suaves e retos até o destino
  const moveInterval = useRef<number | null>(null);
  const stopWalking = useCallback(() => {
    if (moveInterval.current) window.clearInterval(moveInterval.current);
    moveInterval.current = null;
    setClickTarget(null);
    setWalking(false);
  }, []);

  const startWalkTo = useCallback(
    (x: number, y: number) => {
      if (moveInterval.current) window.clearInterval(moveInterval.current);
      setClickTarget({ x, y });
      setWalking(true);
      moveInterval.current = window.setInterval(() => {
        setPos((p) => {
          const next = stepTowardPoint(p, { x, y });
          setDir(dirOfStep(p, next));
          if (next.x === p.x && next.y === p.y) {
            stopWalking();
          }
          return next;
        });
      }, 90);
    },
    [stopWalking],
  );

  const startWalkToRef = useRef(startWalkTo);
  startWalkToRef.current = startWalkTo;

  const interact = useCallback((id?: string) => {
    const nid = id ?? nearIdRef.current;
    if (!nid) return;
    setJumpId(nid);
    if (jumpTimer.current) window.clearTimeout(jumpTimer.current);
    jumpTimer.current = window.setTimeout(() => setJumpId(null), 380);
    const target = liveRef.current.find((e) => e.id === nid);
    if (!target) return;
    // balão de status/interação ao selecionar alguém
    if (finished.has(target.id)) showBalloon(target.id, 'Já fui atendido(a) hoje. Obrigada, doutor(a)!');
    else if (target.kind === 'patient') showBalloon(target.id, 'Aguardando minha consulta. Pode me acompanhar?');
    else showBalloon(target.id, 'Estou por aqui se precisar!');
    if (target.kind === 'patient') {
      const pid = target.id;
      if (finished.has(pid)) {
        showToast(`${target.name} já foi atendido(a) neste plantão.`);
        return;
      }
      const qIdx = activeQueue.indexOf(pid);
      if (qIdx > queueIdxRef.current) {
        showToast('Este(a) paciente ainda não foi chamado(a). Chame a fila primeiro (balcão da recepção).');
        return;
      }
      if (pid === activeQueue[queueIdxRef.current]) {
        const inRoom = phaseRef.current === 'inConsult' && near(target, CADEIRA_PACIENTE, 3);
        if (!inRoom) {
          showToast('Aguarde: o(a) paciente ainda está na recepção ou a caminho do Consultório.');
          return;
        }
        if (!near(posRef.current, target, 22)) {
          showToast('Aproxime-se do(a) paciente no Consultório para abrir o prontuário.');
          return;
        }
      }
      setOpenRecord(pid);
    } else {
      setOpenNpc(target.id as NpcId);
    }
  }, [finished, showToast, showBalloon, activeQueue]);

  const nearIdRef = useRef(nearId);
  nearIdRef.current = nearId;
  const posRef = useRef(pos);
  posRef.current = pos;
  const openRecordRef = useRef(openRecord);
  openRecordRef.current = openRecord;
  const currentIdRef = useRef(currentId);
  currentIdRef.current = currentId;

  const finishCase = useCallback(
    (caseId: string, score: number, susConfirmed: boolean, criteria: CaseCriteria, summary: CaseSummary) => {
      setOpenRecord(null);
      setScores((prev) => ({ ...prev, [caseId]: score }));
      markFinished(caseId);
      onCaseFinishedRef.current?.(caseId, score, susConfirmed, criteria, summary);
      setQueueIdx((q) => Math.max(q, activeQueue.indexOf(caseId) + 1));
      // paciente sai da UBS pela recepção
      setPhase('leaving');
      walkPatientTo(caseId, [CORREDOR_CENTRO, RECEPCAO_PORTA, { x: 12, y: 70 }, { x: 5, y: 85 }], () => setPatientPos((prev) => ({ ...prev, [caseId]: { x: -20, y: -20 } })));
      window.setTimeout(() => setPhase('idle'), 2200);
    },
    [markFinished, showToast, walkPatientTo, activeQueue],
  );

  const onCaseFinishedRef = useRef(onCaseFinished);
  onCaseFinishedRef.current = onCaseFinished;
  const onTeamHeardRef = useRef(onTeamHeard);
  onTeamHeardRef.current = onTeamHeard;

  const handleTestResult = useCallback((patientId: string, test: string) => {
    setTestResults((prev) => ({ ...prev, [patientId]: TEST_RESULTS[patientId] ?? 'Resultado não disponível.' }));
    void test;
  }, []);

  const handleNpcClose = useCallback((npc: NpcId) => {
    setOpenNpc(null);
    void npc;
  }, []);

  // abre cartões da equipe dentro do prontuário (triagem, ACS, odontologia)
  const handleTeamBlockOpen = useCallback((npc: NpcId) => {
    onTeamHeardRef.current?.(npc);
  }, []);

  // proximidade: quem está perto do médico na cena (em %)
  useEffect(() => {
    const found = liveEntities.find((e) => near(e, pos, 10));
    setNearId(found ? found.id : null);
    setNearRoom(pctRoom(pos));
  }, [pos, liveEntities]);

  // para o balanço do personagem ao parar de andar
  useEffect(() => {
    if (!walking) return;
    const t = window.setTimeout(() => setWalking(false), 260);
    return () => window.clearTimeout(t);
  }, [walking, pos]);

  useEffect(() => stopWalking, [stopWalking]);

  // resumo final
  const allDone = finished.size >= activeQueue.length;
  const avgScore = useMemo(() => {
    const vals = Object.values(scores);
    if (vals.length === 0) return 0;
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
  }, [scores]);

  const caseById = (id: string) => getCase(id);
  const openCase = openRecord ? caseById(openRecord) : null;
  const queueIdxRef = useRef(queueIdx);
  queueIdxRef.current = queueIdx;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  return (
    <div className={`flex ${embedded ? 'flex-1' : 'min-h-screen'} flex-col bg-gradient-to-b from-sky-100 via-teal-50 to-emerald-50`}>
      {/* HUD (só quando roda sozinha, fora do shell) */}
      {!embedded && (
        <header className="bg-white/85 px-3 py-2.5 text-slate-700 shadow-md shadow-slate-200/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-inner">
              <UserRound className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-slate-800">{doctor.name}</p>
              <p className="truncate text-xs font-semibold text-teal-600">{nearRoom}</p>
            </div>
          </div>

          <div className="flex flex-1 flex-wrap items-center justify-end gap-x-5 gap-y-2">
            <button onClick={onExit} aria-label="Encerrar plantão" className="rounded-2xl bg-slate-100 hover:bg-red-100 hover:text-red-500 text-slate-500 p-2.5 transition shadow-sm">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>
      )}

      {/* mapa com cenários isométricos e personagens posicionados em % */}
      <main className="flex flex-1 flex-col items-center justify-center p-2">
        <div className="relative w-full max-w-3xl">
          <GameScene
            entities={liveEntities}
            player={pos}
            playerDir={dir}
            doctorGender={doctor.gender}
            walkingPlayer={walking}
            walkingIds={walkingIds}
            currentId={phase === 'inConsult' ? currentId : null}
            target={clickTarget}
            balloonId={balloon?.id ?? null}
            balloonText={balloon?.text ?? ''}
            camera={camera}
            charactersHidden={!!openRecord}
            onGroundClick={handleGroundClick}
            onCharacterClick={(id) => {
              stopWalking();
              interact(id);
            }}
          />
          {camera !== 'mapa' && !openRecord && (
            <button
              onClick={() => setCamera('mapa')}
              className="btn-cartoon absolute bottom-3 right-3 z-30 flex items-center gap-1.5 px-3 py-1.5 text-[11px]"
            >
              Visão geral
            </button>
          )}
        </div>

        {/* status da fila */}
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {activeQueue.map((pid, i) => {
            const c = caseById(pid);
            const isDone = finished.has(pid);
            const isCurrent = i === queueIdx && !isDone;
            return (
              <span
                key={pid}
                className={`rounded-full px-3.5 py-1 text-xs font-extrabold shadow-sm ${
                  isDone
                    ? 'bg-emerald-400 text-white'
                    : isCurrent
                      ? 'bg-teal-500 text-white ring-2 ring-teal-200'
                      : 'bg-white text-slate-400 ring-1 ring-slate-200'
                }`}
              >
                {c.name} {isDone ? '✓' : isCurrent ? '• na consulta' : ''}
              </span>
            );
          })}
        </div>

        {phase === 'idle' && queueIdx < activeQueue.length && !openRecord && (
          <button
            onClick={callNextPatient}
            className="btn-cartoon mt-3 px-5 py-2.5 text-sm"
          >
            Chamar próximo paciente ({activeQueue[queueIdx] ? caseById(activeQueue[queueIdx]).name : ''})
          </button>
        )}

        {currentId && !finished.has(currentId) && (
          canOpenRecord ? (
            <button
              onClick={() => {
                setCamera('consultorio');
                setOpenRecord(currentId);
              }}
              className="btn-cartoon mt-3 flex items-center gap-2 px-5 py-2.5 text-sm"
            >
              <Stethoscope className="h-4 w-4" /> Atender / Abrir Prontuário
            </button>
          ) : (
            <span className="mt-3 flex items-center gap-2 rounded-full bg-slate-200/90 px-5 py-2.5 text-sm font-extrabold text-slate-500 shadow-sm">
              <Lock className="h-4 w-4" /> Atender / Abrir Prontuário — chegue ao paciente no Consultório
            </span>
          )
        )}

        {toast && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 max-w-sm rounded-2xl bg-white px-5 py-2.5 text-center text-sm font-bold text-slate-700 shadow-xl ring-2 ring-emerald-300 z-40">
            {toast}
          </div>
        )}
      </main>

      {/* modals */}
      {openCase && (
        <RecordModal
          kase={openCase}
          onTeamBlockOpen={handleTeamBlockOpen}
          onClose={() => setOpenRecord(null)}
          onFinish={finishCase}
        />
      )}
      {openNpc && <NpcDialog npc={openNpc} onClose={() => setOpenNpc(null)} onTestResult={handleTestResult} testResults={testResults} />}

      {/* resumo final do plantão */}
      {allDone && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md overflow-hidden rounded-3xl bg-slate-50 shadow-2xl ring-1 ring-slate-200">
            <div className="bg-gradient-to-r from-teal-400 to-emerald-400 px-5 py-4 text-white">
              <h2 className="text-xl font-extrabold">Fim do Plantão!</h2>
              <p className="text-sm font-semibold opacity-90">Todos os pacientes da fila foram atendidos</p>
            </div>
            <div className="space-y-4 p-5">
              <div className="flex items-center gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200 shadow-sm">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-300 to-yellow-400 text-white shadow">
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400">Pontuação média dos casos</p>
                  <p className="text-2xl font-extrabold text-slate-800">{avgScore}/100</p>
                </div>
              </div>
              <div className="space-y-1">
                {activeQueue.map((pid) => (
                  <div key={pid} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 ring-1 ring-slate-100">
                    <span className="text-sm font-bold text-slate-600">{caseById(pid).name}</span>
                    <span className={`flex items-center gap-1 text-sm font-extrabold ${scores[pid] >= 70 ? 'text-emerald-600' : 'text-amber-600'}`}>
                      <CheckCircle2 className="h-4 w-4" /> {scores[pid] ?? 0} pts
                    </span>
                  </div>
                ))}
              </div>
              <button
                onClick={onExit}
                className="w-full rounded-2xl bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-500 hover:to-emerald-500 px-4 py-3 font-extrabold text-white transition active:scale-[0.98]"
              >
                Encerrar plantão
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
