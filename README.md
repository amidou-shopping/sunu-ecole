# SamaÉcole

Application SaaS de gestion scolaire pour le Sénégal.

## Stack

- Frontend : Next.js, React, TypeScript, Tailwind CSS
- Backend : Django, Django REST Framework, JWT
- Base : PostgreSQL avec isolation multi-tenant
- Cache : Redis

## Démarrage local

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

### Backend avec SQLite (développement rapide)

```powershell
cd backend
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

Documentation API : http://localhost:8000/api/docs/

## Données de démonstration

```powershell
cd backend
python manage.py seed_demo --password "ChangeMe-Immediately"
```

Compte pilote : `directeur-pilote`
Le mot de passe temporaire est celui fourni à la commande. Ne réutilisez pas de mot de passe de démonstration en production.

## Préparation pilote

- [ ] Valider les modèles de bulletins réels
- [ ] Finaliser la liste des documents obligatoires
- [ ] Choisir et tester l’hébergement
- [ ] Vérifier les formalités CDP
- [ ] Renseigner les durées de conservation
- [ ] Configurer l’envoi réel des SMS
- [ ] Tester les sauvegardes et restaurations
- [ ] Former les directeurs et secrétaires
- [ ] Obtenir les autorisations parentales pour les données de mineurs

### Docker

```powershell
docker compose up --build
```

Frontend : http://localhost:3000
Backend : http://localhost:8000

Docker initialise PostgreSQL avec un rôle applicatif non-superutilisateur afin que les politiques RLS soient appliquées. Les mots de passe par défaut sont réservés au développement local. Avant tout déploiement, définissez `SAMA_ECOLE_APP_PASSWORD`, `POSTGRES_ADMIN_PASSWORD`, `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS` et `CORS_ALLOWED_ORIGINS` dans l’environnement de déploiement.
