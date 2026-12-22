# Project memory

## Product intent & audience

- Serious game (Vite + React) simulating UBS (primary care) clinical consultations in Brazilian Portuguese.
- Player completes patient consultations: makes diagnoses, decides conduct, consults team professionals (ACS, enfermeiro, dentista), forwards follow-up activities, and can finish the attendance.
- Progression system includes points and medals (e.g., "Trabalho em Equipe") shown in a Progressão tab with progress bars and unlock at goal.

## Brand personality & voice

- Educational-simulation tone; in-game user-facing text in Brazilian Portuguese.
- Feedback is explanatory: congratulates team consultation, explains point losses for incorrect diagnoses/conducts.

## Visual design & UX direction

- Game shell (`GameShell.tsx`) with panels/tabs, including "Equipe" and "Progressão" tabs; `RecordModal.tsx` for the consultation/record flow.
- Floating badge-style pop-ups ("medalhinha") used for in-the-moment feedback: golden badge for team professional advice (nurse, ACS, dentist) and for congratulations when all three consulted; red badge for point-loss errors. Badges appear at top of screen and auto-dismiss after a few seconds.
- Guarded flows: finishing without required prerequisites is blocked with an explanatory message rather than silently failing.

## Decisions, constraints & rationale

- State/rules in `src/state/ubsState.ts`; panels in `src/panels/AreaPanels.tsx`; shell in `src/GameShell.tsx`; modal and badge feedback in `src/RecordModal.tsx`.
- Diagnosis is a single-choice decision with no retries (user explicitly removed the attempts mechanic): picking the wrong diagnosis deducts −30 immediately with a warning, and the choice stays registered. Conduct works the same way (single choice, −30 if wrong); −60 if both wrong. Each penalty applied once per decision; score never goes negative; loss explained to player.
- Consulting all three team professionals once per consultation grants points toward the team-work medal; finishing without consulting them is blocked.
- Forwarding follow-up activities in the Equipe tab awards points; each action counts once, no duplicate scoring.
- Medals are unique (single unlock), with progress bar and unlock at target.
- Verification steps: typecheck and production build before considering changes done; preview error overlay indicates compile errors that must be resolved.

## Open questions & assumptions

- Exact medal point targets and full medal list beyond "Trabalho em Equipe" not yet confirmed.
- Whether penalties should differ per case difficulty is untested/undefined.
- User feedback pending on the badge pop-up styling/duration (golden for team info, red for errors).