# CC2 Foundation Batch B — additive modular runtime

Base: qualified Batch A 5f1c42f38e4ba457cff5a4fb0cbe090df9599dca; CI 47561792525. Protected playable SHA-256 706ae90261f8fd37dd4ad063800c71596b980e6841475de19e2a236da5766827. No changes to the inherited game or Batch A files. PR #61 remains separate. New runtime has zero gameplay authority.

## Reuse decisions
- Existing extensionRegistry and extensionContracts remain the authoritative advisory discovery contracts. New presentation registry is separate because it selects materials, audio and timing rather than spawning or applying gameplay effects.
- Creature SDK manifests provide the six species and capability metadata. Its original factory is untouched; reserved species remain unavailable through that factory. No new source abilities.
- Material adapter directly calls original defaultMaterialPreset, validateMaterialPreset, projectCreatureMaterial; no duplicate material physics. The lab canvas is a new experimental consumer of these projections, not the live Heritage painter.
- Existing score director consumes original core/feature event vocabulary. cc2-13-15.ts already instantiates it and SpeedGridReferenceBridge24; existing runtime has other audio paths (feedbackAudio and 46C Foley). No existing audio graph replaced.
- LabAudio wraps SpeedGridReferenceBridge24 using a caller-owned context and explicit bus gains; bridge music and cues share its destination. The new effects bus has no source input; it is reserved, not a completed SFX system.
- Reference stems are code-generated existing Speed Grid synthesis at 112 BPM / 16 bars, not recorded masters.
- Source receipt router accepts only bounded JSON primitive details, rejects conflicts and out-of-order novel events, explicitly begins a run, ignores other run IDs and deduplicates channel/id/type. Host must supply globally unique run IDs and trusted actual receipts. No live adapter wiring or authority implied.
- Timing utility is tick-relative and pure; not a full animation scheduler. Lab playhead advances locally and is not a gameplay clock.
- Preset v2 accepts only known components/fields, validates material/species compatibility, supports migration specifically from original material schema. Prior Studio 01–03 files do not automatically migrate.
- Lab comments freeze exact preset, value and tick when opened; multiple comments supported; export JSON. Import restores working preset only; no autosave, full project restore or durable approval workflow yet.
- Lab is intentionally an isolated build, not an iframe or mock labeled as actual game. It can compare the original headless projection and audition the original music bridge. No autonomous Molasses or contact redesign in this batch.

## Gates
1. verify-b.mjs protects every inherited tracked file and permits only 11 explicitly named additions. This supplements, does not alter, the Batch A gate.
2. TypeScript and Vitest: new focused contracts, existing extension/material/SDK/music tests via full CC2 test-directory run and inherited focused tests.
3. Rebuild original portable HTML and require the exact historical SHA-256.
4. Run all five real-game browser regression harnesses.
5. Build the isolated lab independently; run actual browser checks for mobile and desktop, contextual notes, comparison, and audio transport creation (not proof of audible sound).
6. Publish evidence artifact only on success. No new Vercel deployment or production merge.

## Remaining qualification
Full live event adapters, actual shared game renderer, real game A/B scenarios, source-authoritative living ability, full project migration, animation scheduling, central SFX bus wiring, transport interruption and physical-device performance remain future work. Do not claim commercial readiness or a final integrated Studio from this package.
