"use client";
import { useEffect, useState } from "react";
import type { FeedFilters } from "@/lib/rss";

type State = { kind: "idle" | "sending" | "ok" | "err"; msg?: string };

/** "Get new <what> by email every week": one email field, confirmed by a link in the first email. */
export default function AlertForm({ filters, what }: { filters: FeedFilters; what: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [started, setStarted] = useState(0);
  useEffect(() => setStarted(Date.now()), []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/alerts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: f.get("email"), website: f.get("website"), filters, t: started }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; message?: string };
      setState(res.ok && data.ok ? { kind: "ok", msg: data.message } : { kind: "err", msg: data.error || "Something went wrong. Please try again." });
    } catch {
      setState({ kind: "err", msg: "You seem to be offline. Please try again." });
    }
  }

  return (
    <div className="alert-box">
      <div>
        <h2>Get new {what} by email</h2>
        <p>One email a week with the newest openings. Free, and you can unsubscribe in one click.</p>
      </div>
      {state.kind === "ok" ? (
        <p className="alert-ok" role="status">{state.msg}</p>
      ) : (
        <form onSubmit={onSubmit}>
          <input type="email" name="email" required maxLength={200} placeholder="you@example.com" aria-label="Your email" autoComplete="email" />
          {/* Hidden from people; bots fill it in. */}
          <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px" }} />
          <button className="btn" type="submit" disabled={state.kind === "sending"}>{state.kind === "sending" ? "Sending…" : "Email me weekly"}</button>
          {state.kind === "err" && <p className="alert-err" role="alert">{state.msg}</p>}
        </form>
      )}
    </div>
  );
}
