import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { isSecret, type Profile } from "@sudoku-race/shared";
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
  /** profil repris depuis un lien /restore#… à l'ouverture (appareil encore vierge) */
  restoredFromLink: boolean;
}

const Ctx = createContext<Identity | null>(null);

/** Un seul appel même si React monte l'effet deux fois (StrictMode). */
let loading: Promise<{ profile: Profile | null; restored: boolean }> | null = null;
let creating: Promise<Profile> | null = null;

async function loadIdentity(): Promise<{ profile: Profile | null; restored: boolean }> {
  const stored = currentSecret();
  if (stored) {
    try {
      return { profile: await api.me(stored), restored: false };
    } catch (e) {
      // secret inconnu du serveur (profil vide retiré, base réinitialisée) : on l'oublie, un nouveau viendra au premier geste
      if (!(e instanceof ApiError) || e.status !== 401) throw e;
      forgetSecret();
      return { profile: null, restored: false };
    }
  }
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
    creating ??= api.createPlayer(lang).then(
      (created) => {
        adoptSecret(created.secret);
        return { pseudo: created.pseudo, friendCode: created.friendCode };
      },
      (e) => {
        creating = null;
        throw e;
      },
    );
    const p = await creating;
    setProfile(p);
    return p;
  }, [lang, setProfile]);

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
  return <Ctx.Provider value={{ profile, setProfile, ensureProfile, restoredFromLink }}>{children}</Ctx.Provider>;
}

export function useIdentity(): Identity {
  const v = useContext(Ctx);
  if (!v) throw new Error("useIdentity hors IdentityProvider");
  return v;
}
