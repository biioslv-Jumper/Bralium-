import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Só roda onde há sessão relevante: admin e callback de auth.
  matcher: ['/admin/:path*', '/auth/:path*'],
};
