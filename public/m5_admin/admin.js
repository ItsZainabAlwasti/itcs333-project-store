const apiBase = window.location.pathname.includes('/public/')
  ? window.location.pathname.split('/public/')[0] + '/public/api.php'
  : '/api';

function endpoint(path) {
  return apiBase === '/api' ? '/api' + path : apiBase + path;
}

async function parseJsonSafe(res) {
  try {
    return await res.json();
  } catch (_) {
    return {};
  }
}

document.getElementById('login-btn').addEventListener('click', async () => {
  hideBanner();
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  const res = await apiFetch(endpoint('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  if (!res) return;
  const data = await parseJsonSafe(res);
  document.getElementById('auth-status').textContent =
    res.ok ? `Logged in (${res.status}): ${JSON.stringify(data)}` : `Error (${res.status}): ${JSON.stringify(data)}`;
});

document.getElementById('me-btn').addEventListener('click', async () => {
  hideBanner();
  const res = await apiFetch(endpoint('/auth/me'));
  if (!res) return;
  const data = await parseJsonSafe(res);
  document.getElementById('auth-status').textContent = `Session (${res.status}): ${JSON.stringify(data)}`;
});

document.getElementById('create-btn').addEventListener('click', async () => {
  hideBanner();
  const payload = {
    category_id: Number(document.getElementById('create-cat').value),
    name: document.getElementById('create-name').value.trim(),
    price: Number(document.getElementById('create-price').value),
    stock: Number(document.getElementById('create-stock').value)
  };
  const res = await apiFetch(endpoint('/admin/products'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res) return;
  const data = await parseJsonSafe(res);
  if (res.status === 201 && data.id) {
    document.getElementById('prod-id').value = data.id;
  }
  document.getElementById('create-result').textContent = `Response (${res.status}): ${JSON.stringify(data)}`;
});

document.getElementById('update-btn').addEventListener('click', async () => {
  hideBanner();
  const id = document.getElementById('prod-id').value.trim();
  const payload = {
    category_id: Number(document.getElementById('upd-cat').value),
    name: document.getElementById('upd-name').value.trim(),
    price: Number(document.getElementById('upd-price').value),
    stock: Number(document.getElementById('upd-stock').value)
  };
  const res = await apiFetch(endpoint(`/admin/products/${encodeURIComponent(id)}`), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  if (!res) return;
  const data = await parseJsonSafe(res);
  document.getElementById('manage-result').textContent = `Response (${res.status}): ${JSON.stringify(data)}`;
});

document.getElementById('delete-btn').addEventListener('click', async () => {
  hideBanner();
  const id = document.getElementById('prod-id').value.trim();
  const res = await apiFetch(endpoint(`/admin/products/${encodeURIComponent(id)}`), {
    method: 'DELETE'
  });
  if (!res) return;
  const data = await parseJsonSafe(res);
  document.getElementById('manage-result').textContent = `Response (${res.status}): ${JSON.stringify(data)}`;
});

document.getElementById('sales-btn').addEventListener('click', async () => {
  hideBanner();
  const res = await apiFetch(endpoint('/admin/reports/sales'));
  if (!res) return;
  const data = await parseJsonSafe(res);
  const tbody = document.getElementById('sales-body');
  if (!res.ok) {
    document.getElementById('sales-revenue').textContent = `Error (${res.status}): ${JSON.stringify(data)}`;
    tbody.innerHTML = '';
    return;
  }
  document.getElementById('sales-revenue').textContent = `Total Revenue: ${Number(data.revenue || 0).toFixed(2)}`;
  const rows = Array.isArray(data.data) ? data.data : [];
  tbody.innerHTML = rows.map((r) => `
    <tr>
      <td>${escapeHtml(r.order_id)}</td>
      <td>${escapeHtml(r.user_id)}</td>
      <td>${escapeHtml(r.total)}</td>
      <td>${escapeHtml(r.created_at)}</td>
    </tr>
  `).join('');
});