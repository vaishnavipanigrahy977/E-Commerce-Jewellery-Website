const products = window.ORELIA_PRODUCTS;
const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}[character]));
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const splash = document.querySelector("#orelia-splash");
const splashProgress = document.querySelector("#splash-progress-bar");
const splashEnter = document.querySelector("#splash-enter");
const splashSkip = document.querySelector("#splash-skip");
let splashDismissed = false;

function dismissSplash() {
  if (!splash || splashDismissed) return;
  splashDismissed = true;
  splash.classList.add("is-leaving");
  document.body.classList.remove("splash-open");
  try { sessionStorage.setItem("orelia-splash-seen", "true"); } catch (error) {}
  window.setTimeout(() => {
    splash.hidden = true;
    document.querySelector(".site-header")?.focus?.();
  }, reducedMotion ? 20 : 820);
}

if (splash) {
  let splashSeen = false;
  try { splashSeen = sessionStorage.getItem("orelia-splash-seen") === "true"; } catch (error) {}
  if (splashSeen) {
    splash.hidden = true;
  } else {
    document.body.classList.add("splash-open");
    const splashVideo = document.querySelector("#orelia-splash-video");
    if (splashVideo) {
      splashVideo.addEventListener("timeupdate", () => {
        if (!splashVideo.duration) return;
        const progress = Math.min(100, (splashVideo.currentTime / splashVideo.duration) * 100);
        if (splashProgress) splashProgress.style.width = `${progress}%`;
      });
      splashVideo.addEventListener("ended", dismissSplash, { once: true });
      splashVideo.addEventListener("error", dismissSplash, { once: true });
      const playAttempt = splashVideo.play();
      if (playAttempt && typeof playAttempt.catch === "function") {
        playAttempt.catch(dismissSplash);
      }
    }
  }
  splashEnter?.addEventListener("click", dismissSplash);
  splashSkip?.addEventListener("click", dismissSplash);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !splashDismissed && !splash.hidden) dismissSplash();
  });
}

document.querySelector(".product-grid").innerHTML = products.map((product) => `
  <article class="product-card reveal" data-category="${escapeHtml(product.category)}" data-id="${escapeHtml(product.id)}" data-name="${escapeHtml(product.name)}" data-price="${product.price}">
    <div class="product-image">
      <img src="${escapeHtml(product.image)}" alt="${escapeHtml(`${product.name} · ${product.materials}`)}" loading="lazy">
      <a class="product-view" href="product-viewer.html?product=${encodeURIComponent(product.id)}" target="_blank" rel="noopener" aria-label="Open a 3D view of ${escapeHtml(product.name)}"><span>View in 3D</span></a>
      <span class="product-tag">${escapeHtml(product.tag)}</span>
      <button class="heart-button" type="button" aria-label="Add ${escapeHtml(product.name)} to wishlist" aria-pressed="false">♡</button>
      <button class="quick-add" type="button">Add to bag — $${product.price.toLocaleString("en-US")}</button>
    </div>
    <div class="product-info"><div><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.materials)}</p></div><span>$${product.price.toLocaleString("en-US")}</span></div>
  </article>
`).join("");

const bag = [];
const wishlist = new Set();
const toast = document.querySelector(".toast");
const drawer = document.querySelector(".side-drawer");
const backdrop = document.querySelector(".drawer-backdrop");
const drawerItems = document.querySelector(".drawer-items");
let drawerMode = "bag";
let toastTimeout;
let lastFocusedElement;
let quizAnswers = [];
let quizProduct = products[0];
let giftProduct = products[0];

function announce(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("is-visible"), 2600);
}

function updateCounts() {
  document.querySelector(".bag-count").textContent = bag.reduce((count, item) => count + item.quantity, 0);
  document.querySelector(".bag-count").setAttribute("aria-label", `${bag.reduce((count, item) => count + item.quantity, 0)} items in bag`);
  document.querySelector(".wishlist-count").textContent = wishlist.size;
  document.querySelector(".wishlist-count").setAttribute("aria-label", `${wishlist.size} saved pieces`);
}

function addToBag(product) {
  const found = bag.find((item) => item.id === product.id);
  if (found) found.quantity += 1;
  else bag.push({ ...product, quantity: 1 });
  updateCounts();
  renderDrawer();
  announce(`${product.name} added to your bag.`);
}

