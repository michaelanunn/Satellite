import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { BrandMark } from "@/components/brand";
import { GoogleButton } from "@/components/google-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Satellite" },
      { name: "description", content: "Sign in to your private index cards with email or Google." },
      { property: "og:title", content: "Sign in — Satellite" },
      {
        property: "og:description",
        content: "Sign in to your private index cards with email or Google.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "sign-in" | "sign-up" | "forgot";

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const enter = () => navigate({ to: "/home" });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/home", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) navigate({ to: "/home", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      if (mode === "sign-in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) return void toast.error(error.message);
        enter();
      } else if (mode === "sign-up") {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) return void toast.error(error.message);
        if (data.session) enter();
        else setNotice("Check your email and open the confirmation link to finish signing up.");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) return void toast.error(error.message);
        setNotice("If that address has an account, a reset link is on its way.");
      }
    } finally {
      setBusy(false);
    }
  };

  const title =
    mode === "sign-in"
      ? "Sign in"
      : mode === "sign-up"
        ? "Create your account"
        : "Reset your password";

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4 py-12">
      <Link to="/" className="mb-6 flex items-center justify-center gap-2">
        <BrandMark className="size-8" />
        <span className="font-display text-xl">Satellite</span>
      </Link>
      <div className="index-card p-6">
        <h1 className="font-display text-2xl">{title}</h1>
        <form onSubmit={onSubmit} className="mt-5 grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="bg-card"
            />
          </div>
          {mode !== "forgot" && (
            <div className="grid gap-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete={mode === "sign-in" ? "current-password" : "new-password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="bg-card"
              />
            </div>
          )}
          <Button type="submit" disabled={busy}>
            {busy
              ? "One moment…"
              : mode === "sign-in"
                ? "Sign in"
                : mode === "sign-up"
                  ? "Create account"
                  : "Send reset link"}
          </Button>
        </form>
        {notice && (
          <p role="status" className="mt-4 rounded-sm bg-accent px-3 py-2 text-sm">
            {notice}
          </p>
        )}
        {mode !== "forgot" && (
          <>
            <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              or
              <span className="h-px flex-1 bg-border" />
            </div>
            <GoogleButton onSignedIn={enter} />
          </>
        )}
        <div className="mt-5 flex flex-wrap justify-between gap-2 text-sm">
          {mode === "sign-in" ? (
            <>
              <button
                type="button"
                className="underline underline-offset-2"
                onClick={() => setMode("sign-up")}
              >
                Create an account
              </button>
              <button
                type="button"
                className="text-muted-foreground underline underline-offset-2"
                onClick={() => setMode("forgot")}
              >
                Forgot password?
              </button>
            </>
          ) : (
            <button
              type="button"
              className="underline underline-offset-2"
              onClick={() => setMode("sign-in")}
            >
              Back to sign in
            </button>
          )}
        </div>
      </div>
    </main>
  );
}
