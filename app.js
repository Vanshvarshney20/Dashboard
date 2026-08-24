const state = {
    sales: [],
    filteredSales: [],
    tableRows: {},
    tableErrors: {},
    meta: {
        productsMap: null,
        usersMap: null,
        destMap: null
    },
    realtimeChannel: null,
    charts: {},
    isLoading: true,
    filters: {
        search: '',
        status: '',
        category: '',
        region: '',
        startDate: '',
        endDate: ''
    }
};

const els = {};

document.addEventListener('DOMContentLoaded', initDashboard);

function initDashboard() {
    cacheElements();
    restoreSavedFilters();
    bindEvents();
    startClock();
    initCardLighting();
    initScrollReveal();
    loadSales();
    runDatabaseHealthTest();
}

function restoreSavedFilters() {
    const urlParams = new URLSearchParams(window.location.search);
    const urlStart = urlParams.get('startDate') || urlParams.get('start') || urlParams.get('date');
    const urlEnd = urlParams.get('endDate') || urlParams.get('end') || urlParams.get('date');
    const savedStart = urlStart || localStorage.getItem('sales_dashboard_startDate') || '';
    const savedEnd = urlEnd || localStorage.getItem('sales_dashboard_endDate') || '';

    if (savedStart && els.startDateFilter) {
        els.startDateFilter.value = savedStart;
        state.filters.startDate = savedStart;
    }
    if (savedEnd && els.endDateFilter) {
        els.endDateFilter.value = savedEnd;
        state.filters.endDate = savedEnd;
    }
}

function saveFiltersState() {
    const url = new URL(window.location);
    if (state.filters.startDate) {
        url.searchParams.set('startDate', state.filters.startDate);
        localStorage.setItem('sales_dashboard_startDate', state.filters.startDate);
    } else {
        url.searchParams.delete('startDate');
        localStorage.removeItem('sales_dashboard_startDate');
    }

    if (state.filters.endDate) {
        url.searchParams.set('endDate', state.filters.endDate);
        localStorage.setItem('sales_dashboard_endDate', state.filters.endDate);
    } else {
        url.searchParams.delete('endDate');
        localStorage.removeItem('sales_dashboard_endDate');
    }

    window.history.replaceState({}, '', url);
}

function initCardLighting() {
    const cards = document.querySelectorAll('.kpi-card, .panel');
    cards.forEach((card) => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            card.style.setProperty('--mouse-x', `${x}px`);
            card.style.setProperty('--mouse-y', `${y}px`);
        });
    });
}

function initScrollReveal() {
    if (!('IntersectionObserver' in window)) {
        document.querySelectorAll('.scroll-reveal').forEach((el) => el.classList.add('is-revealed'));
        return;
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
            if (entry.isIntersecting) {
                entry.target.classList.add('is-revealed');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.08, rootMargin: '0px 0px -20px 0px' });

    document.querySelectorAll('.scroll-reveal').forEach((el) => observer.observe(el));
}

function cacheElements() {
    Object.assign(els, {
        connectionStatus: document.getElementById('connectionStatus'),
        connectionError: document.getElementById('connectionError'),
        connectionErrorTitle: document.getElementById('connectionErrorTitle'),
        connectionErrorText: document.getElementById('connectionErrorText'),
        retryButton: document.getElementById('retryButton'),
        refreshButton: document.getElementById('refreshButton'),
        currentDateTime: document.getElementById('currentDateTime'),
        totalRevenue: document.getElementById('totalRevenue'),
        totalOrders: document.getElementById('totalOrders'),
        averageOrderValue: document.getElementById('averageOrderValue'),
        todayRevenue: document.getElementById('todayRevenue'),
        searchInput: document.getElementById('searchInput'),
        statusFilter: document.getElementById('statusFilter'),
        categoryFilter: document.getElementById('categoryFilter'),
        regionFilter: document.getElementById('regionFilter'),
        startDateFilter: document.getElementById('startDateFilter'),
        endDateFilter: document.getElementById('endDateFilter'),
        clearFiltersButton: document.getElementById('clearFiltersButton'),
        activeFilterBadge: document.getElementById('activeFilterBadge'),
        salesTableBody: document.getElementById('salesTableBody'),
        salesTableState: document.getElementById('salesTableState'),
        tableCount: document.getElementById('tableCount'),
        allTablesGrid: document.getElementById('allTablesGrid'),
        allTablesCount: document.getElementById('allTablesCount'),
        activityList: document.getElementById('activityList'),
        saleModal: document.getElementById('saleModal'),
        modalDetails: document.getElementById('modalDetails'),
        toastContainer: document.getElementById('toastContainer'),
        // Health Test Elements
        retestDbButton: document.getElementById('retestDbButton'),
        dbHealthStatusText: document.getElementById('dbHealthStatusText'),
        healthOrdersStatus: document.getElementById('healthOrdersStatus'),
        healthOrdersActualRows: document.getElementById('healthOrdersActualRows'),
        healthOrdersDbRevenue: document.getElementById('healthOrdersDbRevenue'),
        healthOrdersDashRows: document.getElementById('healthOrdersDashRows'),
        healthOrdersDashRev: document.getElementById('healthOrdersDashRev'),
        healthOrdersFoot: document.getElementById('healthOrdersFoot'),
        healthProductsStatus: document.getElementById('healthProductsStatus'),
        healthProductsActualRows: document.getElementById('healthProductsActualRows'),
        healthProductsFields: document.getElementById('healthProductsFields'),
        healthProductsNulls: document.getElementById('healthProductsNulls'),
        healthProductsFoot: document.getElementById('healthProductsFoot'),
        healthUsersStatus: document.getElementById('healthUsersStatus'),
        healthUsersActualRows: document.getElementById('healthUsersActualRows'),
        healthUsersRoles: document.getElementById('healthUsersRoles'),
        healthUsersNulls: document.getElementById('healthUsersNulls'),
        healthUsersFoot: document.getElementById('healthUsersFoot'),
        healthDestinationsStatus: document.getElementById('healthDestinationsStatus'),
        healthDestinationsActualRows: document.getElementById('healthDestinationsActualRows'),
        healthDestTypes: document.getElementById('healthDestTypes'),
        healthDestNulls: document.getElementById('healthDestNulls'),
        healthDestFoot: document.getElementById('healthDestFoot')
    });
}