function renderDrawer() {
  const isWishlist = drawerMode === "wishlist";
  const list = isWishlist
    ? products.filter((product) => wishlist.has(product.id)).map((product) => ({ ...product, quantity: 1 }))
    : bag;
  document.querySelector("#drawer-title").textContent = isWishlist ? "Your wishlist" : "Your bag";
  drawerItems.innerHTML = list.map((item) => `
    <article class="drawer-item">
      <img src="${item.image}" alt="">
      <div><h3>${item.name}</h3><p>${isWishlist ? "Saved for later" : `Quantity: ${item.quantity}`}</p><button type="button" data-remove="${item.id}">${isWishlist ? "Remove from wishlist" : "Remove"}</button></div>
      <span>$${item.price.toLocaleString("en-US")}</span>
    </article>`).join("");
  const empty = document.querySelector(".drawer-empty");
  const wishlistEmpty = document.querySelector(".wishlist-empty-message");
  const total = document.querySelector(".drawer-total");
  empty.hidden = isWishlist || list.length > 0;
  wishlistEmpty.hidden = !isWishlist || list.length > 0;
  total.hidden = isWishlist || bag.length === 0;
  document.querySelector(".subtotal").textContent = `$${bag.reduce((sum, item) => sum + item.price * item.quantity, 0).toLocaleString("en-US")}`;
  document.querySelector(".checkout-note").textContent = "";
}

function openDrawer(mode) {
  drawerMode = mode;
  lastFocusedElement = document.activeElement;
  renderDrawer();
  drawer.inert = false;
  drawer.setAttribute("aria-hidden", "false");
  drawer.classList.add("is-open");
  backdrop.hidden = false;
  document.body.classList.add("drawer-open");
  document.querySelector(".drawer-close").focus();
}

function closeDrawer() {
  drawer.classList.remove("is-open");
  drawer.setAttribute("aria-hidden", "true");
  drawer.inert = true;
  backdrop.hidden = true;
  document.body.classList.remove("drawer-open");
  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") lastFocusedElement.focus();
}

document.querySelectorAll(".quick-add").forEach((button) => {
  button.addEventListener("click", () => {
    const card = button.closest(".product-card");
    addToBag(products.find((product) => product.id === card.dataset.id));
  });
});

document.querySelectorAll(".product-view").forEach((link) => {
  link.addEventListener("click", (event) => {
    const card = link.closest(".product-card");
    const popup = window.open(
      link.href,
      `orelia-${card.dataset.id}`,
      "popup,width=1040,height=820,resizable=yes,scrollbars=yes",
    );
    if (popup) {
      event.preventDefault();
      popup.focus();
    } else {
      announce("The 360° view is opening in a new tab. Allow pop-ups for a separate window.");
    }
  });
});

document.querySelectorAll(".heart-button").forEach((button) => {
  button.addEventListener("click", () => {
    const card = button.closest(".product-card");
    const id = card.dataset.id;
    if (wishlist.has(id)) {
      wishlist.delete(id);
      button.setAttribute("aria-pressed", "false");
      button.setAttribute("aria-label", `Add ${card.dataset.name} to wishlist`);
      announce(`${card.dataset.name} removed from your wishlist.`);
    } else {
      wishlist.add(id);
      button.setAttribute("aria-pressed", "true");
      button.setAttribute("aria-label", `Remove ${card.dataset.name} from wishlist`);
      announce(`${card.dataset.name} saved to your wishlist.`);
    }
    updateCounts();
    if (drawer.classList.contains("is-open") && drawerMode === "wishlist") renderDrawer();
  });
});

