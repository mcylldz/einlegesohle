// Basic configuration
const CONFIG = {
    // Webhook URL provided by user
    WEBHOOK_URL: 'https://dtt1z7t3.rcsrv.com/webhook/eutaban'
};

let selectedPackageId = null; // No default selection
let selectedPaymentMethod = 'online'; // Payment defaults to online
let cardComplete = false;
let stripe = null;
let cardNumber = null;
let cardExpiry = null;
let cardCvc = null;
let cardStates = {
    number: false,
    expiry: false,
    cvc: false
};

// Initialize Stripe
async function initializeStripe() {
    try {
        // Fetch publishable key from backend
        const configResponse = await fetch('/.netlify/functions/create-payment-intent');
        const config = await configResponse.json();
        const publishableKey = config.publishableKey;

        if (publishableKey) {
            stripe = Stripe(publishableKey);

            // Use Appearance-like styling within the elements() constructor or per element
            const elements = stripe.elements();
            // Stripe Elements style
            const style = {
                base: {
                    color: '#1e293b',
                    fontFamily: 'Montserrat, sans-serif',
                    fontSmoothing: 'antialiased',
                    fontSize: '16px',
                    '::placeholder': {
                        color: '#94a3b8'
                    },
                    iconColor: '#64748b'
                },
                invalid: {
                    color: '#ef4444',
                    iconColor: '#ef4444'
                }
            };

            // Individual elements configuration ensures Link/Wallets are not shown
            cardNumber = elements.create('cardNumber', {
                style: style,
                showIcon: true,
                placeholder: 'Kartennummer'
            });
            cardExpiry = elements.create('cardExpiry', {
                style: style,
                placeholder: 'AA / YY'
            });
            cardCvc = elements.create('cardCvc', {
                style: style,
                placeholder: 'CVC'
            });

            const handleChange = (type, event) => {
                const displayError = document.getElementById('card-errors');
                if (event.error) {
                    displayError.textContent = event.error.message;
                    cardStates[type] = false;
                } else {
                    displayError.textContent = '';
                    cardStates[type] = event.complete;
                }

                // All three must be complete
                cardComplete = cardStates.number && cardStates.expiry && cardStates.cvc;
                updateSubmitButton();
            };

            cardNumber.on('change', (e) => handleChange('number', e));
            cardExpiry.on('change', (e) => handleChange('expiry', e));
            cardCvc.on('change', (e) => handleChange('cvc', e));

            console.log("OrderForm JS: Stripe Elements initialized with key from backend.");

            // Check if online payment was already selected (e.g. page refresh)
            // and mount elements if necessary
            if (selectedPaymentMethod === 'online') {
                mountStripeElements();
            }

        } else {
            console.error('Stripe publishable key not received from backend.');
        }
    } catch (err) {
        console.error('Failed to initialize Stripe:', err);
    }
}

function mountStripeElements() {
    const stripeContainer = document.getElementById('stripe-card-container');
    if (!stripeContainer || stripeContainer.style.display === 'none') return;

    if (cardNumber && !cardNumber._parent) cardNumber.mount('#card-number');
    if (cardExpiry && !cardExpiry._parent) cardExpiry.mount('#card-expiry');
    if (cardCvc && !cardCvc._parent) cardCvc.mount('#card-cvc');
}

