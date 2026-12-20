import { useCallback, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import {
  isTutorialRole,
  isTutorialStatus,
  parseTutorial,
  type Tutorial,
  type TutorialRole,
  type TutorialStatus,
} from "@/lib/tutorials/tutorialTypes";

// `tutorials` and `user_tutorial_status` (migration 20261220120000) are not in the generated
// types yet; the rows are validated by parseTutorial / isTutorialStatus instead.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const untyped = supabase as any;

export const tutorialsQueryKey = (role: TutorialRole | null) =>
  ["tutorials", role] as const;
export const tutorialStatusQueryKey = (userId: string | null) =>
  ["tutorial-status", userId] as const;

const TUTORIAL_COLUMNS =
  "id, key, role, route, title, message, steps, module_key, sort_order";

async function fetchTutorials(role: TutorialRole): Promise<Tutorial[]> {
  const { data, error } = await untyped
    .from("tutorials")
    .select(TUTORIAL_COLUMNS)
    .eq("role", role)
    .eq("is_active", true)
    .order("sort_order");
  if (error) throw error;
  return ((data ?? []) as unknown[])
    .map(parseTutorial)
    .filter((t): t is Tutorial => t !== null);
}

async function fetchStatuses(
  userId: string,
): Promise<Record<string, TutorialStatus>> {
  const { data, error } = await untyped
    .from("user_tutorial_status")
    .select("tutorial_id, status")
    .eq("user_id", userId);
  if (error) throw error;
  const map: Record<string, TutorialStatus> = {};
  for (const row of (data ?? []) as {
    tutorial_id: unknown;
    status: unknown;
  }[]) {
    if (typeof row.tutorial_id === "string" && isTutorialStatus(row.status))
      map[row.tutorial_id] = row.status;
  }
  return map;
}

/**
 * Tutorial catalog of the signed-in user's role and what they did with each one.
 * Admins have no tutorials: both queries stay off for them.
 */
export function useTutorials() {
  const { user, userRole, context } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const role = isTutorialRole(userRole) ? userRole : null;
  const userId = role ? (user?.id ?? null) : null;
  const schoolId = context?.schoolId ?? null;

  const catalog = useQuery({
    queryKey: tutorialsQueryKey(role),
    queryFn: () => fetchTutorials(role as TutorialRole),
    enabled: !!role,
    staleTime: 30 * 60 * 1000,
  });

  const statuses = useQuery({
    queryKey: tutorialStatusQueryKey(userId),
    queryFn: () => fetchStatuses(userId as string),
    enabled: !!userId,
    staleTime: 10 * 60 * 1000,
  });

  const mutation = useMutation({
    mutationFn: async ({
      tutorialId,
      status,
    }: {
      tutorialId: string;
      status: TutorialStatus;
    }) => {
      const { error } = await untyped
        .from("user_tutorial_status")
        .upsert(
          {
            user_id: userId,
            tutorial_id: tutorialId,
            school_id: schoolId,
            status,
          },
          { onConflict: "user_id,tutorial_id" },
        );
      if (error) throw error;
    },
    onMutate: async ({ tutorialId, status }) => {
      const key = tutorialStatusQueryKey(userId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous =
        queryClient.getQueryData<Record<string, TutorialStatus>>(key);
      queryClient.setQueryData<Record<string, TutorialStatus>>(key, {
        ...(previous ?? {}),
        [tutorialId]: status,
      });
      return { previous };
    },
    onError: (error, _vars, ctx) => {
      queryClient.setQueryData(tutorialStatusQueryKey(userId), ctx?.previous);
      console.error("Error saving tutorial status:", error);
      toast({
        title: "No se pudo guardar el tutorial",
        description:
          "Volverá a aparecer la próxima vez que entres a esta pantalla.",
        variant: "destructive",
      });
    },
  });

  const { mutate } = mutation;
  const setStatus = useCallback(
    (tutorialId: string, status: TutorialStatus) => {
      if (userId) mutate({ tutorialId, status });
    },
    [mutate, userId],
  );

  return useMemo(
    () => ({
      role,
      tutorials: catalog.data ?? [],
      statuses: statuses.data ?? {},
      statusKnown: statuses.isSuccess,
      setStatus,
    }),
    [role, catalog.data, statuses.data, statuses.isSuccess, setStatus],
  );
}
