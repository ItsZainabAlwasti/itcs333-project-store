const categoryNames = {};
const list = document.getElementById('catalog-list');
const statusText = document.getElementById('catalog-status');
const details = document.getElementById('details');
let detailRequest = 0;

async function catalogGet(path) {
    try {
        const response = await apiFetch(path);
        if (!response) return null;
        if (!response.ok) {
            showBanner(response.status === 404 ? 'Product not found.' : 'Unable to load catalog data.');
            return null;
        }
        return await response.json();
    } catch (error) {
        showBanner('Unable to read catalog data.');
        return null;
    }
}

async function loadCategories() {
    const result = await catalogGet('/api/catalog/categories');
    if (!result || !result.data) return;
    const select = document.getElementById('category');
    for (const category of result.data) {
        categoryNames[category.id] = category.name;
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = category.name;
        select.appendChild(option);
    }
}

function addText(parent, tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.appendChild(element);
}

function productCard(product) {
    const card = document.createElement('article');
    card.className = 'card';
    addText(card, 'h3', product.name);
    addText(card, 'p', categoryNames[product.category_id] || 'Category ' + product.category_id);
    addText(card, 'p', '$' + product.price);
    addText(card, 'p', 'Stock: ' + product.stock);

    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'View details';
    button.addEventListener('click', function () {
        showProduct(product.id);
    });
    card.appendChild(button);

    const cartButton = document.createElement('button');
    cartButton.type = 'button';
    cartButton.textContent = 'Add to Cart';
    cartButton.addEventListener('click', function () {
        addToCart(product.id);
    });
    card.appendChild(cartButton);

    return card;
}

async function loadCatalog() {
    statusText.textContent = 'Loading products...';
    const result = await catalogGet('/api/catalog/products' + window.location.search);
    if (!result || !result.data) {
        statusText.textContent = 'Products could not be loaded.';
        return;
    }
    list.textContent = '';
    for (const product of result.data) {
        list.appendChild(productCard(product));
    }
    statusText.textContent = result.data.length ? result.data.length + ' product(s) found.' : 'No products found.';
}

async function showProduct(id) {
    const request = ++detailRequest;
    hideBanner();
    const result = await catalogGet('/api/catalog/products/' + id);
    if (request !== detailRequest || !result) return;
    const content = document.getElementById('detail-content');
    content.textContent = '';
    content.appendChild(productCardDetails(result));
    details.hidden = false;
}

function productCardDetails(product) {
    const content = document.createElement('div');
    addText(content, 'h3', product.name);
    addText(content, 'p', 'Product ID: ' + product.id);
    addText(content, 'p', 'Category: ' + (categoryNames[product.category_id] || product.category_id));
    addText(content, 'p', 'Price: $' + product.price);
    addText(content, 'p', 'Stock: ' + product.stock);
    return content;
}

document.getElementById('close-details').addEventListener('click', function () {
    detailRequest++;
    details.hidden = true;
});

async function addToCart(id) {
    hideBanner();

    const response = await apiFetch('/api/cart', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            product_id: id,
            qty: 1
        })
    });

    if (!response) return;

    if (response.status === 201) {
        statusText.textContent = 'Product added to cart.';
    } else if (response.status === 401) {
        showBanner('Please log in first.');
    } else {
        showBanner('Unable to add product to cart.');
    }
}

async function startCatalog() {
    await loadCategories();
    await loadCatalog();
}

startCatalog();
