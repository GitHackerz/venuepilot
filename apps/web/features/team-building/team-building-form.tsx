"use client";

import type { Locale } from "@venuepilot/contracts";
import { useState } from "react";
import { dictionary } from "@/i18n/dictionaries";
import { api } from "@/services";

export function TeamBuildingForm({
  locale,
  minParticipants,
  maxParticipants,
  firstDate,
}: {
  locale: Locale;
  minParticipants: number;
  maxParticipants: number;
  firstDate: string;
}) {
  const copy = dictionary(locale);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [message, setMessage] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setStatus("loading");
    setMessage("");
    try {
      const response = await api.createTeamBuildingLead({
        company: String(form.get("company")),
        contactName: String(form.get("contactName")),
        email: String(form.get("email")),
        phone: String(form.get("phone") || "") || undefined,
        participantCount: Number(form.get("participantCount")),
        preferredDate: String(form.get("preferredDate") || "") || undefined,
        message: String(form.get("message") || "") || undefined,
        locale,
      });
      setStatus("success");
      setMessage(`${copy.team.received} · ${response.reference}`);
      formElement.reset();
    } catch {
      setStatus("error");
      setMessage(copy.team.submitError);
    }
  }
  return (
    <form className="form-grid" onSubmit={submit}>
      <label className="form-field">
        <span>{copy.team.company}</span>
        <input
          className="input"
          name="company"
          autoComplete="organization"
          required
          minLength={2}
        />
      </label>
      <label className="form-field">
        <span>{copy.booking.name}</span>
        <input className="input" name="contactName" autoComplete="name" required minLength={2} />
      </label>
      <label className="form-field">
        <span>{copy.booking.email}</span>
        <input
          className="input"
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          required
        />
      </label>
      <label className="form-field">
        <span>{copy.booking.phone}</span>
        <input
          className="input"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          minLength={8}
          maxLength={24}
        />
      </label>
      <label className="form-field">
        <span>{copy.team.participants}</span>
        <input
          className="input"
          name="participantCount"
          type="number"
          min={minParticipants}
          max={maxParticipants}
          defaultValue={minParticipants}
          required
        />
      </label>
      <label className="form-field">
        <span>{copy.finder.date}</span>
        <input className="input" name="preferredDate" type="date" min={firstDate} />
      </label>
      <label className="form-field full">
        <span>{copy.booking.note}</span>
        <textarea className="input" name="message" maxLength={1500} />
      </label>
      <button
        className="button button-primary form-field full"
        type="submit"
        disabled={status === "loading"}
      >
        {status === "loading" ? copy.booking.submitting : copy.team.submit}
      </button>
      {message && (
        <p
          className="form-status form-field full"
          role={status === "error" ? "alert" : "status"}
          data-state={status}
        >
          {message}
        </p>
      )}
    </form>
  );
}
