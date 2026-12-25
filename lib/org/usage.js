import { createClient } from '@/utils/supabase/server'

// How many projects and members an organization has right now; a count is null when it couldn't be read.
// Projects are counted the way createProjectAction checks the limit, members the way Settings > Members lists them.
export async function getOrganizationUsage(organizationId) {
  const supabase = await createClient()
  const [projects, members] = await Promise.all([
    supabase
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', organizationId)
      .is('deleted_at', null),
    supabase.rpc('organization_members', { p_org: organizationId }),
  ])

  if (projects.error) console.error('[org.usage.projects]', projects.error.message)
  if (members.error) console.error('[org.usage.members]', members.error.message)

  return {
    projects: projects.error ? null : (projects.count ?? 0),
    members: members.error ? null : (members.data || []).length,
  }
}
