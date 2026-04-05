const tg = window.Telegram?.WebApp;
if (tg) {
  tg.ready();
  tg.expand();
}

const app = document.getElementById('app');
const state = {
  stores: [],
  store: null,
  categories: [],
  products: [],
  product: null,
  sellerDashboard: null,
  selectedCategory: 'all',
  search: '',
  galleryIndex: 0,
  user: tg?.initDataUnsafe?.user || null,
  role: { isAdmin: false, isSeller: false },
  editingProduct: null,
};

const badgeOptions = ['Хит', 'Хит продаж', 'Новый', 'Эксклюзив', 'Премиум', 'Скидка', 'Лимитировано', 'Топ', 'Рекомендуем'];
const themeClasses = { fashion: 'theme-fashion', minecraft: 'theme-minecraft', toys: 'theme-toys', china: 'theme-china' };

function setTheme(theme) {
  document.body.className = themeClasses[theme] || '';
}

async function api(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Ошибка запроса');
  return data;
}

function username() {
  return state.user?.username || '';
}

function qs(next) {
  const sp = new URLSearchParams(next);
  return `/?${sp.toString()}`;
}

function getParams() {
  return new URLSearchParams(location.search);
}

function navigate(next) {
  history.pushState({}, '', qs(next));
  bootstrap().catch(showError);
}

window.addEventListener('popstate', () => bootstrap().catch(showError));

function showError(err) {
  app.innerHTML = `<div class="container"><div class="panel empty">Ошибка: ${err.message}</div></div>`;
}

function formatPrice(value) {
  return `${new Intl.NumberFormat('ru-RU').format(Number(value || 0))} ₽`;
}

