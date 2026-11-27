# Hackathon submission requirements (user-provided brief)

Submission: once, by 30 November 2026, 11:59 PM IST. Working prototype now; fuller product at finale. The following requirements are transcribed in meaning from the brief provided by the project owner, not independently verified against an authenticated dashboard.

1. Public GitHub repository. Include `docker-compose.yml`, publish app port (3000 proposed), main screen starts without secrets or `.env`, optional key-dependent features may show key-not-set message, `.env.example` if env vars used. About 300+ lines of original code written during hackathon; minimal starter changes do not qualify.
2. Public or unlisted YouTube demo video, maximum three minutes, show actual product working.
3. PDF pitch deck with actual text: problem/solution, users and possible scale, dependencies (voice/AI/services) and price/outage resilience, launch and growth plan. Use sourced market estimates, distinguish targets and achieved results.
4. Optional live link, bonus if working. No penalty for absence. Prioritize Docker.

Use Wispr Flow in the development process as applicable to the contest instructions; capture truthful workflow evidence. Product STT is separate. Keep a log of new work and dates; don't imply the context pack or generated docs satisfy the original-code requirement. No copying legacy Caren or third-party code without appropriate rights and disclosure.

## Demo storyboard (180 seconds maximum)
0:00–0:20 personal caregiving dependency; 0:20–0:55 upload/review; 0:55–1:30 voice asks and source; 1:30–2:10 newer ambiguous prescription and refusal to guess; 2:10–2:45 permission + care handover; 2:45–3:00 impact and close. Use fictional data; label all simulated clinical confirmations. Record only real working features, don't imply mock screens are integrated.

## Release checklist
- Fresh clone, no .env, `docker compose up --build`, visit localhost:3000; check main screen and core functionality.
- Check persistence, denied reads, revocation, correct source selection, upload review, task lifecycle, voice fallback.
- Inspect git for secrets and real medical records. Review README and original work log.
- Test public GitHub link, YouTube privacy and video length, PDF text extraction and all required topics, optional live link in incognito. Submit only after review.
