import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const familyWelcomeEmailSettingKey = (schoolId: string) => ["family-welcome-email-setting", schoolId];

/**
 * Whether the school sends the welcome email when it creates a family
 * (`schools.send_family_welcome_email`, default on). It is changed from the Add Family modal:
 * the `create-family` function saves the choice sent with each new family.
 */
export function useFamilyWelcomeEmailSetting(schoolId: string) {
  return useQuery({
    queryKey: familyWelcomeEmailSettingKey(schoolId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("schools")
        .select("send_family_welcome_email")
        .eq("id", schoolId)
        .maybeSingle();
      if (error) throw error;
      return data?.send_family_welcome_email !== false;
    },
    enabled: !!schoolId,
  });
}
