import { getAdminAppCheck } from "@/lib/firebase/admin";

export async function verifyAppCheckRequest(request: Request): Promise<boolean> {
  if (
    (process.env.NODE_ENV !== "production" &&
      process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATORS === "true") ||
    process.env.FIREBASE_APPCHECK_ENFORCE !== "true"
  ) {
    return true;
  }

  const token = request.headers.get("X-Firebase-AppCheck");
  if (!token) return false;

  try {
    await getAdminAppCheck().verifyToken(token);
    return true;
  } catch {
    return false;
  }
}