function sellerHref(product) {
  const value = String(product.sellerContact || '').trim();
  if (!value) return '#';
  if (/^https?:\/\//i.test(value)) return value;
  if (/^t\.me\//i.test(value)) return 'https://' + value;
  if (/^@/.test(value)) return `https://t.me/${value.slice(1)}`;
  return value;
}

function sellerLabel(product) {
  return String(product.sellerLabel || product.sellerContact || `@${product.sellerUsername || 'seller'}`).trim();
}

function renderTopbar() {
  return `
    <div class="topbar">
      <div class="container topbar-inner">
        <div class="brand" onclick="goHome()" style="cursor:pointer;">
          <div class="brand-mark">SN</div>
          <div>SN Shop<small>Telegram mini marketplace</small></div>
        </div>
        <div class="top-actions">
          ${state.store ? `<button class="btn compact" onclick="goHome()">Все магазины</button>` : ''}
          ${state.store ? `<button class="btn compact hide-mobile" onclick="refreshCurrent()">Обновить</button>` : ''}
          ${(state.role.isSeller && username()) ? `<button class="btn compact" onclick="openSellerDashboard()">Мой кабинет</button>` : ''}
        </div>
      </div>
    </div>
  `;
}

function renderHome() {
  setTheme('');
  app.innerHTML = `
    ${renderTopbar()}
    <div class="container">
      <section class="hero">
        <div class="hero-card">
          <h1>SN Shop</h1>
          <p>Один бот — четыре разных магазина: одежда, плагины Minecraft, игрушки и заказы с Китая. Покупка без оплаты внутри сайта: клиент связывается с продавцом напрямую в Telegram.</p>
        </div>
      </section>
      <section class="store-grid">
        ${state.stores.map((store) => `
          <article class="store-card">
            <div>
              <div class="pill">${store.icon} ${store.subtitle}</div>
              <h2>${store.title}</h2>
              <div class="meta">
                <span>${store.productsCount} товаров</span>
                <span>${store.categories.length} категорий</span>
              </div>
            </div>
            <button class="btn primary" onclick="openStore('${store.key}')">Открыть магазин</button>
          </article>
        `).join('')}
      </section>
    </div>
  `;
}

function filteredProducts() {
  return state.products.filter((product) => {
    const byCategory = state.selectedCategory === 'all' || product.categorySlug === state.selectedCategory;
    const q = state.search.trim().toLowerCase();
    const bySearch = !q || product.title.toLowerCase().includes(q) || (product.shortDescription || '').toLowerCase().includes(q);
    return byCategory && bySearch;
  });
}

function renderStore() {
  setTheme(state.store.theme);
  const products = filteredProducts();
  const categoriesChips = [
    { slug: 'all', name: 'Все' },
    ...state.categories.map((category) => ({ slug: category.slug, name: category.name }))
  ];

  app.innerHTML = `
    ${renderTopbar()}
    <div class="container">
      <section class="hero">
        <div class="hero-card">
          <div class="pill">${state.store.icon} ${state.store.subtitle}</div>
          <h1>${state.store.title}</h1>
          <p>Выбирай категорию, открывай карточку товара и пиши продавцу в личные сообщения. Никаких оплат и гарантов внутри — всё через Telegram.</p>
        </div>
      </section>

      <div class="layout">
        <aside class="sidebar hide-mobile">
          <div class="panel" style="padding:0;border:0;background:none;box-shadow:none;">
            <div class="search-wrap">
              <input class="input" placeholder="Поиск по названию..." value="${escapeHtml(state.search)}" oninput="setSearch(this.value)" />
            </div>
          </div>
          <div class="panel">
            <strong>Категории</strong>
            <div style="display:grid;gap:10px;margin-top:12px;">
              ${categoriesChips.map((category) => `
                <button class="chip ${state.selectedCategory === category.slug ? 'active' : ''}" onclick="selectCategory('${category.slug}')">${category.name}</button>
              `).join('')}
            </div>
          </div>
          ${state.role.isSeller ? `
          <div class="panel">
            <strong>Продавец</strong>
            <p class="muted">Твой кабинет отдельный. Там только твои товары, без бустов и статусов.</p>
            <button class="btn primary full" onclick="openSellerDashboard()">Открыть кабинет продавца</button>
          </div>
          ` : ''}
        </aside>

        <section>
          <div class="panel show-mobile" style="margin-bottom:14px;">
            <div class="search-wrap">
              <input class="input" placeholder="Поиск по названию..." value="${escapeHtml(state.search)}" oninput="setSearch(this.value)" />
            </div>
          </div>
          <div class="chips-scroll" style="margin-bottom:14px;">
            ${categoriesChips.map((category) => `
              <button class="chip ${state.selectedCategory === category.slug ? 'active' : ''}" onclick="selectCategory('${category.slug}')">${category.name}</button>
            `).join('')}
          </div>
          <div class="products-grid">
            ${products.length ? products.map(renderProductCard).join('') : `<div class="panel empty">Пока нет товаров в этой категории.</div>`}
          </div>
        </section>
      </div>
      ${state.role.isSeller ? `<button class="fab" title="Управление" onclick="toggleSellerMenu()">+</button>` : ''}
    </div>
    ${renderSellerManageModal()}
    ${renderProductFormModal()}
    ${renderCategoryModal()}
  `;
}

function renderProductCard(product) {
  const image = product.mainImage || product.gallery?.[0] || '/assets/limbbuyer-demo.png';
  return `
    <article class="product-card" onclick="openProduct('${product.slug}')">
      <div class="thumb-wrap"><img src="${image}" alt="${escapeHtml(product.title)}"></div>
      <div class="body">
        <div class="badges">${(product.badges || []).slice(0, 3).map((badge) => `<span class="badge">${escapeHtml(badge)}</span>`).join('')}</div>
        <div class="product-title">${escapeHtml(product.title)}</div>
        <div class="muted">${escapeHtml(product.shortDescription || '')}</div>
        <div class="card-price">${formatPrice(product.price)}</div>
      </div>
    </article>
  `;
}

function renderProductPage() {
  setTheme(state.store.theme);
  const product = state.product;
  const gallery = (product.gallery?.length ? product.gallery : [product.mainImage]).filter(Boolean);
  const image = gallery[state.galleryIndex] || gallery[0] || '/assets/limbbuyer-demo.png';
  app.innerHTML = `
    ${renderTopbar()}
    <div class="container">
      <div class="muted" style="padding:18px 0 10px;">Главная / ${state.store.title} / <strong>${escapeHtml(product.title)}</strong></div>
      <section class="split">
        <div class="gallery">
          <div class="gallery-main"><img src="${image}" alt="${escapeHtml(product.title)}"></div>
          <div class="thumbs">
            ${gallery.map((item, index) => `<div class="thumb" onclick="setGalleryIndex(${index})"><img src="${item}" alt=""></div>`).join('')}
          </div>
        </div>
        <div class="panel">
          <h1 style="margin:0 0 12px;font-size:clamp(2rem,5vw,3rem)">${escapeHtml(product.title)}</h1>
          <p class="muted" style="margin:0 0 14px;">${escapeHtml(product.shortDescription || '')}</p>
          <div class="badges" style="margin-bottom:16px;">${(product.badges || []).map((badge) => `<span class="badge">${escapeHtml(badge)}</span>`).join('')}</div>
          <div class="price">${formatPrice(product.price)}</div>
          <div class="info-list" style="margin-top:18px;">
            <div class="info-item"><strong>Продавец</strong><br><button class="btn compact" style="margin-top:10px;" onclick="openSellerPage('${product.sellerUsername}', '${product.store}')">${escapeHtml(sellerLabel(product))}</button></div>
            <div class="info-item"><strong>Тип товара</strong><br><span class="muted">${escapeHtml(product.type || 'physical')}</span></div>
          </div>
          <details class="acc" open style="margin-top:18px;">
            <summary>Описание</summary>
            <div class="acc-content">${escapeHtml(product.fullDescription || 'Описание пока не заполнено.')}</div>
          </details>
          <details class="acc" style="margin-top:12px;">
            <summary>О продавце</summary>
            <div class="acc-content">Напиши продавцу напрямую в Telegram. Оплата и детали обсуждаются уже в личных сообщениях.</div>
          </details>
          <div class="sticky-actions">
            <div class="actions-bar">
              <a class="btn primary full" href="${sellerHref(product)}" target="_blank" rel="noopener">Написать продавцу</a>
              <button class="btn" onclick="backToStore()">Назад</button>
            </div>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderSellerDashboard() {
  const seller = state.sellerDashboard;
  const products = seller.products || [];
  setTheme(state.store?.theme || 'fashion');
  app.innerHTML = `
    ${renderTopbar()}
    <div class="container">
      <section class="hero">
        <div class="hero-card dashboard-head">
          <div>
            <div class="pill">🧑‍💼 Кабинет продавца</div>
            <h1>@${escapeHtml(seller.seller)}</h1>
            <p>Только твои товары. Без бустов, без статусов, без остатков — только то, что реально нужно продавцу.</p>
          </div>
          <div class="top-actions">
            ${state.store ? `<button class="btn" onclick="openCategoryModal()">Новая категория</button>` : ''}
            ${state.store ? `<button class="btn primary" onclick="openProductForm()">Новый товар</button>` : ''}
          </div>
        </div>
      </section>
      ${state.store ? `<div class="chips-scroll" style="margin-bottom:16px;">${state.sellerDashboard.stores.map((item) => `<button class="chip ${item.key === state.store.key ? 'active' : ''}" onclick="openStore('${item.key}', true)">${item.title}</button>`).join('')}</div>` : ''}
      <section class="dashboard">
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Товар</th>
                <th>Категория</th>
                <th>Тип</th>
                <th>Цена</th>
                <th>Действия</th>
              </tr>
            </thead>
            <tbody>
              ${products.map((product) => `
                <tr>
                  <td>${product.id}</td>
                  <td><strong>${escapeHtml(product.title)}</strong><br><span class="muted">/${escapeHtml(product.slug)}</span></td>
                  <td>${escapeHtml(categoryName(product.categorySlug))}</td>
                  <td>${escapeHtml(product.type || 'physical')}</td>
                  <td>${formatPrice(product.price)}</td>
                  <td>
                    <div class="actions-col">
                      <button class="btn compact" onclick="openProduct('${product.slug}')">Открыть</button>
                      <button class="btn compact" onclick="editProduct(${product.id})">Изменить</button>
                      <button class="btn compact danger" onclick="removeProduct(${product.id})">Удалить</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${products.length ? '' : `<div class="empty">У тебя пока нет товаров в этом магазине.</div>`}
        </div>
        <div class="dashboard-cards show-mobile">
          ${products.map((product) => `
            <div class="panel">
              <strong>${escapeHtml(product.title)}</strong>
              <div class="muted" style="margin-top:6px;">/${escapeHtml(product.slug)}</div>
              <div class="meta-row" style="margin-top:12px;">
                <span class="badge">${escapeHtml(categoryName(product.categorySlug))}</span>
                <span class="badge">${escapeHtml(product.type || 'physical')}</span>
              </div>
              <div class="card-price" style="margin-top:14px;">${formatPrice(product.price)}</div>
              <div class="actions-col" style="margin-top:14px;">
                <button class="btn compact" onclick="openProduct('${product.slug}')">Открыть</button>
                <button class="btn compact" onclick="editProduct(${product.id})">Изменить</button>
                <button class="btn compact danger" onclick="removeProduct(${product.id})">Удалить</button>
              </div>
            </div>
          `).join('')}
        </div>
      </section>
    </div>
    ${renderProductFormModal()}
    ${renderCategoryModal()}
  `;
}

function renderSellerManageModal() {
  if (!state.role.isSeller) return '';
  return `
    <div class="modal" id="sellerManageModal">
      <div class="sheet" style="max-width:440px;">
        <div class="sheet-head">
          <div>
            <h2 style="margin:0;">Управление</h2>
            <div class="notice">Быстрые действия продавца</div>
          </div>
          <button class="btn compact" onclick="closeModal('sellerManageModal')">Закрыть</button>
        </div>
        <div style="display:grid;gap:12px;">
          <button class="btn primary full" onclick="closeModal('sellerManageModal'); openProductForm();">Добавить товар</button>
          <button class="btn full" onclick="closeModal('sellerManageModal'); openCategoryModal();">Новая категория</button>
          <button class="btn full" onclick="closeModal('sellerManageModal'); openSellerDashboard();">Мой кабинет</button>
        </div>
      </div>
    </div>
  `;
}

function renderCategoryModal() {
  if (!state.role.isSeller) return '';
  return `
    <div class="modal" id="categoryModal">
      <div class="sheet" style="max-width:560px;">
        <div class="sheet-head">
          <div><h2 style="margin:0;">Новая категория</h2><div class="notice">Категория добавится только в текущий магазин.</div></div>
          <button class="btn compact" onclick="closeModal('categoryModal')">Закрыть</button>
        </div>
        <form onsubmit="submitCategory(event)">
          <label class="label">Название</label>
          <input class="input" name="name" required>
          <label class="label" style="margin-top:14px;">Slug (необязательно)</label>
          <input class="input" name="slug" placeholder="Можно оставить пустым">
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
            <button type="button" class="btn" onclick="closeModal('categoryModal')">Отмена</button>
            <button type="submit" class="btn primary">Создать</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderProductFormModal() {
  if (!state.role.isSeller) return '';
  const product = state.editingProduct;
  const gallery = product?.gallery || [];
  return `
    <div class="modal" id="productModal">
      <div class="sheet">
        <div class="sheet-head">
          <div>
            <h2 style="margin:0;">${product ? 'Изменить товар' : 'Новый товар'}</h2>
            <div class="notice">Фото загружаются прямо из галереи телефона или компьютера, без ссылок.</div>
          </div>
          <button class="btn compact" onclick="closeProductForm()">Закрыть</button>
        </div>
        <form onsubmit="submitProduct(event)">
          <div class="form-grid">
            <div class="full">
              <label class="label">Изображения товара</label>
              <div class="upload-box">
                <input class="input" type="file" name="images" accept="image/*" multiple>
                <div class="notice" style="margin-top:10px;">Можно выбрать сразу несколько фотографий. Первая станет главной.</div>
                <div class="gallery-preview">${gallery.map((img) => `<img class="preview-img" src="${img}" alt="">`).join('')}</div>
              </div>
            </div>
            <div class="full">
              <label class="label">Название</label>
              <input class="input" name="title" value="${escapeAttr(product?.title || '')}" required>
            </div>
            <div>
              <label class="label">Slug</label>
              <input class="input" name="slug" value="${escapeAttr(product?.slug || '')}" placeholder="Можно оставить пустым">
            </div>
            <div>
              <label class="label">Категория</label>
              <select class="select" name="category_slug" required>
                <option value="">Выбери категорию</option>
                ${state.categories.map((category) => `<option value="${category.slug}" ${product?.categorySlug === category.slug ? 'selected' : ''}>${category.name}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="label">Тип товара</label>
              <select class="select" name="type">
                ${['physical', 'file', 'service'].map((type) => `<option value="${type}" ${product?.type === type ? 'selected' : ''}>${type}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="label">Цена</label>
              <input class="input" name="price" type="number" min="0" value="${product?.price || 0}" required>
            </div>
            <div class="full">
              <label class="label">Короткое описание</label>
              <textarea class="textarea" name="short_description">${escapeHtml(product?.shortDescription || '')}</textarea>
            </div>
            <div class="full">
              <label class="label">Полное описание</label>
              <textarea class="textarea" name="full_description">${escapeHtml(product?.fullDescription || '')}</textarea>
            </div>
            <div>
              <label class="label">Контакт продавца</label>
              <input class="input" name="seller_contact" value="${escapeAttr(product?.sellerContact || `@${username()}`)}" required placeholder="@username или t.me/username">
            </div>
            <div>
              <label class="label">Подпись продавца</label>
              <input class="input" name="seller_label" value="${escapeAttr(product?.sellerLabel || `@${username()}`)}" placeholder="Например @магазин">
            </div>
            <div class="full">
              <label class="label">Плашки</label>
              <div class="chips-scroll">${badgeOptions.map((badge) => `
                <label class="chip"><input type="checkbox" name="badge" value="${badge}" ${(product?.badges || []).includes(badge) ? 'checked' : ''}> ${badge}</label>
              `).join('')}</div>
            </div>
          </div>
          <input type="hidden" name="existingGallery" value='${escapeAttr(JSON.stringify(gallery))}'>
          <input type="hidden" name="product_id" value="${product?.id || ''}">
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:18px;">
            <button type="button" class="btn" onclick="closeProductForm()">Отмена</button>
            <button type="submit" class="btn primary">${product ? 'Сохранить' : 'Создать'}</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function escapeAttr(value) {
  return escapeHtml(value).replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}

function categoryName(slug) {
  return state.categories.find((item) => item.slug === slug)?.name || slug;
}

function goHome() {
  navigate({});
}

async function bootstrap() {
  const storesData = await api('/api/stores');
  state.stores = storesData.stores;
  if (username()) {
    state.role = await api(`/api/roles/${username()}`);
  } else {
    state.role = { isAdmin: false, isSeller: false };
  }

  const params = getParams();
  const seller = params.get('seller');
  const storeKey = params.get('store');
  const productSlug = params.get('product');
  const dashboard = params.get('dashboard');

  if (!storeKey && !seller) {
    renderHome();
    return;
  }

  if (storeKey) {
    const storeData = await api(`/api/store/${storeKey}`);
    state.store = storeData.store;
    state.categories = storeData.categories;
    state.products = storeData.products;
    state.selectedCategory = params.get('category') || 'all';
    state.search = params.get('search') || '';
  }

  if (seller && dashboard) {
    state.sellerDashboard = await api(`/api/seller/${seller}${storeKey ? `?store=${storeKey}` : ''}`);
    renderSellerDashboard();
    return;
  }

  if (productSlug && storeKey) {
    state.product = await api(`/api/store/${storeKey}/product/${productSlug}`);
    state.galleryIndex = 0;
    renderProductPage();
    return;
  }

  renderStore();
}

function refreshCurrent() {
  bootstrap().catch(showError);
}

function openStore(storeKey, keepDashboard = false) {
  const next = { store: storeKey };
  if (keepDashboard && username()) {
    next.seller = username();
    next.dashboard = '1';
  }
  navigate(next);
}

function selectCategory(slug) {
  const next = { store: state.store.key, category: slug, search: state.search || '' };
  navigate(next);
}

function setSearch(value) {
  const next = { store: state.store.key, category: state.selectedCategory, search: value || '' };
  navigate(next);
}

function openProduct(slug) {
  navigate({ store: state.store.key, product: slug });
}

function setGalleryIndex(index) {
  state.galleryIndex = index;
  renderProductPage();
}

function backToStore() {
  navigate({ store: state.store.key });
}

function rerenderCurrentView() {
  const params = getParams();
  if (params.get('dashboard') && state.sellerDashboard) {
    renderSellerDashboard();
    return;
  }
  if (params.get('product') && state.product) {
    renderProductPage();
    return;
  }
  if (state.store) {
    renderStore();
    return;
  }
  renderHome();
}

function openSellerPage(usernameValue, storeKey) {
  navigate({ seller: usernameValue, store: storeKey, dashboard: '1' });
}

function openSellerDashboard() {
  if (!username()) return alert('У Telegram-аккаунта нет username. Без него кабинет продавца не откроется.');
  navigate({ seller: username(), store: state.store?.key || 'tripshop', dashboard: '1' });
}

function toggleSellerMenu() {
  document.getElementById('sellerManageModal')?.classList.add('open');
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove('open');
}

function openCategoryModal() {
  document.getElementById('categoryModal')?.classList.add('open');
}

function openProductForm() {
  state.editingProduct = null;
  rerenderCurrentView();
  document.getElementById('productModal')?.classList.add('open');
}

function closeProductForm() {
  document.getElementById('productModal')?.classList.remove('open');
  state.editingProduct = null;
}

function editProduct(id) {
  const product = state.sellerDashboard?.products.find((item) => item.id === id);
  if (!product) return;
  state.editingProduct = product;
  rerenderCurrentView();
  document.getElementById('productModal')?.classList.add('open');
}

async function removeProduct(id) {
  if (!confirm('Удалить товар?')) return;
  await api(`/api/products/${id}?by=${encodeURIComponent(username())}`, { method: 'DELETE' });
  await bootstrap();
}

async function submitCategory(event) {
  event.preventDefault();
  const form = new FormData(event.target);
  await api('/api/categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      store: state.store.key,
      name: form.get('name'),
      slug: form.get('slug'),
      by: username(),
    })
  });
  closeModal('categoryModal');
  await bootstrap();
}

async function submitProduct(event) {
  event.preventDefault();
  const form = new FormData(event.target);
  const payload = new FormData();
  payload.set('store', state.store.key);
  payload.set('by', username());
  payload.set('title', form.get('title'));
  payload.set('slug', form.get('slug'));
  payload.set('category_slug', form.get('category_slug'));
  payload.set('type', form.get('type'));
  payload.set('price', form.get('price'));
  payload.set('short_description', form.get('short_description'));
  payload.set('full_description', form.get('full_description'));
  payload.set('seller_contact', form.get('seller_contact'));
  payload.set('seller_label', form.get('seller_label'));
  payload.set('existingGallery', form.get('existingGallery'));
  payload.set('badges', JSON.stringify(form.getAll('badge').slice(0, 3)));
  const files = form.getAll('images');
  files.forEach((file) => {
    if (file && file.size) payload.append('images', file);
  });

  const productId = form.get('product_id');
  const url = productId ? `/api/products/${productId}` : '/api/products';
  const method = productId ? 'PUT' : 'POST';
  await api(url, { method, body: payload });
  closeProductForm();
  if (getParams().get('dashboard')) {
    await bootstrap();
  } else {
    openSellerDashboard();
  }
}

window.goHome = goHome;
window.refreshCurrent = refreshCurrent;
window.openStore = openStore;
window.selectCategory = selectCategory;
window.setSearch = setSearch;
window.openProduct = openProduct;
window.setGalleryIndex = setGalleryIndex;
window.backToStore = backToStore;
window.openSellerPage = openSellerPage;
window.openSellerDashboard = openSellerDashboard;
window.toggleSellerMenu = toggleSellerMenu;
window.closeModal = closeModal;
window.openCategoryModal = openCategoryModal;
window.openProductForm = openProductForm;
window.closeProductForm = closeProductForm;
window.editProduct = editProduct;
window.removeProduct = removeProduct;
window.submitCategory = submitCategory;
window.submitProduct = submitProduct;

bootstrap().catch(showError);
