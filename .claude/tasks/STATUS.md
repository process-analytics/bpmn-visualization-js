# Bonita connector extension POC: status

Resume point for the whole POC. Read this file first, then the documents listed at the end.
Last updated 2026-12-01.

## Goal

Display an icon on the top right of a task when it holds one or more Bonita connectors, implemented as a BPMN
extension. The implementation will eventually live in a **separate library**, so every choice must stay extractable.
The POC also feeds the rework of `docs/contributors/adr/001-bpmn-extensions-management.md`.

Overall progression, as recorded in the ADR:

| Step | Content | State |
|---|---|---|
| 1 | Extract BPMN in Color behind internal extension points | done before this branch, PR #3519, commit `fee41ab8` on `master` |
| 2 | Validate the mechanism with the Bonita connector (this POC, "phase 1") | **done and committed** |
| 3 | Inject the extensions through configuration (this POC, "phase 2") | **explored, not planned, not implemented** |
| 4 | Public mechanism for extensions living outside the library ("phase 3") | not started |

Careful with the vocabulary: the user's "phase 1/2/3" map to the ADR's steps 2/3/4.

## Branch state

- Branch `poc/bpmn_extension_bonita_connector`, pushed, in sync with `origin`. No pull request. Nothing reported to
  `master`.
- Last commit: `72b522c74` (2026-11-27). Working tree clean.
- Based on `master` of 2026-07-07: `master` has moved since (14 commits ahead on 2026-12-01, version `0.48.0-post`).
  Bring it in before resuming the code work, with a merge rather than a rebase once a pull request exists.
- The `.claude/tasks/` files are committed on the branch and must be removed by the last commit before any merge.

## Where we are

**Phase 1 is complete, committed, all checks green** at the time (build, lint-check, 3174 unit tests, 323 integration
tests, 2 e2e snapshots). The full chain works: parse `implementation="BonitaConnector"` on service tasks, expose
`bonita.hasConnector` on the internal model then on the cell style, and paint the Bonita Studio connector icon on the
top right of the tasks.

**The ADR has been reworked and committed** (`ca4c2a816`): reorganized around the progression above, corrections from
the POC folded in, a section on extensions adding new BPMN entities, and an `Open questions` table `Q1`..`Q9`.

**Phase 2 is explored only.** `.claude/tasks/02-inject-extensions-by-configuration/explore.md` holds the 3 creation
chains, the public API gap analysis, and 6 open points awaiting a decision. **Nothing was implemented for phase 2.**

**Side study, outside the POC** (2026-11): an alternative source of connector data, the Bonita process design REST
API, which lists connectors on every task kind where the BPMN export keeps them on service tasks only. See
`.claude/tasks/03-bonita-connector-from-process-design/explore.md`: data source, mapping by activity name, and 3
integration options (style service, post-load updater, hybrid). Nothing decided, and the exact JSON format still has to
be checked against real responses.

**Background research done, kept private**: how connectors were displayed by former Bonita products (including an old
Enterprise implementation) was studied in 2026-11. The detailed results are kept outside this public repository, on
purpose. For the POC, the only takeaway is that there is no existing detection logic to port. A manual check on an old
Bonita version is still pending on the user's side.

## Next step: decide the phase 2 open points, then plan

The 6 open points are listed at the end of the phase 2 `explore.md`. Recommendations proposed on 2026-11-25, **not yet
confirmed by the user**:

1. Public option shape: a single `bpmnExtensions` list at the root of `GlobalOptions`, split internally into per-phase
   lists. The splitting is the "generic handling" the phase must prove.
2. Grouping interface: `BpmnExtension { parsing?, style?, rendering?, iconPainter? }`.
3. Rendering extensions to `BpmnCellRenderer`: replace the module-level `pendingIconPainter` by a single pending
   dependencies object holding the painter and the rendering extensions (mxGraph super constructor constraint).
4. BPMN in Color stays built-in and always registered, with `ignoreBpmnColors` untouched; only the Bonita connector
   becomes configurable. Keeps the existing suite green and still proves the generic path.
5. No public export in phase 2; deferred to phase 3.
6. `@since` version for new public API: to confirm with the user. It was `0.48.0` when proposed, but `master` is now
   `0.48.0-post`, so the next one is likely `0.49.0`.

Phase 2 also has to move the BPMN in Color internal model properties (`fillColor`, `strokeColor`, `color`) under a
`bpmnInColor` root property, mirroring `bonita`. That change is to be reported to `master` if satisfying.

Once decided, run the plan step of the eptc workflow for phase 2, writing
`.claude/tasks/02-inject-extensions-by-configuration/plan.md`.

## Rules agreed during the work

- **ADR 001 is about the feasibility of the extension mechanism only.** No functional limits of the POC, no
  Bonita-specific alternatives: those go to the task files.
- **This repository is public.** No detailed information about private Bonita code or data in any commit, the ADR or
  the task files.

## What exists in the code

