---
title: Sicherheit
description: Wie du ein Sicherheitsproblem in loopy privat meldest, und was loopy für die Sicherheit tut.
sidebar:
  order: 3
---
Etwas ist nicht sicher? Sag es einem Erwachsenen. Behalte es erst mal für dich.

Wenn du ein Sicherheitsproblem in loopy findest, melde es bitte privat. **Poste es nicht in einem öffentlichen Issue oder einer Diskussion.**

## Privat melden

1. Öffne [die Sicherheitsseite von loopy auf GitHub](https://github.com/amalrajvinoth/loopy/security/advisories/new). Du brauchst ein GitHub-Konto.
2. Schreib, was das Problem ist.
3. Schreib, wo es ist: welche Seite oder Datei.
4. Schreib Schritt für Schritt, wie man es sieht.
5. Schick es ab.

Nur der Besitzer kann deine Meldung sehen. Eine Antwort soll innerhalb von 7 Tagen kommen. Du erfährst, wenn es behoben ist, und wirst mit Namen bedankt, wenn du willst.

Den gleichen Link gibt es auf der Hilfe-Seite von loopy, unter **Sicherheitsproblem melden**.

## Was loopy für die Sicherheit tut

- **Keine persönlichen Daten.** Kinder brauchen nie ein Konto. Keine Werbung, kein Tracking, keine Analyse. Sterne und Einstellungen bleiben auf deinem Gerät. Das Einzige, was ein Erwachsener geben kann, ist die eigene E-Mail, unter **Für Erwachsene** in den Einstellungen: getippt und gespeichert, oder durch die Anmeldung mit Google geprüft (dann speichert loopy auch Googles Nummer für dich und wann du dich angemeldet hast). Nur mit einem Tipp. Eine getippte E-Mail geht mit **Löschen**, ein Google-Konto mit **Mein Konto löschen** (das entfernt auch die getippte E-Mail mit derselben Adresse). Wenn loopy Neuigkeiten hat, gehen sie nur bei einem neuen Spiel an die Liste. Ein Mail-Dienst (Resend) stellt sie zu und bekommt die E-Mail für nichts anderes. Jede Nachricht hat einen Abmelde-Link. Googles Anmeldeseite ist die einzige Stelle, an der Google dich sieht; die Seiten von loopy laden nichts von Google. Siehe die [Datenschutzerklärung](/loopy/privacy/).
- **Nichts von anderen Seiten.** Schriften und alle Dateien kommen von der loopy-Seite selbst. Beim Spielen sendet die Seite keine Daten. Ausnahmen sind der Familien-Sync, wenn ein Erwachsener ihn einschaltet (seine Kopie wird vorher auf dem Gerät verschlossen, sodass der Server sie nicht lesen kann, außer ein angemeldeter Erwachsener speichert den Familien-Code bei seinem Konto: ein freiwilliges Häkchen, aus, bis man es setzt; dann hält der Server eine verschlossene Kopie des Codes und kann die Familien-Kopie öffnen; Häkchen wegnehmen oder **Mein Konto löschen** entfernt ihn), die eigene getippte E-Mail eines Erwachsenen und die freiwillige Anmeldung für Erwachsene, die den Browser zu Googles eigener Seite schickt (die Seiten von loopy laden trotzdem nichts von Google).
- **Eine strenge Sicherheitsregel.** Jede Seite sagt dem Browser, nur Dateien von loopy zu laden und nur ihren eigenen Code auszuführen.
- **Kein fremder Code.** loopy nutzt keine Bibliotheken oder Pakete.
- **Geprüfte Daten.** Gespeicherte Einstellungen und Sterne-Codes werden vor der Nutzung geprüft. Nichts in einem Code wird je ausgeführt. Namen von Kindern sind reiner Text, höchstens 12 Buchstaben.
- **Nur HTTPS.** Die Seite kommt immer über eine sichere Verbindung.
- **Geprüfte Änderungen.** Der Besitzer prüft jede Änderung, bevor sie live geht.

Unterstützt wird nur die Live-Seite. Mehr steht in [SECURITY.md](https://github.com/amalrajvinoth/loopy/blob/main/SECURITY.md) (auf Englisch).
