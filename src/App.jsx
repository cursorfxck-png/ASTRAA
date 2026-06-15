import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useCart } from './context/CartContext.jsx';
import { useData } from './context/DataContext.jsx';
import { useToast } from './context/ToastContext.jsx';
import { configureSupabase, dbDelete, dbUpsert, getSupabaseConfig, saveSettings, testSupabaseConnection, uploadMedia } from './lib/supabase.js';
import { formatPriceMRP, isVideoUrl, slugify } from './lib/utils.js';

const LOGO_URL = 'https://framerusercontent.com/images/GcFu6wYPhW1waroIjPNGnmOlYk.png?width=500&height=500';

function useQuery() {
  const { search } = useLocation();
  return useMemo(() => new URLSearchParams(search), [search]);
}

function AnnouncementBar() {
  const { settings } = useData();
  return (
    <div id="announce-bar">
      <span id="announce-text">{settings?.announce || '🚚 Price includes shipping — Worldwide Delivery Available!'}</span>
    </div>
  );
}

function Header({ onOpenSearch, onOpenCart }) {
  const { count } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = () => setMobileOpen(false);

  return (
    <>
      <header id="site-header">
        <div className="header-inner">
          <nav className="nav-links" id="desktop-nav">
            <Link to="/">Home</Link>
            <Link to="/catalog">Catalog</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/stories">About Us</Link>
          </nav>
          <Link className="site-logo" to="/">
            <img src={LOGO_URL} alt="Astra Logo" />
            <div className="logo-text">Astra<span className="sub">Custom Sneakers</span></div>
          </Link>
          <div className="header-icons">
            <button onClick={onOpenSearch} aria-label="Search">
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" /></svg>
            </button>
            <button onClick={onOpenCart} aria-label="Cart" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z" /><line x1="3" y1="6" x2="21" y2="6" /><path d="M16 10a4 4 0 01-8 0" /></svg>
              <span className="cart-count" id="cart-count">{count}</span>
            </button>
            <button className={mobileOpen ? 'hamburger open' : 'hamburger'} id="hamburgerBtn" onClick={() => setMobileOpen((v) => !v)} aria-label="Menu">
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      <div id="mobile-nav" className={mobileOpen ? 'open' : ''}>
        <div className="nav-logo">
          <img src={LOGO_URL} alt="Astra" />
          Astra
        </div>
        <Link to="/" onClick={closeMobile}>Home</Link>
        <Link to="/catalog" onClick={closeMobile}>Catalog</Link>
        <Link to="/contact" onClick={closeMobile}>Contact</Link>
        <Link to="/stories" onClick={closeMobile}>About Us</Link>
        <button
          style={{ width: '100%', textAlign: 'left' }}
          onClick={() => {
            closeMobile();
            onOpenCart();
          }}
        >
          Cart (<span id="m-cart-count">{count}</span>)
        </button>
      </div>
    </>
  );
}

function SearchOverlay({ open, onClose }) {
  const { products } = useData();
  const navigate = useNavigate();
  const [q, setQ] = useState('');

  useEffect(() => {
    if (!open) setQ('');
  }, [open]);

  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return (products || [])
      .filter((p) => (p.status || 'active') === 'active')
      .filter((p) => (p.title || '').toLowerCase().includes(s) || (p.desc || '').toLowerCase().includes(s))
      .slice(0, 12);
  }, [products, q]);

  return (
    <div id="search-overlay" className={open ? 'open' : ''}>
      <div className="search-inner">
        <div className="search-input-row">
          <input
            type="text"
            id="searchInput"
            placeholder="Search products..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus={open}
          />
          <button className="search-close-btn" onClick={onClose} aria-label="Close search">
            <svg width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="search-results" id="searchResults">
          {results.map((p) => (
            <div
              key={p.id}
              className="search-result-item"
              onClick={() => {
                const collection = p.collection || 'products';
                navigate(`/${collection}/${p.slug || p.id}`);
                onClose();
              }}
            >
              <img className="search-result-img" src={p.image} alt="" />
              <div className="search-result-info">
                <h4>{p.title}</h4>
                <p>{formatPriceMRP(p.price)}</p>
              </div>
            </div>
          ))}
          {!results.length && q.trim() ? <div style={{ color: '#888', padding: '18px 0' }}>No results.</div> : null}
        </div>
      </div>
    </div>
  );
}

function CartSidebar() {
  const { cart, open, setOpen, subtotal, updateQty, removeFromCart } = useCart();
  const { showToast } = useToast();

  return (
    <>
      <div id="cart-overlay" className={open ? 'open' : ''} onClick={() => setOpen(false)} />
      <div id="cart-panel" className={open ? 'open' : ''}>
        <div className="cart-header">
          <h3>Your Cart</h3>
          <button className="cart-close" onClick={() => setOpen(false)} aria-label="Close cart">
            <svg width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="cart-items" id="cartItems">
          {!cart.length ? (
            <div className="cart-empty">
              <p>Your cart is empty.</p>
              <button className="btn-dark" onClick={() => setOpen(false)} style={{ padding: '12px 30px' }}>Continue shopping</button>
            </div>
          ) : null}
          {cart.map((i) => (
            <div key={i.key} className="cart-item">
              <img src={i.image} alt="" />
              <div className="cart-item-info">
                <div className="cart-item-title">{i.title}</div>
                <div className="cart-item-variant">Size {i.size}</div>
                <div className="cart-item-price">{formatPriceMRP(i.price)}</div>
                <div className="cart-item-qty">
                  <button onClick={() => updateQty(i.key, -1)}>−</button>
                  <span>{i.qty}</span>
                  <button onClick={() => updateQty(i.key, 1)}>+</button>
                </div>
                <button className="cart-item-remove" onClick={() => removeFromCart(i.key)}>Remove</button>
              </div>
            </div>
          ))}
        </div>
        {cart.length ? (
          <div className="cart-footer" id="cartFooter">
            <div className="cart-subtotal">
              <span>Subtotal</span>
              <span id="cartSubtotal">{formatPriceMRP(subtotal)}</span>
            </div>
            <p style={{ fontSize: 11, color: '#888', marginBottom: 12, lineHeight: 1.5 }}>MRP inclusive of all taxes. Shipping included.</p>
            <button className="cart-checkout-btn" onClick={() => showToast('Checkout coming soon!')}>Proceed to Checkout</button>
            <p className="cart-continue" onClick={() => setOpen(false)}>Continue shopping</p>
          </div>
        ) : null}
      </div>
    </>
  );
}

function Hero() {
  const { hero } = useData();
  const navigate = useNavigate();
  const slides = useMemo(() => (hero || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [hero]);
  const [index, setIndex] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!slides.length) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => setIndex((i) => (i + 1) % slides.length), 6000);
    return () => clearInterval(timerRef.current);
  }, [slides.length]);

  useEffect(() => {
    if (!slides.length) return;
    setIndex((i) => Math.min(i, slides.length - 1));
  }, [slides.length]);

  if (!slides.length) return null;

  const current = slides[index] || slides[0];

  return (
    <section id="hero">
      <div className="hero-slides" style={{ transform: `translateX(-${index * 100}%)` }}>
        {slides.map((s) => (
          <div key={s.id} className="hero-slide">
            {isVideoUrl(s.image) || s.type === 'video' ? (
              <video src={s.image} autoPlay muted loop playsInline />
            ) : (
              <img src={s.image} alt="" />
            )}
            <div className="hero-overlay">
              <h2>{s.title || ''}</h2>
              <p>{s.desc || ''}</p>
              <button className="btn-primary" onClick={() => navigate('/catalog')}>{s.btn || 'Shop Now!'}</button>
            </div>
          </div>
        ))}
      </div>
      <button className="hero-arrow hero-prev" onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)} aria-label="Previous">
        <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><polyline points="15,18 9,12 15,6" /></svg>
      </button>
      <button className="hero-arrow hero-next" onClick={() => setIndex((i) => (i + 1) % slides.length)} aria-label="Next">
        <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><polyline points="9,6 15,12 9,18" /></svg>
      </button>
      <div className="hero-controls">
        <div className="hero-dots">
          {slides.map((s, i) => (
            <button key={s.id} className={i === index ? 'hero-dot active' : 'hero-dot'} onClick={() => setIndex(i)} aria-label={`Slide ${i + 1}`} />
          ))}
        </div>
      </div>
      <div className="hero-video-controls" style={{ display: (isVideoUrl(current?.image) || current?.type === 'video') ? 'flex' : 'none' }} />
    </section>
  );
}

