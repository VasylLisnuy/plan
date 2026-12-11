// ====== НАЛАШТУВАННЯ ======
// Питання на першому екрані і правильні відповіді (можна кілька варіантів).
const QUESTION = "Як я тебе постійно називаю?";
const ANSWERS = ["кот", "кіт", "котик", "кот ♡"];
const MUSIC_VOLUME = 0.15;      // тихо: від 0 до 1
// Посилання з Formspree (виглядає як https://formspree.io/f/xxxxxxx).
// Сюди приходитимуть її відповіді, тобі на пошту.
const FORMSPREE_URL = "https://formspree.io/f/xvkrkrlq";
// ==========================

const STORAGE_KEY = "datePlan";
const $ = (id) => document.getElementById(id);

const screens = ["screen-question", "screen-place", "screen-details", "screen-final"];
const dots = document.querySelectorAll(".dot");

let plan = load() || { place: "", mapLink: "", date: "", time: "19:00", styles: [], wish: "" };

function load() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)); } catch (e) { return null; }
}
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(plan)); } catch (e) {}
}

function show(index) {
  screens.forEach((id, i) => $(id).classList.toggle("active", i === index));
  dots.forEach((d, i) => d.classList.toggle("active", i <= index));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ---------- Музика ----------
const music = $("bgMusic");
const musicBtn = $("musicBtn");
music.volume = MUSIC_VOLUME;

function playMusic() {
  music.play().then(() => musicBtn.classList.add("playing")).catch(() => {});
}
musicBtn.addEventListener("click", () => {
  if (music.paused) playMusic();
  else { music.pause(); musicBtn.classList.remove("playing"); }
});
// ---------- 0. Котик ----------
// Натискання на котика вмикає трек і відкриває питання
$("catBtn").addEventListener("click", () => {
  playMusic();
  $("catBtn").classList.add("tapped");
  setTimeout(() => {
    $("screen-intro").classList.remove("active");
    $("progress").classList.remove("hidden");
    show(0);
  }, 600);
});

// ---------- 1. Питання ----------
$("questionText").textContent = QUESTION;

const normalize = (s) => s.toLowerCase().replace(/[’'`ʼ.,!?]/g, "").replace(/\s+/g, " ").trim();

$("questionForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const value = normalize($("answerInput").value);
  const ok = ANSWERS.some((a) => normalize(a) === value);
  const msg = $("questionMsg");

  if (ok) {
    msg.textContent = "Правильно ♡";
    msg.className = "msg ok";
    playMusic();
    setTimeout(() => show(1), 700);
  } else {
    msg.textContent = "Не те… подумай ще трохи";
    msg.className = "msg";
    const card = $("questionForm");
    card.classList.remove("shake");
    void card.offsetWidth;
    card.classList.add("shake");
  }
});

// ---------- 2. Місце ----------
function parsePlace(input) {
  const text = input.trim();
  if (!text) return null;

  if (/^https?:\/\//i.test(text)) {
    let query = "";
    const coords = text.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    const placeName = text.match(/\/place\/([^/@?]+)/);
    try {
      const url = new URL(text);
      query = url.searchParams.get("q") || url.searchParams.get("query") || "";
    } catch (e) {}

    if (placeName) query = decodeURIComponent(placeName[1].replace(/\+/g, " "));
    else if (!query && coords) query = coords[1] + "," + coords[2];

    // Короткі посилання (maps.app.goo.gl) не розгортаються в браузері — зберігаємо як є
    return { name: query || "Місце з Google Карт", query: query, link: text };
  }

  return {
    name: text,
    query: text,
    link: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(text),
  };
}

function showMap(query) {
  $("mapFrame").src = "https://maps.google.com/maps?q=" + encodeURIComponent(query || "Київ") + "&z=15&output=embed";
}

function applyPlace() {
  const parsed = parsePlace($("placeInput").value);
  const msg = $("placeMsg");
  if (!parsed) {
    msg.textContent = "Встав посилання або напиши назву місця";
    msg.className = "msg";
    return false;
  }
  plan.place = parsed.name;
  plan.mapLink = parsed.link;
  save();
  if (parsed.query) {
    showMap(parsed.query);
    msg.textContent = "Збережено: " + parsed.name;
  } else {
    msg.textContent = "Посилання збережено (коротке посилання не показується в превʼю, але відкриється з підсумку)";
  }
  msg.className = "msg ok";
  return true;
}

$("placeSearch").addEventListener("click", applyPlace);
$("placeInput").addEventListener("keydown", (e) => {
  if (e.key === "Enter") applyPlace();
});
$("placeNext").addEventListener("click", () => {
  if ($("placeInput").value.trim() && $("placeInput").value.trim() !== plan.mapLink && parsePlace($("placeInput").value).name !== plan.place) {
    if (!applyPlace()) return;
  }
  if (!plan.place) {
    if (!applyPlace()) return;
  }
  show(2);
});

// ---------- 3. Деталі ----------
const today = new Date().toISOString().split("T")[0];
$("dateInput").min = today;

document.querySelectorAll("#styleChips .chip").forEach((chip) => {
  chip.addEventListener("click", () => {
    chip.classList.toggle("selected");
    plan.styles = [...document.querySelectorAll("#styleChips .chip.selected")].map((c) => c.textContent);
    save();
  });
});

$("detailsBack").addEventListener("click", () => show(1));
$("detailsNext").addEventListener("click", () => {
  const date = $("dateInput").value;
  const time = $("timeInput").value;
  if (!date || !time) {
    $("detailsMsg").textContent = "Обери дату й час";
    return;
  }
  plan.date = date;
  plan.time = time;
  plan.wish = $("wishInput").value.trim();
  save();
  renderSummary();
  sendPlan();
  show(3);
});

// ---------- Надсилання відповідей тобі на пошту ----------
function sendPlan() {
  if (!FORMSPREE_URL) return;
  fetch(FORMSPREE_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      _subject: "Відповіді на побачення ♡",
      "Місце": plan.place,
      "Посилання на карту": plan.mapLink,
      "Дата": plan.date,
      "Час": plan.time,
      "Стиль одягу": plan.styles.length ? plan.styles.join(", ") : "Без побажань",
      "Побажання": plan.wish || "—",
    }),
  }).catch(() => {});
}

