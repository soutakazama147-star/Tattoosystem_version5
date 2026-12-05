// public/js/modal-ui.js
// Connects the new booking modal (reference image, style cards, calendar, time chips, summary)
// to the real form fields that clientdashboard.js already uses:
//   #tattooType, #date, #time, #tattooSize, #placement, #placementSide, #artist
// Load it AFTER clientdashboard.js.
//
// Needs in the HTML: <input type="file" id="reference"> placed BEFORE #styleGrid,
// and <small id="imageHint"></small> under it.
// The uploaded file name picks the Tattoo Placement (fullsleeve.jpg -> Full Sleeve,
// innerforearm.jpg -> Inner Forearm, behindtheear.jpg -> Behind The Ear ...).
// The placement also limits the Side and picks the Size automatically.
//
// NEW: the Tattoo Placement dropdown is now filled with the COMPLETE body parts list
// (Arms, Hands, Head & Face, Chest, Back, Abdomen & Waist, Legs, Feet) - see PLACEMENT_GROUPS.
// Options already in your HTML (e.g. "Full Sleeve — ₱5,000") are re-used, so any price
// text / value that clientdashboard.js depends on is kept.
//
// "Choose Design" from the gallery (photos.js) opens /clientdashboard?design=...&image=...
// That design counts as the reference image, so any file name is accepted.
//
// SAVING: this file saves the booking by itself (see saveBooking below). No receipt popup.
// Route: POST /api/appointments (server.js)

