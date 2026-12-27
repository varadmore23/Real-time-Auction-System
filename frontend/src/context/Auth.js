import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { DEMO } from '../services/config';
import { users } from '../services/api';
import { firebase } from '../services/identity';
import { reconnect } from '../services/realtime';

const AuthContext = createContext();
/** { user, ready, isAdmin, signIn, … } — user is null for guests. */
export const useAuth = () => useContext(AuthContext);

/** Thrown when someone signs in before confirming their address. */
export class UnverifiedEmail extends Error {}

const isGoogle = (account) => account.providerData.some((provider) => provider.providerId === 'google.com');

/** The account behind a Firebase session, created if registration was never finished. */
async function loadAccount(firebaseUser) {
  const idToken = await firebaseUser.getIdToken();
  try {
    return await users.login(idToken);
  } catch (error) {
    if (error.status !== 404) throw error;
    const suggestion = isGoogle(firebaseUser) ? firebaseUser.displayName : firebaseUser.email.split('@')[0];
    return users.register(idToken, suggestion || 'bidder', true);
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const loading = useRef({}); // one account request per Firebase user, however many callers

  const enter = useCallback(async (firebaseUser) => {
    const { uid } = firebaseUser;
    loading.current[uid] = loading.current[uid] || loadAccount(firebaseUser).finally(() => delete loading.current[uid]);
    const account = await loading.current[uid];
    setUser(account);
    return account;
  }, []);

  useEffect(() => {
    let stop = () => {};
    let cancelled = false;
    (async () => {
      if (DEMO) {
        const { currentUser } = await import('../demo/server');
        setUser(currentUser());
        setReady(true);
        return;
      }
      const auth = await firebase();
      if (cancelled) return;
      stop = auth.onChange(async (firebaseUser) => {
        try {
          if (firebaseUser?.emailVerified) await enter(firebaseUser);
          else setUser(null);
        } catch {
          setUser(null); // the backend is unreachable: carry on as a guest
        }
        setReady(true);
        reconnect();
      });
    })();
    return () => {
      cancelled = true;
      stop();
    };
  }, [enter]);

  const value = useMemo(() => ({
    user,
    ready,
    isAdmin: user?.role === 'ADMIN',

    async signIn(identifier, password) {
      const auth = await firebase();
      const email = identifier.includes('@') ? identifier : (await users.emailFor(identifier).catch((error) => {
        throw error.status === 404 ? new Error('That email, username or password is not right.') : error;
      })).email;
      const { user: firebaseUser } = await auth.signIn(email, password);
      if (!firebaseUser.emailVerified) throw new UnverifiedEmail();
      return enter(firebaseUser);
    },

    async signInWithGoogle() {
      const auth = await firebase();
      return enter((await auth.signInWithGoogle()).user);
    },

    /** Creates the account and sends the confirmation mail; signing in comes after confirming. */
    async register({ email, password, username }) {
      const auth = await firebase();
      const signUp = await auth.signUp(email, password);
      try {
        await users.register(signUp.idToken, username);
      } catch (error) {
        // Otherwise the address would be stuck: registered with Firebase but unknown here
        await signUp.discard().catch(() => {});
        throw error;
      }
      await signUp.sendVerification();
      await auth.signOut();
    },

    async signOut() {
      if (DEMO) (await import('../demo/server')).become(null);
      else await (await firebase()).signOut();
      setUser(null);
    },

    /** Demo mode only: look at the auction house through somebody else's eyes. */
    async become(userId) {
      setUser((await import('../demo/server')).become(userId));
    },

    async reload() {
      if (user) setUser(await users.one(user.id));
    },
  }), [user, ready, enter]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
