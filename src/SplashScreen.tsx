import { useState } from 'react';
import { Play } from 'lucide-react';

interface Props {
  onPlay: () => void;
}

export default function SplashScreen({ onPlay }: Props) {
  const [coverOk, setCoverOk] = useState(true);

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#264653] p-4">
      {coverOk && (
        <img
          src="/assets/imageminicial.jpeg"
          alt="Missão APS — O Jogo da Saúde da Família"
          draggable={false}
          onError={() => setCoverOk(false)}
          className="absolute inset-0 h-full w-full select-none object-cover"
        />
      )}
      {/* véu suave para o título e o botão ficarem legíveis sobre a arte */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#264653]/80 via-[#264653]/30 to-[#264653]/40" />

      <div className="relative z-10 flex w-full max-w-xl flex-col items-center rounded-[2.5rem] border-4 border-white/70 bg-white/15 px-6 py-12 text-center shadow-2xl backdrop-blur-md md:px-12">
        <h1 className="text-5xl font-extrabold tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.55)] md:text-6xl">
          MISSÃO APS
        </h1>
        <p className="mt-3 text-lg font-extrabold text-emerald-100 drop-shadow-[0_2px_6px_rgba(0,0,0,0.55)] md:text-xl">
          O JOGO DA SAÚDE DA FAMÍLIA
        </p>
        <p className="mt-4 max-w-md text-sm font-semibold leading-relaxed text-white/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]">
          Viva o dia a dia de um(a) médico(a) da Estratégia Saúde da Família: acolha, investigue e resolva casos reais da atenção primária.
        </p>

        <button
          onClick={onPlay}
          className="btn-cartoon mt-9 inline-flex items-center gap-2 px-9 py-4 text-lg"
        >
          <Play className="h-5 w-5 fill-current" />
          Iniciar
        </button>
      </div>
    </div>
  );
}
