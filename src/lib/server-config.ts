// Only the isolated browser test server uses the second loopback port.
export const apiOrigin = process.env.TITIPAN_UI_TEST === "1" ? "http://127.0.0.1:8418" : "http://127.0.0.1:8417";