function selectPackage(id) {
    selectedPackageId = id;

    // 1. Remove selected state from all packages
    document.querySelectorAll('.package').forEach(pkg => {
        pkg.classList.remove('selected');

        // Reset radio button
        const radio = pkg.querySelector('.radio-circle');
        if (radio) radio.classList.remove('selected');

        // Reset buttons
        const btnSelect = pkg.querySelector('.btn-select');
        const btnActive = pkg.querySelector('.btn-active');

        if (btnSelect) btnSelect.style.display = 'block';
        if (btnActive) btnActive.style.display = 'none';
    });

    // 2. Add selected state to clicked package
    const selectedPkg = document.getElementById(`package-${id}`);
    if (selectedPkg) {
        selectedPkg.classList.add('selected');

        // Initial radio
        const radio = selectedPkg.querySelector('.radio-circle');
        if (radio) radio.classList.add('selected');

        // Toggle buttons
        const btnSelect = selectedPkg.querySelector('.btn-select');
        const btnActive = selectedPkg.querySelector('.btn-active');

        if (btnSelect) btnSelect.style.display = 'none';
        if (btnActive) btnActive.style.display = 'block';

        // 3. Update Warning Count (Random new number)
        updateStockCount();

        // Show Stock Alert
        const stockAlert = document.getElementById('stock-alert-container');
        if (stockAlert) {
            stockAlert.style.display = 'block';
            stockAlert.style.animation = 'none';
            stockAlert.offsetHeight; /* trigger reflow */
            stockAlert.style.animation = 'fadeIn 0.5s ease-out';
        }

        // 4. Inject Size Selectors
        renderSizeSelectors(selectedPkg.dataset.items);

        // 5. Smooth and slow scroll to form section
        setTimeout(() => {
            const formContainer = document.querySelector('.order-form-container');
            if (formContainer) {
                // Get the position
                const formPosition = formContainer.getBoundingClientRect().top + window.pageYOffset;
                const startPosition = window.pageYOffset;
                const distance = formPosition - startPosition;
                const duration = 1000; // 1 second for smooth scroll
                let start = null;

                // Easing function for smooth animation
                function easeInOutCubic(t) {
                    return t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
                }

                function animation(currentTime) {
                    if (start === null) start = currentTime;
                    const timeElapsed = currentTime - start;
                    const progress = Math.min(timeElapsed / duration, 1);
                    const ease = easeInOutCubic(progress);

                    window.scrollTo(0, startPosition + distance * ease);

                    if (timeElapsed < duration) {
                        requestAnimationFrame(animation);
                    }
                }

                requestAnimationFrame(animation);
            }
        }, 200);
    }

    updateSubmitButton();
}

function renderSizeSelectors(itemCount) {
    const container = document.getElementById('size-selectors-container');
    if (!container) return;

    container.innerHTML = '';
    // Use grid layout for multiple items
    if (itemCount > 1) {
        container.classList.add('grid-layout');
    } else {
        container.classList.remove('grid-layout');
    }

    for (let i = 1; i <= itemCount; i++) {
        const group = document.createElement('div');
        group.className = 'size-selector-group';

        const label = document.createElement('label');
        label.className = 'size-label';
        label.innerText = itemCount > 1 ? `${i}. PAAR GRÖSSE` : 'GRÖSSE WÄHLEN';

        const selectWrapper = document.createElement('div');
        selectWrapper.className = 'custom-select-wrapper';

        const select = document.createElement('select');
        select.name = `size_${i}`;
        select.required = true;

        const sizes = [
            { val: '', text: 'Größe wählen...' },
            { val: 'S', text: 'S – EU 35–38' },
            { val: 'M', text: 'M – EU 39–42' },
            { val: 'L', text: 'L – EU 43–46' }
        ];

        sizes.forEach(size => {
            const opt = document.createElement('option');
            opt.value = size.val;
            opt.innerText = size.text;
            select.appendChild(opt);
        });

        selectWrapper.appendChild(select);
        group.appendChild(label);
        group.appendChild(selectWrapper);
        container.appendChild(group);
    }
}

// Make selectPackage globally accessible for HTML onclick handlers
window.selectPackage = selectPackage;

function updateStockCount() {
    // Generates random number between 94 and 213 (inclusive)
    const min = 94;
    const max = 213;
    const count = Math.floor(Math.random() * (max - min + 1) + min);

    const countElement = document.getElementById('sold-count');
    if (countElement) {
        // Simple animation effect
        countElement.style.opacity = 0;
        setTimeout(() => {
            countElement.innerText = count;
            countElement.style.opacity = 1;
        }, 200);
    }
}