function ProductCard({ p }) {
  const navigate = useNavigate();

  return (
    <div className="product-card" onClick={() => navigate(`/${p.collection || 'products'}/${p.slug || p.id}`)}>
      <div className="product-card-img">
        {p.compare ? <span className="product-card-badge">SALE</span> : null}
        <img src={p.image} alt={p.title} loading="lazy" />
      </div>
      <div className="product-card-info">
        <h3>{p.title}</h3>
        <div className="product-card-price">
          {p.compare ? <del>{formatPriceMRP(p.compare)}</del> : null}
          {formatPriceMRP(p.price)}
          <span className="mrp-label">MRP incl. of all taxes</span>
        </div>
      </div>
    </div>
  );
}

function HomePage() {
  const { collections, products, stories, settings, loading } = useData();
  const navigate = useNavigate();

  const featured = useMemo(() => {
    const got = (products || []).filter((p) => p.collection === 'game-of-thrones' && (p.status || 'active') === 'active').slice(0, 4);
    return got.length ? got : (products || []).filter((p) => (p.status || 'active') === 'active').slice(0, 4);
  }, [products]);

  const storyCards = useMemo(() => (stories || []).slice(0, 3), [stories]);

  const openCatalogWithCollection = (slug) => navigate(`/catalog?collection=${encodeURIComponent(slug)}`);

  return (
    <div id="page-home" className="page active">
      <Hero />

      <div className="section">
        <div className="section-header">
          <div>
            <h2 className="section-title" id="collections-section-title">Shop by Collections</h2>
            <p className="section-sub">Explore our hand-painted universes</p>
          </div>
          <Link to="/catalog" className="view-all">View all</Link>
        </div>
        <div className="collections-grid" id="collectionsGrid">
          {(collections || []).map((c) => (
            <div key={c.id} className="collection-card" onClick={() => openCatalogWithCollection(c.slug)}>
              <img src={c.image} alt={c.name} loading="lazy" />
              <div className="collection-card-label"><h3>{c.name}</h3></div>
            </div>
          ))}
        </div>
      </div>

      <div className="promo-split" style={{ maxWidth: 1400, margin: '0 auto 64px' }}>
        <div className="promo-left">
          <img src="https://sneakcares.site/cdn/shop/files/Lu_ada_fotografer_yang_sudah_202605071840.jpg?v=1778154183&width=700" alt="Snoopy Space" loading="lazy" />
        </div>
        <div className="promo-right">
          <div className="eyebrow">New Collection</div>
          <h2>Time to space<br />with Snoopy!</h2>
          <p>Custom hand-painted sneakers featuring everyone's beloved beagle adventuring through the cosmos. Each pair is a unique wearable piece of art.</p>
          <button className="btn-dark" onClick={() => navigate('/new-drop/snoopy-air-force')}>Shop Now</button>
        </div>
      </div>

      <div className="section" style={{ paddingTop: 0 }}>
        <div className="section-header">
          <h2 className="section-title">New Drop from Westeros!</h2>
          <Link to="/catalog" className="view-all">View all</Link>
        </div>
        {loading ? <div className="loading-spinner" style={{ gridColumn: '1/-1' }} /> : null}
        <div className="products-grid" id="featuredProducts">
          {featured.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      </div>

      <section id="adventure-section">
        <div className="adv-bg" />
        <div className="adv-content">
          <div className="adv-text">
            <span className="adv-eyebrow">Adventure Time Collection</span>
            <h2>Step into your <em>Adventure!</em></h2>
            <p>Mathematical! Custom hand-painted sneakers for true adventure fans. Each pair captures the wild, colorful spirit of the Land of Ooo — directly on your feet.</p>
            <Link to="/catalog" className="btn-primary" style={{ alignSelf: 'flex-start' }}>Shop Adventure Time</Link>
          </div>
          <div className="adv-image-wrap">
            <img src="https://sneakcares.site/cdn/shop/files/WEB_ADV.jpg?v=1777450670&width=700" alt="Adventure Time Sneakers" loading="lazy" />
            <div className="adv-badge">
              <span>Hand</span>
              <span>Painted</span>
              <span>✦</span>
              <span>Art</span>
            </div>
          </div>
        </div>
      </section>

      <div className="banner-full">
        <img src="https://sneakcares.site/cdn/shop/files/Moana_Shoot.jpg?v=1777986278&width=1400" alt="Moana Custom Sneakers" loading="lazy" />
        <div className="banner-full-overlay">
          <div className="eyebrow">New Arrival</div>
          <h2>Step into your<br />Adventure!</h2>
          <button className="btn-primary" onClick={() => navigate('/disney/moana-air-force')}>Shop Now!</button>
        </div>
      </div>

      <section id="mordor-section">
        <div className="promo-split" style={{ maxWidth: 1400, margin: '0 auto' }}>
          <div className="promo-right" style={{ background: '#080808', color: '#fff', order: 1 }}>
            <div className="eyebrow" style={{ color: '#555' }}>New Collection</div>
            <h2 style={{ color: '#fff', fontSize: 'clamp(24px,3.5vw,44px)' }}>Coming from<br />Mordor!</h2>
            <p style={{ color: '#777' }}>One Shoe to rule them all. Custom painted sneakers inspired by the legendary world of Tolkien. Forged in the fires of pure artistry.</p>
            <button className="btn-primary" onClick={() => navigate('/lotr/lotr')}>Shop Now</button>
          </div>
          <div className="promo-left" style={{ order: 2 }}>
            <img src="https://sneakcares.site/cdn/shop/files/Lord_Of_TheRings.jpg?v=1776618732&width=700" alt="Lord of the Rings Custom Sneakers" loading="lazy" />
          </div>
        </div>
      </section>

      <div className="section">
        <div className="section-header">
          <h2 className="section-title">Their Stories!</h2>
        </div>
        <div className="stories-grid" id="storiesGrid">
          {storyCards.map((s) => (
            <div key={s.id} className="story-card" onClick={() => navigate('/stories')}>
              <div className="story-card-img"><img src={s.image} alt={s.title} loading="lazy" /></div>
              <div className="story-card-date">{s.date}</div>
              <h3>{s.title}</h3>
              <p>{s.excerpt}</p>
            </div>
          ))}
        </div>
      </div>

      <section id="newsletter">
        <h2 id="newsletter-title">{settings?.newsletter_title || 'Subscribe to our emails'}</h2>
        <p id="newsletter-desc">{settings?.newsletter_desc || 'Be the first to know about new collections and exclusive offers.'}</p>
        <NewsletterForm />
      </section>

      <footer id="site-footer">
        <div className="footer-grid">
          <div className="footer-col">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
              <img src={LOGO_URL} alt="Astra" style={{ width: 28, height: 28, borderRadius: '50%' }} />
              <h4 style={{ margin: 0 }}>Astra Custom</h4>
            </div>
            <p id="footer-about">{settings?.footer_about || ''}</p>
          </div>
          <div className="footer-col">
            <h4>Quick Links</h4>
            <Link to="/">Home</Link>
            <Link to="/catalog">Catalog</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/stories">About Us</Link>
          </div>
          <div className="footer-col">
            <h4>Customer Service</h4>
            <a href="#">FAQ</a>
            <a href="#">Shipping Policy</a>
            <a href="#">Return Policy</a>
            <a href="#">Privacy Policy</a>
            <a href="#">Terms of Service</a>
          </div>
          <div className="footer-col">
            <h4>Contact</h4>
            <p id="footer-email">Email: {settings?.email || 'hello@astracustom.site'}</p>
            <p id="footer-instagram">Instagram: {settings?.instagram || '@astracustom'}</p>
            <p id="footer-country">India | INR ₹</p>
          </div>
        </div>
        <div className="footer-bottom">
          <span id="footer-copyright">{settings?.copyright || '© 2026, Astra Custom Sneakers'}</span>
          <div className="payment-icons">
            <span className="payment-icon">VISA</span>
            <span className="payment-icon">MC</span>
            <span className="payment-icon">UPI</span>
            <span className="payment-icon">Razorpay</span>
            <span className="payment-icon">PayTM</span>
            <span className="payment-icon">NetBanking</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function NewsletterForm() {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);

  return (
    <form
      className="newsletter-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const val = email.trim();
        if (!val) return;
        setSaving(true);
        try {
          await dbUpsert('subscribers', { id: String(Date.now()), email: val, created_at: new Date().toISOString() });
          setEmail('');
          showToast('Subscribed!');
        } catch (err) {
          showToast('Could not subscribe');
        } finally {
          setSaving(false);
        }
      }}
    >
      <input type="email" placeholder="Your email address" required value={email} onChange={(e) => setEmail(e.target.value)} disabled={saving} />
      <button type="submit" disabled={saving}>Subscribe</button>
    </form>
  );
}