document.querySelector(".bag-open").addEventListener("click", () => openDrawer("bag"));
document.querySelector(".wishlist-open").addEventListener("click", () => openDrawer("wishlist"));
document.querySelector(".drawer-close").addEventListener("click", closeDrawer);
backdrop.addEventListener("click", closeDrawer);
drawerItems.addEventListener("click", (event) => {
  const removeButton = event.target.closest("[data-remove]");
  if (!removeButton) return;
  if (drawerMode === "wishlist") {
    wishlist.delete(removeButton.dataset.remove);
    const card = document.querySelector(`[data-id="${removeButton.dataset.remove}"] .heart-button`);
    card?.setAttribute("aria-pressed", "false");
    card?.setAttribute("aria-label", `Add ${card.closest(".product-card").dataset.name} to wishlist`);
  } else {
    const index = bag.findIndex((item) => item.id === removeButton.dataset.remove);
    if (index >= 0) bag.splice(index, 1);
  }
  updateCounts();
  renderDrawer();
});
document.querySelector(".checkout-button").addEventListener("click", () => {
  document.querySelector(".checkout-note").textContent = "This is a preview — checkout is not connected.";
});

document.querySelectorAll(".filter-chip").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter-chip").forEach((chip) => {
      const active = chip === button;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
    const filter = button.dataset.filter;
    let visible = 0;
    document.querySelectorAll(".product-card").forEach((card) => {
      card.hidden = filter !== "All" && card.dataset.category !== filter;
      if (!card.hidden) visible += 1;
    });
    document.querySelector(".product-empty").hidden = visible > 0;
  });
});

document.querySelectorAll(".collection-card").forEach((card) => {
  card.addEventListener("click", () => {
    const filter = card.dataset.collection;
    const button = document.querySelector(`.filter-chip[data-filter="${filter}"]`);
    button?.click();
  });
});

const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".primary-navigation");
menuToggle.addEventListener("click", () => {
  const expanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!expanded));
  menuToggle.setAttribute("aria-label", expanded ? "Open menu" : "Close menu");
  navigation.classList.toggle("is-open", !expanded);
});
navigation.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
  navigation.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open menu");
}));

const heroSlides = [...document.querySelectorAll(".hero-slide")];
const heroDots = [...document.querySelectorAll(".hero-pagination button")];
let activeHeroSlide = 0;
function showHeroSlide(index) {
  activeHeroSlide = (index + heroSlides.length) % heroSlides.length;
  heroSlides.forEach((slide, slideIndex) => {
    const active = slideIndex === activeHeroSlide;
    slide.classList.toggle("is-active", active);
    slide.setAttribute("aria-hidden", String(!active));
    slide.inert = !active;
    heroDots[slideIndex].classList.toggle("is-active", active);
    if (active) heroDots[slideIndex].setAttribute("aria-current", "true");
    else heroDots[slideIndex].removeAttribute("aria-current");
  });
}
document.querySelector(".hero-previous").addEventListener("click", () => showHeroSlide(activeHeroSlide - 1));
document.querySelector(".hero-next").addEventListener("click", () => showHeroSlide(activeHeroSlide + 1));
heroDots.forEach((button, index) => button.addEventListener("click", () => showHeroSlide(index)));

const collectionGrid = document.querySelector(".collection-grid");
document.querySelector(".collection-previous").addEventListener("click", () => {
  collectionGrid.scrollBy({ left: -collectionGrid.clientWidth * .72, behavior: reducedMotion ? "instant" : "smooth" });
});
document.querySelector(".collection-next").addEventListener("click", () => {
  collectionGrid.scrollBy({ left: collectionGrid.clientWidth * .72, behavior: reducedMotion ? "instant" : "smooth" });
});

if (!reducedMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
  document.querySelectorAll(".product-image").forEach((image) => {
    image.addEventListener("pointermove", (event) => {
      const bounds = image.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      image.style.setProperty("--tilt-x", `${((0.5 - y) * 9).toFixed(2)}deg`);
      image.style.setProperty("--tilt-y", `${((x - 0.5) * 12).toFixed(2)}deg`);
      image.style.setProperty("--shine-x", `${(x * 100).toFixed(1)}%`);
      image.style.setProperty("--shine-y", `${(y * 100).toFixed(1)}%`);
      image.style.setProperty("--shine-opacity", "1");
    });
    image.addEventListener("pointerleave", () => {
      image.style.removeProperty("--tilt-x");
      image.style.removeProperty("--tilt-y");
      image.style.setProperty("--shine-opacity", "0");
    });
  });
}

