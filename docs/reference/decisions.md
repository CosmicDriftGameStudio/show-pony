---
status: reference
verified: 2026-12-18
---

# Entscheidungen

Dauerhafte Design- und Produktentscheidungen von show-pony. Neue Entscheidungen werden unten angehängt, abgelöste bleiben stehen und werden mit "Abgelöst durch ..." markiert.

### 2026-12-10 Zusagen der Gäste werden 12 Monate nach dem Event vergessen

Name, Mail und Notiz einer Zusage gehören dem Gast. Der Aufbewahrungslauf des Frameworks vergisst die Zusage 12 Monate nach dem Startzeitpunkt des Events (`RSVP_RETENTION_AFTER_EVENT`): die Zeile verschwindet und der Schlüssel der Gastdaten wird gelöscht. Der Anker `eventStartsAt` ist eine Kopie des Startzeitpunkts in der Zusage, weil die Frist eine Spalte der eigenen Zeile braucht; sie wird beim Eintragen gesetzt und folgt einer späteren Terminänderung nicht. Altbestand bleibt, wie er ist (kein Anker, keine Frist), weil es in Prod keine echten Kunden gibt. Verworfen: nur ausblenden, weil der Schlüssel dann lebt.

### 2026-12-12 Passkeys eingeschaltet

Die Anmeldeseite bietet den Passkey an, die Seite "Konto & Sicherheit" verwaltet ihn. Dafür mountet `composeAuthStack` die Passkey-Funktion zusammen mit dem optionalen zweiten Faktor (Authenticator-App, ohne Pflicht-Stufe), weil die Kontosicherheits-Seite nur mit dem zweiten Faktor existiert; der Eintrag steht im Event-Bereich der Navigation. Relying Party ist die Basis-Domain, Origin die Basis-URL der App. Der anfängliche Dev-Rückfall auf `localhost` als Relying Party ist abgelöst durch "2026-12-12 Passkeys auch unter *.localhost, kurzer Passkey-Hinweis". Warum: Marc will Passkeys in allen Apps. Ein Passkey verlangt Nutzerprüfung am Gerät und zählt deshalb als zwei Faktoren; er erfüllt damit eine bestehende Zwei-Faktor-Pflicht. Der Mail-Faktor bleibt aus: die Demo verschickt keine Mails an Konten (Transport im Speicher, keine Adressauflösung), der Code käme nie an. Native Apps deckt das Framework noch nicht ab. In der Live-Demo kann man sich mit einem Passkey anmelden, aber keinen anlegen, weil der Lesemodus alle Schreibwege sperrt; nur die beiden Anmelde-Routen sind freigegeben.

### 2026-12-12 Passkeys auch unter *.localhost, kurzer Passkey-Hinweis

Seit Framework 0.428 (next 7ee834c) lässt das Framework http für `localhost` und `*.localhost` zu. Der Rückfall in `passkeyRelyingParty` (Relying Party `localhost` im Dev-Lauf) ist deshalb entfernt; Relying Party bleibt auch lokal die Basis-Domain, Passkeys funktionieren unter `show-pony.localhost:4180`. Der Hinweis unter dem Passkey-Knopf (`auth.login.passkeyHint`) ist auf die Kurzform gekürzt, weil die Lese-Demo das Anlegen von Passkeys sperrt. `appShellClient` überschreibt diesen Framework-Text und steht deshalb in `src/client-admin.tsx` vorn in `clientFeatures`: der erste Bundle, der einen Schlüssel kennt, gewinnt.

### 2026-12-16 Native App als Teil des Beispiels

Die native App für iPhone und Android liegt in `apps/mobile` und gehört zum öffentlichen Beispiel, damit es vollständig ist. Sie ist kein Workspace-Mitglied, hat ein eigenes `bun.lock` und installiert die veröffentlichten Pakete in einer fest eingetragenen Version (kein `workspace:`, kein `file:`), die dem Server voraus sein darf, weil eine ausgelieferte App immer gegen andere Server-Stände läuft; auch eine auf npm veröffentlichte Vorabversion (`next`) ist erlaubt, wenn die App eine Korrektur daraus braucht; so zeigt sie, was ein Fremder nach dem Klonen bekommt. Es gibt keinen Store-Eintrag und keine Mitteilungen, weil beides eigene Apple- und Google-Schlüssel bräuchte, die nicht in ein öffentliches Repo gehören. Der Mail-Editor ist auf dem Handy nur eine Leseansicht (Betreff und Text der Vorlage plus ein Knopf, der den Editor im Web öffnet); das ist das eine Beispiel für eine eigene native Maske. Die Farben stehen einmal in `src/theme-colors.ts` und werden von Web-Theme und App gemeinsam gelesen, damit sie nicht auseinanderlaufen. Verworfen: die App im Framework-Repo lassen, weil dort Workspace-Links verdecken, ob die Vorlage außerhalb des Workspaces baut.

### 2026-12-18 Mitteilungen über den Nachrichten-Kern

Eine Gastantwort erzeugt eine Mitteilung an alle Admins des Mandanten (`guest-replied`, Rollen TenantAdmin und Admin) im Posteingang; die Mail daran ist standardmäßig aus und jede Person schaltet sie für sich ein (Seite "Mitteilungen", Team-Standard unter "Mitteilungen im Team"). Die Mitteilung nennt Event, Antwort und Zahl der Begleitungen, aber nie Name, Mail oder Notiz des Gasts: Kopien im Posteingang oder im Zustellprotokoll überlebten das Vergessen der Zusage und würden den Schlüsselentzug aushebeln. Die Bestätigung an den Gast (`rsvp-confirmation`) trägt einen Abbestellen-Link, sobald `KUMIKO_BLIND_INDEX_KEY` gesetzt ist, weil die Abmeldung einer Adresse ohne Konto nur als Prüfwert gespeichert wird; die Demo hat den Schlüssel nicht und verschickt auch nichts. Signiert werden alle Abbestellen-Links mit einem aus `JWT_SECRET` abgeleiteten Geheimnis, die Basisadresse ist die Basis-Domain. In der Demo bleibt der Transport im Speicher, es geht keine echte Mail hinaus; deshalb gibt es keine Rückmeldung eines Mailversenders (keine Sperrliste durch Bounces). In `bun dev` steht keine Basisadresse für die Links, dort fehlt der Link, die Route ist trotzdem gemountet. Verworfen: den Gastnamen in die Mitteilung aufnehmen, weil das Vergessen dann nicht mehr vollständig wäre.
