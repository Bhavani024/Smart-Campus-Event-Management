let events = [];
let registrations = [];

// Everything comes from MongoDB through the API
async function loadData() {
  const eventData = await apiRequest("/events");
  events = eventData.map(e => ({
    id: e.eventId,
    name: e.name,
    seats: e.seats,
    description: e.description,
    startTime: e.startTime,
    endTime: e.endTime
  }));

  const regData = await apiRequest("/registrations");
  registrations = regData.map(r => ({
    registrationId: r._id,
    studentId: r.studentId,
    studentName: r.studentName,
    department: r.department,
    email: r.email,
    eventId: r.eventId,
    eventName: (events.find(e => e.id === r.eventId) || {}).name || r.eventId,
    status: r.status,
    promoted: r.promoted,
    waitingPosition: r.waitingPosition
  }));
}

function getActiveForEvent(eventId) {
  return registrations.filter(item => item.eventId === eventId && item.status !== "Cancelled");
}

function displayEvents() {
  const container = document.getElementById("eventContainer");
  container.innerHTML = "";

  events.forEach(eventItem => {
    const confirmed = getActiveForEvent(eventItem.id).filter(item => item.status === "Confirmed").length;
    const waiting = getActiveForEvent(eventItem.id).filter(item => item.status === "Waiting").length;
    const available = Math.max(0, eventItem.seats - confirmed);

    const column = document.createElement("div");
    column.className = "col-md-6 col-lg-4";
    column.innerHTML = `
      <div class="card event-card">
        <div class="card-body">
          <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
            <span class="badge text-bg-primary">${eventItem.id}</span>
            <span class="small text-success fw-semibold">${available} seat(s) available</span>
          </div>
          <h3>${eventItem.name}</h3>
          <p class="text-secondary small mb-1">${eventItem.description || ""}</p>
          <p class="small mb-2"><strong>${eventItem.startTime} - ${eventItem.endTime}</strong></p>
          <div class="d-flex justify-content-between small mb-3">
            <span>Capacity: ${eventItem.seats}</span><span>Confirmed: ${confirmed}</span><span>Waiting: ${waiting}</span>
          </div>
          <button class="btn btn-primary w-100 select-event" type="button" data-event-id="${eventItem.id}">Register Now</button>
        </div>
      </div>`;
    container.appendChild(column);
  });

  container.querySelectorAll(".select-event").forEach(button => {
    button.addEventListener("click", () => {
      document.getElementById("eventSelect").value = button.dataset.eventId;
      document.getElementById("registrationForm").scrollIntoView({ behavior: "smooth" });
      document.getElementById("studentId").focus();
    });
  });
}

function populateEventDropdowns() {
  const registrationSelect = document.getElementById("eventSelect");
  const filterSelect = document.getElementById("filterEvent");
  registrationSelect.length = 1;
  filterSelect.length = 1;
  events.forEach(eventItem => {
    registrationSelect.add(new Option(`${eventItem.name} (${eventItem.id})`, eventItem.id));
    filterSelect.add(new Option(`${eventItem.name} (${eventItem.id})`, eventItem.id));
  });
}

async function initializeEvents() {
  try {
    await loadData();
    populateEventDropdowns();
    renderAll();
  } catch (error) {
    showMessage("Could not load data from the server: " + error.message, "danger");
  }
}