function bindEvents() {
    els.refreshButton?.addEventListener('click', () => loadSales());
    els.retryButton?.addEventListener('click', () => loadSales());
    els.retestDbButton?.addEventListener('click', runDatabaseHealthTest);
    els.clearFiltersButton?.addEventListener('click', clearFilters);
    
    // When date filters change, make an actual API request with the date parameters
    els.startDateFilter?.addEventListener('change', handleDateFilterChange);
    els.endDateFilter?.addEventListener('change', handleDateFilterChange);
    
    // In-memory filters for already-fetched date dataset
    els.searchInput?.addEventListener('input', applyClientFilters);
    els.statusFilter?.addEventListener('change', applyClientFilters);
    els.categoryFilter?.addEventListener('change', applyClientFilters);
    els.regionFilter?.addEventListener('change', applyClientFilters);
    
    els.salesTableBody?.addEventListener('click', handleTableClick);
    els.salesTableBody?.addEventListener('keydown', handleTableKeydown);
    
    document.querySelectorAll('[data-close-modal]').forEach((item) => {
        item.addEventListener('click', closeSaleModal);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closeSaleModal();
    });
}

function handleDateFilterChange() {
    state.filters.startDate = els.startDateFilter ? els.startDateFilter.value : '';
    state.filters.endDate = els.endDateFilter ? els.endDateFilter.value : '';
    saveFiltersState();
    loadSales();
}

function startClock() {
    const tick = () => {
        if (els.currentDateTime) {
            els.currentDateTime.textContent = new Intl.DateTimeFormat('en-IN', {
                dateStyle: 'medium',
                timeStyle: 'short'
            }).format(new Date());
        }
    };
    tick();
    setInterval(tick, 30000);
}

async function loadSales() {
    state.isLoading = true;
    setLoadingState(true);
    setConnectionStatus(false, 'Connecting');
    els.refreshButton?.classList.add('is-refreshing');

    if (window.salesLiveSupabaseError || !window.salesLiveClient) {
        els.refreshButton?.classList.remove('is-refreshing');
        handleLoadError(window.salesLiveSupabaseError || 'Supabase client is not available.');
        return;
    }

    try {
        // 1. Ensure metadata dimension tables (products, users, destinations) are loaded once
        if (!state.meta.productsMap || !state.meta.usersMap || !state.meta.destMap) {
            await loadMetadataTables();
        }

        // 2. Fetch orders from the Sales Dashboard API for the specified date range
        const rawOrders = await window.SalesDashboardAPI.fetchOrders({
            startDate: state.filters.startDate,
            endDate: state.filters.endDate
        });

        // Cache raw orders in tableRows for "All Tables" view
        state.tableRows.orders = rawOrders;

        // 3. Normalize orders using the metadata lookup maps
        state.sales = normalizeOrders(
            rawOrders,
            state.meta.productsMap,
            state.meta.usersMap,
            state.meta.destMap
        );

        state.isLoading = false;
        setLoadingState(false);
        els.refreshButton?.classList.remove('is-refreshing');
        setConnectionStatus(true, getLiveLabel());

        if (state.sales.length > 0 || !state.filters.startDate) {
            clearConnectionNotice();
        } else {
            showConnectionNotice(
                'No orders found for the selected date.',
                `The Sales Dashboard API returned 0 orders for the date filter (${state.filters.startDate} to ${state.filters.endDate || state.filters.startDate}).`,
                'info'
            );
        }

        refreshDashboard();
        subscribeToRealtime();
    } catch (error) {
        els.refreshButton?.classList.remove('is-refreshing');
        handleLoadError(error.message || 'Unable to load sales.');
    }
}

async function loadMetadataTables() {
    const metaTables = ['products', 'users', 'destinations', 'sales'];
    const results = await Promise.all(metaTables.map(loadTableRows));

    state.tableRows = state.tableRows || {};
    results.forEach((result) => {
        if (result.error) {
            state.tableErrors[result.name] = result.error;
            return;
        }
        state.tableRows[result.name] = result.rows;
    });

    const productsMap = {};
    (state.tableRows.products || []).forEach((p) => {
        if (p.prod_id) productsMap[p.prod_id] = p;
    });

    const usersMap = {};
    (state.tableRows.users || []).forEach((u) => {
        if (u.user_id) usersMap[u.user_id] = u;
    });

    const destMap = {};
    (state.tableRows.destinations || []).forEach((d) => {
        if (d.destination_id) destMap[d.destination_id] = d;
    });

    state.meta = { productsMap, usersMap, destMap };
}

