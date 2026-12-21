CREATE OR REPLACE FUNCTION public.crm_guard_proposal_delete()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
begin
  if old.status in ('confirmed', 'accepted') then
    raise exception 'Signed documents cannot be deleted.';
  end if;
  if old.created_at < now() - interval '30 days' then
    raise exception 'Only documents created within the last 30 days can be deleted.';
  end if;
  return old;
end;
$$;

DROP TRIGGER IF EXISTS crm_guard_proposal_delete ON public.crm_proposals;
CREATE TRIGGER crm_guard_proposal_delete
BEFORE DELETE ON public.crm_proposals
FOR EACH ROW EXECUTE FUNCTION public.crm_guard_proposal_delete();