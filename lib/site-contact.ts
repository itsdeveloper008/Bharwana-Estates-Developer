/**
 * Single source for public contact details (footer, FAQ, SEO).
 * Keep phone/email in sync with navbar CALL US / WhatsApp float.
 */

export const SITE_PHONE_DISPLAY = "+92 300 1713811";
export const SITE_PHONE_E164 = "+923001713811";
export const SITE_EMAIL = "info@bharwanaestates.com";

/** Postal / office lines for <address> blocks (order preserved). */
export const SITE_OFFICE_ADDRESS_LINES = [
  "House #F698, Buch Villas Phase 2",
  "Multan, Pakistan, 60000",
] as const;

/** Single-line form for structured data / plain text. */
export const SITE_OFFICE_ADDRESS =
  "House #F698, Buch Villas Phase 2, Multan, Pakistan, 60000";

/** WhatsApp number in wa.me form (no "+"); same line as the phone. */
export const SITE_WHATSAPP_E164 = "923001713811";

/**
 * Office hours shown on /contact, e.g. [{ days: "Monday – Saturday", hours: "10:00 am – 7:00 pm" }].
 * Left empty until the office confirms them; the Contact page hides the block while empty.
 */
export const SITE_OFFICE_HOURS: readonly { days: string; hours: string }[] = [];

/**
 * Footer social profiles. Empty string keeps the icon disabled until a URL is set.
 */
export const SITE_SOCIAL = {
  facebook: "https://www.facebook.com/share/1CDUm6Aj5n/",
  instagram: "https://www.instagram.com/bharwanaestates",
  linkedin: "https://www.linkedin.com/company/bharwana-estates-developer/",
  youtube: "https://www.youtube.com/@bharwanaestates",
  tiktok: "https://www.tiktok.com/@bharwanaestates",
} as const;
