# Project memory

## Product intent & audience

- Serious game (Vite + React) simulating UBS (primary care) clinical consultations in Brazilian Portuguese.
- Player completes patient consultations: makes diagnoses, decides conduct, consults team professionals (ACS, enfermeiro, dentista, etc.), forwards follow-up activities, and can finish the attendance.
- Progression system includes points and medals (e.g., "Trabalho em Equipe" — team-work medal) shown in a Progressão tab with progress bars and unlock at goal.

## Brand personality & voice

- Educational-simulation tone; in-game user-facing text in Brazilian Portuguese.
- Feedback is explanatory: e.g., messages congratulating the player for consulting the full team, and messages explaining point losses for incorrect diagnoses/conducts.

## Visual design & UX direction

- App structured as a game shell (`GameShell.tsx`) with panels/tabs, including an "Equipe" (team) tab and "Progressão" (progression) tab.
- Modals used for key flows (e.g., `RecordModal.tsx` for finishing/record of the consultation).
- Guarded flows: finishing without required prerequisites is blocked with an explanatory message rather than silently failing.

## Decisions, constraints & rationale

- State/rules live in `src/state/ubsState.ts`; panels in `src/panels/AreaPanels.tsx`; shell in `src/GameShell.tsx`; modal in `src/RecordModal.tsx`.
- Points system:
  - Wrong diagnosis: −30; wrong conduct: −30 (−60 if both); each penalty applied once per decision; score never goes negative; loss explained to the player.
  - Consulting all three team professionals once per consultation grants points toward the team-work medal; finishing without consulting them is blocked.
  - Forwarding follow-up activities in the Equipe tab awards points; duplicates/repeats for the same demand do not score again — each action counts once.
- Medals are unique (single unlock), with progress bar and unlock at target.
- Typecheck and production build are the verification steps used before considering changes done; the preview error overlay indicates build/compile errors that must be resolved so the preview loads.

## Open questions & assumptions

- Exact medal point targets and full medal list beyond "Trabalho em Equipe" not yet confirmed.
- Whether penalties for diagnosis/conduct should differ per case difficulty is untested/undefined.
- No `.bolt/prompt` exists; no global user instructions stored.