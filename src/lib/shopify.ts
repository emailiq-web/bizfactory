export interface ShopifyProduct {
  title: string;
  body_html: string;
  vendor: string;
  product_type: string;
  variants: Array<{
    price: string;
    sku: string;
    inventory_quantity: number;
  }>;
  images: Array<{
    src: string;
  }>;
  status: "active" | "draft";
}

export function generateShopifyCSV(files: Array<{ path: string; content: string }>): string {
  const csvRows = ["Title,Body HTML,Vendor,Product Type,Price,SKU,Image URL,Status"];

  const pageContent = files.find((f) => f.path === "src/app/page.tsx" || f.path.endsWith("page.tsx"))?.content || "";

  const productRegex = /name:\s*"([^"]+)",\s*price:\s*([\d.]+)/g;
  let match;
  let productIndex = 0;

  while ((match = productRegex.exec(pageContent)) !== null) {
    productIndex++;
    const name = match[1];
    const price = match[2];

    const csvEscaped = (str: string) => `"${str.replace(/"/g, '""')}"`;
    const row = [
      csvEscaped(name),
      csvEscaped(`<h2>${name}</h2><p>Premium quality product. Order now!</p>`),
      csvEscaped("BizFactory"),
      csvEscaped("General"),
      price,
      `SKU-${String(productIndex).padStart(4, "0")}`,
      "",
      "active",
    ].join(",");

    csvRows.push(row);
  }

  if (productIndex === 0) {
    csvRows.push(
      '"Sample Product","<h2>Sample Product</h2><p>Product description here.</p>","BizFactory","General","29.99","SKU-0001","","active"',
    );
  }

  return csvRows.join("\n");
}

