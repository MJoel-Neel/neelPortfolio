/**
 * Charge le fichier .env (s'il existe) dans process.env AVANT le reste du script.
 * Next.js lit .env tout seul pour `npm run dev/build/start`, mais PAS les scripts lancés avec node/tsx
 * (migrations, seed, création du compte admin, sauvegarde…) : sans ce fichier, DATABASE_URL serait « undefined ».
 * Utilise le paquet `dotenv` (fonctionne sur toutes les versions de Node, contrairement à process.loadEnvFile).
 * Les variables déjà définies dans l'environnement (Docker, Vercel, export) ne sont jamais écrasées.
 * À importer en PREMIER : `import "./load-env";`
 */
import { config } from "dotenv";

config({ quiet: true });
