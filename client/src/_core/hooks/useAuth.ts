import { trpc } from "@/lib/trpc";
import { useCallback, useMemo } from "react";

export function useAuth() {
  const utils = trpc.useUtils();
  const meQuery = trpc.auth.me.useQuery(undefined, {
    retry: false,
    refetchOnWindowFocus: false,
  });
  const logoutMutation = trpc.auth.logout.useMutation();

  const logout = useCallback(async () => {
    try {
      await logoutMutation.mutateAsync();
    } finally {
      utils.auth.me.setData(undefined, null);
      await utils.auth.me.invalidate();
      try {
        localStorage.removeItem("fitness-runtime-user-info");
        sessionStorage.removeItem("fitness-cookie");
      } catch {
        // storage unavailable
      }
    }
  }, [logoutMutation, utils]);

  const state = useMemo(() => {
    const user = meQuery.data ?? null;

    try {
      if (user) {
        localStorage.setItem(
          "fitness-runtime-user-info",
          JSON.stringify(user)
        );
      } else {
        localStorage.removeItem("fitness-runtime-user-info");
      }
    } catch {
      // storage unavailable
    }

    return {
      user,
      loading: meQuery.isLoading,
      error: meQuery.error ?? null,
      isAuthenticated: Boolean(user),
    };
  }, [meQuery.data, meQuery.error, meQuery.isLoading]);

  return {
    ...state,
    refresh: () => meQuery.refetch(),
    logout,
  };
}
