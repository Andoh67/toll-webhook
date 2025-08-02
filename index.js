const express = require("express");
const bodyParser = require("body-parser");
const admin = require("firebase-admin");
const axios = require("axios");

const app = express();
app.use(bodyParser.json());

const serviceAccount = require("./serviceAccountKey.json");

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
  databaseURL: "https://automated-toll-system-c2f6c.firebaseio.com"
});

const db = admin.firestore();

app.post("/paystack-webhook", async (req, res) => {
  const event = req.body;

  if (event.event === "charge.success") {
    const email = event.data.customer.email;
    const amountInKobo = event.data.amount;
    const amountInCedis = amountInKobo / 100;

    const usersRef = db.collection("users");
    const snapshot = await usersRef.where("email", "==", email).get();

    if (snapshot.empty) {
      return res.status(404).send("User not found");
    }

    snapshot.forEach(async doc => {
      const userRef = db.collection("users").doc(doc.id);
      const userData = doc.data();
      const newBalance = (userData.balance || 0) + amountInCedis;

      await userRef.update({ balance: newBalance });
    });

    console.log('Wallet topped up for ${email}');
  }

  res.sendStatus(200);
});

app.listen(5000, () => {
  console.log("Webhook server running on port 5000");
});