const quiz = document.querySelector(".quiz-dialog");
let quizStep = 0;
function showQuizStep(step) {
  quizStep = step;
  quiz.querySelectorAll(".quiz-step").forEach((section) => { section.hidden = Number(section.dataset.step) !== step; });
  quiz.querySelector(".quiz-result").hidden = true;
  quiz.querySelector(".quiz-progress span").style.width = `${((step + 1) / 3) * 100}%`;
}
function openDialog(dialog) {
  lastFocusedElement = document.activeElement;
  dialog.showModal();
  document.body.classList.add("dialog-open");
  dialog.querySelector(".dialog-close").focus();
}
function closeDialog(dialog) {
  dialog.close();
  document.body.classList.remove("dialog-open");
  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") lastFocusedElement.focus();
}
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("close", () => document.body.classList.remove("dialog-open"));
});
const searchDialog = document.querySelector(".search-dialog");
const searchInput = document.querySelector("#site-search");
const searchResults = document.querySelector(".search-results");
function renderSearchResults(query) {
  searchResults.replaceChildren();
  const term = query.trim().toLowerCase();
  if (!term) {
    const hint = document.createElement("p");
    hint.textContent = "Search our signature pieces by name or collection.";
    searchResults.append(hint);
    return;
  }
  const matches = products.filter((product) => product.name.toLowerCase().includes(term) || product.category.toLowerCase().startsWith(term));
  if (!matches.length) {
    const empty = document.createElement("p");
    empty.textContent = "No pieces found. Try a collection such as rings or necklaces.";
    searchResults.append(empty);
    return;
  }
  matches.forEach((product) => {
    const result = document.createElement("button");
    result.className = "search-result";
    result.type = "button";
    result.dataset.productId = product.id;
    const name = document.createElement("strong");
    name.textContent = product.name;
    const meta = document.createElement("span");
    meta.textContent = `${product.category} · $${product.price.toLocaleString("en-US")}`;
    result.append(name, meta);
    searchResults.append(result);
  });
}
document.querySelector(".search-open").addEventListener("click", () => {
  renderSearchResults("");
  openDialog(searchDialog);
  searchInput.focus();
});
searchDialog.querySelector(".dialog-close").addEventListener("click", () => closeDialog(searchDialog));
searchDialog.addEventListener("click", (event) => { if (event.target === searchDialog) closeDialog(searchDialog); });
searchInput.addEventListener("input", () => renderSearchResults(searchInput.value));
searchResults.addEventListener("click", (event) => {
  const result = event.target.closest("[data-product-id]");
  if (!result) return;
  const product = products.find((item) => item.id === result.dataset.productId);
  document.querySelector(`.filter-chip[data-filter="${product.category}"]`)?.click();
  closeDialog(searchDialog);
  document.querySelector("#spotlight").scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth" });
});
document.querySelectorAll("[data-open-quiz]").forEach((button) => button.addEventListener("click", () => {
  quizAnswers = [];
  showQuizStep(0);
  openDialog(quiz);
}));
quiz.querySelector(".dialog-close").addEventListener("click", () => closeDialog(quiz));
quiz.addEventListener("click", (event) => { if (event.target === quiz) closeDialog(quiz); });
quiz.querySelectorAll(".quiz-options button").forEach((button) => button.addEventListener("click", () => {
  quizAnswers[quizStep] = button.dataset.answer;
  if (quizStep < 2) {
    showQuizStep(quizStep + 1);
  } else {
    const scores = { Rings: 0, Necklaces: 0, Earrings: 0 };
    const answerScores = [
      { "Quietly classic": { Rings: 2, Necklaces: 1 }, "A little unexpected": { Earrings: 2 }, "Soft and sentimental": { Necklaces: 2, Rings: 1 } },
      { "A favourite every day": { Rings: 2, Necklaces: 1 }, "A little detail for going out": { Earrings: 2 }, "A keepsake with a story": { Necklaces: 2, Rings: 1 } },
      { "Warm gold": { Rings: 1 }, "Something luminous": { Necklaces: 1, Earrings: 1 }, "A mix of both": { Rings: 1, Necklaces: 1, Earrings: 1 } },
    ];
    quizAnswers.forEach((answer, index) => {
      Object.entries(answerScores[index][answer]).forEach(([category, score]) => { scores[category] += score; });
    });
    const category = Object.keys(scores).reduce((best, current) => scores[current] > scores[best] ? current : best, "Rings");
    quizProduct = products.find((product) => product.category === category);
    const productName = quiz.querySelector(".quiz-product-name");
    productName.textContent = quizProduct.name;
    const reason = {
      Rings: "Thoughtful, quietly confident, and made to be with you through it all. A little light to call your own.",
      Necklaces: "A tender little keepsake, close to the heart and made to gather meaning with every wear.",
      Earrings: "A thoughtful detail with just enough unexpected charm to make the everyday feel like your own.",
    }[category];
    quiz.querySelector(".quiz-recommendation").textContent = reason;
    quiz.querySelector(".quiz-result-add").textContent = `Meet your piece — $${quizProduct.price.toLocaleString("en-US")} ↗`;
    quiz.querySelectorAll(".quiz-step").forEach((section) => { section.hidden = true; });
    quiz.querySelector(".quiz-progress").hidden = true;
    quiz.querySelector(".quiz-result").hidden = false;
  }
}));
quiz.querySelector(".quiz-restart").addEventListener("click", () => {
  quiz.querySelector(".quiz-progress").hidden = false;
  showQuizStep(0);
});
quiz.querySelector(".quiz-result-add").addEventListener("click", () => {
  addToBag(quizProduct);
  closeDialog(quiz);
});

