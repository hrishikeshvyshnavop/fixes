import { auth } from "@/lib/neon-auth";

// Neon Auth route protection: refreshes the session cookie and redirects signed-out
// visitors to /login. Pages still check the session themselves via requireUser().
// Public: auth pages, invite links, the widget sign-in popup, the widget API/script and the demo page.
export default auth.middleware({
  loginUrl: "/login",
  publicRoutes: ["/login", "/signup", "/invite", "/widget/auth", "/api/widget", "/api/mcp", "/api/avatars", "/widget.js", "/demo.html"],
});

// Icons, the web manifest and social share images must load signed out (browsers, Slack, X… fetch them anonymously).
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\.ico|icon\.svg|apple-icon\.png|icon-192\.png|icon-512\.png|icon-maskable-512\.png|opengraph-image|twitter-image|manifest\.webmanifest|robots\.txt|sitemap\.xml).*)",
  ],
};
