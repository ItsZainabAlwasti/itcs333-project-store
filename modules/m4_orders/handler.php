<?php
declare(strict_types=1);


$rest = trim($GLOBALS['__route']['rest'] ?? '', '/');
$method = http_method();
$pdo = db();

function orders_require_login()
{
    if (empty($_SESSION['user_id'])) {
        send_error(401, 'AUTH_REQUIRED');
    }
    return (int) $_SESSION['user_id'];
}

function orders_get_items($pdo, $orderId)
{
    $stmt = $pdo->prepare('SELECT product_id, qty, unit_price FROM order_items WHERE order_id = ? ORDER BY id');
    $stmt->execute([$orderId]);

    $items = [];
    foreach ($stmt->fetchAll() as $row) {
        $items[] = [
            'product_id' => (int) $row['product_id'],
            'qty' => (int) $row['qty'],
            'unit_price' => (float) $row['unit_price'],
        ];
    }
    return $items;
}

// POST /api/orders — checkout
if ($method === 'POST' && $rest === '') {
    $userId = orders_require_login();

    // 1) read the user's cart with each product's price and stock
    $stmt = $pdo->prepare(
        'SELECT cart_items.product_id, cart_items.qty, products.price, products.stock
         FROM cart_items
         JOIN products ON products.id = cart_items.product_id
         WHERE cart_items.user_id = ?
         ORDER BY cart_items.id'
    );
    $stmt->execute([$userId]);
    $cart = $stmt->fetchAll();

    if (count($cart) === 0) {
        send_error(400, 'CART_EMPTY');
    }

    // 2) group the same product together (e.g. Pen 1 + Pen 1 + Pen 1 = Pen 3)
    $products = [];
    foreach ($cart as $line) {
        $productId = (int) $line['product_id'];
        if (!isset($products[$productId])) {
            $products[$productId] = [
                'qty' => 0,
                'price' => (float) $line['price'],
                'stock' => (int) $line['stock'],
            ];
        }
        $products[$productId]['qty'] = $products[$productId]['qty'] + (int) $line['qty'];
    }

    // 3) check stock and calculate the total
    $total = 0;
    foreach ($products as $productId => $product) {
        if ($product['qty'] > $product['stock']) {
            send_error(409, 'INSUFFICIENT_STOCK', ['product_id' => $productId]);
        }
        $total = $total + ($product['price'] * $product['qty']);
    }
    $total = round($total, 2);
    $createdAt = gmdate('Y-m-d\TH:i:s\Z');

    // 4) save everything together (all or nothing)
    $pdo->beginTransaction();

    $orderId = db_insert_and_get_id($pdo, 'orders', [
        'user_id' => $userId,
        'total' => $total,
        'created_at' => $createdAt,
    ]);

    $addItem = $pdo->prepare('INSERT INTO order_items (order_id, product_id, qty, unit_price) VALUES (?, ?, ?, ?)');
    $lowerStock = $pdo->prepare('UPDATE products SET stock = stock - ? WHERE id = ?');

    $items = [];
    foreach ($products as $productId => $product) {
        $qty = $product['qty'];
        $price = $product['price'];

        $addItem->execute([$orderId, $productId, $qty, $price]);
        $lowerStock->execute([$qty, $productId]);

        $items[] = ['product_id' => $productId, 'qty' => $qty, 'unit_price' => $price];
    }

    $clearCart = $pdo->prepare('DELETE FROM cart_items WHERE user_id = ?');
    $clearCart->execute([$userId]);

    $pdo->commit();

    send_json(201, [
        'id' => $orderId,
        'user_id' => $userId,
        'total' => $total,
        'created_at' => $createdAt,
        'items' => $items,
    ]);
}

// GET /api/orders — order history
if ($method === 'GET' && $rest === '') {
    $userId = orders_require_login();

    $stmt = $pdo->prepare('SELECT id, total, created_at FROM orders WHERE user_id = ? ORDER BY id');
    $stmt->execute([$userId]);

    $orders = [];
    foreach ($stmt->fetchAll() as $row) {
        $orders[] = [
            'id' => (int) $row['id'],
            'total' => (float) $row['total'],
            'created_at' => $row['created_at'],
        ];
    }
    send_json(200, ['data' => $orders]);
}

// GET /api/orders/{id} — one order
if ($method === 'GET' && ctype_digit($rest)) {
    $userId = orders_require_login();
    $orderId = (int) $rest;

    $stmt = $pdo->prepare('SELECT id, user_id, total, created_at FROM orders WHERE id = ?');
    $stmt->execute([$orderId]);
    $order = $stmt->fetch();

    if (!$order) {
        send_error(404, 'NOT_FOUND');
    }

    // only the owner or an admin can see it
    $stmt = $pdo->prepare('SELECT is_admin FROM users WHERE id = ?');
    $stmt->execute([$userId]);
    $user = $stmt->fetch();
    $isAdmin = $user && (int) $user['is_admin'] === 1;

    if ((int) $order['user_id'] !== $userId && !$isAdmin) {
        send_error(403, 'FORBIDDEN');
    }

    send_json(200, [
        'id' => (int) $order['id'],
        'user_id' => (int) $order['user_id'],
        'total' => (float) $order['total'],
        'created_at' => $order['created_at'],
        'items' => orders_get_items($pdo, $orderId),
    ]);
}

send_error(404, 'NOT_FOUND');
