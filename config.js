/* Réglages du site : à modifier ici sans toucher au reste du code. */
window.SITE = {
  // Adresse qui reçoit les demandes de rendez-vous
  email: "abuhot@maisonssesame.fr",
  // Relais d'envoi du formulaire (FormSubmit). Après la 1re demande, remplacez l'adresse par l'alias reçu par mail.
  endpoint: "https://formsubmit.co/ajax/abuhot@maisonssesame.fr",
  // Heures de début des créneaux d'une heure, par jour (0 = dimanche … 6 = samedi). 12h-14h jamais proposé.
  hours: {1: [10, 11, 14, 15, 16, 17], 2: [10, 11, 14, 15, 16, 17], 4: [10, 11, 14, 15, 16, 17], 5: [10, 11, 14, 15, 16, 17], 6: [11, 14, 15, 16, 17]},
  // Nombre de rendez-vous validés possibles sur un même créneau (deux commerciaux)
  capacity: 2,
  // Délai minimum avant un rendez-vous (en jours) et horizon de réservation (en semaines)
  minDays: 1,
  weeks: 6
};
