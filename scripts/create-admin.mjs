#!/usr/bin/env node
/**
 * Cria (ou promove) o primeiro administrador no Supabase Auth.
 *
 * Uso:   npm run create-admin
 * Lê do .env.local: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
 *                   ADMIN_EMAIL, ADMIN_USERNAME, ADMIN_PASSWORD
 *
 * - A senha é enviada ao Supabase Auth, que armazena apenas o hash (bcrypt).
 * - O admin é marcado com must_change_password = true (troca no 1º acesso).
 * - Rode com --reset-password para redefinir a senha de um admin existente.
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const username = process.env.ADMIN_USERNAME?.trim() || null;
const password = process.env.ADMIN_PASSWORD;
const resetPassword = process.argv.includes('--reset-password');

function fail(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

if (!url || !serviceKey) fail('Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local.');
if (!email || !email.includes('@')) fail('Defina ADMIN_EMAIL (o Supabase Auth exige e-mail).');
if (!password || password.length < 8) fail('Defina ADMIN_PASSWORD (mínimo 8 caracteres) no .env.local.');
if (username && !/^[A-Za-z0-9_.-]{3,40}$/.test(username)) fail('ADMIN_USERNAME inválido (3–40: letras, números, ponto, _ ou -).');

const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUserByEmail(target) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) fail(`Erro ao listar usuários: ${error.message}`);
    const found = data.users.find((u) => u.email?.toLowerCase() === target);
    if (found) return found;
    if (data.users.length < 200) return null;
  }
  return null;
}

let user = await findUserByEmail(email);

if (!user) {
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: 'Administrador' },
  });
  if (error) fail(`Erro ao criar usuário: ${error.message}`);
  user = data.user;
  console.log(`✔ Usuário criado: ${email}`);
} else {
  console.log(`• Usuário já existe: ${email}`);
  if (resetPassword) {
    const { error } = await supabase.auth.admin.updateUserById(user.id, { password });
    if (error) fail(`Erro ao redefinir senha: ${error.message}`);
    console.log('✔ Senha redefinida.');
  }
}

// Garante o profile (o trigger cria, mas fazemos upsert por segurança)
const { error: profileError } = await supabase.from('profiles').upsert(
  {
    id: user.id,
    email,
    username,
    full_name: user.user_metadata?.full_name ?? 'Administrador',
    role: 'admin',
    must_change_password: true,
  },
  { onConflict: 'id' },
);
if (profileError) fail(`Erro ao definir papel de admin: ${profileError.message}`);

console.log(`✔ Papel "admin" atribuído${username ? ` — login também pelo usuário "${username}"` : ''}.`);
console.log('\nPronto! Acesse /admin/login. Você será solicitado a trocar a senha no primeiro acesso.');
console.log('Dica: apague ADMIN_PASSWORD do .env.local agora.\n');
