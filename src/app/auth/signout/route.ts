import { NextResponse, type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';

/** Encerra a sessão (usado quando um usuário sem permissão tenta acessar o painel). */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const erro = request.nextUrl.searchParams.get('erro');
  const url = new URL('/admin/login', request.nextUrl.origin);
  if (erro) url.searchParams.set('erro', erro);
  return NextResponse.redirect(url);
}
