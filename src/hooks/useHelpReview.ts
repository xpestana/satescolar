import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { HelpCategory, HelpChatRole } from "@/lib/help/helpChat";
import type { HelpQuestion, ReviewStatus } from "@/lib/help/helpReview";

// `help_messages` and `help_usage_daily` (migration 20261221900000) are not in the generated types
// yet; rows are mapped here. RLS: only the SAT admin reads them.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const untyped = supabase as any;

/** PostgREST returns at most 1000 rows: the newest ones of the period. */
export const REVIEW_MAX_ROWS = 1000;
const UPDATE_CHUNK = 100;
const REVIEW_KEY = ["admin-help-review"] as const;

interface Row {
  id: string;
  conversation_id: string;
  school_id: string | null;
  role: HelpChatRole;
  route: string;
  question: string;
  answer: string;
  category: HelpCategory;
  sources: string[] | null;
  feedback: 1 | -1 | null;
  review_status: ReviewStatus;
  created_at: string;
  schools: { name: string } | null;
}

const toQuestion = (r: Row): HelpQuestion => ({
  id: r.id,
  conversationId: r.conversation_id,
  schoolId: r.school_id,
  schoolName: r.schools?.name ?? "Sin colegio",
  role: r.role,
  route: r.route,
  question: r.question,
  answer: r.answer,
  category: r.category,
  sources: r.sources ?? [],
  feedback: r.feedback,
  reviewStatus: r.review_status,
  createdAt: r.created_at,
});

/** Questions of the last `days` days and today's AI usage (UTC day, as Cloudflare counts it). */
export function useHelpReview(days: number) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const questions = useQuery({
    queryKey: [...REVIEW_KEY, "questions", days],
    queryFn: async () => {
      const since = new Date(Date.now() - days * 86_400_000).toISOString();
      const { data, error } = await untyped
        .from("help_messages")
        .select(
          "id, conversation_id, school_id, role, route, question, answer, category, sources, feedback, review_status, created_at, schools(name)",
        )
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(REVIEW_MAX_ROWS);
      if (error) throw error;
      return (data as Row[]).map(toQuestion);
    },
  });

  const usage = useQuery({
    queryKey: [...REVIEW_KEY, "usage"],
    queryFn: async () => {
      const { data, error } = await untyped
        .from("help_usage_daily")
        .select("neurons, requests")
        .eq("day", new Date().toISOString().slice(0, 10))
        .maybeSingle();
      if (error) throw error;
      return { neurons: Number(data?.neurons ?? 0), requests: Number(data?.requests ?? 0) };
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ ids, status }: { ids: string[]; status: ReviewStatus }) => {
      for (let i = 0; i < ids.length; i += UPDATE_CHUNK) {
        const { error } = await untyped
          .from("help_messages")
          .update({ review_status: status })
          .in("id", ids.slice(i, i + UPDATE_CHUNK));
        if (error) throw error;
      }
    },
    onError: () =>
      toast({ title: "No se pudo guardar", description: "Intenta de nuevo.", variant: "destructive" }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: [...REVIEW_KEY, "questions"] }),
  });

  return {
    questions: questions.data ?? [],
    isLoading: questions.isLoading,
    error: questions.error,
    usage: usage.data ?? null,
    setStatus,
  };
}
