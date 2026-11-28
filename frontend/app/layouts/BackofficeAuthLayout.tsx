import { Outlet } from "react-router";
import {
  applyAuthCookies,
  fetchAuthState,
  isInternalUser,
  redirectWithAuthCookies,
} from "@/lib/auth.server";
import type { Route } from "./+types/BackofficeAuthLayout";
import { privateMeta } from "@/lib/seo";
import { AuthSplitLayout } from "@/features/auth/components/AuthSplitLayout";

/** Every page under this layout is private: kept out of search results,
 * with no canonical, whether or not the page sets its own meta. */
export function meta() {
  return privateMeta();
}

export async function loader({ request }: Route.LoaderArgs) {
  const auth = await fetchAuthState(request);

  if (isInternalUser(auth.me)) {
    throw redirectWithAuthCookies(auth, "/backoffice/overview/dashboard");
  }

  return applyAuthCookies(auth, null);
}

export default function BackofficeAuthLayout() {
  return (
    <AuthSplitLayout space="backoffice">
      <Outlet />
    </AuthSplitLayout>
  );
}
