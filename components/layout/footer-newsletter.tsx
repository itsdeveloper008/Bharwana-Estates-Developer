"use client";

import { useState } from "react";
import { toast } from "sonner";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Newsletter sign-up: the only interactive part of the footer. */
export function FooterNewsletter() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function onSubscribe(event: React.FormEvent) {
    event.preventDefault();
    const value = email.trim();
    setSuccessMessage(null);

    if (!value) {
      setFormError("Enter your email address.");
      return;
    }
    if (!EMAIL_RE.test(value)) {
      setFormError("Enter a valid email address.");
      return;
    }
    if (submitting) return;

    setFormError(null);
    setSubmitting(true);
    try {
      // Loaded on submit: a static import would pull the whole Firebase SDK into every page's footer.
      const [{ isFirebaseConfigured }, { createNewsletterSignup }] = await Promise.all([
        import("@/lib/firebase/client"),
        import("@/lib/firestore/inquiries"),
      ]);
      if (!isFirebaseConfigured()) {
        throw new Error("Firebase is not configured");
      }
      await createNewsletterSignup(value);
      setEmail("");
      setSuccessMessage("You’re on the list for new listings.");
      toast.success("You’re on the list for new listings.");
    } catch (error) {
      console.error(error);
      setFormError("Could not save signup. Please try again.");
      toast.error("Could not save signup. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
  <form onSubmit={onSubscribe} className="mt-8" noValidate>
    <label htmlFor="footer-email" className="sr-only">
      Email address
    </label>
    <div className="flex items-end gap-3 border-b border-[rgba(194,163,90,0.28)] pb-1 transition-colors focus-within:border-[#C2A35A]">
      <input
        id="footer-email"
        type="email"
        required
        value={email}
        onChange={(event) => {
          setEmail(event.target.value);
          if (formError) setFormError(null);
          if (successMessage) setSuccessMessage(null);
        }}
        placeholder="Your email address"
        className="h-12 min-w-0 flex-1 bg-transparent text-[15px] text-[#F4F0E6] caret-[#C2A35A] outline-none placeholder:text-[15px] placeholder:text-[#F4F0E6]/45 [&:-webkit-autofill]:[-webkit-text-fill-color:#F4F0E6] [&:-webkit-autofill]:[transition:background-color_9999s_ease-in-out_0s]"
        autoComplete="email"
        aria-invalid={Boolean(formError)}
        aria-describedby={formError ? "footer-email-error" : successMessage ? "footer-email-success" : undefined}
      />
      <button
        type="submit"
        disabled={submitting}
        aria-label="Subscribe to updates"
        className="group mb-1 flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-xl bg-[#C2A35A] text-[#06291C] transition-colors duration-300 hover:bg-[#d0b36a] disabled:opacity-60"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 transition-transform duration-300 group-hover:translate-x-[3px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          aria-hidden
        >
          <path d="M5 12h14M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
    {formError ? (
      <p id="footer-email-error" className="mt-3 text-[13px] text-[#E8B4B4]" role="alert">
        {formError}
      </p>
    ) : successMessage ? (
      <p id="footer-email-success" className="mt-3 text-[13px] text-[#C2A35A]" role="status">
        {successMessage}
      </p>
    ) : null}
  </form>
  );
}