function CatalogPage() {
  const { products, collections, loading } = useData();
  const navigate = useNavigate();
  const query = useQuery();
  const initCollection = query.get('collection') || '';
  const [openGroups, setOpenGroups] = useState({ avail: true, price: true, cat: true });
  const [mobileFilter, setMobileFilter] = useState(false);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');
  const [cats, setCats] = useState(() => (initCollection ? new Set([initCollection]) : new Set()));
  const [sort, setSort] = useState('featured');
  const [page, setPage] = useState(1);
  const perPage = 16;

  useEffect(() => {
    if (!initCollection) return;
    setCats(new Set([initCollection]));
  }, [initCollection]);

  const filtered = useMemo(() => {
    let list = (products || []).filter((p) => (p.status || 'active') === 'active');
    const minN = Number(min) || 0;
    const maxN = (max === '' || max == null) ? Infinity : Number(max) || Infinity;
    list = list.filter((p) => Number(p.price) >= minN && Number(p.price) <= maxN);
    if (cats.size) list = list.filter((p) => cats.has(p.collection));
    switch (sort) {
      case 'az': list = list.slice().sort((a, b) => (a.title || '').localeCompare(b.title || '')); break;
      case 'za': list = list.slice().sort((a, b) => (b.title || '').localeCompare(a.title || '')); break;
      case 'low': list = list.slice().sort((a, b) => Number(a.price) - Number(b.price)); break;
      case 'high': list = list.slice().sort((a, b) => Number(b.price) - Number(a.price)); break;
      default: break;
    }
    return list;
  }, [products, min, max, cats, sort]);

  useEffect(() => setPage(1), [min, max, cats, sort]);

  const totalPages = Math.ceil(filtered.length / perPage);
  const pageItems = useMemo(() => filtered.slice((page - 1) * perPage, (page - 1) * perPage + perPage), [filtered, page]);

  return (
    <div id="page-catalog" className="page active">
      <div className="catalog-banner">
        <img src="https://sneakcares.site/cdn/shop/files/Web_PNG.png?v=1776988033&width=1400" alt="Catalog" loading="lazy" />
        <div className="catalog-banner-text"><h1>All Products</h1></div>
      </div>
      <div className="catalog-layout">
        <aside className={mobileFilter ? 'filter-sidebar mobile-open' : 'filter-sidebar'} id="filterSidebar">
          <h3>Filter</h3>

          <div className="filter-group">
            <div className="filter-group-title" onClick={() => setOpenGroups((g) => ({ ...g, avail: !g.avail }))}>
              Availability <span id="avail-icon">{openGroups.avail ? '−' : '+'}</span>
            </div>
            <div id="filter-avail" style={{ display: openGroups.avail ? '' : 'none' }}>
              <label className="filter-option"><input type="checkbox" checked readOnly /> <span>In stock</span></label>
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-group-title" onClick={() => setOpenGroups((g) => ({ ...g, price: !g.price }))}>
              Price <span id="price-icon">{openGroups.price ? '−' : '+'}</span>
            </div>
            <div id="filter-price" style={{ display: openGroups.price ? '' : 'none' }}>
              <p style={{ fontSize: 12, color: '#888', marginBottom: 10 }}>Price in MRP (₹)</p>
              <div className="price-inputs">
                <span>₹</span>
                <input type="number" placeholder="From" id="priceMin" value={min} onChange={(e) => setMin(e.target.value)} />
                <span>–</span>
                <input type="number" placeholder="To" id="priceMax" value={max} onChange={(e) => setMax(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="filter-group">
            <div className="filter-group-title" onClick={() => setOpenGroups((g) => ({ ...g, cat: !g.cat }))}>
              Collections <span id="cat-icon">{openGroups.cat ? '−' : '+'}</span>
            </div>
            <div id="filter-cat" style={{ display: openGroups.cat ? '' : 'none' }}>
              {(collections || []).map((c) => (
                <label key={c.id} className="filter-option">
                  <input
                    type="checkbox"
                    data-cat={c.slug}
                    checked={cats.has(c.slug)}
                    onChange={(e) => {
                      setCats((prev) => {
                        const next = new Set(prev);
                        if (e.target.checked) next.add(c.slug); else next.delete(c.slug);
                        return next;
                      });
                    }}
                  />
                  <span>{c.name}</span>
                </label>
              ))}
              {cats.size ? (
                <button
                  className="view-all"
                  style={{ marginTop: 10 }}
                  onClick={() => {
                    setCats(new Set());
                    navigate('/catalog');
                  }}
                >
                  Clear collections
                </button>
              ) : null}
            </div>
          </div>
        </aside>

        <div>
          <button className="filter-toggle-btn" onClick={() => setMobileFilter((v) => !v)}>⚙ Filter & Sort</button>
          <div className="catalog-main-header">
            <span className="product-count" id="catalogCount">{loading ? 'Loading products...' : `${filtered.length} products`}</span>
            <select className="sort-select" id="catalogSort" value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="featured">Featured</option>
              <option value="az">Alphabetically, A–Z</option>
              <option value="za">Alphabetically, Z–A</option>
              <option value="low">Price, low to high</option>
              <option value="high">Price, high to low</option>
              <option value="new">Date, new to old</option>
            </select>
          </div>
          <div className="catalog-products" id="catalogProducts">
            {loading ? <div className="loading-spinner" style={{ gridColumn: '1/-1' }} /> : null}
            {!loading && !pageItems.length ? <p style={{ gridColumn: '1/-1', textAlign: 'center', color: '#888', padding: 60 }}>No products found.</p> : null}
            {!loading ? pageItems.map((p) => <ProductCard key={p.id} p={p} />) : null}
          </div>
          <div className="pagination" id="catalogPagination">
            {totalPages > 1 ? (
              <>
                {page > 1 ? <button className="page-btn" onClick={() => setPage((p) => p - 1)}>←</button> : null}
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => {
                  const show = n === 1 || n === totalPages || Math.abs(n - page) <= 1;
                  const dots = Math.abs(n - page) === 2 && n !== 1 && n !== totalPages;
                  if (dots) return <span key={n} className="page-btn dots">…</span>;
                  if (!show) return null;
                  return <button key={n} className={n === page ? 'page-btn active' : 'page-btn'} onClick={() => { setPage(n); window.scrollTo(0, 200); }}>{n}</button>;
                })}
                {page < totalPages ? <button className="page-btn" onClick={() => setPage((p) => p + 1)}>→</button> : null}
              </>
            ) : null}
          </div>
        </div>
      </div>
      <footer style={{ borderTop: '1px solid #eee', marginTop: 40, padding: 20, textAlign: 'center', fontSize: 12, color: '#888' }}>
        © 2026, Astra Custom Sneakers
      </footer>
    </div>
  );
}

