// Both the /api rewrite and the admin session guard must use the same origin.
export const apiOrigin = process.env.TITIPAN_UI_TEST === "1" ? "http://127.0.0.1:8418"
  : process.env.TITIPAN_API_ORIGIN || (process.env.VERCEL_ENV === "production"
    ? "https://titipan.129-225-1-48.sslip.io" : "http://127.0.0.1:8417");
