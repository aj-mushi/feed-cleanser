-- Only the trigger needs this function, so nobody can call it directly.
revoke all on function public.guard_documents() from public, anon, authenticated;
