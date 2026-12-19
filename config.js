/* Réglages du site : à modifier ici sans toucher au reste du code. */
window.SITE = {
  // Adresse qui reçoit les demandes de rendez-vous, et adresse en copie
  email: "abuhot@maisonssesame.fr",
  cc: "adurdon@maisonssesame.fr",
  // Relais d'envoi du formulaire (FormSubmit)
  endpoint: "https://formsubmit.co/ajax/abuhot@maisonssesame.fr",
  // Dépôt GitHub du site : sert aux liens « Confirmer / Bloquer » du mail
  repo: "sesame-aulnay/sesame-aulnay.github.io",
  // Heures de début des créneaux d'une heure, par jour (0 = dimanche … 6 = samedi). 12h-14h jamais proposé.
  hours: {1: [10, 11, 14, 15, 16, 17, 18], 2: [10, 11, 14, 15, 16, 17, 18], 3: [10, 11, 14, 15, 16, 17, 18], 4: [10, 11, 14, 15, 16, 17, 18], 5: [10, 11, 14, 15, 16, 17, 18], 6: [10, 11, 14, 15, 16, 17, 18]},
  // Nombre de rendez-vous confirmés possibles sur un même créneau (deux commerciaux)
  capacity: 2,
  // Délai minimum avant un rendez-vous (en jours) et horizon de réservation (en semaines)
  minDays: 1,
  weeks: 6
};