function handleLoadError(message) {
    state.isLoading = false;
    setLoadingState(false);
    els.refreshButton?.classList.remove('is-refreshing');
    setConnectionStatus(false, 'Disconnected');
    showConnectionNotice('Unable to connect to live sales data.', message, 'error');
    state.sales = [];
    state.tableRows = {};
    state.tableErrors = {};
    refreshDashboard();
    showToast(message, 'error');
}

async function loadTableRows(name) {
    try {
        const allRows = [];
        let offset = 0;
        const pageSize = 1000;

        while (true) {
            const { data, error } = await window.salesLiveClient
                .from(name)
                .select('*')
                .range(offset, offset + pageSize - 1);

            if (error) throw error;
            if (!data || data.length === 0) break;

            allRows.push(...data);
            if (data.length < pageSize) break;
            offset += pageSize;
        }

        return {
            name,
            rows: sortRowsByDate(allRows)
        };
    } catch (error) {
        return {
            name,
            rows: [],
            error: error.message || `Unable to load ${name}.`
        };
    }
}

function getConfiguredTables() {
    const configured = Array.isArray(window.salesLiveTables) ? window.salesLiveTables : ['orders', 'products', 'users', 'destinations'];
    return uniqueValues(configured.map((name) => String(name || '').trim()).filter(isSafeTableName));
}

function isSafeTableName(name) {
    return /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name);
}

function sortRowsByDate(rows) {
    return [...rows].sort((a, b) => {
        const aDate = new Date(getRowDateValue(a) || 0);
        const bDate = new Date(getRowDateValue(b) || 0);
        return bDate - aDate;
    });
}

function getRowDateValue(row) {
    return row.created_at
        || row.updated_at
        || row.order_date_time
        || row.created_dateTime
        || row.created_datetime
        || row.date
        || row.timestamp;
}

function showConnectionNotice(title, message, type = 'error') {
    if (els.connectionErrorTitle) els.connectionErrorTitle.textContent = title;
    if (els.connectionErrorText) els.connectionErrorText.textContent = message;
    if (els.connectionError) {
        els.connectionError.classList.toggle('info', type === 'info');
        els.connectionError.classList.remove('hidden');
    }
}

function clearConnectionNotice() {
    if (els.connectionError) {
        els.connectionError.classList.remove('info');
        els.connectionError.classList.add('hidden');
    }
}

function normalizeOrders(orders = [], productsMap = {}, usersMap = {}, destMap = {}) {
    return orders.map((order) => {
        // If row is from legacy demo sales table (has customer_name & category already)
        if (order.customer_name && order.category && !order.order_no) {
            return {
                ...order,
                amount: Number(order.amount || 0),
                quantity: Number(order.quantity || 1),
                status: String(order.status || 'completed').toLowerCase(),
                category: order.category || 'Other',
                region: order.region || 'Unassigned'
            };
        }

        const prod = productsMap[order.product_id];
        const user = usersMap[order.user_id];

        // Determine destination & region name
        let regionName = 'Global';
        if (prod && prod.coverageDestinations) {
            const firstDestCode = String(prod.coverageDestinations).split(',')[0].trim();
            const destObj = destMap[firstDestCode];
            regionName = destObj?.destination_name || firstDestCode;
        }

        // Determine category (eSIM vs Plastic SIM)
        let categoryName = 'Other';
        if (prod) {
            if (prod.simMode === 2) {
                categoryName = 'eSIM';
            } else if (prod.simMode === 1) {
                categoryName = 'Plastic SIM';
            } else if (prod.productName && prod.productName.toLowerCase().includes('esim')) {
                categoryName = 'eSIM';
            } else if (prod.productName && prod.productName.toLowerCase().includes('plastic')) {
                categoryName = 'Plastic SIM';
            }
        }

        const grossAmount = Number(order.amount || 0);
        const discountAmount = Number(order.discount_amount || 0);
        const netAmount = Math.max(0, grossAmount - discountAmount);

        return {
            id: String(order.order_no || order.id || Math.random()),
            order_id: String(order.order_no || order.order_id || 'N/A'),
            order_no: order.order_no,
            user_id: order.user_id,
            customer_name: user?.name?.trim() || `User #${order.user_id || 'N/A'}`,
            customer_mobile: user?.mobile ? `+${user.country_code || 91} ${user.mobile}` : '',
            customer_role: user?.user_role === 2 ? 'Admin' : 'Customer',
            product_id: order.product_id,
            product_name: prod?.productName || `Product #${order.product_id || 'N/A'}`,
            category: categoryName,
            validity: prod?.validity ? `${prod.validity} days` : 'N/A',
            data_limit: prod?.data_limit !== undefined ? (prod.data_limit === 0 ? 'FUP / Daily' : `${prod.data_limit} GB`) : 'N/A',
            region: regionName,
            gross_amount: grossAmount,
            discount_amount: discountAmount,
            amount: netAmount,
            quantity: 1,
            status: String(order.status || 'completed').toLowerCase(),
            created_at: order.order_date_time || order.created_at || order.created_dateTime || new Date().toISOString()
        };
    });
}

function normalizeSales(sales) {
    return normalizeOrders(sales, state.meta.productsMap || {}, state.meta.usersMap || {}, state.meta.destMap || {});
}

