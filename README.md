# Parchi

Your family's health, on record.

## Run the Phase 1 prototype

Use Node 24 and npm. From the repository root:

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). This phase runs entirely in the browser with fictional fixtures. It requires no environment file, API keys, Python or Docker. Use the **Demo identity** control to switch roles. State is saved to this browser's local storage. Open a fresh browser profile or clear this site's storage for the initial scenario.

## Review the golden journey

1. As **Anika**, open **Vault → Add record → Use 27 Nov sample**. Compare the source and fields, check the confirmation and confirm the review. Open the new entry in **Memory**.
2. Switch to **Papa**, open **Circle**, and grant **Rohan** read access to **Prescription**. Switch to **Rohan**, open **Ask**, and submit “Papa ki BP ki dawai.” Open the source from the result. Try this before granting access or after revoking it to see the restricted state.
3. As **Anika**, add and review the **28 Nov sample** and leave its action unclear. **Memory** and the same **Ask** query now show an unresolved discrepancy with both sources.
4. As **Anika**, open **Care → New task**, choose **Rohan**, save the draft and assign it. Switch to **Rohan**, accept the responsibility and mark it complete. Reload to see the saved history.

## Prototype boundaries

Ask uses deterministic examples in English, Hindi and Hinglish. Consent, identity, and permissions demonstrate interaction design using local state. The microphone shows the typed fallback. Vault presents predefined fictional sources and simulated extraction. Local file selection checks basic filename and size constraints and discards bytes. Use fictional records only.

The [implementation plan](docs/IMPLEMENTATION-PLAN.md), [status log](docs/STATUS.md), and [brand kit](brand/BRAND.md) describe the approved direction, verification, and shared tokens. See [AGENTS.md](AGENTS.md) for repository instructions.
