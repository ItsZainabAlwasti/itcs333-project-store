document.addEventListener('DOMContentLoaded', function () {

  const cartBody = document.getElementById('cart-body');
  const cartTotal = document.getElementById('cart-total');
  const message = document.getElementById('message');

  let productNames = {};

  // ===== Get product names from the catalog (module m2) =====
  async function loadProductNames() {
    const response = await apiFetch('/api/catalog/products');

    if (response === null || !response.ok) {
      return;
    }

    const body = await response.json();
    if (!body.data) {
      return;
    }

    for (let i = 0; i < body.data.length; i++) {
      const product = body.data[i];
      productNames[product.id] = product.name;
    }
  }

  // ===== Get the cart from the server =====
  async function loadCart() {
    const response = await apiFetch('/api/cart');

    if (response === null) {
      return;
    }

    if (response.status === 401) {
      message.textContent = 'Please log in to see your cart.';
      return;
    }

    const body = await response.json();
    showCart(body.data, body.total);
  }

  // ===== Draw the cart table =====
  function showCart(items, total) {
    cartBody.innerHTML = '';

    if (items.length === 0) {
      message.textContent = 'Your cart is empty.';
    } else {
      message.textContent = '';
    }

    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      const row = document.createElement('tr');
      row.dataset.id = item.id;

      let name = productNames[item.product_id];
      if (name === undefined) {
        name = 'Product #' + item.product_id;
      }

      const nameCell = document.createElement('td');
      nameCell.textContent = name;

      const priceCell = document.createElement('td');
      priceCell.textContent = item.unit_price.toFixed(2);

      const qtyCell = document.createElement('td');
      const qtyInput = document.createElement('input');
      qtyInput.type = 'number';
      qtyInput.min = '1';
      qtyInput.value = item.qty;
      qtyInput.className = 'qty-input';
      qtyCell.appendChild(qtyInput);

      const subtotalCell = document.createElement('td');
      subtotalCell.textContent = item.subtotal.toFixed(2);

      const actionsCell = document.createElement('td');
      const updateBtn = document.createElement('button');
      updateBtn.textContent = 'Update';
      updateBtn.className = 'update-btn';
      const removeBtn = document.createElement('button');
      removeBtn.textContent = 'Remove';
      removeBtn.className = 'remove-btn';
      actionsCell.appendChild(updateBtn);
      actionsCell.appendChild(removeBtn);

      row.appendChild(nameCell);
      row.appendChild(priceCell);
      row.appendChild(qtyCell);
      row.appendChild(subtotalCell);
      row.appendChild(actionsCell);
      cartBody.appendChild(row);
    }

    cartTotal.textContent = total.toFixed(2);
  }

  // ===== Change the quantity of one item =====
  async function updateItem(itemId, qty) {
    const options = {};
    options.method = 'PATCH';
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify({ qty: qty });

    const response = await apiFetch('/api/cart/' + itemId, options);

    if (response === null) {
      return;
    }

    if (response.status === 422) {
      message.textContent = 'Quantity must be 1 or more.';
      return;
    }

    loadCart();
  }

  // ===== Remove one item =====
  async function removeItem(itemId) {
    const options = {};
    options.method = 'DELETE';

    const response = await apiFetch('/api/cart/' + itemId, options);

    if (response === null) {
      return;
    }

    loadCart();
  }

  // ===== One listener for all buttons (event delegation) =====
  cartBody.addEventListener('click', function (event) {
    const clicked = event.target;
    const row = clicked.closest('tr');

    if (row === null) {
      return;
    }

    const itemId = row.dataset.id;

    if (clicked.classList.contains('update-btn')) {
      const qtyInput = row.querySelector('.qty-input');
      const qty = Number(qtyInput.value);
      updateItem(itemId, qty);
    } else if (clicked.classList.contains('remove-btn')) {
      removeItem(itemId);
    }
  });

  // ===== Start =====
  async function start() {
    await loadProductNames();
    await loadCart();
  }

  start();

});