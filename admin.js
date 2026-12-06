
const dq = [
  "Przedstaw się i napisz kilka słów o sobie.",
  "Ile masz lat i ile czasu dziennie możesz poświęcić na serwer?",
  "Dlaczego chcesz dołączyć do administracji TOTA RP?",
  "Czy masz doświadczenie w administracji? Jeśli tak, opisz je.",
  "Jak zachowasz się w sytuacji konfliktu między graczami?",
  "Co zrobisz, gdy znajomy złamie regulamin?"
];

const dr = [
  "Kultura osobista — szacunek wobec społeczności.",
  "Aktywność — regularna obecność na serwerze.",
  "Odpowiedzialność — rozsądne podejmowanie decyzji.",
  "Znajomość zasad i regulaminu TOTA RP."
];

const RESET_URL =
  "https://tota-rp-rekrutacja.github.io/TOTA_RP_REKRUTACJA/reset-password.html";

const $ = id => document.getElementById(id);

let applications = [];

const get = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem("tota_" + key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const put = (key, value) => {
  localStorage.setItem("tota_" + key, JSON.stringify(value));
};

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
}[c]));

function showError(message) {
  $("loginMessage").textContent = message;
}

function normalizeStatus(status) {
  const value = String(status || "Nowe").trim().toLowerCase();

  if (value === "zdane") return "Zdane";
  if (value === "niezdane") return "Niezdane";

  return "Nowe";
}

function statusBadge(status) {
  const value = normalizeStatus(status);

  const styles = {
    Nowe: "background:#f59e0b;color:#171717;",
    Zdane: "background:#16a34a;color:white;",
    Niezdane: "background:#dc2626;color:white;"
  };

  return `
    <span style="
      display:inline-block;
      padding:7px 12px;
      border-radius:20px;
      font-size:12px;
      font-weight:800;
      letter-spacing:.5px;
      white-space:nowrap;
      ${styles[value]}
    ">${value.toUpperCase()}</span>
  `;
}

// LOGOWANIE

$("loginForm").onsubmit = async e => {
  e.preventDefault();

  if (!window.supabaseClient) {
    showError("Nie udało się połączyć z Supabase.");
    return;
  }

  const email = $("username").value.trim();
  const password = $("password").value;

  showError("Logowanie...");

  const { error } = await window.supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    showError("Logowanie nieudane. Sprawdź e-mail i hasło.");
    console.error(error);
    return;
  }

  showError("");
  await openDash();
};

// ODZYSKIWANIE HASŁA

$("forgotPassword").onclick = async () => {
  if (!window.supabaseClient) {
    showError("Brak połączenia z Supabase.");
    return;
  }

  const email = $("username").value.trim();

  if (!email) {
    showError("Najpierw wpisz swój adres e-mail.");
    $("username").focus();
    return;
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showError("Wpisz poprawny adres e-mail.");
    return;
  }

  const button = $("forgotPassword");
  button.disabled = true;
  showError("Wysyłanie linku odzyskiwania hasła...");

  try {
    const { error } =
      await window.supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: RESET_URL
      });

    if (error) throw error;

    showError("Jeśli konto istnieje, wysłaliśmy link do zmiany hasła. Sprawdź pocztę oraz SPAM.");
  } catch (error) {
    console.error("Błąd odzyskiwania hasła:", error);
    showError("Nie udało się wysłać wiadomości: " + error.message);
  } finally {
    button.disabled = false;
  }
};

// OTWARCIE PANELU

async function openDash() {
  $("loginBox").hidden = true;
  $("dashboard").hidden = false;

  load();
  await drawApps();
}

// WCZYTYWANIE DANYCH

function load() {
  $("questionText").value = get("questions", dq).join("\n");
  $("requirementText").value = get("requirements", dr).join("\n");
  $("resultText").value = get("results", "");
}

// WYLOGOWANIE

$("logout").onclick = async () => {
  await window.supabaseClient.auth.signOut();
  location.reload();
};

// ZAKŁADKI

document.querySelectorAll(".tabs button").forEach(button => {
  button.onclick = () => {
    document.querySelectorAll(".tabs button").forEach(item => {
      item.classList.toggle("selected", item === button);
    });

    document.querySelectorAll(".panel").forEach(panel => {
      panel.hidden = panel.id !== button.dataset.view;
    });
  };
});

// ZAPIS PYTAŃ

$("saveQuestions").onclick = () => {
  const questions = $("questionText").value
    .split("\n")
    .map(x => x.trim())
    .filter(Boolean);

  put("questions", questions);

  alert("Pytania zapisane.");
};

// ZAPIS WYMAGAŃ

$("saveRequirements").onclick = () => {
  const requirements = $("requirementText").value
    .split("\n")
    .map(x => x.trim())
    .filter(Boolean);

  put("requirements", requirements);

  alert("Wymagania zapisane.");
};

// PUBLIKOWANIE WYNIKÓW

$("saveResults").onclick = () => {
  put("results", $("resultText").value);

  alert("Wyniki zapisane.");
};

// POBIERANIE PODAŃ

async function drawApps() {
  const list = $("applicationList");
  list.textContent = "Pobieranie podań...";

  const { data, error } = await window.supabaseClient
    .from("podania")
    .select("id, imie, odpowiedzi, status, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    list.textContent = "Nie udało się pobrać podań.";
    console.error(error);
    return;
  }

  applications = data || [];
  renderApps();
}

