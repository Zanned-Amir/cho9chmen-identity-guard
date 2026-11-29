import {
  index,
  layout,
  prefix,
  route,
  type RouteConfig,
} from "@react-router/dev/routes";

export default [
  layout("./layouts/RootLayout.tsx", [
    index("./pages/landing/LandingPage.tsx"),
    route("install", "./pages/landing/InstallPage.tsx"),
    route("entreprises/demande", "./pages/landing/CompanyRequestPage.tsx"),

    // Platform backoffice (our team): brand registry, guard policy, counters.
    layout("./layouts/BackofficeLayout.tsx", [
      ...prefix("backoffice", [
        index("./pages/backoffice/BackofficeIndexRedirect.tsx"),
        route(
          "overview/dashboard",
          "./pages/backoffice/overview/DashboardPage.tsx",
        ),

        // Identity Guard configuration. Static "new" before ":brand_id".
        route("shield/brands", "./pages/backoffice/shield/BrandsPage.tsx"),
        route(
          "shield/brands/new",
          "./pages/backoffice/shield/BrandFormPage.tsx",
          { id: "brand-new" },
        ),
        route(
          "shield/brands/:brand_id",
          "./pages/backoffice/shield/BrandFormPage.tsx",
          { id: "brand-edit" },
        ),
        route("shield/policy", "./pages/backoffice/shield/PolicyPage.tsx"),
        route("shield/feedback", "./pages/backoffice/shield/FeedbackPage.tsx"),
        route("shield/companies", "./pages/backoffice/shield/CompaniesPage.tsx"),
        route("shield/pricing", "./pages/backoffice/shield/PricingPage.tsx"),
        route("shield/reports", "./pages/backoffice/shield/ReportsPage.tsx"),
        route("shield/company-requests", "./pages/backoffice/shield/CompanyRequestsPage.tsx"),
        route("notifications", "./pages/backoffice/NotificationsPage.tsx"),

        // Team & roles.
        route(
          "team/members",
          "./pages/backoffice/team-role/members/MembersPage.tsx",
        ),
        route(
          "team/members/new",
          "./pages/backoffice/team-role/members/MembersCreatePage.tsx",
        ),
        route(
          "team/members/corbeille",
          "./pages/backoffice/team-role/members/MembersTrashPage.tsx",
        ),
        route(
          "team/members/:id",
          "./pages/backoffice/team-role/members/MemberDetailsPage.tsx",
        ),
        route("team/roles", "./pages/backoffice/team-role/roles/RolesPage.tsx"),
        route(
          "team/roles/new",
          "./pages/backoffice/team-role/roles/RolesCreatePage.tsx",
        ),
        route(
          "team/roles/:role_id",
          "./pages/backoffice/team-role/roles/RoleDetailsPage.tsx",
        ),
        route(
          "team/sessions",
          "./pages/backoffice/team-role/sessions/SessionsPage.tsx",
        ),
        route(
          "team/sessions/:session_id",
          "./pages/backoffice/team-role/sessions/SessionDetailsPage.tsx",
        ),
        route(
          "team/system-logs",
          "./pages/backoffice/team-role/SystemLogsPage.tsx",
        ),

        // Settings.
        route(
          "settings/profile",
          "./pages/backoffice/settings/ProfileSettingsPage.tsx",
        ),
        route(
          "settings/security",
          "./pages/backoffice/settings/SecuritySettingsPage.tsx",
        ),

      ]),
    ]),

    layout("./layouts/BackofficeAuthLayout.tsx", [
      ...prefix("backoffice/auth", [
        route("login", "./pages/backoffice/auth/LoginBaPage.tsx"),
        route(
          "forget-password",
          "./pages/backoffice/auth/ForgetPasswordBaPage.tsx",
        ),
        route(
          "reset-password",
          "./pages/backoffice/auth/ResetPasswordBaPage.tsx",
        ),
        route("verify-otp", "./pages/backoffice/auth/VerifyOtpBaPage.tsx"),
        route(
          "reset-link-sent",
          "./pages/backoffice/auth/ResetLinkPage.tsx",
        ),
        route("set-password", "./pages/backoffice/auth/SetPasswordPage.tsx"),
      ]),
    ]),

    // Enterprise console (a company's IT admin).
    layout("./layouts/OrgLayout.tsx", [
      ...prefix("org", [
        index("./pages/org/OrgIndexRedirect.tsx"),
        route("overview", "./pages/org/OrgOverviewPage.tsx"),
        route("protection", "./pages/org/OrgProtectionPage.tsx"),
        route("enrollment", "./pages/org/OrgEnrollmentPage.tsx"),
        route("members", "./pages/org/OrgMembersPage.tsx"),
        route("members/:userId", "./pages/org/OrgMemberDetailPage.tsx"),
        route("devices", "./pages/org/OrgDevicesPage.tsx"),
        route("insights", "./pages/org/OrgInsightsPage.tsx"),
        route("notifications", "./pages/org/OrgNotificationsPage.tsx"),
      ]),
    ]),
    layout("./layouts/OrgAuthLayout.tsx", [
      route("org/auth/login", "./pages/org/OrgLoginPage.tsx"),
      route("org/select", "./pages/org/OrgSelectPage.tsx"),
    ]),

    route("403", "./pages/errors/ForbiddenPage.tsx"),
    route("error", "./pages/errors/ErrorPage.tsx"),
    route("*", "./pages/errors/NotFoundPage.tsx"),
  ]),
] satisfies RouteConfig;