const giftDialog = document.querySelector(".gift-dialog");
document.querySelectorAll("[data-open-gift]").forEach((button) => button.addEventListener("click", () => openDialog(giftDialog)));
giftDialog.querySelector(".dialog-close").addEventListener("click", () => closeDialog(giftDialog));
giftDialog.addEventListener("click", (event) => { if (event.target === giftDialog) closeDialog(giftDialog); });
giftDialog.querySelector(".gift-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const person = String(form.get("person")).trim();
  const feeling = String(form.get("feeling"));
  const occasion = String(form.get("occasion")).toLowerCase();
  if (!person) return;
  const giftMatch = {
    "quietly confident": "sol-ring",
    "a little romantic": "little-light",
    "always curious": "soft-arc",
    "beautifully bold": "heirloom-band",
  }[feeling];
  giftProduct = products.find((product) => product.id === giftMatch);
  giftDialog.querySelector(".gift-product-name").textContent = giftProduct.name;
  giftDialog.querySelector(".gift-message").textContent = `${person} sounds ${feeling}. ${giftProduct.name} feels just right${occasion === "just because" ? " — just because" : ` for ${occasion}`}. We’ve even written a little note: “A little light to remind you how loved you are.”`;
  giftDialog.querySelector(".gift-add").textContent = `Add their piece — $${giftProduct.price.toLocaleString("en-US")}`;
  giftDialog.querySelector(".gift-result").hidden = false;
});
giftDialog.querySelector(".gift-add").addEventListener("click", () => {
  addToBag(giftProduct);
  closeDialog(giftDialog);
});

