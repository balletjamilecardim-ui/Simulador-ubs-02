export interface DoctorConfig {
  name: string;
  gender: 'm' | 'f';
  skin: string;
  hair: string;
  coat: string;
}

export interface SpriteConfig {
  skin: string;
  hair: string;
  top: string;
  bottom?: string;
  gender?: 'm' | 'f';
}

export type NpcId = 'enfermeira' | 'acs' | 'dentista';

// Profissionais/equipes que podem receber tarefas (o médico é o jogador)
export type TeamProfessionalId = 'medico' | 'enfermeiro' | 'tecnico' | 'acs' | 'dentista' | 'mental';

export interface MapEntity {
  id: string;
  kind: 'patient' | 'npc';
  name: string;
  x: number;
  y: number;
  sprite: SpriteConfig;
}

export interface ExamOption {
  id: string;
  name: string;
  result: string;
  highlight?: boolean;
}

export interface Choice {
  text: string;
  correct?: boolean;
  feedback: string;
  meds?: { name: string }[];
}

export interface SusForm {
  title: string;
  checkboxes: { id: string; label: string; group: 'registro' | 'acao' }[];
  feedback: string;
}


export const NO_ANSWERS = [
  'Não, doutor(a), nada disso.',
  'Não saberia dizer, acho que não.',
  'Isso aí está normal comigo.',
  'Não, nunca tive problema com isso não.',
  'Acho que não, tá tudo bem por aqui.',
];


export interface ClinicalCase {
  id: string;
  name: string;
  age: string;
  sprite: SpriteConfig;
  // Resumo & Território
  complaint: string;
  arrivedHow: string;
  triage: { pa: string; fc: string; fr: string; tax: string; sat: string };
  microarea: 1 | 2 | 3;
  acsNote: string;
  dental?: string;
  // Exames da UBS
  exams: ExamOption[];
  // Diagnóstico e conduta
  diagnosis: Choice[];
  conduct: Choice[];
  // Orientações ao paciente (etapa final da consulta, uma opção correta)
  orientation: Choice[];
  // Sistemas do exame físico pertinentes ao caso (ids 1..8)
  keyPhysical: number[];
  // Necessidades após o atendimento (tarefas para a equipe, com profissional responsável)
  needsReturn?: boolean;
  followUp?: string;
  // Demanda de visita domiciliar identificada na consulta (gera pendência automática na aba Território)
  homeVisitReason?: string;
  teamTasks?: { professional: TeamProfessionalId; task: string; complex?: boolean }[];
  susForm?: SusForm;
  // Respostas por pergunta individual (chave: "categoriaId:pergunta", valor: resposta)
  anamnesis: Record<string, string>;
  // Respostas padrão variadas por categoria (fallback para perguntas sem resposta específica)
  categoryFallback: Record<number, string>;
  // Achados por sistema do exame físico (id 1..8)
  physical: Record<number, string>;
}

export const ANAMNESIS_CATEGORIES: { id: number; name: string; questions: string[] }[] = [
  { id: 1, name: 'Queixa e história', questions: ['Há quanto tempo começou?', 'Como iniciou?', 'O que melhora ou piora?'] },
  { id: 2, name: 'Sintomas gerais', questions: ['Teve febre ou calafrios?', 'Perda de peso ou falta de apetite?', 'Cansaço intenso?'] },
  { id: 3, name: 'Coração e circulação', questions: ['Dor ou aperto no peito?', 'Falta de ar ao deitar ou aos esforços?', 'Palpitações ou inchaço nas pernas?'] },
  { id: 4, name: 'Respiração', questions: ['Tosse seca ou com catarro?', 'Chiado no peito ou falta de ar?'] },
  { id: 5, name: 'Barriga e digestão', questions: ['Dor abdominal, náuseas ou vômitos?', 'Como está o intestino e a cor das fezes?'] },
  { id: 6, name: 'Urina e genitais', questions: ['Ardência ao urinar ou aumento da frequência urinária?', 'Alteração na cor/cheiro da urina?', 'Corrimento?'] },
  { id: 7, name: 'Cabeça e nervos', questions: ['Dor de cabeça, tontura ou visão turva?', 'Formigamento, fraqueza ou desmaios?'] },
  { id: 8, name: 'Metabolismo e hormônios', questions: ['Muita sede ou fome excessiva?', 'Intolerância ao calor ou ao frio?'] },
  { id: 9, name: 'Músculos e articulações', questions: ['Dor no corpo, nas articulações ou dor atrás dos olhos?'] },
  { id: 10, name: 'Pele, sangue e gânglios', questions: ['Manchas vermelhas na pele, coceira, sangramentos ou caroços/ínguas?'] },
  { id: 11, name: 'Humor e sono', questions: ['Como está o sono e o ânimo?', 'Sente ansiedade ou medo constante?'] },
  { id: 12, name: 'Antecedentes', questions: ['Possui doenças crônicas como hipertensão ou diabetes?', 'Usa medicamentos contínuos?', 'Tem alergias?'] },
  { id: 13, name: 'Hábitos e exposições', questions: ['Como é o saneamento e a água da casa?', 'Fuma, bebe álcool ou teve contato com pessoas doentes/água parada?'] },
  { id: 14, name: 'Família', questions: ['Alguém na família ou na mesma casa apresenta sintomas parecidos ou doenças crônicas?'] },
];

export const PHYSICAL_SYSTEMS: { id: number; name: string; cost: number }[] = [
  { id: 1, name: 'Geral', cost: 2 },
  { id: 2, name: 'Pescoço', cost: 2 },
  { id: 3, name: 'Cardiovascular', cost: 3 },
  { id: 4, name: 'Respiratório', cost: 3 },
  { id: 5, name: 'Abdome', cost: 2 },
  { id: 6, name: 'Genitália', cost: 3 },
  { id: 7, name: 'Neurológico', cost: 2 },
  { id: 8, name: 'Pele e extremidades', cost: 3 },
];

export const MICROAREAS = {
  1: {
    name: 'Microárea 1 — Centro Urbano',
    acs: 'ACS Dona Nazaré',
    risco: 'Moderado',
    riscoTone: 'bg-amber-100 text-amber-800 ring-amber-300',
    perfil: 'Envelhecimento populacional, polifarmácia, DCNTs complexas e risco de quedas/delirium.',
  },
  2: {
    name: 'Microárea 2 — Vila Nova · Saneamento Precário',
    acs: 'ACS Marcos Vinícius',
    risco: 'Crítico — Saneamento',
    riscoTone: 'bg-rose-100 text-rose-800 ring-rose-300',
    perfil: 'Palafitas, esgoto a céu aberto, água contaminada, arboviroses e doenças infectoparasitárias.',
  },
  3: {
    name: 'Microárea 3 — Morro da Esperança · Violência Urbana',
    acs: 'ACS Rosângela',
    risco: 'Crítico — Violência',
    riscoTone: 'bg-rose-100 text-rose-800 ring-rose-300',
    perfil: 'Conflitos armados, barreiras de acesso, violência doméstica, moradia úmida e saúde mental.',
  },
} as const;

export const NO_ANSWER = 'Não, doutor(a), nada disso.';
