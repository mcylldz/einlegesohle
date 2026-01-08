const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

exports.handler = async (event) => {
    // CORS headers
    const headers = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS'
    };

    // Handle OPTIONS request for CORS preflight
    if (event.httpMethod === 'OPTIONS') {
        return {
            statusCode: 200,
            headers,
            body: ''
        };
    }

    // Handle GET for config
    if (event.httpMethod === 'GET') {
        return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
                publishableKey: process.env.VITE_STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY
            })
        };
    }

    try {
        const { amount, packageId, email, name, phone, address } = JSON.parse(event.body);

        // Validate input
        if (!amount || !packageId) {
            return {
                statusCode: 400,
                headers,
                body: JSON.stringify({ error: 'Missing required fields: amount, packageId' })
            };
        }

        // Convert amount to cents - Stripe requires smallest currency unit
        const amountInCents = Math.round(amount * 100);

        // Handle Customer Creation / Retrieval
        let customerId = null;

        if (email) {
            try {
                // 1. Check if customer exists
                const existingCustomers = await stripe.customers.list({
                    email: email,
                    limit: 1
                });

                if (existingCustomers.data.length > 0) {
                    customerId = existingCustomers.data[0].id;
                } else {
                    // 2. Create new customer
                    const newCustomer = await stripe.customers.create({
                        email: email,
                        name: name,
                        phone: phone,
                        address: address, // Expects { line1, city, postal_code, country }
                        metadata: {
                            source: 'website_order'
                        }
                    });
                    customerId = newCustomer.id;
                }
            } catch (customerError) {
                console.error('Error handling Stripe customer:', customerError);
                // Proceed without customer attachment if this fails, to not block payment
            }
        }

        // Create payment intent
        const paymentIntentConfig = {
            amount: amountInCents,
            currency: 'eur',
            automatic_payment_methods: {
                enabled: true,
            },
            metadata: {
                packageId: packageId.toString(),
                timestamp: new Date().toISOString()
            }
        };

        // Attach customer if found/created
        if (customerId) {
            paymentIntentConfig.customer = customerId;
        }

        const paymentIntent = await stripe.paymentIntents.create(paymentIntentConfig);

        return {
            statusCode: 200,
            headers,
            body: JSON.stringify({
                clientSecret: paymentIntent.client_secret,
                publishableKey: process.env.VITE_STRIPE_PUBLISHABLE_KEY || process.env.STRIPE_PUBLISHABLE_KEY,
                customerId: customerId // Optional: return to frontend if needed
            })
        };

    } catch (error) {
        console.error('Stripe payment intent creation error:', error);

        return {
            statusCode: 500,
            headers,
            body: JSON.stringify({
                error: 'Payment intent creation failed',
                message: error.message
            })
        };
    }
};
