<?php
$rest = $GLOBALS['__route']['rest'] ?? '';

if (http_method() !== 'GET') {
    send_error(404, 'NOT_FOUND');
}

$pdo = db();

function catalog_product($row)
{
    return [
        'id' => (int) $row['id'],
        'category_id' => (int) $row['category_id'],
        'name' => $row['name'],
        'price' => (float) $row['price'],
        'stock' => (int) $row['stock']
    ];
}

if ($rest === '/categories') {
    $stmt = $pdo->prepare('SELECT id, name FROM categories ORDER BY id');
    $stmt->execute();
    $categories = [];
    foreach ($stmt->fetchAll() as $row) {
        $categories[] = ['id' => (int) $row['id'], 'name' => $row['name']];
    }
    send_json(200, ['data' => $categories]);
}

if ($rest === '/products') {
    $sql = 'SELECT id, category_id, name, price, stock FROM products WHERE 1 = 1';
    $params = [];

    if (isset($_GET['category_id']) && !is_array($_GET['category_id']) && preg_match('/^[0-9]+$/', $_GET['category_id'])) {
        $sql .= ' AND category_id = ?';
        $params[] = (int) $_GET['category_id'];
    }

    if (isset($_GET['q']) && !is_array($_GET['q']) && $_GET['q'] !== '') {
        $sql .= ' AND LOWER(name) LIKE LOWER(?)';
        $params[] = '%' . $_GET['q'] . '%';
    }

    $sql .= ' ORDER BY id';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    $products = [];
    foreach ($stmt->fetchAll() as $row) {
        $products[] = catalog_product($row);
    }
    send_json(200, ['data' => $products]);
}

if (preg_match('#^/products/([0-9]+)$#', $rest, $matches)) {
    $stmt = $pdo->prepare('SELECT id, category_id, name, price, stock FROM products WHERE id = ?');
    $stmt->execute([(int) $matches[1]]);
    $product = $stmt->fetch();

    if ($product === false) {
        send_error(404, 'NOT_FOUND');
    }
    send_json(200, catalog_product($product));
}

send_error(404, 'NOT_FOUND');
