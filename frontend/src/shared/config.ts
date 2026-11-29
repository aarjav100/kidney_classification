export const config = {
  apiUrl: (import.meta.env["VITE_API_URL"] || "http://localhost:8000").replace(/\/$/, ""),
  useMock: import.meta.env["VITE_USE_MOCK"] === "true",
  apiKey: (import.meta.env["VITE_API_KEY"] as string | undefined) ?? "",
};
