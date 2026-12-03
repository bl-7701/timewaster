# Poolside: de handdoekenrace

Statische browsergame zonder dependencies, buildstap of backend. Open `index.html` direct in een moderne browser.

## Spelen

- Druk op **Start** en klik op een vrij ligbed. Je poppetje loopt om het zwembad heen en claimt het bed pas bij aankomst.
- Vijf tegenstanders claimen willekeurige bedden. Iedere speler heeft zes handdoeken; jouw handdoeken zijn wit met een oranje, gestileerd Bjorn Lunden-woordmerk.
- Wie eerder aankomt, wint het bed. Kies een ander bed als je te laat bent. Geplaatste handdoeken kun je niet zelf weghalen.
- Na zes eigen claims kun je **Breakfast** gebruiken. Als alle 35 bedden vol zijn, haalt de medewerker alle handdoeken weg en gooit ze in het zwembad. Daarna start automatisch een nieuwe ronde met een nieuwe indeling.
- Er zijn 36 handdoeken voor 35 bedden. Heb jij bij een vol zwembad maar vijf claims, dan verlies je de ronde en kun je **Opnieuw proberen**.
- Op kleine schermen kun je het zwembad horizontaal scrollen. Ligbedden zijn ook bereikbaar met Tab en activeerbaar met Enter of spatie.

De zwembadillustratie en animaties worden lokaal met Canvas getekend. De merken gebruiken gestileerde tekstlogo's, geen officiele logo-afbeeldingen. Spelstatus blijft alleen behouden zolang de pagina open is.

## GitHub Pages

Publiceer de bestanden in de repository. Kies onder **Settings > Pages > Build and deployment** voor **Deploy from a branch**, selecteer de gewenste branch en de map **/(root)**, en sla op. Alle assetverwijzingen zijn relatief; de game werkt ook onder een GitHub Pages-projectpad.

## Tests

Met Node.js:

```text
node --test js/game.test.cjs
```
