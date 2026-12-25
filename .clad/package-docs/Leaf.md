<!-- Installed docs of Leaf@4.0.1, collected once for this build by collect-package-docs.ts. Included: README.md, Docs/cheat-sheet.md. Other topics: Docs/api-status.md, Docs/components.md, Docs/connected-runs.md, Docs/diagnostics.md, Docs/examples.md, Docs/troubleshooting.md. Open one with the ExecuteEditorCode tool (a Lens Studio editor action, not a Node script): path <ls-clad plugin root>/skills/ensure-package-installed/actions/read-package-docs.ts, args { package: "Leaf", files: ["<topic>"] }. These docs are not files under Packages/ or Cache/. Example files in this package: 0. -->

<!-- ===== Leaf@4.0.1 :: README.md ===== -->

# LEAF

LEAF is an **automated testing framework for AR developers** that helps validate Lens behavior. It lets you define repeatable test scenarios, simulate user interactions (hand input, gestures, ray-based targeting), and catch regressions caused by Lens changes, UI updates, or platform evolution — for faster debugging, less manual on-device testing, and more reliable releases.

## Usage

This section ships with the package and describes the exact installed revision.
Read it, then follow the links into `Docs/` for the topic you need. It is
written for both people and coding agents; generic Lens scripting, scene
construction, and Specs spatial design live in the CLAD skills, not here.

### Package identity

- Package descriptor: `Leaf/package.native` (installed folder `Leaf.lspkg`)
- Consumer import prefix: `Leaf.lspkg/<area>/...` with `<area>` one of
  `Scenarios`, `Interactors`, `Utils`, `IKSolver`, `Diagnostic`. There is no
  `Scripts/` root; see [components](Docs/components.md) for exact paths.
- Required companion packages: `InteractionKit` (declared `4.0.0`; every Leaf
  interactor imports `InteractionKit.lspkg/...`, and the entry module is
  `InteractionKit.lspkg/IK`) and `Bitmoji 3D` (declared `10.0.1`; only the
  inverse-kinematics avatar needs it).
- Naming trap: InteractionKit's short name and entry export are also "IK", but
  in Leaf's own names "IK" means **inverse kinematics** (`IKSolver/`,
  `IKBodyInteractor`, `createIKInteractor`). This documentation spells out
  InteractionKit and inverse kinematics wherever the two could be confused.

### Version and API status

This README and `Docs/` ship in the package archive and describe that exact
installed revision. Read [API status](Docs/api-status.md) before using an older
example: it separates the supported test API from internal plumbing and one
placeholder. Human release history is in the Leaf release notes on the
Spectacles developer site.

### Applicability

Use Leaf for automated, repeatable Lens tests: scripted scenarios that drive
simulated interactors (scripted, simulated hand, or inverse-kinematics body),
assert on Lens state, and report PASSED/FAILED to the LEAF editor plugin or a
local runner. Do not use it for product features, and do not ship a Lens that
depends on a scenario index. The LEAF plugin attaches the messaging bridge; a
scenario index and the scenarios themselves are authored in the Lens project.

### Package Docs (ship in `Docs/`)

The documents below ship inside the package. Lens Studio installs packages
**packed**, but on import it auto-extracts the package files into the project's
install Cache, so an agent can read these `Docs/` there without a manual unpack
(or read them from the package source). This README is additionally readable
before import via `ListInstalledPackagesTool`, which is why it serves as the
index. Treat only documented public members as supported API: never guess an
import path or reach into a private/protected field. Which scenarios to write
for a given Lens comes from the calling CLAD workflow, not these docs.

- [cheat sheet](Docs/cheat-sheet.md) - load-bearing invariants; read first, re-read before authoring
- [components](Docs/components.md) - public modules, import paths, signatures, defaults
- [examples](Docs/examples.md) - minimal scenario, index, interactor, IK, voice, parameters
- [diagnostics](Docs/diagnostics.md) - IK reach diagnostics, policies, how they fail a scenario
- [connected runs](Docs/connected-runs.md) - ensembles, roles, rendezvous (multi-participant tests)
- [API status](Docs/api-status.md) - Current / Internal / Placeholder; check before reusing an older example
- [troubleshooting](Docs/troubleshooting.md) - package-specific symptoms and fixes; read before adding a workaround

### Verification

1. Compile the Lens and resolve every TypeScript error without `as any` or
   private-field access.
2. Confirm the scenario index is on an enabled scene object and the scenario
   ids appear in the LEAF panel (or in `listScenarioIds()`).
