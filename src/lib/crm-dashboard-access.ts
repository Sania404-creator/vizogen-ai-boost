/** Remembers the main admin's own sign-in while they view a team member's dashboard. */
const KEY = "vizogen-crm-main-admin-return";

export interface ReturnSession {
  access_token: string;
  refresh_token: string;
  viewing: string;
}

export function readReturnSession(): ReturnSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ReturnSession>;
    if (!parsed.access_token || !parsed.refresh_token) return null;
    return {
      access_token: parsed.access_token,
      refresh_token: parsed.refresh_token,
      viewing: parsed.viewing ?? "team member",
    };
  } catch {
    return null;
  }
}

export function saveReturnSession(session: ReturnSession) {
  window.localStorage.setItem(KEY, JSON.stringify(session));
}

export function clearReturnSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(KEY);
}
