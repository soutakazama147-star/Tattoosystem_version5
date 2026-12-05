// public/js/clientdashboard.js

document.addEventListener('DOMContentLoaded', function () {

    var REFRESH_MS = 15000;

    var ARTISTS = ['Totats'];

    // Presyo ayon sa laki ng tattoo
    var SIZE_PRICES = {
        Small: 1000,
        Medium: 1500,
        Large: 10000
    };

    // Sukat (inches) na ipinapakita sa tabi ng size
    var SIZE_DIMENSIONS = {
        Small: '1 x 1 to 1 x 9 in'
    };

    // Presyo ayon sa uri ng tattoo (mas mananaig kaysa sa size)
    var TYPE_PRICES = {
        Minimalist: 700
    };

    var TYPE_DIMENSIONS = {
        Minimalist: '1 x 1 to 1 x 9 in'
    };

    // Pinakamaliit: 1 x 1 hanggang 1 x 9 inches = 700
    var SMALLEST_PRICE = 700;
    var SMALLEST_SHORT_SIDE = 1;
    var SMALLEST_MIN_LONG_SIDE = 2;
    var SMALLEST_MAX_LONG_SIDE = 9;

    function isSmallestSize(width, height) {
        var w = Number(width);
        var h = Number(height);

        if (!w || !h) {
            return false;
        }

        var shortSide = Math.min(w, h);
        var longSide = Math.max(w, h);

        return shortSide === SMALLEST_SHORT_SIDE &&
            longSide >= SMALLEST_MIN_LONG_SIDE &&
            longSide <= SMALLEST_MAX_LONG_SIDE;
    }

    // Custom: bawat square inch
    var CUSTOM_RATE_PER_SQ_INCH = 150;
    var CUSTOM_MINIMUM = 1000;

    // Oras ng appointment: 8:00 AM hanggang 5:00 PM (Philippine Time)
    var PH_TIMEZONE = 'Asia/Manila';
    var OPEN_TIME = '08:00';
    var CLOSE_TIME = '17:00';
    var PHONE_LENGTH = 11;

    var tableBody = document.getElementById('appointmentsBody');
    var form = document.getElementById('appointmentForm');
    var artistSelect = document.getElementById('artist');
    var dateInput = document.getElementById('date');
    var tattooTypeSelect = document.getElementById('tattooType');

    var sizeSelect = document.getElementById('tattooSize');
    var customSizeRow = document.getElementById('customSizeRow');
    var widthInput = document.getElementById('customWidth');
    var heightInput = document.getElementById('customHeight');
    var amountInput = document.getElementById('amount');
    var amountDisplay = document.getElementById('amountDisplay');
    var amountNote = document.getElementById('amountNote');
    var placementSelect = document.getElementById('placement');
    var placementOtherGroup = document.getElementById('placementOtherGroup');
    var placementOtherInput = document.getElementById('placementOther');

    var paymentMethodSelect = document.getElementById('paymentMethod');
    var paymentAmountInput = document.getElementById('paymentAmount');
    var balanceInput = document.getElementById('balance');
    var balanceDisplay = document.getElementById('balanceDisplay');
    var paymentNote = document.getElementById('paymentNote');

    // Hinahanap ang time at phone fields kahit ano ang id
    var timeInput =
        document.getElementById('time') ||
        (form ? form.querySelector('[name="time"]') : null);

    var phoneInput =
        document.getElementById('contact') ||
        document.getElementById('phone') ||
        (form
            ? form.querySelector(
                '[name="contact"], [name="phone"], [name="cellphone"], ' +
                '[name="mobile"], [name="contactNumber"], input[type="tel"]'
              )
            : null);

    // Hinahanap ang file input kahit ano ang id
    var fileInput =
        document.getElementById('reference') ||
        (form ? form.querySelector('input[type="file"]') : null);

    // ==================================================
    // HELPERS
    // ==================================================

    function escapeHtml(value) {
        return String(value === null || value === undefined ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function toInputDate(value) {
        var parsed = new Date(value);

        if (isNaN(parsed.getTime())) {
            return '';
        }

        var month = String(parsed.getMonth() + 1).padStart(2, '0');
        var day = String(parsed.getDate()).padStart(2, '0');

        return parsed.getFullYear() + '-' + month + '-' + day;
    }

    function formatDate(value) {
        var parsed = new Date(value);

        return isNaN(parsed.getTime())
            ? 'N/A'
            : parsed.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
    }

    function formatPeso(value) {
        return '\u20B1' + Number(value || 0).toLocaleString('en-PH', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    // "13:30" -> "1:30 PM"
    function formatTimeLabel(value) {
        if (!value) {
            return '';
        }

        var parts = value.split(':');
        var hour = Number(parts[0]);
        var suffix = hour >= 12 ? 'PM' : 'AM';

        hour = hour % 12;

        if (hour === 0) {
            hour = 12;
        }

        return hour + ':' + parts[1] + ' ' + suffix;
    }

    function isWithinBusinessHours(time) {
        return Boolean(time) && time >= OPEN_TIME && time <= CLOSE_TIME;
    }

    // Kasalukuyang petsa at oras sa Pilipinas, kahit ano ang timezone ng device
    function getPhilippineNow() {
        var parts = new Intl.DateTimeFormat('en-CA', {
            timeZone: PH_TIMEZONE,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false
        }).formatToParts(new Date());

        function get(type) {
            return parts.find(function (p) { return p.type === type; }).value;
        }

        var hour = get('hour') === '24' ? '00' : get('hour');

        return {
            date: get('year') + '-' + get('month') + '-' + get('day'),
            time: hour + ':' + get('minute')
        };
    }

    // Halimbawa: "Small (2 x 3 in)" o "Minimalist (1 x 2 in)"
    function describeSize(size, type) {
        if (type && Object.prototype.hasOwnProperty.call(TYPE_DIMENSIONS, type)) {
            return type + ' (' + TYPE_DIMENSIONS[type] + ')';
        }

        if (size && Object.prototype.hasOwnProperty.call(SIZE_DIMENSIONS, size)) {
            return size + ' (' + SIZE_DIMENSIONS[size] + ')';
        }

        return size || '';
    }

    function computeAmount(size, width, height, type) {

        // Minimalist: fixed na 700 (1 x 2 in)
        if (type && Object.prototype.hasOwnProperty.call(TYPE_PRICES, type)) {
            return {
                amount: TYPE_PRICES[type],
                note: describeSize(size, type) + ' - fixed rate of ' +
                    formatPeso(TYPE_PRICES[type]) + '.'
            };
        }

        if (Object.prototype.hasOwnProperty.call(SIZE_PRICES, size)) {
            return {
                amount: SIZE_PRICES[size],
                note: describeSize(size, '') + ' tattoo - fixed rate.'
            };
        }

        if (size === 'Custom') {
            var w = Number(width);
            var h = Number(height);

            if (!w || !h || w <= 0 || h <= 0) {
                return {
                    amount: 0,
                    note: 'Enter width and height in inches to compute the amount.'
                };
            }

            // 1 x 2 hanggang 1 x 9 = 700
            if (isSmallestSize(w, h)) {
                return {
                    amount: SMALLEST_PRICE,
                    note: w + ' in x ' + h + ' in - smallest size rate (1 x 2 to 1 x 9 in).'
                };
            }

            var squareInches = w * h;
            var raw = squareInches * CUSTOM_RATE_PER_SQ_INCH;
            var amount = Math.max(raw, CUSTOM_MINIMUM);

            var note = w + ' in x ' + h + ' in = ' + squareInches.toFixed(2) +
                ' sq in x ' + formatPeso(CUSTOM_RATE_PER_SQ_INCH) + '/sq in';

            if (amount > raw) {
                note += ' (minimum ' + formatPeso(CUSTOM_MINIMUM) + ' applied)';
            }

            return { amount: amount, note: note };
        }

        return {
            amount: 0,
            note: 'Select a tattoo size to compute the amount.'
        };
    }

    function request(url, options) {
        var opts = options || {};
        opts.credentials = 'same-origin';

        return fetch(url, opts).then(function (response) {
            if (response.status === 401 || response.status === 403) {
                window.location.href = '/login';
                return null;
            }

            return response.text().then(function (body) {
                try {
                    return JSON.parse(body);
                } catch (e) {
                    console.error('Non-JSON response from ' + url +
                        ' (HTTP ' + response.status + '):', body.slice(0, 500));

                    return {
                        success: false,
                        message: 'Server error (HTTP ' + response.status + ') on ' + url + '.'
                    };
                }
            });
        });
    }

    // ==================================================
    // ARTIST OPTIONS + MIN DATE (Philippine date)
    // ==================================================

    if (artistSelect && !artistSelect.options.length) {
        artistSelect.innerHTML = ARTISTS.map(function (name) {
            return '<option value="' + escapeHtml(name) + '">' + escapeHtml(name) + '</option>';
        }).join('');
    }

    if (dateInput) {
        dateInput.min = getPhilippineNow().date;
    }

    // ==================================================
    // SIZE OPTIONS - ipakita ang sukat, hal. "Small (2 x 3 in)"
    // ==================================================

    (function labelSizeOptions() {
        if (!sizeSelect) {
            return;
        }

        for (var i = 0; i < sizeSelect.options.length; i++) {
            var option = sizeSelect.options[i];

            if (Object.prototype.hasOwnProperty.call(SIZE_DIMENSIONS, option.value)) {
                option.textContent = describeSize(option.value, '');
            }
        }
    })();

    // ==================================================
    // APPOINTMENT TIME - 8:00 AM hanggang 5:00 PM lang
    // Ginagawang dropdown kusa para walang 12 AM - 7 AM na option.
    // Laging 8:00 AM ang default.
    // ==================================================

    function setupTimeField() {
        if (!timeInput) {
            return;
        }

        if (timeInput.tagName !== 'SELECT') {
            var select = document.createElement('select');

            select.id = timeInput.id;
            select.name = timeInput.name || 'time';
            select.className = timeInput.className;
            select.required = true;

            timeInput.parentNode.replaceChild(select, timeInput);
            timeInput = select;
        }

        var html = '';

        for (var m = 8 * 60; m <= 17 * 60; m += 30) {
            var value = String(Math.floor(m / 60)).padStart(2, '0') + ':' +
                String(m % 60).padStart(2, '0');

            html += '<option value="' + value + '">' + formatTimeLabel(value) + '</option>';
        }

        timeInput.innerHTML = html;
        timeInput.value = OPEN_TIME;
    }

    function resetTimeToOpening() {
        if (timeInput) {
            timeInput.value = OPEN_TIME;
        }
    }

    setupTimeField();

    // Pagbukas ng booking modal, 8:00 AM agad
    if (typeof window.openAppointmentModal === 'function') {
        var originalOpenModal = window.openAppointmentModal;

        window.openAppointmentModal = function () {
            var result = originalOpenModal.apply(this, arguments);
            resetTimeToOpening();
            return result;
        };
    }

    // ==================================================
    // CELLPHONE NUMBER - numbers lang, 11 digits
    // ==================================================

    function setupPhoneField() {
        if (!phoneInput) {
            return;
        }

        phoneInput.type = 'tel';
        phoneInput.maxLength = PHONE_LENGTH;
        phoneInput.minLength = PHONE_LENGTH;
        phoneInput.pattern = '[0-9]{' + PHONE_LENGTH + '}';
        phoneInput.inputMode = 'numeric';
        phoneInput.required = true;

        if (!phoneInput.placeholder) {
            phoneInput.placeholder = '0965-308-776-6';
        }

        phoneInput.addEventListener('input', function () {
            phoneInput.value = phoneInput.value
                .replace(/\D/g, '')
                .slice(0, PHONE_LENGTH);
        });
    }

    setupPhoneField();

    // ==================================================
    // TATTOO SIZE -> AUTOMATIC NA HALAGA
    // ==================================================

    function refreshAmount() {
        if (!sizeSelect || !amountInput) {
            return 0;
        }

        var size = sizeSelect.value;
        var type = tattooTypeSelect ? tattooTypeSelect.value : '';
        var isCustom = size === 'Custom';

        if (customSizeRow) {
            customSizeRow.hidden = !isCustom;
        }

        if (widthInput && heightInput) {
            widthInput.required = isCustom;
            heightInput.required = isCustom;

            if (!isCustom) {
                widthInput.value = '';
                heightInput.value = '';
            }
        }

        var result = computeAmount(
            size,
            widthInput ? widthInput.value : '',
            heightInput ? heightInput.value : '',
            type
        );

        amountInput.value = result.amount.toFixed(2);

        if (amountDisplay) {
            amountDisplay.textContent = formatPeso(result.amount);
        }

        if (amountNote) {
            amountNote.textContent = result.note;
        }

        refreshBalance(result.amount);

        return result.amount;
    }

    // ==================================================
    // PAYMENT
    // Cash  : may input ng pera at may natitirang balanse.
    // GCash : walang input, buo agad ang bayad (via QR), kaya P0.00 ang balanse.
    // ==================================================

    function refreshBalance(total) {
        if (!balanceInput) {
            return 0;
        }

        var due = Number(total === undefined ? (amountInput ? amountInput.value : 0) : total) || 0;
        var method = paymentMethodSelect ? paymentMethodSelect.value : '';
        var isGcash = method === 'GCash';

        // GCash: walang input, buo agad ang bayad
        if (isGcash && paymentAmountInput) {
            paymentAmountInput.value = due > 0 ? due.toFixed(2) : '';
        }

        var paid = Number(paymentAmountInput ? paymentAmountInput.value : 0) || 0;

        if (paymentAmountInput) {
            paymentAmountInput.max = due;
        }

        var balance = Math.max(due - paid, 0);
        balanceInput.value = balance.toFixed(2);

        if (balanceDisplay) {
            balanceDisplay.textContent = formatPeso(balance);
        }

        var methodLabel = method ? ' via ' + method : '';

        if (paymentNote) {
            if (paid <= 0) {
                paymentNote.textContent = method === 'Cash'
                    ? 'Enter your payment to see the remaining balance.'
                    : 'Choose a payment method.';
            } else if (paid > due) {
                paymentNote.textContent = 'Payment is more than the total amount of ' +
                    formatPeso(due) + '.';
            } else if (balance === 0) {
                paymentNote.textContent = 'Fully paid' + methodLabel + '.';
            } else {
                paymentNote.textContent = formatPeso(paid) + ' paid' + methodLabel +
                    ' out of ' + formatPeso(due) + '.';
            }
        }

        return balance;
    }

    if (paymentAmountInput) {
        paymentAmountInput.addEventListener('input', function () {
            refreshBalance();
        });
    }

    // ==================================================
    // GCASH - ipakita ang QR / number ng tattoo owner
    // ==================================================

    // ====== PALITAN ITO NG TOTOONG GCASH MO ======
    var GCASH_NUMBER = '0965-308-776-6';
    var GCASH_NAME = 'ISM M. B';
    var GCASH_QR = '/images/gcash-qr.jpg';   // ilagay ang QR sa public/images/
    // =============================================

    var gcashBox = document.getElementById('gcashBox');
    var gcashQr = document.getElementById('gcashQr');
    var gcashCopy = document.getElementById('gcashCopy');

    (function injectGcashStyles() {
        if (document.getElementById('gcashStyles')) {
            return;
        }

        var style = document.createElement('style');
        style.id = 'gcashStyles';

        style.textContent =
            '.gcash-box{display:flex;flex-direction:column;align-items:center;gap:10px;' +
            'padding:14px;margin-bottom:12px;border:1px solid #0a6cff;border-radius:10px;' +
            'background:rgba(10,108,255,.08);text-align:center}' +
            '.gcash-box[hidden]{display:none}' +
            '.gcash-qr{width:180px;max-width:100%;border-radius:8px;background:#fff;padding:6px}' +
            '.gcash-info{width:100%;font-size:13px;text-align:left}' +
            '.gcash-row{display:flex;justify-content:space-between;align-items:center;' +
            'gap:8px;padding:3px 0}' +
            '.gcash-row span{opacity:.7}' +
            '.gcash-copy{padding:3px 10px;font-size:12px;border:none;border-radius:4px;' +
            'background:#0a6cff;color:#fff;cursor:pointer}';

        document.head.appendChild(style);
    })();

    function setGcashText(id, text) {
        var el = document.getElementById(id);

        if (el) {
            el.textContent = text;
        }
    }

    // Lalabas agad ang GCash block pagpinindot ang GCash, kahit wala pang amount
    function refreshGcash() {
        if (!gcashBox) {
            return;
        }

        var isGcash = Boolean(paymentMethodSelect && paymentMethodSelect.value === 'GCash');
        var due = Number(amountInput ? amountInput.value : 0) || 0;

        gcashBox.hidden = !isGcash;

        if (!isGcash) {
            return;
        }

        if (gcashQr && gcashQr.getAttribute('src') !== GCASH_QR) {
            gcashQr.style.display = '';
            gcashQr.src = GCASH_QR;
        }

        setGcashText('gcashName', GCASH_NAME);
        setGcashText('gcashNumber', GCASH_NUMBER);
        // Wala nang input, kaya ang kabuuang halaga ang ipapakita
        setGcashText('gcashAmount', due > 0 ? formatPeso(due) : '-');
    }

    // Cash lang ang may input ng amount. Sa GCash, itinatago ang input
    // at awtomatikong buo ang bayad.
    function refreshPaymentAccess() {
        if (!paymentAmountInput) {
            return;
        }

        var method = paymentMethodSelect ? paymentMethodSelect.value : '';
        var isCash = method === 'Cash';
        var isGcash = method === 'GCash';

        // Ang buong field group (label + input) ang itatago
        var group = paymentAmountInput.closest('.form-group') ||
            paymentAmountInput.parentNode;

        if (group) {
            group.style.display = isGcash ? 'none' : '';
        }

        paymentAmountInput.disabled = !isCash;

        if (isCash) {
            paymentAmountInput.placeholder = 'Enter amount';
        } else {
            paymentAmountInput.value = '';
            paymentAmountInput.placeholder = 'Choose Cash first';
        }

        // Dito na ine-set ang buong bayad kapag GCash
        refreshBalance();
    }

    // Kung walang QR image, number na lang ang makikita
    if (gcashQr) {
        gcashQr.addEventListener('error', function () {
            gcashQr.style.display = 'none';
        });
    }

    if (gcashCopy) {
        gcashCopy.addEventListener('click', function () {
            if (navigator.clipboard) {
                navigator.clipboard.writeText(GCASH_NUMBER).then(function () {
                    gcashCopy.textContent = 'Copied!';
                    setTimeout(function () { gcashCopy.textContent = 'Copy'; }, 1500);
                });
            }
        });
    }

    if (paymentAmountInput) {
        paymentAmountInput.addEventListener('input', refreshGcash);
    }

    if (paymentMethodSelect) {
        paymentMethodSelect.addEventListener('change', function () {
            refreshPaymentAccess();
            refreshBalance();
            refreshGcash();
        });
    }

    // form.reset() ay hindi nagpapadala ng change event
    if (form) {
        form.addEventListener('reset', function () {
            setTimeout(function () {
                refreshPaymentAccess();
                refreshGcash();
            }, 0);
        });
    }

    // Minimalist: naka-fixed ang size (Small) at ang presyo ay 700
    var FIXED_SIZE_BY_TYPE = {
        Minimalist: 'Small'
    };

    function applyTypeFixedSize() {
        if (!sizeSelect || !tattooTypeSelect) {
            return;
        }

        var fixed = FIXED_SIZE_BY_TYPE[tattooTypeSelect.value];

        if (fixed) {
            sizeSelect.value = fixed;
            sizeSelect.disabled = true;
            sizeSelect.title = describeSize(fixed, tattooTypeSelect.value) +
                ' is a fixed size and rate.';
        } else {
            sizeSelect.disabled = false;
            sizeSelect.title = '';
        }

        refreshAmount();
    }

    if (tattooTypeSelect) {
        tattooTypeSelect.addEventListener('change', applyTypeFixedSize);
    }

    if (sizeSelect) {
        sizeSelect.addEventListener('change', refreshAmount);
    }

    if (widthInput) {
        widthInput.addEventListener('input', refreshAmount);
    }

    if (heightInput) {
        heightInput.addEventListener('input', refreshAmount);
    }

    // ==================================================
    // PLACEMENT - saan ilalagay ang tattoo
    // ==================================================

    if (placementSelect) {
        placementSelect.addEventListener('change', function () {
            var isOther = placementSelect.value === 'Other';

            if (placementOtherGroup) {
                placementOtherGroup.hidden = !isOther;
            }

            if (placementOtherInput) {
                placementOtherInput.required = isOther;

                if (!isOther) {
                    placementOtherInput.value = '';
                }
            }
        });
    }

    applyTypeFixedSize();
    refreshAmount();
    refreshPaymentAccess();
    refreshGcash();

    // ==================================================
    // REFERENCE PHOTO - napiling design galing sa /photos
    // Kusang ginagawa ang UI, walang kailangang baguhin sa EJS.
    // ==================================================

    var chosenBox = null;
    var chosenImage = null;
    var chosenName = null;
    var referenceUrlInput = null;

    function injectStyles() {
        if (document.getElementById('chosenDesignStyles')) {
            return;
        }

        var style = document.createElement('style');
        style.id = 'chosenDesignStyles';

        style.textContent =
            '.chosen-design{display:flex;align-items:center;gap:12px;padding:10px;' +
            'margin-bottom:10px;border:1px solid #ddd;border-radius:8px;background:#fafafa}' +
            '.chosen-design img{width:64px;height:64px;object-fit:cover;border-radius:6px}' +
            '.chosen-design-info{display:flex;flex-direction:column;flex:1;font-size:13px}' +
            '.chosen-design-remove{border:none;background:transparent;font-size:22px;' +
            'line-height:1;cursor:pointer;color:#c0392b}';

        document.head.appendChild(style);
    }

    function buildChosenUi() {
        if (chosenBox || !form) {
            return;
        }

        injectStyles();

        // Hidden input na ipinapadala sa server
        referenceUrlInput = document.getElementById('referenceUrl');

        if (!referenceUrlInput) {
            referenceUrlInput = document.createElement('input');
            referenceUrlInput.type = 'hidden';
            referenceUrlInput.id = 'referenceUrl';
            referenceUrlInput.name = 'referenceUrl';
            form.appendChild(referenceUrlInput);
        }

        chosenBox = document.createElement('div');
        chosenBox.id = 'chosenDesign';
        chosenBox.className = 'chosen-design';
        chosenBox.style.display = 'none';

        chosenBox.innerHTML =
            '<img id="chosenDesignImage" src="" alt="Selected design">' +
            '<div class="chosen-design-info">' +
                '<strong id="chosenDesignName"></strong>' +
                '<small>Selected from Photos Gallery</small>' +
            '</div>' +
            '<button type="button" id="clearChosenDesign" class="chosen-design-remove">&times;</button>';

        // Ilalagay sa itaas mismo ng file input; kung wala, sa dulo ng form
        if (fileInput && fileInput.parentNode) {
            fileInput.parentNode.insertBefore(chosenBox, fileInput);
        } else {
            form.appendChild(chosenBox);
        }

        chosenImage = document.getElementById('chosenDesignImage');
        chosenName = document.getElementById('chosenDesignName');

        document.getElementById('clearChosenDesign')
            .addEventListener('click', clearChosenDesign);
    }

    function normalizeName(value) {
        return String(value || '')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, ' ')
            .trim();
    }

    // Piliin sa "Tattoo Style" ang option na tugma sa pangalan ng photo.
    // Kung wala, gagawa ng bagong option gamit mismo ang pangalan.
    function selectTattooTypeByName(name) {
        if (!tattooTypeSelect || !name) {
            return;
        }

        var target = normalizeName(name);

        if (!target) {
            return;
        }

        var match = -1;
        var i, option, optValue, optText;

        // 1. Eksaktong tugma (value o text)
        for (i = 0; i < tattooTypeSelect.options.length; i++) {
            option = tattooTypeSelect.options[i];

            if (!option.value) {
                continue;
            }

            optValue = normalizeName(option.value);
            optText = normalizeName(option.textContent);

            if (optValue === target || optText === target) {
                match = i;
                break;
            }
        }

        // 2. Partial na tugma, hal. "Minimalist Rose" -> "Minimalist"
        if (match === -1) {
            for (i = 0; i < tattooTypeSelect.options.length; i++) {
                option = tattooTypeSelect.options[i];
                optValue = normalizeName(option.value);

                if (optValue &&
                    (target.indexOf(optValue) !== -1 || optValue.indexOf(target) !== -1)) {
                    match = i;
                    break;
                }
            }
        }

        // 3. Walang tugma: idagdag ang pangalan ng photo bilang bagong option
        if (match === -1) {
            option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            option.setAttribute('data-from-photo', 'true');
            tattooTypeSelect.appendChild(option);
            match = tattooTypeSelect.options.length - 1;
        }

        tattooTypeSelect.selectedIndex = match;
        applyTypeFixedSize();
    }

    function showChosenDesign(title, image) {
        buildChosenUi();

        if (!chosenBox) {
            return;
        }

        referenceUrlInput.value = image;
        chosenImage.src = image;
        chosenName.textContent = title || 'Selected design';
        chosenBox.style.display = 'flex';

        if (fileInput) {
            fileInput.value = '';
        }

        // Tattoo style = pangalan ng napiling photo
        selectTattooTypeByName(title);
    }

    function clearChosenDesign() {
        if (referenceUrlInput) {
            referenceUrlInput.value = '';
        }

        if (chosenBox) {
            chosenBox.style.display = 'none';
        }

        if (chosenImage) {
            chosenImage.src = '';
        }

        // Alisin ang option na idinagdag galing sa pangalan ng photo
        var extra = tattooTypeSelect
            ? tattooTypeSelect.querySelectorAll('option[data-from-photo]')
            : [];

        if (extra.length) {
            for (var k = 0; k < extra.length; k++) {
                extra[k].remove();
            }

            applyTypeFixedSize();
        }
    }

    // Kung mag-a-upload ng sariling larawan, iyon ang mananaig
    if (fileInput) {
        fileInput.addEventListener('change', function () {
            if (fileInput.files && fileInput.files.length) {
                clearChosenDesign();
            }
        });
    }

    function openBookingModal() {
        if (typeof window.openAppointmentModal === 'function') {
            window.openAppointmentModal();
            return;
        }

        // Fallback: hanapin ang modal na naglalaman ng form
        var modal = document.getElementById('appointmentModal');

        if (!modal && form) {
            modal = form.closest('.modal');
        }

        if (modal) {
            modal.style.display = 'flex';
            modal.classList.add('active', 'show');
        }

        resetTimeToOpening();
    }

    (function applyDesignFromUrl() {
        var params = new URLSearchParams(window.location.search);
        var image = params.get('image');

        if (!image) {
            return;
        }

        showChosenDesign(params.get('design') || '', image);
        openBookingModal();
    })();

    // ==================================================
    // MY APPOINTMENTS
    // ==================================================

    function render(appointments) {
        if (!tableBody) {
            return;
        }

        if (!appointments.length) {
            tableBody.innerHTML =
                '<tr><td colspan="11" style="text-align:center;">No appointments yet.</td></tr>';
            return;
        }

        tableBody.innerHTML = appointments.map(function (a) {
            var status = a.status || 'Pending';

            // Ang lumang records ay "size" ang field, hindi "tattooSize",
            // at ang Minimalist ay laging Small.
            var sizeValue = a.tattooSize || a.size ||
                FIXED_SIZE_BY_TYPE[a.tattooType] || '';

            var size = describeSize(sizeValue, a.tattooType) || 'N/A';

            if (sizeValue === 'Custom' && a.customWidth && a.customHeight) {
                size = 'Custom (' + a.customWidth + ' x ' + a.customHeight + ' in)';
            }

            var placement = a.placement === 'Other'
                ? (a.placementOther || 'Other')
                : (a.placement || 'N/A');

            if (a.placementSide) {
                placement = a.placementSide + ' ' + placement;
            }

            // Kung hindi pa na-set ang amount (lumang booking), kuwentahin
            // gamit ang parehong presyo na ginagamit sa booking form.
            var amount = Number(a.amount || 0);

            if (!amount) {
                amount = computeAmount(
                    sizeValue,
                    a.customWidth,
                    a.customHeight,
                    a.tattooType
                ).amount;
            }

            var method = a.paymentMethod ||
                (a.payment && a.payment !== 'Unpaid' && a.payment !== 'Paid'
                    ? a.payment
                    : '');

            var paid = Number(a.paymentAmount || 0);

            if (!paid && a.payment === 'Paid') {
                paid = amount;
            }

            // GCash: laging buo ang bayad (walang input ng pera)
            if (method === 'GCash' && amount > 0) {
                paid = amount;
            }

            var balance = method === 'GCash'
                ? 0
                : (a.balance === undefined || a.balance === null ||
                    (Number(a.balance) === 0 && amount > paid)
                    ? Math.max(amount - paid, 0)
                    : Number(a.balance));

            var payment = paid > 0
                ? formatPeso(paid) + (method ? ' (' + method + ')' : ' (Paid)')
                : (method || 'Unpaid');

            // Cash lang ang may natitirang balanse na puwedeng bayaran.
            // Ang GCash ay laging buo ang bayad, kaya walang input.
            var canPay = balance > 0 && status !== 'Cancelled' && method !== 'GCash';

            var payCell = canPay
                ? '<div class="pay-box">' +
                    '<span class="pay-method-label">Cash</span>' +
                    '<input type="number" class="pay-amount" data-id="' + escapeHtml(a._id) + '" ' +
                        'min="0.01" step="0.01" max="' + balance + '" ' +
                        'placeholder="' + balance.toFixed(2) + '">' +
                    '<button type="button" class="pay-btn" data-id="' + escapeHtml(a._id) + '">Pay</button>' +
                  '</div>'
                : '<span class="pay-done">' +
                    (balance <= 0 && amount > 0 ? 'Fully paid' : '-') +
                  '</span>';

            return '<tr>' +
                '<td>' + escapeHtml(a.artist) + '</td>' +
                '<td>' + formatDate(a.date) + '</td>' +
                '<td>' + escapeHtml(a.time) + '</td>' +
                '<td>' + escapeHtml(a.tattooType) + '</td>' +
                '<td>' + escapeHtml(size) + '</td>' +
                '<td>' + escapeHtml(placement) + '</td>' +
                '<td>' + escapeHtml(formatPeso(amount)) + '</td>' +
                '<td>' + escapeHtml(payment) + '</td>' +
                '<td>' + escapeHtml(formatPeso(balance)) + '</td>' +
                '<td><span class="status status-' + status.toLowerCase() + '">' +
                    escapeHtml(status) +
                '</span></td>' +
                '<td>' + payCell + '</td>' +
            '</tr>';
        }).join('');
    }

    // ==================================================
    // PAY BALANCE - bayad sa natitirang balanse (Cash lang)
    // ==================================================

    function injectPayStyles() {
        if (document.getElementById('payBalanceStyles')) {
            return;
        }

        var style = document.createElement('style');
        style.id = 'payBalanceStyles';

        style.textContent =
            '.pay-box{display:flex;gap:4px;align-items:center}' +
            '.pay-box select,.pay-box input{padding:4px;font-size:12px;border:1px solid #ccc;' +
            'border-radius:4px}' +
            '.pay-box input{width:80px}' +
            '.pay-method-label{font-size:12px;font-weight:600}' +
            '.pay-btn{padding:4px 10px;font-size:12px;border:none;border-radius:4px;' +
            'background:#c0392b;color:#fff;cursor:pointer}' +
            '.pay-btn:disabled{opacity:.6;cursor:not-allowed}' +
            '.pay-done{font-size:12px;color:#777}';

        document.head.appendChild(style);
    }

    injectPayStyles();

    // ---------- PAYMENT RECORDED MODAL (pamalit sa alert) ----------

    var payModalCss = document.createElement('style');
    payModalCss.textContent =
        '#payModal{position:fixed;inset:0;z-index:10001;display:none;align-items:center;justify-content:center;background:rgba(0,0,0,.7);padding:16px}' +
        '#payModal.open{display:flex}' +
        '#payModal .pm-box{background:#16161b;color:#f2f2f2;border:1px solid rgba(255,255,255,.12);border-radius:14px;max-width:400px;width:100%;padding:28px 24px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.6)}' +
        '#payModal h3{margin:0 0 8px;font-size:20px}' +
        '#payModal .pm-text{margin:0;color:#b9b9c2;font-size:14px;line-height:1.5}' +
        '#payModal .pm-ok{margin-top:20px;width:100%;padding:10px;border:0;border-radius:8px;background:#c0392b;color:#fff;font-size:14px;cursor:pointer}';
    document.head.appendChild(payModalCss);

    var payModal = document.createElement('div');
    payModal.id = 'payModal';
    payModal.setAttribute('role', 'dialog');
    payModal.setAttribute('aria-modal', 'true');
    document.body.appendChild(payModal);

    function closePayModal() {
        payModal.classList.remove('open');
    }

    function showPaymentModal(balance) {
        payModal.innerHTML = '';

        var box = document.createElement('div');
        box.className = 'pm-box';

        var title = document.createElement('h3');
        title.textContent = 'Payment Recorded';

        var text = document.createElement('p');
        text.className = 'pm-text';
        text.textContent = 'Remaining balance: ' + formatPeso(balance) + '.';

        var ok = document.createElement('button');
        ok.type = 'button';
        ok.className = 'pm-ok';
        ok.textContent = 'OK';

        box.appendChild(title);
        box.appendChild(text);
        box.appendChild(ok);
        payModal.appendChild(box);
        payModal.classList.add('open');
    }

    payModal.addEventListener('click', function (e) {
        if (e.target === payModal || e.target.classList.contains('pm-ok')) {
            closePayModal();
        }
    });

    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && payModal.classList.contains('open')) {
            closePayModal();
        }
    });

    if (tableBody) {
        tableBody.addEventListener('click', function (event) {
            var button = event.target.closest
                ? event.target.closest('.pay-btn')
                : null;

            if (!button) {
                return;
            }

            var id = button.getAttribute('data-id');

            var amountField = tableBody.querySelector(
                '.pay-amount[data-id="' + id + '"]'
            );

            var value = Number(amountField ? amountField.value : 0) || 0;
            var maximum = Number(amountField ? amountField.max : 0) || 0;

            if (value <= 0) {
                alert('Please enter the amount you want to pay.');
                return;
            }

            if (maximum && value > maximum) {
                alert('Payment cannot be more than the remaining balance of ' +
                    formatPeso(maximum) + '.');
                return;
            }

            button.disabled = true;

            request('/api/appointments/' + id + '/pay', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: value,
                    paymentMethod: 'Cash'
                })
            })
                .then(function (data) {
                    button.disabled = false;

                    if (!data) {
                        return;
                    }

                    if (!data.success) {
                        alert(data.message || 'Payment failed. Please try again.');
                        return;
                    }

                    showPaymentModal(data.appointment.balance);

                    load();
                })
                .catch(function (error) {
                    console.error('Error paying balance:', error);
                    button.disabled = false;
                    alert('An error occurred. Please try again.');
                });
        });
    }

    function load() {
        return request('/api/appointments')
            .then(function (data) {
                if (!data) {
                    return;
                }

                if (data.success) {
                    render(data.appointments || []);
                } else {
                    console.error(data.message);
                }
            })
            .catch(function (error) {
                console.error('Error loading appointments:', error);
            });
    }

    // ==================================================
    // BOOKING
    // FormData - para talagang naipapadala ang reference photo.
    // Huwag maglagay ng Content-Type header, awtomatiko iyon.
    // ==================================================

    if (form) {
        form.addEventListener('submit', function (event) {
            event.preventDefault();

            var due = refreshAmount();

            // Cellphone: eksaktong 11 digits
            if (phoneInput && !/^\d{11}$/.test(phoneInput.value.trim())) {
                alert('Cellphone number must be exactly ' + PHONE_LENGTH + ' digits.');
                phoneInput.focus();
                return;
            }

            // Oras: 8:00 AM hanggang 5:00 PM lang
            var timeValue = timeInput ? timeInput.value : '';

            if (timeInput && !isWithinBusinessHours(timeValue)) {
                alert('Appointments are only available from 8:00 AM to 5:00 PM (Philippine Time).');
                return;
            }

            // Hindi puwede ang petsa/oras na lumipas na (Philippine Time)
            if (dateInput && dateInput.value && timeInput) {
                var now = getPhilippineNow();

                if (dateInput.value < now.date ||
                    (dateInput.value === now.date && timeValue <= now.time)) {
                    alert('Please choose a date and time that has not passed yet (Philippine Time).');
                    return;
                }
            }

            if (due <= 0) {
                alert('Please choose a tattoo size (and inches for a custom size) first.');
                return;
            }

            if (paymentMethodSelect && !paymentMethodSelect.value) {
                alert('Please choose a payment method (Cash or GCash).');
                return;
            }

            if (paymentAmountInput && Number(paymentAmountInput.value || 0) > due) {
                alert('Payment cannot be more than the total amount of ' + formatPeso(due) + '.');
                return;
            }

            var submitButton = form.querySelector('button[type="submit"]');

            if (submitButton) {
                submitButton.disabled = true;
            }

            var payload = new FormData(form);

            // Hindi kasama sa FormData ang naka-disable na select / input
            if (sizeSelect && sizeSelect.disabled) {
                payload.set('tattooSize', sizeSelect.value);
            }

            // GCash: disabled ang payment input kaya hindi kasama sa FormData.
            // Buo ang bayad, kaya ang kabuuang halaga ang ipapadala.
            if (paymentMethodSelect && paymentMethodSelect.value === 'GCash') {
                payload.set('paymentAmount', due.toFixed(2));
            }

            fetch('/api/appointments', {
                method: 'POST',
                credentials: 'same-origin',
                body: payload
            })
                .then(function (response) {
                    if (response.status === 401 || response.status === 403) {
                        window.location.href = '/login';
                        return null;
                    }

                    return response.json();
                })
                .then(function (data) {
                    if (submitButton) {
                        submitButton.disabled = false;
                    }

                    if (!data) {
                        return;
                    }

                    if (!data.success) {
                        alert(data.message || 'Booking failed. Please try again.');
                        return;
                    }

                    form.reset();
                    clearChosenDesign();
                    resetTimeToOpening();
                    applyTypeFixedSize();
                    refreshPaymentAccess();
                    refreshBalance();
                    refreshGcash();

                    if (typeof window.closeAppointmentModal === 'function') {
                        window.closeAppointmentModal();
                    }

                    alert('Appointment booked! Please wait for the admin to confirm.');
                    load();
                })
                .catch(function (error) {
                    console.error('Error booking appointment:', error);

                    if (submitButton) {
                        submitButton.disabled = false;
                    }

                    alert('An error occurred. Please try again.');
                });
        });
    }

    // ==================================================
    // INIT
    // ==================================================

    load();
    setInterval(load, REFRESH_MS);

    document.addEventListener('visibilitychange', function () {
        if (!document.hidden) {
            load();
        }
    });
});