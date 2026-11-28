import { Outlet } from "react-router";
import { AuthSplitLayout } from "@/features/auth/components/AuthSplitLayout";
import { applyAuthCookies, fetchAuthState } from "@/lib/auth.server";
import { privateMeta } from "@/lib/seo";
import type { Route } from "./+types/OrgAuthLayout";

export function meta() {
  return privateMeta();
}

export async function loader({ request }: Route.LoaderArgs) {
  const auth = await fetchAuthState(request);
  return applyAuthCookies(auth, { me: auth.me });
}

/** Sign-in and company selection for the enterprise console. */
export default function OrgAuthLayout() {
  return (
    <AuthSplitLayout space="enterprise">
      <Outlet />
    </AuthSplitLayout>
  );
}
