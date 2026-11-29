# Aufgaben für die zwei Tage

Du arbeitest zwei Tage an diesem Projekt, der Stellplatzverwaltung Mannheim. Die Anwendung läuft, und sie hat Fehler. Was sie können soll, steht im Konzept, das als Ticket in Jira liegt.

Wie du sie startest und dich anmeldest, steht in der [README](README.md).

## Übung 1: eine Anforderung schärfen (Tag 1, Vormittag)

In Jira ist dir ein Ticket mit einer neuen Anforderung zugewiesen. Sie ist so knapp geschrieben, wie Anforderungen oft ankommen.

1. Lass deinen Coding Agent das Ticket und das Konzept aus Jira lesen.
2. Lass dich befragen: eine Frage nach der anderen, jede mit einer Empfehlung. Du entscheidest vorläufig. Was die Fachseite bestätigen müsste, kommt unter „Offen“.
3. Lass Akzeptanzkriterien schreiben. Jedes nennt einen Fall und einen Gegenfall: was gilt, wenn die Bedingung nicht erfüllt ist.
4. Lies jedes Kriterium: Könnte eine Kollegin es an der laufenden Anwendung nachprüfen?
5. Lass die geschärfte Fassung im Ticket ablegen, unter dem ursprünglichen Text. Der bleibt stehen. Was du nicht entschieden hast, steht dort unter „Offen“.

In den letzten zehn Minuten: Tausch dein Ticket mit der Person neben dir. Lies ihres mit drei Fragen. Kann man jedes Kriterium an der laufenden Anwendung beobachten? Hat es einen Gegenfall? Was steht unter „Offen“?

**Ergebnis:** Deine Anforderung steht mit Akzeptanzkriterien im Ticket.

Wenn du früher fertig bist: Schärfe eine zweite Anforderung.

## Übung 2: Tests gegen die V1 (Tag 1, nach dem Mittag)

Das Konzept nennt Regeln, die die Anwendung einhalten soll. Vier davon prüfst du im Browser, mit Playwright. Im Ordner `e2e/` liegt ein erster Test als Muster.

| | Regel aus dem Konzept |
|---|---|
| A | Eine Reservierung lässt sich zurücknehmen, auch am selben Tag. Der Platz ist dann sofort wieder für alle frei. |
| B | Ein freier Platz lässt sich für einen Tag buchen. Danach ist er für alle sichtbar belegt. |
| C | Zwei Personen bekommen nie denselben Platz für denselben Tag. |
| D | Man erkennt, wer einen Platz belegt hat. |

Beginne mit Regel A. Die anderen nimmst du, so weit die Zeit reicht.

1. Lass zu einer Regel Testfälle ableiten: einen Fall und einen Gegenfall, je mit Schritten und dem, was man danach sieht. Der Gegenfall zeigt, was gilt, wenn die Bedingung nicht erfüllt ist.
2. Lass daraus Playwright-Tests schreiben, und lies sie: Prüfen sie, was die Regel sagt?
3. Lass die Tests laufen: `bun run e2e`.
4. Schlägt ein Test fehl, kläre: Liegt es an der Anwendung oder am Test? Ändere nie einen Test, nur damit er besteht. Ändern darfst du ihn, wenn er etwas anderes prüft, als die Regel sagt.

**Ergebnis:** laufende Tests gegen die V1, und mindestens ein Test, der einen Fehler der Anwendung zeigt.

Wenn du früher fertig bist: Nimm die nächste Regel.

## Geführte Praxis: einen Fehler beheben (Tag 1, Nachmittag)

Einen Fehler, den dein Test aus Übung 2 zeigt, behebst du mit Spec-Driven Development. Alle gehen die Schritte gemeinsam. Den Skill dafür bekommst du im Workshop.

Die Korrektur mag klein ausfallen. Du gehst trotzdem den ganzen Ablauf mit Spec und Plan, um ihn einmal an einem überschaubaren Fall zu üben. Sag das auch deinem Agenten, wenn er die Spec überspringen will.

Damit die laufende Anwendung die Änderung zeigt: nach einer Änderung am Backend neu starten, nach einer Änderung an der Oberfläche neu bauen mit `bun run ui:build`. Beides steht in der [README](README.md).

