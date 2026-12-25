// Email management admin surface. The mother project hosts all suite templates,
// their editing, the send log, and cross-app API keys here.

import { createClient } from "@/utils/supabase/server";
import { requireUser } from "@/supabase/user/getUser";
import { isContentEditor } from "@/lib/studio/access";
import { StudioNoAccess } from "@/components/content-studio/studio-shell";
import { getTemplates, getMessages, getApiKeys } from "@/lib/email/queries";
import { EmailManager } from "@/components/admin/emails/email-manager";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Email Studio · Geiger",
};

export default async function AdminEmailsPage() {
  const supabase = await createClient();
  await requireUser(supabase, "/login?next=/admin/emails");
  if (!(await isContentEditor(supabase))) {
    return (
      <StudioNoAccess
        title="Admin is for content editors"
        description="Only content editors can manage email templates, the send log and API keys. Ask an existing editor to add your account to the content editors list."
      />
    );
  }

  const [templates, messages, apiKeys] = await Promise.all([
    getTemplates(),
    getMessages(),
    getApiKeys(),
  ]);

  return (
    <EmailManager templates={templates} messages={messages} apiKeys={apiKeys} />
  );
}