document.addEventListener('DOMContentLoaded', function () {

    var PH_TIMEZONE = 'Asia/Manila';
    var OPEN_MIN = 8 * 60;
    var CLOSE_MIN = 17 * 60;
    var STEP = 30;

    // ====== SAVE SETTINGS (tugma sa server.js mo) ======
    var SAVE_URL = '/api/appointments';
    var SAVE_METHOD = 'POST';
    var SAVE_AS = 'formdata';
    // ========================================================

    // ====== COMPLETE TATTOO PLACEMENT LIST ======
    var PLACEMENT_GROUPS = [
        { label: 'Arms', items: [
            'Shoulder', 'Upper arm', 'Outer arm', 'Inner arm', 'Forearm', 'Inner forearm',
            'Outer forearm', 'Bicep', 'Tricep', 'Elbow', 'Inner elbow', 'Outer elbow',
            'Wrist', 'Inner wrist', 'Outer wrist', 'Full sleeve', 'Half sleeve',
            'Quarter sleeve', 'Three-quarter sleeve', 'Wrap-around arm',
            'Upper arm sleeve', 'Forearm sleeve'
        ] },
        { label: 'Hands', items: [
            'Back of hand', 'Palm', 'Knuckles', 'Fingers', 'Thumb', 'Index finger',
            'Middle finger', 'Ring finger', 'Little finger', 'Finger sides',
            'Finger joints', 'Hand wrap-around'
        ] },
        { label: 'Head and Face', items: [
            'Forehead', 'Temple', 'Side of head', 'Scalp', 'Behind the ear', 'Outer ear',
            'Cheek', 'Jawline', 'Chin', 'Neck', 'Back of neck', 'Side of neck', 'Front of neck'
        ] },
        { label: 'Chest', items: [
            'Upper chest', 'Center chest', 'Left chest', 'Right chest', 'Collarbone',
            'Sternum', 'Under collarbone', 'Side chest', 'Rib cage', 'Under chest',
            'Upper breast area'
        ] },
        { label: 'Back', items: [
            'Upper back', 'Middle back', 'Lower back', 'Full back', 'Left shoulder blade',
            'Right shoulder blade', 'Spine', 'Back of shoulders', 'Side back'
        ] },
        { label: 'Abdomen and Waist', items: [
            'Upper abdomen', 'Lower abdomen', 'Center abdomen', 'Left abdomen',
            'Right abdomen', 'Belly area', 'Waist', 'Side waist', 'Flank', 'Hip area'
        ] },
        { label: 'Legs', items: [
            'Upper thigh', 'Front thigh', 'Inner thigh', 'Outer thigh', 'Back thigh',
            'Quadriceps area', 'Hamstring area', 'Knee', 'Kneecap', 'Behind the knee',
            'Shin', 'Calf', 'Outer calf', 'Inner calf', 'Back of calf', 'Full leg sleeve',
            'Half leg sleeve', 'Wrap-around leg'
        ] },
        { label: 'Feet', items: [
            'Ankle', 'Inner ankle', 'Outer ankle', 'Back of ankle', 'Top of foot',
            'Side of foot', 'Sole of foot', 'Toes', 'Toe joints', 'Heel'
        ] }
    ];
    // ========================================================

    var form = document.getElementById('appointmentForm');
    if (!form) { return; }

    var styleGrid = document.getElementById('styleGrid');
    var calGrid = document.getElementById('calGrid');
    var calLabel = document.getElementById('calLabel');
    var calPrev = document.getElementById('calPrev');
    var calNext = document.getElementById('calNext');
    var timeGrid = document.getElementById('timeGrid');

    var typeSelect = document.getElementById('tattooType');
    var dateInput = document.getElementById('date');
    var timeInput = document.getElementById('time');
    var artistSelect = document.getElementById('artist');
    var sizeSelect = document.getElementById('tattooSize');
    var placementSelect = document.getElementById('placement');
    var sideSelect = document.getElementById('placementSide');
    var placementOther = document.getElementById('placementOther');

    var imageInput = document.getElementById('reference');
    var imageHint = document.getElementById('imageHint');

    var hasImage = false;
    var designImage = '';   // image URL galing sa "Choose Design"
    var saving = false;
    var justSaved = false;
    var lastSaved = null;
    var WAIT_FLAG = 'totsShowWaiting';
    var bookedDates = {};   // { 'YYYY-MM-DD': true } - may appointment na
    var DATE_TAKEN_MSG = 'There is already an appointment scheduled on this date. Please choose another date.';
    var LOCK_MSG = 'Mag-insert muna ng reference image (hal. fullsleeve.jpg) bago pumili ng style.';

    // ---------- helpers ----------

    function pad(n) { return String(n).padStart(2, '0'); }

    function phNow() {
        var parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: PH_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hour12: false
        }).formatToParts(new Date());

        function get(t) {
            return parts.find(function (p) { return p.type === t; }).value;
        }

        var h = get('hour') === '24' ? '00' : get('hour');

        return {
            year: Number(get('year')),
            month: Number(get('month')) - 1,
            date: get('year') + '-' + get('month') + '-' + get('day'),
            time: h + ':' + get('minute')
        };
    }

    function label12(value) {
        var p = value.split(':');
        var h = Number(p[0]);
        var s = h >= 12 ? 'PM' : 'AM';
        h = h % 12 || 12;
        return h + ':' + p[1] + ' ' + s;
    }

    function prettyDate(value) {
        if (!value) { return '-'; }
        var p = value.split('-');
        return new Date(p[0], Number(p[1]) - 1, p[2]).toLocaleDateString('en-US', {
            year: 'numeric', month: 'long', day: 'numeric'
        });
    }

    function fire(el) {
        el.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Minimal styles (low specificity so your Modal.css can override them)
    var css = document.createElement('style');
    css.textContent =
        ':where(.style-grid){display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-bottom:12px}' +
        ':where(.style-card){padding:10px;border:1px solid #ccc;border-radius:8px;background:#fff;cursor:pointer;font-size:13px}' +
        ':where(.style-card.selected){border-color:#c0392b;background:#fdeceb;font-weight:600}' +
        ':where(.style-card.locked){opacity:.45;cursor:not-allowed}' +
        ':where(.cal-grid){display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin-bottom:12px}' +
        ':where(.cal-head){text-align:center;font-size:11px;color:#777}' +
        ':where(.cal-day){padding:6px 0;border:1px solid #ddd;border-radius:6px;background:#fff;cursor:pointer}' +
        ':where(.cal-day.selected){background:#c0392b;color:#fff;border-color:#c0392b}' +
        ':where(.cal-day:disabled){opacity:.35;cursor:not-allowed}' +
        ':where(.cal-day.booked){background:#f0f0f0;color:#999;text-decoration:line-through}' +
        ':where(.time-grid){display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:12px}' +
        ':where(.time-chip){padding:6px 0;border:1px solid #ccc;border-radius:6px;background:#fff;cursor:pointer;font-size:12px}' +
        ':where(.time-chip.selected){background:#c0392b;color:#fff;border-color:#c0392b}' +
        ':where(.time-chip:disabled){opacity:.35;cursor:not-allowed}' +
        '.native-proxy{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}';
    document.head.appendChild(css);

    // ---------- "DATE NOT AVAILABLE" MODAL (pamalit sa alert) ----------

    var dateModalCss = document.createElement('style');
    dateModalCss.textContent =
        '#dateTakenModal{position:fixed;inset:0;z-index:10001;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.7);padding:16px}' +
        '#dateTakenModal.open{display:flex}' +
        '#dateTakenModal .dt-box{background:#16161b;color:#f2f2f2;border:1px solid rgba(255,255,255,.12);border-radius:14px;max-width:400px;width:100%;padding:28px 24px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.6)}' +
        '#dateTakenModal h3{margin:0 0 8px;font-size:20px}' +
        '#dateTakenModal .dt-text{margin:0;color:#b9b9c2;font-size:14px;line-height:1.5}' +
        '#dateTakenModal .dt-ok{margin-top:20px;width:100%;padding:10px;border:0;border-radius:8px;background:#c0392b;color:#fff;font-size:14px;cursor:pointer}';
    document.head.appendChild(dateModalCss);

    var dateTakenModal = document.createElement('div');
    dateTakenModal.id = 'dateTakenModal';
    dateTakenModal.setAttribute('role', 'dialog');
    dateTakenModal.setAttribute('aria-modal', 'true');
    document.body.appendChild(dateTakenModal);

    function closeDateTaken() {
        dateTakenModal.classList.remove('open');
    }

    function showDateTaken() {
        dateTakenModal.innerHTML = '';

        var box = document.createElement('div');
        box.className = 'dt-box';

        var title = document.createElement('h3');
        title.textContent = 'Date Not Available';

        var text = document.createElement('p');
        text.className = 'dt-text';
        text.textContent = DATE_TAKEN_MSG;

        var ok = document.createElement('button');
        ok.type = 'button';
        ok.className = 'dt-ok';
        ok.textContent = 'Choose Another Date';

        box.appendChild(title);
        box.appendChild(text);
        box.appendChild(ok);
        dateTakenModal.appendChild(box);
        dateTakenModal.classList.add('open');
    }

    dateTakenModal.addEventListener('click', function (e) {
        if (e.target === dateTakenModal || e.target.classList.contains('dt-ok')) {
            closeDateTaken();
        }
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && dateTakenModal.classList.contains('open')) {
            closeDateTaken();
        }
    });

    // The real fields are hidden behind the cards/calendar/chips, so the browser
    // cannot focus them for its own "required" popup. We validate in JS instead.
    [typeSelect, dateInput, timeInput].forEach(function (el) {
        if (el) { el.required = false; }
    });

    // ---------- REFERENCE IMAGE (required before choosing a style) ----------

    // "Full Sleeve — ₱5,000"  ->  "fullsleeve"
    function norm(s) {
        return String(s || '').toLowerCase()
            .replace(/\s+\u2014.*$/, '')
            .replace(/[^a-z0-9]/g, '');
    }

    function optionLabel(o) {
        return o.textContent.replace(/\s+\u2014.*$/, '').trim();
    }

    // ---------- BUILD THE FULL PLACEMENT DROPDOWN ----------

    function buildPlacementOptions() {
        if (!placementSelect) { return; }

        var current = placementSelect.value;
        var existing = {};
        var placeholder = null;
        var otherOpt = null;

        Array.prototype.slice.call(placementSelect.options).forEach(function (o) {
            if (!o.value) { placeholder = o; return; }
            if (o.value === 'Other') { otherOpt = o; return; }
            existing[norm(o.value)] = o;
        });

        var used = {};
        placementSelect.innerHTML = '';

        placementSelect.appendChild(placeholder || new Option('Select placement', ''));

        PLACEMENT_GROUPS.forEach(function (g) {
            var og = document.createElement('optgroup');
            og.label = g.label;

            g.items.forEach(function (name) {
                var key = norm(name);
                if (used[key]) { return; }          // iwas duplicate
                used[key] = true;
                og.appendChild(existing[key] || new Option(name, name));
            });

            if (og.children.length) { placementSelect.appendChild(og); }
        });

        // Mga lumang option sa HTML mo na wala sa listahan (para hindi mawala)
        var extras = Object.keys(existing).filter(function (k) { return !used[k]; });
        if (extras.length) {
            var more = document.createElement('optgroup');
            more.label = 'More';
            extras.forEach(function (k) { more.appendChild(existing[k]); });
            placementSelect.appendChild(more);
        }

        placementSelect.appendChild(otherOpt || new Option('Other', 'Other'));

        placementSelect.value = current;
    }

    // "Other" is skipped: it needs a typed description, so it has no file name.
    function validPlacementNames() {
        var names = [];
        if (!placementSelect) { return names; }
        for (var i = 0; i < placementSelect.options.length; i++) {
            var o = placementSelect.options[i];
            if (o.value && o.value !== 'Other') { names.push(norm(o.value) + '.jpg'); }
        }
        return names;
    }

    // The placement name only has to be INSIDE the file name, so
    // "fullsleeverightarm.jpg" -> Full Sleeve. The longest match wins
    // (innerforearm.jpg -> Inner Forearm, not Forearm).
    function findPlacementOption(fileName) {
        var base = norm(fileName.replace(/\.[^.]+$/, ''));
        if (!base || !placementSelect) { return null; }
        var best = null;
        var bestLen = 0;
        for (var i = 0; i < placementSelect.options.length; i++) {
            var o = placementSelect.options[i];
            if (!o.value || o.value === 'Other') { continue; }
            var key = norm(o.value);
            if (base.indexOf(key) !== -1 && key.length > bestLen) {
                best = o;
                bestLen = key.length;
            }
        }
        return best;
    }

    // "left" / "right" / "center" in the file name also fills the Side field.
    function findSide(fileName) {
        var base = norm(fileName.replace(/\.[^.]+$/, ''));
        if (base.indexOf('left') !== -1) { return 'Left'; }
        if (base.indexOf('right') !== -1) { return 'Right'; }
        if (base.indexOf('center') !== -1 || base.indexOf('centre') !== -1) { return 'Center'; }
        return '';
    }

    // ---------- SIDE RULES (depende sa placement) ----------

    // Center lang (nasa gitna ng katawan)
    var CENTER_ONLY = [
        'fullchest', 'centerchest', 'sternum', 'forehead', 'chin', 'scalp',
        'backofneck', 'frontofneck', 'upperback', 'middleback', 'lowerback', 'fullback',
        'spine', 'backofshoulders', 'upperabdomen', 'lowerabdomen', 'centerabdomen',
        'bellyarea'
    ];

    function getAllowedSides(placement) {
        var p = norm(placement);
        var all = ['left', 'right', 'center'];

        if (!p || p === 'other') { return all; }

        if (CENTER_ONLY.indexOf(p) !== -1) { return ['center']; }

        // Nakasulat na ang side sa pangalan (Left chest, Right shoulder blade, ...)
        if (p.indexOf('left') === 0) { return ['left']; }
        if (p.indexOf('right') === 0) { return ['right']; }

        // Left o Right lang
        if (/sleeve|arm|bicep|tricep|elbow|wrist|hand|palm|knuckle|finger|thumb|shoulder|temple|sideofhead|ear|cheek|jawline|sideofneck|collarbone|sidechest|ribcage|sideback|sidewaist|flank|waist|hip|leg|thigh|quadricep|hamstring|knee|shin|calf|ankle|foot|heel|toe|sole/.test(p)) {
            return ['left', 'right'];
        }

        // Center lang (iba pang back / tiyan)
        if (/back|abdomen|belly/.test(p)) { return ['center']; }

        return all;   // Neck, Under chest, Upper breast area, at iba pa
    }

    function applySideRules() {
        if (!sideSelect || !placementSelect) { return; }

        var allowed = getAllowedSides(placementSelect.value);
        var before = sideSelect.value;
        var forced = '';

        for (var i = 0; i < sideSelect.options.length; i++) {
            var o = sideSelect.options[i];
            if (!o.value) { continue; }            // "Select side" placeholder
            var ok = allowed.indexOf(o.value.toLowerCase()) !== -1;
            o.disabled = !ok;
            o.hidden = !ok;
            if (ok && allowed.length === 1) { forced = o.value; }
        }

        if (forced) {
            sideSelect.value = forced;             // automatic Left / Right / Center
        } else if (before && allowed.indexOf(before.toLowerCase()) === -1) {
            sideSelect.value = '';                 // hindi pwede ang dating side
        }

        if (sideSelect.value !== before) { fire(sideSelect); }
    }

    // ---------- SIZE RULES (automatic size depende sa placement) ----------
    // Dito mo palitan kung gusto mong ibang size ang isang placement.

    var lastSizedPlacement = '';

    function getAutoSize(placement) {
        var p = norm(placement);
        if (!p || p === 'other') { return ''; }

        // Large
        if (/fullback|backpiece|fullchest|fullleg/.test(p)) { return 'large'; }

        // Small (chine-check bago ang medium para tama ang "back of neck", "back of hand")
        if (/wrist|hand|palm|knuckle|finger|thumb|ankle|foot|heel|toe|sole|^outerear|^behindthear|elbow|knee|neck|sternum|collarbone|temple|forehead|cheek|jawline|chin/.test(p)) {
            return 'small';
        }

        // Medium
        if (/sleeve|back|chest|arm|shoulder|thigh|quadricep|hamstring|leg|calf|shin|rib|breast|stomach|abdomen|belly|spine|hip|waist|flank|scalp|sideofhead/.test(p)) {
            return 'medium';
        }

        return '';   // walang rule: ang client ang pipili
    }

    function applySizeRules() {
        if (!sizeSelect || !placementSelect) { return; }

        // Minimalist: fixed size mula sa clientdashboard.js, huwag galawin
        if ((typeSelect && /minimal/i.test(typeSelect.value)) || sizeSelect.disabled) {
            lastSizedPlacement = '';
            return;
        }

        // Isang beses lang bawat bagong placement, para mapalitan pa rin ng client
        var placement = placementSelect.value;
        if (placement === lastSizedPlacement) { return; }
        lastSizedPlacement = placement;

        var size = getAutoSize(placement);
        if (!size) { return; }

        for (var i = 0; i < sizeSelect.options.length; i++) {
            var o = sizeSelect.options[i];
            if (!o.value || o.disabled) { continue; }
            if (norm(o.value).indexOf(size) === 0 || norm(o.textContent).indexOf(size) === 0) {
                if (sizeSelect.value !== o.value) {
                    sizeSelect.value = o.value;
                    fire(sizeSelect);   // para ma-update ng clientdashboard.js ang price
                }
                return;
            }
        }
    }

    function setHint(text, isError) {
        if (!imageHint) { return; }
        imageHint.textContent = text;
        imageHint.style.color = isError ? '#c0392b' : '#2e7d32';
    }

    if (imageInput) {
        imageInput.addEventListener('change', function () {
            var file = imageInput.files && imageInput.files[0];

            if (!file) {
                hasImage = !!designImage;
                setHint(designImage ? 'Design selected from gallery.' : '', false);
                syncStyleCards();
                return;
            }

            var match = findPlacementOption(file.name);

            if (!match) {
                imageInput.value = '';      // reject the file
                hasImage = !!designImage;   // kung may design na galing gallery, OK pa rin
                setHint(designImage
                    ? 'Design selected from gallery.'
                    : 'File name must contain a placement, e.g. ' +
                      validPlacementNames().slice(0, 4).join(', ') + ' ...', !designImage);
                syncStyleCards();
                return;
            }

            designImage = '';               // sariling upload na ang gagamitin
            hasImage = true;
            if (sideSelect) { sideSelect.value = ''; }   // burahin ang side ng lumang image
            placementSelect.value = match.value; // auto-select placement from file name
            lastSizedPlacement = '';             // bagong image = i-apply ulit ang size
            fire(placementSelect);

            var side = findSide(file.name);
            if (side && sideSelect &&
                getAllowedSides(match.value).indexOf(side.toLowerCase()) !== -1) {
                sideSelect.value = side;
                fire(sideSelect);
            }
            applySideRules();

            var finalSide = sideSelect ? sideSelect.value : '';
            setHint('Placement: ' + optionLabel(match) +
                (finalSide ? ' (' + finalSide + ')' : ' - pumili ng side'), false);
            sync();
        });
    }

    // ---------- STYLE CARDS ----------

    function buildStyleCards() {
        if (!styleGrid || !typeSelect) { return; }

        var html = '';

        for (var i = 0; i < typeSelect.options.length; i++) {
            var o = typeSelect.options[i];
            if (!o.value) { continue; }
            html += '<button type="button" class="style-card" data-value="' +
                o.value.replace(/"/g, '&quot;') + '">' + o.textContent + '</button>';
        }

        styleGrid.innerHTML = html;

        styleGrid.addEventListener('click', function (e) {
            var card = e.target.closest('.style-card');
            if (!card) { return; }

            if (!hasImage) {                // locked until image is inserted
                setHint(LOCK_MSG, true);
                return;
            }

            typeSelect.value = card.getAttribute('data-value');
            fire(typeSelect); // clientdashboard.js applies Minimalist fixed size + price
            sync();
        });
    }

    function syncStyleCards() {
        if (!styleGrid || !typeSelect) { return; }
        var cards = styleGrid.querySelectorAll('.style-card');
        for (var i = 0; i < cards.length; i++) {
            cards[i].classList.toggle('selected',
                cards[i].getAttribute('data-value') === typeSelect.value);
            cards[i].classList.toggle('locked', !hasImage);
            cards[i].setAttribute('aria-disabled', String(!hasImage));
            // hover message
            if (!hasImage) { cards[i].title = LOCK_MSG; }
            else { cards[i].removeAttribute('title'); }
        }
    }

    // ---------- CALENDAR ----------

    var now = phNow();
    var viewYear = now.year;
    var viewMonth = now.month;

    function renderCalendar() {
        if (!calGrid) { return; }

        var today = phNow().date;
        var first = new Date(viewYear, viewMonth, 1);
        var daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

        if (calLabel) {
            calLabel.textContent = first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        }

        var html = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(function (d) {
            return '<div class="cal-head">' + d + '</div>';
        }).join('');

        for (var b = 0; b < first.getDay(); b++) { html += '<div></div>'; }

        for (var d = 1; d <= daysInMonth; d++) {
            var value = viewYear + '-' + pad(viewMonth + 1) + '-' + pad(d);
            var past = value < today;
            var selected = dateInput && dateInput.value === value;

            var booked = !past && bookedDates[value] === true;

            html += '<button type="button" class="cal-day' + (selected ? ' selected' : '') +
                (booked ? ' booked' : '') +
                '" data-date="' + value + '"' + (past ? ' disabled' : '') +
                (booked ? ' title="Already booked"' : '') + '>' + d + '</button>';
        }

        calGrid.innerHTML = html;

        // Do not allow browsing to months that are entirely in the past
        if (calPrev) {
            var cur = phNow();
            calPrev.disabled = viewYear < cur.year ||
                (viewYear === cur.year && viewMonth <= cur.month);
        }
    }

    if (calGrid) {
        calGrid.addEventListener('click', function (e) {
            var btn = e.target.closest('.cal-day');
            if (!btn || btn.disabled || !dateInput) { return; }

            // May appointment na sa petsang ito -> alert, hindi pipiliin
            if (bookedDates[btn.getAttribute('data-date')] === true) {
                showDateTaken();
                return;
            }

            dateInput.value = btn.getAttribute('data-date');
            fire(dateInput);
            renderCalendar();
            renderTimes();
            updateSummary();
        });
    }

    if (calPrev) {
        calPrev.addEventListener('click', function () {
            viewMonth--;
            if (viewMonth < 0) { viewMonth = 11; viewYear--; }
            renderCalendar();
        });
    }

    if (calNext) {
        calNext.addEventListener('click', function () {
            viewMonth++;
            if (viewMonth > 11) { viewMonth = 0; viewYear++; }
            renderCalendar();
        });
    }

    // Isinasalpak ang listahan ng petsang may appointment na
    function applyBookedDates(days) {
        bookedDates = {};
        days.forEach(function (day) { bookedDates[day] = true; });

        // Kung ang napiling petsa ay kinuha na pala, alisin
        if (dateInput && dateInput.value && bookedDates[dateInput.value]) {
            dateInput.value = '';
            fire(dateInput);
            renderTimes();
            updateSummary();
        }

        renderCalendar();
    }

    // 1) /api/appointments/booked-dates  (lahat ng client - kailangan ang bagong server.js)
    // 2) kung wala pa iyon, /api/appointments (sarili mong appointments, hindi Cancelled)
    function loadBookedDates() {
        return fetch('/api/appointments/booked-dates', { credentials: 'same-origin' })
            .then(function (res) { return res.ok ? res.json() : null; })
            .then(function (d) {
                if (d && d.success && Array.isArray(d.dates)) {
                    applyBookedDates(d.dates);
                    return;
                }

                return fetch('/api/appointments', { credentials: 'same-origin' })
                    .then(function (res) { return res.ok ? res.json() : null; })
                    .then(function (own) {
                        if (!own || !Array.isArray(own.appointments)) { return; }

                        applyBookedDates(own.appointments
                            .filter(function (a) { return a.status !== 'Cancelled' && a.date; })
                            .map(function (a) { return String(a.date).slice(0, 10); }));
                    });
            })
            .catch(function () { /* ang server pa rin ang magba-block */ });
    }

    // ---------- TIME CHIPS (8:00 AM - 5:00 PM, Philippine Time) ----------

    function renderTimes() {
        if (!timeGrid || !timeInput) { return; }

        var n = phNow();
        var isToday = dateInput && dateInput.value === n.date;
        var html = '';

        for (var m = OPEN_MIN; m <= CLOSE_MIN; m += STEP) {
            var value = pad(Math.floor(m / 60)) + ':' + pad(m % 60);
            var passed = isToday && value <= n.time;
            var selected = timeInput.value === value;

            html += '<button type="button" class="time-chip' + (selected ? ' selected' : '') +
                '" data-time="' + value + '"' + (passed ? ' disabled' : '') + '>' +
                label12(value) + '</button>';
        }

        timeGrid.innerHTML = html;
    }

    if (timeGrid) {
        timeGrid.addEventListener('click', function (e) {
            var btn = e.target.closest('.time-chip');
            if (!btn || btn.disabled || !timeInput) { return; }
            timeInput.value = btn.getAttribute('data-time');
            fire(timeInput);
            renderTimes();
            updateSummary();
        });
    }

    // ---------- BOOKING SUMMARY ----------

    function setText(id, text) {
        var el = document.getElementById(id);
        if (el) { el.textContent = text || '-'; }
    }

    function selectedText(select) {
        if (!select || !select.value) { return ''; }
        var o = select.options[select.selectedIndex];
        return o ? optionLabel(o) : select.value;
    }

    function updateSummary() {
        setText('sumArtist', artistSelect ? artistSelect.value : '');
        setText('sumStyle', selectedText(typeSelect));
        setText('sumDate', dateInput && dateInput.value ? prettyDate(dateInput.value) : '');
        setText('sumTime', timeInput && timeInput.value ? label12(timeInput.value) : '');
        setText('sumSize', selectedText(sizeSelect));

        var place = '';
        if (placementSelect && placementSelect.value) {
            place = placementSelect.value === 'Other'
                ? (placementOther && placementOther.value.trim() ? placementOther.value.trim() : 'Other')
                : placementSelect.value;

            // Huwag doblehin ang side ("Left chest" + "Left" -> "Left chest")
            if (sideSelect && sideSelect.value &&
                place.toLowerCase().indexOf(sideSelect.value.toLowerCase()) !== 0) {
                place = sideSelect.value + ' ' + place;
            }
        }
        setText('sumPlacement', place);
    }

    function sync() {
        applySideRules();
        applySizeRules();
        syncStyleCards();
        updateSummary();
    }

    [artistSelect, sizeSelect, placementSelect, sideSelect, typeSelect].forEach(function (el) {
        if (el) { el.addEventListener('change', sync); }
    });

    if (placementOther) { placementOther.addEventListener('input', updateSummary); }

    // clientdashboard.js changes some fields from code (design picked from the
    // gallery, Minimalist locking the size), which does not fire events.
    setInterval(sync, 500);

    // ---------- SAVING ----------

    // key = pangalan ng field na hinihintay ng server.js
    // Kinukuha sa id ng input; kung wala, sa name="" ng input.
    var SERVER_FIELDS = [
        'clientName', 'artist', 'date', 'time', 'tattooType', 'description',
        'tattooSize', 'customWidth', 'customHeight',
        'placement', 'placementOther', 'placementSide',
        'paymentMethod', 'paymentAmount', 'referenceUrl'
    ];

    // Mga posibleng ibang id/name ng input para sa required na fields ng server
    var FIELD_ALIASES = {
        clientName: ['name', 'fullName', 'fullname', 'client', 'clientname']
    };

    function buildPayload() {
        var fd = new FormData(form);

        SERVER_FIELDS.forEach(function (key) {
            var ids = [key].concat(FIELD_ALIASES[key] || []);
            var el = null;
            for (var i = 0; i < ids.length; i++) {
                var cand = document.getElementById(ids[i]) || form.elements[ids[i]];
                if (cand && cand.type !== 'file') {
                    el = cand;
                    if (cand.value) { break; }
                }
            }
            if (!el) { return; }
            var val = el.value;                       // RadioNodeList also works
            if (val === undefined || val === null) { return; }
            if (!fd.has(key) || fd.get(key) === '') { fd.set(key, val); }
        });

        // The server only accepts the image under the name "reference"
        if (imageInput) {
            if (imageInput.name && imageInput.name !== 'reference') { fd.delete(imageInput.name); }
            fd.delete('reference');
            if (imageInput.files && imageInput.files[0]) {
                fd.set('reference', imageInput.files[0]);
            } else if (designImage && /^(https?:\/\/|\/)/i.test(designImage)) {
                fd.set('referenceUrl', designImage);   // design galing gallery
            }
        }

        if (SAVE_AS === 'json') {
            var obj = {};
            fd.forEach(function (v, k) {
                if (v instanceof File) { return; }
                obj[k] = v;
            });
            return { body: JSON.stringify(obj), headers: { 'Content-Type': 'application/json' } };
        }

        return { body: fd, headers: {} };   // browser sets the multipart header
    }

    function setSaving(on) {
        saving = on;
        var btn = form.querySelector('[type="submit"]');
        if (btn) {
            btn.disabled = on;
            if (on) { btn.setAttribute('data-old', btn.textContent); btn.textContent = 'Saving...'; }
            else if (btn.hasAttribute('data-old')) {
                btn.textContent = btn.getAttribute('data-old');
                btn.removeAttribute('data-old');
            }
        }
    }

    function saveBooking() {
        if (saving) { return; }
        setSaving(true);

        var url = SAVE_URL;
        var payload = buildPayload();

        fetch(url, {
            method: SAVE_METHOD,
            headers: payload.headers,
            body: payload.body,
            credentials: 'same-origin'
        })
        .then(function (res) {
            return res.text().then(function (text) {
                var data = null;
                try { data = text ? JSON.parse(text) : null; } catch (err) { data = null; }

                if (!res.ok) {
                    var msg = (data && (data.message || data.error)) ||
                        text.replace(/<[^>]*>/g, ' ').trim().slice(0, 200) || res.statusText;
                    var failure = new Error('Hindi na-save (' + res.status + '): ' + msg);
                    failure.status = res.status;
                    failure.data = data;
                    throw failure;
                }
                return data;
            });
        })
        .then(function (data) {
            setSaving(false);
            justSaved = true;
            lastSaved = data && data.appointment ? data.appointment : null;
            form.reset();   // reset handler below closes the form and shows the waiting modal

            // Refresh the appointment list; if no loader function exists, reload the page
            // (the waiting modal is shown again after the reload)
            var refreshed = ['loadAppointments', 'fetchAppointments', 'renderAppointments'].some(function (fn) {
                if (typeof window[fn] === 'function') { window[fn](); return true; }
                return false;
            });

            if (!refreshed) {
                lastSaved = null;
                try { sessionStorage.setItem(WAIT_FLAG, '1'); } catch (err) { /* ignore */ }
                setTimeout(function () { window.location.reload(); }, 150);
            }
        })
        .catch(function (err) {
            setSaving(false);

            // May naghihintay nang appointment (hal. na-book mula sa ibang tab)
            if (err && err.status === 409 && err.data && err.data.code === 'PENDING_EXISTS') {
                if (typeof window.closeAppointmentModal === 'function') { window.closeAppointmentModal(); }
                showWaiting(err.data.appointment);
                return;
            }

            // May nakauna na sa petsang ito (hal. nag-book ang iba habang bukas ang form)
            if (err && err.status === 409 && err.data && err.data.code === 'DATE_TAKEN') {
                if (dateInput && dateInput.value) {
                    bookedDates[dateInput.value] = true;
                    dateInput.value = '';
                    fire(dateInput);
                }
                renderCalendar();
                renderTimes();
                updateSummary();
                showDateTaken();
                return;
            }

            console.error('Save failed:', err);
            alert(err.message && err.message.indexOf('Hindi na-save') === 0
                ? err.message
                : 'Hindi na-save. Hindi maabot ang server: ' + err.message);
        });
    }

    // ---------- VALIDATION + SAVE (runs before clientdashboard.js's submit handler) ----------

    form.addEventListener('submit', function (e) {
        // We handle saving here, so stop any other submit handler / normal page submit.
        e.preventDefault();
        e.stopImmediatePropagation();

        applySideRules();

        var problem = '';

        if (!hasImage) {
            problem = 'Please insert a reference image (e.g. fullsleeve.jpg).';
        } else if (sideSelect && placementSelect && placementSelect.value &&
                   placementSelect.value !== 'Other' && !sideSelect.value) {
            problem = 'Please choose a side for your tattoo placement.';
        } else if (!typeSelect || !typeSelect.value) {
            problem = 'Please choose a tattoo style.';
        } else if (!dateInput || !dateInput.value) {
            problem = 'Please select a date on the calendar.';
        } else if (bookedDates[dateInput.value] === true) {
            problem = DATE_TAKEN_MSG;
        } else if (!timeInput || !timeInput.value) {
            problem = 'Please select a time.';
        }

        if (problem) {
            if (problem === DATE_TAKEN_MSG) {
                showDateTaken();
            } else {
                alert(problem);
            }
            return;
        }

        saveBooking();
    }, true);

    // After form.reset() (successful booking) rebuild the visual widgets
    form.addEventListener('reset', function () {
        var saved = justSaved;
        justSaved = false;

        setTimeout(function () {
            var n = phNow();
            viewYear = n.year;
            viewMonth = n.month;
            hasImage = false;
            designImage = '';
            lastSizedPlacement = '';
            setHint('', false);
            renderCalendar();
            renderTimes();
            sync();

            if (saved && typeof window.closeAppointmentModal === 'function') {
                window.closeAppointmentModal();
            }

            if (saved && lastSaved) { showWaiting(lastSaved); }
            lastSaved = null;
        }, 0);
    });

    // ---------- WAITING MODAL ----------
    // Kapag may appointment nang naghihintay ng aksyon (Confirm / Reschedule / Cancel)
    // ng admin o tattoo artist, ito na lang ang makikita ng client. Walang input,
    // walang pwedeng gawin - maghihintay lang.

    var WAIT_POLL_MS = 15000;
    var waitTimer = null;

    var waitCss = document.createElement('style');
    waitCss.textContent =
        '#waitModal{position:fixed;inset:0;z-index:10000;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.7);padding:16px}' +
        '#waitModal.open{display:flex}' +
        '#waitModal .wait-box{background:#16161b;color:#f2f2f2;border:1px solid rgba(255,255,255,.12);border-radius:14px;max-width:400px;width:100%;padding:28px 24px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.6)}' +
        '#waitModal .wait-icon{font-size:44px;line-height:1}' +
        '#waitModal h3{margin:10px 0 8px;font-size:20px}' +
        '#waitModal .wait-text{margin:0 0 16px;color:#b9b9c2;font-size:14px;line-height:1.5}' +
        '#waitModal .wait-rows{border-top:1px dashed rgba(255,255,255,.2);padding-top:10px;text-align:left;font-size:13px}' +
        '#waitModal .wait-row{display:flex;justify-content:space-between;gap:12px;padding:3px 0}' +
        '#waitModal .wait-row span{color:#8e8e99}' +
        '#waitModal .wait-ok{margin-top:18px;width:100%;padding:10px;border:0;border-radius:8px;background:#c0392b;color:#fff;font-size:14px;cursor:pointer}';
    document.head.appendChild(waitCss);

    var waitModal = document.createElement('div');
    waitModal.id = 'waitModal';
    waitModal.setAttribute('role', 'dialog');
    waitModal.setAttribute('aria-modal', 'true');
    document.body.appendChild(waitModal);

    function node(tag, cls, text) {
        var n = document.createElement(tag);
        if (cls) { n.className = cls; }
        if (text !== undefined) { n.textContent = text; }
        return n;
    }

    function stopWaitPolling() {
        if (waitTimer) { clearInterval(waitTimer); waitTimer = null; }
    }

    function closeWait() {
        var reload = waitModal.getAttribute('data-reload') === '1';
        waitModal.classList.remove('open');
        waitModal.removeAttribute('data-reload');
        stopWaitPolling();
        if (reload) { window.location.reload(); }   // status changed -> refresh the table
    }

    waitModal.addEventListener('click', function (e) {
        if (e.target === waitModal || e.target.classList.contains('wait-ok')) { closeWait(); }
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && waitModal.classList.contains('open')) { closeWait(); }
    });

    function fmtServerDate(v) {
        var d = new Date(v);
        if (isNaN(d.getTime())) { return ''; }
        return d.toLocaleDateString('en-US', {
            year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'
        });
    }

    function fmtServerTime(t) {
        return /^\d{1,2}:\d{2}$/.test(String(t || '')) ? label12(pad(t.split(':')[0]) + ':' + t.split(':')[1]) : (t || '');
    }

    // Asks the server if this client still has a request waiting for an answer.
    function fetchPending() {
        return fetch('/api/appointments/pending', { credentials: 'same-origin' })
            .then(function (res) {
                return res.json().then(function (d) {
                    if (!res.ok || !d || !d.success) { throw new Error('pending check failed'); }
                    return d;
                });
            });
    }

    function startWaitPolling() {
        stopWaitPolling();
        waitTimer = setInterval(function () {
            if (!waitModal.classList.contains('open')) { stopWaitPolling(); return; }

            fetchPending().then(function (d) {
                if (!d.pending) {
                    stopWaitPolling();
                    showWaitUpdate(d.latest);
                }
            }).catch(function () { /* try again next round */ });
        }, WAIT_POLL_MS);
    }

    function openWaitBox(box, reloadOnClose) {
        waitModal.innerHTML = '';
        waitModal.appendChild(box);
        if (reloadOnClose) { waitModal.setAttribute('data-reload', '1'); }
        else { waitModal.removeAttribute('data-reload'); }
        waitModal.classList.add('open');
    }

    function showWaiting(appt) {
        var a = appt || {};
        var box = node('div', 'wait-box');

        box.appendChild(node('div', 'wait-icon', '\u23F3'));
        box.appendChild(node('h3', '', 'Waiting for Confirmation'));
        box.appendChild(node('p', 'wait-text',
            'Your appointment request was sent. Please wait for the admin or tattoo artist ' +
            'to confirm, reschedule, or cancel it. You can book again after they respond.'));

        var rows = node('div', 'wait-rows');
        [
            ['Artist', a.artist],
            ['Style', a.tattooType],
            ['Date', a.date ? fmtServerDate(a.date) : ''],
            ['Time', fmtServerTime(a.time)],
            ['Status', a.status || 'Pending']
        ].forEach(function (r) {
            if (!r[1]) { return; }
            var row = node('div', 'wait-row');
            row.appendChild(node('span', '', r[0]));
            row.appendChild(node('b', '', r[1]));
            rows.appendChild(row);
        });
        box.appendChild(rows);
        box.appendChild(node('button', 'wait-ok', 'OK'));

        openWaitBox(box, false);
        startWaitPolling();
    }

    // Shown (while the waiting modal is open) when the admin / tattoo artist responds.
    function showWaitUpdate(latest) {
        var status = latest && latest.status ? latest.status : 'updated';
        var box = node('div', 'wait-box');

        box.appendChild(node('div', 'wait-icon', '\uD83D\uDD14'));
        box.appendChild(node('h3', '', 'Your request was updated'));
        box.appendChild(node('p', 'wait-text',
            'Status: ' + status + '. Please check My Appointments for the details.'));
        box.appendChild(node('button', 'wait-ok', 'OK'));

        openWaitBox(box, true);
    }

    // ---------- OPEN THE BOOKING FORM (or the waiting modal) ----------

    var openOriginal = window.openAppointmentModal;

    function openBookingForm(self, args) {
        var r;

        if (typeof openOriginal === 'function') {
            r = openOriginal.apply(self, args);
        } else {
            var m = document.getElementById('appointmentModal');
            if (m) { m.style.display = 'flex'; }
        }

        loadBookedDates();   // i-refresh ang mga petsang may appointment na

        // so "today" and passed times are fresh
        var n = phNow();
        viewYear = n.year;
        viewMonth = n.month;
        renderCalendar();
        renderTimes();
        sync();
        return r;
    }

    window.openAppointmentModal = function () {
        var self = this;
        var args = arguments;

        fetchPending().then(function (d) {
            if (d.pending) { showWaiting(d.pending); }
            else { openBookingForm(self, args); }
        }).catch(function () {
            // Could not check: open the form; the server still blocks a second request.
            openBookingForm(self, args);
        });
    };

    // ---------- INIT ----------

    // Fill the Tattoo Placement dropdown with the complete body parts list
    buildPlacementOptions();

    // Galing sa "Choose Design" (photos.js): /clientdashboard?design=...&image=...
    try {
        var q = new URLSearchParams(window.location.search);
        var chosenImage = q.get('image');
        var chosenTitle = q.get('design');

        if (chosenImage || chosenTitle) {
            designImage = chosenImage || '(gallery)';
            hasImage = true;                         // naka-approve na, kahit anong filename
            setHint('Design selected: ' + (chosenTitle || 'from gallery'), false);

            // Subukang ilagay ang image sa file input para ma-upload bilang "reference"
            if (imageInput && chosenImage && /^(https?:\/\/|\/)/i.test(chosenImage)) {
                fetch(chosenImage, { credentials: 'same-origin' })
                    .then(function (r) { return r.ok ? r.blob() : Promise.reject(); })
                    .then(function (blob) {
                        var name = decodeURIComponent(chosenImage.split('?')[0].split('/').pop() || 'design.jpg');
                        var dt = new DataTransfer();
                        dt.items.add(new File([blob], name, { type: blob.type || 'image/jpeg' }));
                        imageInput.files = dt.files;   // walang 'change' event, kaya hindi nagva-validate
                    })
                    .catch(function () { /* referenceUrl na lang ang gagamitin */ });
            }
        }
    } catch (err) { /* ignore */ }

    buildStyleCards();
    renderCalendar();
    renderTimes();
    sync();
    loadBookedDates();

    // After the page reloaded following a new booking, show the waiting modal again
    try {
        if (sessionStorage.getItem(WAIT_FLAG) === '1') {
            sessionStorage.removeItem(WAIT_FLAG);
            fetchPending().then(function (d) {
                if (d.pending) { showWaiting(d.pending); }
            }).catch(function () { /* ignore */ });
        }
    } catch (err) { /* ignore */ }
});