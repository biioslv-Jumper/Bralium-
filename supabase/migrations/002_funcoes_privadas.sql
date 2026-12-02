-- Funções internas fora da API pública (recomendação do verificador de segurança do Supabase).
create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.is_allowed() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.allowed_emails where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function private.is_allowed() from public, anon;
grant execute on function private.is_allowed() to authenticated;

drop policy if exists "liberados leem a lista" on public.allowed_emails;
create policy "liberados leem a lista" on public.allowed_emails for select to authenticated using (private.is_allowed());

do $$
declare t text;
begin
  foreach t in array array['devices', 'learning_events', 'learned_rules', 'rule_history', 'training_runs', 'changes', 'suggestions', 'jobs'] loop
    execute format('drop policy if exists "liberados" on public.%I', t);
    execute format('create policy "liberados" on public.%I for all to authenticated using (private.is_allowed()) with check (private.is_allowed())', t);
  end loop;
end $$;
drop function if exists public.is_allowed();

create or replace function private.log_rule_change() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.label is distinct from old.label or new.active is distinct from old.active then
    insert into public.rule_history (user_email, key, label, value, active) values (new.user_email, new.key, new.label, new.value, new.active);
  end if;
  return new;
end $$;
revoke all on function private.log_rule_change() from public, anon, authenticated;
drop trigger if exists learned_rules_history on public.learned_rules;
create trigger learned_rules_history after insert or update on public.learned_rules for each row execute function private.log_rule_change();
drop function if exists public.log_rule_change();