3. Run each scenario to a `PASSED: <id>` line; a `FAILED:` line carries the
   cause, and an error diagnostic fails a run even when `run()` returns.
4. Confirm assertions read observed values, not guessed ones; compile success
   and a pass alone do not prove the right behavior was exercised.

## Features

- **Scenarios**: Author repeatable, async test flows by extending the `Scenario` base class and registering them with the `@scenariosIndex` decorator
- **Simulated Interactors**: Drive hands, gestures, and InteractionKit-compatible interactors programmatically — no physical device interaction required
- **Inverse-kinematics solver**: Body, arm, wrist, and finger inverse kinematics that pose a Bitmoji avatar to realistically reproduce direct and indirect (ray) interactions
- **Messaging Bridge**: A pub/sub messaging system that lets an external runner discover, configure, and start scenarios inside a running Lens
- **Configurable Runs**: Per-scenario parameters plus reserved framework controls for log level, timeout, diagnostic policy, diagnostic report duration, and user-input suppression (the `__leaf__*` keys)
- **InteractionKit compatible**: Works alongside InteractionKit interactables and interactors

## Quick Start

Define a scenario by extending `Scenario` and implementing `run`:

```typescript
import {Scenario} from "Leaf.lspkg/Scenarios/scenario/Scenario"
import {ScenarioConfig} from "Leaf.lspkg/Scenarios/scenario/ScenarioConfig"
import {scenariosIndex} from "Leaf.lspkg/Scenarios/decorator/ScenarioIndexDecorator"
import {ScenarioMetadata} from "Leaf.lspkg/Scenarios/scenario/ScenarioMetadata"

@component
export class TapButtonScenario extends Scenario {
  // Prefix every async call with `await` so failures throw instead of
  // being silently swallowed.
  async run(config?: ScenarioConfig): Promise<void> {
    const buttonName = config?.getOrThrow("buttonName")
    print(`Running scenario against button: ${buttonName}`)

    // Simulate interaction, advance frames, and assert on the result here.
  }
}

// Register scenarios so the ScenarioManager can discover and run them by ID.
@component
export class ScenarioIndex extends BaseScriptComponent {
  @scenariosIndex
  static readonly scenarios: ScenarioMetadata[] = [
    {
      id: "tap_button",
      typename: TapButtonScenario.getTypeName(),
      parameters: {buttonName: "PrimaryButton"},
    },
  ]
}
```

Scenarios are discovered, configured, and started through the `ScenarioManager` — `listScenarioIds()`, `listScenarioParameters(id)`, and `startScenario(id, args)` — which an external runner reaches over the messaging bridge.

## Layout overview

| Area | Purpose |
|------|---------|
| **`Scenarios/`** | Scenario base class, config, metadata, the `@scenariosIndex` decorator, and the `ScenarioManager` that registers and runs scenarios |
| **`Interactors/`** | Simulated interactors — hand input, gestures, inverse-kinematics-based direct/indirect interaction, and InteractionKit/replay interactors |
| **`IKSolver/`** | Inverse-kinematics controllers (body, arm, wrist, head, finger) and math utilities used to pose the avatar |
| **`Utils/`** | Shared utilities: lifecycle, update dispatch, events, logging, serialization, camera providers, and the messaging system |

## Script highlights

### Scenarios/scenario/Scenario.ts
Abstract base class for every test. Implement the async `run(config?)` method; the framework instantiates the component only when the scenario is started, keeping the scene hierarchy clean. As a best practice, `await` every async call inside `run` so errors propagate.

### Scenarios/decorator/ScenarioIndexDecorator.ts
The `@scenariosIndex` field decorator auto-registers an array of `ScenarioMetadata` (each an `id` + `typename` + optional `parameters`) with the `DefaultScenarioManager` at initialization, so scenarios become runnable by ID without manual wiring.

### Scenarios/scenario/ScenarioConfig.ts
Typed wrapper over a `Map<string, string>` for scenario parameters, with `get`/`getOrThrow`/`getNumber` accessors. `ResolvedScenarioConfig` guarantees the reserved `__leaf__` framework params are present and can strip them to hand a scenario only its own parameters.

### Interactors/interactor/manager/
`LeafInteractorManager` registers simulated interactors and lists their IDs, mirroring the scenario manager pattern. Its `startInteractor` is a placeholder in this revision (it resolves `null`); construct interactors directly inside `run()` instead (see [API status](Docs/api-status.md)).

### Interactors/interactor/voiceInput/LeafVoiceInteractor.ts
`LeafVoiceInteractor` simulates the results of an `AsrModule` transcription
session. `say()` delivers interim or final transcription events and
`triggerError()` delivers ASR errors to the lens's registered handlers.

