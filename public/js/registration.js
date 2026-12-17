function showMessage(message, type = "success") {
  const box = document.getElementById("message");
  box.replaceChildren();
  const alert = document.createElement("div");
  alert.className = `alert alert-${type} alert-dismissible fade show`;
  alert.setAttribute("role", "alert");
  alert.textContent = message;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "btn-close";
  close.setAttribute("data-bs-dismiss", "alert");
  close.setAttribute("aria-label", "Close");
  alert.appendChild(close);
  box.appendChild(alert);
}

function statusLabel(item) {
  if (item.status === "Waiting") return `Waiting #${item.waitingPosition}`;
  if (item.status === "Confirmed" && item.promoted) return "Promoted to Confirmed";
  return item.status;
}

function statusClass(item) {
  if (item.status === "Confirmed") return item.promoted ? "status-promoted" : "status-confirmed";
  if (item.status === "Waiting") return "status-waiting";
  return "status-cancelled";
}

async function refreshData() {
  await loadData();
  renderAll();
}

async function registerStudent(formData) {
  const { studentId, studentName, department, eventId, email } = formData;

  // Form validation in the browser
  if (!studentId || !studentName || !department || !eventId || !email) {
    showMessage("Please fill in all fields.", "danger");
    return;
  }
  if (!/^[A-Za-z0-9-]{2,20}$/.test(studentId)) {
    showMessage("Student ID must be 2–20 characters (letters, numbers or hyphen).", "danger");
    return;
  }
  if (!/^[A-Za-z][A-Za-z .'-]{1,59}$/.test(studentName)) {
    showMessage("Please enter a valid student name.", "danger");
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showMessage("Please enter a valid email address.", "danger");
    return;
  }

  try {
    const result = await apiRequest("/registrations", {
      method: "POST",
      headers: { "Idempotency-Key": newKey() },
      body: JSON.stringify(formData)
    });
    document.getElementById("registrationForm").reset();
    showMessage(result.status === "Confirmed"
      ? "Registration successful! Your seat is confirmed."
      : `Event is full. You are Waiting #${result.waitingPosition}.`,
      result.status === "Confirmed" ? "success" : "warning");
    await refreshData();
  } catch (error) {
    showMessage("✖ " + error.message, error.code === "TIME_CLASH" ? "danger" : "warning");
  }
}

async function cancelRegistration(registrationId) {
  try {
    const result = await apiRequest(`/registrations/${registrationId}/cancel`, { method: "PATCH" });
    let text = `Registration of ${result.cancelled} cancelled.`;
    if (result.promoted) text += ` Student ${result.promoted} was promoted to Confirmed.`;
    if (result.skipped.length) text += ` Skipped (time clash): ${result.skipped.join(", ")}.`;
    showMessage(text, "info");
    await refreshData();
  } catch (error) {
    showMessage("✖ " + error.message, "danger");
  }
}

function updateRegistrationStats() {
  const confirmed = registrations.filter(item => item.status === "Confirmed").length;
  const waiting = registrations.filter(item => item.status === "Waiting").length;
  const capacity = events.reduce((sum, eventItem) => sum + eventItem.seats, 0);
  document.getElementById("totalEvents").textContent = events.length;
  document.getElementById("totalRegistrations").textContent = confirmed;
  document.getElementById("totalWaiting").textContent = waiting;
  document.getElementById("availableSeats").textContent = Math.max(0, capacity - confirmed);
}

function renderEventStatistics() {
  const target = document.getElementById("eventStatistics");
  target.innerHTML = `
    <table class="table table-sm align-middle">
      <thead><tr><th>Event</th><th>Confirmed / Seats</th><th>Waiting</th><th>Filled</th></tr></thead>
      <tbody>${events.map(eventItem => {
        const active = getActiveForEvent(eventItem.id);
        const confirmed = active.filter(item => item.status === "Confirmed").length;
        const waiting = active.filter(item => item.status === "Waiting").length;
        const percent = Math.round((confirmed / eventItem.seats) * 100);
        return `<tr>
          <td>${eventItem.name} (${eventItem.id})</td>
          <td>${confirmed} / ${eventItem.seats}</td>
          <td>${waiting}</td>
          <td><div class="progress progress-thin"><div class="progress-bar" style="width:${percent}%"></div></div><small>${percent}%</small></td>
        </tr>`;
      }).join("")}</tbody>
    </table>`;
}

// One row per student, one column per event (built from the database data)
function renderStudentMatrix() {
  const head = document.getElementById("matrixHead");
  const body = document.getElementById("matrixBody");
  head.innerHTML = "<tr><th>Student</th>" + events.map(e => `<th>${e.id} ${e.name}</th>`).join("") + "</tr>";

  const students = [...new Map(registrations.map(r => [r.studentId, r.studentName])).entries()];
  body.innerHTML = students.map(([studentId, name]) => {
    const cells = events.map(eventItem => {
      const reg = registrations.find(r => r.studentId === studentId && r.eventId === eventItem.id);
      return reg
        ? `<td><span class="badge-status ${statusClass(reg)}">${statusLabel(reg)}</span></td>`
        : "<td>–</td>";
    }).join("");
    return `<tr><td>${escapeHTML(name)} (${escapeHTML(studentId)})</td>${cells}</tr>`;
  }).join("");
}

function renderAll() {
  displayEvents();
  updateRegistrationStats();
  renderEventStatistics();
  renderRegistrationTable();
  renderStudentMatrix();
}