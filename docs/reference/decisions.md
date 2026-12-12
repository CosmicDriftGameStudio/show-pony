---
status: reference
verified: 2026-12-12
---

# Entscheidungen

Dauerhafte Design- und Produktentscheidungen von show-pony. Neue Entscheidungen werden unten angehängt, abgelöste bleiben stehen und werden mit "Abgelöst durch ..." markiert.

### 2026-12-10 Zusagen der Gäste werden 12 Monate nach dem Event vergessen

Name, Mail und Notiz einer Zusage gehören dem Gast. Der Aufbewahrungslauf des Frameworks vergisst die Zusage 12 Monate nach dem Startzeitpunkt des Events (`RSVP_RETENTION_AFTER_EVENT`): die Zeile verschwindet und der Schlüssel der Gastdaten wird gelöscht. Der Anker `eventStartsAt` ist eine Kopie des Startzeitpunkts in der Zusage, weil die Frist eine Spalte der eigenen Zeile braucht; sie wird beim Eintragen gesetzt und folgt einer späteren Terminänderung nicht. Altbestand bleibt, wie er ist (kein Anker, keine Frist), weil es in Prod keine echten Kunden gibt. Verworfen: nur ausblenden, weil der Schlüssel dann lebt.

### 2026-12-12 Passkeys eingeschaltet

Die Anmeldeseite bietet den Passkey an, die Seite "Konto & Sicherheit" verwaltet ihn. Dafür mountet `composeAuthStack` die Passkey-Funktion zusammen mit dem optionalen zweiten Faktor (Authenticator-App, ohne Pflicht-Stufe), weil die Kontosicherheits-Seite nur mit dem zweiten Faktor existiert; der Eintrag steht im Event-Bereich der Navigation. Relying Party ist die Basis-Domain, Origin die Basis-URL der App; im Dev-Lauf über `*.localhost` bootet die App mit `localhost` und demselben Port als Relying Party, weil das Framework Klartext-http nur für den Host `localhost` zulässt; die Passkey-Zeremonien schlagen dort im Browser fehl, weil die Seite unter `show-pony.localhost` läuft. Zum lokalen Ausprobieren legt `BASE_DOMAIN=localhost bun dev` den Apex auf `localhost`, dann stimmen Seiten-Origin, `rpId` und erlaubter Origin überein. Der Rückfall entfällt, sobald das Framework http für `*.localhost` zulässt. Warum: Marc will Passkeys in allen Apps. Ein Passkey verlangt Nutzerprüfung am Gerät und zählt deshalb als zwei Faktoren; er erfüllt damit eine bestehende Zwei-Faktor-Pflicht. Der Mail-Faktor bleibt aus: die Demo verschickt keine Mails an Konten (Transport im Speicher, keine Adressauflösung), der Code käme nie an. Native Apps deckt das Framework noch nicht ab. In der Live-Demo kann man sich mit einem Passkey anmelden, aber keinen anlegen, weil der Lesemodus alle Schreibwege sperrt; nur die beiden Anmelde-Routen sind freigegeben.