const atelierStage = document.querySelector(".atelier-product");
const atelierRing = document.querySelector(".atelier-ring");
const atelierSelection = document.querySelector(".atelier-selection");
const atelierAdd = document.querySelector(".atelier-add");
const metalChoices = {
  "Yellow gold": { key: "yellow-gold", surcharge: 0, filter: "none" },
  "Rose gold": { key: "rose-gold", surcharge: 35, filter: "sepia(.16) saturate(1.18)" },
  "White gold": { key: "white-gold", surcharge: 40, filter: "grayscale(.4) brightness(1.08)" },
  Platinum: { key: "platinum", surcharge: 110, filter: "grayscale(.68) brightness(1.1)" },
};
const stoneChoices = {
  "White diamond": { key: "diamond", surcharge: 0, color: "#fff1bd" },
  Emerald: { key: "emerald", surcharge: 45, color: "#62b47a" },
  Ruby: { key: "ruby", surcharge: 35, color: "#d6527a" },
  Sapphire: { key: "sapphire", surcharge: 35, color: "#6495ed" },
  Pearl: { key: "pearl", surcharge: 15, color: "#eadcf1" },
};
let selectedMetal = "Yellow gold";
let selectedStone = "White diamond";
function updateAtelier() {
  const metal = metalChoices[selectedMetal];
  const stone = stoneChoices[selectedStone];
  const price = 420 + metal.surcharge + stone.surcharge;
  document.querySelectorAll("[data-metal]").forEach((button) => {
    const active = button.dataset.metal === selectedMetal;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll("[data-stone]").forEach((button) => {
    const active = button.dataset.stone === selectedStone;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  atelierSelection.textContent = `14k ${selectedMetal} · ${selectedStone}`;
  atelierAdd.firstChild.textContent = `Add your design — $${price.toLocaleString("en-US")} `;
  atelierStage.style.setProperty("--atelier-metal-filter", metal.filter);
  atelierStage.style.setProperty("--atelier-gem-color", stone.color);
}
document.querySelectorAll("[data-metal]").forEach((button) => button.addEventListener("click", () => {
  selectedMetal = button.dataset.metal;
  updateAtelier();
}));
document.querySelectorAll("[data-stone]").forEach((button) => button.addEventListener("click", () => {
  selectedStone = button.dataset.stone;
  updateAtelier();
}));
atelierAdd.addEventListener("click", () => {
  const metal = metalChoices[selectedMetal];
  const stone = stoneChoices[selectedStone];
  const product = {
    id: `atelier-${metal.key}-${stone.key}`,
    name: `ORELIA Atelier Ring — ${selectedMetal} / ${selectedStone}`,
    price: 420 + metal.surcharge + stone.surcharge,
    category: "Rings",
    image: products.find((item) => item.id === "sol-ring").image,
  };
  addToBag(product);
  document.querySelector(".atelier-status").textContent = `Your ${selectedMetal.toLowerCase()} and ${selectedStone.toLowerCase()} design is in your bag.`;
});
document.querySelector(".atelier-rotate").addEventListener("click", () => {
  const status = document.querySelector(".atelier-status");
  if (reducedMotion) {
    status.textContent = "The rotation preview is off while reduced motion is enabled.";
    return;
  }
  atelierStage.classList.remove("is-spinning");
  void atelierStage.offsetWidth;
  atelierStage.classList.add("is-spinning");
  status.textContent = "A full turn of your piece, just as you imagined it.";
  window.setTimeout(() => atelierStage.classList.remove("is-spinning"), 1200);
});
updateAtelier();

document.querySelectorAll(".mood-save").forEach((button) => button.addEventListener("click", () => {
  const saved = button.getAttribute("aria-pressed") !== "true";
  button.setAttribute("aria-pressed", String(saved));
  button.textContent = saved ? "✓" : "＋";
  const caption = button.closest("figure").querySelector("figcaption").textContent;
  document.querySelector(".mood-status").textContent = saved ? `Saved “${caption}” to your moodboard.` : `Removed “${caption}” from your moodboard.`;
}));

const studyContent = {
  cut: {
    kicker: "01 · The stone",
    title: "Light, considered.",
    copy: "A measured facet arrangement lets each plane catch the room differently, turning a quiet stone into a changing portrait of light.",
  },
  setting: {
    kicker: "02 · The setting",
    title: "Held with intention.",
    copy: "Fine claws are shaped to secure the stone while keeping the setting visually open, expressive, and comfortable against the skin.",
  },
  polish: {
    kicker: "03 · The finish",
    title: "Soft where it matters.",
    copy: "Hand finishing brings a quiet glow to the outer form and a smooth, considered feel to every edge.",
  },
};
document.querySelectorAll("[data-study]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-study]").forEach((item) => item.classList.toggle("is-active", item === button));
    const content = studyContent[button.dataset.study];
    document.querySelector("#study-kicker").textContent = content.kicker;
    document.querySelector("#study-title").textContent = content.title;
    document.querySelector("#study-copy").textContent = content.copy;
  });
});

const purityContent = {
  "14k": { percent: "58.5%", title: "Everyday endurance", copy: "A balanced blend with enduring strength, suited to frequent wear and fine stone settings.", degrees: "210deg" },
  "18k": { percent: "75%", title: "Deep warm richness", copy: "A higher pure-gold proportion gives a warmer depth of colour while retaining strength for lifetime pieces.", degrees: "270deg" },
  "22k": { percent: "91.6%", title: "Pure-gold radiance", copy: "The richest gold expression, traditionally reserved for heritage forms and special ceremonial jewellery.", degrees: "330deg" },
};
document.querySelectorAll("[data-purity]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-purity]").forEach((item) => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-selected", String(active));
    });
    const content = purityContent[button.dataset.purity];
    document.querySelector("#purity-percent").textContent = content.percent;
    document.querySelector("#purity-title").textContent = content.title;
    document.querySelector("#purity-copy").textContent = content.copy;
    document.querySelector("#purity-ring").style.setProperty("--purity-value", content.degrees);
  });
});

