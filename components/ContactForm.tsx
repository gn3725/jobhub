"use client";
import { useEffect, useState } from "react";
import { LIMITS, TOPICS } from "@/lib/contact";

type State = { kind: "idle" | "sending" | "ok" | "err"; msg?: string };

export default function ContactForm({ initialTopic }: { initialTopic?: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });
  const [started, setStarted] = useState(0);
  useEffect(() => setStarted(Date.now()), []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: f.get("name"),
          email: f.get("email"),
          topic: f.get("topic"),
          message: f.get("message"),
          website: f.get("website"),
          t: started,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data.ok) {
        form.reset();
        setStarted(Date.now());
        setState({ kind: "ok", msg: "Thanks! Your message has been sent. We'll reply to your email, usually within 2 working days." });
      } else {
        setState({ kind: "err", msg: data.error || "We couldn't send your message. Please try again." });
      }
    } catch {
      setState({ kind: "err", msg: "You seem to be offline. Please check your connection and try again." });
    }
  }

  const topic = initialTopic && (TOPICS as readonly string[]).includes(initialTopic) ? initialTopic : TOPICS[0];
  return (
    <form className="cform" onSubmit={onSubmit} noValidate={false}>
      <div className="row2">
        <label>
          Your name
          <input name="name" required maxLength={LIMITS.name} autoComplete="name" />
        </label>
        <label>
          Your email
          <input name="email" type="email" required maxLength={LIMITS.email} autoComplete="email" />
        </label>
      </div>
      <label>
        Topic
        <select name="topic" defaultValue={topic}>
          {TOPICS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label>
        Message
        <textarea name="message" required minLength={LIMITS.minMessage} maxLength={LIMITS.message} placeholder="How can we help? For a job, please include its link." />
      </label>
      {/* Honeypot: hidden from people, bots fill it in. */}
      <div className="hp" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <small>
        We use your details only to reply. See our <a href="/privacy#contact">Privacy Policy</a>.
      </small>
      {state.msg && (
        <div className={`cform-msg ${state.kind === "ok" ? "ok" : "err"}`} role={state.kind === "ok" ? "status" : "alert"}>
          {state.msg}
        </div>
      )}
      <button className="btn" type="submit" disabled={state.kind === "sending"}>
        {state.kind === "sending" ? "Sending…" : "Send message"}
      </button>
    </form>
  );
}
