
document.addEventListener("DOMContentLoaded", () => {

// =====================================
// اتصال به Appwrite
// =====================================

const PROJECT_ID = "6b2d4b4c001e30abbe71";
const DATABASE_ID = "6b2d4d1100101560ee8e";
const ENDPOINT = "https://fra.cloud.appwrite.io/v1";

const DIARY_TABLE = "love_diary";
const MESSAGES_TABLE = "love_messages";
const WHEEL_TABLE = "love_wheel";
const GALLERY_BUCKET = "love_gallery";

const RAYEH_ID = "6b2e0d8600089eee0bec";
const HOJJAT_ID = "6b2e0d710011dd407d3e";

const client = new Appwrite.Client()
  .setEndpoint(ENDPOINT)
  .setProject(PROJECT_ID);

const account = new Appwrite.Account(client);
const tablesDB = new Appwrite.TablesDB(client);
const storage = new Appwrite.Storage(client);

let currentUser = null;
let currentName = "";
let partnerId = "";
let partnerName = "";
let wheelBusy = false;
let hasSpunToday = false;

const $ = id => document.getElementById(id);


// =====================================
// پیام‌های اتاق آشتی
// =====================================

const sorryMessages = [
"می‌دونم گاهی ناراحتت می‌کنم...\nاما هیچ چیزی برام مهم‌تر از لبخند تو نیست.\nبیا دوباره کنار هم آروم بشیم. ❤️",
"حتی وقتی از هم دلخوریم...\nبازم دلم پیش توئه و دوستت دارم.\nنمی‌خوام ناراحتی بینمون بمونه. 🥺",
"شاید همیشه بلد نباشم درست رفتار کنم...\nولی بدون بودنت برام خیلی ارزشمنده.\nبیا قهر رو تموم کنیم عزیز دلم. 💗",
"دلم برای حرف زدن باهات تنگ شده...\nبرای خنده‌هات و شیطنت‌هات.\nبیا دوباره حال دلمون رو خوب کنیم. 🫂",
"هیچ قهری ارزش دور شدن ما رو نداره...\nتو قشنگ‌ترین اتفاق زندگی منی.\nبیا دست همدیگه رو محکم‌تر بگیریم. 💞",
"اگه ناراحتت کردم از ته دلم معذرت می‌خوام...\nقصدم هیچ‌وقت شکستن دل تو نیست.\nتو برای من خیلی عزیزی. ❤️",
"کاش الان می‌تونستم بغلت کنم...\nو تمام ناراحتی‌هامون رو فراموش کنیم.\nدلم آرامش کنار تو رو می‌خواد. 🥹",
"من و تو قرار نیست همیشه بی‌نقص باشیم...\nاما می‌تونیم همیشه برای هم تلاش کنیم.\nدوستت دارم، حتی وسط دلخوری‌ها. 💕",
"نمی‌خوام غرورم از دوست داشتنم بزرگ‌تر بشه...\nبرای همین خودم قدم اول رو برمی‌دارم.\nبیا آشتی کنیم قشنگ‌ترینم. 😘",
"هرچقدر هم ازت دلخور باشم...\nبازم تو همون آدم دوست‌داشتنی منی.\nبیا قصه‌مون رو با لبخند ادامه بدیم. 💗"
];


// =====================================
// جایزه‌های گردونه
// =====================================

const prizes = [
"یه بغل محکم و طولانی 🫂",
"یه بوس عاشقانه 😘",
"فرستادن یه عکس خوشگل 📸",
"یه ویس قربون صدقه مخصوص من 🎤💕",
"یه فیلم از خودت برام بفرست 🎥"
];

const wheelColors = [
"#e66bb0", "#a76ad1", "#f2a6ca",
"#8f75ce", "#e88bc1"
];


// =====================================
// پنجره پیام و تأیید
// =====================================

function showDialog(message, confirmMode = false, callback = null) {
  $("dialog-message").textContent = message;
  $("dialog-ok").textContent = confirmMode ? "بله، حذف کن" : "باشه ❤️";
  $("dialog-cancel").hidden = !confirmMode;

  $("app-dialog").hidden = false;

  $("dialog-ok").onclick = async () => {
    $("app-dialog").hidden = true;
    if (callback) await callback();
  };

  $("dialog-cancel").onclick = () => {
    $("app-dialog").hidden = true;
  };
}

function showStatus(id, message) {
  const element = $(id);
  if (element) element.textContent = message;
}

function errorMessage(error) {
  console.error(error);
  return error?.message || "مشکلی پیش اومد. دوباره امتحان کن.";
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(date);
}

function getRowDate(row) {
  return row.$createdAt || row.createdAt || "";
}

function localDayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`;
}

function shortHash(value) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function getPrizeText(row) {
  const value = row?.prize;
  return Array.isArray(value) ? (value[0] || "") : (value || "");
}


// =====================================
// شمارنده روزهای رابطه
// =====================================

function updateDaysCounter() {
  const start = new Date(2023, 0, 13);
  const today = new Date();

  start.setHours(0,0,0,0);
  today.setHours(0,0,0,0);

  const days = Math.floor((today - start) / 86400000);
  $("days-count").textContent =
    `${days.toLocaleString("fa-IR")} روز عاشقی`;
}

updateDaysCounter();


// =====================================
// ورود و خروج
// =====================================

async function login() {
  const email = $("email").value.trim();
  const password = $("password").value;

  if (!email || !password) {
    showStatus("auth-message", "ایمیل و رمز عبور رو وارد کن.");
    return;
  }

  $("login-btn").disabled = true;
  showStatus("auth-message", "در حال ورود...");

  try {
    await account.createEmailPasswordSession({ email, password });
    await loadCurrentUser();
  } catch (error) {
    showStatus("auth-message", errorMessage(error));
  } finally {
    $("login-btn").disabled = false;
  }
}

async function loadCurrentUser() {
  try {
    currentUser = await account.get();

    if (currentUser.$id === RAYEH_ID) {
      currentName = "رایحه";
      partnerId = HOJJAT_ID;
      partnerName = "حجت";
    } else if (currentUser.$id === HOJJAT_ID) {
      currentName = "حجت";
      partnerId = RAYEH_ID;
      partnerName = "رایحه";
    } else {
      throw new Error("این حساب جزو دو حساب تعریف‌شده برای برنامه نیست.");
    }

    $("login-section").hidden = true;
    $("app-section").hidden = false;
    $("welcome-text").textContent = `سلام ${currentName} جان 💕`;
    $("feeling-owner").textContent = `احساسات امروز ${currentName}`;

    openHome();
  } catch (error) {
    $("login-section").hidden = false;
    $("app-section").hidden = true;
    showStatus("auth-message", errorMessage(error));
  }
}

async function logout() {
  try {
    await account.deleteSession({ sessionId: "current" });
  } catch (error) {
    console.error(error);
  }

  currentUser = null;
  currentName = "";
  partnerId = "";
  partnerName = "";
  hasSpunToday = false;

  $("app-section").hidden = true;
  $("login-section").hidden = false;
  $("password").value = "";
  showStatus("auth-message", "");
}

$("login-btn").addEventListener("click", login);
$("logout-btn").addEventListener("click", logout);


// =====================================
// منوی اصلی
// =====================================

function openHome() {
  document.querySelectorAll(".app-page").forEach(page => {
    page.hidden = true;
  });
  $("main-menu").hidden = false;
}

function openSection(name) {
  $("main-menu").hidden = true;

  document.querySelectorAll(".app-page").forEach(page => {
    page.hidden = true;
  });

  $(name).hidden = false;

  if (name === "diary") loadDiary();
  if (name === "sorry") loadSorry();
  if (name === "wheel") loadWheelHistory();
  if (name === "gallery") loadGallery();
}

document.querySelectorAll(".menu button").forEach(button => {
  button.addEventListener("click", () => {
    openSection(button.dataset.section);
  });
});

document.querySelectorAll(".back-btn").forEach(button => {
  button.addEventListener("click", openHome);
});


// =====================================
// توابع Appwrite
// =====================================

async function listRows(tableId, queries = []) {
  const response = await tablesDB.listRows({
    databaseId: DATABASE_ID,
    tableId,
    queries: [
      ...queries,
      Appwrite.Query.orderDesc("$createdAt"),
      Appwrite.Query.limit(100)
    ]
  });
  return response.rows || [];
}

async function createRow(tableId, data, rowId = Appwrite.ID.unique()) {
  return tablesDB.createRow({
    databaseId: DATABASE_ID,
    tableId,
    rowId,
    data
  });
}

async function deleteRow(tableId, rowId) {
  return tablesDB.deleteRow({
    databaseId: DATABASE_ID,
    tableId,
    rowId
  });
}


// =====================================
// حذف واقعی برای هر دو نفر
// =====================================

async function confirmDelete(message, action) {
  showDialog(message, true, action);
}

function addDeleteButton(parent, tableId, rowId, afterDelete) {
  const button = document.createElement("button");
  button.className = "delete-btn";
  button.textContent = "حذف برای هر دومون 🗑️";

  button.addEventListener("click", () => {
    confirmDelete(
      "با حذف این مورد، برای هر دوی شما پاک می‌شه. مطمئنی؟",
      async () => {
        try {
          await deleteRow(tableId, rowId);
          showDialog("با موفقیت برای هر دومون حذف شد. ❤️");
          await afterDelete();
        } catch (error) {
          showDialog("حذف انجام نشد:\n" + errorMessage(error));
        }
      }
    );
  });

  parent.appendChild(button);
}


// =====================================
// دفتر احساسات
// =====================================

async function saveFeeling() {
  const content = $("feeling-text").value.trim();

  if (!content) {
    showStatus("feeling-status", "اول احساساتت رو بنویس. ❤️");
    return;
  }

  $("save-feeling").disabled = true;
  showStatus("feeling-status", "در حال ثبت...");

  try {
    await createRow(DIARY_TABLE, {
      authorId: currentUser.$id,
      authorName: currentName,
      content,
      entryType: "feeling",
      fileId: ""
    });

    $("feeling-text").value = "";
    showStatus("feeling-status", "احساساتت ثبت شد. ❤️");
    await loadDiary();
  } catch (error) {
    showStatus("feeling-status", errorMessage(error));
  } finally {
    $("save-feeling").disabled = false;
  }
}

async function loadDiary() {
  const list = $("diary-list");
  list.innerHTML = "<p>در حال دریافت نوشته‌ها...</p>";

  try {
    const rows = await listRows(DIARY_TABLE, [
      Appwrite.Query.equal("entryType", "feeling")
    ]);

    list.innerHTML = "";

    if (!rows.length) {
      list.innerHTML = "<p>هنوز احساسی ثبت نشده. 💗</p>";
      return;
    }

    rows.forEach(row => {
      const card = document.createElement("article");
      card.className = "entry";
      card.innerHTML = `
        <div class="entry-header">
          <strong>${escapeHTML(row.authorName)}</strong>
          <span>${escapeHTML(formatDate(getRowDate(row)))}</span>
        </div>
        <div class="entry-content">${escapeHTML(row.content)}</div>
      `;

      addDeleteButton(card, DIARY_TABLE, row.$id, loadDiary);
      list.appendChild(card);
    });
  } catch (error) {
    list.textContent = errorMessage(error);
  }
}

$("save-feeling").addEventListener("click", saveFeeling);


// =====================================
// اتاق آشتی
// =====================================

function prepareSorryMessages() {
  $("sorry-select").innerHTML = sorryMessages.map((message, index) =>
    `<option value="${index}">پیام عاشقانه ${index + 1}</option>`
  ).join("");
  updateSorryPreview();
}

function updateSorryPreview() {
  const index = Number($("sorry-select").value || 0);
  $("sorry-preview").textContent = sorryMessages[index] || "";
}

$("sorry-select").addEventListener("change", updateSorryPreview);

async function sendSorry() {
  const content = sorryMessages[Number($("sorry-select").value)];
  if (!content) return;

  $("send-sorry").disabled = true;
  showStatus("sorry-status", "در حال فرستادن پیام...");

  try {
    await createRow(MESSAGES_TABLE, {
      senderId: currentUser.$id,
      senderName: currentName,
      receiverId: partnerId,
      content,
      messageType: "sorry",
      isRead: false
    });

    showStatus("sorry-status", "پیامت فرستاده شد. 💗");
    showDialog(`پیامت برای ${partnerName} فرستاده شد. ❤️`);
    await loadSorry();
  } catch (error) {
    showStatus("sorry-status", errorMessage(error));
  } finally {
    $("send-sorry").disabled = false;
  }
}

async function loadSorry() {
  const received = $("received-sorry");
  const sent = $("sent-sorry");

  received.innerHTML = "<p>در حال دریافت پیام‌ها...</p>";
  sent.innerHTML = "";

  try {
    const incoming = await listRows(MESSAGES_TABLE, [
      Appwrite.Query.equal("receiverId", currentUser.$id),
      Appwrite.Query.equal("messageType", "sorry")
    ]);

    const outgoing = await listRows(MESSAGES_TABLE, [
      Appwrite.Query.equal("senderId", currentUser.$id),
      Appwrite.Query.equal("messageType", "sorry")
    ]);

    renderMessageRows(incoming, received);
    renderMessageRows(outgoing, sent);
  } catch (error) {
    received.textContent = errorMessage(error);
  }
}

function renderMessageRows(rows, container) {
  container.innerHTML = "";

  if (!rows.length) {
    container.innerHTML = "<p>هنوز پیامی وجود نداره. 💕</p>";
    return;
  }

  rows.forEach(row => {
    const card = document.createElement("article");
    card.className = "entry";
    card.innerHTML = `
      <div class="entry-header">
        <strong>${escapeHTML(row.senderName)}</strong>
        <span>${escapeHTML(formatDate(getRowDate(row)))}</span>
      </div>
      <div class="entry-content">${escapeHTML(row.content)}</div>
    `;

    addDeleteButton(card, MESSAGES_TABLE, row.$id, loadSorry);
    container.appendChild(card);
  });
}

$("send-sorry").addEventListener("click", sendSorry);
prepareSorryMessages();


// =====================================
// رسم گردونه
// =====================================

function drawWheel() {
  const canvas = $("prize-wheel");
  const ctx = canvas.getContext("2d");
  const center = 300;
  const radius = 285;
  const slice = Math.PI * 2 / prizes.length;

  ctx.clearRect(0, 0, 600, 600);

  prizes.forEach((prize, index) => {
    const start = -Math.PI / 2 + index * slice;
    const end = start + slice;

    ctx.beginPath();
    ctx.moveTo(center, center);
    ctx.arc(center, center, radius, start, end);
    ctx.closePath();
    ctx.fillStyle = wheelColors[index];
    ctx.fill();
    ctx.strokeStyle = "#fff4fb";
    ctx.lineWidth = 5;
    ctx.stroke();

    const middle = start + slice / 2;
    ctx.save();
    ctx.translate(center, center);
    ctx.rotate(middle);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 20px Tahoma";

    const words = prize.split(" ");
    const lines = [];
    let line = "";

    words.forEach(word => {
      const test = line ? line + " " + word : word;
      if (ctx.measureText(test).width > 160 && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    });
    if (line) lines.push(line);

    const x = 178;
    const lineHeight = 27;
    const firstY = -((lines.length - 1) * lineHeight) / 2;

    lines.forEach((text, i) => {
      ctx.fillText(text, x, firstY + i * lineHeight, 165);
    });

    ctx.restore();
  });

  ctx.beginPath();
  ctx.arc(center, center, radius, 0, Math.PI * 2);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 9;
  ctx.stroke();
}

drawWheel();


// =====================================
// شناسه‌های ثابت گردونه و پیام جایزه
// =====================================

function wheelRowId(dayKey) {
  return `w_${shortHash(currentUser.$id)}_${dayKey.replaceAll("-", "")}`;
}

function prizeMessageRowId(dayKey) {
  return `p_${shortHash(currentUser.$id)}_${dayKey.replaceAll("-", "")}`;
}

async function getTodayWheelResult() {
  try {
    return await tablesDB.getRow({
      databaseId: DATABASE_ID,
      tableId: WHEEL_TABLE,
      rowId: wheelRowId(localDayKey())
    });
  } catch (error) {
    if (error.code === 404) return null;
    throw error;
  }
}


// =====================================
// ثبت پیام جایزه برای طرف مقابل
// =====================================

async function sendPrizeMessage(dayKey, prize) {
  const messageId = prizeMessageRowId(dayKey);

  try {
    await createRow(MESSAGES_TABLE, {
      senderId: currentUser.$id,
      senderName: currentName,
      receiverId: partnerId,
      content: `${currentName} در گردونه عشق برنده شد: ${prize} 🎁`,
      messageType: "prize",
      isRead: false
    }, messageId);
  } catch (error) {
    // اگر پیام قبلاً ثبت شده باشد، آن را دوباره ایجاد نمی‌کنیم.
    if (error.code === 409) return;
    throw error;
  }
}


// =====================================
// چرخاندن گردونه
// =====================================

async function spinWheel() {
  if (wheelBusy || hasSpunToday) return;

  wheelBusy = true;
  $("spin-wheel").disabled = true;
  $("wheel-result").textContent = "";
  showStatus("wheel-status", "داریم گردونه رو می‌چرخونیم... 😍");

  try {
    const previous = await getTodayWheelResult();

    if (previous) {
      hasSpunToday = true;
      const oldPrize = getPrizeText(previous);
      $("wheel-result").textContent = `جایزه امروزت: ${oldPrize}`;
      showStatus("wheel-status", "امروز یک بار گردونه رو چرخوندی. 💗");

      // اگر نتیجه قبلاً ذخیره شده ولی پیام ارسال نشده، ارسال را دوباره امتحان می‌کنیم.
      await sendPrizeMessage(localDayKey(), oldPrize);
      return;
    }

    const prizeIndex = Math.floor(Math.random() * prizes.length);
    const prize = prizes[prizeIndex];
    const dayKey = localDayKey();

    const rotation = 360 * 6 + 360 - (prizeIndex + 0.5) * 72;
    $("prize-wheel").style.transform = `rotate(${rotation}deg)`;

    await new Promise(resolve => setTimeout(resolve, 5200));

    // نمایش جایزه مستقل از مرحله ذخیره‌سازی
    $("wheel-result").textContent = `جایزه‌ات: ${prize} 💗`;

    try {
      await createRow(WHEEL_TABLE, {
        userId: currentUser.$id,
        userName: currentName,
        prize: [prize],
        dayKey,
        createdAt: new Date().toISOString()
      }, wheelRowId(dayKey));

      hasSpunToday = true;

      await sendPrizeMessage(dayKey, prize);

      showStatus("wheel-status", "جایزه برای هر دوتون ثبت و ارسال شد! 🎉");
      showDialog(`تبریک عشقم! 🎁\nجایزه‌ات اینه:\n${prize}`);
      await loadWheelHistory();

    } catch (error) {
      if (error.code === 409) {
        const saved = await getTodayWheelResult();

        if (saved) {
          hasSpunToday = true;
          $("wheel-result").textContent =
            `جایزه امروزت: ${getPrizeText(saved)}`;

          await sendPrizeMessage(dayKey, getPrizeText(saved));
          showStatus("wheel-status", "جایزه امروزت قبلاً ثبت شده و پیامش ارسال شد. 💗");
          await loadWheelHistory();
          return;
        }
      }

      showStatus(
        "wheel-status",
        "جایزه مشخص شد، اما در ذخیره یا ارسال آن خطا رخ داد: " +
        errorMessage(error)
      );
    }
  } catch (error) {
    showStatus("wheel-status", errorMessage(error));
  } finally {
    wheelBusy = false;
    $("spin-wheel").disabled = hasSpunToday;
  }
}

async function loadWheelHistory() {
  const list = $("wheel-history");
  list.innerHTML = "<p>در حال دریافت نتیجه‌ها...</p>";

  try {
    const rows = await listRows(WHEEL_TABLE);
    list.innerHTML = "";

    if (!rows.length) {
      list.innerHTML = "<p>هنوز گردونه نچرخیده. 🎀</p>";
    } else {
      rows.forEach(row => {
        const card = document.createElement("article");
        card.className = "entry";
        card.innerHTML = `
          <div class="entry-header">
            <strong>${escapeHTML(row.userName)}</strong>
            <span>${escapeHTML(formatDate(row.createdAt || row.$createdAt))}</span>
          </div>
          <div class="entry-content">🎁 ${escapeHTML(getPrizeText(row))}</div>
        `;
        list.appendChild(card);
      });
    }

    const todayResult = await getTodayWheelResult();
    hasSpunToday = Boolean(todayResult);

    if (todayResult) {
      $("wheel-result").textContent =
        `جایزه امروزت: ${getPrizeText(todayResult)}`;
      showStatus("wheel-status", "امروز گردونه رو چرخوندی. فردا دوباره بیا. 💗");
    } else {
      $("wheel-result").textContent = "";
      showStatus("wheel-status", "");
    }

    $("spin-wheel").disabled = hasSpunToday;
  } catch (error) {
    list.textContent = errorMessage(error);
  }
}

$("spin-wheel").addEventListener("click", spinWheel);


// =====================================
// گالری - ثبت خاطره متنی
// =====================================

async function saveMemory() {
  const content = $("memory-text").value.trim();

  if (!content) {
    showStatus("memory-status", "اول خاطره‌ات رو بنویس. ❤️");
    return;
  }

  $("save-memory").disabled = true;
  showStatus("memory-status", "در حال ثبت خاطره...");

  try {
    await createRow(DIARY_TABLE, {
      authorId: currentUser.$id,
      authorName: currentName,
      content,
      entryType: "memory",
      fileId: ""
    });

    $("memory-text").value = "";
    showStatus("memory-status", "خاطره برای هر دوتون ثبت شد. 💗");
    showDialog("خاطره‌تون به گالری اضافه شد. ❤️");
    await loadGallery();
  } catch (error) {
    showStatus("memory-status", errorMessage(error));
  } finally {
    $("save-memory").disabled = false;
  }
}

$("save-memory").addEventListener("click", saveMemory);


// =====================================
// گالری - آپلود عکس
// =====================================

async function uploadPhoto() {
  const input = $("photo");
  const file = input.files[0];
  const caption = $("photo-caption").value.trim();

  if (!file) {
    showStatus("photo-status", "اول یک عکس انتخاب کن. 📸");
    return;
  }

  if (!file.type.startsWith("image/")) {
    showStatus("photo-status", "فایل انتخاب‌شده عکس نیست.");
    return;
  }

  if (file.size > 10 * 1024 * 1024) {
    showStatus("photo-status", "حجم عکس باید کمتر از ۱۰ مگابایت باشه.");
    return;
  }

  $("upload-photo").disabled = true;
  showStatus("photo-status", "در حال آپلود عکس...");

  let uploadedFileId = "";

  try {
    const permissions = [
      Appwrite.Permission.read(Appwrite.Role.user(RAYEH_ID)),
      Appwrite.Permission.read(Appwrite.Role.user(HOJJAT_ID)),
      Appwrite.Permission.delete(Appwrite.Role.user(RAYEH_ID)),
      Appwrite.Permission.delete(Appwrite.Role.user(HOJJAT_ID))
    ];

    const uploaded = await storage.createFile({
      bucketId: GALLERY_BUCKET,
      fileId: Appwrite.ID.unique(),
      file,
      permissions
    });

    uploadedFileId = uploaded.$id;

    await createRow(DIARY_TABLE, {
      authorId: currentUser.$id,
      authorName: currentName,
      content: caption,
      entryType: "photo",
      fileId: uploadedFileId
    });

    input.value = "";
    $("photo-caption").value = "";
    showStatus("photo-status", "عکس به گالری اضافه شد. 💗");
    showDialog("عکس قشنگتون برای هر دوتون ثبت شد. 📸❤️");
    await loadGallery();
  } catch (error) {
    if (uploadedFileId) {
      try {
        await storage.deleteFile({
          bucketId: GALLERY_BUCKET,
          fileId: uploadedFileId
        });
      } catch (deleteError) {
        console.error(deleteError);
      }
    }
    showStatus("photo-status", errorMessage(error));
  } finally {
    $("upload-photo").disabled = false;
  }
}

$("upload-photo").addEventListener("click", uploadPhoto);


// =====================================
// نمایش گالری مشترک
// =====================================

async function loadGallery() {
  const list = $("gallery-list");
  list.innerHTML = "<p>در حال دریافت خاطرات...</p>";

  try {
    const rows = await listRows(DIARY_TABLE, [
      Appwrite.Query.equal("entryType", ["memory", "photo"])
    ]);

    list.innerHTML = "";

    if (!rows.length) {
      list.innerHTML = "<p>هنوز خاطره‌ای ثبت نکردین. 💞</p>";
      return;
    }

    for (const row of rows) {
      const card = document.createElement("article");
      card.className = "gallery-card";

      const header = document.createElement("div");
      header.className = "entry-header";

      const author = document.createElement("strong");
      author.textContent = row.authorName || "یکی از ما";

      const date = document.createElement("span");
      date.textContent = formatDate(getRowDate(row));

      header.append(author, date);
      card.appendChild(header);

      if (row.entryType === "photo" && row.fileId) {
        try {
          const imageUrl = storage.getFileView({
            bucketId: GALLERY_BUCKET,
            fileId: row.fileId
          });

          const img = document.createElement("img");
          img.src = imageUrl.toString();
          img.alt = "عکس خاطره";
          img.loading = "lazy";
          card.appendChild(img);
        } catch (error) {
          const message = document.createElement("p");
          message.textContent = "نمایش این عکس ممکن نیست.";
          card.appendChild(message);
        }
      }

      if (row.content) {
        const content = document.createElement("div");
        content.className = "entry-content";
        content.textContent = row.content;
        card.appendChild(content);
      }

      addDeleteButton(card, DIARY_TABLE, row.$id, loadGallery);
      list.appendChild(card);
    }
  } catch (error) {
    list.textContent = errorMessage(error);
  }
}


// =====================================
// حذف خاطره و عکس
// =====================================

async function deleteGalleryEntry(row) {
  try {
    if (row.entryType === "photo" && row.fileId) {
      await storage.deleteFile({
        bucketId: GALLERY_BUCKET,
        fileId: row.fileId
      });
    }

    await deleteRow(DIARY_TABLE, row.$id);
    showDialog("خاطره برای هر دوتون حذف شد. ❤️");
    await loadGallery();
  } catch (error) {
    showDialog("حذف انجام نشد:\n" + errorMessage(error));
  }
}


// =====================================
// بررسی نشست قبلی
// =====================================

(async function checkExistingSession() {
  try {
    await loadCurrentUser();
  } catch (error) {
    console.log("کاربری وارد نشده است.");
  }
})();

});
