-- Autoriza um e-mail a entrar em /anfitriao (aprovar, apagar e baixar fotos).
-- 1) Antes, crie o usuário em Supabase → Authentication → Users → Add user
--    (marque "Auto Confirm User").
-- 2) Troque o e-mail abaixo pelo MESMO e-mail do usuário e rode no SQL Editor.

insert into public.hosts (email)
values (lower('pedrojuanzzinfor25@gmail.com'))
on conflict (email) do nothing;
