import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { cookies } from "next/headers";
import { sanitizeRedirectPath } from "@/lib/auth-utils";

const AUTH_NEXT_COOKIE = "auth_next";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // Prefer "next" from URL; fallback to cookie (OAuth redirects can drop query params)
  const cookieStore = await cookies();
  let next = searchParams.get("next");
  if (!next || next === "/") {
    const stored = cookieStore.get(AUTH_NEXT_COOKIE)?.value;
    if (stored) {
      next = stored;
    } else {
      next = "/profile";
    }
  }

  const safeNext = sanitizeRedirectPath(next);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      revalidatePath("/", "layout");

      const isLocalEnv =
        process.env.NODE_ENV === "development" ||
        (!process.env.VERCEL &&
          !!process.env.TRACKING_SANDBOX &&
          origin === process.env.NEXT_PUBLIC_APP_URL);
      const redirectUrl = new URL(safeNext, origin);
      if (!isLocalEnv) redirectUrl.protocol = "https:";
      const res = NextResponse.redirect(redirectUrl);
      res.cookies.delete(AUTH_NEXT_COOKIE);
      return res;
    }
  }

  return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}
