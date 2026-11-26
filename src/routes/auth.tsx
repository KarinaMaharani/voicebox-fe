import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ArrowLeft, Sparkles } from "lucide-react";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — VoiceBox" },
      {
        name: "description",
        content:
          "Create an account or sign in to load your personalized VoiceBox speech history.",
      },
    ],
  }),
  component: AuthPage,
});

/** Turn a Supabase auth failure into something the user can act on.
 *
 * `supabase-js` surfaces a dead or unreachable project as a bare
 * "Failed to fetch" / "NetworkError", which reads to the user as "my password
 * is wrong" — so they retype it forever. The two cases need different
 * instructions, so separate them here.
 */
function describeAuthError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();

  const looksLikeNetwork =
    lower.includes("failed to fetch") ||
    lower.includes("networkerror") ||
    lower.includes("load failed") ||
    lower.includes("err_name_not_resolved") ||
    lower.includes("enotfound") ||
    lower.includes("fetch failed");

  if (looksLikeNetwork) {
    const host = (() => {
      try {
        const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
        return url ? new URL(url).host : "your Supabase project";
      } catch {
        return "your Supabase project";
      }
    })();
    return (
      `Cannot reach ${host}. The project may be paused or deleted, or you are ` +
      `offline. Check VITE_SUPABASE_URL in voicebox/.env.local — or press ` +
      `"Continue as guest", which needs no account.`
    );
  }

  if (lower.includes("invalid login credentials")) {
    return "That email and password do not match an account. Try signing up instead.";
  }
  if (lower.includes("email not confirmed")) {
    return "Check your inbox and confirm your email address, then sign in again.";
  }
  if (lower.includes("not configured")) {
    return (
      "Sign-in is not configured for this build. Add your Supabase keys to " +
      "voicebox/.env.local, or continue as guest."
    );
  }
  return raw || "Something went wrong";
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [busy, setBusy] = useState(false);

  // If already signed in, bounce home.
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/", replace: true });
    });
  }, [navigate]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: displayName || email.split("@")[0] },
          },
        });
        if (error) throw error;
        toast.success("Account created! Welcome to VoiceBox.");
        navigate({ to: "/", replace: true });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate({ to: "/", replace: true });
      }
    } catch (err) {
      toast.error(describeAuthError(err));
    } finally {
      setBusy(false);
    }
  }


  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-md flex-col px-6">
        <header className="pt-7">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground"
          >
            <ArrowLeft className="size-4" /> Continue as guest
          </Link>
        </header>

        <main className="flex flex-1 flex-col justify-center py-10">
          <div className="mb-8 text-center flex flex-col items-center">
            <img src="/voicebox.png" className="size-16 object-contain mb-4" alt="VoiceBox Logo" />
            <h1 className="text-3xl font-semibold tracking-tight">Welcome to VoiceBox</h1>
            <p className="mt-2 text-pretty text-sm text-muted-foreground">
              {mode === "signup"
                ? "Create an account to load predictions and sync speech history corrections."
                : "Sign in to load your speech profile history."}
            </p>
          </div>

          {/* Disclosure */}
          <div className="mb-6 flex items-start gap-3 rounded-2xl bg-warm/60 p-4 ring-1 ring-border">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-foreground" />
            <p className="text-xs leading-relaxed text-foreground/80">
              We store your spoken phrases and corrections privately to your account.
              This history is used to suggest smart word corrections and adapt predictions
              for you over time.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === "signup" && (
              <input
                type="text"
                placeholder="Display name (optional)"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-2xl bg-card px-4 py-4 text-sm ring-1 ring-border focus:outline-none focus:ring-ring"
              />
            )}
            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-2xl bg-card px-4 py-4 text-sm ring-1 ring-border focus:outline-none focus:ring-ring"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-2xl bg-card px-4 py-4 text-sm ring-1 ring-border focus:outline-none focus:ring-ring"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl bg-primary py-4 text-sm font-semibold text-primary-foreground shadow-sm disabled:opacity-50"
            >
              {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Sign in"}
            </button>
          </form>

          <button
            onClick={() => setMode((m) => (m === "signin" ? "signup" : "signin"))}
            className="mt-6 text-center text-sm text-muted-foreground"
          >
            {mode === "signin" ? (
              <>New here? <span className="font-medium text-foreground">Create an account</span></>
            ) : (
              <>Already have an account? <span className="font-medium text-foreground">Sign in</span></>
            )}
          </button>
        </main>
      </div>
    </div>
  );
}
