# Mettre Projet Costa en ligne

Comptez trois étapes. Les mots de passe et codes, vous seul les tapez : ne les envoyez jamais dans une conversation.

## 1. GitHub, qui fait tourner le robot

1. Créez un compte gratuit sur https://github.com/signup avec un nom neutre : il sera visible dans l'adresse de l'application.
2. En haut à droite, **+** puis **New repository**.
3. Nom : `projet-costa`. Choisissez **Public** (nécessaire pour l'adresse gratuite), ne cochez rien d'autre, puis **Create repository**.
4. Donnez à Claude l'adresse de la page obtenue. Il envoie les fichiers ; une fenêtre GitHub vous demandera de vous connecter.
5. Dans le dépôt : **Settings**, **Pages**, **Branch** : `main` et `/docs`, puis **Save**.

L'application sera à l'adresse `https://VOTRE-NOM.github.io/projet-costa/`.

« Public » veut dire que n'importe qui peut trouver et voir la liste des biens et le code. Les statuts, commentaires, coûts et budget restent sur le téléphone.

## 2. L'application sur le téléphone

1. Ouvrez l'adresse de l'application sur le téléphone de votre père.
   - iPhone (iOS 16.4 ou plus récent) : dans Safari, **Partager**, puis **Sur l'écran d'accueil**.
   - Android : dans Chrome, menu **⋮**, puis **Ajouter à l'écran d'accueil**.
2. Ouvrez **Projet Costa** depuis la nouvelle icône, et toujours depuis elle ensuite : sur iPhone, les notes prises dans Safari ne se retrouvent pas forcément dans l'application installée.
3. **Paramètres**, **Activer sur ce téléphone**, puis acceptez les notifications.
4. **Copier le code** et envoyez-le-vous. Ce code permet d'écrire à ce téléphone : ne le publiez pas.

## 3. Relier les notifications

1. Dans GitHub : **Settings**, **Secrets and variables**, **Actions**, **New repository secret**.
2. Name : `PUSH_1`. Secret : le code du téléphone. Pour vous aussi, créez `PUSH_2` avec le code de votre téléphone (`PUSH_3` est libre).
3. **Actions**, **Veille quotidienne**, **Run workflow**. Après plusieurs minutes, une notification arrive, même s'il n'y a rien de nouveau.

Ensuite, le robot passe chaque matin vers 7 h 17 (8 h 17 en été), parfois avec du retard. Il n'envoie une notification que s'il y a un nouveau bien, une baisse de prix ou un site illisible trois fois de suite.

## Envoyer une nouvelle version

Demandez le changement à Claude, regardez la version d'essai, puis dites-lui de l'envoyer. L'application se met à jour à l'ouverture suivante. Les statuts et commentaires sont conservés.

## En cas de souci

- Plus aucune notification : dans **Actions**, regardez si le dernier passage est rouge.
- « Le robot semble arrêté » dans l'application : aucune recherche réussie depuis plus de deux jours. Relancez-la avec **Run workflow**.
- Changement de téléphone : **Paramètres**, **Copier ma sauvegarde**, puis collez-la dans l'application du nouveau téléphone et touchez **Restaurer ce texte**. Refaites aussi les étapes 2 et 3 pour les notifications.
