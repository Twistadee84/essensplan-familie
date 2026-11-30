/* Verbindung zur eigenen Supabase-Datenbank.
   Leer lassen = App läuft rein lokal (ohne Anmeldung, ohne Sync, KI simuliert).
   Beide Werte stehen in Supabase unter „Project Settings → API“.
   Der „anon public“-Schlüssel ist für den Browser gedacht und darf öffentlich sein –
   die Daten schützt die Datenbank selbst (Row Level Security). */
window.WEW_CONFIG = {
  supabaseUrl: 'https://wdpbljzqcnpzougkjjsl.supabase.co',
  supabaseAnonKey: 'sb_publishable_9xTkYMbhi0EB_IW-dbhFVw_vD_mGVzX',
};