export function generateShopifyLiquidTheme(files: Array<{ path: string; content: string }>): Record<string, string> {
  const cssFile = files.find((f) => f.path === "src/app/globals.css" || f.path.endsWith(".css"));

  const themeFiles: Record<string, string> = {};

  themeFiles["layout/theme.liquid"] = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{{ shop.name }}</title>
  {{ content_for_header }}
  <link href="{{ 'styles.css' | asset_url }}" rel="stylesheet">
</head>
<body>
  <header class="site-header">
    <div class="container">
      <a href="/" class="logo">{{ shop.name }}</a>
      <nav>
        <a href="/">Home</a>
        <a href="/collections/all">Products</a>
      </nav>
    </div>
  </header>
  <main>{{ content_for_layout }}</main>
  <footer class="site-footer">
    <div class="container">
      <p>&copy; {{ "now" | date: "%Y" }} {{ shop.name }}. All rights reserved.</p>
    </div>
  </footer>
</body>
</html>`;

  themeFiles["templates/index.liquid"] = `{% section 'hero' %}
{% section 'featured-products' %}
{% section 'testimonials' %}
{% section 'newsletter' %}`;

  themeFiles["sections/hero.liquid"] = `<div class="hero">
  <div class="container">
    <h1>Welcome to {{ shop.name }}</h1>
    <p>{{ shop.description }}</p>
    <a href="/collections/all" class="btn btn-primary">Shop Now</a>
  </div>
</div>

{% schema %}
{
  "name": "Hero",
  "settings": []
}
{% endschema %}`;

  themeFiles["sections/featured-products.liquid"] = `<div class="featured-products">
  <div class="container">
    <h2>Featured Products</h2>
    <div class="product-grid">
      {% for product in collections.all.products limit: 8 %}
        <div class="product-card">
          <a href="{{ product.url }}">
            <img src="{{ product.featured_image | img_url: '300x300' }}" alt="{{ product.title }}">
            <h3>{{ product.title }}</h3>
            <span class="price">{{ product.price | money }}</span>
          </a>
        </div>
      {% endfor %}
    </div>
  </div>
</div>

{% schema %}
{
  "name": "Featured Products",
  "settings": []
}
{% endschema %}`;

  themeFiles["assets/styles.css"] = cssFile?.content || `* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: system-ui, sans-serif; background: #0a0a0a; color: #fafafa; }
.container { max-width: 1200px; margin: 0 auto; padding: 0 20px; }
.site-header { padding: 20px 0; border-bottom: 1px solid rgba(255,255,255,0.1); }
.site-header .container { display: flex; justify-content: space-between; align-items: center; }
.logo { font-size: 1.5rem; font-weight: bold; text-decoration: none; color: #fafafa; }
nav a { margin-left: 20px; text-decoration: none; color: rgba(255,255,255,0.6); }
.hero { text-align: center; padding: 100px 0; }
.hero h1 { font-size: 3rem; margin-bottom: 20px; }
.hero p { color: rgba(255,255,255,0.6); margin-bottom: 30px; max-width: 600px; margin-left: auto; margin-right: auto; }
.btn { display: inline-block; padding: 12px 32px; border-radius: 12px; text-decoration: none; font-weight: 600; }
.btn-primary { background: #6366f1; color: white; }
.product-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 24px; padding: 40px 0; }
.product-card { background: #141414; border-radius: 12px; overflow: hidden; }
.product-card img { width: 100%; height: 250px; object-fit: cover; }
.product-card h3 { padding: 16px 16px 0; font-size: 1rem; }
.product-card .price { display: block; padding: 8px 16px 16px; color: #6366f1; font-weight: 600; }
.site-footer { text-align: center; padding: 40px 0; border-top: 1px solid rgba(255,255,255,0.1); margin-top: 60px; }
.featured-products h2 { text-align: center; font-size: 2rem; margin: 60px 0 20px; }`;

  return themeFiles;
}

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function writeUint16(view: DataView, offset: number, value: number) {
  view.setUint16(offset, value, true);
}

function writeUint32(view: DataView, offset: number, value: number) {
  view.setUint32(offset, value, true);
}

export function createZipBlob(files: Record<string, string>): Blob {
  const encoder = new TextEncoder();
  const entries = Object.entries(files).map(([name, content]) => ({
    name,
    data: encoder.encode(content),
    crc: 0,
    compressedSize: 0,
    uncompressedSize: 0,
  }));

  let offset = 0;
  const localHeaders: Uint8Array[] = [];
  const centralEntries: Uint8Array[] = [];
  const nameBytes: Uint8Array[] = [];

  for (const entry of entries) {
    entry.crc = crc32(entry.data);
    entry.uncompressedSize = entry.data.length;
    entry.compressedSize = entry.data.length;

    const nameBuf = encoder.encode(`shopify/${entry.name}`);
    nameBytes.push(nameBuf);

    const localSize = 30 + nameBuf.length;
    const local = new Uint8Array(localSize);
    const view = new DataView(local.buffer);
    view.setUint32(0, 0x04034b50, true);
    writeUint16(view, 4, 20);
    writeUint16(view, 6, 0);
    writeUint16(view, 8, 0);
    writeUint16(view, 10, 0);
    writeUint16(view, 12, 0);
    writeUint32(view, 14, entry.crc);
    writeUint32(view, 18, entry.compressedSize);
    writeUint32(view, 22, entry.uncompressedSize);
    writeUint16(view, 26, nameBuf.length);
    writeUint16(view, 28, 0);
    local.set(nameBuf, 30);
    localHeaders.push(local);

    const centralSize = 46 + nameBuf.length;
    const central = new Uint8Array(centralSize);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    writeUint16(cv, 4, 20);
    writeUint16(cv, 6, 20);
    writeUint16(cv, 8, 0);
    writeUint16(cv, 10, 0);
    writeUint16(cv, 12, 0);
    writeUint16(cv, 14, 0);
    writeUint32(cv, 16, entry.crc);
    writeUint32(cv, 20, entry.compressedSize);
    writeUint32(cv, 24, entry.uncompressedSize);
    writeUint16(cv, 28, nameBuf.length);
    writeUint16(cv, 30, 0);
    writeUint16(cv, 32, 0);
    writeUint16(cv, 34, 0);
    writeUint16(cv, 36, 0);
    writeUint32(cv, 38, offset);
    writeUint32(cv, 42, 0);
    central.set(nameBuf, 46);
    centralEntries.push(central);

    offset += localSize + entry.data.length;
  }

  const centralDirOffset = offset;
  const centralDirData = new Uint8Array(
    centralEntries.reduce((sum, e) => sum + e.length, 0),
  );
  let pos = 0;
  for (const entry of centralEntries) {
    centralDirData.set(entry, pos);
    pos += entry.length;
  }

  const eocdSize = 22;
  const totalEntries = entries.length;
  const centralDirSize = centralDirData.length;
  const eocd = new Uint8Array(eocdSize);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  writeUint16(ev, 4, 0);
  writeUint16(ev, 6, 0);
  writeUint16(ev, 8, totalEntries);
  writeUint16(ev, 10, totalEntries);
  writeUint32(ev, 12, centralDirSize);
  writeUint32(ev, 16, centralDirOffset);
  writeUint16(ev, 20, 0);

  const parts: BlobPart[] = [];
  for (let i = 0; i < entries.length; i++) {
    parts.push(localHeaders[i].buffer as ArrayBuffer);
    parts.push(entries[i].data.buffer as ArrayBuffer);
  }
  parts.push(centralDirData.buffer as ArrayBuffer);
  parts.push(eocd.buffer as ArrayBuffer);

  return new Blob(parts, { type: "application/zip" });
}

export function downloadAsFile(content: string, filename: string, mimeType = "text/csv") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