// WYŚWIETLANIE PODAŃ

function renderApps() {
  const search = ($("applicationSearch").value || "")
    .trim()
    .toLowerCase();

  const filter = $("statusFilter").value || "Wszystkie";

  const shown = applications.filter(x => {
    const answers = Array.isArray(x.odpowiedzi)
      ? x.odpowiedzi
      : [];

    const hay = [
      x.imie,
      x.created_at,
      ...answers.flatMap(y => [y.question, y.answer])
    ].join(" ").toLowerCase();

    return (!search || hay.includes(search)) &&
      (filter === "Wszystkie" ||
       normalizeStatus(x.status) === filter);
  });

  $("count").textContent =
    `${shown.length} / ${applications.length}`;

  $("applicationList").innerHTML = shown.length
    ? shown.map(x => {
        const answers = Array.isArray(x.odpowiedzi)
          ? x.odpowiedzi
          : [];

        const date = x.created_at
          ? new Date(x.created_at).toLocaleString("pl-PL")
          : "Brak daty";

        const status = normalizeStatus(x.status);

        return `
          <details class="application">
            <summary style="
              list-style:none;
              cursor:pointer;
              display:flex;
              align-items:center;
              justify-content:space-between;
              gap:12px;
              padding:12px;
            ">
              <div style="min-width:0;">
                <h3>${esc(x.imie || "Bez imienia")}</h3>
                <small>${esc(date)}</small>
              </div>

              <div style="
                display:flex;
                align-items:center;
                gap:12px;
              ">
                ${statusBadge(status)}
                <span style="font-size:22px;">⌄</span>
              </div>
            </summary>

            <div class="application-content">
              ${answers.map(y => `
                <div class="answer-item">
                  <b>${esc(y.question)}</b>
                  <p>${esc(y.answer)}</p>
                </div>
              `).join("")}

              <div class="application-actions">
                <label>Status
                  <select data-id="${esc(x.id)}">
                    <option value="Nowe"
                      ${status === "Nowe" ? "selected" : ""}>
                      Nowe
                    </option>

                    <option value="Zdane"
                      ${status === "Zdane" ? "selected" : ""}>
                      Zdane
                    </option>

                    <option value="Niezdane"
                      ${status === "Niezdane" ? "selected" : ""}>
                      Niezdane
                    </option>
                  </select>
                </label>

                <button type="button" data-del="${esc(x.id)}">
                  Usuń podanie
                </button>
              </div>
            </div>
          </details>
        `;
      }).join("")
    : applications.length
      ? '<p class="empty-state">Brak pasujących podań.</p>'
      : '<p class="empty-state">Nie ma jeszcze podań.</p>';

  // ZMIANA STATUSU

  $("applicationList")
    .querySelectorAll("select[data-id]")
    .forEach(select => {
      select.onchange = async () => {
        const newStatus = select.value;

        const oldApp = applications.find(
          x => String(x.id) === select.dataset.id
        );

        if (!oldApp) return;

        const oldStatus = normalizeStatus(oldApp.status);

        select.disabled = true;

        try {
          const { data, error } = await window.supabaseClient
            .from("podania")
            .update({ status: newStatus })
            .eq("id", select.dataset.id)
            .select("id");

          if (error) throw error;

          if (!data || data.length === 0) {
            throw new Error(
              "Nie zmieniono rekordu. Sprawdź uprawnienia RLS w Supabase."
            );
          }

          oldApp.status = newStatus;

          renderApps();

          alert("Status został zapisany.");

        } catch (error) {
          console.error("Błąd zmiany statusu:", error);

          alert("Nie udało się zmienić statusu: " + error.message);

          oldApp.status = oldStatus;

          await drawApps();
        }
      };
    });

  // USUWANIE PODANIA

  $("applicationList")
    .querySelectorAll("button[data-del]")
    .forEach(button => {
      button.onclick = async () => {
        if (!confirm("Czy na pewno chcesz usunąć to podanie?")) {
          return;
        }

        button.disabled = true;

        try {
          const { data, error } = await window.supabaseClient
            .from("podania")
            .delete()
            .eq("id", button.dataset.del)
            .select("id");

          if (error) throw error;

          if (!data || data.length === 0) {
            throw new Error(
              "Nie usunięto rekordu. Sprawdź uprawnienia RLS w Supabase."
            );
          }

          applications = applications.filter(
            x => String(x.id) !== button.dataset.del
          );

          renderApps();

          alert("Podanie zostało usunięte.");

        } catch (error) {
          console.error("Błąd usuwania:", error);

          alert("Nie udało się usunąć podania: " + error.message);

          await drawApps();
        }
      };
    });
}

// WYSZUKIWARKA I FILTRY

$("applicationSearch").addEventListener("input", renderApps);
$("statusFilter").addEventListener("change", renderApps);

// URUCHOMIENIE PANELU

async function init() {
  if (!window.supabaseClient) {
    showError("Brak połączenia z Supabase.");
    return;
  }

  const { data, error } =
    await window.supabaseClient.auth.getSession();

  if (error) {
    showError("Nie udało się sprawdzić sesji.");
    console.error(error);
    return;
  }

  if (data.session) {
    await openDash();
  }
}

init();