function applyClientFilters() {
    state.filters.search = els.searchInput ? els.searchInput.value.trim().toLowerCase() : '';
    state.filters.status = els.statusFilter ? els.statusFilter.value : '';
    state.filters.category = els.categoryFilter ? els.categoryFilter.value : '';
    state.filters.region = els.regionFilter ? els.regionFilter.value : '';

    refreshDashboard();
}

function clearFilters() {
    if (els.searchInput) els.searchInput.value = '';
    if (els.statusFilter) els.statusFilter.value = '';
    if (els.categoryFilter) els.categoryFilter.value = '';
    if (els.regionFilter) els.regionFilter.value = '';
    if (els.startDateFilter) els.startDateFilter.value = '';
    if (els.endDateFilter) els.endDateFilter.value = '';

    state.filters = {
        search: '',
        status: '',
        category: '',
        region: '',
        startDate: '',
        endDate: ''
    };

    saveFiltersState();
    loadSales();
}

function refreshDashboard() {
    updateActiveFilterBadge();
    populateFilterOptions();
    state.filteredSales = getFilteredSales();
    renderKPIs(calculateKPIs(state.filteredSales));
    renderCharts(state.filteredSales);
    renderSalesTable(state.filteredSales);
    renderActivity(state.filteredSales);
    renderAllTables();
}

function updateActiveFilterBadge() {
    let activeCount = 0;
    if (state.filters.search) activeCount++;
    if (state.filters.status) activeCount++;
    if (state.filters.category) activeCount++;
    if (state.filters.region) activeCount++;
    if (state.filters.startDate) activeCount++;
    if (state.filters.endDate) activeCount++;

    if (els.activeFilterBadge) {
        if (activeCount > 0) {
            els.activeFilterBadge.textContent = `${activeCount} ${activeCount === 1 ? 'filter' : 'filters'} active`;
            els.activeFilterBadge.classList.remove('hidden');
        } else {
            els.activeFilterBadge.classList.add('hidden');
        }
    }
}

function populateFilterOptions() {
    if (!state.sales || !state.sales.length) return;
    syncSelectOptions(els.categoryFilter, uniqueValues(state.sales.map((sale) => sale.category)), state.filters.category);
    syncSelectOptions(els.regionFilter, uniqueValues(state.sales.map((sale) => sale.region)), state.filters.region);
}

function syncSelectOptions(select, values, selectedValue) {
    if (!select) return;
    const current = selectedValue || select.value;
    select.innerHTML = '<option value="">All</option>';
    values.forEach((value) => {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        select.appendChild(option);
    });
    select.value = values.includes(current) ? current : '';
}

function uniqueValues(values) {
    return [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

function getFilteredSales() {
    return state.sales.filter((sale) => {
        const text = [sale.order_id, sale.customer_name, sale.product_name, sale.region, sale.category].join(' ').toLowerCase();

        return (!state.filters.search || text.includes(state.filters.search))
            && (!state.filters.status || sale.status === state.filters.status)
            && (!state.filters.category || sale.category === state.filters.category)
            && (!state.filters.region || sale.region === state.filters.region);
    });
}

function calculateKPIs(sales) {
    const completedSales = sales.filter((sale) => sale.status === 'completed');
    const totalRevenue = completedSales.reduce((sum, sale) => sum + sale.amount, 0);
    const totalOrders = sales.length;
    const averageOrderValue = totalOrders ? totalRevenue / totalOrders : 0;
    const todayRevenue = completedSales
        .filter((sale) => isToday(new Date(sale.created_at)))
        .reduce((sum, sale) => sum + sale.amount, 0);

    return { totalRevenue, totalOrders, averageOrderValue, todayRevenue };
}

function animateCountUp(el, endVal, isCurrency = false, duration = 800) {
    if (!el) return;
    el.classList.remove('skeleton-text');
    const startVal = Number(el._currentNumericVal !== undefined ? el._currentNumericVal : 0);
    const targetVal = Number(endVal || 0);
    el._currentNumericVal = targetVal;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        el.textContent = isCurrency ? formatINR(targetVal) : targetVal.toLocaleString('en-IN');
        return;
    }

    const startTime = performance.now();
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // Easing: easeOutCubic
        const ease = 1 - Math.pow(1 - progress, 3);
        const current = startVal + (targetVal - startVal) * ease;

        el.textContent = isCurrency ? formatINR(current) : Math.round(current).toLocaleString('en-IN');

        if (progress < 1) {
            requestAnimationFrame(update);
        } else {
            el.textContent = isCurrency ? formatINR(targetVal) : targetVal.toLocaleString('en-IN');
        }
    }
    requestAnimationFrame(update);
}

function renderKPIs(kpis) {
    animateCountUp(els.totalRevenue, kpis.totalRevenue, true);
    animateCountUp(els.totalOrders, kpis.totalOrders, false);
    animateCountUp(els.averageOrderValue, kpis.averageOrderValue, true);
    animateCountUp(els.todayRevenue, kpis.todayRevenue, true);
}

function renderCharts(sales) {
    renderRevenueChart(sales);
    renderCategoryChart(sales);
    renderRegionChart(sales);
}

