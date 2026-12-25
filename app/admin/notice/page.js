// Notice banner admin surface — the strip above the topbar is driven by
// public.dash_notices and renders nothing when no notice is live.

import { createClient } from "@/utils/supabase/server";
import { requireUser } from "@/supabase/user/getUser";
import { isContentEditor } from "@/lib/studio/access";
import { StudioNoAccess } from "@/components/content-studio/studio-shell";
import { listNotices } from "@/lib/notices/queries";
import { NoticeManager } from "@/components/admin/notices/notice-manager";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Notice Banner · Geiger",
};

export default async function AdminNoticePage() {
  const supabase = await createClient();
  await requireUser(supabase, "/login?next=/admin/notice");
  if (!(await isContentEditor(supabase))) {
    return (
      <StudioNoAccess
        title="Admin is for content editors"
        description="Only content editors can manage the site-wide notice. Ask an existing editor to add your account to the content editors list."
      />
    );
  }

  const notices = await listNotices();

  return <NoticeManager notices={notices} />;
}
