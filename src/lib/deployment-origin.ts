// The original connected build keeps its own origin. An independent build
// must never send a bearer token to a fallback deployment.
export function validateDeploymentOrigin(value: string | undefined) {
  if (!value) throw new Error("Endereço público do DentalFlow não configurado.");
  const url = new URL(value);
  if (url.protocol !== "https:" || url.origin !== value || url.username || url.password ||
      !url.hostname.includes(".") || /(^|\.)(lovable\.app|lovableproject\.com|supabase\.co)$/i.test(url.hostname)) {
    throw new Error("Endereço público do DentalFlow inválido.");
  }
  return url.origin;
}

export function deployedOrigin(): string {
  if (import.meta.env.VITE_DF_TARGET === "commercial") {
    const origin = import.meta.env.VITE_DF_PUBLIC_ORIGIN;
    if (import.meta.env.VITE_DF_INDEPENDENT !== "true" || origin !== "https://arcovya.com.br" ||
        (typeof window !== "undefined" ? window.location.origin !== origin : process.env.DF_PUBLIC_ORIGIN !== origin)) {
      throw new Error("Origem comercial do Arcovya inválida.");
    }
    return origin;
  }
  if (import.meta.env.VITE_DF_INDEPENDENT === "true") {
    const configured = import.meta.env.VITE_DF_PUBLIC_ORIGIN;
    if (configured) return validateDeploymentOrigin(configured);
    if (typeof window === "undefined") return validateDeploymentOrigin(process.env.DF_PUBLIC_ORIGIN);
    throw new Error("Configure o endereço HTTPS antes de gerar o aplicativo instalado.");
  }
  return "https://dtfipo.lovable.app";
}
export function installedApi(path: `/api/billing/${string}`): string {
  return deployedOrigin() + path;
}
