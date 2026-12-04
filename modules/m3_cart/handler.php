<?php
declare(strict_types=1);

// ===== 1. Read the route =====
$rest = $GLOBALS['__route']['rest'] ?? '';
$rest = trim($rest, '/');
$method = http_method();

// ===== 2. The user must be logged in =====
if (empty($_SESSION['user_id'])) {
    send_error(401, 'AUTH_REQUIRED');
}
$userId = (int) $_SESSION['user_id'];

// ===== 3. Connect to the database =====
$pdo = db();

// ===== Helper: get one cart item (only if it belongs to this user) =====
function m3_getItem(PDO $pdo, int $itemId, int $userId): ?array
{
    $sql = 'SELECT cart_items.id, cart_items.product_id, cart_items.qty, products.price
            FROM cart_items
            JOIN products ON products.id = cart_items.product_id
            WHERE cart_items.id = ? AND cart_items.user_id = ?';

    $stmt = $pdo->prepare($sql);
    $stmt->execute([$itemId, $userId]);
    $row = $stmt->fetch();

    if (!$row) {
        return null;
    }
    return m3_formatItem($row);
}

// ===== Helper: build the item shape from the contract =====
function m3_formatItem(array $row): array
{
    $qty = (int) $row['qty'];
    $unitPrice = (float) $row['price'];

    return [
        'id' => (int) $row['id'],
        'product_id' => (int) $row['product_id'],
        'qty' => $qty,
        'unit_price' => $unitPrice,
        'subtotal' => round($qty * $unitPrice, 2),
    ];
}

// ===== GET /api/cart : list the cart =====
if ($method === 'GET' && $rest === '') {
    $sql = 'SELECT cart_items.id, cart_items.product_id, cart_items.qty, products.price
            FROM cart_items
            JOIN products ON products.id = cart_items.product_id
            WHERE cart_items.user_id = ?
            ORDER BY cart_items.id';

    $stmt = $pdo->prepare($sql);
    $stmt->execute([$userId]);
    $rows = $stmt->fetchAll();

    $items = [];
    $total = 0;
    foreach ($rows as $row) {
        $item = m3_formatItem($row);
        $items[] = $item;
        $total += $item['subtotal'];
    }

    send_json(200, ['data' => $items, 'total' => round($total, 2)]);
}

// ===== POST /api/cart : add a product =====
if ($method === 'POST' && $rest === '') {
    $data = json_body();
    $productId = filter_var($data['product_id'] ?? null, FILTER_VALIDATE_INT);
    $qty = filter_var($data['qty'] ?? null, FILTER_VALIDATE_INT);

    if ($qty === false || $qty < 1) {
        $errors = [];
        $errors['qty'] = 'must be >= 1';
        send_error(422, 'VALIDATION', ['fields' => $errors]);
    }

    if ($productId === false) {
        send_error(404, 'PRODUCT_NOT_FOUND');
    }

    $sql = 'SELECT id FROM products WHERE id = ?';
    $stmt = $pdo->prepare($sql);
    $stmt->execute([$productId]);
    if (!$stmt->fetch()) {
        send_error(404, 'PRODUCT_NOT_FOUND');
    }

    $newItem = [];
    $newItem['user_id'] = $userId;
    $newItem['product_id'] = $productId;
    $newItem['qty'] = $qty;

    $itemId = db_insert_and_get_id($pdo, 'cart_items', $newItem);

    $addedItem = m3_getItem($pdo, $itemId, $userId);
    send_json(201, $addedItem);
}

// ===== PATCH /api/cart/{id} : change the quantity =====
if ($method === 'PATCH' && $rest !== '') {
    $itemId = param_id($rest);
    if ($itemId === null || m3_getItem($pdo, $itemId, $userId) === null) {
        send_error(404, 'NOT_FOUND');
    }

    $data = json_body();
    $qty = filter_var($data['qty'] ?? null, FILTER_VALIDATE_INT);
    if ($qty === false || $qty < 1) {
        $errors = [];
        $errors['qty'] = 'must be >= 1';
        send_error(422, 'VALIDATION', ['fields' => $errors]);
    }

    $sql = 'UPDATE cart_items SET qty = ? WHERE id = ? AND user_id = ?';
    $stmt = $pdo->prepare($sql);
    $stmt->execute([$qty, $itemId, $userId]);

    $updatedItem = m3_getItem($pdo, $itemId, $userId);
    send_json(200, $updatedItem);
}

// ===== DELETE /api/cart/{id} : remove an item =====
if ($method === 'DELETE' && $rest !== '') {
    $itemId = param_id($rest);
    if ($itemId === null || m3_getItem($pdo, $itemId, $userId) === null) {
        send_error(404, 'NOT_FOUND');
    }

    $sql = 'DELETE FROM cart_items WHERE id = ? AND user_id = ?';
    $stmt = $pdo->prepare($sql);
    $stmt->execute([$itemId, $userId]);

    send_json(200, ['deleted' => true]);
}

// ===== Anything else =====
send_error(404, 'NOT_FOUND');