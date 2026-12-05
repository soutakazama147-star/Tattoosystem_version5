// public/js/open-image.js
// Plain script (NO import/export). Load it BEFORE clientdashboard.js and report.js.

(function () {
    // Turn the saved "reference" value into a URL the browser can load.
    function getReferenceUrl(ref) {
        if (!ref || typeof ref !== "string") return "";
        ref = ref.trim();
        if (!ref) return "";
        if (/^(https?:)?\/\//i.test(ref) || ref.startsWith("data:")) return ref;
        if (ref.startsWith("/")) return ref;
        return "/" + ref.replace(/^public\//, "");
    }

    function ensureModal() {
        let modal = document.getElementById("referenceModal");
        if (modal) return modal;

        modal = document.createElement("div");
        modal.id = "referenceModal";
        modal.style.cssText =
            "display:none;position:fixed;inset:0;background:rgba(0,0,0,.85);" +
            "z-index:99999;align-items:center;justify-content:center;flex-direction:column;gap:12px;padding:20px;";

        modal.innerHTML =
            '<button type="button" id="referenceClose" style="position:absolute;top:16px;right:20px;' +
            'font-size:32px;background:none;border:none;color:#fff;cursor:pointer;">&times;</button>' +
            '<img id="referenceImg" alt="Reference photo" style="max-width:90vw;max-height:75vh;' +
            'border-radius:8px;object-fit:contain;background:#222;">' +
            '<p id="referenceMsg" style="color:#fff;margin:0;"></p>' +
            '<div id="referenceAdmin" style="display:none;gap:8px;align-items:center;">' +
            '<input type="file" id="referenceFile" accept="image/*" style="color:#fff;">' +
            '<button type="button" id="referenceSave" style="padding:6px 14px;cursor:pointer;">Replace photo</button>' +
            "</div>";

        document.body.appendChild(modal);

        modal.addEventListener("click", function (e) {
            if (e.target === modal) closeReferenceModal();
        });
        document.getElementById("referenceClose").addEventListener("click", closeReferenceModal);
        document.addEventListener("keydown", function (e) {
            if (e.key === "Escape") closeReferenceModal();
        });

        return modal;
    }

    function closeReferenceModal() {
        const modal = document.getElementById("referenceModal");
        if (modal) modal.style.display = "none";
    }

    // openReferenceImage(appointment, { admin: true, onUpdated: fn })
    // `appointment` can be the whole appointment object OR just the path string.
    function openReferenceImage(appointment, options) {
        options = options || {};

        const modal = ensureModal();
        const img = document.getElementById("referenceImg");
        const msg = document.getElementById("referenceMsg");
        const adminBox = document.getElementById("referenceAdmin");
        const fileInput = document.getElementById("referenceFile");
        const saveBtn = document.getElementById("referenceSave");

        const ref = typeof appointment === "string" ? appointment : (appointment && appointment.reference);
        const url = getReferenceUrl(ref);

        msg.textContent = "";
        img.style.display = "block";

        img.onerror = function () {
            img.style.display = "none";
            msg.textContent = "Image not found: " + url;
        };

        if (url) {
            img.src = url;
        } else {
            img.removeAttribute("src");
            img.style.display = "none";
            msg.textContent = "No reference photo uploaded.";
        }

        // Admin-only: replace the photo
        const canReplace = options.admin && appointment && appointment._id;
        adminBox.style.display = canReplace ? "flex" : "none";
        fileInput.value = "";

        saveBtn.onclick = async function () {
            if (!fileInput.files.length) {
                msg.textContent = "Please choose an image file.";
                return;
            }

            const fd = new FormData();
            fd.append("reference", fileInput.files[0]);

            try {
                const res = await fetch("/api/appointments/admin/" + appointment._id + "/reference", {
                    method: "PUT",
                    body: fd,
                    credentials: "same-origin"
                });
                const data = await res.json();

                if (!data.success) {
                    msg.textContent = data.message || "Failed to update photo.";
                    return;
                }

                appointment.reference = data.appointment.reference;
                img.style.display = "block";
                img.src = getReferenceUrl(data.appointment.reference) + "?t=" + Date.now();
                msg.textContent = "Photo updated.";

                if (typeof options.onUpdated === "function") options.onUpdated(data.appointment);
            } catch (err) {
                console.error(err);
                msg.textContent = "Failed to update photo.";
            }
        };

        modal.style.display = "flex";
    }

    // Expose globally so other scripts can call them
    window.getReferenceUrl = getReferenceUrl;
    window.openReferenceImage = openReferenceImage;
    window.closeReferenceModal = closeReferenceModal;
})();