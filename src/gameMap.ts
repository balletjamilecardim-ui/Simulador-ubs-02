// Sistema de posição em coordenadas percentuais (0–100) da imagem mapa-ubs
export interface Pt {
  x: number;
  y: number;
}

// cadeiras da fila na Recepção (piso livre, sem sobrepor cadeiras/balcão/entrada)
export const SEATS: Pt[] = [
  { x: 27, y: 84 },
  { x: 37, y: 79 },
  { x: 45, y: 86 },
  { x: 52, y: 78 },
  { x: 33, y: 87 },
];

// profissionais fixos por sala (piso livre, longe de móveis)
export const NPC_POS: Record<string, Pt> = {
  acs: { x: 21, y: 69 },
  enfermeira: { x: 34, y: 39 },
  dentista: { x: 78, y: 41 },
};

// médico/médica e cadeira do paciente no piso livre do Consultório (sem cortar na borda/parede)
export const DOCTOR_START: Pt = { x: 78, y: 72 };
export const CADEIRA_PACIENTE: Pt = { x: 68, y: 78 };

// waypoints da chamada: (45,68) -> (53,52) -> (62,65) -> (68,78)
export const RECEPCAO_PORTA: Pt = { x: 45, y: 68 };
export const CORREDOR_CENTRO: Pt = { x: 53, y: 52 };
export const MEDICO_PORTA: Pt = { x: 62, y: 65 };

export function DIST(a: Pt, b: Pt): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// sala aproximada a partir da posição na planta
export function pctRoom(p: Pt): string {
  if (p.x >= 58 && p.y >= 60) return 'Consultório Médico';
  if (p.x >= 58) return 'Odontologia';
  if (p.y >= 62) return 'Recepção / Sala de Espera';
  if (p.x >= 40) return 'Corredor central';
  return 'Enfermagem / Triagem';
}
