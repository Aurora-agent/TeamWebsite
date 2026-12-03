const menuButton = document.querySelector(".menu-button");
const nav = document.getElementById("site-nav");

menuButton.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") !== "true";
  menuButton.setAttribute("aria-expanded", String(open));
  menuButton.setAttribute("aria-label", open ? "关闭导航菜单" : "打开导航菜单");
  nav.classList.toggle("is-open", open);
});

nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "打开导航菜单");
  nav.classList.remove("is-open");
}));

document.getElementById("year").textContent = new Date().getFullYear();
