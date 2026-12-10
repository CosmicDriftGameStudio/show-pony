---
status: reference
verified: 2026-12-10
---

# Entscheidungen

Dauerhafte Design- und Produktentscheidungen von show-pony. Neue Entscheidungen werden unten angehängt, abgelöste bleiben stehen und werden mit "Abgelöst durch ..." markiert.

### 2026-12-10 Zusagen der Gäste werden 12 Monate nach dem Event vergessen

Name, Mail und Notiz einer Zusage gehören dem Gast. Der Aufbewahrungslauf des Frameworks vergisst die Zusage 12 Monate nach dem Startzeitpunkt des Events (`RSVP_RETENTION_AFTER_EVENT`): die Zeile verschwindet und der Schlüssel der Gastdaten wird gelöscht. Der Anker `eventStartsAt` ist eine Kopie des Startzeitpunkts in der Zusage, weil die Frist eine Spalte der eigenen Zeile braucht; sie wird beim Eintragen gesetzt und folgt einer späteren Terminänderung nicht. Altbestand bleibt, wie er ist (kein Anker, keine Frist), weil es in Prod keine echten Kunden gibt. Verworfen: nur ausblenden, weil der Schlüssel dann lebt.