// Payment Method Selection
function setupPaymentMethodSelection() {
    // COD is removed, only online exists.
    const onlineOption = document.getElementById('payment-online');
    const stripeContainer = document.getElementById('stripe-card-container');

    // Default state: Online is selected
    if (onlineOption) {
        onlineOption.classList.add('selected');
        if (stripeContainer) stripeContainer.style.display = 'block';
    }
}

// Update submit button state
function updateSubmitButton() {
    const submitBtn = document.querySelector('.btn-submit');
    if (!submitBtn) return;

    if (selectedPackageId === null) {
        submitBtn.innerText = 'BITTE WÄHLEN SIE EIN PAKET';
        submitBtn.disabled = false; // Stay enabled so it can trigger scroll
        submitBtn.classList.add('waiting-selection');
    } else {
        submitBtn.innerText = 'BESTELLUNG ABSCHLIESSEN';
        submitBtn.classList.remove('waiting-selection');

        // Enable completion if Online and cardComplete
        const isPaymentReady = (selectedPaymentMethod === 'online' && cardComplete);

        submitBtn.disabled = !isPaymentReady;
    }
}

// Function to scroll up to packages smoothly
function scrollToPackages() {
    const packagesSection = document.querySelector('.packages-container');
    if (packagesSection) {
        const startPosition = window.pageYOffset;
        const targetPosition = packagesSection.getBoundingClientRect().top + window.pageYOffset - 20;
        const distance = targetPosition - startPosition;
        const duration = 1200; // Even slower for better UX
        let start = null;

        function easeInOutCubic(t) {
            return t < 0.5 ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1;
        }

        function animation(currentTime) {
            if (start === null) start = currentTime;
            const timeElapsed = currentTime - start;
            const progress = Math.min(timeElapsed / duration, 1);
            const ease = easeInOutCubic(progress);

            window.scrollTo(0, startPosition + distance * ease);

            if (timeElapsed < duration) {
                requestAnimationFrame(animation);
            }
        }
        requestAnimationFrame(animation);
    }
}

// Get package price
function getPackagePrice(packageId) {
    if (packageId == 1) return { total: 43.90, base: 39.90, shipping: 4.00 };
    if (packageId == 2) return { total: 65.90, base: 65.90, shipping: 0 };
    if (packageId == 3) return { total: 79.90, base: 79.90, shipping: 0 };
    return { total: 0, base: 0, shipping: 0 };
}

// Phone formatting logic
const phoneInput = document.getElementById('phone');
if (phoneInput) {
    phoneInput.addEventListener('input', function (e) {
        let x = e.target.value.replace(/\D/g, '').match(/(\d{0,4})(\d{0,3})(\d{0,2})(\d{0,2})/);
        e.target.value = !x[2] ? x[1] : x[1] + ' ' + x[2] + (x[3] ? ' ' + x[3] : '') + (x[4] ? ' ' + x[4] : '');
    });
}

// Track AddPaymentInfo on first interaction with form
const formInputs = document.querySelectorAll('#orderForm input, #orderForm textarea');
let hastrackedAddPaymentInfo = false;
formInputs.forEach(input => {
    input.addEventListener('focus', () => {
        if (!hastrackedAddPaymentInfo && typeof fbq === 'function') {
            fbq('track', 'AddPaymentInfo');
            hastrackedAddPaymentInfo = true;
        }
    });
});

