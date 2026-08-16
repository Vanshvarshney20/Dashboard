(function () {
    const SUPABASE_URL = 'https://pelfosoidxldbpqtgieu.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBlbGZvc29pZHhsZGJwcXRnaWV1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MTQxNjMsImV4cCI6MjA5NzE5MDE2M30.2RgSOut0M7i7RSTqitCPcdHFBgKPrx4cWK6Mdrz0LRA';

    window.SUPABASE_URL = 'https://pelfosoidxldbpqtgieu.supabase.co';
    window.SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBlbGZvc29pZHhsZGJwcXRnaWV1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MTQxNjMsImV4cCI6MjA5NzE5MDE2M30.2RgSOut0M7i7RSTqitCPcdHFBgKPrx4cWK6Mdrz0LRA';
    window.salesLiveTables = ['orders', 'products', 'users', 'destinations', 'sales'];

    if (!window.supabase) {
        window.salesLiveSupabaseError = 'Supabase JavaScript client failed to load.';
        return;
    }

    if (!SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.includes('PASTE_YOUR')) {
        window.salesLiveSupabaseError = 'Add your Supabase publishable/anon key in supabase.js.';
        return;
    }

    window.salesLiveClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_ANON_KEY
    );
})();
