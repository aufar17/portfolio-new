# CLAUDE.md

## Active refactor
Ikuti docs/animation-plan.md untuk refactor animasi.

## Rules
- Never run git add, git commit, or git push. The user commits manually.
- Do not modify app/, routes/, database/, config/, or .env.
- Do not change --primary / --primary-foreground in resources/css/app.css. Font stays Poppins.  

## Skills
- Skill boleh dipakai sebagai referensi (gsap-skills, impeccable), tapi kalau sarannya bentrok
  dengan docs/animation-plan.md atau Rules di atas, plan dan Rules yang menang.
- Impeccable: jangan pakai command yang mengganti font/warna (bolder, colorize, normalize ke
  design system lain). Untuk motion pakai animate, critique, polish.
- GSAP: tetap lewat motion/gsap.ts (easing `brand`, plugin sudah di-register) dan useMotion.
  Jangan registerPlugin atau import gsap langsung di komponen.