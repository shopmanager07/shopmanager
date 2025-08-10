// server.js
const express = require('express');
const admin = require('firebase-admin');
const Razorpay = require('razorpay');
const path = require('path');
const cors = require('cors');
const app = express();
const PORT = 3000;

// Middlewares
app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// Firebase Admin Setup
const serviceAccount = require('./firebase-service-account.json');
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});
const db = admin.firestore();

// Razorpay Setup
const razorpay = new Razorpay({
  key_id: 'YOUR_RAZORPAY_KEY_ID',
  key_secret: 'YOUR_RAZORPAY_KEY_SECRET',
});

// 🔄 Define your plans
const plans = {
  trial: { label: 'Trial (1 Week)', amount: 19900, durationDays: 7 },
  monthly: { label: 'Monthly', amount: 199900, durationDays: 30 },
  quarterly: { label: 'Quarterly', amount: 524700, durationDays: 90 },
  halfyearly: { label: 'Half-Yearly', amount: 899400, durationDays: 180 },
};

// 💰 Create Razorpay Order
app.post('/create-order', async (req, res) => {
  const { planType, shopId } = req.body;

  if (!plans[planType] || !shopId) {
    return res.status(400).json({ error: 'Invalid plan type or missing shopId' });
  }

  try {
    const order = await razorpay.orders.create({
      amount: plans[planType].amount,
      currency: 'INR',
      receipt: `receipt_${shopId}_${Date.now()}`,
      notes: { planType, shopId },
    });

    res.json({ order });
  } catch (err) {
    console.error('Razorpay order error:', err);
    res.status(500).json({ error: 'Failed to create Razorpay order' });
  }
});

// ✅ After payment, update Firestore manually (in a real setup use webhook)
app.post('/payment-success', async (req, res) => {
  const { shopId, planType, paymentId } = req.body;

  if (!shopId || !planType || !plans[planType]) {
    return res.status(400).json({ error: 'Missing data' });
  }

  const startDate = new Date();
  const endDate = new Date();
  endDate.setDate(startDate.getDate() + plans[planType].durationDays);

  const data = {
    paymentId,
    planType,
    amountPaid: plans[planType].amount / 100,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    isActive: true,
  };

  try {
    await db.collection('shops').doc(shopId).collection('subscription').doc('current').set(data);
    res.json({ success: true });
  } catch (err) {
    console.error('Firestore write error:', err);
    res.status(500).json({ error: 'Failed to update subscription' });
  }
});

// 🔐 Endpoint to check if shop is subscribed
app.get('/check-subscription/:shopId', async (req, res) => {
  const { shopId } = req.params;

  try {
    const subDoc = await db.collection('shops').doc(shopId).collection('subscription').doc('current').get();

    if (!subDoc.exists) {
      return res.json({ isActive: false });
    }

    const { endDate } = subDoc.data();
    const now = new Date();

    res.json({ isActive: new Date(endDate) > now });
  } catch (err) {
    console.error('Subscription check error:', err);
    res.status(500).json({ error: 'Error checking subscription' });
  }
});

// 🚀 Test Firestore
app.get('/test-firestore', async (req, res) => {
  try {
    const docRef = db.collection('testCollection').doc('testDoc');
    await docRef.set({ message: 'Firestore connected!', timestamp: new Date() });
    res.send('✅ Firestore write successful!');
  } catch (error) {
    console.error('Firestore error:', error);
    res.status(500).send('❌ Firestore connection failed.');
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