const discoveryOrder = [products[0], products[2], products[4], products[6], products[9], products[11]];
let discoveryIndex = 0;
function renderDiscoveryCard() {
  const product = discoveryOrder[discoveryIndex % discoveryOrder.length];
  const stack = document.querySelector("#discovery-stack");
  stack.innerHTML = `
    <article class="discovery-card">
      <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}">
      <div class="discovery-card-info"><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.category)} · $${product.price.toLocaleString("en-US")}</p></div>
    </article>`;
}
document.querySelector("#discovery-next").addEventListener("click", () => {
  const card = document.querySelector(".discovery-card");
  if (card) card.classList.add("is-leaving");
  document.querySelector(".discovery-status").textContent = "A little more room for discovery.";
  window.setTimeout(() => {
    discoveryIndex = (discoveryIndex + 1) % discoveryOrder.length;
    renderDiscoveryCard();
  }, reducedMotion ? 0 : 320);
});
document.querySelector("#discovery-save").addEventListener("click", () => {
  const product = discoveryOrder[discoveryIndex % discoveryOrder.length];
  if (!wishlist.has(product.id)) {
    wishlist.add(product.id);
    updateCounts();
  }
  document.querySelector(".discovery-status").textContent = `${product.name} has been kept in your wishlist.`;
  document.querySelector(".wishlist-count").setAttribute("aria-label", `${wishlist.size} saved pieces`);
});
renderDiscoveryCard();

const makingContent = [
  { kicker: "Chapter 01", title: "It begins with a line.", copy: "The silhouette is drawn around one feeling: how the piece should sit, catch light, and become part of a person’s rhythm." },
  { kicker: "Chapter 02", title: "A form finds its balance.", copy: "Proportion is shaped slowly, with room for comfort and a profile that feels beautiful from every angle." },
  { kicker: "Chapter 03", title: "The stone becomes a centre.", copy: "The setting is made around the stone, supporting every edge while allowing the material to remain luminous." },
  { kicker: "Chapter 04", title: "Light reveals the hand.", copy: "Polishing refines the final surface, revealing a glow that is intentional rather than merely decorative." },
];
document.querySelectorAll("[data-making]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-making]").forEach((item) => item.classList.toggle("is-active", item === button));
    const content = makingContent[Number(button.dataset.making)];
    document.querySelector("#making-kicker").textContent = content.kicker;
    document.querySelector("#making-detail-title").textContent = content.title;
    document.querySelector("#making-detail-copy").textContent = content.copy;
  });
});

document.querySelector("#salon-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!event.currentTarget.reportValidity()) return;
  const form = new FormData(event.currentTarget);
  const name = String(form.get("name")).trim();
  const interest = String(form.get("interest"));
  const time = String(form.get("time"));
  document.querySelector(".salon-status").textContent = `Thank you, ${name}. Your ${interest.toLowerCase()} request is noted for ${time.toLowerCase()}.`;
  event.currentTarget.reset();
});

const newsletterForm = document.querySelector(".newsletter-form");
newsletterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!newsletterForm.reportValidity()) return;
  const email = new FormData(newsletterForm).get("email");
  document.querySelector(".newsletter-status").textContent = `Thank you — a little note will find its way to ${email}.`;
  newsletterForm.reset();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && drawer.classList.contains("is-open")) closeDrawer();
});
const header = document.querySelector(".site-header");
window.addEventListener("scroll", () => header.classList.toggle("is-scrolled", window.scrollY > 10), { passive: true });

if ("IntersectionObserver" in window && !reducedMotion) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1 });
  document.querySelectorAll(".reveal").forEach((element) => revealObserver.observe(element));
} else {
  document.querySelectorAll(".reveal").forEach((element) => element.classList.add("is-visible"));
}
