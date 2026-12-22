create or replace function public.crm_owner_id()
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select u.id from auth.users u
  where lower(u.email) = 'info.vizogen@gmail.com' and u.email_confirmed_at is not null
  order by u.created_at
  limit 1
$$;

create or replace function public.crm_is_owner(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select _user_id is not null and _user_id = public.crm_owner_id()
$$;

revoke execute on function public.crm_owner_id() from public, anon;
revoke execute on function public.crm_is_owner(uuid) from public, anon;
grant execute on function public.crm_owner_id() to authenticated, service_role;
grant execute on function public.crm_is_owner(uuid) to authenticated, service_role;

drop policy crm_leads_select on public.crm_leads;
create policy crm_leads_select on public.crm_leads for select to authenticated
using (
  (crm_can_view_all(auth.uid()) or assigned_to = auth.uid())
  and (
    created_by is distinct from (select public.crm_owner_id())
    or (assigned_to is not null and assigned_to <> (select public.crm_owner_id()))
    or (select auth.uid()) = (select public.crm_owner_id())
  )
);

drop policy crm_leads_update on public.crm_leads;
create policy crm_leads_update on public.crm_leads for update to authenticated
using (
  (crm_can_view_all(auth.uid()) or assigned_to = auth.uid())
  and (
    created_by is distinct from (select public.crm_owner_id())
    or (assigned_to is not null and assigned_to <> (select public.crm_owner_id()))
    or (select auth.uid()) = (select public.crm_owner_id())
  )
)
with check (
  (crm_can_view_all(auth.uid()) or assigned_to = auth.uid())
  and (
    created_by is distinct from (select public.crm_owner_id())
    or (assigned_to is not null and assigned_to <> (select public.crm_owner_id()))
    or (select auth.uid()) = (select public.crm_owner_id())
  )
);

drop policy crm_leads_delete on public.crm_leads;
create policy crm_leads_delete on public.crm_leads for delete to authenticated
using (
  has_role(auth.uid(), 'admin'::app_role)
  and (
    created_by is distinct from (select public.crm_owner_id())
    or (assigned_to is not null and assigned_to <> (select public.crm_owner_id()))
    or (select auth.uid()) = (select public.crm_owner_id())
  )
);

drop policy crm_proposals_select on public.crm_proposals;
create policy crm_proposals_select on public.crm_proposals for select to authenticated
using (
  exists (select 1 from crm_leads l where l.id = crm_proposals.lead_id
          and (crm_can_view_all(auth.uid()) or l.assigned_to = auth.uid()))
  and (
    created_by is distinct from (select public.crm_owner_id())
    or (select auth.uid()) = (select public.crm_owner_id())
  )
);

drop policy crm_proposals_write on public.crm_proposals;
create policy crm_proposals_write on public.crm_proposals for all to authenticated
using (
  exists (select 1 from crm_leads l where l.id = crm_proposals.lead_id
          and (crm_can_view_all(auth.uid()) or l.assigned_to = auth.uid()))
  and (
    created_by is distinct from (select public.crm_owner_id())
    or (select auth.uid()) = (select public.crm_owner_id())
  )
)
with check (
  exists (select 1 from crm_leads l where l.id = crm_proposals.lead_id
          and (crm_can_view_all(auth.uid()) or l.assigned_to = auth.uid()))
  and (
    created_by is distinct from (select public.crm_owner_id())
    or (select auth.uid()) = (select public.crm_owner_id())
  )
);

drop policy crm_activities_select on public.crm_activities;
create policy crm_activities_select on public.crm_activities for select to authenticated
using (
  exists (select 1 from crm_leads l where l.id = crm_activities.lead_id
          and (crm_can_view_all(auth.uid()) or l.assigned_to = auth.uid()))
  and (
    (select auth.uid()) = (select public.crm_owner_id())
    or not (
      coalesce(meta->>'owner_private', '') = 'true'
      or (actor_id = (select public.crm_owner_id())
          and (type like 'proposal%' or type like 'billing%'))
    )
  )
);