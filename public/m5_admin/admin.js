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

// دالة لتنسيق الرسائل بدون أقواس JSON
function formatMessage(res, data, successText) {
  if (res.ok) {
    return successText;
  }
  if (data.fields && typeof data.fields === 'object') {
    const details = Object.entries(data.fields)
      .map(([field, msg]) => `${field}: ${msg}`)
      .join(', ');
    return `Error (${res.status}): ${details}`;
  }
  if (data.message) {
    return `Error (${res.status}): ${data.message}`;
  }
  if (data.error) {
    return `Error (${res.status}): ${data.error}`;
  }
  return `Error (${res.status})`;
}

// دالة لتنسيق التاريخ والوقت (فصل T بمسافة وحذف Z)
function formatDateTime(isoStr) {
  if (!isoStr) return '';
  // لإظهار التاريخ والوقت بمسافة واضحة بينهم:
  return String(isoStr).replace('T', '  ').replace('Z', '');
  // ملاحظة: لو تبين التاريخ فقط بدون وقت، بدّلي السطر اللي فوق بهذا:
  // return String(isoStr).split('T')[0];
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

  if (!res.ok) {
    document.getElementById('auth-status').textContent =
      formatMessage(res, data, '');
    return;
  }

  if (Number(data.is_admin) !== 1) {
    await apiFetch(endpoint('/auth/logout'), { method: 'POST' });
    document.getElementById('auth-status').textContent =
      'Error (403): Admin access required';
    return;
  }

  const name = data.username || username;
  document.getElementById('auth-status').textContent =
    `Logged in successfully as ${name} (Admin)`;
});

document.getElementById('me-btn').addEventListener('click', async () => {
  hideBanner();
  const res = await apiFetch(endpoint('/auth/me'));
  if (!res) return;
  const data = await parseJsonSafe(res);
  const role = Number(data.is_admin) === 1 ? 'Admin' : 'Student';
  const info = data.username ? `Active session: ${data.username} (${role})` : 'Session active';
  document.getElementById('auth-status').textContent =
    formatMessage(res, data, info);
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
  const okMsg = data.id
    ? `Product created successfully (ID: ${data.id})`
    : 'Product created successfully';
  document.getElementById('create-result').textContent =
    formatMessage(res, data, okMsg);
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
  document.getElementById('manage-result').textContent =
    formatMessage(res, data, `Product #${id} updated successfully`);
});

document.getElementById('delete-btn').addEventListener('click', async () => {
  hideBanner();
  const id = document.getElementById('prod-id').value.trim();
  const res = await apiFetch(endpoint(`/admin/products/${encodeURIComponent(id)}`), {
    method: 'DELETE'
  });
  if (!res) return;
  const data = await parseJsonSafe(res);
  document.getElementById('manage-result').textContent =
    formatMessage(res, data, `Product #${id} deleted successfully`);
});

document.getElementById('sales-btn').addEventListener('click', async () => {
  hideBanner();
  const res = await apiFetch(endpoint('/admin/reports/sales'));
  if (!res) return;
  const data = await parseJsonSafe(res);
  const tbody = document.getElementById('sales-body');
  if (!res.ok) {
    document.getElementById('sales-revenue').textContent = formatMessage(res, data, '');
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
      <td>${escapeHtml(formatDateTime(r.created_at))}</td>
    </tr>
  `).join('');
});