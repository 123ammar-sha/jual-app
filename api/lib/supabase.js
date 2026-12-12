import { createClient } from '@supabase/supabase-js';

const rawUrl = process.env.SUPABASE_URL || '';
const rawKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

// Bersihkan tanda kutip, spasi, newline, dan trailing slash
const supabaseUrl = rawUrl.replace(/['"\s]/g, '').replace(/\/+$/, '');
const supabaseKey = rawKey.replace(/['"\s]/g, '');

export const supabase =
  supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;