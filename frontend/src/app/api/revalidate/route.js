import { revalidatePath, revalidateTag } from 'next/cache';
import { handleRevalidateRequest, methodNotAllowed } from '@/lib/revalidation.mjs';

// Next.js 16 Cache Components mode uses Node.js runtime by default; segment config
// like `runtime`/`dynamic` is intentionally omitted for compatibility.

async function POST(request) {
  return handleRevalidateRequest(request, {
    secret: process.env.CMS_REVALIDATE_SECRET,
    revalidateTag,
    revalidatePath,
  });
}

export { POST };
export const GET = methodNotAllowed;
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
