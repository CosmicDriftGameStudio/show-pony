---
status: reference
verified: 2026-12-12
---

# Entscheidungen

Dauerhafte Design- und Produktentscheidungen von show-pony. Neue Entscheidungen werden unten angehängt, abgelöste bleiben stehen und werden mit "Abgelöst durch ..." markiert.

### 2026-12-10 Zusagen der Gäste werden 12 Monate nach dem Event vergessen

Name, Mail und Notiz einer Zusage gehören dem Gast. Der Aufbewahrungslauf des Frameworks vergisst die Zusage 12 Monate nach dem Startzeitpunkt des Events (`RSVP_RETENTION_AFTER_EVENT`): die Zeile verschwindet und der Schlüssel der Gastdaten wird gelöscht. Der Anker `eventStartsAt` ist eine Kopie des Startzeitpunkts in der Zusage, weil die Frist eine Spalte der eigenen Zeile braucht; sie wird beim Eintragen gesetzt und folgt einer späteren Terminänderung nicht. Altbestand bleibt, wie er ist (kein Anker, keine Frist), weil es in Prod keine echten Kunden gibt. Verworfen: nur ausblenden, weil der Schlüssel dann lebt.

### 2026-12-12 Passkeys eingeschaltet

Die Anmeldeseite bietet den Passkey an, die Seite "Konto & Sicherheit" verwaltet ihn. Dafür mountet `composeAuthStack` die Passkey-Funktion zusammen mit dem optionalen zweiten Faktor (Authenticator-App, ohne Pflicht-Stufe), weil die Kontosicherheits-Seite nur mit dem zweiten Faktor existiert; der Eintrag steht im Event-Bereich der Navigation. Relying Party ist die Basis-Domain, Origin die Basis-URL der App. Seit Framework 0.428 (next 7ee834c) lässt das Framework http für `localhost` und `*.localhost` zu; der frühere Rückfall auf `localhost` als Relying Party im Dev-Lauf ist deshalb entfernt, Passkeys funktionieren auch unter `show-pony.localhost:4180`. Der Hinweis unter dem Passkey-Knopf ist in der App auf die Kurzform gekürzt, weil die Lese-Demo das Anlegen von Passkeys sperrt.