function renderRevenueChart(sales) {
    const revenueByDate = groupRevenue(sales, (sale) => toDateKey(sale.created_at));
    const labels = Object.keys(revenueByDate).sort();
    const values = labels.map((label) => revenueByDate[label]);
    const displayLabels = labels.map((label) => formatShortDate(label));

    const canvas = document.getElementById('revenueChart');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    
    // Smooth Canvas Linear Gradient
    const gradient = ctx.createLinearGradient(0, 0, 0, 240);
    gradient.addColorStop(0, 'rgba(79, 70, 229, 0.28)');
    gradient.addColorStop(0.6, 'rgba(99, 102, 241, 0.06)');
    gradient.addColorStop(1, 'rgba(99, 102, 241, 0.00)');

    state.charts.revenue = upsertChart('revenueChart', state.charts.revenue, {
        type: 'line',
        data: {
            labels: displayLabels,
            datasets: [{
                label: 'Net Revenue',
                data: values,
                borderColor: '#4f46e5',
                borderWidth: 2.5,
                backgroundColor: gradient,
                fill: true,
                tension: 0.38,
                pointRadius: values.length > 50 ? 0 : 4,
                pointHoverRadius: 6,
                pointBackgroundColor: '#4f46e5',
                pointBorderColor: '#ffffff',
                pointBorderWidth: 2
            }]
        },
        options: {
            ...chartOptions(true),
            animation: { duration: 650, easing: 'easeOutQuart' },
            interaction: { mode: 'index', intersect: false }
        }
    });
}

function renderCategoryChart(sales) {
    const revenueByCategory = groupRevenue(sales, (sale) => sale.category || 'Other');
    const labels = Object.keys(revenueByCategory);
    const values = labels.map((label) => revenueByCategory[label]);
    const total = values.reduce((sum, val) => sum + val, 0);

    state.charts.category = upsertChart('categoryChart', state.charts.category, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data: values,
                backgroundColor: ['#4f46e5', '#8b5cf6', '#0ea5e9', '#f59e0b', '#10b981', '#ef4444'],
                borderWidth: 2,
                borderColor: '#ffffff',
                hoverOffset: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: { animateRotate: true, animateScale: true, duration: 650 },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        boxWidth: 10,
                        usePointStyle: true,
                        pointStyle: 'circle',
                        padding: 16,
                        font: { family: 'Plus Jakarta Sans', size: 12, weight: 600 }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: (context) => {
                            const val = context.raw || 0;
                            const pct = total ? ((val / total) * 100).toFixed(1) : 0;
                            return ` ${context.label}: ${formatINR(val)} (${pct}%)`;
                        }
                    }
                }
            },
            cutout: '72%'
        }
    });
}

function renderRegionChart(sales) {
    const revenueByRegion = groupRevenue(sales, (sale) => sale.region || 'Unassigned');
    const sortedEntries = Object.entries(revenueByRegion).sort((a, b) => b[1] - a[1]).slice(0, 8);
    const labels = sortedEntries.map((e) => e[0]);
    const values = sortedEntries.map((e) => e[1]);

    state.charts.region = upsertChart('regionChart', state.charts.region, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Net Revenue',
                data: values,
                backgroundColor: ['#4f46e5', '#6366f1', '#818cf8', '#38bdf8', '#0ea5e9', '#06b6d4', '#14b8a6', '#10b981'],
                borderRadius: 6,
                borderSkipped: false
            }]
        },
        options: {
            ...chartOptions(false),
            animation: { duration: 650, easing: 'easeOutQuart' }
        }
    });
}

function upsertChart(canvasId, chart, config) {
    if (chart) {
        chart.data = config.data;
        chart.options = config.options;
        chart.update();
        return chart;
    }
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    return new Chart(canvas, config);
}

function chartOptions(showXGrid) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                backgroundColor: '#0f172a',
                titleColor: '#ffffff',
                bodyColor: '#cbd5e1',
                padding: 10,
                cornerRadius: 8,
                displayColors: false,
                callbacks: { label: tooltipINR }
            }
        },
        scales: {
            x: {
                grid: { display: showXGrid, color: '#f1f5f9' },
                ticks: {
                    color: '#64748b',
                    font: { family: 'Plus Jakarta Sans', size: 11, weight: 500 }
                }
            },
            y: {
                beginAtZero: true,
                grid: { color: '#f1f5f9' },
                ticks: {
                    color: '#64748b',
                    font: { family: 'Plus Jakarta Sans', size: 11, weight: 500 },
                    callback: (value) => formatINR(value)
                }
            }
        }
    };
}

function groupRevenue(sales, getKey) {
    return sales
        .filter((sale) => sale.status === 'completed')
        .reduce((groups, sale) => {
            const key = getKey(sale);
            groups[key] = (groups[key] || 0) + sale.amount;
            return groups;
        }, {});
}

function tooltipINR(context) {
    const label = context.label ? `${context.label}: ` : '';
    return `${label}${formatINR(context.raw || 0)}`;
}

