// Imagens (public/assets) — mapa unificado e personagens
// Observação: acs.png ainda não está na pasta; o ACS usa recepcionista.png.
export const MAP_IMAGE = '/assets/mapa-ubs.png.png';

const NPC_IMAGES: Record<string, string> = {
  acs: '/assets/recepcionista.png',
  enfermeira: '/assets/enfermeira.png',
  dentista: '/assets/dentista.png',
};

const PATIENT_IMAGES: Record<string, string> = {
  jose: '/assets/paciente-idoso.png',
  lucas: '/assets/paciente-homem.png',
  maria: '/assets/paciente-idosa.png',
  camila: '/assets/paciente-gravida.png',
  raimundo: '/assets/paciente-homem.png',
  jose_retorno: '/assets/paciente-idoso.png',
  tb_contato: '/assets/paciente-homem.png',
  camila_rede: '/assets/paciente-gravida.png',
};

export function characterImage(id: string, kind: 'patient' | 'npc'): string {
  if (kind === 'npc') return NPC_IMAGES[id] ?? '/assets/recepcionista.png';
  return PATIENT_IMAGES[id] ?? '/assets/paciente-homem.png';
}

export function doctorImage(gender: 'm' | 'f'): string {
  return gender === 'f' ? '/assets/medica.png' : '/assets/medico.png';
}
