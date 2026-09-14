import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { api } from "./api";
import { authClient } from "./auth-client";
import { Button, Input } from "./components";

export function AuthPage({ mode }: { mode: "sign-in" | "sign-up" }) {
  const navigate = useNavigate();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setPending(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    const result = mode === "sign-up"
      ? await authClient.signUp.email({ email, password, name: String(form.get("name")) })
      : await authClient.signIn.email({ email, password });
    setPending(false);
    if (result.error) setError(result.error.message ?? "Authentication failed. Check your details and try again.");
    else await navigate({ to: "/dashboard" });
  }

  const signingUp = mode === "sign-up";
  return (
    <AuthLayout>
      <div className="form-wrap">
        <h2>{signingUp ? "Create your account" : "Welcome back"}</h2>
        <p>{signingUp ? "Use an email and password to start your session." : "Enter your details to continue to the dashboard."}</p>
        <form className="form" onSubmit={submit}>
          {signingUp && <label className="field">Name<Input name="name" autoComplete="name" required minLength={2} /></label>}
          <label className="field">Email<Input name="email" type="email" autoComplete="email" required /></label>
          <label className="field">Password<Input name="password" type="password" autoComplete={signingUp ? "new-password" : "current-password"} required minLength={8} /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <Button disabled={pending}>{pending ? "Working…" : signingUp ? "Create account" : "Sign in"}</Button>
        </form>
        <p>{signingUp ? "Already have an account? " : "Need an account? "}<Link className="form-link" to={signingUp ? "/sign-in" : "/sign-up"}>{signingUp ? "Sign in" : "Create one"}</Link></p>
      </div>
    </AuthLayout>
  );
}

export function Dashboard() {
  const navigate = useNavigate();
  const session = authClient.useSession();
  const profile = useQuery({
    queryKey: ["me", session.data?.user.id],
    enabled: Boolean(session.data),
    queryFn: async () => {
      const response = await api.me.$get();
      if (response.status === 401) throw new Error("Your session has expired. Sign in again.");
      if (!response.ok) throw new Error("The profile endpoint returned an error.");
      return response.json();
    },
  });

  if (session.isPending) return <AuthLayout><p>Loading your session…</p></AuthLayout>;
  if (!session.data) return <AuthLayout><div className="form-wrap"><h2>Sign in required</h2><p>Your session is missing or expired.</p><Link className="form-link" to="/sign-in">Go to sign in</Link></div></AuthLayout>;

  async function signOut() {
    await authClient.signOut();
    await navigate({ to: "/" });
  }

  return (
    <AuthLayout>
      <section className="dashboard">
        <p className="brand"><span>Y3</span> Dashboard</p>
        <h2>Hello, {session.data.user.name}</h2>
        <p>This data came from the protected <code>/api/me</code> route.</p>
        {profile.isPending && <p>Loading the protected endpoint…</p>}
        {profile.error && <p className="error">{profile.error.message}</p>}
        {profile.data && <pre>{JSON.stringify(profile.data, null, 2)}</pre>}
        <Button onClick={signOut}>Sign out</Button>
      </section>
    </AuthLayout>
  );
}

function AuthLayout({ children }: { children: React.ReactNode }) {
  return <main className="auth-shell"><aside className="auth-aside"><p className="brand"><span>Y3</span> {{APP_NAME}}</p><h1>One runtime.<br />One deploy.</h1></aside><section className="auth-content">{children}</section></main>;
}
