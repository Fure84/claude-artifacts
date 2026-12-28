# Fuglekikker: bedre svar på uskarpe mobilbilder

**Hvorfor:** Mobilbilder av fugler er sjelden skarpe, og fuglen er ofte liten. Appen skal treffe riktig art oftere på slike bilder.

**Ikke mål:** Ny modell, større nedlasting, automatisk fuglesøk, kunstig skarping. Ingen bilder skal forlate telefonen.

## Tilnærminger

- **Bedre bruk av bildene vi har (valgt):** ingen ekstra nedlasting, og kan måles med dagens modell.
- Større modell: tyngre nedlasting og tregere på mobil.
- Appen finner fuglen selv: mange modellkjøringer per bilde, altså lengre venting.

## Design

1. **Valgt bilde:** Zoomen kan gå til ringen dekker 64 bildepunkter (minst 8×). Bildet beholder full oppløsning opp til 4096 px på lengste side og 16,7 megapiksler (grensen for canvas på iOS).
2. **Frys bildet:** 6 bilder på omtrent ett sekund. Det skarpeste vises. Svaret er snittet av prosentene fra de 3 skarpeste, også etter at man drar og zoomer.
3. **Direktebilde:** Kameraet prøves flere ganger mellom hvert svar, og det skarpeste utsnittet sendes til modellen. Svaret er snittet av de 3 skarpeste av de siste 6.

Skarphet måles som variansen til Laplace-filteret i utsnittet i ringen.

## Målinger

300 bilder fra iNaturalist 2021 (valideringssettet), gjort uskarpe, små og kornete. Andel riktig art:

| Situasjon | Før | Etter |
|---|---|---|
| Valgt bilde, liten fugl, zoomet til fuglen fyller ringen | 17 % | 38 % |
| Frys, ristet | 36 % | 48 % |
| Frys, liten fugl | 30 % | 34 % |
| Direkte, ristet | 45 % | 48 % |

Uskarpheten er simulert, og modellen kan ha sett bildene under trening. Forskjellene sier mer enn nivåene.
