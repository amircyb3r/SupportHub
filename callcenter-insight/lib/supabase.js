import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://etqpjwqqdsbufdsnhuho.supabase.co'
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV0cXBqd3FxZHNidWZkc25odWhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIxMjgyNzIsImV4cCI6MjA4NzcwNDI3Mn0.KOM_2uCy0AzJ0h7SCqnyNoTi89SiIpHPMKzlbKL6tuY'

const supabase = createClient(supabaseUrl, supabaseAnonKey)

export { supabase }
