import { loadEnv } from './config/env.js';
import { initFirebaseAdmin } from './config/firebase.js';
import { createEmailSender } from './services/emailService.js';
import { FirestoreRepository } from './storage/firestoreRepository.js';
import { createApp } from './app.js';

const env = loadEnv();
const { db, authProvider } = initFirebaseAdmin(env);
const repo = new FirestoreRepository(db);
const emailSender = createEmailSender(env);

const app = createApp({ env, repo, authProvider, emailSender });

app.listen(env.port, () => {
  console.log(`WISH APP backend listening on http://localhost:${env.port}`);
});
