/*
This file shows the login page and the "create account" page. Both send a username and password to the backend.
Edit this file when login or register UI, errors, or redirects change.
Copy this file as a starting point when you add another simple form page.
*/

import { useActionState, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../app/auth";

type Props = { mode?: "login" | "register" };

export function LoginPage({ mode = "login" }: Props) {
  const { user, login, register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const isRegister = mode === "register";
  // React 19 form action: `error` is what the action returned last time, `busy` is true while it runs.
  const [error, submitAction, busy] = useActionState(async () => {
    try {
      if (isRegister) {
        await register(username, password);
      } else {
        await login(username, password);
      }
      navigate("/");
      return "";
    } catch (submitError) {
      return submitError instanceof Error ? submitError.message : "Something went wrong.";
    }
  }, "");

  if (user) {
    return <Navigate to="/" replace />;
  }

  const title = isRegister ? "Create account" : "Login";
  return (
    <section className="mx-auto mt-6 max-w-md rounded-3xl border border-white/10 bg-slate-900/80 p-8 shadow-2xl shadow-sky-950/50">
      <h2 className="text-2xl font-semibold text-white">{title}</h2>
      <p className="mt-2 text-sm text-slate-400">
        {isRegister
          ? "Pick a username (3-32 letters, numbers, or _) and a password (at least 6 characters). Then you can save worlds."
          : "Log in to save your worlds and open them later."}
      </p>
      <form className="mt-6 space-y-4" action={submitAction}>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">Username</span>
          <input
            className="w-full rounded-2xl border border-white/15 bg-slate-800 px-4 py-3 text-slate-100"
            autoComplete="username"
            onChange={(event) => setUsername(event.target.value)}
            value={username}
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-slate-300">Password</span>
          <input
            className="w-full rounded-2xl border border-white/15 bg-slate-800 px-4 py-3 text-slate-100"
            autoComplete={isRegister ? "new-password" : "current-password"}
            onChange={(event) => setPassword(event.target.value)}
            type="password"
            value={password}
          />
        </label>
        {error ? (
          <p role="alert" className="rounded-2xl bg-rose-500/15 px-4 py-3 text-sm text-rose-200">
            {error}
          </p>
        ) : null}
        <button className="w-full rounded-2xl bg-sky-400 px-4 py-3 font-semibold text-slate-950 hover:bg-sky-300" disabled={busy} type="submit">
          {busy ? "Please wait..." : title}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-400">
        {isRegister ? (
          <>
            Already have an account?{" "}
            <Link className="text-sky-300 underline" to="/login">
              Log in
            </Link>
          </>
        ) : (
          <>
            New here?{" "}
            <Link className="text-sky-300 underline" to="/register">
              Create an account
            </Link>
          </>
        )}
      </p>
    </section>
  );
}
