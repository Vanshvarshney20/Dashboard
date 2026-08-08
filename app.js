const state = {
    sales: [],
    filteredSales: [],
    tableRows: {},
    tableErrors: {},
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
    bindEvents();
    startClock();
    loadSales();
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
        salesTableBody: document.getElementById('salesTableBody'),
        salesTableState: document.getElementById('salesTableState'),
        tableCount: document.getElementById('tableCount'),
        allTablesGrid: document.getElementById('allTablesGrid'),
        allTablesCount: document.getElementById('allTablesCount'),
        activityList: document.getElementById('activityList'),
        saleModal: document.getElementById('saleModal'),
        modalDetails: document.getElementById('modalDetails'),
        toastContainer: document.getElementById('toastContainer')
    });
}

function bindEvents() {
    els.refreshButton.addEventListener('click', loadSales);
    els.retryButton.addEventListener('click', loadSales);
    els.clearFiltersButton.addEventListener('click', clearFilters);
    els.searchInput.addEventListener('input', applyFilters);
    els.statusFilter.addEventListener('change', applyFilters);
    els.categoryFilter.addEventListener('change', applyFilters);
    els.regionFilter.addEventListener('change', applyFilters);
    els.startDateFilter.addEventListener('change', applyFilters);
    els.endDateFilter.addEventListener('change', applyFilters);
    els.salesTableBody.addEventListener('click', handleTableClick);
    els.salesTableBody.addEventListener('keydown', handleTableKeydown);
    document.querySelectorAll('[data-close-modal]').forEach((item) => {
        item.addEventListener('click', closeSaleModal);
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closeSaleModal();
    });
}

function startClock() {
    const tick = () => {
        els.currentDateTime.textContent = new Intl.DateTimeFormat('en-IN', {
            dateStyle: 'medium',
            timeStyle: 'short'
        }).format(new Date());
    };
    tick();
    setInterval(tick, 30000);
}

async function loadSales() {
    state.isLoading = true;
    setLoadingState(true);
    setConnectionStatus(false, 'Connecting');

    if (window.salesLiveSupabaseError || !window.salesLiveClient) {
        handleLoadError(window.salesLiveSupabaseError || 'Supabase client is not available.');
        return;
    }

    try {
        const results = await Promise.all(getConfiguredTables().map(loadTableRows));
        state.tableRows = {};
        state.tableErrors = {};

        results.forEach((result) => {
            if (result.error) {
                state.tableErrors[result.name] = result.error;
                return;
            }
            state.tableRows[result.name] = result.rows;
        });

        const readableTables = Object.keys(state.tableRows);
        if (!readableTables.length) {
            throw new Error('No configured tables could be read from Supabase.');
        }

        state.sales = normalizeSales(state.tableRows.sales || []);
        state.isLoading = false;
        setLoadingState(false);
        setConnectionStatus(true, getLiveLabel());
        if (getTotalReadableRows() > 0) {
            clearConnectionNotice();
        } else {
            showConnectionNotice(
                'Connected, but no table rows are readable.',
                `Supabase returned 0 rows for ${readableTables.map((name) => `public.${name}`).join(', ')}. Add rows or check table RLS policies, then refresh.`,
                'info'
            );
        }
        refreshDashboard();
        subscribeToRealtime();
    } catch (error) {
        handleLoadError(error.message || 'Unable to load sales.');
    }
}

