import { useState } from "react";
import { ArrowRight, Layers } from "lucide-react";
import { api, message, type User } from "./api";
import { Spinner } from "./progress";
import "./login.css";

export default function Login({ demos }: { demos: User[] }) {
  const [register, setRegister] = useState(false);
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const action = register ? "Create account" : "Sign in";
  async function enter(path: string, data: object, key: string) {
    setPending(key);
    setError("");
    try {
      await api(path, "POST", data);
      location.reload();
    } catch (e) {
      setError(message(e));
      setPending("");
    }
  }
  return (
    <main className="login">
      <div className="login-panel">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            enter(
              register ? "register" : "login",
              Object.fromEntries(new FormData(e.currentTarget)),
              "form",
            );
          }}
        >
          <div className="brand">
            <Layers />
            Folio
          </div>
          <h1>{register ? "Create your account" : "Welcome back"}</h1>
          <p>
            {register
              ? "Start a personal workspace."
              : "Sign in to your workspace."}
          </p>
          {register && (
            <label>
              Full name
              <input
                name="name"
                autoComplete="name"
                required
                maxLength={60}
                pattern=".*\S.*"
              />
            </label>
          )}
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          <label>
            Password
            <input
              name="password"
              type="password"
              autoComplete={register ? "new-password" : "current-password"}
              required
              minLength={12}
              maxLength={128}
              placeholder="At least 12 characters"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={!!pending}>
            {action}
            {pending === "form" ? <Spinner label={action} /> : <ArrowRight />}
          </button>
          <button
            className="toggle"
            type="button"
            disabled={!!pending}
            onClick={() => {
              setRegister(!register);
              setError("");
            }}
          >
            {register
              ? "Already have an account? Sign in"
              : "New to Folio? Create account"}
          </button>
        </form>
        <section>
          <h2>Try a demo account</h2>
          <p>
            Pick a teammate to explore editing and sharing. No password needed.
          </p>
          {demos.map((u) => (
            <button
              key={u.id}
              disabled={!!pending}
              onClick={() => enter("session", { user: u.id }, u.id)}
            >
              <b>
                {u.name
                  .split(" ")
                  .map((part) => part[0])
                  .join("")}
              </b>
              {u.name}
              {pending === u.id ? (
                <Spinner label="Opening workspace" />
              ) : (
                <ArrowRight />
              )}
            </button>
          ))}
          <small>
            Everyone can open these demo accounts. Use sample documents only.
          </small>
        </section>
      </div>
    </main>
  );
}
