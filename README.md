Glean 🍲

Glean est une plateforme web contre le gaspillage alimentaire : les restaurants publient leurs surplus, les bénéficiaires les réservent (sur le site ou par SMS) et viennent les récupérer.

Projet réalisé en binôme à l’ENET’Com (module Développement Web Dynamique) par Eya Bouabdallah et Youssef Boukari.

✨ Fonctionnalités
Bénéficiaire : consulter les offres, réserver, suivre ses réservations, gérer son profil, parler à l’assistant (texte ou voix).
Restaurant : publier une offre avec photo, valider les retraits, tenir le registre des bénéficiaires, gagner des récompenses, voir la prévision du surplus.
Administrateur : valider les comptes, gérer les utilisateurs et les offres, suivre le journal SMS et la partie IA.
🤖 Intelligence artificielle

Les modèles tournent sur notre serveur, sans API payante.

Fonction	Technique
Reconnaissance du plat sur la photo	CLIP + notre classifieur softmax (plats tunisiens), CLIP zero-shot pour le reste
Chatbot (compréhension de la demande)	multilingual-e5 + TF-IDF + softmax
Réponses aux questions fréquentes	recherche par similarité cosinus (réponses écrites à la main)
Messages vocaux	Whisper (small)
Prévision du surplus de demain	lissage exponentiel, ou régression ridge si elle fait mieux
🛠️ Technologies
Frontend : HTML, CSS, JavaScript
Backend : Node.js, Express 5
Base de données : PostgreSQL
Sécurité : JWT, bcrypt
SMS : simulation, téléphone Android (SMS Gateway for Android) ou Twilio
📁 Structure
├── web/              # pages HTML, CSS et JavaScript
└── backend/
    ├── src/          # serveur, routes, services, schema.sql
    ├── ml/           # dataset, entraînement et modèles
    └── scripts/      # données de démo, tests, SMS
🚀 Installation

Prérequis : Node.js (20.11 ou plus) et PostgreSQL.

Créer une base PostgreSQL nommée glean.
Installer les dépendances :
bash
cd backend
npm install
cp .env.example .env
Remplir le fichier .env (base de données, JWT_SECRET, compte admin).
Créer les tables et lancer le serveur :
bash
npm run db:init
npm run db:seed    # facultatif : données de démonstration
npm run dev
Ouvrir http://localhost:3000

Les modèles d’IA sont téléchargés à la première utilisation : il faut une connexion Internet et un peu de patience.

🔑 Comptes de démonstration

Après npm run db:seed, les comptes en @glean-demo.local utilisent le mot de passe demo-glean-2026. Ils servent uniquement aux tests en local.

📱 SMS

Par défaut (SMS_PROVIDER=simulation), aucun SMS n’est envoyé : les messages sont affichés dans la console et enregistrés en base.

Pour de vrais SMS, mettre SMS_PROVIDER=android, remplir les variables SMS_GATEWAY_*, puis :

bash
npm run sms:check
npm run sms:webhook
npm run sms:test
🧪 Commandes utiles
Commande	Rôle
npm run test:smoke	test rapide de l’application
npm run ml:all	réentraîner et évaluer le modèle photo
npm run chat:train	réentraîner le chatbot
npm run db:seed -- --reset	supprimer les données de démo
📄 Licence

MIT