function handleLoadError(message) {
    state.isLoading = false;
    setLoadingState(false);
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
        const { data, error } = await window.salesLiveClient
            .from(name)
            .select('*')
            .limit(100);

        if (error) throw error;

        return {
            name,
            rows: sortRowsByDate(data || [])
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
    const configured = Array.isArray(window.salesLiveTables) ? window.salesLiveTables : ['sales'];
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
    els.connectionErrorTitle.textContent = title;
    els.connectionErrorText.textContent = message;
    els.connectionError.classList.toggle('info', type === 'info');
    els.connectionError.classList.remove('hidden');
}

function clearConnectionNotice() {
    els.connectionError.classList.remove('info');
    els.connectionError.classList.add('hidden');
}

function normalizeSales(sales) {
    return sales.map((sale) => ({
        ...sale,
        amount: Number(sale.amount || 0),
        quantity: Number(sale.quantity || 0),
        status: String(sale.status || 'completed').toLowerCase(),
        category: sale.category || 'Other',
        region: sale.region || 'Unassigned'
    }));
}

function applyFilters() {
    state.filters = {
        search: els.searchInput.value.trim().toLowerCase(),
        status: els.statusFilter.value,
        category: els.categoryFilter.value,
        region: els.regionFilter.value,
        startDate: els.startDateFilter.value,
        endDate: els.endDateFilter.value
    };
    refreshDashboard();
}

function clearFilters() {
    els.searchInput.value = '';
    els.statusFilter.value = '';
    els.categoryFilter.value = '';
    els.regionFilter.value = '';
    els.startDateFilter.value = '';
    els.endDateFilter.value = '';
    applyFilters();
}

function refreshDashboard() {
    populateFilterOptions();
    state.filteredSales = getFilteredSales();
    renderKPIs(calculateKPIs(state.filteredSales));
    renderCharts(state.filteredSales);
    renderSalesTable(state.filteredSales);
    renderActivity(state.filteredSales);
    renderAllTables();
}

function populateFilterOptions() {
    syncSelectOptions(els.categoryFilter, uniqueValues(state.sales.map((sale) => sale.category)), state.filters.category);
    syncSelectOptions(els.regionFilter, uniqueValues(state.sales.map((sale) => sale.region)), state.filters.region);
}

function syncSelectOptions(select, values, selectedValue) {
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
        const text = [sale.order_id, sale.customer_name, sale.product_name].join(' ').toLowerCase();
        const createdAt = new Date(sale.created_at);
        const startDate = state.filters.startDate ? startOfDay(state.filters.startDate) : null;
        const endDate = state.filters.endDate ? endOfDay(state.filters.endDate) : null;

        return (!state.filters.search || text.includes(state.filters.search))
            && (!state.filters.status || sale.status === state.filters.status)
            && (!state.filters.category || sale.category === state.filters.category)
            && (!state.filters.region || sale.region === state.filters.region)
            && (!startDate || createdAt >= startDate)
            && (!endDate || createdAt <= endDate);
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

function renderKPIs(kpis) {
    els.totalRevenue.textContent = formatINR(kpis.totalRevenue);
    els.totalOrders.textContent = String(kpis.totalOrders);
    els.averageOrderValue.textContent = formatINR(kpis.averageOrderValue);
    els.todayRevenue.textContent = formatINR(kpis.todayRevenue);
    document.querySelectorAll('.skeleton-text').forEach((item) => item.classList.remove('skeleton-text'));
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

    state.charts.revenue = upsertChart('revenueChart', state.charts.revenue, {
        type: 'line',
        data: {
            labels: displayLabels,
            datasets: [{
                label: 'Revenue ₹',
                data: values,
                borderColor: '#2563eb',
                backgroundColor: 'rgba(37, 99, 235, 0.16)',
                fill: true,
                tension: 0.35,
                pointRadius: 3,
                pointHoverRadius: 5
            }]
        },
        options: chartOptions(true)
    });
}

function renderCategoryChart(sales) {
    const revenueByCategory = groupRevenue(sales, (sale) => sale.category || 'Other');
    const labels = Object.keys(revenueByCategory);
    const values = labels.map((label) => revenueByCategory[label]);

    state.charts.category = upsertChart('categoryChart', state.charts.category, {
        type: 'doughnut',
        data: {
            labels,
            datasets: [{
                data: values,
                backgroundColor: ['#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#06b6d4', '#ef4444', '#64748b'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { boxWidth: 10, usePointStyle: true } },
                tooltip: { callbacks: { label: tooltipINR } }
            },
            cutout: '64%'
        }
    });
}

function renderRegionChart(sales) {
    const revenueByRegion = groupRevenue(sales, (sale) => sale.region || 'Unassigned');
    const labels = Object.keys(revenueByRegion).sort((a, b) => revenueByRegion[b] - revenueByRegion[a]);
    const values = labels.map((label) => revenueByRegion[label]);

    state.charts.region = upsertChart('regionChart', state.charts.region, {
        type: 'bar',
        data: {
            labels,
            datasets: [{
                label: 'Revenue ₹',
                data: values,
                backgroundColor: '#0ea5e9',
                borderRadius: 8
            }]
        },
        options: chartOptions(false)
    });
}

function upsertChart(canvasId, chart, config) {
    if (chart) {
        chart.data = config.data;
        chart.options = config.options;
        chart.update();
        return chart;
    }
    return new Chart(document.getElementById(canvasId), config);
}

function chartOptions(showXGrid) {
    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: tooltipINR } }
        },
        scales: {
            x: { grid: { display: showXGrid }, ticks: { color: '#64748b' } },
            y: {
                beginAtZero: true,
                grid: { color: '#e2e8f0' },
                ticks: {
                    color: '#64748b',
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
    els.tableCount.textContent = `${sales.length} ${sales.length === 1 ? 'order' : 'orders'}`;
    els.salesTableBody.innerHTML = '';

    if (state.isLoading) {
        els.salesTableState.textContent = 'Loading sales...';
        els.salesTableState.classList.remove('hidden');
        return;
    }

    if (!sales.length) {
        const emptyMessage = state.sales.length
            ? 'No rows match the current filters.'
            : 'The dashboard is connected, but Supabase returned no sales rows.';
        els.salesTableState.innerHTML = `<strong>No sales found</strong><span>${emptyMessage}</span>`;
        els.salesTableState.classList.remove('hidden');
        return;
    }

    els.salesTableState.classList.add('hidden');
    sales.forEach((sale) => {
        const row = document.createElement('tr');
        row.dataset.saleId = sale.id;
        row.tabIndex = 0;
        row.innerHTML = `
            <td>${escapeHtml(sale.order_id)}</td>
            <td>${escapeHtml(sale.customer_name)}</td>
            <td>${escapeHtml(sale.product_name)}</td>
            <td>${escapeHtml(sale.category)}</td>
            <td>${formatINR(sale.amount)}</td>
            <td><span class="badge ${sale.status}">${capitalize(sale.status)}</span></td>
            <td>${formatDateTime(sale.created_at)}</td>
        `;
        els.salesTableBody.appendChild(row);
    });
}

function renderAllTables() {
    const tableNames = getConfiguredTables();
    const readableCount = Object.keys(state.tableRows).length;
    const totalRows = getTotalReadableRows();

    els.allTablesCount.textContent = state.isLoading
        ? 'Loading tables...'
        : `${readableCount}/${tableNames.length} tables, ${totalRows} rows`;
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
                <p>${escapeHtml(sale.customer_name)} purchased ${escapeHtml(sale.product_name)}</p>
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
    const rows = [
        ['Order ID', sale.order_id],
        ['Customer name', sale.customer_name],
        ['Product', sale.product_name],
        ['Category', sale.category],
        ['Quantity', sale.quantity],
        ['Amount', formatINR(sale.amount)],
        ['Region', sale.region],
        ['Status', capitalize(sale.status)],
        ['Created date/time', formatDateTime(sale.created_at)]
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
    els.saleModal.classList.add('hidden');
}

function subscribeToRealtime() {
    if (state.realtimeChannel) return;

    state.realtimeChannel = window.salesLiveClient
        .channel('sales-live')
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
    els.connectionStatus.classList.toggle('live', isLive);
    els.connectionStatus.classList.toggle('disconnected', !isLive);
    els.connectionStatus.querySelector('span:last-child').textContent = label;
}

function setLoadingState(isLoading) {
    document.body.classList.toggle('is-loading', isLoading);
    els.refreshButton.disabled = isLoading;
}

function showToast(message, type = 'info') {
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

function startOfDay(value) {
    const date = new Date(`${value}T00:00:00`);
    return date;
}

function endOfDay(value) {
    const date = new Date(`${value}T23:59:59.999`);
    return date;
}

function toDateKey(value) {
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