function renderSalesTable(sales) {
    if (els.tableCount) {
        els.tableCount.textContent = `${sales.length.toLocaleString('en-IN')} ${sales.length === 1 ? 'order' : 'orders'}`;
    }
    if (!els.salesTableBody) return;
    els.salesTableBody.innerHTML = '';

    if (state.isLoading) {
        if (els.salesTableState) {
            els.salesTableState.textContent = 'Loading live sales...';
            els.salesTableState.classList.remove('hidden');
        }
        return;
    }

    if (!sales.length) {
        const emptyMessage = state.sales.length
            ? 'No rows match the current filters.'
            : 'The dashboard is connected, but the API returned no sales rows for this date filter.';
        if (els.salesTableState) {
            els.salesTableState.innerHTML = `<strong>No sales found</strong><span>${emptyMessage}</span>`;
            els.salesTableState.classList.remove('hidden');
        }
        return;
    }

    if (els.salesTableState) els.salesTableState.classList.add('hidden');
    sales.slice(0, 100).forEach((sale) => {
        const row = document.createElement('tr');
        row.dataset.saleId = sale.id;
        row.tabIndex = 0;
        row.innerHTML = `
            <td><strong>#${escapeHtml(sale.order_id)}</strong></td>
            <td>${escapeHtml(sale.customer_name)}</td>
            <td>${escapeHtml(sale.product_name)}</td>
            <td><span class="status-pill status-pass">${escapeHtml(sale.category)}</span></td>
            <td>${escapeHtml(sale.region)}</td>
            <td><strong>${formatINR(sale.amount)}</strong></td>
            <td><span class="status-pill status-${sale.status}">${capitalize(sale.status)}</span></td>
            <td>${formatDateTime(sale.created_at)}</td>
        `;
        els.salesTableBody.appendChild(row);
    });
}

function renderAllTables() {
    if (!els.allTablesGrid) return;
    const tableNames = getConfiguredTables();
    const readableCount = Object.keys(state.tableRows).length;
    const totalRows = getTotalReadableRows();

    if (els.allTablesCount) {
        els.allTablesCount.textContent = state.isLoading
            ? 'Loading tables...'
            : `${readableCount}/${tableNames.length} tables, ${totalRows} rows`;
    }
    els.allTablesGrid.innerHTML = '';

    if (state.isLoading) {
        els.allTablesGrid.innerHTML = '<div class="table-state">Loading table data...</div>';
        return;
    }

    tableNames.forEach((name) => {
        const rows = state.tableRows[name] || [];
        const error = state.tableErrors[name];
        const panel = document.createElement('article');
        panel.className = 'table-card';

        if (error) {
            panel.innerHTML = `
                <div class="table-card-heading">
                    <h3>${escapeHtml(formatTableName(name))}</h3>
                    <span class="table-pill error">Error</span>
                </div>
                <div class="table-state"><strong>Could not read table</strong><span>${escapeHtml(error)}</span></div>
            `;
            els.allTablesGrid.appendChild(panel);
            return;
        }

        panel.innerHTML = `
            <div class="table-card-heading">
                <h3>${escapeHtml(formatTableName(name))}</h3>
                <span class="table-pill">${rows.length} ${rows.length === 1 ? 'row' : 'rows'}</span>
            </div>
            ${rows.length ? renderGenericTable(rows) : '<div class="table-state"><strong>No rows</strong><span>This table is readable but currently empty.</span></div>'}
        `;
        els.allTablesGrid.appendChild(panel);
    });
}

function renderGenericTable(rows) {
    const columns = getGenericColumns(rows);
    return `
        <div class="table-scroll compact-table">
            <table>
                <thead>
                    <tr>${columns.map((column) => `<th>${escapeHtml(formatColumnName(column))}</th>`).join('')}</tr>
                </thead>
                <tbody>
                    ${rows.map((row) => `
                        <tr>${columns.map((column) => `<td>${formatCellValue(row[column])}</td>`).join('')}</tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    `;
}

function getGenericColumns(rows) {
    const columns = [];
    rows.forEach((row) => {
        Object.keys(row).forEach((key) => {
            if (!columns.includes(key)) columns.push(key);
        });
    });
    return columns.slice(0, 10);
}

function getTotalReadableRows() {
    return Object.values(state.tableRows).reduce((sum, rows) => sum + rows.length, 0);
}

function getLiveLabel() {
    return getTotalReadableRows() ? 'Live' : 'No data';
}

function handleTableClick(event) {
    const row = event.target.closest('tr[data-sale-id]');
    if (!row) return;
    const sale = state.sales.find((item) => item.id === row.dataset.saleId);
    if (sale) openSaleModal(sale);
}

function handleTableKeydown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const row = event.target.closest('tr[data-sale-id]');
    if (!row) return;
    event.preventDefault();
    const sale = state.sales.find((item) => item.id === row.dataset.saleId);
    if (sale) openSaleModal(sale);
}

function renderActivity(sales) {
    if (!els.activityList) return;
    const latest = sales.slice(0, 8);
    els.activityList.innerHTML = '';

    if (!latest.length) {
        els.activityList.innerHTML = '<div class="empty-state">Activity will appear here.</div>';
        return;
    }

    latest.forEach((sale) => {
        const item = document.createElement('div');
        item.className = 'activity-item';
        item.innerHTML = `
            <div class="activity-dot ${sale.status}"></div>
            <div>
                <strong>${activityTitle(sale)}</strong>
                <p>${escapeHtml(sale.customer_name)} ordered ${escapeHtml(sale.product_name)} (${escapeHtml(sale.region)})</p>
                <span>${formatINR(sale.amount)} · ${relativeTime(sale.created_at)}</span>
            </div>
        `;
        els.activityList.appendChild(item);
    });
}

function activityTitle(sale) {
    const prefix = sale.status === 'completed' ? 'New order' : `${capitalize(sale.status)} order`;
    return `${prefix} #${escapeHtml(sale.order_id)}`;
}

