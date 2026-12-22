import { useState } from 'react';
import type { NpcId } from '@/types';
import { FlaskConical, Lightbulb, Smile, X } from 'lucide-react';

interface Props {
  npc: NpcId;
  onClose: () => void;
  onTestResult: (patientId: string, test: string) => void;
  testResults: Record<string, string>;
}

const NPC_DATA: Record<
  NpcId,
  { name: string; role: string; color: string; icon: typeof Smile }
> = {
  enfermeira: { name: 'Paula', role: 'Enfermeira', color: 'bg-gradient-to-r from-teal-400 to-teal-500', icon: FlaskConical },
  acs: { name: 'Carlos', role: 'Agente Comunitário de Saúde', color: 'bg-gradient-to-r from-green-400 to-green-500', icon: Lightbulb },
  dentista: { name: 'Sandra', role: 'Dentista (eSB)', color: 'bg-gradient-to-r from-pink-400 to-rose-400', icon: Smile },
};

const PATIENT_NAMES: Record<string, string> = {
  jose: 'Sr. José',
  lucas: 'Lucas',
  maria: 'Dona Maria',
  camila: 'Camila',
  raimundo: 'Sr. Raimundo',
};

const PATIENTS = Object.keys(PATIENT_NAMES);

export default function NpcDialog({ npc, onClose, onTestResult, testResults }: Props) {
  const info = NPC_DATA[npc];
  const [selected, setSelected] = useState<string | null>(null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md overflow-hidden rounded-3xl bg-slate-50 shadow-2xl ring-1 ring-slate-200">
        <div className={`${info.color} flex items-center justify-between px-5 py-3.5 text-white`}>
          <div>
            <h2 className="font-extrabold">{info.name}</h2>
            <p className="text-xs font-semibold opacity-85">{info.role}</p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="rounded-full bg-white/20 hover:bg-white/35 p-2 transition">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[65vh] space-y-4 overflow-y-auto p-4">
          {npc === 'acs' && (
            <>
              <p className="text-sm text-slate-600">"Doutor(a), umas dicas do território:"</p>
              <div className="space-y-2.5">
                <div className="rounded-2xl border-l-4 border-green-400 bg-green-50 p-3.5 text-sm text-slate-600 ring-1 ring-green-100">
                  <strong className="text-green-700">Microárea 1 (Dona Nazaré):</strong> "O Sr. José ficou sem Losartana e Hidroclorotiazida — acabou o estoque e ele esqueceu de retirar na UBS."
                </div>
                <div className="rounded-2xl border-l-4 border-green-400 bg-green-50 p-3.5 text-sm text-slate-600 ring-1 ring-green-100">
                  <strong className="text-green-700">Microárea 2 (Marcos Vinícius):</strong> "Água parada nas palafitas, 5 vizinhos com febre. E a Dona Maria segura o xixi o dia inteiro no trabalho."
                </div>
                <div className="rounded-2xl border-l-4 border-green-400 bg-green-50 p-3.5 text-sm text-slate-600 ring-1 ring-green-100">
                  <strong className="text-green-700">Microárea 3 (Rosângela):</strong> "Camila sofre violência em casa. E o Sr. Raimundo, tosse há mais de um mês, casa úmida com 6 pessoas — consegui trazê-lo na busca ativa!"
                </div>
              </div>
            </>
          )}

          {npc === 'enfermeira' && (
            <>
              <p className="text-sm text-slate-600">
                "Doutor(a), posso fazer os testes rápidos aqui na sala. Para qual paciente?"
              </p>
              {PATIENTS.map((pid) => {
                const result = testResults[`${pid}:Teste Rápido`];
                return (
                  <div key={pid} className="rounded-2xl bg-white p-3.5 ring-1 ring-slate-200 shadow-sm">
                    <p className="font-extrabold text-slate-800 mb-2">{PATIENT_NAMES[pid]}</p>
                    <button
                      onClick={() => {
                        setSelected(pid);
                        if (!result) onTestResult(pid, 'Teste Rápido');
                      }}
                      className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                        result ? 'bg-teal-100 text-teal-700' : 'bg-teal-500 text-white hover:bg-teal-400'
                      }`}
                    >
                      {result ? 'Ver resultado' : 'Solicitar Teste Rápido'}
                    </button>
                    {selected === pid && result && (
                      <p className="mt-2 rounded-xl bg-amber-50 border-l-4 border-amber-400 px-3 py-2 text-sm text-amber-900">
                        {result}
                      </p>
                    )}
                  </div>
                );
              })}
              <p className="text-xs text-slate-400">Os resultados oficiais de cada caso estão na aba "Exames da UBS" do prontuário.</p>
            </>
          )}

          {npc === 'dentista' && (
            <>
              <p className="text-sm text-slate-600">
                "Doutor(a), na eSB fazemos a triagem odontológica e o exame bucal. Posso ajudar nos casos com achados bucais!"
              </p>
              <p className="rounded-2xl bg-pink-50 p-3.5 text-sm text-slate-600 ring-1 ring-pink-100">
                Os achados bucais relevantes de cada caso aparecem na aba "Resumo & Território" do prontuário do paciente.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
