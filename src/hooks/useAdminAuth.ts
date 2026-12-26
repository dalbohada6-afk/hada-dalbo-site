import { useState, useEffect, useCallback } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

function formatAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'Iimaylka ama furaha sirta ahi waa khalad. Fadlan hubi oo isku day mar kale.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return 'Iimaylkan hore ayaa loo diiwaangeliyey. Fadlan guji "Gal" si aad u soo gasho.';
  }
  if (lower.includes('password should be at least')) {
    return 'Furaha sirta ahi waa inuu ugu yaraan noqdaa 6 xaraf ama lambar.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Iimaylkan weli lama xaqiijin. Fadlan fur iimaylkaaga oo guji link-ga xaqiijinta.';
  }
  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'Isku-dayo badan ayaa la sameeyey. Fadlan sug waxyar ka hor intaadan mar kale isku dayin.';
  }
  if (lower.includes('failed to fetch') || lower.includes('network')) {
    return 'Xidhiidhka server-ka waa fashilmay. Hubi internetkaaga oo isku day mar kale.';
  }
  return message;
}

export async function checkIsAdminUser(userId: string): Promise<boolean> {
  if (!supabase || !userId) return false;
  try {
    const { data, error } = await supabase
      .from('admin_users')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle();

    if (error || !data) return false;
    return String(data.user_id) === userId;
  } catch {
    return false;
  }
}

export interface AdminAuthState {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isSubmitting: boolean;
  isReauthenticating: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isAdminReauthenticated: boolean;
  isConfigured: boolean;
  authError: string | null;
  signUpNotice: string | null;
  reauthError: string | null;
  signUp: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; needsEmailConfirmation?: boolean; error?: string }>;
  signIn: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; isAdmin?: boolean; error?: string }>;
  reauthenticateAdmin: (password: string) => Promise<{ ok: boolean; error?: string }>;
  lockAdmin: () => void;
  signOut: () => Promise<void>;
  clearMessages: () => void;
  clearReauthError: () => void;
}

