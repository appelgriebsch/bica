# KPI baseline — staging 767b26e

- **SHA:** `767b26e2df309b34dc82a22a2c67153b6d2ad73a`
- **Worker version:** `e099961a-dd47-47ef-a842-31367ae9cda1`
- **Host:** bica-staging.appelgriebsch.workers.dev
- **When:** 2026-12-09
- **Colo:** IAD (cf-ray). Previous baseline b7ee30d was EWR.
- **Method:** sequential samples, n=20, resampled to n=40 when the first 20 tripped a threshold. Throughput is n / sum(seconds). Error means a status outside the expected set.
- **Compared with:** `baseline-b7ee30d-kpis.json`.
- **Confirmed regressions:** 0. Cross-runner trips: 4.

| Endpoint | Method | n | p50 | p95 | p99 | rps | Error rate | avg bytes | Δ p95 ms | Δ rps % | Class |
|----------|--------|---|-----|-----|-----|-----|------------|-----------|----------|---------|-------|
| /api/health | GET | 20 | 14.89 | 32.3 | 98.08 | 43.9 | 0 | 127 | -52.62 | 45.94 | ok |
| /api/ping | GET | 20 | 13.14 | 66.61 | 146.11 | 39.26 | 0 | 0 | -22.55 | 77.81 | ok |
| /api/health | POST | 20 | 15.16 | 37.02 | 39.23 | 52.16 | 0 | 0 | -16.17 | 46.72 | ok |
| /api/csp-report | GET | 20 | 12.4 | 32.1 | 61.55 | 59.16 | 0 | 0 | -51.79 | 115.6 | ok |
| /api/csp-report | POST | 20 | 12.55 | 15.3 | 15.87 | 78.98 | 0 | 0 | -29.94 | 96.42 | ok |
| /_serverFn/a6c1db121df31c780863651ffdf226f842441dec27cf2216ec61f708eb327331 | POST | 20 | 12.95 | 22.89 | 34.51 | 66.18 | 0 | 146 | -17.01 | 81.07 | ok |
| /_serverFn/47bfa4d47f930add1773dbb7b4fd0f204baf8c45697d0c1c02954f772426ea64 | POST | 20 | 12.97 | 19.36 | 50.89 | 63.79 | 0 | 146 | -10.38 | 45.94 | ok |
| / | GET | 20 | 24.37 | 32.1 | 32.81 | 39.39 | 0 | 27200 | -15.42 | 44.87 | ok |
| /grammar/gram-a1-enclise | GET | 20 | 18.68 | 33.2 | 42.28 | 46.31 | 0 | 21467 | -20.79 | 61.02 | ok |
| /read/read-aviso-horario | GET | 20 | 17.98 | 28.44 | 37.51 | 50.29 | 0 | 19218 | -25.13 | 58.49 | ok |
| /sw.js | GET | 20 | 15.12 | 22.58 | 35.87 | 57.45 | 0 | 9333 | -25.09 | 75.85 | ok |
| /manifest.webmanifest | GET | 20 | 15.15 | 24.02 | 24.36 | 60.08 | 0 | 684 | -15.63 | 61.77 | ok |
| /og.jpg | GET | 20 | 17.33 | 24.35 | 32.64 | 53.71 | 0 | 92853 | -67.3 | 162.9 | ok |
| /scenes/phone.jpg | GET | 20 | 17.84 | 24.7 | 29.67 | 51.28 | 0 | 283280 | -54.71 | 112.34 | ok |
| /scenes/street.jpg | GET | 20 | 18.85 | 25.87 | 26.55 | 50.16 | 0 | 283360 | -37.2 | 102.42 | ok |
| /scenes/padaria.jpg | GET | 20 | 18.07 | 32.62 | 37.11 | 49.31 | 0 | 258116 | -17.54 | 65.19 | ok |
| /scenes/terrace.jpg | GET | 20 | 21.25 | 28.72 | 55.26 | 45.78 | 0 | 269098 | -17.05 | 51.29 | ok |
| /lesson/a2-ctt-banco | GET | 20 | 20.83 | 25.63 | 38.09 | 45.18 | 0 | 13593 | -15.64 | 26.91 | ok |
| /lesson/a2-telefone | GET | 20 | 21.39 | 31.43 | 34.22 | 44.34 | 0 | 17031 | -9.25 | 32.87 | ok |
| /lesson/a2-saude | GET | 20 | 18.29 | 25.1 | 35.12 | 51.15 | 0 | 13549 | -15.68 | 49.04 | ok |
| /lesson/a2-casa | GET | 20 | 20.1 | 34.7 | 35.62 | 45.46 | 0 | 13622 | -3.52 | 26.7 | ok |
| /lesson/a2-tempos-livres | GET | 20 | 18.84 | 26.8 | 32.55 | 50.32 | 0 | 13516 | -11.05 | 38.32 | ok |
| /lesson/a1-roupa | GET | 20 | 18.11 | 30.74 | 49.88 | 47.17 | 0 | 13425 | -14.49 | 33.14 | ok |
| /lesson/b1-trabalho-serio | GET | 20 | 17.71 | 33.29 | 132.66 | 40.78 | 0 | 13582 | -2.82 | 9.8 | ok |
| /grammar/gram-a2-comparativos | GET | 20 | 19.23 | 27.07 | 28.52 | 48.85 | 0 | 21994 | -103.06 | 128.81 | ok |
| /grammar/gram-b1-perfeito-composto | GET | 20 | 18.36 | 29.05 | 42.82 | 48.57 | 0 | 22038 | -28.84 | 80.22 | ok |
| /grammar/gram-b1-passiva | GET | 20 | 18.09 | 41.6 | 51.43 | 45.43 | 0 | 22226 | -3.93 | 48.22 | ok |
| /verbs/verb-a2-preterito | GET | 20 | 19.76 | 32.82 | 36.05 | 45.86 | 0 | 28115 | -54.02 | 94.65 | ok |
| /scene/scene-mercado | GET | 20 | 20.03 | 44.26 | 44.76 | 43.81 | 0 | 35417 | -11.31 | 73.5 | ok |
| /scene/service-marcar-consulta | GET | 20 | 20.87 | 38.7 | 41.69 | 45.95 | 0 | 35811 | -20.61 | 87.4 | ok |
| /speak/mercado | GET | 20 | 18.21 | 29.83 | 30.06 | 50.31 | 0 | 18960 | -25.42 | 79.61 | ok |
| /speak/entrevista | GET | 20 | 17.35 | 25.84 | 39.26 | 51.39 | 0 | 19173 | -15.67 | 69.77 | ok |
| /speak/reclamacao | GET | 20 | 18.98 | 30.02 | 46.02 | 48.1 | 0 | 19136 | -20.16 | 69.37 | ok |
| /speak/reuniao | GET | 20 | 20.59 | 29.45 | 34.28 | 46.73 | 0 | 19068 | -41.99 | 88.28 | ok |
| /speak/marcar-consulta | GET | 20 | 16.92 | 35.93 | 47.37 | 50.33 | 0 | 19102 | -15.14 | 76.91 | ok |
| /read/read-tarefa-mensagem | GET | 20 | 18.64 | 26.98 | 33.39 | 49.81 | 0 | 20079 | -15.82 | 63.1 | ok |
| /scenes/market.jpg | GET | 20 | 18.87 | 40.08 | 64.31 | 38.37 | 0 | 275266 | -70.83 | 94.77 | ok |
| /scenes/office.jpg | GET | 20 | 16.67 | 51.32 | 63.89 | 43.54 | 0 | 215905 | -27.27 | 83.33 | ok |
| /scenes/farmacia.jpg | GET | 20 | 17.8 | 34.12 | 63.86 | 45.76 | 0 | 254763 | -73.73 | 127.1 | ok |
| /ciple | GET | 20 | 22.07 | 32.77 | 33.61 | 43.95 | 0 | 13809 | -43.14 | 69.23 | ok |
| /ciple/listening | GET | 20 | 19.84 | 35.56 | 46.99 | 44.34 | 0 | 12860 | -19.23 | 55.09 | ok |
| /listen/radio-tempo-a2 | GET | 20 | 16.58 | 19.54 | 20.6 | 59.27 | 0 | 15925 | -55.57 | 135.29 | ok |
| /listen/radio-noticias-a2 | GET | 20 | 17.48 | 26.44 | 57.27 | 47.51 | 0 | 15911 | -36.87 | 85.44 | ok |
| /listen/radio-aviso-a2 | GET | 20 | 17.6 | 27.29 | 39.69 | 50.88 | 0 | 15899 | -15.69 | 64.18 | ok |
| /listen/radio-tempo-b1 | GET | 20 | 17.28 | 22.6 | 34.44 | 56.15 | 0 | 15907 | -21.97 | 74.32 | ok |
| /listen/radio-noticias-b1 | GET | 20 | 18.26 | 35.9 | 39.1 | 48.84 | 0 | 15912 | -12.45 | 60.13 | ok |
| /listen/radio-cultura-b1 | GET | 20 | 17.36 | 27.92 | 37.35 | 53.53 | 0 | 15901 | -22.93 | 78.14 | ok |
| /speak/escrita-mensagem | GET | 20 | 21.14 | 35.76 | 301.27 | 28.34 | 0 | 19092 | -17.62 | -4.22 | ok |
| /speak/escrita-email | GET | 20 | 16.3 | 25.86 | 39.69 | 52.05 | 0 | 19035 | -30.7 | 90.52 | ok |
| /speak/exame-identificacao | GET | 40 | 18.13 | 47.62 | 72.05 | 45.92 | 0 | 19159 | 7.77 | 44.81 | cross-runner |
| /speak/exame-simulacao | GET | 20 | 20.1 | 34.01 | 40.09 | 45.34 | 0 | 18993 | -34.77 | 75.8 | ok |
| /speak/exame-atualidade | GET | 20 | 19.33 | 28.76 | 49.77 | 46.74 | 0 | 19104 | -22.88 | 84.67 | ok |
| /read/read-tarefa-postal | GET | 20 | 19.91 | 25.86 | 40.92 | 46.39 | 0 | 19160 | -17.3 | 51.75 | ok |
| /review | GET | 20 | 24.6 | 30.59 | 53.19 | 40.19 | 0 | 11331 | -25.34 | 49.02 | ok |
| /grammar/gram-b2-se-tivesse | GET | 20 | 19.03 | 25.9 | 32.34 | 48.76 | 0 | 18324 | -16.66 | 54.25 | ok |
| /grammar/gram-b2-condicional-composto | GET | 20 | 16.39 | 23.63 | 28.81 | 55.71 | 0 | 18384 | -17.74 | 79.94 | ok |
| /ciple/b1 | GET | 40 | 17.23 | 79.37 | 411.99 | 27.21 | 0 | 13812 | 4.3 | 21.42 | ok |
| /ciple/b1-listening | GET | 40 | 20.79 | 59.21 | 398.93 | 29.1 | 0 | 12830 | 6.33 | -1.15 | cross-runner |
| /listen/radio-condominio-b1 | GET | 40 | 20.93 | 71.3 | 138.84 | 33.2 | 0 | 15942 | 17.67 | 18.49 | cross-runner |
| /listen/radio-greve-b1 | GET | 40 | 19.98 | 33.54 | 332.97 | 33.49 | 0 | 15921 | -4.12 | -10.09 | cross-runner |
| /listen/radio-saude-b1 | GET | 20 | 19.81 | 37.86 | 38.96 | 46.12 | 0 | 15947 | -1.67 | 29.26 | ok |
| /listen/radio-economia-b2 | GET | 20 | 20.56 | 24.82 | 27.31 | 48.12 | 0 | 15951 | -13.77 | 34.64 | ok |
| /listen/radio-incendios-b2 | GET | 20 | 18.19 | 22.87 | 40.48 | 50.94 | 0 | 15943 | -19.19 | 46.63 | ok |
| /listen/radio-justica-b2 | GET | 20 | 19.73 | 31.21 | 31.9 | 46.69 | 0 | 15940 | -8.39 | 34.86 | ok |
| /scene/service-empadronamento | GET | 20 | 24.36 | 45.31 | 59.7 | 35.63 | 0 | 36011 | -16.21 | 22.48 | ok |
| /scene/service-imt | GET | 20 | 27.79 | 53.26 | 77.16 | 30.9 | 0 | 35700 | -15.1 | 8.04 | ok |
| /scene/service-irs | GET | 20 | 20.27 | 31.48 | 52.02 | 44.24 | 0 | 35516 | -21.97 | 48.36 | ok |
| /scene/service-seguranca-social | GET | 20 | 21.82 | 32.61 | 47.22 | 41.19 | 0 | 35527 | -11.45 | 34.17 | ok |
| /speak/empadronamento | GET | 20 | 21.01 | 32.05 | 36.16 | 44.12 | 0 | 19075 | -14.74 | 37.49 | ok |
| /speak/imt-carta | GET | 20 | 21.21 | 25.74 | 25.82 | 47.76 | 0 | 19090 | -15.26 | 39.2 | ok |
| /speak/irs-declaracao | GET | 20 | 18.49 | 23.94 | 39.36 | 52.55 | 0 | 18971 | -22.94 | 64.89 | ok |
| /speak/seguranca-social | GET | 20 | 17.69 | 25.36 | 34.1 | 51.44 | 0 | 19011 | -48.86 | 76.71 | ok |
| /speak/exame-b1-identificacao | GET | 20 | 20.88 | 37.26 | 40.32 | 45.32 | 0 | 19115 | -9.47 | 33.85 | ok |
| /speak/exame-b1-simulacao | GET | 20 | 19 | 24.33 | 34.21 | 50.53 | 0 | 19420 | -26.18 | 46.76 | ok |
| /speak/exame-b1-atualidade | GET | 40 | 19.5 | 42.45 | 121.65 | 41.13 | 0 | 19545 | 1.59 | 19.08 | ok |
| /lesson/a2-empadronamento | GET | 20 | 19.32 | 30.51 | 49.32 | 46.75 | 0 | 13758 | -18.23 | 52.88 | ok |
| /lesson/a2-imt | GET | 20 | 17.16 | 49.18 | 60.24 | 46.82 | 0 | 13678 | -57.21 | 77.28 | ok |
| /lesson/a2-irs | GET | 20 | 16.6 | 21.7 | 21.74 | 57.95 | 0 | 13596 | -44.87 | 93.49 | ok |
| /lesson/a2-seguranca-social | GET | 20 | 16.74 | 23.54 | 54.53 | 51.29 | 0 | 13642 | -19.05 | 49.8 | ok |
| /read/read-aviso-reuniao-b1 | GET | 20 | 17.08 | 23.35 | 24.94 | 56.01 | 0 | 16137 | -44.19 | 86.2 | ok |
| /read/read-tarefa-b1-carta-amigo | GET | 20 | 19.34 | 23.2 | 37.3 | 48.86 | 0 | 18994 | -20.93 | 56.35 | ok |
| /me | GET | 20 | 40.54 | 58.51 | 74.36 | 22.78 | 0 | 166797 | -55.34 | 40.62 | ok |
| /practice | GET | 20 | 34.26 | 66.3 | 71.48 | 25.37 | 0 | 126850 | -26.82 | 43.98 | ok |
| /grammar/gram-a1-presente-regular | GET | 20 | 17.83 | 41.2 | 65.77 | 45.82 | 0 | 18594 | -13.4 | 50.82 | ok |
| /read/read-tarefa-b1-email-formal | GET | 20 | 19.2 | 24.03 | 40.81 | 48.49 | 0 | 19664 | -35.66 | 84.3 | ok |
| /read/read-tarefa-b1-postal | GET | 20 | 16.73 | 23.4 | 38.7 | 53.48 | 0 | 19880 | -56.82 | 117.22 | ok |

## Cross-runner trips

These trips are not confirmed regressions. Colo changed from EWR to IAD, and each row's average body size matches the baseline within 1 byte.

- `GET /speak/exame-identificacao`: p95 39.85 → 47.62 (Δ 7.77 ms, limit 3.99), rps Δ 44.81%, n=40.
- `GET /ciple/b1-listening`: p95 52.88 → 59.21 (Δ 6.33 ms, limit 5.29), rps Δ -1.15%, n=40.
- `GET /listen/radio-condominio-b1`: p95 53.63 → 71.3 (Δ 17.67 ms, limit 5.36), rps Δ 18.49%, n=40.
- `GET /listen/radio-greve-b1`: p95 37.66 → 33.54 (Δ -4.12 ms, limit 3.77), rps Δ -10.09%, n=40.