Extension points, in `src/component/extension/extension-points.ts`:

| Interface | Hook | Called by |
|---|---|---|
| `ParsingExtensionPoint` | `onFlowNodeConverted` (semantic) | `ProcessConverter` |
| `ParsingExtensionPoint` | `onShapeDeserialized`, `onEdgeDeserialized`, `hasLabelExtensionData` (diagram interchange) | `DiagramConverter` |
| `StyleExtensionPoint` | `enrichShapeStyle`, `enrichEdgeStyle`, `enrichMessageFlowIconStyle` | `StyleComputer` |
| `RenderingExtensionPoint` | `onShapeCreated` | `BpmnCellRenderer.createShape` |
| `IconPainterExtensionPoint` | record of method name to implementation | injected in `GraphConfigurator.resolveIconPainter` |

The extension itself, in `src/component/extension/bonita-connector/`: `types.ts` (all the augmentations),
`identifiers.ts` (style key and the `BonitaConnector` literal), `parsing-extension.ts`, `style-extension.ts`,
`rendering-extension.ts`, `icon-painter-extension.ts`.

Core files changed by phase 1: `model/bpmn/internal/types.ts` (new `ShapeBpmnElementExtensions` plus 2 TODOs on the
internal model diagram), `model/bpmn/internal/shape/ShapeBpmnElement.ts`, `extension/extension-points.ts`,
`parser/json/converter/ProcessConverter.ts`, `mxgraph/renderer/StyleComputer.ts`, `mxgraph/BpmnCellRenderer.ts`,
`mxgraph/GraphConfigurator.ts`, `mxgraph/shape/render/BpmnCanvas.ts` (new top-right origin),
`mxgraph/shape/activity-shapes.ts` was deliberately **never** touched, and
`mxgraph/shape/render/icon-painter.ts` needed no change either.

Tests: 4 unit files under `test/unit/component/extension/bonita-connector/`, a self-contained
`test/integration/bonita.connector.extension.test.ts`, `test/e2e/bonita.connector.test.ts` with 2 snapshots, and
fixtures in `test/fixtures/bpmn/xml-parsing/bonita-connector/` (parsing) and `test/fixtures/bpmn/bonita-connector/`
(e2e).

## Hard-won facts, do not rediscover

- Bonita exports connector data **only on service tasks**, from 7.12 to 11.1. Tasks named "with connector" that are
  user or script tasks legitimately carry no markup. The `xmlns:bonitaConnector` namespace is declared on every export
  even without connector, so it is not a usable signal.
- `tImplementation` is a **closed enum** (`##unspecified`, `##WebService`), so comparing `implementation` to
  `BonitaConnector` needs a widening to `string`. An interface augmentation cannot widen an existing property.
- Inside a `declare module` block the scope is the **augmented module**: types declared there need no import, and
  importing them at the top of the augmenting file fails the build with `TS6133`.
- `mxCellRenderer.createShape` returns a shape whose `style` is **not assigned yet** (mxGraph does it later in
  `configureShape`), so a rendering extension must read `state.style`.
- `BpmnGraph.createCellRenderer` is called from the mxGraph super constructor, hence the module-level
  `pendingIconPainter`. Same constraint applies to anything else `BpmnCellRenderer` needs.
- An icon painting method injected into the `IconPainter` **can call its `protected` members**, such as
  `newBpmnCanvas`, as long as it declares `this` as an `IconPainter`. TypeScript grants protected access through a
  `this` parameter typed with the class, even outside the class body. Nothing has to be made public for that.
- `getBpmnDiagramNames` turns **every** `.bpmn` of an e2e diagram directory into a snapshot case, so parsing fixtures
  must live outside those directories.
- Unit tests default to the **node** environment; a test touching mxGraph needs the `@jest-environment jsdom` docblock.
- At runtime, the BPMN diagram is retrieved with the Bonita REST API `API/bpm/diagram/{id}`, Enterprise edition only.
  Otherwise the diagram has to be exported from Bonita Studio and made available to the application another way.
- Bonita flow node names are unique at least within a pool (enforced by Bonita Studio), and Bonita displays a single
  pool at a time: matching by name is safe for Bonita data.

## Documents

| Path | Content |
|---|---|
| `docs/contributors/adr/001-bpmn-extensions-management.md` | the ADR, reworked and committed |
| `.claude/tasks/01-poc-bonita-connector-extension/explore.md` | phase 1 exploration, resolved design points |
| `.claude/tasks/01-poc-bonita-connector-extension/plan.md` | phase 1 plan, and the 7 ADR deviations it found |
| `.claude/tasks/01-poc-bonita-connector-extension/implementation.md` | what was built, deviations, test results |
| `.claude/tasks/02-inject-extensions-by-configuration/explore.md` | phase 2 exploration and open points |
| `.claude/tasks/03-bonita-connector-from-process-design/explore.md` | alternative under study, outside the POC: connector data from the Bonita process design REST API |
