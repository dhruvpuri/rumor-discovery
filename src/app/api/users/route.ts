import { NextResponse } from 'next/server';
import { getAllUsers } from '@/lib/data/users';

export async function GET() {
  return NextResponse.json(getAllUsers());
}
