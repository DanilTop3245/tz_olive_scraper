import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';

let availability = null;

const browser = await chromium.launch({
    headless: false,
});

const page = await browser.newPage();

await page.goto(
    'https://us-store.msi.com/Motherboards/Intel-Platform-Motherboard/INTEL-Z890/MAG-Z890-TOMAHAWK-WIFI',
);

const url = page.url();

const title = await page.locator('h2.crop-text-2').textContent();

const description = await page.locator('h2.crop-text-2 + div p').textContent();

const priceText = await page.locator('#prices-new').textContent();

const price = Number(priceText.replace('$', '').trim());

const sale_price = null;

const pageTitle = await page.title();

const brand = pageTitle.startsWith('MSI') ? 'MSI' : null;

const availabilityText = await page
    .locator('#prices-wrapper span')
    .nth(1)
    .textContent();

const itemId = await page
    .locator('input[name="product_id"]')
    .getAttribute('value');

const ratingText = await page
    .locator('#average-rating-info')
    .first()
    .textContent();

if (availabilityText.includes('In Stock')) {
    availability = 'in_stock';
} else if (availabilityText.includes('Out')) {
    availability = 'out_of_stock';
} else if (availabilityText.includes('Pre')) {
    availability = 'pre_order';
}


let star_rating = null;
let review_count = null;

if (ratingText) {
    const match = ratingText.match(/(\d+(?:\.\d+)?)\s*\((\d+)\)/);

    if (match) {
        star_rating = parseFloat(match[1]);
        review_count = parseInt(match[2], 10);
    }
}

const specs = [];

const rows = await page.locator('table tbody tr').all();

for (const row of rows) {
    const name = await row.locator('th').textContent();
    const value = await row.locator('td').textContent();

    specs.push({
        name: name.trim(),
        value: value.replace(/\s+/g, ' ').trim()
    });
}

const categoryLinks = await page.locator('ol.breadcrumb li a').allTextContents();

const product_category = categoryLinks
    .slice(1) 
    .join(' > ');

const category_tree = [];

const items = await page.locator('ol.breadcrumb li').all();

for (const item of items) {
    const link = item.locator('a');

    if (await link.count()) {
        const name = (await link.textContent()).trim();

        if (name === 'Home') continue;

        const url = await link.getAttribute('href');

        category_tree.push({
            name,
            url
        });
    }
}

const image_url = await page.locator('#imagePopup').getAttribute('src');

const additional_image_urls = await page
    .locator('img.product-detail-thumb-bto')
    .evaluateAll(images => {
        const urls = images.map(img => img.getAttribute('popup_img'));

        return [...new Set(urls)];
    });

const mpn = specs.find(
    spec => spec.name === 'Manufacturer Number'
)?.value ?? null;



const product = {
    url,
    item_id: itemId,
    title: title?.trim() ?? null,
    brand,
    description: description?.trim() ?? null,
    price,
    sale_price,
    availability,

    product_category,
    category_tree,

    image_url,
    additional_image_urls,

    specs,

    star_rating,
    review_count,

    gtin: null,
    mpn,

    scraped_at: new Date().toISOString()
};


const outputDir = path.join(process.cwd(), 'output');

if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir);
}

fs.writeFileSync(
    path.join(outputDir, 'product.json'),
    JSON.stringify(product, null, 2),
    'utf8'
);

console.log('Файл output/product.json успешно создан!');

await browser.close();