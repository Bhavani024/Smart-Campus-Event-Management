function renderRegistrationTable() {
  const tbody = document.getElementById("registrationTable");
  const search = document.getElementById("adminSearch").value.trim().toLowerCase();
  const eventFilter = document.getElementById("filterEvent").value;
  const departmentFilter = document.getElementById("filterDepartment").value;

  const filtered = registrations.filter(item => {
    const matchesSearch = item.studentId.toLowerCase().includes(search) ||
      item.studentName.toLowerCase().includes(search);
    const matchesEvent = !eventFilter || item.eventId === eventFilter;
    const matchesDepartment = !departmentFilter || item.department === departmentFilter;
    return matchesSearch && matchesEvent && matchesDepartment;
  });

  tbody.innerHTML = "";
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center muted">No matching registrations found.</td></tr>';
    return;
  }

  filtered.forEach(item => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${escapeHTML(item.studentId)}</td>
      <td>${escapeHTML(item.studentName)}</td>
      <td>${escapeHTML(item.department)}</td>
      <td>${escapeHTML(item.eventName)} <small class="text-secondary">(${item.eventId})</small></td>
      <td>${escapeHTML(item.email)}</td>
      <td><span class="badge-status ${statusClass(item)}">${statusLabel(item)}</span></td>
      <td>${item.status !== "Cancelled"
        ? `<button class="btn btn-sm btn-outline-danger cancel-button" data-id="${item.registrationId}" type="button">Cancel</button>`
        : '<span class="text-secondary small">—</span>'}</td>`;
    tbody.appendChild(row);
  });

  tbody.querySelectorAll(".cancel-button").forEach(button => {
    button.addEventListener("click", () => {
      if (confirm("Are you sure you want to cancel this registration?")) {
        cancelRegistration(button.dataset.id);
      }
    });
  });
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function searchStudentById() {
  const id = document.getElementById("searchStudent").value.trim().toLowerCase();
  const result = document.getElementById("studentSearchResult");
  if (!id) {
    result.innerHTML = '<p class="text-danger small">Enter a Student ID to search.</p>';
    return;
  }
  const matches = registrations.filter(item => item.studentId.toLowerCase() === id);
  if (matches.length === 0) {
    result.innerHTML = '<p class="muted small">No registration found for this Student ID.</p>';
    return;
  }
  result.innerHTML = matches.map(item => `
    <div class="border rounded-3 p-3 mb-2">
      <strong>${escapeHTML(item.studentName)}</strong> · ${escapeHTML(item.studentId)}<br>
      <span class="small">${escapeHTML(item.eventName)} (${item.eventId}) · ${escapeHTML(item.department)}</span><br>
      <span class="badge-status ${statusClass(item)}">${statusLabel(item)}</span>
    </div>`).join("");
}

// One-time migration of Phase 1 LocalStorage data to MongoDB
async function importLocalStorage() {
  let saved = [];
  try {
    saved = JSON.parse(localStorage.getItem("smartCampusRegistrations") || "[]");
  } catch (error) {
    saved = [];
  }
  if (saved.length === 0) {
    showMessage("No LocalStorage data found to import.", "info");
    return;
  }
  try {
    const result = await apiRequest("/import", {
      method: "POST",
      headers: { "Idempotency-Key": newKey() },
      body: JSON.stringify({ registrations: saved })
    });
    showMessage(`Import done: ${result.added} added, ${result.skipped} already present, ${result.rejected.length} rejected.`, "success");
    await refreshData();
  } catch (error) {
    showMessage("✖ " + error.message, "danger");
  }
}

function initializeAdmin() {
  ["adminSearch", "filterEvent", "filterDepartment"].forEach(id => {
    document.getElementById(id).addEventListener(id === "adminSearch" ? "input" : "change", renderRegistrationTable);
  });
  document.getElementById("searchButton").addEventListener("click", searchStudentById);
  document.getElementById("searchStudent").addEventListener("keydown", event => {
    if (event.key === "Enter") searchStudentById();
  });
  document.getElementById("importButton").addEventListener("click", importLocalStorage);
}