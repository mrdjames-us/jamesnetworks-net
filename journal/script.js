(() => {
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());

  const motion = document.querySelector(".glow-motion");
  if (motion) {
    motion.hidden = false;
    motion.addEventListener("click", () => {
      const paused = motion.closest(".gate").classList.toggle("glow-paused");
      motion.setAttribute("aria-label", paused ? "Resume icon motion" : "Pause icon motion");
    });
  }

  const toggle = document.querySelector(".nav-toggle");
  const nav = document.getElementById("site-nav");
  if (toggle && nav) {
    const setOpen = (open) => {
      nav.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };

    toggle.addEventListener("click", () => {
      setOpen(!nav.classList.contains("open"));
    });

    nav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") setOpen(false);
    });
  }

  document.addEventListener("click", (event) => {
    const poster = event.target.closest("button.yt-poster[data-youtube-id]");
    if (!poster) return;
    const id = poster.getAttribute("data-youtube-id");
    if (!id) return;
    const title = poster.getAttribute("data-youtube-title") || "YouTube video";
    const iframe = document.createElement("iframe");
    iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
    iframe.title = title;
    iframe.allow =
      "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.allowFullscreen = true;
    iframe.referrerPolicy = "strict-origin-when-cross-origin";
    poster.replaceWith(iframe);
  });
})();
