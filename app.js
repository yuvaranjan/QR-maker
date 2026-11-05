(() => {
  const state = {
    type: "url",
    fg: "#0F172A",
    bg: "#FFFFFF",
    style: "square",
    errorLevel: "M",
    margin: 4,
    exportSize: 1024,
    logoDataUrl: null,
    logoSizePct: 20,
    matrix: null,
  };

  const els = {
    tabs: document.querySelectorAll(".tab"),
    panes: document.querySelectorAll(".tab-pane"),
    urlInput: document.getElementById("input-url"),
    charCount: document.getElementById("char-count"),
    wifiSsid: document.getElementById("wifi-ssid"),
    wifiSecurity: document.getElementById("wifi-security"),
    wifiPassword: document.getElementById("wifi-password"),
    wifiPasswordWrap: document.getElementById("wifi-password-wrap"),
    wifiHidden: document.getElementById("wifi-hidden"),
    vcardFirst: document.getElementById("vcard-first"),
    vcardLast: document.getElementById("vcard-last"),
    vcardPhone: document.getElementById("vcard-phone"),
    vcardEmail: document.getElementById("vcard-email"),
    vcardOrg: document.getElementById("vcard-org"),
    vcardUrl: document.getElementById("vcard-url"),
    emailTo: document.getElementById("email-to"),
    emailSubject: document.getElementById("email-subject"),
    emailBody: document.getElementById("email-body"),
    colorFg: document.getElementById("color-fg"),
    colorFgHex: document.getElementById("color-fg-hex"),
    colorBg: document.getElementById("color-bg"),
    colorBgHex: document.getElementById("color-bg-hex"),
    swatches: document.querySelectorAll(".swatch"),
    contrastWarning: document.getElementById("contrast-warning"),
    moduleStyle: document.getElementById("module-style"),
    errorLevel: document.getElementById("error-level"),
    quietZone: document.getElementById("quiet-zone"),
    quietZoneVal: document.getElementById("quiet-zone-val"),
    exportSize: document.getElementById("export-size"),
    logoInput: document.getElementById("logo-input"),
    logoLabel: document.getElementById("logo-label"),
    logoClear: document.getElementById("logo-clear"),
    logoSizeWrap: document.getElementById("logo-size-wrap"),
    logoSize: document.getElementById("logo-size"),
    logoSizeVal: document.getElementById("logo-size-val"),
    qrContainer: document.getElementById("qr-container"),
    statusMsg: document.getElementById("status-msg"),
    btnPng: document.getElementById("btn-download-png"),
    btnSvg: document.getElementById("btn-download-svg"),
    btnCopy: document.getElementById("btn-copy-png"),
  };

  function escapeWifi(str) {
    return str.replace(/([\\;,:"])/g, "\\$1");
  }

  function buildPayload() {
    switch (state.type) {
      case "url": {
        const val = els.urlInput.value;
        els.charCount.textContent = `${val.length} character${val.length === 1 ? "" : "s"}`;
        return val.trim();
      }
      case "wifi": {
        const ssid = els.wifiSsid.value.trim();
        if (!ssid) return "";
        const sec = els.wifiSecurity.value;
        const pass = sec === "nopass" ? "" : els.wifiPassword.value;
        const hidden = els.wifiHidden.checked ? "true" : "false";
        return `WIFI:T:${sec};S:${escapeWifi(ssid)};P:${escapeWifi(pass)};H:${hidden};;`;
      }
      case "vcard": {
        const first = els.vcardFirst.value.trim();
        const last = els.vcardLast.value.trim();
        const phone = els.vcardPhone.value.trim();
        const email = els.vcardEmail.value.trim();
        const org = els.vcardOrg.value.trim();
        const url = els.vcardUrl.value.trim();
        if (!first && !last && !phone && !email && !org && !url) return "";
        const full = [first, last].filter(Boolean).join(" ");
        const lines = ["BEGIN:VCARD", "VERSION:3.0"];
        if (last || first) lines.push(`N:${last};${first};;;`);
        if (full) lines.push(`FN:${full}`);
        if (org) lines.push(`ORG:${org}`);
        if (phone) lines.push(`TEL:${phone}`);
        if (email) lines.push(`EMAIL:${email}`);
        if (url) lines.push(`URL:${url}`);
        lines.push("END:VCARD");
        return lines.join("\n");
      }
      case "email": {
        const to = els.emailTo.value.trim();
        const subject = els.emailSubject.value.trim();
        const body = els.emailBody.value.trim();
        if (!to && !subject && !body) return "";
        const params = new URLSearchParams();
        if (subject) params.set("subject", subject);
        if (body) params.set("body", body);
        const q = params.toString().replace(/\+/g, "%20");
        return `mailto:${to}${q ? `?${q}` : ""}`;
      }
      default:
        return "";
    }
  }

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return null;
    const n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function luminance([r, g, b]) {
    const [rs, gs, bs] = [r, g, b].map((c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
  }

  function updateContrastWarning() {
    const fg = hexToRgb(state.fg);
    const bg = hexToRgb(state.bg);
    if (!fg || !bg) {
      els.contrastWarning.hidden = true;
      return;
    }
    const l1 = luminance(fg);
    const l2 = luminance(bg);
    const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    els.contrastWarning.hidden = ratio >= 3.0;
  }

  function isFinderPattern(r, c, count) {
    const inTop = r < 7;
    const inBottom = r >= count - 7;
    const inLeft = c < 7;
    const inRight = c >= count - 7;
    return (inTop && inLeft) || (inTop && inRight) || (inBottom && inLeft);
  }

  function buildSvg(qr) {
    const count = qr.getModuleCount();
    const margin = state.margin;
    const total = count + margin * 2;
    const svgNs = "http://www.w3.org/2000/svg";

    const svg = document.createElementNS(svgNs, "svg");
    svg.setAttribute("xmlns", svgNs);
    svg.setAttribute("viewBox", `0 0 ${total} ${total}`);
    svg.setAttribute("shape-rendering", state.style === "square" ? "crispEdges" : "geometricPrecision");

    const bgRect = document.createElementNS(svgNs, "rect");
    bgRect.setAttribute("width", total);
    bgRect.setAttribute("height", total);
    bgRect.setAttribute("fill", state.bg);
    svg.appendChild(bgRect);

    const group = document.createElementNS(svgNs, "g");
    group.setAttribute("fill", state.fg);

    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (!qr.isDark(r, c)) continue;
        const x = c + margin;
        const y = r + margin;
        const finder = isFinderPattern(r, c, count);

        if (state.style === "dots" && !finder) {
          const circle = document.createElementNS(svgNs, "circle");
          circle.setAttribute("cx", (x + 0.5).toFixed(2));
          circle.setAttribute("cy", (y + 0.5).toFixed(2));
          circle.setAttribute("r", "0.42");
          group.appendChild(circle);
        } else {
          const rect = document.createElementNS(svgNs, "rect");
          rect.setAttribute("x", x);
          rect.setAttribute("y", y);
          rect.setAttribute("width", "1");
          rect.setAttribute("height", "1");
          if (state.style === "rounded" || (state.style === "dots" && finder)) {
            rect.setAttribute("rx", "0.24");
          }
          group.appendChild(rect);
        }
      }
    }

    svg.appendChild(group);

    if (state.logoDataUrl) {
      const logoSize = (count * state.logoSizePct) / 100;
      const pad = logoSize * 0.14;
      const boxSize = logoSize + pad * 2;
      const boxPos = (total - boxSize) / 2;
      const logoPos = (total - logoSize) / 2;

      const padRect = document.createElementNS(svgNs, "rect");
      padRect.setAttribute("x", boxPos.toFixed(2));
      padRect.setAttribute("y", boxPos.toFixed(2));
      padRect.setAttribute("width", boxSize.toFixed(2));
      padRect.setAttribute("height", boxSize.toFixed(2));
      padRect.setAttribute("rx", (boxSize * 0.12).toFixed(2));
      padRect.setAttribute("fill", state.bg);
      svg.appendChild(padRect);

      const img = document.createElementNS(svgNs, "image");
      img.setAttribute("href", state.logoDataUrl);
      img.setAttribute("x", logoPos.toFixed(2));
      img.setAttribute("y", logoPos.toFixed(2));
      img.setAttribute("width", logoSize.toFixed(2));
      img.setAttribute("height", logoSize.toFixed(2));
      img.setAttribute("preserveAspectRatio", "xMidYMid meet");
      svg.appendChild(img);
    }

    return svg;
  }

  function setExportsEnabled(enabled) {
    els.btnPng.disabled = !enabled;
    els.btnSvg.disabled = !enabled;
    els.btnCopy.disabled = !enabled;
  }

  function render() {
    const payload = buildPayload();
    els.qrContainer.innerHTML = "";
    state.matrix = null;

    if (!payload) {
      els.statusMsg.textContent = "Enter content to generate a QR code.";
      setExportsEnabled(false);
      return;
    }

    try {
      const level = state.logoDataUrl ? "H" : state.errorLevel;
      const qr = window.qrcode(0, level);
      qr.addData(payload);
      qr.make();
      state.matrix = qr;

      const svg = buildSvg(qr);
      els.qrContainer.appendChild(svg);
      els.statusMsg.textContent = `${qr.getModuleCount()}×${qr.getModuleCount()} modules · Level ${level}`;
      setExportsEnabled(true);
    } catch {
      els.statusMsg.textContent = "Content exceeds QR capacity.";
      setExportsEnabled(false);
    }
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.fill();
  }

  function renderCanvas(size) {
    return new Promise((resolve) => {
      const qr = state.matrix;
      const count = qr.getModuleCount();
      const total = count + state.margin * 2;
      const scale = size / total;

      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = state.bg;
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = state.fg;

      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (!qr.isDark(r, c)) continue;
          const x = (c + state.margin) * scale;
          const y = (r + state.margin) * scale;
          const finder = isFinderPattern(r, c, count);

          if (state.style === "dots" && !finder) {
            ctx.beginPath();
            ctx.arc(x + scale / 2, y + scale / 2, scale * 0.42, 0, Math.PI * 2);
            ctx.fill();
          } else if (state.style === "rounded" || (state.style === "dots" && finder)) {
            drawRoundedRect(ctx, x, y, scale, scale, scale * 0.24);
          } else {
            ctx.fillRect(Math.floor(x), Math.floor(y), Math.ceil(scale), Math.ceil(scale));
          }
        }
      }

      if (!state.logoDataUrl) {
        resolve(canvas);
        return;
      }

      const img = new Image();
      img.onload = () => {
        const logoSize = (count * scale * state.logoSizePct) / 100;
        const pad = logoSize * 0.14;
        const boxSize = logoSize + pad * 2;
        const boxPos = (size - boxSize) / 2;
        const logoPos = (size - logoSize) / 2;

        ctx.fillStyle = state.bg;
        drawRoundedRect(ctx, boxPos, boxPos, boxSize, boxSize, boxSize * 0.12);
        ctx.drawImage(img, logoPos, logoPos, logoSize, logoSize);
        resolve(canvas);
      };
      img.onerror = () => resolve(canvas);
      img.src = state.logoDataUrl;
    });
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function syncColor(which, hex) {
    const normalized = hex.startsWith("#") ? hex.toUpperCase() : `#${hex.toUpperCase()}`;
    if (!/^#[0-9A-F]{6}$/.test(normalized)) return;
    if (which === "fg") {
      state.fg = normalized;
      els.colorFg.value = normalized;
      els.colorFgHex.value = normalized;
    } else {
      state.bg = normalized;
      els.colorBg.value = normalized;
      els.colorBgHex.value = normalized;
    }
    updateContrastWarning();
    render();
  }

  // Event listeners
  els.tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      state.type = tab.dataset.type;
      els.tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle("is-active", active);
        t.setAttribute("aria-selected", String(active));
      });
      els.panes.forEach((p) => {
        p.classList.toggle("is-active", p.dataset.pane === state.type);
      });
      render();
    });
  });

  [
    els.urlInput,
    els.wifiSsid,
    els.wifiPassword,
    els.vcardFirst,
    els.vcardLast,
    els.vcardPhone,
    els.vcardEmail,
    els.vcardOrg,
    els.vcardUrl,
    els.emailTo,
    els.emailSubject,
    els.emailBody,
  ].forEach((input) => input.addEventListener("input", render));

  els.wifiSecurity.addEventListener("change", () => {
    els.wifiPasswordWrap.hidden = els.wifiSecurity.value === "nopass";
    render();
  });
  els.wifiHidden.addEventListener("change", render);

  els.colorFg.addEventListener("input", (e) => syncColor("fg", e.target.value));
  els.colorFgHex.addEventListener("input", (e) => syncColor("fg", e.target.value));
  els.colorBg.addEventListener("input", (e) => syncColor("bg", e.target.value));
  els.colorBgHex.addEventListener("input", (e) => syncColor("bg", e.target.value));

  els.swatches.forEach((btn) => {
    btn.addEventListener("click", () => {
      syncColor("fg", btn.dataset.fg);
      syncColor("bg", btn.dataset.bg);
    });
  });

  els.moduleStyle.addEventListener("change", (e) => {
    state.style = e.target.value;
    render();
  });

  els.errorLevel.addEventListener("change", (e) => {
    state.errorLevel = e.target.value;
    render();
  });

  els.quietZone.addEventListener("input", (e) => {
    state.margin = Number(e.target.value);
    els.quietZoneVal.textContent = String(state.margin);
    render();
  });

  els.exportSize.addEventListener("change", (e) => {
    state.exportSize = Number(e.target.value);
  });

  els.logoInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      state.logoDataUrl = String(reader.result);
      els.logoLabel.textContent = file.name;
      els.logoClear.hidden = false;
      els.logoSizeWrap.hidden = false;
      els.errorLevel.value = "H";
      els.errorLevel.disabled = true;
      render();
    };
    reader.readAsDataURL(file);
  });

  els.logoClear.addEventListener("click", () => {
    state.logoDataUrl = null;
    els.logoInput.value = "";
    els.logoLabel.textContent = "Choose image";
    els.logoClear.hidden = true;
    els.logoSizeWrap.hidden = true;
    els.errorLevel.disabled = false;
    els.errorLevel.value = state.errorLevel;
    render();
  });

  els.logoSize.addEventListener("input", (e) => {
    state.logoSizePct = Number(e.target.value);
    els.logoSizeVal.textContent = `${state.logoSizePct}%`;
    render();
  });

  els.btnSvg.addEventListener("click", () => {
    if (!state.matrix) return;
    const svg = buildSvg(state.matrix);
    svg.setAttribute("width", String(state.exportSize));
    svg.setAttribute("height", String(state.exportSize));
    const xml = new XMLSerializer().serializeToString(svg);
    downloadBlob(new Blob([xml], { type: "image/svg+xml;charset=utf-8" }), "qr-code.svg");
  });

  els.btnPng.addEventListener("click", async () => {
    if (!state.matrix) return;
    const canvas = await renderCanvas(state.exportSize);
    canvas.toBlob((blob) => {
      if (blob) downloadBlob(blob, "qr-code.png");
    }, "image/png");
  });

  els.btnCopy.addEventListener("click", async () => {
    if (!state.matrix) return;
    const original = els.btnCopy.textContent;
    try {
      const canvas = await renderCanvas(state.exportSize);
      const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      els.btnCopy.textContent = "Copied";
    } catch {
      els.btnCopy.textContent = "Unavailable";
    }
    setTimeout(() => {
      els.btnCopy.textContent = original;
    }, 1500);
  });

  updateContrastWarning();
  render();
})();
