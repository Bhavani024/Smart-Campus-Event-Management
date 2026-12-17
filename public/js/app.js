document.addEventListener("DOMContentLoaded", () => {
  checkConnection();

  document.getElementById("registrationForm").addEventListener("submit", event => {
    event.preventDefault();
    registerStudent({
      studentId: document.getElementById("studentId").value.trim(),
      studentName: document.getElementById("studentName").value.trim(),
      department: document.getElementById("department").value,
      eventId: document.getElementById("eventSelect").value,
      email: document.getElementById("email").value.trim()
    });
  });

  // Dynamic lookup: a known Student ID fills the other fields from MongoDB
  document.getElementById("studentId").addEventListener("blur", async () => {
    const id = document.getElementById("studentId").value.trim();
    if (!id) return;
    try {
      const students = await apiRequest(`/students?studentId=${encodeURIComponent(id)}`);
      if (students.length > 0) {
        document.getElementById("studentName").value = students[0].name;
        document.getElementById("department").value = students[0].department;
        document.getElementById("email").value = students[0].email;
      }
    } catch (error) {
      console.error("Student lookup failed:", error.message);
    }
  });

  initializeAdmin();
  initializeEvents();
});