export function useAdminAuth(): AdminAuthState {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isReauthenticating, setIsReauthenticating] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  // Held strictly in React memory (never persisted) so opening Maamul requires password re-auth
  const [isAdminReauthenticated, setIsAdminReauthenticated] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signUpNotice, setSignUpNotice] = useState<string | null>(null);
  const [reauthError, setReauthError] = useState<string | null>(null);

  const applyVerifiedSession = useCallback(async (nextSession: Session | null) => {
    const client = supabase;
    if (!client || !nextSession) {
      setSession(null);
      setUser(null);
      setIsAdmin(false);
      setIsAdminReauthenticated(false);
      return;
    }

    try {
      const { data: userData, error: userErr } = await client.auth.getUser();
      if (userErr || !userData.user) {
        await client.auth.signOut().catch(() => undefined);
        setSession(null);
        setUser(null);
        setIsAdmin(false);
        setIsAdminReauthenticated(false);
        return;
      }

      const adminFound = await checkIsAdminUser(userData.user.id);
      setSession(nextSession);
      setUser((prev) => {
        if (!prev || prev.id !== userData.user.id) {
          setIsAdminReauthenticated(false);
        }
        return userData.user;
      });
      setIsAdmin(adminFound);
      if (!adminFound) {
        setIsAdminReauthenticated(false);
      }
    } catch {
      setSession(null);
      setUser(null);
      setIsAdmin(false);
      setIsAdminReauthenticated(false);
    }
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setIsLoading(false);
      return;
    }

    let mounted = true;

    const init = async () => {
      try {
        const { data } = await client.auth.getSession();
        if (!mounted) return;
        await applyVerifiedSession(data.session);
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    void init();

    const { data: subscription } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;
      if (event === 'SIGNED_OUT') {
        setSession(null);
        setUser(null);
        setIsAdmin(false);
        setIsAdminReauthenticated(false);
        return;
      }
      window.setTimeout(() => {
        if (!mounted) return;
        void applyVerifiedSession(nextSession);
      }, 0);
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, [applyVerifiedSession]);

  const signUp = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; needsEmailConfirmation?: boolean; error?: string }> => {
      const client = supabase;
      if (!client) {
        const msg = 'Nidaamka akoonnadu diyaar ma aha hadda.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      const cleanEmail = email.trim();
      if (!cleanEmail || !password) {
        const msg = 'Fadlan geli iimaylka iyo furaha sirta ah labadaba.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }
      if (password.length < 6) {
        const msg = 'Furaha sirta ahi waa inuu ugu yaraan noqdaa 6 xaraf ama lambar.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      setIsSubmitting(true);
      setAuthError(null);
      setSignUpNotice(null);
      setReauthError(null);

      try {
        const { data, error } = await client.auth.signUp({
          email: cleanEmail,
          password,
        });

        if (error) {
          const msg = formatAuthError(error.message);
          setAuthError(msg);
          return { ok: false, error: msg };
        }

        if (data.session && data.user) {
          const adminFound = await checkIsAdminUser(data.user.id);
          setSession(data.session);
          setUser(data.user);
          setIsAdmin(adminFound);
          setIsAdminReauthenticated(false);
          return { ok: true, needsEmailConfirmation: false };
        }

        setSignUpNotice(
          'Akoonkaaga waa la abuuray! Fadlan fur iimaylkaaga oo guji link-ga xaqiijinta, ka dibna ku soo gal qaybta "Gal".'
        );
        return { ok: true, needsEmailConfirmation: true };
      } catch (err) {
        const raw = err instanceof Error ? err.message : 'Khalad aan la garanayn ayaa dhacay.';
        const msg = formatAuthError(raw);
        setAuthError(msg);
        return { ok: false, error: msg };
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const signIn = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; isAdmin?: boolean; error?: string }> => {
      const client = supabase;
      if (!client) {
        const msg = 'Nidaamka akoonnadu diyaar ma aha hadda.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      const cleanEmail = email.trim();
      if (!cleanEmail || !password) {
        const msg = 'Fadlan geli iimaylka iyo furaha sirta ah labadaba.';
        setAuthError(msg);
        return { ok: false, error: msg };
      }

      setIsSubmitting(true);
      setAuthError(null);
      setSignUpNotice(null);
      setReauthError(null);
      setIsAdminReauthenticated(false);

      try {
        const { data, error } = await client.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error || !data.session || !data.user) {
          const msg = formatAuthError(error?.message ?? 'Gelitaanku waa fashilmay.');
          setAuthError(msg);
          return { ok: false, error: msg };
        }

        const adminFound = await checkIsAdminUser(data.user.id);
        setSession(data.session);
        setUser(data.user);
        setIsAdmin(adminFound);
        setIsAdminReauthenticated(false);

        return { ok: true, isAdmin: adminFound };
      } catch (err) {
        const raw = err instanceof Error ? err.message : 'Khalad aan la garanayn ayaa dhacay.';
        const msg = formatAuthError(raw);
        setAuthError(msg);
        return { ok: false, error: msg };
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  const reauthenticateAdmin = useCallback(
    async (password: string): Promise<{ ok: boolean; error?: string }> => {
      const client = supabase;
      if (!client || !user?.email) {
        const msg = 'Kalfadhigaaga ma furna. Fadlan mar kale soo gal.';
        setReauthError(msg);
        return { ok: false, error: msg };
      }

      if (!password) {
        const msg = 'Fadlan geli furaha sirta ah si aad u furto Maamulka.';
        setReauthError(msg);
        return { ok: false, error: msg };
      }

      setIsReauthenticating(true);
      setReauthError(null);

      try {
        const { data, error } = await client.auth.signInWithPassword({
          email: user.email,
          password,
        });

        if (error || !data.session || !data.user) {
          const msg = error?.message?.toLowerCase().includes('invalid login credentials')
            ? 'Furaha sirta ahi waa khalad. Fadlan isku day mar kale.'
            : formatAuthError(error?.message ?? 'Xaqiijintu way fashilantay.');
          setReauthError(msg);
          setIsAdminReauthenticated(false);
          return { ok: false, error: msg };
        }

        const adminFound = await checkIsAdminUser(data.user.id);
        setSession(data.session);
        setUser(data.user);
        setIsAdmin(adminFound);

        if (!adminFound) {
          setIsAdminReauthenticated(false);
          const msg = 'Akoonkan kuma jiro liiska maamulayaasha.';
          setReauthError(msg);
          return { ok: false, error: msg };
        }

        setIsAdminReauthenticated(true);
        return { ok: true };
      } catch (err) {
        const raw = err instanceof Error ? err.message : 'Khalad aan la garanayn ayaa dhacay.';
        const msg = formatAuthError(raw);
        setReauthError(msg);
        setIsAdminReauthenticated(false);
        return { ok: false, error: msg };
      } finally {
        setIsReauthenticating(false);
      }
    },
    [user?.email]
  );

  const lockAdmin = useCallback(() => {
    setIsAdminReauthenticated(false);
    setReauthError(null);
  }, []);

  const signOut = useCallback(async () => {
    setAuthError(null);
    setSignUpNotice(null);
    setReauthError(null);
    setIsAdminReauthenticated(false);
    try {
      if (supabase) {
        await supabase.auth.signOut();
      }
    } finally {
      setSession(null);
      setUser(null);
      setIsAdmin(false);
      setIsAdminReauthenticated(false);
    }
  }, []);

  const clearMessages = useCallback(() => {
    setAuthError(null);
    setSignUpNotice(null);
  }, []);

  const clearReauthError = useCallback(() => {
    setReauthError(null);
  }, []);

  return {
    session,
    user,
    isLoading,
    isSubmitting,
    isReauthenticating,
    isAuthenticated: Boolean(session && user),
    isAdmin,
    isAdminReauthenticated,
    isConfigured: isSupabaseConfigured,
    authError,
    signUpNotice,
    reauthError,
    signUp,
    signIn,
    reauthenticateAdmin,
    lockAdmin,
    signOut,
    clearMessages,
    clearReauthError,
  };
}
