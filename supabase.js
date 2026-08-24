(function () {
    const SUPABASE_URL = 'https://pelfosoidxldbpqtgieu.supabase.co';
    const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBlbGZvc29pZHhsZGJwcXRnaWV1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MTQxNjMsImV4cCI6MjA5NzE5MDE2M30.2RgSOut0M7i7RSTqitCPcdHFBgKPrx4cWK6Mdrz0LRA';

    window.SUPABASE_URL = SUPABASE_URL;
    window.SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;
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

    // Sales Dashboard API Service Interface
    window.SalesDashboardAPI = {
        endpoint: `${SUPABASE_URL}/rest/v1/orders`,

        /**
         * Fetch orders from the Sales Dashboard API with optional date filtering
         * @param {Object} [filters]
         * @param {string} [filters.startDate] - ISO date string (YYYY-MM-DD)
         * @param {string} [filters.endDate] - ISO date string (YYYY-MM-DD)
         * @returns {Promise<Array>}
         */
        fetchOrders: async function (filters = {}) {
            if (!window.salesLiveClient) {
                throw new Error(window.salesLiveSupabaseError || 'Supabase client is not available.');
            }

            const { startDate, endDate } = filters;
            let query = window.salesLiveClient
                .from('orders')
                .select('*')
                .order('order_no', { ascending: false });

            if (startDate) {
                query = query.gte('order_date_time', startDate);
            }
            if (endDate) {
                query = query.lte('order_date_time', endDate);
            }

            const allRows = [];
            let offset = 0;
            const pageSize = 1000;

            while (true) {
                const { data, error } = await query.range(offset, offset + pageSize - 1);
                if (error) throw error;
                if (!data || data.length === 0) break;

                allRows.push(...data);
                if (data.length < pageSize) break;
                offset += pageSize;
            }

            return allRows;
        }
    };
})();
