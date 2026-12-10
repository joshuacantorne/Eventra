import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

// Credentials come from the .env file (never hard-code them in source).
// The "publishable" key is designed for client apps: your data is protected by
// Row Level Security, not by hiding this key. NEVER put the service_role /
// secret key in this app.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://sojayzkvjoxxellvzpcr.supabase.co';
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || 'sb_publishable_33Qj2Hn31DjKh7jR_gA-Pg_qMAFImWz';

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Missing Supabase settings. Copy .env.example to .env, fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart with: npx expo start -c'
  );
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: AsyncStorage, // keeps the session after the app is closed
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
