-- Simplify the tech portal: no clock-in, no work style.
--
-- * Techs no longer clock in or out. tech_shifts is kept, read-only, so past
--   shift history is not lost; the functions that wrote to it are dropped.
-- * "Work style" is gone: every tech can hold several jobs at once, so the
--   standalone limit is removed from the claim and everyone is set to multi.
--   set_my_job_capacity, which the Settings toggle called, is dropped.
--
-- Claiming a job now needs only the W-9 and the current contractor agreement.
-- The inventory checklist and unavailable-window tables are left in place
-- (unused) so nothing a tech saved is deleted.

drop function if exists public.tech_clock_in();
drop function if exists public.tech_clock_out();
drop function if exists public.set_my_job_capacity(text);

update public.mechanic_details set job_capacity = 'multi' where job_capacity is distinct from 'multi';

create or replace function public.claim_booking_for_current_tech(p_reference text)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_user uuid := auth.uid();
  v_detail public.mechanic_details%rowtype;
  v_reference text;
  v_required_version text;
begin
  if v_user is null then raise exception 'Not authenticated'; end if;
  if public.current_user_role() is distinct from 'tech'::public.user_role then raise exception 'Only approved technicians can claim jobs'; end if;

  select * into v_detail from public.mechanic_details where profile_id = v_user;
  if v_detail.w9_completed_at is null or not coalesce(v_detail.tax_id_provided, false) then raise exception 'Your W-9 is not on file yet — dispatch records it once they have it'; end if;
  if v_detail.contractor_agreement_signed_at is null or v_detail.contractor_agreement_signature_path is null then raise exception 'Sign the Independent Contractor Agreement before claiming a job'; end if;

  select value into v_required_version from public.app_config where key = 'contractor_agreement_version';
  if v_required_version is not null
     and coalesce(v_detail.contractor_agreement_version, '') is distinct from v_required_version then
    raise exception 'The Independent Contractor Agreement has been updated — sign the current version before claiming a job';
  end if;

  update public.bookings set status = 'EN_ROUTE', mechanic_id = v_user, eta_minutes = 20, distance_miles = 8, updated_at = now()
  where upper(reference_code) = upper(trim(p_reference)) and status = 'UNASSIGNED' and mechanic_id is null
  returning reference_code into v_reference;
  if v_reference is null then raise exception 'Job is no longer available'; end if;
  return v_reference;
end;
$function$;

revoke all on function public.claim_booking_for_current_tech(text) from public, anon;
grant execute on function public.claim_booking_for_current_tech(text) to authenticated, service_role;
