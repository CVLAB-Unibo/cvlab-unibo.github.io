/* ===========================================================================
   Computer-vision touches on hover, from data/cv.js (computed offline with
   tools/cv_assets.py on the real images):
     - face boxes (YuNet) on the portraits (home strip, Team page) and on the lab photos
     - ORB keypoints on the research images (home and Research carousels)
   Loaded after site.js; it only decorates what site.js has rendered.
   =========================================================================== */
(function () {
  const CV = window.CV || { faces: {}, photoFaces: {}, keypoints: {} };
  const key = (img) => (img.getAttribute("src") || "").replace(/^(\.\.\/)+/, "").split("?")[0];

  // rectangle actually covered by the picture inside its <img> box (object-fit cover / contain)
  function shown(img, fit, px, py) {
    const nw = img.naturalWidth, nh = img.naturalHeight, cw = img.clientWidth, ch = img.clientHeight;
    if (!nw || !cw || !ch) return null;
    const s = fit === "contain" ? Math.min(cw / nw, ch / nh) : Math.max(cw / nw, ch / nh);
    return { x: img.offsetLeft + (cw - nw * s) * px, y: img.offsetTop + (ch - nh * s) * py, w: nw * s, h: nh * s };
  }
  const whenLoaded = (img, fn) => {
    const go = () => requestAnimationFrame(fn);
    if (img.complete && img.naturalWidth) go(); else img.addEventListener("load", go, { once: true });
    addEventListener("resize", go);
  };

  function boxes(host, img, list, py) {
    host.querySelectorAll(":scope > .det").forEach((d) => d.remove());
    const r = shown(img, "cover", .5, py);
    if (!r) return;
    list.forEach(([x, y, w, h, score]) => {
      const d = document.createElement("span");
      d.className = "det";
      Object.assign(d.style, { left: r.x + x * r.w + "px", top: r.y + y * r.h + "px", width: w * r.w + "px", height: h * r.h + "px" });
      if (score != null && w * r.w >= 34) d.innerHTML = `<b>face ${(+score).toFixed(2)}</b>`;   // no label on tiny faces in crowds
      host.appendChild(d);
    });
  }

  // portraits: home strip (object-position: center 30%) and round photos of the Team page (centred)
  document.querySelectorAll(".pcard img.pavatar, .person img.avatar").forEach((img) => {
    const py = img.classList.contains("pavatar") ? .3 : .5;
    const b = CV.faces[key(img)];
    if (!b) return;
    let host = img.parentElement.classList.contains("av-wrap") ? img.parentElement : null;
    if (!host) { host = document.createElement("span"); host.className = "det-wrap det-solo"; img.before(host); host.appendChild(img); }
    host.classList.add("det-wrap");
    whenLoaded(img, () => boxes(host, img, [b], py));
  });

  // lab photos on the home page: every face in the picture
  document.querySelectorAll("#home-gallery .g-item").forEach((item) => {
    const img = item.querySelector("img:not(.dp)"), list = img && CV.photoFaces[key(img)];
    if (!list) return;
    item.classList.add("det-wrap", "det-many");
    whenLoaded(img, () => boxes(item, img, list, .5));
  });

  // research images: ORB keypoints with their scale and orientation (the image is shown with object-fit: contain)
  function keypoints(img) {
    const kps = CV.keypoints[key(img)], box = img.closest(".slide-img");
    if (!kps || !box) return;
    box.classList.add("kp-wrap");
    box.querySelectorAll(".kp").forEach((n) => n.remove());
    const r = shown(img, "contain", .5, .5);
    if (!r) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "kp"); svg.setAttribute("viewBox", `0 0 ${r.w} ${r.h}`); svg.setAttribute("aria-hidden", "true");
    Object.assign(svg.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
    svg.innerHTML = kps.map(([x, y, s, a], i) => {
      const cx = x * r.w, cy = y * r.h, rad = Math.max(4, Math.min(22, s * r.w / 2)), t = a * Math.PI / 180;
      return `<g style="--d:${i * 18}ms"><circle cx="${cx}" cy="${cy}" r="${rad}"/><line x1="${cx}" y1="${cy}" x2="${cx + rad * Math.cos(t)}" y2="${cy + rad * Math.sin(t)}"/><circle class="c" cx="${cx}" cy="${cy}" r="1.4"/></g>`;
    }).join("");
    box.appendChild(svg);
  }
  document.querySelectorAll(".slide-img img").forEach((img) => {
    whenLoaded(img, () => keypoints(img));
    img.addEventListener("load", () => keypoints(img));        // figures named without extension load a second time
  });

})();