function ProductPage() {
  const { products, collections } = useData();
  const { showToast } = useToast();
  const { addToCart } = useCart();
  const params = useParams();
  const productSlug = params.productSlug || params.slug;
  const product = useMemo(() => (products || []).find((p) => p.slug === productSlug || p.id === productSlug), [products, productSlug]);
  const collection = useMemo(() => (collections || []).find((c) => c.slug === product?.collection), [collections, product?.collection]);

  const allImages = useMemo(() => {
    if (!product) return [];
    return [product.image, ...(product.images || [])].filter(Boolean);
  }, [product]);

  const sizes = useMemo(() => (product?.sizes || ['36', '37', '38', '39', '40', '41', '42', '43', '44', '45']), [product]);
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
  const [media, setMedia] = useState(0);
  const [acc, setAcc] = useState({ desc: false, ship: false, size: false });

  useEffect(() => {
    setSelectedSize('');
    setQty(1);
    setMedia(0);
    setAcc({ desc: false, ship: false, size: false });
  }, [productSlug]);

  if (!product) {
    return (
      <div id="page-product" className="page active">
        <div className="product-detail"><div style={{ color: '#888', padding: 60, textAlign: 'center' }}>Product not found.</div></div>
      </div>
    );
  }

  const shareUrl = `${window.location.origin}${window.location.pathname}${window.location.hash}`;
  const canAdd = Boolean(selectedSize);
  const currentMedia = media >= allImages.length ? (product.video || allImages[0]) : allImages[media];

  return (
    <div id="page-product" className="page active">
      <div className="product-detail" id="productDetailContent">
        <nav className="breadcrumb">
          <Link to="/">Home</Link><span>/</span>
          {collection ? (
            <>
              <Link to={`/catalog?collection=${encodeURIComponent(collection.slug)}`}>{collection.name}</Link><span>/</span>
            </>
          ) : null}
          <span>{product.title}</span>
        </nav>

        <div className="product-layout">
          <div className="product-gallery">
            <div className="gallery-main" id="galleryMain">
              {isVideoUrl(currentMedia) ? (
                <video src={currentMedia} autoPlay muted loop playsInline id="galleryMainVideo" />
              ) : (
                <img src={currentMedia} alt={product.title} id="galleryMainImg" />
              )}
            </div>
            {(allImages.length > 1 || product.video) ? (
              <div className="gallery-thumbs">
                {allImages.map((src, i) => (
                  <div key={src} className={i === media ? 'gallery-thumb active' : 'gallery-thumb'} onClick={() => setMedia(i)}>
                    {isVideoUrl(src) ? <video src={src} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={src} alt="" />}
                  </div>
                ))}
                {product.video ? (
                  <div className={media >= allImages.length ? 'gallery-thumb active' : 'gallery-thumb'} onClick={() => { setMedia(allImages.length); }} title="Product Video">
                    <video src={product.video} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="product-info">
            {product.compare ? <span className="product-badge">SALE</span> : null}
            <h1>{product.title}</h1>
            <div className="product-price">
              {product.compare ? <del>{formatPriceMRP(product.compare)}</del> : null}
              {formatPriceMRP(product.price)}
            </div>
            <p className="mrp-tag">MRP: <strong>{formatPriceMRP(product.price)}</strong> — inclusive of all taxes. Shipping included.</p>

            <div className="option-section">
              <label>Size <small style={{ color: '#888', fontWeight: 400, textTransform: 'none', fontSize: 11 }}>— select one</small></label>
              <div className="size-grid" id="sizeGrid">
                {sizes.map((s) => (
                  <button key={s} className={selectedSize === s ? 'size-btn active' : 'size-btn'} onClick={() => setSelectedSize(s)}>{s}</button>
                ))}
              </div>
            </div>

            <div className="qty-row">
              <label>Quantity</label>
              <div className="qty-ctrl">
                <button onClick={() => setQty((q) => Math.max(1, q - 1))}>−</button>
                <input type="number" id="qtyInput" value={qty} min={1} max={10} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} />
                <button onClick={() => setQty((q) => Math.min(10, q + 1))}>+</button>
              </div>
            </div>

            <button
              className="add-to-cart-btn"
              disabled={!canAdd}
              onClick={() => {
                addToCart(product, selectedSize, qty);
                showToast('Added to cart!');
              }}
            >
              Add to Cart
            </button>
            <button
              className="buy-now-btn"
              disabled={!canAdd}
              onClick={() => {
                addToCart(product, selectedSize, qty);
                showToast('Checkout coming soon!');
              }}
            >
              Buy it now
            </button>

            <div style={{ marginBottom: 20 }}>
              <button
                className="share-btn"
                onClick={async () => {
                  try {
                    if (navigator.share) await navigator.share({ title: product.title, url: shareUrl });
                    else {
                      await navigator.clipboard.writeText(shareUrl);
                      showToast('Link copied!');
                    }
                  } catch (e) {
                    showToast('Share failed');
                  }
                }}
              >
                <svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><line x1="8.59" y1="13.51" x2="15.42" y2="17.49" /><line x1="15.41" y1="6.51" x2="8.59" y2="10.49" /></svg>
                Share this product
              </button>
            </div>

            <div className="product-meta">
              {collection ? <p><strong>Collection:</strong> {collection.name}</p> : null}
              <p><strong>SKU:</strong> AC-{String(product.id || '').toUpperCase()}</p>
              <p><strong>Shipping:</strong> Price includes shipping — Worldwide delivery</p>
            </div>

            <div className="product-accordion">
              <div className={acc.desc ? 'accordion-item open' : 'accordion-item'}>
                <div className="accordion-header" onClick={() => setAcc((a) => ({ ...a, desc: !a.desc }))}>Description <span className="accordion-icon">+</span></div>
                <div className={acc.desc ? 'accordion-body open' : 'accordion-body'}><p>{product.desc || 'Custom hand-painted sneakers — each pair is unique and made to order.'}</p></div>
              </div>
              <div className={acc.ship ? 'accordion-item open' : 'accordion-item'}>
                <div className="accordion-header" onClick={() => setAcc((a) => ({ ...a, ship: !a.ship }))}>Shipping & Returns <span className="accordion-icon">+</span></div>
                <div className={acc.ship ? 'accordion-body open' : 'accordion-body'}>
                  <p>Price includes worldwide shipping. Production time: 7–14 business days. Shipping: 3–7 business days.</p>
                  <p style={{ marginTop: 8 }}>Custom items are non-refundable unless there is a defect or error on our part.</p>
                </div>
              </div>
              <div className={acc.size ? 'accordion-item open' : 'accordion-item'}>
                <div className="accordion-header" onClick={() => setAcc((a) => ({ ...a, size: !a.size }))}>Size Guide <span className="accordion-icon">+</span></div>
                <div className={acc.size ? 'accordion-body open' : 'accordion-body'}>
                  <p>We use EU sizing. If you're between sizes, we recommend sizing up.</p>
                  <table style={{ width: '100%', fontSize: 12, marginTop: 10, borderCollapse: 'collapse' }}>
                    <tbody>
                      <tr style={{ borderBottom: '1px solid #eee' }}><th style={{ textAlign: 'left', padding: 5, fontWeight: 700 }}>EU</th><th style={{ textAlign: 'left', padding: 5, fontWeight: 700 }}>US Men</th><th style={{ textAlign: 'left', padding: 5, fontWeight: 700 }}>US Women</th><th style={{ textAlign: 'left', padding: 5, fontWeight: 700 }}>UK</th></tr>
                      <tr style={{ borderBottom: '1px solid #f5f5f5' }}><td style={{ padding: 5 }}>36</td><td style={{ padding: 5 }}>4</td><td style={{ padding: 5 }}>5.5</td><td style={{ padding: 5 }}>3.5</td></tr>
                      <tr style={{ borderBottom: '1px solid #f5f5f5' }}><td style={{ padding: 5 }}>38</td><td style={{ padding: 5 }}>6</td><td style={{ padding: 5 }}>7.5</td><td style={{ padding: 5 }}>5.5</td></tr>
                      <tr style={{ borderBottom: '1px solid #f5f5f5' }}><td style={{ padding: 5 }}>40</td><td style={{ padding: 5 }}>7.5</td><td style={{ padding: 5 }}>9</td><td style={{ padding: 5 }}>7</td></tr>
                      <tr style={{ borderBottom: '1px solid #f5f5f5' }}><td style={{ padding: 5 }}>42</td><td style={{ padding: 5 }}>9</td><td style={{ padding: 5 }}>10.5</td><td style={{ padding: 5 }}>8.5</td></tr>
                      <tr><td style={{ padding: 5 }}>44</td><td style={{ padding: 5 }}>10.5</td><td style={{ padding: 5 }}>12</td><td style={{ padding: 5 }}>10</td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 72, paddingTop: 44, borderTop: '1px solid #eee' }}>
          <h2 style={{ fontSize: 26, fontWeight: 900, marginBottom: 28, letterSpacing: '-.02em' }}>You may also like</h2>
          <div className="products-grid">
            {(products || []).filter((x) => x.id !== product.id && (x.status || 'active') === 'active').slice(0, 4).map((x) => <ProductCard key={x.id} p={x} />)}
          </div>
        </div>
      </div>
      <footer style={{ borderTop: '1px solid #eee', padding: 20, textAlign: 'center', fontSize: 12, color: '#888' }}>
        © 2026, Astra Custom Sneakers
      </footer>
    </div>
  );
}

function ContactPage() {
  const { showToast } = useToast();
  return (
    <div id="page-contact" className="page active">
      <div style={{ maxWidth: 660, margin: '0 auto', padding: '64px 20px' }}>
        <h1 style={{ fontSize: 34, fontWeight: 900, marginBottom: 8, letterSpacing: '-.03em' }}>Contact Us</h1>
        <p style={{ color: '#555', marginBottom: 44, fontSize: 14 }}>Have a custom design in mind? We'd love to hear from you!</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            showToast('Message sent!');
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 18 }}
        >
          <div className="form-group">
            <label>Name</label>
            <input type="text" placeholder="Your name" required />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input type="email" placeholder="your@email.com" required />
          </div>
          <div className="form-group">
            <label>Phone / WhatsApp</label>
            <input type="tel" placeholder="+91..." />
          </div>
          <div className="form-group">
            <label>Message</label>
            <textarea rows="5" placeholder="Tell us about your custom sneaker idea..." required />
          </div>
          <button type="submit" className="btn-dark" style={{ alignSelf: 'flex-start', padding: '15px 40px' }}>Send Message</button>
        </form>
      </div>
    </div>
  );
}

