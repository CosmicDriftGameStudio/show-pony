// show-pony i18n keys. Convention: feature prefix `showpony:`
// + `entity:<e>:field:<name>` for field labels (columns + form),
// `screen:<id>.title` for page titles, `showpony:nav.<id>` for
// sidebar labels, `:option:<value>` for select values.

type LocaleEntry = { de: string; en: string };

export const showPonyTranslations = {
  "showpony:nav.events": { de: "Events", en: "Events" },
  "showpony:nav.event-new": { de: "Neues Event", en: "New event" },
  "showpony:nav.guests": { de: "Gästeliste", en: "Guest list" },
  "showpony:nav.appearance": { de: "Erscheinungsbild", en: "Appearance" },
  "showpony:nav.invite-branding": { de: "Invite-Branding", en: "Invite branding" },
  "showpony:nav.account": { de: "Konto", en: "Account" },
  "showpony:nav.notifications": { de: "Mitteilungen", en: "Notifications" },
  "showpony:nav.team-notifications": {
    de: "Mitteilungen im Team",
    en: "Notifications for the team",
  },
  "showpony:nav.mail-sender": { de: "E-Mail-Absender", en: "Email sender" },
  "showpony:nav.billing": { de: "Tarif & Abrechnung", en: "Plan & billing" },

  "screen:event-list.title": { de: "Events", en: "Events" },
  "screen:event-edit.title": { de: "Event bearbeiten", en: "Edit event" },
  "screen:event-edit.create.title": { de: "Neues Event", en: "New event" },
  "screen:rsvp-list.title": { de: "Gästeliste", en: "Guest list" },
  "screen:invite-branding-settings.title": {
    de: "Invite-Branding",
    en: "Invite branding",
  },
  "screen:invite-link.title": { de: "Einladung teilen", en: "Share invitation" },
  "screen:billing.title": { de: "Tarif & Abrechnung", en: "Plan & billing" },

  "showpony:branding.section.identity": { de: "Marke", en: "Brand" },
  "showpony:branding.section.hero": { de: "Hero-Bild", en: "Hero image" },

  "showpony:entity:__config-edit__:field:title": { de: "Markenname", en: "Brand name" },
  "showpony:entity:__config-edit__:field:description": {
    de: "Tagline / Beschreibung",
    en: "Tagline / description",
  },
  "showpony:entity:__config-edit__:field:accentColor": {
    de: "Akzentfarbe",
    en: "Accent color",
  },
  "showpony:entity:__config-edit__:field:logoUrl": { de: "Logo-URL", en: "Logo URL" },
  "showpony:entity:__config-edit__:field:heroImageUrl": {
    de: "Hero-Bild-URL",
    en: "Hero image URL",
  },
  "showpony:entity:__config-edit__:field:heroStyle": { de: "Hero-Layout", en: "Hero layout" },
  "showpony:entity:__config-edit__:field:heroStyle:option:immersive": {
    de: "Immersiv (Vollbild)",
    en: "Immersive (full bleed)",
  },
  "showpony:entity:__config-edit__:field:heroStyle:option:split": {
    de: "Geteilt (Text + Bild)",
    en: "Split (text + image)",
  },

  "showpony:section.event-basics": { de: "Eckdaten", en: "Basics" },
  "showpony:section.event-details": { de: "Beschreibung", en: "Description" },

  "showpony:entity:event:field:title": { de: "Titel", en: "Title" },
  "showpony:entity:event:field:slug": { de: "Link-Kürzel", en: "Link slug" },
  "showpony:entity:event:field:startsAt": { de: "Beginn", en: "Starts at" },
  "showpony:entity:event:field:location": { de: "Ort", en: "Location" },
  "showpony:entity:event:field:description": { de: "Beschreibung", en: "Description" },
  "showpony:entity:event:field:guestLimit": { de: "Gäste-Limit", en: "Guest limit" },

  "showpony:entity:rsvp:field:name": { de: "Name", en: "Name" },
  "showpony:entity:rsvp:field:email": { de: "E-Mail", en: "Email" },
  "showpony:entity:rsvp:field:status": { de: "Status", en: "Status" },
  "showpony:entity:rsvp:field:plusN": { de: "Begleitung", en: "Plus guests" },
  "showpony:entity:rsvp:field:eventId": { de: "Event", en: "Event" },
  "showpony:entity:rsvp:field:note": { de: "Notiz", en: "Note" },
  "showpony:entity:rsvp:field:arrivedAt": { de: "Da seit", en: "Arrived" },

  "showpony:action.check-in": { de: "Ist da", en: "Check in" },
  "showpony:action.undo-check-in": { de: "Rückgängig", en: "Undo" },
  "showpony:action.undo-check-in.confirm-title": {
    de: "{name} ist doch nicht da?",
    en: "{name} is not here after all?",
  },
  "showpony:action.undo-check-in.confirm-label": { de: "Zurücknehmen", en: "Take back" },
  "showpony:action.undo-check-in.confirm": {
    de: "Die Ankunftszeit dieses Gastes wird gelöscht.",
    en: "This removes the guest's arrival time.",
  },
  "showpony:action.guests": { de: "Gäste", en: "Guests" },
  "showpony:action.invite": { de: "Einladung teilen", en: "Share invitation" },

  "showpony:invite.copy": { de: "Link kopieren", en: "Copy link" },
  "showpony:invite.copied": { de: "Kopiert", en: "Copied" },
  "showpony:invite.share": { de: "Teilen", en: "Share" },
  "showpony:invite.view": { de: "Einladung ansehen", en: "View invitation" },
  "showpony:invite.share-text": {
    de: "{title}, {date}. Antworte hier: {link}",
    en: "{title}, {date}. RSVP here: {link}",
  },
  "showpony:invite.loading": { de: "Link wird vorbereitet ...", en: "Preparing the link ..." },
  "showpony:invite.error": {
    de: "Der Link konnte nicht geladen werden. Bitte später noch einmal versuchen.",
    en: "The link could not be loaded. Please try again later.",
  },
  "showpony:invite.missing-slug": {
    de: "Für dieses Event fehlt das Link-Kürzel. Öffne es über die Eventliste und tippe auf Einladung teilen.",
    en: "This event has no link slug. Open it from the event list and tap Share invitation.",
  },

  "showpony:entity:rsvp:field:status:option:yes": { de: "Zusage", en: "Going" },
  "showpony:entity:rsvp:field:status:option:no": { de: "Absage", en: "Not going" },
  "showpony:entity:rsvp:field:status:option:maybe": { de: "Vielleicht", en: "Maybe" },

  "showpony:public.event.missing": {
    de: "Dieses Event gibt es nicht.",
    en: "This event doesn't exist.",
  },
  "showpony:public.event.invited": { de: "Du bist eingeladen", en: "You're invited" },
  "showpony:public.event.guest-limit": {
    de: "Bis zu {limit} Gäste",
    en: "Up to {limit} guests",
  },
  "showpony:public.event.add-to-calendar": {
    de: "📅 Zum Kalender hinzufügen",
    en: "📅 Add to calendar",
  },
  "showpony:public.rsvp.thanks": { de: "Danke, {name}!", en: "Thanks, {name}!" },
  "showpony:public.rsvp.heading": { de: "RSVP", en: "RSVP" },
  "showpony:public.rsvp.subheading": {
    de: "Kein Account nötig — Name reicht.",
    en: "No account needed — just your name.",
  },
  "showpony:public.rsvp.on-list": { de: "Du stehst auf der Liste.", en: "You're on the list." },
  "showpony:public.rsvp.plus-guests": { de: "Begleitung?", en: "Bringing anyone?" },
  "showpony:public.rsvp.name": { de: "Name", en: "Name" },
  "showpony:public.rsvp.name-placeholder": { de: "Dein Name", en: "Your name" },
  "showpony:public.rsvp.email": { de: "E-Mail (optional)", en: "Email (optional)" },
  "showpony:public.rsvp.email-placeholder": {
    de: "Für deine Bestätigung",
    en: "For your confirmation",
  },
  "showpony:public.rsvp.note": {
    de: "Nachricht an den Gastgeber (optional)",
    en: "Note for the host (optional)",
  },
  "showpony:public.rsvp.note-placeholder": {
    de: "z. B. vegetarisch, komme später",
    en: "e.g. vegetarian, arriving late",
  },
  "showpony:public.rsvp.status.yes": { de: "Ich komme", en: "I'm in" },
  "showpony:public.rsvp.status.maybe": { de: "Vielleicht", en: "Maybe" },
  "showpony:public.rsvp.status.no": { de: "Kann leider nicht", en: "Can't make it" },
  "showpony:public.rsvp.submit": { de: "RSVP senden", en: "Send RSVP" },
  "showpony:public.rsvp.error": {
    de: "Etwas ist schiefgelaufen ({reason}). Bitte nochmal versuchen.",
    en: "Something went wrong ({reason}). Try again.",
  },

  "showpony:demo.login.title": { de: "Live-Demo", en: "Live demo" },
  "showpony:demo.login.body": {
    de: "Melde dich an, um Dashboard und Plattform-Workspace zu erkunden:",
    en: "Sign in to explore the host dashboard and platform workspace:",
  },
  "showpony:demo.login.read-only": {
    de: "Nur ansehen — Änderungen werden auf dieser Instanz nicht gespeichert.",
    en: "Browse only — changes are not saved on this instance.",
  },
  "showpony:demo.banner": {
    de: "Live-Demo (read-only). Zum Bauen lokal klonen —",
    en: "Live demo (read-only). Clone locally to build your own —",
  },
  "showpony:demo.banner.link": { de: "Tutorial", en: "tutorial" },
  "showpony:demo.public.title": { de: "Live-Demo", en: "Live demo" },
  "showpony:demo.public.body": {
    de: "RSVPs funktionieren nur in der lokalen Installation. Hier kannst du die Invite-Seite ansehen.",
    en: "RSVPs work in the local install only. Here you can browse the invite page.",
  },
  "showpony:demo.public.host-link": { de: "Host-Login", en: "Host login" },
  "showpony:demo.public.tutorial-link": { de: "Tutorial", en: "Tutorial" },

  "showpony:caps.events": { de: "Events", en: "Events" },
  "showpony:caps.guests": { de: "RSVPs", en: "RSVPs" },
  "showpony:caps.upgradeHint": {
    de: "Limit erreicht, wähle oben einen größeren Tarif.",
    en: "Limit reached, pick a larger plan above.",
  },

  "showpony:billing.tier.free": { de: "Free", en: "Free" },
  "showpony:billing.tier.starter": { de: "Starter", en: "Starter" },
  "showpony:billing.tier.pro": { de: "Pro", en: "Pro" },
  "showpony:billing.tier.studio": { de: "Studio", en: "Studio" },
  "showpony:billing.benefit.event": { de: "1 Event", en: "1 event" },
  "showpony:billing.benefit.events": { de: "{count} Events", en: "{count} events" },
  "showpony:billing.benefit.eventsUnlimited": {
    de: "Unbegrenzte Events",
    en: "Unlimited events",
  },
  "showpony:billing.benefit.guests": { de: "{count} RSVPs gesamt", en: "{count} total RSVPs" },
  "showpony:billing.benefit.guestsUnlimited": {
    de: "Unbegrenzte RSVPs",
    en: "Unlimited RSVPs",
  },

  "showpony:errors.eventLimitReached": {
    de: "Event-Limit erreicht — Tarif upgraden.",
    en: "Event limit reached — upgrade your plan.",
  },
  "showpony:errors.guestLimitReached": {
    de: "Der Veranstalter hat sein Antwort-Kontingent ausgeschöpft.",
    en: "The host has used up their reply quota.",
  },
  "showpony:errors.eventFull": {
    de: "Die Gästeliste dieses Events ist voll.",
    en: "This event's guest list is full.",
  },
  "showpony:errors.rsvpAlreadySubmitted": {
    de: "Für diese E-Mail-Adresse liegt schon eine Antwort vor. Für Änderungen wende dich an den Gastgeber.",
    en: "There is already a reply for this email address. Contact the host to change it.",
  },
  // Names the mail template in the document designer: the feature group and one entry per notification.
  "showpony:feature.label": { de: "Show Pony", en: "Show Pony" },
  "showpony:notify.rsvp-confirmation.label": {
    de: "Antwortbestätigung",
    en: "RSVP confirmation",
  },

  // Variable names in the designer's rail and chips; hosts edit this template.
  "showpony:mail.variable.eventTitle": { de: "Titel des Events", en: "Event title" },
  "showpony:mail.variable.answer": { de: "Antwort des Gasts", en: "Guest's answer" },
  "showpony:mail.variable.hostAnswer": {
    de: "Antwort in der Sprache des Gastgebers",
    en: "Answer in the host's language",
  },
  "showpony:mail.variable.hostAnswerShort": {
    de: "Antwort mit Zahl der Begleitungen",
    en: "Answer with the number of additional guests",
  },
  "showpony:mail.variable.companions": {
    de: "Zahl der Begleitungen",
    en: "Number of additional guests",
  },
  // Example values in the designer preview; answer must equal the mail's "yes" answer text.
  "showpony:mail.example.eventTitle": {
    de: "Sommerfest auf der Dachterrasse",
    en: "Rooftop Launch Party",
  },
  "showpony:mail.example.answer": { de: "Ich komme", en: "Coming" },
  "showpony:mail.example.hostAnswer": { de: "Ein Gast kommt", en: "A guest is coming" },
  "showpony:mail.example.hostAnswerShort": {
    de: "Ein Gast kommt (+2)",
    en: "A guest is coming (+2)",
  },
  "showpony:mail.example.companions": { de: "2", en: "2" },

  // Delivery-log label for the qualified type `showpony:notify:rsvp-confirmation`.
  "showpony.notification.rsvp-confirmation": {
    de: "Antwortbestätigung",
    en: "RSVP confirmation",
  },
  "showpony.notification.guest-replied": {
    de: "Neue Antwort eines Gasts",
    en: "New guest reply",
  },

  // In-app inbox text of the host notification; it never names the guest.
  "showpony.guestReplied.title": {
    de: "Neue Antwort für „{event}“",
    en: 'New reply for "{event}"',
  },
  "showpony.guestReplied.body": { de: "{answer}.", en: "{answer}." },
  "showpony.guestReplied.bodyWithCompanions": {
    de: "{answer}. Begleitungen: {companions}",
    en: "{answer}. Additional guests: {companions}",
  },
  "showpony.guestReplied.answer.yes": { de: "Ein Gast kommt", en: "A guest is coming" },
  "showpony.guestReplied.answer.no": { de: "Ein Gast kommt nicht", en: "A guest is not coming" },
  "showpony.guestReplied.answer.maybe": {
    de: "Ein Gast kommt vielleicht",
    en: "A guest might come",
  },

  // Settings screen: one row per category.
  "delivery.category.guest-replies.label": { de: "Neue Antworten", en: "New replies" },
  "delivery.category.guest-replies.hint": {
    de: "Jede Antwort auf eine Einladung steht sofort in der App. Auf Wunsch kommt zusätzlich eine E-Mail.",
    en: "Every reply to an invitation shows up in the app right away. An email comes on top if you want one.",
  },
  "delivery.category.guest-confirmations.label": {
    de: "Bestätigung an Gäste",
    en: "Confirmation to guests",
  },
  "delivery.category.guest-confirmations.hint": {
    de: "Diese E-Mail geht an Gäste, die bei ihrer Antwort eine E-Mail-Adresse angeben.",
    en: "This email goes to guests who enter an email address with their reply.",
  },
} as const satisfies Record<string, LocaleEntry>;
