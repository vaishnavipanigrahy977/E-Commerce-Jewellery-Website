const productId = new URLSearchParams(window.location.search).get("product");
const product = window.ORELIA_PRODUCTS?.find((item) => item.id === productId);
const viewer = document.getElementById("viewer");
const errorMessage = document.getElementById("viewer-error");

if (!product || !product.model?.uid || !product.model?.url) {
  viewer.hidden = true;
  errorMessage.hidden = false;
} else {
  const model = product.model;
  const modelFrame = document.getElementById("sketchfab-viewer");
  const modelTitle = document.getElementById("model-title-link");
  const modelCreator = document.getElementById("model-creator-link");
  const modelLicense = document.getElementById("model-license");
  const sketchfabLink = document.getElementById("sketchfab-link");

  document.title = `${product.name} · ORELIA 3D Viewer`;
  document.getElementById("product-name").textContent = product.name;
  document.getElementById("product-price").textContent = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(product.price);
  document.getElementById("product-description").textContent =
    `${product.materials}. Explore a related 3D model in the interactive Sketchfab viewer.`;

  modelTitle.href = model.url;
  modelTitle.textContent = model.title;
  modelCreator.href = model.url;
  modelCreator.textContent = model.creator;
  if (model.license === "CC BY 4.0") {
    modelLicense.innerHTML = '<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>';
  } else {
    modelLicense.textContent = model.license;
  }
  sketchfabLink.href = model.url;
  modelFrame.title = `${model.title} by ${model.creator} — interactive 3D model`;
  modelFrame.src = `https://sketchfab.com/models/${encodeURIComponent(model.uid)}/embed?autostart=1&preload=1&ui_theme=light&ui_infos=0&ui_controls=1&ui_watermark=1`;
}

document.getElementById("close-viewer").addEventListener("click", () => {
  window.close();
});
