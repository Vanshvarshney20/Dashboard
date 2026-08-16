CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.sales (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id text UNIQUE NOT NULL,
    customer_name text NOT NULL,
    product_name text NOT NULL,
    category text,
    quantity integer DEFAULT 1,
    amount numeric(12,2) NOT NULL,
    status text DEFAULT 'completed',
    region text,
    created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sales_created_at_idx
ON public.sales(created_at);

CREATE INDEX IF NOT EXISTS sales_status_idx
ON public.sales(status);

CREATE INDEX IF NOT EXISTS sales_category_idx
ON public.sales(category);

CREATE INDEX IF NOT EXISTS sales_region_idx
ON public.sales(region);

ALTER TABLE public.sales REPLICA IDENTITY FULL;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_publication
        WHERE pubname = 'supabase_realtime'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.sales;
    END IF;
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated users can read sales" ON public.sales;
CREATE POLICY "Authenticated users can read sales"
ON public.sales
FOR SELECT
TO authenticated
USING (true);

-- Demo-only policy. Use this only if the dashboard must run without login.
-- For production, remove this and require authenticated users with stricter policies.
DROP POLICY IF EXISTS "Demo anon users can read sales" ON public.sales;
CREATE POLICY "Demo anon users can read sales"
ON public.sales
FOR SELECT
TO anon
USING (true);

INSERT INTO public.sales (order_id, customer_name, product_name, category, quantity, amount, status, region, created_at) VALUES
('ORD-1001', 'Rahul Sharma', 'MacBook Air M3', 'Laptops', 1, 114900.00, 'completed', 'Delhi', now() - interval '29 days'),
('ORD-1002', 'Priya Singh', 'iPhone 15', 'Smartphones', 1, 74999.00, 'completed', 'Mumbai', now() - interval '28 days'),
('ORD-1003', 'Aman Verma', 'Samsung Galaxy S24', 'Smartphones', 1, 64999.00, 'pending', 'Bangalore', now() - interval '27 days'),
('ORD-1004', 'Neha Gupta', 'Dell Ultrasharp Monitor', 'Electronics', 2, 55998.00, 'completed', 'Hyderabad', now() - interval '26 days'),
('ORD-1005', 'Arjun Kumar', 'Logitech MX Keys', 'Accessories', 1, 11995.00, 'completed', 'Chennai', now() - interval '25 days'),
('ORD-1006', 'Ananya Sharma', 'Sony WH-1000XM5', 'Accessories', 1, 29990.00, 'refunded', 'Pune', now() - interval '24 days'),
('ORD-1007', 'Rohit Singh', 'iPad Air', 'Electronics', 1, 59900.00, 'completed', 'Delhi', now() - interval '23 days'),
('ORD-1008', 'Kavya Nair', 'Lenovo ThinkPad E14', 'Laptops', 1, 72999.00, 'completed', 'Mumbai', now() - interval '22 days'),
('ORD-1009', 'Vikram Mehta', 'OnePlus 12R', 'Smartphones', 1, 39999.00, 'cancelled', 'Bangalore', now() - interval '21 days'),
('ORD-1010', 'Isha Rao', 'Apple Watch Series 9', 'Electronics', 1, 41900.00, 'completed', 'Hyderabad', now() - interval '20 days'),
('ORD-1011', 'Siddharth Jain', 'HP Pavilion Laptop', 'Laptops', 1, 67999.00, 'completed', 'Chennai', now() - interval '19 days'),
('ORD-1012', 'Meera Iyer', 'JBL Bluetooth Speaker', 'Accessories', 2, 15998.00, 'pending', 'Pune', now() - interval '18 days'),
('ORD-1013', 'Kabir Malhotra', 'Google Pixel 8', 'Smartphones', 1, 75999.00, 'completed', 'Delhi', now() - interval '17 days'),
('ORD-1014', 'Tanya Bansal', 'ASUS Vivobook', 'Laptops', 1, 53990.00, 'completed', 'Mumbai', now() - interval '16 days'),
('ORD-1015', 'Dev Patel', 'Mechanical Keyboard', 'Accessories', 1, 8499.00, 'completed', 'Bangalore', now() - interval '15 days'),
('ORD-1016', 'Aditi Joshi', 'Wireless Mouse', 'Accessories', 3, 4497.00, 'completed', 'Hyderabad', now() - interval '14 days'),
('ORD-1017', 'Karan Kapoor', 'LG 4K Monitor', 'Electronics', 1, 34999.00, 'refunded', 'Chennai', now() - interval '13 days'),
('ORD-1018', 'Riya Chatterjee', 'Nothing Phone 2a', 'Smartphones', 1, 23999.00, 'completed', 'Pune', now() - interval '12 days'),
('ORD-1019', 'Nikhil Sinha', 'Acer Aspire 7', 'Laptops', 1, 59999.00, 'completed', 'Delhi', now() - interval '11 days'),
('ORD-1020', 'Pooja Reddy', 'USB-C Hub', 'Accessories', 2, 6998.00, 'cancelled', 'Mumbai', now() - interval '10 days'),
('ORD-1021', 'Harsh Agarwal', 'Samsung Tablet S9', 'Electronics', 1, 72999.00, 'completed', 'Bangalore', now() - interval '9 days'),
('ORD-1022', 'Sneha Menon', 'Realme Buds Air', 'Accessories', 2, 7998.00, 'completed', 'Hyderabad', now() - interval '8 days'),
('ORD-1023', 'Varun Desai', 'iPhone 15 Pro', 'Smartphones', 1, 134900.00, 'pending', 'Chennai', now() - interval '7 days'),
('ORD-1024', 'Rahul Sharma', 'Gaming Laptop', 'Laptops', 1, 129999.00, 'completed', 'Pune', now() - interval '6 days'),
('ORD-1025', 'Priya Singh', 'Noise Smartwatch', 'Electronics', 1, 4999.00, 'completed', 'Delhi', now() - interval '5 days'),
('ORD-1026', 'Aman Verma', 'External SSD 1TB', 'Accessories', 1, 8999.00, 'completed', 'Mumbai', now() - interval '4 days'),
('ORD-1027', 'Neha Gupta', 'Android Smartphone', 'Smartphones', 1, 18999.00, 'completed', 'Bangalore', now() - interval '3 days'),
('ORD-1028', 'Arjun Kumar', 'Dell XPS 13', 'Laptops', 1, 149990.00, 'refunded', 'Hyderabad', now() - interval '2 days'),
('ORD-1029', 'Ananya Sharma', 'Headphones', 'Accessories', 1, 12999.00, 'completed', 'Chennai', now() - interval '1 day'),
('ORD-1030', 'Rohit Singh', 'Tablet', 'Electronics', 1, 32999.00, 'completed', 'Pune', now() - interval '12 hours'),
('ORD-1031', 'Kavya Nair', 'Monitor', 'Electronics', 1, 24999.00, 'pending', 'Delhi', now() - interval '4 hours'),
('ORD-1032', 'Vikram Mehta', 'Mouse', 'Accessories', 2, 3998.00, 'completed', 'Mumbai', now() - interval '30 minutes')
ON CONFLICT (order_id) DO UPDATE SET
    customer_name = EXCLUDED.customer_name,
    product_name = EXCLUDED.product_name,
    category = EXCLUDED.category,
    quantity = EXCLUDED.quantity,
    amount = EXCLUDED.amount,
    status = EXCLUDED.status,
    region = EXCLUDED.region,
    created_at = EXCLUDED.created_at;
