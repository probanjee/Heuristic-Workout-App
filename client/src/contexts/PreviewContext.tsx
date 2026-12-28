import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

const PREVIEW_STORAGE_KEY = "heuristic-ui-preview-v1";
const WELCOME_DISMISSED_KEY = "heuristic-welcome-auth-dismissed-v1";

interface PreviewContextType {
  isPreviewMode: boolean;
  enterPreview: () => void;
  exitPreview: () => void;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  hasDismissedWelcomeAuth: boolean;
  markWelcomeAuthDismissed: () => void;
}

const PreviewContext = createContext<PreviewContextType>({
  isPreviewMode: true,
  enterPreview: () => {},
  exitPreview: () => {},
  isAuthModalOpen: false,
  openAuthModal: () => {},
  closeAuthModal: () => {},
  hasDismissedWelcomeAuth: false,
  markWelcomeAuthDismissed: () => {},
});

export function PreviewProvider({ children }: { children: React.ReactNode }) {
  const [isPreviewMode, setIsPreviewMode] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("preview") === "1" || params.get("sandbox") === "1") {
        window.sessionStorage.setItem(PREVIEW_STORAGE_KEY, "1");
        return true;
      }
      if (window.sessionStorage.getItem(PREVIEW_STORAGE_KEY) === "0") {
        return false;
      }
      if (window.localStorage.getItem("fitness-runtime-user-info")) {
        return false;
      }
      return true;
    } catch {
      return true;
    }
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [hasDismissedWelcomeAuth, setHasDismissedWelcomeAuth] =
    useState<boolean>(() => {
      try {
        return window.sessionStorage.getItem(WELCOME_DISMISSED_KEY) === "1";
      } catch {
        return false;
      }
    });

  useEffect(() => {
    try {
      window.sessionStorage.setItem(
        PREVIEW_STORAGE_KEY,
        isPreviewMode ? "1" : "0"
      );
    } catch {
      // sessionStorage unavailable
    }
  }, [isPreviewMode]);

  const enterPreview = useCallback(() => setIsPreviewMode(true), []);
  const exitPreview = useCallback(() => setIsPreviewMode(false), []);
  const openAuthModal = useCallback(() => setIsAuthModalOpen(true), []);
  const markWelcomeAuthDismissed = useCallback(() => {
    setHasDismissedWelcomeAuth(true);
    try {
      window.sessionStorage.setItem(WELCOME_DISMISSED_KEY, "1");
    } catch {
      // sessionStorage unavailable
    }
  }, []);
  const closeAuthModal = useCallback(() => {
    setIsAuthModalOpen(false);
    markWelcomeAuthDismissed();
  }, [markWelcomeAuthDismissed]);

  return (
    <PreviewContext.Provider
      value={{
        isPreviewMode,
        enterPreview,
        exitPreview,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        hasDismissedWelcomeAuth,
        markWelcomeAuthDismissed,
      }}
    >
      {children}
    </PreviewContext.Provider>
  );
}

export function usePreviewMode() {
  return useContext(PreviewContext);
}
