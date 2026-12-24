import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { isSecret, type Lang, type Profile } from "@sudoku-race/shared";
import { useI18n } from "../i18n/index.js";
import { adoptSecret, api, ApiError, currentSecret, forgetSecret } from "../lib/api.js";

/**
 * Profil anonyme. Il n'est plus créé à la simple visite (les robots qui
 * exécutent le JavaScript en laissaient des centaines) : seulement au premier
 * geste du joueur (toucher, clic, touche du clavier) ou à une vraie action
 * (découvrir une grille, accepter une invitation…), via `ensureProfile`.
 * Sans profil, le site reste lisible : grille du jour masquée, archives,
 * tutoriel, techniques, entraînement.
 */
interface Identity {
  /** null tant que le visiteur n'a rien fait */
  profile: Profile | null;
  setProfile: (p: Profile) => void;
  /** profil existant, ou créé maintenant */
  ensureProfile: () => Promise<Profile>;
  /** action qui demande un profil ; si le serveur l'a retiré entre-temps, elle est refaite une fois avec un nouveau */
  withProfile: <T>(action: () => Promise<T>) => Promise<T>;
  /** profil repris depuis un lien /restore#… à l'ouverture (appareil encore vierge) */
  restoredFromLink: boolean;
}

const Ctx = createContext<Identity | null>(null);

/** Un seul appel même si React monte l'effet deux fois (StrictMode). */
let loading: Promise<{ profile: Profile | null; restored: boolean }> | null = null;
let creating: Promise<Profile> | null = null;

/** Profil du secret enregistré, s'il y en a un que le serveur connaît. */
async function existingProfile(): Promise<Profile | null> {
  const secret = currentSecret();
  if (!secret) return null;
  try {
    return await api.me(secret);
  } catch (e) {
    // secret inconnu du serveur (profil vide retiré, base réinitialisée) : on l'oublie, un nouveau viendra au premier geste
    if (!(e instanceof ApiError) || e.status !== 401) throw e;
    if (currentSecret() === secret) forgetSecret();
    return null;
  }
}

/** Nouveau profil, sauf si un autre onglet ou un transfert en a enregistré un, avant ou pendant la création. */
async function createProfile(lang: Lang): Promise<Profile> {
  const before = await existingProfile();
  if (before) return before;
  const created = await api.createPlayer(lang);
  const meanwhile = await existingProfile();
  if (meanwhile) return meanwhile;
  adoptSecret(created.secret);
  return { pseudo: created.pseudo, friendCode: created.friendCode };
}

async function loadIdentity(): Promise<{ profile: Profile | null; restored: boolean }> {
  if (currentSecret()) return { profile: await existingProfile(), restored: false };
  if (window.location.pathname === "/restore") {
    // appareil vierge qui ouvre un lien de transfert : rien à perdre, on reprend directement ce profil
    const secret = window.location.hash.slice(1);
    if (isSecret(secret)) {
      try {
        const profile = await api.me(secret);
        adoptSecret(secret);
        return { profile, restored: true };
      } catch {
        /* code invalide : pas de profil pour l'instant */
      }
    }
  }
  return { profile: null, restored: false };
}

export function IdentityProvider({ children }: { children: ReactNode }) {
  const { lang, t } = useI18n();
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [restoredFromLink, setRestored] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = useRef<Profile | null>(null);

  const setProfile = useCallback((p: Profile) => {
    current.current = p;
    setProfileState(p);
  }, []);

  const load = useCallback(() => {
    setFailed(false);
    loading ??= loadIdentity();
    loading.then(
      (r) => {
        if (r.profile) setProfile(r.profile);
        setRestored(r.restored);
        setReady(true);
      },
      () => {
        loading = null;
        setFailed(true);
      },
    );
  }, [setProfile]);
  useEffect(load, [load]);

  const ensureProfile = useCallback(async (): Promise<Profile> => {
    if (current.current) return current.current;
    creating ??= createProfile(lang).finally(() => {
      creating = null;
    });
    const p = await creating;
    setProfile(p);
    return p;
  }, [lang, setProfile]);

  const withProfile = useCallback(
    async <T,>(action: () => Promise<T>): Promise<T> => {
      await ensureProfile();
      try {
        return await action();
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 401) throw e;
        forgetSecret();
        current.current = null;
        setProfileState(null);
        await ensureProfile();
        return action();
      }
    },
    [ensureProfile],
  );

  // premier geste du joueur : le profil se crée en arrière-plan (un robot ne touche à rien)
  useEffect(() => {
    if (!ready || profile) return;
    const onGesture = () => void ensureProfile().catch(() => {});
    const opts = { capture: true, once: true } as const;
    window.addEventListener("pointerdown", onGesture, opts);
    window.addEventListener("keydown", onGesture, opts);
    return () => {
      window.removeEventListener("pointerdown", onGesture, opts);
      window.removeEventListener("keydown", onGesture, opts);
    };
  }, [ready, profile, ensureProfile]);

  if (failed)
    return (
      <main className="page center">
        <p role="alert">{t.networkError}</p>
        <button type="button" className="primary" onClick={load}>
          {t.retry}
        </button>
      </main>
    );
  if (!ready)
    return (
      <main className="page center" aria-busy="true">
        <p className="muted">{t.loading}</p>
      </main>
    );
  return <Ctx.Provider value={{ profile, setProfile, ensureProfile, withProfile, restoredFromLink }}>{children}</Ctx.Provider>;
}

export function useIdentity(): Identity {
  const v = useContext(Ctx);
  if (!v) throw new Error("useIdentity hors IdentityProvider");
  return v;
}
