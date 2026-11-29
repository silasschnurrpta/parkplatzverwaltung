# Stellplatzverwaltung Mannheim

Die V1 für den Workshop: eine kleine Anwendung, in der man Stellplätze tageweise bucht und wieder freigibt. Sie läuft, und sie hat Fehler. Beides ist Absicht.

Was du in den zwei Tagen damit tust, steht in [AUFGABEN.md](AUFGABEN.md).

## Was du brauchst

- [Bun](https://bun.sh) für das Backend und seine Tests
- [Node.js](https://nodejs.org) 24, mindestens 24.15, für die Tests im Browser und für die Oberfläche. Mit Node 22 geht es ab 22.22.3
- Git, VS Code und deinen Coding Agent

Alle Befehle unten beginnen mit `bun`. So laufen sie in jeder Shell gleich, auch in einer PowerShell, die die Skripte von `npm` sperrt.

## Starten

```text
bun run start
```

Dann im Browser `http://localhost:3000` öffnen. Beim ersten Start legt die Anwendung die Stellplätze und vier Demo-Konten an.

| Konto | E-Mail | Passwort |
|---|---|---|
| Anna Fischer | `mitarbeiter@example.org` | `test1234` |
| Tom Weber | `mitarbeiter2@example.org` | `test1234` |
| Julia Becker | `mitarbeiter3@example.org` | `test1234` |
| Admin | `admin@example.org` | `admin123` |

Die Adressen sind erfunden. Die Anwendung verschickt keine Mails, solange kein Schlüssel für den Maildienst gesetzt ist.

## Tests

Die Tests des Backends laufen gegen eine eigene Datenbank:

```text
bun run test
```

`bun test` im Hauptordner tut dasselbe.

Die Tests im Browser liegen im Ordner `e2e/`. Dort steht ein erster Test als Muster; die weiteren entstehen im Workshop. Einmalig einrichten, das lädt Playwright und seinen Browser:

```text
bun run e2e:install
```

Danach:

```text
bun run e2e
```

Playwright startet die Anwendung dafür selbst, auf Port 3100 und mit einer leeren Datenbank. Deine Daten unter Port 3000 bleiben unberührt.

Alle Tests eines Laufs teilen sich diese Datenbank: Was ein Test bucht, findet der nächste vor. Gib deshalb jedem Test einen eigenen Tag oder einen eigenen Platz.

## Das Backend ändern

Die Anwendung liest den Code unter `backend/` nur beim Start. Nach einer Änderung dort beendest du sie und startest sie neu: `bun run start`. Die Tests brauchen das nicht, sie starten die Anwendung jedes Mal selbst.

## Die Oberfläche ändern

Die gebaute Oberfläche liegt in `frontend/dist`, das Backend liefert sie aus. Nach einer Änderung unter `frontend/src` baust du sie neu. Einmalig einrichten, das lädt rund 300 Pakete:

```text
bun run ui:install
```

Danach, nach jeder Änderung:

```text
bun run ui:build
```

Die Anwendung liefert die neue Fassung beim nächsten Laden der Seite aus. Auch die Tests im Browser laufen gegen die gebaute Fassung: Ohne `bun run ui:build` prüfen sie die alte Oberfläche.

## Daten zurücksetzen

Die Anwendung beenden, die Datei `backend/data.sqlite` löschen und neu starten.

Das brauchst du auch, wenn eine Änderung die Tabellen der Datenbank ändert. Die Tests laufen mit einer frischen Datenbank und bestehen. Die laufende Anwendung arbeitet noch mit der alten Datei und meldet einen Fehler.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `backend/` | Server und Regeln, mit Bun und SQLite. Tests unter `backend/tests/` |
| `frontend/` | Oberfläche mit Angular. Die gebaute Fassung liegt in `frontend/dist/` |
| `e2e/` | Tests im Browser mit Playwright |
