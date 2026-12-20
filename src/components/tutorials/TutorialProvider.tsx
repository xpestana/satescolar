import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import { useTutorials } from "@/hooks/useTutorials";
import { useAuth } from "@/hooks/useAuth";
import { useBillingMode } from "@/hooks/useBillingMode";
import { useSchoolModules } from "@/hooks/useSchoolModules";
import { useRouteModule } from "@/components/modules/RouteModuleContext";
import { isRequirementMet } from "@/lib/modules/moduleRequirement";
import { isSellableModuleKey } from "@/lib/modules/moduleCatalog";
import {
  findTutorialForPath,
  needsBillingMode,
  shouldAutoOpen,
  tutorialForAudience,
} from "@/lib/tutorials/tutorialRules";
import { TutorialContext } from "./TutorialContext";
import { TutorialDialog } from "./TutorialDialog";

/** Wait a moment so the screen paints before the window shows up. */
const AUTO_OPEN_DELAY_MS = 700;

/**
 * Shows the tutorial of each screen the first time the user lands on it (docs/desc/22-tutoriales.md).
 * Mounted once in DashboardLayout, which knows the route, the role and the route's module.
 */
export function TutorialProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const routeModule = useRouteModule();
  const { isActive, isResolved } = useSchoolModules();
  const { role, tutorials, statuses, statusKnown, setStatus } = useTutorials();

  const { context } = useAuth();
  const matched = useMemo(
    () => findTutorialForPath(tutorials, role, pathname),
    [tutorials, role, pathname],
  );
  // Payment screens differ between per-student and per-family billing: steps can target one.
  const wantsBillingMode = needsBillingMode(matched);
  const billing = useBillingMode(
    wantsBillingMode ? (context?.schoolId ?? null) : null,
  );
  const billingMode =
    wantsBillingMode && !billing.isLoading ? billing.billingMode : null;
  const current = useMemo(
    () => (matched ? tutorialForAudience(matched, billingMode) : null),
    [matched, billingMode],
  );
  const [openId, setOpenId] = useState<string | null>(null);
  const [session, setSession] = useState(0);
  // "Cerrar" hides it only while the user stays on this screen.
  const [dismissedPath, setDismissedPath] = useState<string | null>(null);

  useEffect(() => {
    setDismissedPath((prev) => (prev === pathname ? prev : null));
  }, [pathname]);

  const moduleAvailable =
    (!routeModule || (isResolved && isRequirementMet(routeModule, isActive))) &&
    (!current?.moduleKey ||
      !isSellableModuleKey(current.moduleKey) ||
      (isResolved && isActive(current.moduleKey)));

  const status = current ? statuses[current.id] : undefined;
  const autoOpen = shouldAutoOpen({
    tutorial: current,
    status,
    statusKnown,
    dismissed: dismissedPath === pathname,
    moduleAvailable: moduleAvailable && (!wantsBillingMode || !!billingMode),
  });

  const open = useCallback((id: string) => {
    setOpenId(id);
    setSession((s) => s + 1);
  }, []);

  useEffect(() => {
    if (!autoOpen || !current || openId) return;
    const timer = setTimeout(() => open(current.id), AUTO_OPEN_DELAY_MS);
    return () => clearTimeout(timer);
  }, [autoOpen, current, openId, open]);

  const openCurrent = useCallback(() => {
    if (current) open(current.id);
  }, [current, open]);

  const value = useMemo(
    () => ({ current, openCurrent }),
    [current, openCurrent],
  );
  const isOpen = !!current && openId === current.id;

  const handleClose = () => {
    setOpenId(null);
    if (status === undefined) setDismissedPath(pathname);
  };
  const handleSkip = () => {
    if (current && status !== "completed") setStatus(current.id, "skipped");
    setOpenId(null);
  };
  const handleComplete = () => {
    if (current) setStatus(current.id, "completed");
  };

  return (
    <TutorialContext.Provider value={value}>
      {children}
      {isOpen && current && (
        <TutorialDialog
          key={session}
          tutorial={current}
          alreadyCompleted={status === "completed"}
          onClose={handleClose}
          onSkip={handleSkip}
          onComplete={handleComplete}
        />
      )}
    </TutorialContext.Provider>
  );
}