function StoriesPage() {
  const { stories } = useData();
  return (
    <div id="page-stories" className="page active">
      <div style={{ maxWidth: 920, margin: '0 auto', padding: '64px 20px' }}>
        <h1 style={{ fontSize: 34, fontWeight: 900, marginBottom: 8, letterSpacing: '-.03em' }}>Customer Stories</h1>
        <p style={{ color: '#888', marginBottom: 40, fontSize: 14 }}>Real people. Real pairs. Unforgettable moments.</p>
        <div id="storiesPageGrid" style={{ display: 'flex', flexDirection: 'column', gap: 44 }}>
          {(stories || []).map((s) => (
            <div key={s.id} style={{ display: 'flex', gap: 36, paddingBottom: 44, borderBottom: '1px solid #eee', flexWrap: 'wrap' }}>
              <img src={s.image} alt={s.title} style={{ width: 300, height: 200, objectFit: 'cover', flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 240 }}>
                <div style={{ fontSize: 11, color: '#888', marginBottom: 8, letterSpacing: '.05em' }}>{s.date}</div>
                <h3 style={{ fontSize: 20, fontWeight: 900, marginBottom: 12, lineHeight: 1.2, letterSpacing: '-.02em' }}>{s.title}</h3>
                <p style={{ fontSize: 14, color: '#555', lineHeight: 1.75 }}>{s.excerpt}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(String(e.target?.result || ''));
    reader.onerror = () => reject(new Error('File read failed'));
    reader.readAsDataURL(file);
  });
}

async function uploadAny(file) {
  try {
    return await uploadMedia(file);
  } catch (e) {
    return await fileToDataUrl(file);
  }
}

function Modal({ open, title, children, onClose }) {
  return (
    <div className={open ? 'modal-overlay open' : 'modal-overlay'} onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="modal-close" onClick={onClose} aria-label="Close">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

function AdminProductModal({ open, item, onClose, onSaved }) {
  const { collections } = useData();
  const { showToast } = useToast();
  const isNew = !item?.id;

  const [id, setId] = useState(item?.id || `p${Date.now()}`);
  const [title, setTitle] = useState(item?.title || '');
  const [slug, setSlug] = useState(item?.slug || '');
  const [price, setPrice] = useState(item?.price ?? '');
  const [compare, setCompare] = useState(item?.compare ?? '');
  const [collection, setCollection] = useState(item?.collection || '');
  const [status, setStatus] = useState(item?.status || 'active');
  const [image, setImage] = useState(item?.image || '');
  const [images, setImages] = useState(Array.isArray(item?.images) ? item.images.join(', ') : (item?.images || ''));
  const [video, setVideo] = useState(item?.video || '');
  const [sizes, setSizes] = useState(Array.isArray(item?.sizes) ? item.sizes.join(', ') : (item?.sizes || '36,37,38,39,40,41,42,43,44,45'));
  const [desc, setDesc] = useState(item?.desc || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setId(item?.id || `p${Date.now()}`);
    setTitle(item?.title || '');
    setSlug(item?.slug || '');
    setPrice(item?.price ?? '');
    setCompare(item?.compare ?? '');
    setCollection(item?.collection || '');
    setStatus(item?.status || 'active');
    setImage(item?.image || '');
    setImages(Array.isArray(item?.images) ? item.images.join(', ') : (item?.images || ''));
    setVideo(item?.video || '');
    setSizes(Array.isArray(item?.sizes) ? item.sizes.join(', ') : (item?.sizes || '36,37,38,39,40,41,42,43,44,45'));
    setDesc(item?.desc || '');
  }, [open, item]);

  return (
    <Modal open={open} title={isNew ? 'Add Product' : 'Edit Product'} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const finalSlug = (slug || slugify(title) || id).trim();
          const row = {
            id: String(id).trim(),
            title: title.trim(),
            slug: finalSlug,
            price: Number(price) || 0,
            compare: (compare === '' || compare == null) ? null : (Number(compare) || null),
            collection: collection || '',
            image: image || '',
            images: (images || '').split(',').map((s) => s.trim()).filter(Boolean),
            video: video || '',
            sizes: (sizes || '').split(',').map((s) => s.trim()).filter(Boolean),
            status: status || 'active',
            desc: desc || '',
          };
          setSaving(true);
          try {
            await dbUpsert('products', row, { throwOnError: true });
            showToast('Product saved!');
            await onSaved?.();
            onClose();
          } catch (err) {
            showToast('Could not save product');
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="admin-form-grid">
          <div className="form-group">
            <label>Title</label>
            <input value={title} onChange={(e) => { setTitle(e.target.value); if (isNew && !slug) setSlug(slugify(e.target.value)); }} required />
          </div>
          <div className="form-group">
            <label>Slug</label>
            <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="auto-generated" />
          </div>
          <div className="form-group">
            <label>Price (MRP)</label>
            <input type="number" value={price} onChange={(e) => setPrice(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Compare At</label>
            <input type="number" value={compare} onChange={(e) => setCompare(e.target.value)} placeholder="optional" />
          </div>
          <div className="form-group">
            <label>Collection</label>
            <select value={collection} onChange={(e) => setCollection(e.target.value)}>
              <option value="">Select collection</option>
              {(collections || []).map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="active">Active</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          <div className="form-group full">
            <label>Main Image</label>
            <div className="img-upload-area">
              <input
                type="file"
                accept="image/*,video/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = await uploadAny(f);
                  setImage(url);
                }}
              />
              <strong>Click to upload</strong>
              <p>Or paste an URL below</p>
            </div>
            <div className="img-or" />
            <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://..." />
          </div>
          <div className="form-group full">
            <label>Extra Images (comma-separated URLs)</label>
            <input value={images} onChange={(e) => setImages(e.target.value)} />
          </div>
          <div className="form-group full">
            <label>Video URL</label>
            <input value={video} onChange={(e) => setVideo(e.target.value)} placeholder="https://...mp4" />
          </div>
          <div className="form-group full">
            <label>Sizes (comma-separated)</label>
            <input value={sizes} onChange={(e) => setSizes(e.target.value)} />
          </div>
          <div className="form-group full">
            <label>Description</label>
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={5} />
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
          <button type="button" className="admin-btn secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="admin-btn" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function AdminCollectionModal({ open, item, onClose, onSaved }) {
  const { showToast } = useToast();
  const isNew = !item?.id;
  const [id, setId] = useState(item?.id || `c${Date.now()}`);
  const [name, setName] = useState(item?.name || '');
  const [slug, setSlug] = useState(item?.slug || '');
  const [image, setImage] = useState(item?.image || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setId(item?.id || `c${Date.now()}`);
    setName(item?.name || '');
    setSlug(item?.slug || '');
    setImage(item?.image || '');
  }, [open, item]);

  return (
    <Modal open={open} title={isNew ? 'Add Collection' : 'Edit Collection'} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const finalSlug = (slug || slugify(name) || id).trim();
          const row = { id: String(id).trim(), name: name.trim(), slug: finalSlug, image: image || '' };
          setSaving(true);
          try {
            await dbUpsert('collections', row, { throwOnError: true });
            showToast('Collection saved!');
            await onSaved?.();
            onClose();
          } catch (err) {
            showToast('Could not save collection');
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="admin-form-grid">
          <div className="form-group">
            <label>Name</label>
            <input value={name} onChange={(e) => { setName(e.target.value); if (isNew && !slug) setSlug(slugify(e.target.value)); }} required />
          </div>
          <div className="form-group">
            <label>Slug</label>
            <input value={slug} onChange={(e) => setSlug(e.target.value)} />
          </div>
          <div className="form-group full">
            <label>Image</label>
            <div className="img-upload-area">
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = await uploadAny(f);
                  setImage(url);
                }}
              />
              <strong>Click to upload</strong>
              <p>Or paste an URL below</p>
            </div>
            <div className="img-or" />
            <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://..." />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
          <button type="button" className="admin-btn secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="admin-btn" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function AdminStoryModal({ open, item, onClose, onSaved }) {
  const { showToast } = useToast();
  const isNew = !item?.id;
  const [id, setId] = useState(item?.id || `s${Date.now()}`);
  const [title, setTitle] = useState(item?.title || '');
  const [date, setDate] = useState(item?.date || '');
  const [image, setImage] = useState(item?.image || '');
  const [excerpt, setExcerpt] = useState(item?.excerpt || '');
  const [content, setContent] = useState(item?.content || '');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setId(item?.id || `s${Date.now()}`);
    setTitle(item?.title || '');
    setDate(item?.date || '');
    setImage(item?.image || '');
    setExcerpt(item?.excerpt || '');
    setContent(item?.content || '');
  }, [open, item]);

  return (
    <Modal open={open} title={isNew ? 'Add Story' : 'Edit Story'} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const row = { id: String(id).trim(), title: title.trim(), date: date.trim(), image: image || '', excerpt: excerpt || '', content: content || '' };
          setSaving(true);
          try {
            await dbUpsert('stories', row, { throwOnError: true });
            showToast('Story saved!');
            await onSaved?.();
            onClose();
          } catch (err) {
            showToast('Could not save story');
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="admin-form-grid">
          <div className="form-group">
            <label>Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="form-group">
            <label>Date</label>
            <input value={date} onChange={(e) => setDate(e.target.value)} placeholder="April 23, 2026" />
          </div>
          <div className="form-group full">
            <label>Image</label>
            <div className="img-upload-area">
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = await uploadAny(f);
                  setImage(url);
                }}
              />
              <strong>Click to upload</strong>
              <p>Or paste an URL below</p>
            </div>
            <div className="img-or" />
            <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://..." />
          </div>
          <div className="form-group full">
            <label>Excerpt</label>
            <textarea value={excerpt} onChange={(e) => setExcerpt(e.target.value)} rows={4} />
          </div>
          <div className="form-group full">
            <label>Content</label>
            <textarea value={content} onChange={(e) => setContent(e.target.value)} rows={6} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
          <button type="button" className="admin-btn secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="admin-btn" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function AdminHeroModal({ open, item, onClose, onSaved }) {
  const { showToast } = useToast();
  const isNew = !item?.id;
  const [id, setId] = useState(item?.id || `h${Date.now()}`);
  const [image, setImage] = useState(item?.image || '');
  const [type, setType] = useState(item?.type || 'image');
  const [title, setTitle] = useState(item?.title || '');
  const [desc, setDesc] = useState(item?.desc || '');
  const [btn, setBtn] = useState(item?.btn || 'Shop Now!');
  const [order, setOrder] = useState(item?.order ?? 0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setId(item?.id || `h${Date.now()}`);
    setImage(item?.image || '');
    setType(item?.type || 'image');
    setTitle(item?.title || '');
    setDesc(item?.desc || '');
    setBtn(item?.btn || 'Shop Now!');
    setOrder(item?.order ?? 0);
  }, [open, item]);

  return (
    <Modal open={open} title={isNew ? 'Add Hero Slide' : 'Edit Hero Slide'} onClose={onClose}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const row = { id: String(id).trim(), image: image || '', type: type || 'image', title: title || '', desc: desc || '', btn: btn || '', order: Number(order) || 0 };
          setSaving(true);
          try {
            await dbUpsert('hero', row, { throwOnError: true });
            showToast('Hero slide saved!');
            await onSaved?.();
            onClose();
          } catch (err) {
            showToast('Could not save hero slide');
          } finally {
            setSaving(false);
          }
        }}
      >
        <div className="admin-form-grid">
          <div className="form-group full">
            <label>Image / Video URL</label>
            <div className="img-upload-area">
              <input
                type="file"
                accept="image/*,video/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const url = await uploadAny(f);
                  setImage(url);
                  setType(f.type.startsWith('video/') ? 'video' : 'image');
                }}
              />
              <strong>Click to upload</strong>
              <p>Or paste an URL below</p>
            </div>
            <div className="img-or" />
            <input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://..." />
          </div>
          <div className="form-group">
            <label>Type</label>
            <select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="image">image</option>
              <option value="video">video</option>
            </select>
          </div>
          <div className="form-group">
            <label>Order</label>
            <input type="number" value={order} onChange={(e) => setOrder(e.target.value)} />
          </div>
          <div className="form-group full">
            <label>Title</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="form-group full">
            <label>Description</label>
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={4} />
          </div>
          <div className="form-group full">
            <label>Button Text</label>
            <input value={btn} onChange={(e) => setBtn(e.target.value)} />
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
          <button type="button" className="admin-btn secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="admin-btn" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </Modal>
  );
}

function AdminPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { products, collections, stories, hero, subscribers, settings, refresh, setSettings } = useData();
  const [active, setActive] = useState('dashboard');
  const [productFilter, setProductFilter] = useState('');
  const [collectionFilter, setCollectionFilter] = useState('');
  const [storyFilter, setStoryFilter] = useState('');
  const [heroFilter, setHeroFilter] = useState('');
  const [subFilter, setSubFilter] = useState('');

  const cfg = useMemo(() => getSupabaseConfig(), []);
  const [sbUrl, setSbUrl] = useState(cfg.url);
  const [sbKey, setSbKey] = useState(cfg.key);
  const [sbStatus, setSbStatus] = useState('');
  const [savingSb, setSavingSb] = useState(false);

  const [modal, setModal] = useState({ type: null, item: null });
  const [localSettings, setLocalSettings] = useState(() => ({ ...(settings || {}) }));

  useEffect(() => {
    setLocalSettings({ ...(settings || {}) });
  }, [settings]);

  const filteredProducts = useMemo(() => {
    const q = productFilter.trim().toLowerCase();
    if (!q) return products || [];
    return (products || []).filter((p) => (p.title || '').toLowerCase().includes(q) || (p.slug || '').toLowerCase().includes(q));
  }, [products, productFilter]);

  const filteredCollections = useMemo(() => {
    const q = collectionFilter.trim().toLowerCase();
    if (!q) return collections || [];
    return (collections || []).filter((c) => (c.name || '').toLowerCase().includes(q) || (c.slug || '').toLowerCase().includes(q));
  }, [collections, collectionFilter]);

  const filteredStories = useMemo(() => {
    const q = storyFilter.trim().toLowerCase();
    if (!q) return stories || [];
    return (stories || []).filter((s) => (s.title || '').toLowerCase().includes(q));
  }, [stories, storyFilter]);

  const filteredHero = useMemo(() => {
    const q = heroFilter.trim().toLowerCase();
    if (!q) return hero || [];
    return (hero || []).filter((h) => (h.title || '').toLowerCase().includes(q));
  }, [hero, heroFilter]);

  const filteredSubs = useMemo(() => {
    const q = subFilter.trim().toLowerCase();
    if (!q) return subscribers || [];
    return (subscribers || []).filter((s) => (s.email || '').toLowerCase().includes(q));
  }, [subscribers, subFilter]);

  const openModal = (type, item) => setModal({ type, item: item || null });
  const closeModal = () => setModal({ type: null, item: null });

  const navItem = (id, label, icon) => (
    <div className={active === id ? 'admin-nav-item active' : 'admin-nav-item'} onClick={() => setActive(id)}>
      <span className="nav-icon">{icon}</span> {label}
    </div>
  );

  return (
    <div id="admin-panel" style={{ display: 'block' }}>
      <div className="admin-sidebar">
        <div className="admin-sidebar-logo">
          <img src={LOGO_URL} alt="Astra" />
          <div className="admin-sidebar-logo-text">Astra<span>Admin CMS Panel</span></div>
        </div>
        <nav className="admin-nav">
          {navItem('dashboard', 'Dashboard', '📊')}
          {navItem('products', 'Products', '👟')}
          {navItem('collections', 'Collections', '📁')}
          {navItem('stories', 'Stories / Blog', '📖')}
          {navItem('hero', 'Hero Slides', '🖼')}
          {navItem('settings', 'Site Settings', '⚙️')}
          {navItem('subscribers', 'Subscribers', '📧')}
        </nav>
        <div className="admin-exit">
          <button onClick={() => navigate('/')}>← Exit Admin</button>
        </div>
      </div>

      <div className="admin-content">
        {active === 'dashboard' ? (
          <div className="admin-section active" id="admin-dashboard">
            <div className="admin-topbar">
              <h1>Dashboard</h1>
              <span style={{ fontSize: 13, color: '#888' }}>Welcome back, Admin</span>
            </div>

            <div className="supabase-notice">
              🔌 <strong>Supabase</strong> — URL: <code>{sbUrl}</code><br />
              Key: <code>{sbKey}</code><br />
              Tables: <code>products · collections · stories · hero · site_settings · subscribers</code>
              {sbStatus ? <><br />Status: <code>{sbStatus}</code></> : null}
            </div>

            <div className="admin-card">
              <div className="admin-card-header"><h3>Supabase Configuration</h3></div>
              <div className="admin-card-body">
                <div className="admin-form-grid">
                  <div className="form-group full">
                    <label>Supabase URL</label>
                    <input value={sbUrl} onChange={(e) => setSbUrl(e.target.value)} />
                  </div>
                  <div className="form-group full">
                    <label>Anon Key</label>
                    <input value={sbKey} onChange={(e) => setSbKey(e.target.value)} />
                    <div className="hint">Stored in localStorage as sb_url / sb_key for this browser.</div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 14 }}>
                  <button
                    className="admin-btn secondary"
                    type="button"
                    onClick={async () => {
                      setSavingSb(true);
                      try {
                        configureSupabase(sbUrl, sbKey);
                        const res = await testSupabaseConnection();
                        setSbStatus(res.message);
                        showToast(res.ok ? 'Supabase configured!' : 'Supabase error');
                        await refresh();
                      } finally {
                        setSavingSb(false);
                      }
                    }}
                    disabled={savingSb}
                  >
                    {savingSb ? 'Saving…' : 'Save & Test'}
                  </button>
                </div>
              </div>
            </div>

            <div className="admin-stats">
              <div className="stat-card"><div className="label">Total Products</div><div className="value" id="stat-products">{products?.length || 0}</div><div className="sub">In catalog</div></div>
              <div className="stat-card"><div className="label">Collections</div><div className="value" id="stat-collections">{collections?.length || 0}</div><div className="sub">Active</div></div>
              <div className="stat-card"><div className="label">Stories</div><div className="value" id="stat-stories">{stories?.length || 0}</div><div className="sub">Published</div></div>
              <div className="stat-card"><div className="label">Subscribers</div><div className="value" id="stat-subscribers">{subscribers?.length || 0}</div><div className="sub">Email list</div></div>
            </div>
          </div>
        ) : null}

        {active === 'products' ? (
          <div className="admin-section active" id="admin-products">
            <div className="admin-topbar">
              <h1>Products</h1>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input value={productFilter} onChange={(e) => setProductFilter(e.target.value)} placeholder="Search…" style={{ padding: '10px 12px', border: '1px solid #ddd', fontSize: 13 }} />
                <button className="admin-btn" onClick={() => openModal('product', null)}>+ Add Product</button>
              </div>
            </div>
            <div className="admin-card">
              <div className="admin-card-body" style={{ overflowX: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Image</th>
                      <th>Title</th>
                      <th>Collection</th>
                      <th>Price</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((p) => (
                      <tr key={p.id}>
                        <td><img src={p.image} alt="" /></td>
                        <td>{p.title}<div style={{ fontSize: 11, color: '#888' }}>{p.slug}</div></td>
                        <td>{p.collection || '-'}</td>
                        <td>{formatPriceMRP(p.price)}</td>
                        <td><span className={p.status === 'active' ? 'badge green' : 'badge gray'}>{p.status || 'active'}</span></td>
                        <td>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button className="admin-btn secondary" onClick={() => openModal('product', p)}>Edit</button>
                            <button
                              className="admin-btn danger"
                              onClick={async () => {
                                if (!confirm('Delete this product?')) return;
                                await dbDelete('products', p.id, { throwOnError: true });
                                showToast('Product deleted');
                                await refresh();
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}

        {active === 'collections' ? (
          <div className="admin-section active" id="admin-collections">
            <div className="admin-topbar">
              <h1>Collections</h1>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input value={collectionFilter} onChange={(e) => setCollectionFilter(e.target.value)} placeholder="Search…" style={{ padding: '10px 12px', border: '1px solid #ddd', fontSize: 13 }} />
                <button className="admin-btn" onClick={() => openModal('collection', null)}>+ Add Collection</button>
              </div>
            </div>
            <div className="admin-card">
              <div className="admin-card-body" style={{ overflowX: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Image</th>
                      <th>Name</th>
                      <th>Slug</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCollections.map((c) => (
                      <tr key={c.id}>
                        <td><img src={c.image} alt="" /></td>
                        <td>{c.name}</td>
                        <td>{c.slug}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button className="admin-btn secondary" onClick={() => openModal('collection', c)}>Edit</button>
                            <button
                              className="admin-btn danger"
                              onClick={async () => {
                                if (!confirm('Delete this collection?')) return;
                                await dbDelete('collections', c.id, { throwOnError: true });
                                showToast('Collection deleted');
                                await refresh();
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}

        {active === 'stories' ? (
          <div className="admin-section active" id="admin-stories">
            <div className="admin-topbar">
              <h1>Stories</h1>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input value={storyFilter} onChange={(e) => setStoryFilter(e.target.value)} placeholder="Search…" style={{ padding: '10px 12px', border: '1px solid #ddd', fontSize: 13 }} />
                <button className="admin-btn" onClick={() => openModal('story', null)}>+ Add Story</button>
              </div>
            </div>
            <div className="admin-card">
              <div className="admin-card-body" style={{ overflowX: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Image</th>
                      <th>Title</th>
                      <th>Date</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStories.map((s) => (
                      <tr key={s.id}>
                        <td><img src={s.image} alt="" /></td>
                        <td>{s.title}</td>
                        <td>{s.date}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button className="admin-btn secondary" onClick={() => openModal('story', s)}>Edit</button>
                            <button
                              className="admin-btn danger"
                              onClick={async () => {
                                if (!confirm('Delete this story?')) return;
                                await dbDelete('stories', s.id, { throwOnError: true });
                                showToast('Story deleted');
                                await refresh();
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}

        {active === 'hero' ? (
          <div className="admin-section active" id="admin-hero">
            <div className="admin-topbar">
              <h1>Hero Slides</h1>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input value={heroFilter} onChange={(e) => setHeroFilter(e.target.value)} placeholder="Search…" style={{ padding: '10px 12px', border: '1px solid #ddd', fontSize: 13 }} />
                <button className="admin-btn" onClick={() => openModal('hero', null)}>+ Add Slide</button>
              </div>
            </div>
            <div className="admin-card">
              <div className="admin-card-body" style={{ overflowX: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Media</th>
                      <th>Title</th>
                      <th>Type</th>
                      <th>Order</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredHero.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((h) => (
                      <tr key={h.id}>
                        <td><img src={h.image} alt="" /></td>
                        <td>{h.title}</td>
                        <td>{h.type}</td>
                        <td>{h.order ?? 0}</td>
                        <td>
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <button className="admin-btn secondary" onClick={() => openModal('hero', h)}>Edit</button>
                            <button
                              className="admin-btn danger"
                              onClick={async () => {
                                if (!confirm('Delete this hero slide?')) return;
                                await dbDelete('hero', h.id, { throwOnError: true });
                                showToast('Hero slide deleted');
                                await refresh();
                              }}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}

        {active === 'settings' ? (
          <div className="admin-section active" id="admin-settings">
            <div className="admin-topbar">
              <h1>Site Settings</h1>
              <button
                className="admin-btn"
                onClick={async () => {
                  try {
                    await saveSettings(localSettings || {}, { throwOnError: true });
                    setSettings(localSettings || {});
                    showToast('Settings saved!');
                    await refresh();
                  } catch (e) {
                    showToast('Could not save settings');
                  }
                }}
              >
                Save
              </button>
            </div>
            <div className="admin-card">
              <div className="admin-card-body">
                <div className="admin-form-grid">
                  <div className="form-group full">
                    <label>Site Name</label>
                    <input value={localSettings?.sitename || ''} onChange={(e) => setLocalSettings((s) => ({ ...(s || {}), sitename: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label>Email</label>
                    <input value={localSettings?.email || ''} onChange={(e) => setLocalSettings((s) => ({ ...(s || {}), email: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label>Instagram</label>
                    <input value={localSettings?.instagram || ''} onChange={(e) => setLocalSettings((s) => ({ ...(s || {}), instagram: e.target.value }))} />
                  </div>
                  <div className="form-group">
                    <label>WhatsApp</label>
                    <input value={localSettings?.whatsapp || ''} onChange={(e) => setLocalSettings((s) => ({ ...(s || {}), whatsapp: e.target.value }))} />
                  </div>
                  <div className="form-group full">
                    <label>Announcement</label>
                    <input value={localSettings?.announce || ''} onChange={(e) => setLocalSettings((s) => ({ ...(s || {}), announce: e.target.value }))} />
                  </div>
                  <div className="form-group full">
                    <label>Footer About</label>
                    <textarea value={localSettings?.footer_about || ''} onChange={(e) => setLocalSettings((s) => ({ ...(s || {}), footer_about: e.target.value }))} rows={4} />
                  </div>
                  <div className="form-group full">
                    <label>Newsletter Title</label>
                    <input value={localSettings?.newsletter_title || ''} onChange={(e) => setLocalSettings((s) => ({ ...(s || {}), newsletter_title: e.target.value }))} />
                  </div>
                  <div className="form-group full">
                    <label>Newsletter Description</label>
                    <textarea value={localSettings?.newsletter_desc || ''} onChange={(e) => setLocalSettings((s) => ({ ...(s || {}), newsletter_desc: e.target.value }))} rows={3} />
                  </div>
                  <div className="form-group full">
                    <label>Copyright</label>
                    <input value={localSettings?.copyright || ''} onChange={(e) => setLocalSettings((s) => ({ ...(s || {}), copyright: e.target.value }))} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {active === 'subscribers' ? (
          <div className="admin-section active" id="admin-subscribers">
            <div className="admin-topbar">
              <h1>Subscribers</h1>
              <input value={subFilter} onChange={(e) => setSubFilter(e.target.value)} placeholder="Search…" style={{ padding: '10px 12px', border: '1px solid #ddd', fontSize: 13 }} />
            </div>
            <div className="admin-card">
              <div className="admin-card-body" style={{ overflowX: 'auto' }}>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSubs.map((s) => (
                      <tr key={s.id || s.email}>
                        <td>{s.email}</td>
                        <td>{s.created_at || ''}</td>
                        <td>
                          <button
                            className="admin-btn danger"
                            onClick={async () => {
                              if (!confirm('Delete this subscriber?')) return;
                              await dbDelete('subscribers', s.id, { throwOnError: true });
                              showToast('Subscriber deleted');
                              await refresh();
                            }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      <AdminProductModal open={modal.type === 'product'} item={modal.item} onClose={closeModal} onSaved={refresh} />
      <AdminCollectionModal open={modal.type === 'collection'} item={modal.item} onClose={closeModal} onSaved={refresh} />
      <AdminStoryModal open={modal.type === 'story'} item={modal.item} onClose={closeModal} onSaved={refresh} />
      <AdminHeroModal open={modal.type === 'hero'} item={modal.item} onClose={closeModal} onSaved={refresh} />
    </div>
  );
}

function NotFound() {
  return (
    <div className="section">
      <h2 className="section-title">Page not found</h2>
      <Link to="/" className="view-all">Go home</Link>
    </div>
  );
}

export default function App() {
  const { setOpen } = useCart();
  const [searchOpen, setSearchOpen] = useState(false);
  const { pathname } = useLocation();
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      {!isAdmin ? <AnnouncementBar /> : null}
      {!isAdmin ? <Header onOpenSearch={() => setSearchOpen(true)} onOpenCart={() => setOpen(true)} /> : null}
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/products" element={<CatalogPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/stories" element={<StoriesPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/product/:slug" element={<ProductPage />} />
        <Route path="/:collectionSlug/:productSlug" element={<ProductPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      {!isAdmin ? <CartSidebar /> : null}
      {!isAdmin ? <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} /> : null}
    </>
  );
}
