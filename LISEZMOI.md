# Suivi de mes mensurations — version 1.2.0 (Firebase)

## 1. Préparer Firebase (une seule fois)
1. **Application web** : console Firebase > roue dentée > *Paramètres du projet* > *Général* > « Vos applications » > icône **</>** (Web). Nom : Mensurations. Pas besoin d'activer Hosting. Copiez les valeurs de `firebaseConfig` dans `config.js`.
2. **Connexion** : *Authentication* > Premiers pas > *Adresse e-mail/Mot de passe* > Activer > Enregistrer.
3. **Base de données** : menu « Bases de données et stockage » > **Firestore Database** > Créer une base de données (édition Standard, région Europe, par exemple europe-west9 Paris, **mode production**).
4. **Règles** : Firestore > onglet *Règles* > remplacez tout par le contenu de `firestore.rules` > Publier.
5. **Domaine autorisé** (après la mise en ligne) : Authentication > Paramètres > Domaines autorisés > ajoutez l'adresse de votre site (ex. monsite.vercel.app).

(La page « SQL Connect / Data Connect » n'est pas utilisée.)

## 2. Mettre en ligne
Déposez le dossier sur GitHub puis déployez comme vos autres applis (Netlify ou Vercel). L'adresse doit être en https.

## 3. Installer sur iPhone / iPad
Safari > ouvrir l'adresse > Partager > **Sur l'écran d'accueil**. Ensuite, se connecter dans l'appli installée.

## Mettre à jour
Après toute modification, changez `VERSION` dans `index.html` (ligne `var VERSION="1.2.0"`) : les appareils se mettent à jour tout seuls.
