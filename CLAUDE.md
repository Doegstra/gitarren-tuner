# Gitarren-Tuner

Web-App zum Gitarrestimmen, gedacht fürs Android-Handy (Chrome). Läuft komplett im Browser, ohne Backend. Veröffentlicht über GitHub Pages.

## Entscheidungen

- Zwei umschaltbare Designs: **Synthwave ist der Standard**, das grüne Design („Klassisch“) ist die Alternative.
- Beide Designs teilen sich Logik und Bedienung. Nur das Aussehen unterscheidet sich.
- Die Live-Anzeige (Welle / Spektrum) gibt es in beiden Designs.
- Strobe ist der dritte Modus der Live-Anzeige. Zu tief läuft nach links, zu hoch nach rechts. Er läuft auch bei `prefers-reduced-motion`, weil er ohne Bewegung sinnlos ist und bewusst gewählt wird.
- Klassisch zeigt die Live-Anzeige oben unter der Kopfzeile, wie Synthwave.
- In der Mitte steht der tatsächlich gespielte Ton mit Oktave (A4 = Kammerton, tiefe E-Saite = E2), nicht das Ziel. Das Ziel steht als „Ziel D3, 146,8 Hz“ darunter.
- Drei Stufen: anderer Ton (violette, tiefe Sonne / Umriss), richtiger Ton aber verstimmt, getroffen (einmalige Animation).
- Zwischentöne heißen Cis, Dis, Fis, Gis, bei „Halbton tiefer“ Des, Es, Ges, As.
- Nach dem Ausklingen bleibt der letzte Wert 3 s abgedunkelt stehen, danach „Spiel eine Saite an“.
- Oberfläche auf Deutsch, Notennamen deutsch (H statt B, B statt Bb).

## Mocks

Die Entwürfe liegen in `docs/mocks/`. Sie sind Vorlage, nicht Teil der App.

| Datei | Inhalt |
| --- | --- |
| `Synthwave.dc.html` | Synthwave, vollständig mit allen Zuständen |
| `Main.dc.html` | Klassisch (grün), vollständig mit allen Zuständen |
| `Synthwave*.dc.html`, `Stimmt`, `Auswahl`, `Start` | Binden die beiden Dateien oben nur mit anderem Startzustand ein |
| `uebersicht-*.png` | Bilder aller Screens |

Hinweise zum Lesen:

- Das Format ist eine Design-Vorlage: `{{name}}` wird in `renderVals()` berechnet, `<sc-if>` und `<sc-for>` sind Bedingung und Schleife. `support.js` fehlt absichtlich, die Dateien laufen deshalb nicht direkt im Browser.
- Farben, Abstände, Größen und Texte aus dem Quelltext übernehmen, nicht aus den Bildern ablesen. Die Bilder zeigen beim Synthwave-Design Ersatzschriften statt Orbitron und Chakra Petch.
- Die Cent-Werte pro Saite und `shape()` (Welle, Spektrum) sind simuliert. In der App kommt beides vom Mikrofon.
- Die Mocks sind fest 390 × 844 px. Die App muss sich an andere Handygrößen anpassen.

## Funktionen

- Startscreen, der das Mikrofon erklärt und auf Knopfdruck freigibt. Verständliche Meldung, wenn der Zugriff abgelehnt wird.
- Notenname, Richtung („Höher drehen“ / „Tiefer drehen“ / „Stimmt“), Frequenz und Abweichung in Cent auf einer Skala von −50 bis +50.
- „Stimmt“ ab ±3 Cent, als Konstante leicht änderbar. Erst über 4 Cent gilt die Saite wieder als verstimmt, sonst flackert die Anzeige.
- Der Bildschirm bleibt beim Stimmen an, bis 5 Minuten lang kein Ton kam.
- Automatische Saitenerkennung. Antippen einer Saite wählt sie fest und schaltet die Automatik aus.
- Stimmungen: Standard, Drop D, Halbton tiefer, DADGAD, Open G.
- Kammerton 430 bis 450 Hz in 1-Hz-Schritten, Standard 440 Hz.
- Live-Anzeige, umschaltbar zwischen Welle, Spektrum und Strobe.
- Design-Umschalter. Im Auswahl-Panel unter dem Kammerton, in den Mocks nicht gezeichnet.
- Design, Stimmung, Kammerton und Anzeigemodus in `localStorage` merken.

## Technik

- Reines HTML, CSS und JavaScript ohne Framework und ohne Build-Schritt. `index.html` liegt im Hauptordner.
- Designs über CSS-Variablen und `data-theme` am `<html>`-Element.
- Web Audio API: `getUserMedia` mit `echoCancellation`, `noiseSuppression` und `autoGainControl` auf `false`.
- Tonhöhe mit YIN oder MPM bestimmen, nicht über die lauteste FFT-Frequenz (sonst Oktavfehler bei tiefen Saiten).
- Fenster von mindestens 4096 Samples. Suchbereich etwa 60 bis 1000 Hz, denn Drop D beginnt bei 73,4 Hz.
- Saiten sind steif, ihre Obertöne liegen zu hoch. Die Periode deshalb am tiefpassgefilterten Signal nachmessen (`soften` in `js/pitch.js`), sonst zeigt die tiefe E-Saite mehrere Cent zu viel an.
- Ein anderer Ton übernimmt die Anzeige nur, wenn es dabei lauter wird. Sonst springt sie auf mitschwingende Saiten.
- Median über die letzten Messwerte gegen eine zappelnde Anzeige, dazu eine Lautstärkeschwelle für Stille.
- `AnalyserNode` liefert Welle (`getFloatTimeDomainData`) und Spektrum (`getByteFrequencyData`).
- Strobe: Phasenmessung in `js/strobe.js`. Das Signal kommt lückenlos aus einem `AudioWorklet` (`js/capture-worklet.js`), weil `AnalyserNode` keine genauen Zeitpunkte liefert.
- YIN liegt nur zum Vergleich in `tests/yin.js`. Es ist nicht besser als MPM, deshalb bleibt die App bei MPM.
- Tonerkennung in eine eigene Datei ohne DOM-Zugriff, damit sie testbar ist.
- Relative Pfade verwenden, da GitHub Pages die Seite in einem Unterordner ausliefert.
- Schriften mit ins Projekt legen, damit die App offline funktioniert. Service Worker und Web-App-Manifest für Offline-Betrieb und Startbildschirm.
- `prefers-reduced-motion` beachten.

## Prüfen

- `node --test` prüft Tonerkennung, Stimmungen, Beruhigung der Anzeige und Einstellungen.
- Neue Dateien der App auch in `FILES` in `sw.js` eintragen, sonst fehlen sie offline.
- Nach jeder Änderung an der App `VERSION` in `sw.js` anpassen, sonst kommt das Update nicht an. `node --test` meldet das und nennt den neuen Wert.
- Der Service Worker liefert immer eine ganze Version aus dem Cache. Eine neue übernimmt er erst, wenn sie vollständig geladen ist und der Startbildschirm zu sehen ist.
- Tonerkennung mit künstlich erzeugten Tönen testen: alle Saiten aller Stimmungen, auch mit Obertönen und leichtem Rauschen. Ziel: höchstens ±1 Cent Abweichung.
- Das Mikrofon geht nur über HTTPS oder `localhost`. Am PC lokal testen, auf dem Handy über die GitHub-Pages-Adresse.
