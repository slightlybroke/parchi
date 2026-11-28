# Parchi · Original hackathon contributions

The local project history through the Phase 6 release candidate records the following checkpoints on 28 November 2026 IST. This is the Parchi history. The contribution count excludes context-pack prose and dependency pins.

| IST | Commit | Work in the checkpoint |
|---|---|---|
| 01:29 | `f943065` | Initial frontend manifest and dependency lock. |
| 01:41 | `60a4a8c` | Responsive workspace, synthetic family seed and prototype interactions. |
| 01:59 | `328ffc0` | Keyless Compose, authoritative FastAPI, SQLite, private files, demo sessions and care transitions. |
| 02:28 | `b1e4941` | Bounded extraction, immutable originals, append-only source review, temporal projection and discrepancy tests. |
| 02:52 | `cf3a7ab` | Deterministic contextual multilingual Ask, scoped source retrieval, voice controls and typed fallback. |
| 03:12 | `5a9e1b4` | Evidence-linked care handover, clarification workflow, authorization-aware visit summary and print. |
| 03:42 | `0dac5de` | Evaluator guide, PDF preview and outage recovery polish, browser review and release evidence. |

Representative original implementation includes [intake validation](../api/ingestion.py), [temporal event projection](../api/temporal.py), [relationship-aware retrieval](../api/ask.py), [care transitions and evidence](../api/care.py), [browser speech controls](../web/voice.ts) and [live care verification](../tests/care-smoke.mjs).

## Reproduce the source count

Snapshot inventory at `0dac5de`: **3,372 nonblank runtime source lines in 29 files** and **1,060 nonblank verification and fixture-generator lines in 8 files**. Physical lines include comments. These figures describe the surviving source snapshot, without summing edits across commits or assigning authorship line by line. The allowlist excludes generated files, dependency/build directories, lockfiles, data fixtures, screenshots, SVGs, prose and infrastructure/configuration.

```powershell
$patterns = [ordered]@{
    Runtime = '^(app/.*\.(tsx|css)|web/.*\.tsx?|brand/tokens\.css|api/(?!test_)[^/]+\.(py|sql))$'
    Verification = '^(api/test_.*\.py|tests/.*\.mjs|fixtures/make_demo_pdfs\.py)$'
}
$paths = git ls-tree -r --name-only 0dac5de
foreach ($group in $patterns.Keys) {
    $files = @($paths | Where-Object { $_ -match $patterns[$group] })
    $count = 0
    foreach ($file in $files) {
        $count += @(git cat-file blob "0dac5de:$file" | Where-Object { $_ -match '\S' }).Count
    }
    "$group $($files.Count) $count"
}
```

## Third-party attribution

Keep the [Lucide and Feather notices](../docs/LUCIDE-LICENSE.txt) with the repo and applicable reused icon artifacts. Retain applicable upstream license and copyright notices when redistributing bundled npm/Python packages, fonts if bundled, or container images. Runtime and test sources of dependency truth are linked from the [technical brief](TECHNICAL-BRIEF.md). The release uses system font fallbacks and ships no separate font package. Review distribution-specific bundled notices before publishing standalone binaries or images. The repository's own license is an owner decision.

Wispr Flow development-use evidence is pending owner confirmation. Browser Web Speech is the product input and playback mechanism.
