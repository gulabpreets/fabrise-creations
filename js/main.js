(function () {
  const $ = (s) => document.querySelector(s);
  const site = window.SITE;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = matchMedia("(max-width: 820px)").matches;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);

  function animate(ms, step) {
    if (still) { step(1); return () => {}; }
    let start, stopped = false;
    requestAnimationFrame(function tick(now) {
      if (stopped) return;
      if (start === undefined) start = now;
      const t = clamp((now - start) / ms);
      step(t);
      if (t < 1) requestAnimationFrame(tick);
    });
    return () => { stopped = true; };
  }

  /* Contact details */
  document.querySelectorAll("[data-detail]").forEach((el) => {
    const key = el.dataset.detail, value = site[key];
    if (!value) {
      const span = document.createElement("span");
      span.className = "missing";
      span.textContent = "[" + el.dataset.missing + "]";
      el.append(span);
    } else if (key === "phone" || key === "email") {
      const a = document.createElement("a");
      a.href = key === "phone" ? "tel:" + value.replace(/[^+\d]/g, "") : "mailto:" + value;
      a.textContent = value;
      el.append(a);
    } else el.textContent = value;
  });
  site.faceFabrics.forEach((name) => $("#face").add(new Option(name, name)));

  /* Hero: water settles on the film, light follows the pointer */
  const hero = createCloth($("#hero-cloth"), { stitch: small ? 20 : 30, film: 1 });
  if (hero) {
    animate(2200, (t) => hero.set({ drops: ease(t) }));
    if (!still) $(".hero").addEventListener("pointermove", (e) => {
      if (e.pointerType === "mouse") hero.set({ light: [e.clientX / innerWidth - .5, .5 - e.clientY / innerHeight] });
    });
  }

  /* Process: scroll position drives knitting, then lamination */
  const cloth = createCloth($("#process-cloth"), { stitch: small ? 16 : 22, knit: .1 });
  const steps = $("#steps"), label = $("#stage-label");
  function updateProcess() {
    const box = steps.getBoundingClientRect();
    if (box.bottom < -innerHeight || box.top > innerHeight * 2) return;
    let t = (innerHeight * (small ? .85 : .7) - box.top) / (box.height / 2);
    if (still) t = Math.min(1, Math.max(0, Math.floor(t))) + .99;
    const filmSide = t >= 1;
    const text = filmSide ? "Film side" : "Knit face";
    if (label.textContent !== text) label.textContent = text;
    if (cloth) cloth.set({
      knit: .1 + .95 * clamp(t * 1.6),
      film: filmSide ? clamp((t - 1) * 2.6) : 0,
      drops: filmSide ? clamp((t - 1.2) * 3.2) : 0,
    });
  }
  addEventListener("scroll", updateProcess, { passive: true });
  addEventListener("resize", updateProcess);
  updateProcess();

  /* Print picker */
  const prints = createCloth($("#print-cloth"), { stitch: small ? 13 : 18, print: 1 });
  const buttons = document.querySelectorAll("[data-pattern]");
  let stop = () => {};
  buttons.forEach((button) => button.addEventListener("click", () => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    if (!prints) return;
    stop();
    prints.set({ pattern: Number(button.dataset.pattern) });
    stop = animate(900, (t) => prints.set({ print: t }));
  }));

  /* Quote form: turns answers into a message. The site itself stores and sends nothing. */
  const form = $("#quote-form"), status = $("#form-status"), nameField = form.elements.name;
  const FIELDS = [["need", "Requirement"], ["face", "Base fabric"], ["gsm", "Weight (GSM)"], ["width", "Width"], ["quantity", "Quantity"], ["name", "Name"], ["company", "Company"], ["city", "Delivery city"], ["notes", "Notes"]];
  function nameError(show) {
    nameField.setAttribute("aria-invalid", String(show));
    $("#name-error").hidden = !show;
  }
  document.querySelectorAll("[data-need]").forEach((a) => a.addEventListener("click", () => { form.elements.need.value = a.dataset.need; }));
  nameField.addEventListener("input", () => { if (nameField.value.trim()) nameError(false); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const via = e.submitter ? e.submitter.dataset.via : "whatsapp";
    status.textContent = "";
    $("#message-box").hidden = true;
    if (!nameField.value.trim()) { nameError(true); nameField.focus(); return; }
    nameError(false);
    const lines = FIELDS.map(([key, title]) => [title, form.elements[key].value.trim()]).filter(([, v]) => v).map(([k, v]) => k + ": " + v);
    const message = "Quote request for Fabrise Creations\n\n" + lines.join("\n");

    if (via === "whatsapp" && site.whatsapp) {
      window.open("https://wa.me/" + site.whatsapp.replace(/\D/g, "") + "?text=" + encodeURIComponent(message), "_blank", "noopener");
      status.textContent = "WhatsApp should now be open with your message. Press send there to reach us.";
    } else if (via === "email" && site.email) {
      location.href = "mailto:" + site.email + "?subject=" + encodeURIComponent("Quote request" + (form.elements.need.value ? ": " + form.elements.need.value : "")) + "&body=" + encodeURIComponent(message);
      status.textContent = "Your email app should now be open with the message. Press send there to reach us.";
    } else {
      const reason = via === "copy" ? "" : (via === "whatsapp" ? "The WhatsApp number" : "The email address") + " has not been added to this site yet. ";
      try {
        await navigator.clipboard.writeText(message);
        status.textContent = reason + "Your message has been copied.";
      } catch {
        status.textContent = reason + "Copy your message from the box below.";
        $("#message-text").value = message;
        $("#message-box").hidden = false;
        $("#message-text").select();
      }
    }
  });
})();