It is an ASR-result test seam, not a microphone or audio emulator. It never
sends audio samples to `AsrModule` or invokes the real ASR service. Use it to
test deterministic lens behavior after ASR, such as session state, caption
handling, and error recovery. Cover microphone capture, recognition quality,
and service latency with hardware or platform-level tests.

## Dependencies

This package declares **InteractionKit** and **Bitmoji 3D** in **`package_dependencies.json`**. Match editor and package versions to avoid compile or runtime mismatches.

## Built with 👻 by the Spectacles team

<!-- ===== Leaf@4.0.1 :: Docs/cheat-sheet.md ===== -->

# Leaf cheat sheet (load-bearing invariants)

[← Agent usage index](../README.md)

## Use when

Read this **first**, and re-read it right before authoring or editing a
scenario. It is a terse index of the rules that most often break a Leaf test,
each with a pointer to the detail. It is a pointer, not a substitute.

Naming: InteractionKit's short name is also "IK", but in Leaf's own names (`IKSolver`, `IKBodyInteractor`, `createIKInteractor`) "IK" means **inverse kinematics**.

## The rules

1. **Import prefix is `Leaf.lspkg/<area>/...`** with `<area>` in `Scenarios`,
   `Interactors`, `Utils`, `IKSolver`, `Diagnostic`; there is no `Scripts/`
   root. Leaf's own source imports `InteractionKit.lspkg/...` (entry module
   `InteractionKit.lspkg/IK`).
   → [components](components.md)
2. **A scenario is a `@component` class extending `Scenario`** with
   `async run(config?, context?)`. The framework creates it on a new scene
   object only when the scenario starts and destroys it afterwards. `await`
   every async call or failures are swallowed. → [examples](examples.md)
3. **Register with `@scenariosIndex` on a `static` field** of a `@component`
   class that is attached to an enabled scene object (a non-static field
   throws). Scenario ids and ensemble ids share one namespace and must be
   unique. `BaseScriptComponent` is a global; do not import it.
4. **Use Leaf's `sleep`, `nextFrame`, `waitUntil`, `withTimeout`** from
   `Leaf.lspkg/Utils/common/Utils`, not raw delayed events: they are cancelled
   (and reject) when the scenario ends. A fixed `sleep` is a last resort;
   prefer `waitUntil(predicate, timeoutMs)`.
5. **One scenario at a time.** Starting a second while one runs or cleans up is
   refused. Scenarios share the live Lens state: assert deltas, never absolute
   starting values.
6. **Create interactors inside `run()`**, never in a field initializer or
   constructor. Hands come from `LeafHandInteractor.get("left"|"right")`; never
   `new LeafSingleHandInteractor(...)` (it throws). Hand and IK rigs load
   asynchronously.
7. **Timeouts differ per interactor.** `DefaultLeafInteractor.eventTimeoutMs`
   defaults to `-1` (wait forever, bounded only by the 600 s scenario timeout);
   set it to `DEFAULT_EVENT_TIMEOUT_MS` (10 s) for a named-event failure. Hand
   interactors default to 3000 ms.
8. **The target Interactable must be enabled in the hierarchy and have a
   collider**, or hover never fires. `findInteractablesByName(name, undefined,
   true)` filters to enabled ones.
9. **IK reach errors fail the scenario even when `run()` returns.** Under the
   default `fallback` policy an unreachable target is recorded, the action is
   replayed through simulated input, and the run ends with
   `Failed interactions detected`. → [diagnostics](diagnostics.md)
10. **`ScenarioConfig` values are strings.** Accessors are `get`, `getOrThrow`,
    `getNumber`, `getNumberOrThrow`, `keys` only (no `getInt`/`getBool`/
    `getString`). Reserved `__leaf__*` keys are stripped before `run()`.
11. **`expect` has no `toContain`.** Use `expect(s.includes("x")).toBe(true)`.
    `expect(value, message)` takes an optional failure message.
12. **Real user input is suppressed during a run** (`__leaf__disable_user_input`
    defaults `true`) except interactors Leaf drives.
13. **Voice is a result seam, not audio.** `LeafVoiceInteractor` replays ASR
    results into the lens's handlers; it never feeds the microphone.

## Verify (a passing test can still test nothing)

A `PASSED: <id>` line proves only that no assertion threw and no error
diagnostic fired. Confirm every object name you used exists in the scene,
every asserted value was observed, and the interactor you chose can really
reach the control (use the IK interactor for reach-sensitive UI).
→ [troubleshooting](troubleshooting.md)