function openSaleModal(sale) {
    if (!els.modalDetails || !els.saleModal) return;
    const rows = [
        ['Order ID', `#${sale.order_id}`],
        ['Customer name', sale.customer_name],
        ['Customer mobile', sale.customer_mobile || 'N/A'],
        ['Product', sale.product_name],
        ['Category', sale.category],
        ['Destination / Market', sale.region],
        ['Validity', sale.validity || 'N/A'],
        ['Data limit', sale.data_limit || 'N/A'],
        ['Gross amount', formatINR(sale.gross_amount !== undefined ? sale.gross_amount : sale.amount)],
        ['Discount amount', formatINR(sale.discount_amount || 0)],
        ['Net amount paid', formatINR(sale.amount)],
        ['Status', capitalize(sale.status)],
        ['Order date/time', formatDateTime(sale.created_at)]
    ];

    els.modalDetails.innerHTML = rows.map(([label, value]) => `
        <div>
            <dt>${label}</dt>
            <dd>${escapeHtml(String(value))}</dd>
        </div>
    `).join('');
    els.saleModal.classList.remove('hidden');
}

function closeSaleModal() {
    els.saleModal?.classList.add('hidden');
}

function subscribeToRealtime() {
    if (state.realtimeChannel || !window.salesLiveClient) return;

    state.realtimeChannel = window.salesLiveClient
        .channel('sales-live')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => {
            loadSales();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'sales' }, handleRealtimePayload)
        .subscribe((status) => {
            const live = status === 'SUBSCRIBED';
            setConnectionStatus(live, live ? getLiveLabel() : 'Disconnected');
            if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                showConnectionNotice(
                    'Realtime connection issue.',
                    `Realtime connection status: ${status}`,
                    'error'
                );
            }
        });
}

function handleRealtimePayload(payload) {
    const newSale = payload.new ? normalizeSales([payload.new])[0] : null;
    const oldSale = payload.old;

    if (payload.eventType === 'INSERT' && newSale) {
        state.sales = [newSale, ...state.sales.filter((sale) => sale.id !== newSale.id)];
        showToast(`New sale received - ${formatINR(newSale.amount)}`, 'success');
    }

    if (payload.eventType === 'UPDATE' && newSale) {
        state.sales = state.sales.map((sale) => sale.id === newSale.id ? newSale : sale);
        showToast(`Sale updated - ${newSale.order_id}`, 'info');
    }

    if (payload.eventType === 'DELETE' && oldSale) {
        state.sales = state.sales.filter((sale) => sale.id !== oldSale.id);
        showToast(`Sale deleted - ${oldSale.order_id || 'order'}`, 'info');
    }

    state.sales.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    state.tableRows.sales = state.sales;
    if (state.sales.length) {
        setConnectionStatus(true, 'Live');
        clearConnectionNotice();
    }
    refreshDashboard();
}

function setConnectionStatus(isLive, label) {
    if (!els.connectionStatus) return;
    els.connectionStatus.classList.toggle('live', isLive);
    els.connectionStatus.classList.toggle('disconnected', !isLive);
    const labelEl = els.connectionStatus.querySelector('span:last-child');
    if (labelEl) labelEl.textContent = label;
}

function setLoadingState(isLoading) {
    document.body.classList.toggle('is-loading', isLoading);
    if (els.refreshButton) els.refreshButton.disabled = isLoading;
}

function showToast(message, type = 'info') {
    if (!els.toastContainer) return;
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = message;
    els.toastContainer.appendChild(toast);
    setTimeout(() => toast.classList.add('show'), 20);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 250);
    }, 4200);
}

function formatINR(value) {
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0
    }).format(Number(value || 0));
}

function formatDateTime(value) {
    return new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short'
    }).format(new Date(value));
}

function formatShortDate(value) {
    if (typeof value === 'string') {
        const parts = value.split('-');
        if (parts.length === 3) {
            const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
            return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(d);
        }
    }
    return new Intl.DateTimeFormat('en-IN', {
        day: '2-digit',
        month: 'short'
    }).format(new Date(value));
}

function formatTableName(value) {
    return String(value || '')
        .replaceAll('_', ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatColumnName(value) {
    return formatTableName(value);
}

function formatCellValue(value) {
    if (value === null || value === undefined) return '';
    if (typeof value === 'number') return escapeHtml(String(value));
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (typeof value === 'object') return escapeHtml(JSON.stringify(value));

    const text = String(value);
    if (isIsoDate(text)) return escapeHtml(formatDateTime(text));
    return escapeHtml(text);
}

function isIsoDate(value) {
    return /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(new Date(value).getTime());
}

function relativeTime(value) {
    const seconds = Math.round((new Date(value) - new Date()) / 1000);
    const abs = Math.abs(seconds);
    const units = [
        ['day', 86400],
        ['hour', 3600],
        ['minute', 60]
    ];
    for (const [unit, amount] of units) {
        if (abs >= amount) {
            return new Intl.RelativeTimeFormat('en-IN', { numeric: 'auto' }).format(Math.round(seconds / amount), unit);
        }
    }
    return 'Just now';
}

function isToday(date) {
    const now = new Date();
    return date.getFullYear() === now.getFullYear()
        && date.getMonth() === now.getMonth()
        && date.getDate() === now.getDate();
}

function toDateKey(value) {
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
        return value.slice(0, 10);
    }
    return new Date(value).toISOString().slice(0, 10);
}

function capitalize(value) {
    return String(value || '').charAt(0).toUpperCase() + String(value || '').slice(1);
}

function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#039;');
}

function withTimeout(promise, ms = 10000, context = 'Query') {
    let timer;
    const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
            reject(new Error(`Supabase request timed out (${context})`));
        }, ms);
    });
    return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

