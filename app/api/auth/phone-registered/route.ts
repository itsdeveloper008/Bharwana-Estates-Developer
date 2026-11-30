import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { isValidPhoneE164, normalizePhoneE164 } from "@/lib/phone-format";

/**
 * Every way people type the same mobile into a profile's Phone box ("03001234567",
 * "+92 300 1234567", "0300-1234567" …). Profiles keep the number as typed.
 */
function typedForms(e164: string): string[] {
  const local = e164.slice(3); // 3001234567
  const [a, b] = [local.slice(0, 3), local.slice(3)];
  return [
    e164,
    `92${local}`,
    `0${local}`,
    local,
    `0${a} ${b}`,
    `0${a}-${b}`,
    `+92 ${local}`,
    `+92 ${a} ${b}`,
    `+92-${a}-${b}`,
    `92 ${a} ${b}`,
  ];
}

/** True when any profile (e.g. an email sign-up) already lists this mobile in its Phone box. */
async function usedOnAProfile(e164: string): Promise<boolean> {
  const snap = await getAdminDb().collection("users").where("phone", "in", typedForms(e164)).limit(1).get();
  return !snap.empty;
}

/**
 * Signup pre-check: is this E.164 phone already tied to a Firebase Auth user, or
 * typed as the phone number of an existing account (email sign-up)?
 * Uses Admin SDK when configured. If Admin is unavailable, returns checkSkipped
 * so the client can continue the OTP flow (verify step still catches existing accounts).
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { phone?: string };
    const phone = normalizePhoneE164(String(body.phone ?? ""));
    if (!isValidPhoneE164(phone) || !/^\+923\d{9}$/.test(phone)) {
      return NextResponse.json({ error: "invalid_phone" }, { status: 400 });
    }

    if (!isFirebaseAdminConfigured()) {
      return NextResponse.json({ registered: null, checkSkipped: true });
    }

    try {
      await getAdminAuth().getUserByPhoneNumber(phone);
      // phoneSignIn: the number itself signs in (SMS), so Forgot password by phone works for it.
      return NextResponse.json({ registered: true, phoneSignIn: true, checkSkipped: false });
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? String((error as { code?: string }).code)
          : "";
      if (code === "auth/user-not-found") {
        // An email account may already use this number in its profile.
        const registered = await usedOnAProfile(phone);
        return NextResponse.json({ registered, phoneSignIn: false, checkSkipped: false });
      }
      console.error("[api/auth/phone-registered] lookup failed", error);
      return NextResponse.json({ registered: null, checkSkipped: true });
    }
  } catch (error) {
    console.error("[api/auth/phone-registered] bad request", error);
    return NextResponse.json({ registered: null, checkSkipped: true });
  }
}
