# Parchi | Brand kit v0.1

## Verbal identity
**Brand:** Parchi; native spelling पर्ची; lowercase wordmark `parchi.`; repository `parchi`.
**Tagline:** Your family's health, on record.
**Descriptor:** A voice-first family health management platform.
**Mission:** Care shouldn't depend on one person.
**Pillars:** Health records · Voice intelligence · Family care.

The name recalls a familiar prescription slip. Treat it as a working identity, not a trademark clearance or proof of pan-Indian comprehension. Keep the brand wordmark language-neutral by default; use the native spelling selectively, not as mandatory decoration on every screen.

## Visual concept: a digital family health folder
Warm paper, deep forest ink, clear information hierarchy and small touches of sage. Think modern editorial stationery meets a practical family organizer. Never imply that Parchi is a hospital, doctor or government service. Avoid sterile blue hospital dashboards, neon AI gradients, glassmorphism, pill-shaped everything, excessive shadows, stock doctors, or cartoon illustrations on critical workflows.

## Logo
The editable `mark.svg` is a provisional folded prescription slip, with a lightly perforated bottom and three ink lines. `mark-inverse.svg` is the reverse treatment. `wordmark.svg` pairs the icon with a live-text Latin wordmark (renders using installed fonts; not a final outlined logo). Use mark alone at small sizes; wordmark in header and pitch. Minimum suggested size: mark 24 px, lockup 120 px wide. Clear space: at least one-quarter of the mark width. Use forest on paper or paper on forest. No stretching, rotation, gradient, outline-only reconstruction or extra icon clutter. Final mark, type and legal clearance remain open.

## Colors
| Token | Hex | Use |
|---|---|---|
| Forest | #235846 | Primary button, wordmark, key actions |
| Paper | #F5F4ED | Main background |
| Sage | #92B5A0 | Secondary accent, soft highlighting; not small body text |
| Ink | #202923 | Primary text |
| Surface | #FFFFFF | Cards, document details |
| Muted ink | #53635A | Secondary text |
| Border | #D9DED5 | Separators, boundaries |
| Soft sage | #E4EEE6 | Selected or informational surface |
| Warning ink | #875214 | Unresolved conflict; text plus icon |
| Warning surface | #FFF2DD | Warning background |
| Danger ink | #A13B36 | Denied/destructive state |
| Danger surface | #FBECE8 | Error background |

Forest on paper and paper on forest are primary combinations. Use ink on sage rather than white on sage. Verify WCAG AA for actual foreground/background pairs, focus rings and controls. Status is never communicated only by color.

## Typography
- English UI: Manrope or a system sans fallback, with comfortable weights 400/500/600/700. Optional editorial headline treatment after review; do not introduce extra fonts gratuitously.
- Devanagari: Noto Sans Devanagari, with OS sans fallback. Use actual language tags. Don't apply Latin tracking rules to Indic scripts.
- Ship system fallbacks that work without network. If adding font packages, verify license and pin them; no live CDN dependency.
- Suggested scale: 12 metadata (only supplementary), 14 secondary, 16 body, 18 section, 24 page, 32 hero. 1.5–1.65 body leading; generous mobile line height.

## Layout and components
8px spacing rhythm, with 4px fine adjustments. Default card radius 14px, controls 10px, chips only for compact metadata. Mobile 16–20px horizontal gutters. Desktop max content about 1200px; sidebar 224–248px. Use a consistent 20–24px stroke icon system (Lucide). Primary buttons forest/paper, secondary buttons outlined or surface/ink. Minimum touch target 44×44px. Visible keyboard focus, labels not just placeholder text. Dark mode is deferred.

Use the paper background, surface cards, one prominent action per view and visual prioritization by relevance rather than a grid of vanity metrics. Document previews resemble records, not generic cards. Evidence cards contain patient, date, source type, review state and a link to the relevant page. Status words: Reviewed, Reported, Unresolved, Historical, Access restricted. Avoid “verified” unless the verifying party and meaning are explicit.

## Voice and writing style
Calm, concise, reassuring without pretending certainty. Plain English and natural Hindi/Hinglish; user-selected language. Keep medical terms and medicine names faithful to the record; avoid inventing a translation that changes meaning. Confirm the patient when ambiguous. Say what is known, what is unclear and the next appropriate action. Do not say “You should take…” or “Everything is fine.”

Examples:
- “Ask about your family's health records.”
- “Here's the latest reviewed prescription on record, dated 24 November.”
- “These records disagree. Please confirm the change with the prescribing clinician or pharmacist.”
- “Papa hasn't shared this record with you. Request access.”
- “Microphone unavailable. You can type your question instead.”

## Accessibility and privacy
Avoid auto-speaking sensitive answers in public; playback should be opt-in and stoppable. Show recording, processing and error states. Always include transcript and text alternative. Never send protected medical data to external providers without informed authorization. Use large labels, simple language, reduced-motion support, and avoid relying on hover.
