export function safeReturnPath(value: string | null | undefined) {
  if (
    !value ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\") ||
    /[\u0000-\u001f]/.test(value)
  )
    return "/area-reservada";
  try {
    const url = new URL(value, "https://sratalaiense.vercel.app");
    if (
      url.origin !== "https://sratalaiense.vercel.app" ||
      url.pathname === "/login"
    )
      return "/area-reservada";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/area-reservada";
  }
}
