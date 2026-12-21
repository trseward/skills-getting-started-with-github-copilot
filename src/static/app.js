document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");
  let latestRefresh = 0;

  // Function to fetch activities from API
  async function fetchActivities() {
    const refresh = ++latestRefresh;
    try {
      const response = await fetch("/activities", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Failed to load activities: ${response.status}`);
      }
      const activities = await response.json();
      // A slower response must not overwrite a newer registration.
      if (refresh !== latestRefresh) return;

      const selectedActivity = activitySelect.value;
      activitySelect.options.length = 1;
      activitiesList.innerHTML = "";

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft = details.max_participants - details.participants.length;

        activityCard.innerHTML = `
          <h4>${name}</h4>
          <p>${details.description}</p>
          <p><strong>Schedule:</strong> ${details.schedule}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants">
            <h5>Participants <span>${details.participants.length}</span></h5>
          </div>
        `;

        const participants = activityCard.querySelector(".participants");
        if (details.participants.length) {
          const list = document.createElement("ul");
          details.participants.forEach((email) => {
            const item = document.createElement("li");
            item.textContent = email;
            const button = document.createElement("button");
            button.type = "button";
            button.className = "unregister";
            button.title = `Unregister ${email} from ${name}`;
            button.setAttribute("aria-label", button.title);
            button.innerHTML = `
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"
                   fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7"/>
              </svg>
            `;
            button.addEventListener("click", () => unregister(name, email, button));
            item.appendChild(button);
            list.appendChild(item);
          });
          participants.appendChild(list);
        } else {
          participants.append("No participants yet.");
        }

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });
      activitySelect.value = selectedActivity;
    } catch (error) {
      if (refresh !== latestRefresh) return;
      activitiesList.innerHTML = "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  async function unregister(activity, email, button) {
    button.disabled = true;
    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/unregister?email=${encodeURIComponent(email)}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.detail || "Failed to unregister participant.");
      }
      await fetchActivities();
    } catch (error) {
      button.disabled = false;
      console.error("Error unregistering participant:", error);
      alert(`Could not unregister ${email}: ${error.message}`);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(activity)}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );

      const result = await response.json();

      if (response.ok) {
        signupForm.reset();
        await fetchActivities();
        messageDiv.textContent = result.message;
        messageDiv.className = "success";
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to sign up. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error signing up:", error);
    }
  });

  // Initialize app
  fetchActivities();
});
