/**
 * Client provider stack, so the root layout can stay a server component.
 *
 * Order is load-bearing: the settings and the store both read the signed-in user, and the settings
 * also put the account's world on screen, so they sit inside the theme. The store is mounted above
 * the pages because they share one archive, and because the chrome asks it whether the account is
 * read-only. `AccountBoundary` is innermost: it remounts the pages, never the providers, when a
 * different account signs in.
 */
"use client";

import { useEffect, type ReactNode } from "react";
import AccountBoundary from "../components/AccountBoundary";
import { AuthProvider } from "../hooks/useAuth";
import { SettingsProvider } from "../hooks/useSettings";
import { TaskStoreProvider } from "../hooks/useTaskStore";
import { ThemeProvider } from "../hooks/useTheme";

const Providers = ({ children }: { children: ReactNode }) => {
  // An earlier build kept a running session under this key. Nothing reads it any more; left
  // behind, it would be a few hundred bytes of someone's task title in storage for ever.
  useEffect(() => {
    try {
      localStorage.removeItem("chronostep.timer.v1");
    } catch {
      // Site data blocked: there was nothing to keep either.
    }
  }, []);

  return (
    <ThemeProvider>
      <AuthProvider>
        <SettingsProvider>
          <TaskStoreProvider>
            <AccountBoundary>{children}</AccountBoundary>
          </TaskStoreProvider>
        </SettingsProvider>
      </AuthProvider>
    </ThemeProvider>
  );
};

export default Providers;
