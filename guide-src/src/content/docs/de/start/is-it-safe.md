---
title: Ist es sicher?
description: Was loopy speichert, was es nie sendet und was die Flagge Problem melden macht.
sidebar:
  order: 3
---
loopy speichert deine Sterne auf deinem Gerät. Niemand sonst kann sie sehen.

Diese Seite ist für Erwachsene. Sie sagt in einfachen Worten, was loopy speichert und wo.

## Nichts wird gesendet

- Kinder brauchen nie ein Konto. Zum Spielen muss sich niemand anmelden. Ein Erwachsener kann sich mit Google anmelden, wenn er möchte, und nur dann. Auf loopykids.de kann nach ungefähr 5 Fragen eine Karte einen Erwachsenen bitten, sich anzumelden. **Jetzt nicht, weiterspielen** schließt sie. loopy speichert eine Zahl auf dem Gerät, um zu wissen, wann es wieder fragt. Sie wird nirgends hin gesendet.
- Es gibt keine Werbung, kein Tracking und keine Analyse.
- Die Seiten von loopy laden keinen fremden Code, und sogar die Schriften liegen auf der loopy-Seite. Beim Spielen spricht der Browser nur mit loopy. Die Anmeldung mit Google ist die einzige Stelle, an der der Browser eines Erwachsenen zu Googles eigener Seite geht; die Seiten von loopy laden trotzdem nichts von Google.
- Die Ausnahmen sind der [Familien-Sync](/loopy/guide/de/stars/family-sync/), die eigene E-Mail eines Erwachsenen und eine Meldung, die ein Erwachsener sendet (unten). Der Familien-Sync ist nur an, wenn ein Erwachsener ihn einschaltet. Er sendet eine Kopie der Sterne, vorher auf deinem Gerät verschlossen, sodass der Server sie nicht lesen kann, außer ein angemeldeter Erwachsener entscheidet, den Familien-Code bei seinem Konto zu speichern (aus, bis man es ankreuzt; erst dann kann der Server die Familien-Kopie öffnen).
- Ein Erwachsener kann unter **Für Erwachsene** in ⚙ Einstellungen die eigene E-Mail hinterlassen, um von neuen Spielen zu hören, oder sich mit Google anmelden, damit die E-Mail geprüft ist. Nur, wenn er auf **Speichern** oder **Mit Google anmelden** tippt. Google sieht nur seine eigene Anmeldeseite; die Seiten von loopy laden nie etwas von Google, loopy speichert deine E-Mail, deine Sprache, wann du dich zum ersten Mal und zuletzt angemeldet hast und Googles Nummer für dich (und die Familien-Verknüpfung und der verschlossene Familien-Code, nur wenn du sie ankreuzt). Sie enthält nichts über das Kind. Bei der Anmeldung mit Google entfernt **Mein Konto löschen** sie sofort, bei einer getippten E-Mail **Löschen**. Ist der Familien-Sync an, kann ein zweites Kästchen die E-Mail mit der Familien-Nummer verknüpfen. Dann sieht der Macher von loopy, welche verschlossene Kopie zu welcher E-Mail gehört. Nur, wenn du es ankreuzt. Die [Datenschutzerklärung](/loopy/privacy/) sagt, was gespeichert wird, wo und wie lange.
- Einmal pro Nacht zählt der Sync-Server, wie viele Familien den Familien-Sync an haben. Nur Zahlen, keine Namen, keine Nummern. Jeden Montag werden diese Zahlen in ein [Issue auf GitHub](https://github.com/amalrajvinoth/loopy/issues?q=is%3Aissue+label%3Ausage) geschrieben, wo jeder sie sehen kann. Immer noch nur Zahlen: wie viele Familien, wie viele diese Woche gespeichert haben, und wie viele Erwachsene eine E-Mail hinterlassen haben. Nie wer.

## Wo die Daten liegen

Sterne, Abzeichen, Einstellungen, die Namen der Kinder und die Antworten auf der Seite für Eltern werden in diesem Browser auf diesem Gerät gespeichert. Sie liegen doppelt da, in zwei Speichern im Browser. Wird einer gelöscht, holt loopy sie aus dem anderen zurück. Siehe [Wo die Sterne liegen](/loopy/guide/de/stars/where-stars-live/).

Der Name eines Kindes ist reiner Text, höchstens 12 Zeichen. Ein Spitzname reicht. Die Bilder kommen aus einer festen Liste mit Tieren.

Um Sterne auf ein anderes Gerät zu bringen, macht loopy auf deinem Gerät einen Code, einen Link oder einen QR-Code. Die Sterne stehen im Link selbst, nach dem `#`. Dieser Teil eines Links kommt nie bei der Website an. Siehe [Sterne umziehen](/loopy/guide/de/stars/move-stars/).

## Strenge Sicherheitsregeln

Jede Seite sagt dem Browser drei Dinge:

1. Lade nur Dateien von loopy selbst.
2. Sende nie Daten an andere Websites.
3. Führe nur den eigenen Code von loopy aus. Alles, was von außen dazukommt, wird blockiert.

Die Spiele nutzen keinen fremden Code. Diese Anleitung ist mit freien Werkzeugen gemacht (Astro und Starlight), und jede Datei, die sie braucht, liegt auch auf der loopy-Seite. Siehe [Sicherheit](/loopy/guide/de/help/security/).

## Die Flagge 🚩 Problem melden

Die kleine Flagge oben im Spiel ist für eine falsche Aufgabe oder Lösung, wenn etwas falsch aussieht, oder für eine Idee. Von selbst wird nichts gesendet.

1. Tippe auf die Flagge, wähle, was falsch ist, und schreib eine Notiz. loopy macht auf deinem Gerät ein Bild vom Bildschirm. Du kannst es weglassen.
2. Ein Erwachsener kreuzt das Kästchen für die Datenschutzerklärung an. Dann meldet er sich mit Google an oder tippt eine E-Mail, damit der Besitzer von loopy antworten kann.
3. Tippe auf **Senden**. Die Meldung geht über loopys eigenen Server per E-Mail an `info@loopykids.de`. Ein Mail-Dienst namens Resend stellt sie zu.
4. Nichts geht irgendwohin, bis ein Erwachsener auf **Senden** tippt.

Der Name des Kindes steht nie darin: loopy entfernt ihn auf deinem Gerät aus dem Text und aus dem Bild. loopys Server behält nur Zahlen, einen Tag lang, damit es nicht zu viele Meldungen gibt. Er behält keine Kopie der Notiz oder des Bildes. Die E-Mail bleibt im Postfach des Besitzers, bis sie beantwortet ist, höchstens 12 Monate. Siehe [Problem melden](/loopy/guide/de/help/report-a-problem/) und die [Datenschutzerklärung](/loopy/privacy/).
