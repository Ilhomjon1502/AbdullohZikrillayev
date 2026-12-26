// ---------- 1. Kunduzgi / tungi rejim ----------
// Bu qism sahifa chizilishidan oldin ishlaydi, shuning uchun ekran "miltillamaydi"
const root = document.documentElement;

function getSavedTheme() {
  try { return localStorage.getItem("theme"); } catch (e) { return null; }
}
function saveTheme(theme) {
  try { localStorage.setItem("theme", theme); } catch (e) {}
}

root.setAttribute("data-theme", getSavedTheme() || "dark");

// ---------- 2. Parol testi ----------
// Hech narsa internetga yuborilmaydi: hisob faqat shu yerda bajariladi.

// Hujumchilar birinchi bo'lib sinaydigan so'zlar
const COMMON_WORDS = [
  "password", "parol", "qwerty", "admin", "welcome", "login", "iloveyou", "salom", "sevgi", "telegram",
  "instagram", "google", "samsung", "iphone", "football", "futbol", "dragon", "monkey", "master", "codial",
  "uzbekistan", "ozbekiston", "toshkent", "tashkent", "samarqand", "buxoro", "fargona", "andijon", "namangan",
  "abdulloh", "zikrillayev", "muhammad", "ali", "aziz", "sardor", "jasur", "bobur", "sherzod", "malika", "madina",
];
const SEQUENCES = ["01234567890", "abcdefghijklmnopqrstuvwxyz", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
const GUESSES_PER_SECOND = 1e10;

// P@r0l kabi almashtirishlar parolni kuchli qilmaydi, shuning uchun ularni qaytarib o'qiymiz
function normalize(text) {
  const swaps = { "@": "a", "4": "a", "0": "o", "3": "e", "$": "s", "5": "s", "!": "i", "1": "i" };
  return text.toLowerCase().replace(/[@403$5!1]/g, ch => swaps[ch]);
}

// Matn boshidagi ketma-ketlik uzunligi: "1234ab" -> 4, "dcba" -> 4
function sequenceLength(text) {
  let best = 0;
  for (const line of SEQUENCES) {
    for (const row of [line, [...line].reverse().join("")]) {
      let n = 0;
      while (n < text.length && row.includes(text.slice(0, n + 1))) n++;
      best = Math.max(best, n);
    }
  }
  return best;
}

function analyzePassword(password) {
  const lower = password.toLowerCase();
  const plain = normalize(password);

  const has = {
    lower: /\p{Ll}/u.test(password),
    upper: /\p{Lu}/u.test(password),
    digit: /\d/.test(password),
    symbol: /[^\p{L}\d]/u.test(password),
  };
  const alphabet = (has.lower ? 26 : 0) + (has.upper ? 26 : 0) + (has.digit ? 10 : 0) + (has.symbol ? 33 : 0);
  const bitsPerChar = Math.log2(alphabet || 1);

  // Parolni boshidan o'qib chiqamiz: oson bo'lak kam "bit" beradi, tasodifiy belgi ko'p beradi
  let bits = 0;
  let easyParts = 0;
  let i = 0;
  while (i < password.length) {
    const rest = lower.slice(i);
    const word = COMMON_WORDS
      .filter(w => rest.startsWith(w) || plain.slice(i).startsWith(w))
      .sort((a, b) => b.length - a.length)[0];
    const sequence = sequenceLength(rest);
    const repeat = rest.match(/^(.)\1*/su)[0].length;
    const year = /^(19|20)\d\d/.test(rest);

    // Unlisi bor harflar to'plami lug'atdagi so'zga o'xshaydi: uni harflab emas, so'z qilib sinashadi
    const letters = password.slice(i).match(/^\p{L}\p{Ll}{2,}/u)?.[0] || "";
    const wordLike = /[aeiouаеёиоуўыэюя]/i.test(letters);

    let size = 1;
    let cost = bitsPerChar;
    if (wordLike) { size = letters.length; cost = 14 + 3 * Math.max(0, size - 8); }
    if (word) { size = word.length; cost = 8; }
    if (year) { size = 4; cost = 7; }
    if (sequence >= 4 && sequence > size) { size = sequence; cost = 6; }
    if (repeat >= 3 && repeat > size) { size = repeat; cost = 6; }

    if (word || year || sequence >= 4 || repeat >= 3) easyParts++;
    bits += Math.min(cost, size * bitsPerChar);
    i += size;
  }

  const seconds = 2 ** bits / 2 / GUESSES_PER_SECOND;
  const level = !password ? 0 : bits < 40 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4;
  return {
    bits, seconds, level,
    checks: {
      length: password.length >= 12,
      cases: has.lower && has.upper,
      mixed: has.digit && has.symbol,
      patterns: password.length > 0 && easyParts === 0,
    },
  };
}

// Soniyani o'qiladigan so'zga aylantirish
function formatTime(seconds) {
  if (seconds < 1) return "bir zumda";
  const year = 31557600;
  const units = [
    [year * 1e9, null], [year * 1e6, "million yil"], [year * 1e3, "ming yil"], [year, "yil"],
    [2629800, "oy"], [86400, "kun"], [3600, "soat"], [60, "daqiqa"], [1, "soniya"],
  ];
  const [size, name] = units.find(([unit]) => seconds >= unit);
  return name ? Math.floor(seconds / size) + " " + name : "milliard yildan ko'p";
}

// ---------- 3. Sahifa tayyor bo'lgandan keyin ----------
document.addEventListener("DOMContentLoaded", () => {
  const $ = id => document.getElementById(id);

  $("themeToggle").addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    saveTheme(next);
  });

  const LEVEL_NAMES = ["Parol yozing", "Zaif", "O'rtacha", "Kuchli", "Juda kuchli"];
  function showResult() {
    const result = analyzePassword($("sinov").value);
    $("vaqt").textContent = result.level ? formatTime(result.seconds) : "—";
    $("daraja").textContent = LEVEL_NAMES[result.level];
    $("olchov").dataset.level = result.level;
    document.querySelectorAll("#shartlar li").forEach(li => {
      li.classList.toggle("ok", result.checks[li.dataset.check]);
    });
  }
  $("sinov").addEventListener("input", showResult);
  document.querySelectorAll(".samples button").forEach(button => {
    button.addEventListener("click", () => {
      $("sinov").value = button.textContent;
      showResult();
    });
  });
  showResult();

  // Footerdagi yil
  $("year").textContent = new Date().getFullYear();

  // Menyuda qaysi bo'limda turganini belgilash
  const links = [...document.querySelectorAll('.nav-links a[href^="#"]')];
  const sections = links.map(link => document.querySelector(link.getAttribute("href")));
  function markActive() {
    const y = window.scrollY + 120;
    sections.forEach((section, i) => {
      const active = section.offsetTop <= y && section.offsetTop + section.offsetHeight > y;
      links[i].classList.toggle("active", active);
    });
  }
  window.addEventListener("scroll", markActive, { passive: true });
  markActive();
});
