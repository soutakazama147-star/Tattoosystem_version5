// public/js/pay-modal.js
// "Payment Successful" modal. Load BEFORE clientdashboard.js.
// Usage: window.showPaymentModal(remainingBalance, 'GCash' | 'Cash')

(function () {
    var modal = null;

    function peso(value) {
        return '\u20B1' + Number(value || 0).toLocaleString('en-PH', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function close() {
        if (modal) {
            modal.classList.remove('open');
        }
    }

    function build() {
        if (modal) {
            return;
        }

        modal = document.createElement('div');
        modal.id = 'payModal';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        document.body.appendChild(modal);

        modal.addEventListener('click', function (e) {
            if (e.target === modal || e.target.classList.contains('pay-modal-ok')) {
                close();
            }
        });

        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape' && modal.classList.contains('open')) {
                close();
            }
        });
    }

    function node(tag, cls, text) {
        var n = document.createElement(tag);

        if (cls) { n.className = cls; }
        if (text !== undefined) { n.textContent = text; }

        return n;
    }

    window.showPaymentModal = function (balance, method) {
        build();

        var box = node('div', 'pay-modal-box');

        box.appendChild(node('div', 'pay-modal-icon', '\u2713'));
        box.appendChild(node('h3', '', 'Payment Successful'));

        if (method === 'GCash') {
            box.appendChild(node('p', '',
                'Please wait for the admin to confirm your GCash payment.'));
        }

        var line = node('p', '', 'Remaining balance: ');
        line.appendChild(node('span', 'pay-modal-balance', peso(balance)));
        box.appendChild(line);

        box.appendChild(node('button', 'pay-modal-ok', 'OK'));

        modal.innerHTML = '';
        modal.appendChild(box);
        modal.classList.add('open');
    };
})();