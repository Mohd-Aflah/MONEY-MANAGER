export type Theme = "light" | "dark" | "system";

const mq = () => window.matchMedia("(prefers-color-scheme: dark)");

export function resolveTheme(theme: Theme): "light" | "dark" {
  if (theme === "system") return mq().matches ? "dark" : "light";
  return theme;
}

export function getStoredTheme(): Theme {
  const t = localStorage.getItem("mm_theme");
  return t === "light" || t === "dark" || t === "system" ? t : "system";
}

export function applyTheme(theme: Theme) {
  const resolved = resolveTheme(theme);
  document.documentElement.setAttribute("data-theme", resolved);
  document.documentElement.style.colorScheme = resolved;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#09090b" : "#ffffff");
  localStorage.setItem("mm_theme", theme);
}

let watching = false;
export function initTheme(): Theme {
  const stored = getStoredTheme();
  applyTheme(stored);
  if (!watching) {
    watching = true;
    // Only follow the OS when the user picked "system" (checked at change time, not at startup).
    mq().addEventListener("change", () => {
      if (getStoredTheme() === "system") applyTheme("system");
    });
  }
  return stored;
}
