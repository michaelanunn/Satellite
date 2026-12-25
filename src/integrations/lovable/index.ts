import type { Provider } from "@supabase/supabase-js";
import { supabase } from "../supabase/client";

const DEFAULT_POST_LOGIN_PATH = "/home";

export type SignInWithOAuthOptions = {
  /** Absolute URL or path. Defaults to the app's post-login route. */
  redirect_uri?: string;
  redirectTo?: string;
  extraParams?: Record<string, string>;
};

export type SignInWithOAuthResult = {
  error: Error | null;
  redirected: boolean;
  data?: { provider: string; url: string | null };
};

function toAbsoluteRedirect(redirect?: string): string {
  const origin = window.location.origin;
  const fallback = `${origin}${DEFAULT_POST_LOGIN_PATH}`;
  if (!redirect) return fallback;
  if (/^https?:\/\//i.test(redirect)) return redirect;
  const path = redirect.startsWith("/") ? redirect : `/${redirect}`;
  return `${origin}${path}`;
}

export async function signInWithOAuth(
  provider: Provider = "google",
  opts?: SignInWithOAuthOptions,
): Promise<SignInWithOAuthResult> {
  if (typeof window === "undefined") {
    return {
      error: new Error("OAuth sign-in is only available in the browser."),
      redirected: false,
    };
  }

  const redirectTo = toAbsoluteRedirect(opts?.redirectTo ?? opts?.redirect_uri);
  const oauthOptions: {
    redirectTo: string;
    queryParams?: Record<string, string>;
  } = { redirectTo };
  if (opts?.extraParams) {
    oauthOptions.queryParams = opts.extraParams;
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: oauthOptions,
  });

  if (error) {
    return { error, redirected: false };
  }

  return {
    error: null,
    redirected: true,
    data: { provider: data.provider, url: data.url },
  };
}

export async function signInWithGoogle(redirectPath?: string) {
  return signInWithOAuth("google", redirectPath ? { redirectTo: redirectPath } : undefined);
}

/** Compatible export so existing Google sign-in callers keep working. */
export const lovable = {
  auth: {
    signInWithOAuth,
  },
};
