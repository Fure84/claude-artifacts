# Fuglekikker, uskarpe bilder: Implementation Plan

**Goal:** Riktig art oftere på uskarpe mobilbilder og små fugler, med samme modell.

**Architecture:** Rene funksjoner i `fuglekikker/frames.js` (skarphet, utvalg, snitt, grenser), brukt av både `app.js` og `worker.js`. Hvert bilde sendes til modellen med et `view`-nummer. `worker.js` samler bilder med samme `view` og svarer med snittet av de 3 skarpeste. Nytt utsnitt gir nytt `view`, så gamle bilder blandes aldri inn.

**Spec:** `docs/superpowers/specs/2026-12-28-fuglekikker-uskarpe-bilder-design.md`

## Global Constraints

- Ingen nye avhengigheter og ingen endring i `model/` eller `vendor/`.
- Tekst til brukeren er på norsk.
- 6 bilder, 3 skarpeste. Ringen ned til 64 px. Lengste side 4096 px, høyst 16 777 216 piksler.

## Review Focus

- Kameraet flyttes til en ny fugl: gamle bilder skal ut innen 3 sekunder.
- «Velg bilde» eller zoom mens «Frys bildet» tar bilder: ingen blanding, ingen heng.
- Bilde på 48 MP: krympes under canvas-grensen.
- Helt ensfarget bilde: skarphet 0, ikke NaN.
- Drar man i et frosset bilde før alle tre er regnet ut, gjelder svaret bare det nye utsnittet.

### Task 1: `frames.js`

Test: `fuglekikker/test/frames.test.mjs`, kjøres med `node --test fuglekikker/test/*.mjs`.

- [x] Skriv testene og se dem feile
- [x] `sharpness(px, n) -> number`: variansen til Laplace-filteret på gråtoner
- [x] `sharpest(items, k) -> items`: de k med høyest `.sharp`, skarpest først
- [x] `blend(seen) -> {p, bird}`: snitt av `sharpest(seen, 3)`
- [x] `keep(seen, now) -> seen`: siste 6, og bare de yngre enn 3000 ms
- [x] `photoMaxZoom(w, h)`, `nextZoom(zoom, max)`, `photoShrink(w, h)`
- [x] Testene går, commit

### Task 2: Koble inn i `worker.js`, `app.js` og `sw.js`

- [x] `identify({view, pixels, n, sharp, live})` erstatter `id`, `ema` og `reset`
- [x] Direkte: utsnitt hvert 120. ms, skarpeste siden sist sendes når modellen er ledig
- [x] Frys: 6 bilder med 180 ms mellomrom, 3 beholdes, skarpeste vises og sendes først
- [x] Valgt bilde: ny zoomgrense og `photoShrink`
- [x] `frames.js` i `FILES` i `sw.js`, og i `README.md`
- [x] Nettlesertest med falskt kamera: direkte, frys, valgt bilde midt i frys, stort bilde, zoom
