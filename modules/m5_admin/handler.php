<?php
declare(strict_types=1);

$rest = $GLOBALS['__route']['rest'] ?? '';
$method = http_method();
$pdo = db();

function m5_require_admin(PDO $pdo): int
{
    if (empty($_SESSION['user_id'])) {
        send_error(401, 'AUTH_REQUIRED');
    }

    $uid = (int) $_SESSION['user_id'];
    $stmt = $pdo->prepare('SELECT is_admin FROM users WHERE id = ?');
    $stmt->execute([$uid]);
    $row = $stmt->fetch();

    if (!$row || (int) $row['is_admin'] !== 1) {
        send_error(403, 'FORBIDDEN');
    }

    return $uid;
}

function m5_product_row(array $r): array
{
    return [
        'id' => (int) $r['id'],
        'category_id' => (int) $r['category_id'],
        'name' => (string) $r['name'],
        'price' => (float) $r['price'],
        'stock' => (int) $r['stock'],
    ];
}

function m5_validate_product(array $b): array
{
    $fields = [];

    if (trim((string) ($b['name'] ?? '')) === '') {
        $fields['name'] = 'required';
    }
    if (!isset($b['price']) || !is_numeric($b['price']) || (float) $b['price'] < 0) {
        $fields['price'] = 'must be >= 0';
    }
    if (!isset($b['stock']) || !is_numeric($b['stock']) || (int) $b['stock'] < 0) {
        $fields['stock'] = 'must be >= 0';
    }
    if (!isset($b['category_id']) || !is_numeric($b['category_id']) || (int) $b['category_id'] <= 0) {
        $fields['category_id'] = 'required';
    }

    return $fields;
}

function m5_log_action(PDO $pdo, int $adminId, string $action): void
{
    try {
        db_insert_and_get_id($pdo, 'admin_log', [
            'admin_id' => $adminId,
            'action' => $action,
            'created_at' => gmdate('c'),
        ]);
    } catch (Throwable $e) {
        // Keep main admin operation unaffected if logging fails in a test edge case.
    }
}

switch (true) {
    case $method === 'POST' && $rest === '/products': {
        $adminId = m5_require_admin($pdo);
        $b = json_body();
        $fields = m5_validate_product($b);
        if ($fields) {
            send_error(422, 'VALIDATION', ['fields' => $fields]);
        }

        $categoryId = (int) $b['category_id'];
        $name = trim((string) $b['name']);
        $price = (float) $b['price'];
        $stock = (int) $b['stock'];

        $id = db_insert_and_get_id($pdo, 'products', [
            'category_id' => $categoryId,
            'name' => $name,
            'price' => $price,
            'stock' => $stock,
        ]);

        m5_log_action($pdo, $adminId, "create_product:{$id}");

        send_json(201, m5_product_row([
            'id' => $id,
            'category_id' => $categoryId,
            'name' => $name,
            'price' => $price,
            'stock' => $stock,
        ]));
    }

    case $method === 'PUT' && preg_match('#^/products/(\d+)$#', $rest, $mm): {
        $adminId = m5_require_admin($pdo);
        $productId = (int) $mm[1];

        $stmt = $pdo->prepare('SELECT id FROM products WHERE id = ?');
        $stmt->execute([$productId]);
        if (!$stmt->fetch()) {
            send_error(404, 'NOT_FOUND');
        }

        $b = json_body();
        $fields = m5_validate_product($b);
        if ($fields) {
            send_error(422, 'VALIDATION', ['fields' => $fields]);
        }

        $categoryId = (int) $b['category_id'];
        $name = trim((string) $b['name']);
        $price = (float) $b['price'];
        $stock = (int) $b['stock'];

        $upd = $pdo->prepare('UPDATE products SET category_id = ?, name = ?, price = ?, stock = ? WHERE id = ?');
        $upd->execute([$categoryId, $name, $price, $stock, $productId]);

        m5_log_action($pdo, $adminId, "update_product:{$productId}");

        $out = $pdo->prepare('SELECT id, category_id, name, price, stock FROM products WHERE id = ?');
        $out->execute([$productId]);
        send_json(200, m5_product_row($out->fetch()));
    }

    case $method === 'DELETE' && preg_match('#^/products/(\d+)$#', $rest, $mm): {
        $adminId = m5_require_admin($pdo);
        $productId = (int) $mm[1];

        $stmt = $pdo->prepare('DELETE FROM products WHERE id = ?');
        $stmt->execute([$productId]);
        if ($stmt->rowCount() === 0) {
            send_error(404, 'NOT_FOUND');
        }

        m5_log_action($pdo, $adminId, "delete_product:{$productId}");

        send_json(200, ['deleted' => true]);
    }

    case $method === 'GET' && $rest === '/reports/sales': {
        m5_require_admin($pdo);

        $rows = $pdo->query('SELECT order_id, user_id, total, created_at FROM v_sales ORDER BY order_id')->fetchAll();
        $data = array_map(static function (array $r): array {
            return [
                'order_id' => (int) $r['order_id'],
                'user_id' => (int) $r['user_id'],
                'total' => (float) $r['total'],
                'created_at' => (string) $r['created_at'],
            ];
        }, $rows);

        $revenue = round(array_sum(array_column($data, 'total')), 2);
        send_json(200, ['data' => $data, 'revenue' => $revenue]);
    }

    default:
        send_error(404, 'NOT_FOUND');
}