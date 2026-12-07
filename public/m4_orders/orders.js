document.addEventListener('DOMContentLoaded', function () {

    // ===== Get the elements =====
    const message = document.getElementById('message');
    const checkoutButton = document.getElementById('checkout-btn');
    const ordersBody = document.getElementById('orders-body');
    const detailsTitle = document.getElementById('details-title');
    const itemsBody = document.getElementById('items-body');

    // product id -> product name
    let productNames = {};

    // ===== Load product names from the catalog =====
    async function loadProductNames() {
        const response = await apiFetch('/api/catalog/products');
        if (!response || !response.ok) {
            return;
        }
        const body = await response.json();
        for (let i = 0; i < body.data.length; i++) {
            const product = body.data[i];
            productNames[product.id] = product.name;
        }
    }

    // ===== Get the product name (or a fallback) =====
    function getProductName(productId) {
        const name = productNames[productId];
        if (name === undefined) {
            return 'Product #' + productId;
        }
        return name;
    }

    // ===== GET /api/orders : load the order history =====
    async function loadOrders() {
        const response = await apiFetch('/api/orders');
        if (!response) {
            return;
        }
        if (response.status === 401) {
            message.textContent = 'Please log in to see your orders.';
            return;
        }
        const body = await response.json();
        showOrders(body.data);
    }

    // ===== Show the orders in the table =====
    function showOrders(orders) {
        ordersBody.innerHTML = '';

        if (orders.length === 0) {
            message.textContent = 'You have no orders yet.';
            return;
        }

        for (let i = 0; i < orders.length; i++) {
            const order = orders[i];

            const row = document.createElement('tr');
            row.dataset.id = order.id;

            const idCell = document.createElement('td');
            idCell.textContent = order.id;

            const totalCell = document.createElement('td');
            totalCell.textContent = Number(order.total).toFixed(2);

            const dateCell = document.createElement('td');
            dateCell.textContent = order.created_at;

            const actionsCell = document.createElement('td');
            const viewButton = document.createElement('button');
            viewButton.textContent = 'View';
            viewButton.className = 'view-btn';
            actionsCell.appendChild(viewButton);

            row.appendChild(idCell);
            row.appendChild(totalCell);
            row.appendChild(dateCell);
            row.appendChild(actionsCell);
            ordersBody.appendChild(row);
        }
    }

    // ===== GET /api/orders/{id} : load one order =====
    async function loadOrderDetails(orderId) {
        const response = await apiFetch('/api/orders/' + orderId);
        if (!response) {
            return;
        }
        if (response.status === 403) {
            message.textContent = 'You cannot view this order.';
            return;
        }
        if (response.status === 404) {
            message.textContent = 'Order not found.';
            return;
        }
        const order = await response.json();
        showOrderDetails(order);
    }

    // ===== Show the items of one order =====
    function showOrderDetails(order) {
        detailsTitle.textContent = 'Order #' + order.id + ' details';
        itemsBody.innerHTML = '';

        for (let i = 0; i < order.items.length; i++) {
            const item = order.items[i];

            const row = document.createElement('tr');

            const nameCell = document.createElement('td');
            nameCell.textContent = getProductName(item.product_id);

            const qtyCell = document.createElement('td');
            qtyCell.textContent = item.qty;

            const priceCell = document.createElement('td');
            priceCell.textContent = Number(item.unit_price).toFixed(2);

            row.appendChild(nameCell);
            row.appendChild(qtyCell);
            row.appendChild(priceCell);
            itemsBody.appendChild(row);
        }
    }

    // ===== POST /api/orders : place an order from the cart =====
    async function placeOrder() {
        const options = {};
        options.method = 'POST';

        const response = await apiFetch('/api/orders', options);
        if (!response) {
            return;
        }

        if (response.status === 401) {
            message.textContent = 'Please log in to place an order.';
            return;
        }
        if (response.status === 400) {
            message.textContent = 'Your cart is empty.';
            return;
        }
        if (response.status === 409) {
            const errorBody = await response.json();
            message.textContent = 'Not enough stock for ' + getProductName(errorBody.product_id) + '.';
            return;
        }

        const newOrder = await response.json();
        message.textContent = 'Order #' + newOrder.id + ' placed. Total: ' + Number(newOrder.total).toFixed(2);

        await loadOrders();
        showOrderDetails(newOrder);
    }

    // ===== Events =====
    checkoutButton.addEventListener('click', placeOrder);

    ordersBody.addEventListener('click', function (event) {
        if (event.target.classList.contains('view-btn')) {
            const row = event.target.closest('tr');
            loadOrderDetails(row.dataset.id);
        }
    });

    // ===== Start =====
    async function start() {
        await loadProductNames();
        await loadOrders();
    }

    start();
});