# Gitarre stimmen

Ein Stimmgerät für die Gitarre, das direkt im Browser läuft. Kein App-Store, kein Konto, keine Werbung. Nach dem ersten Öffnen funktioniert es auch ohne Internet.

### [Stimmgerät öffnen](https://doegstra.github.io/gitarren-tuner/)

<p align="center">
  <img src="docs/screenshots/anderer-ton.png" width="250" alt="Violette Sonne: Gespielt wird Cis3, gesucht ist D3">
  <img src="docs/screenshots/verstimmt.png" width="250" alt="Orange Sonne: D3 ist 17 Cent zu tief">
  <img src="docs/screenshots/stimmt.png" width="250" alt="Cyanfarbene Sonne mit Ring: D3 stimmt">
</p>

## So funktioniert's

1. Seite öffnen, auf **Mikrofon freigeben** tippen und den Zugriff erlauben.
2. Das Handy in die Nähe der Gitarre legen und eine Saite einzeln anspielen.
3. Drehen, bis **Stimmt** erscheint.

Welche Saite du spielst, erkennt das Stimmgerät selbst. In der Mitte steht der Ton, der gerade wirklich klingt, außerdem siehst du das Ziel. Die Farbe zeigt, wie nah du dran bist:

| Sonne | Bedeutung |
| --- | --- |
| Violett, tief am Horizont | Ein anderer Ton, zum Beispiel Cis3 statt D3 |
| Orange, steigt höher | Richtiger Ton, aber noch verstimmt |
| Cyan, mit leuchtenden Ringen | Getroffen |

Die Skala zeigt die Abweichung in Cent. 100 Cent sind ein Halbton, bis etwa ±3 Cent gilt die Saite als gestimmt.

> [!TIP]
> Springt die Erkennung auf eine falsche Saite, tippe unten die gewünschte an. Sie bleibt dann fest gewählt, bis du die Automatik wieder einschaltest.

### Was sich einstellen lässt

<img src="docs/screenshots/auswahl.png" width="250" align="right" alt="Auswahl von Stimmung, Kammerton und Design">

Ein Tipp auf den Namen der Stimmung oben links öffnet die Auswahl:

- **Stimmung:** Standard, Drop D, Halbton tiefer, DADGAD und Open G
- **Kammerton:** 430 bis 450 Hz, üblich sind 440 Hz
- **Design:** Synthwave oder Klassisch

In der Anzeige oben kannst du zwischen **Welle**, **Spektrum** und **Strobe** wechseln. Alle diese Einstellungen merkt sich das Handy.

**Zu den Tonnamen:** Sie sind deutsch, also H statt B und B statt B♭. Die Zahl ist die Oktave. Die tiefe E-Saite ist E2, die hohe E4.

<br clear="both">

### Feinstimmen mit dem Strobe

<img src="docs/screenshots/strobe.png" width="250" align="right" alt="Strobe-Modus: drei Reihen laufender Streifen">

Im Modus **Strobe** laufen Streifen durch die Anzeige:

- **Nach links:** Die Saite ist zu tief.
- **Nach rechts:** Die Saite ist zu hoch.
- **Stillstand:** Der Ton sitzt genau.

Je langsamer die Streifen laufen, desto näher bist du dran. Links daneben steht die Abweichung mit einer Nachkommastelle. Die drei Reihen zeigen den Grundton, die Oktave und die Doppeloktave. Blasse Reihen sind im Klang gerade nur schwach enthalten.

Direkt nach dem Anschlag klingt eine Saite kurz etwas höher. Warte einen Moment, bis sich die Streifen beruhigt haben.

<br clear="both">

### Das klassische Design

Wer es ruhiger mag, nimmt das grüne Design. Sitzt der Ton, wird der ganze Bildschirm dunkelgrün. Ein falscher Ton erscheint nur als Umriss.

