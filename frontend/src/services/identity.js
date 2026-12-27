import { DEMO } from './config';

/** Firebase is only downloaded when it is needed, which in demo mode is never. */
export const firebase = () => import('./firebaseAuth');

export async function getToken() {
  if (DEMO) return null;
  return (await firebase()).getIdToken();
}