**Ergebnis:** Der Fehler ist behoben, dein Test besteht, und Spec und Plan liegen im Repository.

## Übung 3: deine Anforderung umsetzen (Tag 2, Vormittag)

Du führst die Anforderung aus Übung 1 durch den ganzen Ablauf.

1. Lass deine Anforderung aus Jira holen und starte den Ablauf. Der Agent liest, fragt und schreibt die `spec.md`.
2. Lies die Spec: Hat jedes Kriterium einen Fall und einen Gegenfall? Was ist offen? Streiche, schärfe, entscheide. Dann gib sie frei.
3. Lass den Plan schreiben. Lies ihn mit einer Frage: Hat jedes Kriterium mindestens einen Schritt? Hängt ein Kriterium an einem Fehler, der in Jira gemeldet ist, gehört dessen Behebung als erster Schritt in den Plan. Dann gib ihn frei.
4. Lass Schritt für Schritt umsetzen. Sieh dir nach jedem Schritt den Beleg an, und probiere Fall und Gegenfall in der Anwendung aus. Damit die laufende Anwendung die Änderung zeigt: nach einer Änderung am Backend neu starten, nach einer Änderung an der Oberfläche neu bauen mit `bun run ui:build`. Beides steht in der [README](README.md).
5. Lass am Ende gegen die Spec prüfen: von einem zweiten Agenten oder in einer neuen Session. Was die Prüfung findet, wird ein neuer Schritt im Plan.
6. Lass das Ergebnis im Ticket vermerken.

Ändert deine Anforderung ein Verhalten, das ein Test von gestern festhält, ändert sich dieser Test mit: als eigener Schritt im Plan, mit dem Grund im Test.

**Ergebnis:** Die Anforderung ist umgesetzt, und zu jedem Akzeptanzkriterium gibt es einen Beleg.

Wenn du früher fertig bist: Behebe einen weiteren Fehler der V1, oder führe eine zweite Anforderung durch den Ablauf.

## Übung 4: deine Umsetzung unabhängig prüfen (Tag 2, nach dem Mittag)

Die Tests vom Vormittag hat derselbe Agent geschrieben wie den Code. Jetzt prüft eine Session, die nur die Spec kennt.

1. Beginne eine neue Session und gib ihr nur die `spec.md` zu lesen. Für die Technik darf sie die README und den Muster-Test `e2e/anmelden.spec.ts` lesen. Den Code, den Plan und die anderen Tests liest sie nicht.
2. Lass je Kriterium Playwright-Tests schreiben: Fall und Gegenfall. Was ihr dafür in der Spec fehlt, soll sie fragen und nicht raten. Lies ihre Fragen, bevor die Tests laufen: Welche Antwort gehört in die Spec?
3. Lass die Tests gegen deine Umsetzung laufen: erst die neue Datei allein, dann alle. Ein Test, der sofort besteht, hat noch nichts gezeigt. Lass die Umsetzung für einen Lauf verstellen und sieh nach, ob er fehlschlägt. Danach stellst du sie zurück.
4. Schlägt ein Test fehl, kläre: Liegt es an der Umsetzung, am Test oder an der Spec? Besteht ein Test allein und im ganzen Lauf nicht, teilt er sich einen Platz und einen Tag mit einem anderen Test.
5. Lass die Testfälle bei der Anforderung ablegen.

**Ergebnis:** laufende Tests aus der Spec und abgelegte Testfälle.

## Übung 5: ein Use Case für dein eigenes Projekt (Tag 2, Nachmittag)

In einer Kleingruppe, drei bis vier Personen.

1. An welcher Stelle deines Projekts willst du so arbeiten?
2. Hast du dort den Code? Wenn nicht: Welche Stationen gehen trotzdem?
3. Was wäre dort Anforderung, Akzeptanzkriterium und Test?
4. Was brauchst du dafür: Zugänge, Daten, eine Freigabe des Kunden?
5. Was ist der erste Schritt, und wann gehst du ihn?

**Ergebnis:** dein Use Case in drei Sätzen.
