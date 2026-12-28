# Fuglekikker

Nettside som bruker kameraet til å kjenne igjen norske fugler, og viser norsk navn med prosent sikkerhet.
Alt kjører i nettleseren. Ingen bilder sendes noe sted.

- `species.js`: norske artsnavn. Stjerne foran betyr sjelden gjest (må ligne tydeligere for å bli foreslått).
- `worker.js`: modellen og utregningen av prosenten.
- `frames.js`: velger de skarpeste av flere bilder og slår sammen svarene.
- `app.js`, `index.html`: kamera, zoom og visning.
- `sw.js`: gjør at siden virker uten nett. Øk tallet i `SHELL` når filer i `vendor/` endres.

Øk `?v=` alle steder (`index.html`, `app.js`, `worker.js`) når et skript endres. Ellers kan mobilen blande gamle og nye filer.

Test lokalt: `python3 -m http.server`, og åpne `http://localhost:8000/fuglekikker/`.
Enhetstester: `node --test fuglekikker/test/*.mjs`.

## Lisenser

Modellfilene i `model/` er WingCLIP-0.3 av John Lian, uendret fra [WingDex](https://github.com/jlian/wingdex),
under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). **Bare ikke-kommersiell bruk.**
`taxa.txt` er artsnavnene fra WingDex sin artsliste. Repoets egen lisens gjelder ikke disse filene.
`vendor/` er [ONNX Runtime Web](https://github.com/microsoft/onnxruntime) 1.27.0 (MIT).
