import { useState } from 'react';
import type { DoctorConfig } from '@/types';
import { Stethoscope, Play, Check } from 'lucide-react';

interface Props {
  onStart: (cfg: DoctorConfig) => void;
}

const STORAGE_KEY = 'simulador-ubs:medico';

const ROLES = [
  { gender: 'f' as const, label: 'Médica', image: '/assets/medica.png' },
  { gender: 'm' as const, label: 'Médico', image: '/assets/medico.png' },
];

function loadSaved(): { name: string; gender: 'm' | 'f' } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { name: '', gender: 'f' };
    const d = JSON.parse(raw) as { name?: string; gender?: string };
    return { name: d.name ?? '', gender: d.gender === 'm' ? 'm' : 'f' };
  } catch {
    return { name: '', gender: 'f' };
  }
}

export default function CharacterCreation({ onStart }: Props) {
  const saved = loadSaved();
  const [gender, setGender] = useState<'m' | 'f'>(saved.gender);
  const [name, setName] = useState(saved.name);

  // campos mantidos por compatibilidade com o restante do jogo (sprites usam imagem por papel)
  const cfg: DoctorConfig = { name: name.trim(), gender, skin: '#f7d0a4', hair: '#2b2b33', coat: '#ffffff' };

  const start = () => {
    const finalCfg = { ...cfg, name: cfg.name || (gender === 'f' ? 'Dra. UBS' : 'Dr. UBS') };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ name: finalCfg.name, gender }));
    } catch {
      /* localStorage indisponível: segue sem persistir */
    }
    onStart(finalCfg);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-sky-100 via-teal-50 to-emerald-100">
      <div className="w-full max-w-xl rounded-[2rem] bg-white/90 shadow-2xl shadow-teal-200/60 ring-1 ring-teal-100 p-7 md:p-10">
        <div className="flex items-center gap-3 mb-1">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-emerald-500 text-white shadow-lg shadow-teal-200">
            <Stethoscope className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Simulador UBS</h1>
            <p className="text-sm font-semibold text-teal-600">Quem vai atender hoje?</p>
          </div>
        </div>
        <p className="text-sm text-slate-500 mb-6 mt-3">
          Você é o médico ou a médica da Estratégia Saúde da Família. Escolha seu papel e comece o plantão.
        </p>

        <div className="grid grid-cols-2 gap-4">
          {ROLES.map((role) => (
            <button
              key={role.gender}
              onClick={() => setGender(role.gender)}
              aria-pressed={gender === role.gender}
              className={`group flex flex-col items-center gap-2 rounded-3xl border-2 p-4 transition-all duration-200 ${
                gender === role.gender
                  ? 'border-teal-400 bg-teal-50 shadow-md shadow-teal-100 scale-[1.02]'
                  : 'border-slate-200 bg-white hover:border-teal-200 hover:shadow-sm'
              }`}
            >
              <img
                src={role.image}
                alt={role.label}
                draggable={false}
                className="h-24 w-24 object-contain select-none"
                onError={(ev) => { (ev.target as HTMLImageElement).style.visibility = 'hidden'; }}
              />
              <span className={`flex items-center gap-1.5 font-extrabold ${gender === role.gender ? 'text-teal-700' : 'text-slate-500'}`}>
                {role.label}
                {gender === role.gender && <Check className="h-4 w-4" />}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-6">
          <label htmlFor="doctor-name" className="text-sm font-extrabold text-slate-600">
            Nome do(a) médico(a)
          </label>
          <input
            id="doctor-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={24}
            placeholder={gender === 'f' ? 'Ex.: Dra. Ana' : 'Ex.: Dr. João'}
            className="mt-1.5 w-full rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-2.5 text-slate-700 placeholder:text-slate-300 focus:border-teal-400 focus:bg-white focus:outline-none transition"
          />
        </div>

        <button
          onClick={start}
          className="mt-8 w-full flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-teal-400 to-emerald-400 hover:from-teal-500 hover:to-emerald-500 active:scale-[0.98] transition-all text-white font-extrabold text-lg py-3.5 shadow-lg shadow-teal-200"
        >
          <Play className="h-5 w-5 fill-white" />
          Iniciar Plantão
        </button>
      </div>
    </div>
  );
}