<p align="center">
  <img src="docs/screenshots/klassisch-verstimmt.png" width="250" alt="Klassisches Design: D3 ist zu tief">
  <img src="docs/screenshots/klassisch-stimmt.png" width="250" alt="Klassisches Design: D3 stimmt">
</p>

## Als App auf dem Handy speichern

Danach startet das Stimmgerät über ein eigenes Symbol und ohne Adressleiste.

### Android (Chrome)

1. Das [Stimmgerät](https://doegstra.github.io/gitarren-tuner/) in Chrome öffnen.
2. Oben rechts auf das Menü **⋮** tippen.
3. **Zum Startbildschirm hinzufügen** wählen. Je nach Version heißt der Punkt auch **App installieren**.
4. Mit **Installieren** bestätigen.

### iPhone (Safari)

1. Das [Stimmgerät](https://doegstra.github.io/gitarren-tuner/) in Safari öffnen.
2. Auf das **Teilen**-Symbol tippen, das Quadrat mit dem Pfeil nach oben.
3. **Zum Home-Bildschirm** wählen.
4. Ab iOS 26 gibt es dort einen Schalter, mit dem die Seite als Web-App öffnet. Er sollte eingeschaltet sein.
5. Mit **Hinzufügen** bestätigen.

Die App fragt beim ersten Start eventuell noch einmal nach dem Mikrofon.

> [!NOTE]
> Entwickelt ist das Stimmgerät für Chrome auf Android. Auf dem iPhone ist es noch nicht getestet, nötig ist mindestens iOS 16.

## Wenn etwas nicht klappt

- **Mikrofon abgelehnt:** Tippe in Chrome auf das Symbol neben der Adresse, erlaube unter „Berechtigungen“ das Mikrofon und tippe auf **Erneut versuchen**.
- **Ton wird nicht erkannt:** Geh näher an die Gitarre, spiel nur eine Saite und dämpfe die anderen.
- **Anzeige verschwindet:** Der letzte Wert bleibt nach dem Ausklingen etwa 3 Sekunden stehen. Spiel die Saite einfach noch einmal an.

## Datenschutz

Der Ton wird nur auf deinem Handy ausgewertet. Er wird weder aufgezeichnet noch verschickt.

<img src="docs/screenshots/start.png" width="250" alt="Startbildschirm mit Erklärung zum Mikrofon">

## Für Neugierige

Reines HTML, CSS und JavaScript, ohne Framework und ohne Build-Schritt. Die Tonhöhe bestimmt die McLeod Pitch Method, ein Verfahren, das nach der sich wiederholenden Form der Schwingung sucht. So verwechselt es auch bei tiefen Saiten mit kräftigen Obertönen nur selten die Oktave. Mit künstlich erzeugten, sauberen Tönen liegt die Abweichung in den Tests unter 0,3 Cent.

Echte Saiten sind steif, ihre Obertöne liegen deshalb etwas zu hoch. Das würde den Messwert vor allem bei tiefen Saiten nach oben ziehen. Für den genauen Wert zählen darum hauptsächlich der Grundton und die ersten Obertöne. In Simulationen bleibt so bei tiefen Saiten meist etwa 1 Cent Abweichung.

Der Strobe misst zusätzlich, wie sich die Phase des Tons gegenüber der Zielfrequenz dreht. Das ist das Prinzip mechanischer Strobe-Stimmgeräte und löst noch einmal deutlich feiner auf.

In den Tests tritt die McLeod Pitch Method außerdem gegen YIN an, ein verwandtes Verfahren. Bei sauberen Tönen liegen beide gleichauf. Bei Rauschen ist unsere Variante genauer, weil sie über mehrere Schwingungen nachmisst. Das einfache YIN aus den Tests tut das nicht.

Lokal starten und dann http://localhost:8000 öffnen:

```bash
python3 -m http.server
```

Tests ausführen, dafür wird Node.js gebraucht:

```bash
node --test
```

Die Schriften Orbitron, Chakra Petch und Archivo stehen unter der SIL Open Font License. Die Lizenztexte liegen in [`fonts/`](fonts/).