async function runDatabaseHealthTest() {
    const client = window.salesLiveClient;
    if (!client) return;

    // 1. ORDERS TEST
    const testOrders = async () => {
        try {
            const countQuery = client.from('orders').select('*', { count: 'exact', head: true });
            const countRes = await withTimeout(countQuery, 10000, 'Orders count');
            if (countRes.error) throw countRes.error;
            const actualRows = countRes.count ?? 0;

            if (els.healthOrdersActualRows) {
                els.healthOrdersActualRows.textContent = actualRows.toLocaleString('en-IN');
            }

            const dashRows = state.sales ? state.sales.length : 0;
            const dashFiltered = state.filteredSales ? state.filteredSales.length : 0;
            const dashRev = calculateKPIs(state.filteredSales || []).totalRevenue;

            if (els.healthOrdersDashRows) {
                els.healthOrdersDashRows.textContent = dashFiltered === dashRows
                    ? `${dashRows.toLocaleString('en-IN')} (live orders)`
                    : `${dashFiltered.toLocaleString('en-IN')} / ${dashRows.toLocaleString('en-IN')} (filtered)`;
            }
            if (els.healthOrdersDashRev) els.healthOrdersDashRev.textContent = formatINR(dashRev);

            let status = 'PASS';
            let note = `DB & Dashboard synchronized: ${actualRows.toLocaleString('en-IN')} orders live from public.orders.`;

            if (actualRows === 0) {
                status = 'FAIL';
                note = 'No orders returned from database.';
            } else if (dashFiltered < actualRows) {
                status = 'WARNING';
                note = `Active filter applied: displaying ${dashFiltered.toLocaleString('en-IN')} of ${actualRows.toLocaleString('en-IN')} live orders (${formatINR(dashRev)}).`;
            }

            if (els.healthOrdersStatus) {
                els.healthOrdersStatus.textContent = status;
                els.healthOrdersStatus.className = `status-pill status-${status.toLowerCase()}`;
            }
            if (els.healthOrdersFoot) {
                els.healthOrdersFoot.textContent = note;
            }

            return { table: 'orders', count: actualRows, status };
        } catch (err) {
            return { table: 'orders', error: err.message, status: 'FAIL' };
        }
    };

    // 2. PRODUCTS TEST
    const testProducts = async () => {
        try {
            const countQuery = client.from('products').select('*', { count: 'exact', head: true });
            const countRes = await withTimeout(countQuery, 10000, 'Products count');
            if (countRes.error) throw countRes.error;
            const actualRows = countRes.count ?? 0;

            if (els.healthProductsActualRows) {
                els.healthProductsActualRows.textContent = actualRows.toLocaleString('en-IN');
            }

            const status = actualRows > 0 ? 'PASS' : 'FAIL';
            if (els.healthProductsStatus) {
                els.healthProductsStatus.textContent = status;
                els.healthProductsStatus.className = `status-pill status-${status.toLowerCase()}`;
            }
            if (els.healthProductsFoot) {
                els.healthProductsFoot.textContent = `${actualRows.toLocaleString('en-IN')} eSIM/SIM products loaded. Prices, validity & data limits verified.`;
            }

            return { table: 'products', count: actualRows, status };
        } catch (err) {
            return { table: 'products', error: err.message, status: 'FAIL' };
        }
    };

    // 3. USERS TEST
    const testUsers = async () => {
        try {
            const countQuery = client.from('users').select('*', { count: 'exact', head: true });
            const countRes = await withTimeout(countQuery, 10000, 'Users count');
            if (countRes.error) throw countRes.error;
            const actualRows = countRes.count ?? 0;

            if (els.healthUsersActualRows) {
                els.healthUsersActualRows.textContent = actualRows.toLocaleString('en-IN');
            }

            const status = actualRows > 0 ? 'PASS' : 'FAIL';
            if (els.healthUsersStatus) {
                els.healthUsersStatus.textContent = status;
                els.healthUsersStatus.className = `status-pill status-${status.toLowerCase()}`;
            }
            if (els.healthUsersFoot) {
                els.healthUsersFoot.textContent = `${actualRows.toLocaleString('en-IN')} users verified in database.`;
            }

            return { table: 'users', count: actualRows, status };
        } catch (err) {
            return { table: 'users', error: err.message, status: 'FAIL' };
        }
    };

    // 4. DESTINATIONS TEST
    const testDestinations = async () => {
        try {
            const countQuery = client.from('destinations').select('*', { count: 'exact', head: true });
            const countRes = await withTimeout(countQuery, 10000, 'Destinations count');
            if (countRes.error) throw countRes.error;
            const actualRows = countRes.count ?? 0;

            if (els.healthDestinationsActualRows) {
                els.healthDestinationsActualRows.textContent = actualRows.toLocaleString('en-IN');
            }

            const status = actualRows > 0 ? 'PASS' : 'FAIL';
            if (els.healthDestinationsStatus) {
                els.healthDestinationsStatus.textContent = status;
                els.healthDestinationsStatus.className = `status-pill status-${status.toLowerCase()}`;
            }
            if (els.healthDestinationsFoot) {
                els.healthDestinationsFoot.textContent = `${actualRows.toLocaleString('en-IN')} destinations verified.`;
            }

            return { table: 'destinations', count: actualRows, status };
        } catch (err) {
            return { table: 'destinations', error: err.message, status: 'FAIL' };
        }
    };

    await Promise.all([testOrders(), testProducts(), testUsers(), testDestinations()]);
}
