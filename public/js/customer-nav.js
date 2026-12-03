
(() => {
  let user = null;

  try {
    user = JSON.parse(localStorage.getItem("user") || "null");
  } catch (error) {
    localStorage.removeItem("user");
  }

  const token = localStorage.getItem("token");

  function createCustomerNavigation() {
    const nav = document.querySelector("header nav");

    if (!nav || document.getElementById("customer-profile-menu")) {
      return;
    }

    const loginLink = [...nav.querySelectorAll("a")].find((link) =>
      link.getAttribute("href")?.includes("login.html")
    );

    if (!token || !user) {
      return;
    }

    if (loginLink) {
      loginLink.remove();
    }

    const wrapper = document.createElement("div");
    wrapper.id = "customer-profile-menu";
    wrapper.className = "customer-profile-menu";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "customer-profile-button";

    button.innerHTML = `
      <span class="customer-profile-avatar">👤</span>
      <span>My Account</span>
      <span class="customer-profile-arrow">▾</span>
    `;

    const dropdown = document.createElement("div");
    dropdown.className = "customer-profile-dropdown";

    const links = [
      ["View Details", "view-details.html"],
      ["My Profile", "my-profile.html"],
      ["My Orders", "my-orders.html"],
      ["My Addresses", "my-addresses.html"],
      ["Change Password", "change-password.html"]
    ];

    links.forEach(([label, url]) => {
      const link = document.createElement("a");
      link.href = url;
      link.textContent = label;
      dropdown.appendChild(link);
    });

    const logout = document.createElement("button");
    logout.type = "button";
    logout.className = "customer-logout-button";
    logout.textContent = "Logout";

    logout.addEventListener("click", () => {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      window.location.href = "login.html";
    });

    dropdown.appendChild(logout);

    wrapper.append(button, dropdown);
    nav.appendChild(wrapper);

    button.addEventListener("click", () => {
      wrapper.classList.toggle("open");
    });

    document.addEventListener("click", (event) => {
      if (!wrapper.contains(event.target)) {
        wrapper.classList.remove("open");
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", createCustomerNavigation);
  } else {
    createCustomerNavigation();
  }
})();
