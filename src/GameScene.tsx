import { useRef } from 'react';
import type { Dir } from '@/sprites';
import { MAP_IMAGE, characterImage, doctorImage } from '@/characterArt';

interface SceneEntity {
  id: string;
  kind: 'patient' | 'npc';
  name: string;
  x: number; // % da planta (0–100)
  y: number; // % da planta (0–100)
}

export type Camera = 'mapa' | 'consultorio' | 'corredor' | 'enfermagem' | 'odontologia' | 'recepcao';

interface Props {
  entities: SceneEntity[];
  player: { x: number; y: number };
  playerDir: Dir;
  doctorGender: 'm' | 'f';
  walkingPlayer?: boolean;
  walkingIds?: string[];
  currentId?: string | null;
  target?: { x: number; y: number } | null;
  balloonId?: string | null;
  balloonText?: string;
  charactersHidden?: boolean;
  camera?: Camera;
  onGroundClick: (x: number, y: number) => void;
  onCharacterClick: (id: string) => void;
}

// foco e zoom de cada câmera sobre a planta (%)
const CAMERA_FOCUS: Record<Exclude<Camera, 'mapa'>, { x: number; y: number; scale: number }> = {
  consultorio: { x: 71, y: 62, scale: 2.3 },
  corredor: { x: 53, y: 52, scale: 2.3 },
  enfermagem: { x: 42, y: 34, scale: 2.2 },
  odontologia: { x: 74, y: 38, scale: 2.2 },
  recepcao: { x: 37, y: 78, scale: 2.1 },
};

export default function GameScene({ entities, player, playerDir, doctorGender, walkingPlayer = false, walkingIds = [], currentId = null, target = null, balloonId = null, balloonText = '', charactersHidden = false, camera = 'mapa', onGroundClick, onCharacterClick }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const visible = charactersHidden ? [] : [...entities].sort((a, b) => a.y - b.y);
  const focus = camera === 'mapa' ? null : CAMERA_FOCUS[camera];

  const clickPct = (e: React.MouseEvent) => {
    const el = ref.current;
    if (!el) return null;
    // o rect do container interno já reflete o zoom (transform)
    const rect = el.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * 100, y: ((e.clientY - rect.top) / rect.height) * 100 };
  };

  const renderCharacter = (
    key: string,
    image: string,
    label: string,
    x: number,
    y: number,
    opts: { tagTone: 'dark' | 'current' | 'plain'; flip?: boolean; walk: boolean; clickable?: boolean; balloon?: boolean; selected?: boolean },
  ) => (
    <div
      key={key}
      className="absolute bg-transparent"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        width: '7.5%',
        height: '19%',
        transform: 'translate(-50%, -100%)',
        transition: 'left 0.12s linear, top 0.12s linear',
        zIndex: 100 + Math.round(y),
      }}
      onClick={opts.clickable ? (ev) => { ev.stopPropagation(); onCharacterClick(key); } : undefined}
      role={opts.clickable ? 'button' : undefined}
    >
      {/* sombra oval suave no piso */}
      <div
        className="pointer-events-none absolute bottom-0 left-1/2 h-[10%] w-[80%] -translate-x-1/2 rounded-[50%] bg-[#264653]/20 blur-[2px]"
        style={{ bottom: '-2%' }}
      />
      <div className={`relative h-full w-full ${opts.walk ? 'char-walk' : 'char-idle'}`}>
        <img
          src={image}
          alt={label}
          draggable={false}
          className={`h-full w-full bg-transparent object-contain object-bottom select-none ${opts.flip ? '-scale-x-100' : ''}`}
        />
      </div>
      {/* etiqueta: truncada por padrão; nome completo no selecionado ou ao passar o mouse */}
      <div
        title={label}
        className={`pointer-events-none absolute -top-3 left-1/2 max-w-[90px] -translate-x-1/2 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
          opts.selected ? 'whitespace-normal' : 'truncate whitespace-nowrap'
        } ${
          opts.tagTone === 'dark'
            ? 'bg-[#2A9D8F] text-white ring-2 ring-white/70'
            : opts.tagTone === 'current'
              ? 'bg-[#2A9D8F] text-white ring-2 ring-white'
              : 'bg-white/90 text-[#264653] group-hover:whitespace-normal'
        }`}
      >
        {label}
      </div>
      {opts.balloon && balloonText && (
        <div className="pointer-events-none absolute -top-14 left-1/2 z-50 max-w-40 -translate-x-1/2 whitespace-normal rounded-2xl border-2 border-[#264653] bg-white px-2.5 py-1 text-center text-[10px] font-bold leading-snug text-[#264653] shadow-md">
          {balloonText}
          <span className="absolute -bottom-1.5 left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b-2 border-r-2 border-[#264653] bg-white" />
        </div>
      )}
    </div>
  );

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-3xl border-4 border-[#264653] bg-[#EEF6F4] shadow-xl">
      <div
        ref={ref}
        className="absolute inset-0"
        style={{
          transform: focus ? `scale(${focus.scale})` : 'scale(1)',
          transformOrigin: focus ? `${focus.x}% ${focus.y}%` : 'center center',
          transition: 'transform 0.7s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        onClick={(e) => {
          const t = clickPct(e);
          if (t) onGroundClick(t.x, t.y);
        }}
      >
        {/* planta da UBS preenchendo todo o container, sem margens claras */}
        <img
          src={MAP_IMAGE}
          alt="Mapa da UBS"
          draggable={false}
          className="absolute inset-0 h-full w-full select-none object-cover"
          onError={(ev) => { (ev.target as HTMLImageElement).style.display = 'none'; }}
        />

        {/* círculo pulsante verde-água no local clicado */}
        {target && !charactersHidden && (
          <div
            className="pointer-events-none absolute z-[200] animate-ping rounded-full border-4 border-[#2A9D8F]"
            style={{
              left: `${target.x}%`,
              top: `${target.y}%`,
              width: '3%',
              height: '5.3%',
              transform: 'translate(-50%, -50%)',
            }}
          />
        )}

        {visible.map((e) =>
          renderCharacter(e.id, characterImage(e.id, e.kind), e.name, e.x, e.y, {
            tagTone: e.id === currentId ? 'current' : 'plain',
            walk: walkingIds.includes(e.id),
            clickable: true,
            balloon: balloonId === e.id,
            selected: e.id === currentId,
          }),
        )}

        {!charactersHidden &&
          renderCharacter('player', doctorImage(doctorGender), 'Você', player.x, player.y, {
            tagTone: 'dark',
            walk: walkingPlayer,
            flip: playerDir === 'left',
          })}
      </div>
    </div>
  );
}