// ---------- 4. Підсумок ----------
function renderSummary() {
  $("sumPlace").textContent = plan.place || "—";
  $("sumDate").textContent = plan.date
    ? new Date(plan.date + "T00:00").toLocaleDateString("uk-UA", { weekday: "long", day: "numeric", month: "long", year: "numeric" })
    : "—";
  $("sumTime").textContent = plan.time || "—";
  $("sumStyle").textContent = plan.styles.length ? plan.styles.join(", ") : "Без побажань";
  $("sumWish").textContent = plan.wish || "—";
  $("sumMapLink").href = plan.mapLink || "#";
  $("sumMapLink").style.display = plan.mapLink ? "inline" : "none";
}

$("editBtn").addEventListener("click", () => show(1));

// ---------- Відновлення збереженого ----------
function restore() {
  if (plan.mapLink) $("placeInput").value = plan.mapLink.includes("api=1&query=") ? plan.place : plan.mapLink;
  const parsed = plan.mapLink ? parsePlace($("placeInput").value) : null;
  showMap(parsed && parsed.query ? parsed.query : "Київ");
  if (plan.date) $("dateInput").value = plan.date;
  if (plan.time) $("timeInput").value = plan.time;
  $("wishInput").value = plan.wish || "";
  document.querySelectorAll("#styleChips .chip").forEach((c) => {
    if (plan.styles.includes(c.textContent)) c.classList.add("selected");
  });
}
restore();
