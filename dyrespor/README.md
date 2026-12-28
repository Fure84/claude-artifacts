# Hvem gikk her?

Kjenn igjen dyrespor med mobilkameraet. Statisk side uten byggesteg, laget for GitHub Pages.

Åpne: https://fure84.github.io/claude-artifacts/dyrespor/

## Slik virker det

- **På telefonen:** CLIP kjører i nettleseren via transformers.js. Modellen finner dyregruppen. Mål, tær og klør skiller artene.
- **Claude:** Valgfritt, med egen API-nøkkel. Nøkkelen skrives inn i appen. Legg den aldri i repoet.
- **Uten modell:** Mål sporet og svar på spørsmålene, så rangeres artene likevel.

Arter, mål og hvor vanlige de er, står øverst i `app.js`. Øk versjonen i `sw.js` når du endrer filer.

## Kilder til mål og kjennetegn

- [SPOR, UiT Norges arktiske universitet](https://www.coat.no/Portals/coat/FIles/Populærvitenskapelig/SPOR_digital.pdf)
- [Spårkompendium, Naturskyddsföreningen](https://admin.naturskyddsforeningen.se/app/uploads/2021/12/sparkompendium.pdf)
- [Rovdjursspår i snö, Länsstyrelsen Västerbotten](https://www.lansstyrelsen.se/vasterbotten/djur/jakt-och-vilt/stora-rovdjur/rovdjursspar-i-sno.html)
- [Rovdjurens spår, SLU Viltskadecenter](https://pub.epsilon.slu.se/id/document/20442564)
- [Artbingo, Naturhistoriska riksmuseet](https://nrm.se/download/18.18606fa18b69f48d7318f/1698310523419/Artbingo%20Sp%C3%A5r%20i%20sn%C3%B6%20-%20sp%C3%A5rbilder%20f%C3%B6r%20utskrift.pdf)

Målene for hjort, storfugl, kråke, ravn, trane og bjørnens bakfot er omtrentlige og ikke kontrollert mot disse kildene. Tallene for hvor vanlige artene er, er skjønn.

Skrift: Familjen Grotesk, SIL Open Font License 1.1 (`FONT-LISENS.txt`).