// Form Submission
const orderForm = document.getElementById('orderForm');
if (orderForm) {
    orderForm.addEventListener('submit', async function (e) {
        e.preventDefault();

        // 1. Check if package is selected
        if (!selectedPackageId) {
            scrollToPackages();
            return;
        }

        // 2. Check if payment method is selected
        if (!selectedPaymentMethod) {
            alert('Bitte wählen Sie eine Zahlungsmethode.');
            return;
        }

        const submitBtn = document.querySelector('.btn-submit');
        const originalText = submitBtn.innerText;
        submitBtn.innerText = 'Wird bearbeitet...';
        submitBtn.disabled = true;

        // Gather Data
        const formData = new FormData(orderForm);
        const data = Object.fromEntries(formData.entries());

        // Add metadata
        data.package_id = selectedPackageId;
        data.payment_method = selectedPaymentMethod;
        data.timestamp = new Date().toISOString();
        data.ab_test_variation = 'C';
        data.order_source = 'orderform3';

        // Get pricing
        const pricing = getPackagePrice(selectedPackageId);
        data.total_price = pricing.total;
        data.base_price = pricing.base;
        data.shipping_cost = pricing.shipping;

        // Collect sizes
        const sizes = [];
        const sizeSelects = orderForm.querySelectorAll('select[name^="size_"]');
        sizeSelects.forEach(select => {
            sizes.push(select.value);
        });
        data.selected_sizes = sizes.join(', ');

        // User Data for Advanced Matching
        const userData = {
            fn: data.name,
            ln: data.surname,
            em: data.email,
            ph: data.phone.replace(/\s/g, ''),
            ct: data.city,
            country: 'de',
            ad: data.address,
            zp: data.zip
        };

        const orderDetails = {
            value: pricing.total,
            currency: 'EUR',
            content_ids: [`package_${selectedPackageId}`],
            content_type: 'product',
            shipping_cost: pricing.shipping,
            payment_method: selectedPaymentMethod
        };

        // Generate unique event_id
        const eventId = `order_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        orderDetails.event_id = eventId;

        try {
            if (selectedPaymentMethod === 'online') {
                // Process Stripe payment
                submitBtn.innerText = 'Zahlung wird bearbeitet...';

                // Create payment intent
                const paymentIntentResponse = await fetch('/.netlify/functions/create-payment-intent', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        amount: pricing.total,
                        packageId: selectedPackageId,
                        email: data.email,
                        name: `${data.name} ${data.surname}`,
                        phone: data.phone,
                        address: {
                            line1: data.address,
                            postal_code: data.zip,
                            city: data.city,
                            country: 'DE'
                        }
                    })
                });

                if (!paymentIntentResponse.ok) {
                    throw new Error('Zahlung konnte nicht vorbereitet werden.');
                }

                const { clientSecret } = await paymentIntentResponse.json();

                // Confirm card payment
                const { error: stripeError, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
                    payment_method: {
                        card: cardNumber,
                        billing_details: {
                            name: `${data.name} ${data.surname}`,
                            phone: data.phone.replace(/\s/g, '')
                        }
                    }
                });

                if (stripeError) {
                    throw new Error(stripeError.message);
                }

                if (paymentIntent.status === 'succeeded') {
                    // Payment successful, add payment ID to data
                    data.stripe_payment_id = paymentIntent.id;
                    data.payment_status = 'paid';
                } else {
                    throw new Error('Zahlung konnte nicht abgeschlossen werden.');
                }
            }

            // Save data to localStorage  for success page
            localStorage.setItem('pixel_user_data', JSON.stringify(userData));
            localStorage.setItem('pixel_order_data', JSON.stringify(orderDetails));
            localStorage.setItem('pixel_event_sent', 'false');

            // Send order to webhook
            const webhook = window.env?.WEBHOOK_URL || CONFIG.WEBHOOK_URL;
            await fetch(webhook, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json'
                },
                body: JSON.stringify(data)
            });

            console.log('Order submitted successfully.');
            window.location.href = 'success.html';

        } catch (error) {
            console.error('Submission Error:', error);
            alert(`Fehler: ${error.message || 'Ein Fehler ist aufgetreten. Bitte versuchen Sie es erneut.'}`);
            submitBtn.innerText = originalText;
            submitBtn.disabled = false;
        }
    });
}

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
    // Initialize Stripe
    initializeStripe();

    // Setup payment method selection
    setupPaymentMethodSelection();

    // Don't select any package by default - user must choose
});
